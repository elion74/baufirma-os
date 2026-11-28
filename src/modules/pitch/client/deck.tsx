"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { canRenderWebGL } from "@/modules/landing/client/scene/webgl";
import { CHANNEL, SLIDES, SLIDE_COUNT, clampPos, nextPos, parseHash, prevPos, toHash, type DeckMessage, type DeckPos } from "../slides";
import { useReducedMotion } from "./use-step-timeline";
import { NotesPanel } from "./notes-panel";
import { TitleSlide } from "./slides/s01-title";
import { ProblemSlide } from "./slides/s02-problem";
import { SolutionSlide } from "./slides/s03-solution";
import { HowSlide } from "./slides/s04-how";
import { SiteSlide, TOUR } from "./slides/s05-site";
import { TechSlide } from "./slides/s06-tech";
import { DemoSlide } from "./slides/s07-demo";
import { CloseSlide } from "./slides/s08-close";
import "./pitch.css";

// Diorama sofort laden und dauerhaft gemountet halten (kein Ladeeinbruch auf Folie 05)
const Diorama = dynamic(() => import("@/modules/landing/client/scene/diorama/Diorama").then((m) => m.Diorama), { ssr: false });
const DioramaPoster = dynamic(() => import("@/modules/landing/client/scene/diorama/DioramaPoster").then((m) => m.DioramaPoster), { ssr: false });

const W = 1920;
const H = 1080;
const NOTES_W = 560;

/** Lage der Diorama-Ebene je Folie (Anteile der Bühne). */
const DIO_RECT: Record<number, { x: number; y: number; w: number; h: number }> = {
  0: { x: 0.4, y: 0.06, w: 0.6, h: 0.88 },
  4: { x: 0.22, y: 0, w: 0.78, h: 1 },
};
/** Weiche Kante zur Textspalte (Maske, keine Dekoration) */
const DIO_MASK: Record<number, string> = {
  0: "linear-gradient(90deg, transparent 0%, #000 8%)",
  4: "linear-gradient(90deg, transparent 0%, transparent 12%, #000 36%)",
};

type Fit = { s: number; left: number; top: number };

export function PitchDeck({ notes = false }: { notes?: boolean }) {
  const [pos, setPos] = useState<DeckPos>({ slide: 0, step: 0 });
  const [ready, setReady] = useState(false);
  const [fit, setFit] = useState<Fit>({ s: 1, left: 0, top: 0 });
  const [hideProgress, setHideProgress] = useState(false);
  const [curtain, setCurtain] = useState(false);
  const [idle, setIdle] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [warm, setWarm] = useState(true);
  const reduced = useReducedMotion();
  const router = useRouter();

  const viewportRef = useRef<HTMLDivElement>(null);
  const slideEls = useRef<(HTMLDivElement | null)[]>([]);
  const shownRef = useRef<number | null>(null);
  const localRef = useRef(false);
  const idRef = useRef("");
  const chanRef = useRef<BroadcastChannel | null>(null);
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  // Start: Hash lesen, WebGL prüfen
  useEffect(() => {
    const p = parseHash(window.location.hash);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p) setPos(p);
    setWebgl(canRenderWebGL());
    setReady(true);
    const t = window.setTimeout(() => setWarm(false), 3000);
    const onHash = () => {
      const h = parseHash(window.location.hash);
      if (!h) return;
      localRef.current = true;
      setPos((c) => (c.slide === h.slide && c.step === h.step ? c : h));
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  // Hash synchron halten (ohne History-Einträge)
  useEffect(() => {
    if (!ready) return;
    const h = toHash(pos);
    if (window.location.hash !== h) window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${h}`);
  }, [pos, ready]);

  // Bühne auf 16:9 einpassen (Letterbox)
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const s = Math.min(w / W, h / H);
      setFit({ s, left: Math.round((w - W * s) / 2), top: Math.round((h - H * s) / 2) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const goLiveLocal = useCallback(() => {
    setCurtain(true);
    router.prefetch("/present");
    window.setTimeout(() => router.push("/present"), 520);
  }, [router]);

  // BroadcastChannel: Presenter-Fenster folgen dem Deck (und umgekehrt)
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    idRef.current = Math.random().toString(36).slice(2);
    const ch = new BroadcastChannel(CHANNEL);
    chanRef.current = ch;
    ch.onmessage = (e: MessageEvent<DeckMessage>) => {
      const m = e.data;
      if (!m || m.from === idRef.current) return;
      if (m.type === "hello") ch.postMessage({ type: "pos", pos: posRef.current, from: idRef.current } satisfies DeckMessage);
      if (m.type === "pos") {
        const p = clampPos(m.pos);
        const c = posRef.current;
        if (c.slide !== p.slide || c.step !== p.step) {
          setPos(p);
        }
      }
      if (m.type === "live" && !notes) goLiveLocal();
    };
    ch.postMessage({ type: "hello", from: idRef.current } satisfies DeckMessage);
    return () => {
      ch.close();
      chanRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes]);

  useEffect(() => {
    if (!ready) return;
    // nur eigene Navigation senden (nicht Initialzustand, nicht Fremdzustand)
    if (!localRef.current) return;
    localRef.current = false;
    chanRef.current?.postMessage({ type: "pos", pos, from: idRef.current } satisfies DeckMessage);
  }, [pos, ready]);

  const goLive = useCallback(() => {
    chanRef.current?.postMessage({ type: "live", from: idRef.current } satisfies DeckMessage);
    if (!notes) goLiveLocal();
  }, [notes, goLiveLocal]);

  // Folienwechsel: ruhige Überblende
  useLayoutEffect(() => {
    if (!ready) return;
    const cur = slideEls.current[pos.slide];
    const prev = shownRef.current;
    if (prev === pos.slide || !cur) return;
    slideEls.current.forEach((el, i) => {
      if (!el || i === pos.slide || i === prev) return;
      gsap.killTweensOf(el);
      gsap.set(el, { autoAlpha: 0 });
    });
    const old = prev != null ? slideEls.current[prev] : null;
    gsap.killTweensOf(cur);
    if (prev == null || reduced) {
      if (old) gsap.set(old, { autoAlpha: 0 });
      gsap.set(cur, { autoAlpha: 1, scale: 1 });
    } else {
      if (old) {
        gsap.killTweensOf(old);
        gsap.to(old, { autoAlpha: 0, scale: 0.985, duration: 0.5, ease: "power2.inOut", onComplete: () => void gsap.set(old, { scale: 1 }) });
      }
      gsap.fromTo(cur, { autoAlpha: 0, scale: 1.012 }, { autoAlpha: 1, scale: 1, duration: 0.75, delay: 0.14, ease: "power2.out" });
    }
    shownRef.current = pos.slide;
  }, [pos.slide, ready, reduced]);

  // Tastatur
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      let handled = true;
      localRef.current = true;
      if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "PageDown" || k === "Enter") setPos((p) => nextPos(p));
      else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") setPos((p) => prevPos(p));
      else if (k === "Home") setPos({ slide: 0, step: 0 });
      else if (k === "End") setPos({ slide: SLIDE_COUNT - 1, step: 0 });
      else if (/^[1-9]$/.test(k) && Number(k) <= SLIDE_COUNT) setPos({ slide: Number(k) - 1, step: 0 });
      else if (k === "r" || k === "R") setPos({ slide: 0, step: 0 });
      else if (k === "h" || k === "H") setHideProgress((v) => !v);
      else if (k === "f" || k === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (k === "l" || k === "L") goLive();
      else if (k === "n" || k === "N") window.open("/pitch/notes", "foresight-pitch-notes", "popup,width=900,height=700");
      else handled = false;
      if (handled) e.preventDefault();
      else localRef.current = false;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goLive]);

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
    };
  }, []);

  // Diorama-Ebene
  const dioOn = pos.slide in DIO_RECT;
  const [dioSlide, setDioSlide] = useState(0);
  const [dioRun, setDioRun] = useState(true);
  useEffect(() => {
    if (dioOn) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDioSlide(pos.slide);
      setDioRun(true);
      return;
    }
    const t = window.setTimeout(() => setDioRun(false), 1000);
    return () => window.clearTimeout(t);
  }, [dioOn, pos.slide]);
  const rect = DIO_RECT[dioSlide];
  const zone = pos.slide === 4 ? (TOUR[pos.step] ?? null) : null;

  const theme = SLIDES[pos.slide].theme;
  const progress = (pos.slide + (pos.step + 1) / SLIDES[pos.slide].steps) / SLIDE_COUNT;

  const slideProps = (i: number) => ({ active: ready && pos.slide === i, step: pos.slide === i ? pos.step : 0 });

  return (
    <div className="pitch-root" data-idle={idle && !notes} data-theme={theme} aria-roledescription="Präsentation">
      <div ref={viewportRef} className="pitch-viewport" style={notes ? { right: NOTES_W } : undefined}>
        <div
          className="pitch-stage"
          style={{ transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.s})`, visibility: ready ? "visible" : "hidden" }}
        >
          {/* Platzhalter unter der Diorama-Ebene: Folien liegen darüber */}
          {SLIDES.map((s, i) => (
            <div
              key={s.id}
              ref={(el) => {
                slideEls.current[i] = el;
              }}
              className="pitch-slide"
              aria-hidden={pos.slide !== i}
              style={{ zIndex: i === 0 || i === 4 ? 3 : 2 }}
            >
              {i === 0 && <TitleSlide {...slideProps(0)} />}
              {i === 1 && <ProblemSlide {...slideProps(1)} />}
              {i === 2 && <SolutionSlide {...slideProps(2)} />}
              {i === 3 && <HowSlide {...slideProps(3)} />}
              {i === 4 && <SiteSlide {...slideProps(4)} />}
              {i === 5 && <TechSlide {...slideProps(5)} />}
              {i === 6 && <DemoSlide {...slideProps(6)} onLive={goLive} />}
              {i === 7 && <CloseSlide {...slideProps(7)} />}
            </div>
          ))}
          <div className="pitch-progress" data-hidden={hideProgress || pos.slide === 0}>
            <div style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>

        {/* Diorama: echte Pixel (scharf bis 4K), unter den Folientexten */}
        {webgl !== null && rect && (
          <div
            className="pitch-diorama"
            data-on={dioOn}
            style={{
              left: fit.left + rect.x * W * fit.s,
              top: fit.top + rect.y * H * fit.s,
              width: rect.w * W * fit.s,
              height: rect.h * H * fit.s,
              zIndex: 1,
              maskImage: DIO_MASK[dioSlide],
              WebkitMaskImage: DIO_MASK[dioSlide],
            }}
          >
            {webgl ? (
              <Diorama interactive={false} selectedZone={zone} paused={!(dioRun || warm)} quality="high" />
            ) : (
              <DioramaPoster />
            )}
          </div>
        )}
        <div className="pitch-curtain" data-on={curtain} />
      </div>
      {notes && <NotesPanel pos={pos} width={NOTES_W} />}
    </div>
  );
}
