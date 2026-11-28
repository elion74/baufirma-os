"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { gsap } from "gsap";
import { canRenderWebGL } from "@/modules/landing/client/scene/webgl";
import type { ZoneHighlight, ZoneId } from "@/modules/landing/client/scene/diorama";
import {
  CHANNEL,
  PITCH_SLIDES,
  SLIDE_COUNT,
  clampPos,
  clampSlide,
  isDeckMessage,
  nextPos,
  parseHash,
  prevPos,
  samePos,
  slideIndex,
  toHash,
  type DeckMessage,
  type DeckPos,
} from "../slides";
import { useReducedMotion, type SlideProps } from "./use-step-timeline";
import { PitchNotesView } from "./notes-view";
import { TitleSlide } from "./slides/s01-title";
import { ProblemSlide } from "./slides/s02-problem";
import { TedSlide } from "./slides/s03-ted";
import { CompanySlide } from "./slides/s04-company";
import { PipelineSlide } from "./slides/s05-pipeline";
import { StackSlide } from "./slides/s06-stack";
import { RESULT_WINDOW, ResultSlide } from "./slides/s07-result";
import { DEFAULT_JOIN_URL, DEFAULT_QR_SRC, LiveSlide } from "./slides/s08-live";
import { FutureSlide } from "./slides/s09-future";
import { CloseSlide } from "./slides/s10-close";
import "./pitch.css";

// 3D sofort im Hintergrund laden und dauerhaft gemountet halten: genau zwei WebGL-Kontexte für das ganze Deck.
const ModelCanvas = dynamic(() => import("./three/model-scene").then((m) => m.ModelCanvas), { ssr: false });
const Diorama = dynamic(() => import("@/modules/landing/client/scene/diorama/Diorama").then((m) => m.Diorama), { ssr: false });
const DioramaPoster = dynamic(() => import("@/modules/landing/client/scene/diorama/DioramaPoster").then((m) => m.DioramaPoster), { ssr: false });

const W = 1920;
const H = 1080;
const NOTES_W = 600;

const I_TITLE = slideIndex("titel");
const I_RESULT = slideIndex("ergebnis");
const I_LIVE = slideIndex("live");
const I_CLOSE = slideIndex("abschluss");

const HIGHLIGHTS: Partial<Record<ZoneId, ZoneHighlight>> = { tiefbau: { count: 4, top: true } };

const SLIDE_VIEWS: Record<string, ComponentType<SlideProps>> = {
  titel: TitleSlide,
  problem: ProblemSlide,
  ted: TedSlide,
  unternehmen: CompanySlide,
  pipeline: PipelineSlide,
  stack: StackSlide,
  ergebnis: ResultSlide,
  zukunft: FutureSlide,
  abschluss: CloseSlide,
};

export type PitchDeckProps = {
  /** Aktuelle Folie (0-basiert). Nur im kontrollierten Modus maßgeblich. */
  slide?: number;
  /** Wird bei jedem Folienwechsel aufgerufen (kontrolliert: statt selbst zu wechseln). */
  onSlideChange?: (slide: number) => void;
  /** Elternteil steuert die Folie; Tasten rufen nur `onSlideChange`. Keine Hash-Navigation, kein Kanal. */
  controlled?: boolean;
  /** Join-Adresse der Live-Folie (Anzeige). Standard: https://foresight.maximwerner.de/join */
  joinUrl?: string;
  /** Bildquelle des QR-Codes (Standard `/qr-join.svg`). */
  qrSrc?: string;
  /** Eigene QR-Darstellung (Vorrang vor `qrSrc`), z. B. ein von der Shell erzeugtes SVG. */
  qr?: ReactNode;
  /** Beamer ohne UI: kein Fortschritt, keine Hinweise. */
  hideChrome?: boolean;
  /** Tastatursteuerung (Standard an). Aus, wenn die Shell selbst Tasten auswertet. */
  keyboard?: boolean;
  /** Nur /pitch?notes=1: Presenter-Ansicht rechts neben der Bühne. */
  notes?: boolean;
  /** Taste L: Live-Ansicht. Standard (unkontrolliert): Wechsel nach /present. */
  onLive?: () => void;
  /** Im Elternelement statt bildschirmfüllend (position: absolute). */
  embedded?: boolean;
};

type Fit = { s: number; left: number; top: number };

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

export function PitchDeck({
  slide: slideProp,
  onSlideChange,
  controlled = false,
  joinUrl = DEFAULT_JOIN_URL,
  qrSrc = DEFAULT_QR_SRC,
  qr,
  hideChrome = false,
  keyboard = true,
  notes = false,
  onLive,
  embedded = false,
}: PitchDeckProps) {
  const [pos, setPos] = useState<DeckPos>(() => ({ slide: controlled ? clampSlide(slideProp ?? 0) : 0, step: 0 }));
  const [ready, setReady] = useState(false);
  const [fit, setFit] = useState<Fit>({ s: 1, left: 0, top: 0 });
  const [hideProgress, setHideProgress] = useState(false);
  const [curtain, setCurtain] = useState(false);
  const [idle, setIdle] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [warm, setWarm] = useState(true);
  const [hud, setHud] = useState<string | null>(null);
  const [buildKey, setBuildKey] = useState(0);
  const reduced = useReducedMotion();
  const router = useRouter();

  const viewportRef = useRef<HTMLDivElement>(null);
  const slideEls = useRef<(HTMLDivElement | null)[]>([]);
  const shownRef = useRef<number | null>(null);
  const idRef = useRef("");
  const chanRef = useRef<BroadcastChannel | null>(null);
  const posRef = useRef(pos);
  const pendingRef = useRef<DeckPos | null>(null);
  const cbRef = useRef({ onSlideChange, onLive });
  const digitsRef = useRef("");
  const rArmedRef = useRef(false);
  const hudTimer = useRef(0);
  useEffect(() => {
    posRef.current = pos;
    cbRef.current = { onSlideChange, onLive };
  });

  const flash = useCallback((text: string | null, ms = 1600) => {
    window.clearTimeout(hudTimer.current);
    setHud(text);
    if (text) hudTimer.current = window.setTimeout(() => setHud(null), ms);
  }, []);

  /** Zentrale Navigation. `remote`: kommt aus dem Kanal (nicht zurücksenden). */
  const go = useCallback(
    (target: DeckPos, origin: "local" | "remote" = "local") => {
      const cur = posRef.current;
      const n = clampPos(target);
      if (controlled) {
        if (n.slide !== cur.slide) {
          pendingRef.current = n;
          cbRef.current.onSlideChange?.(n.slide);
        } else if (n.step !== cur.step) {
          posRef.current = n;
          setPos(n);
        }
        return;
      }
      if (samePos(n, cur)) return;
      posRef.current = n;
      setPos(n);
      if (n.slide !== cur.slide) cbRef.current.onSlideChange?.(n.slide);
      if (origin === "local") chanRef.current?.postMessage({ type: "slide", slide: n.slide, step: n.step, from: idRef.current } satisfies DeckMessage);
    },
    [controlled],
  );

  // Kontrolliert: Folie kommt vom Elternteil (Schritt aus eigener Rückwärts-Navigation übernehmen)
  useEffect(() => {
    if (!controlled) return;
    const s = clampSlide(slideProp ?? 0);
    const pend = pendingRef.current;
    pendingRef.current = null;
    setPos((p) => (p.slide === s ? p : clampPos({ slide: s, step: pend && pend.slide === s ? pend.step : 0 })));
  }, [controlled, slideProp]);

  // Start: Hash lesen (unkontrolliert), WebGL prüfen
  useEffect(() => {
    if (!controlled) {
      const p = parseHash(window.location.hash);
      if (p) {
        posRef.current = p;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPos(p);
      }
    }
    setWebgl(canRenderWebGL());
    setReady(true);
    const t = window.setTimeout(() => setWarm(false), 3500);
    return () => window.clearTimeout(t);
  }, [controlled]);

  useEffect(() => {
    if (controlled) return;
    const onHash = () => {
      const h = parseHash(window.location.hash);
      if (h) go(h);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [controlled, go]);

  // Hash synchron halten (ohne History-Einträge)
  useEffect(() => {
    if (!ready || controlled) return;
    const h = toHash(pos);
    if (window.location.hash !== h) window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${h}`);
  }, [pos, ready, controlled]);

  // Bühne auf 16:9 einpassen (Letterbox)
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const s = Math.min(w / W, h / H) || 1;
      setFit({ s, left: Math.round((w - W * s) / 2), top: Math.round((h - H * s) / 2) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const goLive = useCallback(() => {
    if (cbRef.current.onLive) return cbRef.current.onLive();
    if (controlled) return;
    setCurtain(true);
    router.prefetch("/present");
    window.setTimeout(() => router.push("/present"), 520);
  }, [router, controlled]);

  // BroadcastChannel „foresight-present“ (nur unkontrolliert): Presenter-Ansicht und Deck folgen einander
  useEffect(() => {
    if (controlled || typeof BroadcastChannel === "undefined") return;
    idRef.current = Math.random().toString(36).slice(2);
    const ch = new BroadcastChannel(CHANNEL);
    chanRef.current = ch;
    ch.onmessage = (e: MessageEvent<unknown>) => {
      const m = e.data;
      if (!isDeckMessage(m) || (m.from && m.from === idRef.current)) return;
      if (m.type === "hello") {
        const c = posRef.current;
        ch.postMessage({ type: "slide", slide: c.slide, step: c.step, from: idRef.current } satisfies DeckMessage);
      } else if (m.type === "slide") go({ slide: m.slide, step: m.step ?? 0 }, "remote");
      else if (m.type === "live" && !notes) goLive();
    };
    const c = posRef.current;
    ch.postMessage({ type: "slide", slide: c.slide, step: c.step, from: idRef.current } satisfies DeckMessage);
    return () => {
      ch.close();
      chanRef.current = null;
    };
  }, [controlled, notes, go, goLive]);

  // Folienwechsel: ruhige Überblende; schnelle Wechsel töten laufende Tweens
  useLayoutEffect(() => {
    if (!ready) return;
    const cur = slideEls.current[pos.slide];
    const prev = shownRef.current;
    if (prev === pos.slide || !cur) return;
    slideEls.current.forEach((el, i) => {
      if (!el || i === pos.slide || i === prev) return;
      gsap.killTweensOf(el);
      gsap.set(el, { autoAlpha: 0, scale: 1 });
    });
    const old = prev != null ? slideEls.current[prev] : null;
    gsap.killTweensOf(cur);
    if (prev == null || reduced) {
      if (old) {
        gsap.killTweensOf(old);
        gsap.set(old, { autoAlpha: 0, scale: 1 });
      }
      gsap.set(cur, { autoAlpha: 1, scale: 1 });
    } else {
      if (old) {
        gsap.killTweensOf(old);
        gsap.to(old, { autoAlpha: 0, scale: 0.985, duration: 0.45, ease: "power2.inOut", onComplete: () => void gsap.set(old, { scale: 1 }) });
      }
      gsap.fromTo(cur, { autoAlpha: 0, scale: 1.015 }, { autoAlpha: 1, scale: 1, duration: 0.7, delay: 0.12, ease: "power2.out" });
    }
    shownRef.current = pos.slide;
  }, [pos.slide, ready, reduced]);

  // Titel betreten → Modell neu aufbauen
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pos.slide === I_TITLE) setBuildKey((k) => k + 1);
  }, [pos.slide]);

  // Tastatur (Clicker senden PageUp/PageDown oder Pfeile)
  useEffect(() => {
    if (!keyboard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const k = e.key;
      const p = posRef.current;
      let handled = true;
      if (k !== "r" && k !== "R") rArmedRef.current = false;
      if (/^[0-9]$/.test(k)) {
        digitsRef.current = (digitsRef.current + k).slice(-2);
        const n = Number(digitsRef.current);
        const ok = n >= 1 && n <= SLIDE_COUNT;
        flash(ok ? `Folie ${n} · Enter` : `Folie ${digitsRef.current} gibt es nicht`, 2200);
        if (!ok) digitsRef.current = "";
      } else if (k === "Enter" && digitsRef.current) {
        const n = Number(digitsRef.current);
        digitsRef.current = "";
        flash(null);
        go({ slide: n - 1, step: 0 });
      } else if (k === "Escape" && digitsRef.current) {
        digitsRef.current = "";
        flash(null);
      } else if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "PageDown" || k === "Enter") go(nextPos(p));
      else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") go(prevPos(p));
      else if (k === "Home") go({ slide: 0, step: 0 });
      else if (k === "End") go({ slide: SLIDE_COUNT - 1, step: 0 });
      else if (k === "r" || k === "R") {
        if (rArmedRef.current) {
          rArmedRef.current = false;
          flash(null);
          go({ slide: 0, step: 0 });
        } else {
          rArmedRef.current = true;
          flash("Neustart? Noch einmal R", 2000);
        }
      } else if (k === "h" || k === "H") setHideProgress((v) => !v);
      else if (k === "f" || k === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (k === "l" || k === "L") goLive();
      else if ((k === "n" || k === "N") && !controlled) window.open("/pitch/notes", "foresight-pitch-notes", "popup,width=1280,height=800");
      else handled = false;
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, go, goLive, flash, controlled]);

  // R-Bestätigung verfällt mit dem Hinweis
  useEffect(() => {
    if (!hud) rArmedRef.current = false;
  }, [hud]);

  // Mauszeiger nach 2 s ausblenden
  useEffect(() => {
    let t = 0;
    const on = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => setIdle(true), 2000);
    };
    window.addEventListener("pointermove", on);
    on();
    return () => {
      window.removeEventListener("pointermove", on);
      window.clearTimeout(t);
      window.clearTimeout(hudTimer.current);
    };
  }, []);

  // 3D-Ebenen: Modell (Titel/Abschluss) und App-Diorama (Ergebnis); 1 s Nachlauf für die Ausblende
  const modelOn = pos.slide === I_TITLE || pos.slide === I_CLOSE;
  const dioOn = pos.slide === I_RESULT;
  const [modelRun, setModelRun] = useState(true);
  const [dioRun, setDioRun] = useState(true);
  useEffect(() => {
    if (modelOn) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModelRun(true);
      return;
    }
    const t = window.setTimeout(() => setModelRun(false), 1000);
    return () => window.clearTimeout(t);
  }, [modelOn]);
  useEffect(() => {
    if (dioOn) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDioRun(true);
      return;
    }
    const t = window.setTimeout(() => setDioRun(false), 1000);
    return () => window.clearTimeout(t);
  }, [dioOn]);
  const modelMode = pos.slide >= I_RESULT ? "close" : "title";
  const zone: ZoneId | null = dioOn && pos.step >= 1 ? "tiefbau" : null;

  const meta = PITCH_SLIDES[pos.slide];
  const progress = (pos.slide + (pos.step + 1) / meta.steps) / SLIDE_COUNT;
  const slideProps = (i: number): SlideProps => ({ active: ready && pos.slide === i, step: pos.slide === i ? pos.step : 0 });
  const px = (v: number) => v * fit.s;
  const RW = RESULT_WINDOW;

  return (
    <div
      className="pitch-root"
      data-idle={idle && !notes}
      data-theme={meta.theme}
      data-embedded={embedded}
      data-slide={pos.slide}
      data-step={pos.step}
      data-ready={ready}
      aria-roledescription="Präsentation"
      aria-label={`Folie ${pos.slide + 1} von ${SLIDE_COUNT}: ${meta.title}`}
    >
      <div ref={viewportRef} className="pitch-viewport" style={notes ? { right: NOTES_W } : undefined}>
        {/* 3D-Ebene: Architekturmodell, bühnenfüllend, unter den Folientexten */}
        {webgl && (
          <div className="pitch-layer" data-on={modelOn} style={{ left: fit.left, top: fit.top, width: px(W), height: px(H), zIndex: 1 }}>
            <ModelCanvas mode={modelMode} active={modelRun} buildKey={buildKey} reduced={reduced} warm={warm} />
          </div>
        )}
        {/* 3D-Ebene: echte 3D-Übersicht der App im Fenster der Ergebnisfolie */}
        {webgl !== null && (
          <div
            className="pitch-layer pitch-dio"
            data-on={dioOn}
            style={{
              left: fit.left + px(RW.x + 1),
              top: fit.top + px(RW.y + RW.bar + 1),
              width: px(RW.w - 2),
              height: px(RW.h - RW.bar - 2),
              borderRadius: `0 0 ${px(17)}px ${px(17)}px`,
              zIndex: 1,
            }}
          >
            <div className="pitch-dio-inner" data-zoom={!!zone}>
              {webgl ? (
                <Diorama interactive={false} highlights={HIGHLIGHTS} selectedZone={zone} paused={!(dioRun || warm)} quality="high" />
              ) : (
                <DioramaPoster highlights={HIGHLIGHTS} />
              )}
            </div>
          </div>
        )}

        <div className="pitch-stage" style={{ transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.s})`, visibility: ready ? "visible" : "hidden" }}>
          {PITCH_SLIDES.map((s, i) => {
            const View = SLIDE_VIEWS[s.id];
            return (
              <div
                key={s.id}
                ref={(el) => {
                  slideEls.current[i] = el;
                }}
                className="pitch-slide"
                data-id={s.id}
                aria-hidden={pos.slide !== i}
              >
                {i === I_LIVE ? <LiveSlide {...slideProps(i)} joinUrl={joinUrl} qrSrc={qrSrc} qr={qr} /> : View ? <View {...slideProps(i)} /> : null}
              </div>
            );
          })}
          {!hideChrome && (
            <div className="pitch-progress" data-hidden={hideProgress || pos.slide === I_TITLE}>
              <div style={{ transform: `scaleX(${progress})` }} />
            </div>
          )}
          {!hideChrome && (
            <div className="pitch-hud" data-on={!!hud} role="status">
              {hud}
            </div>
          )}
        </div>
        <div className="pitch-curtain" data-on={curtain} />
      </div>
      {notes && (
        <div style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: NOTES_W, borderLeft: "1px solid rgba(238,237,233,0.08)" }}>
          <PitchNotesView slide={pos.slide} step={pos.step} onNavigate={(p) => go(p)} compact />
        </div>
      )}
    </div>
  );
}

export default PitchDeck;
