"use client";

import { gsap } from "gsap";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PresentationMode } from "@/shared/contracts/presentation";
import { ForesightMark } from "@/shared/ui/logo";
import { keyToAction } from "../../model/state";
import { DECK_HANDLES_KEYS, DeckView, LIVE_SLIDE, PITCH_SLIDE_COUNT } from "../deck-adapter";
import { CountUp, toggleFullscreen, useIdle, useNow, useReducedMotion, useStageScale } from "../present-parts";
import { useBeamerStats, usePolled, usePresentationSync, useSource } from "../use-presentation";
import { GermanyMap, type GermanyMapHandle } from "./germany-map";
import { ActivityList, DEFAULT_JOIN_URL, displayUrl, Kpis } from "./parts";
import { QrCode } from "./qr";
import "../present.css";

const W = 1920;
const H = 1080;

/** Lage des QR-Codes je Modus (Bühnenpixel). Ein Element, das zwischen den Lagen wandert. */
const QR = {
  invite: { left: 250, top: 190, width: 700 },
  map: { left: 1584, top: 784, width: 240 },
} as const;

const DECK_NAV_KEYS = new Set(["ArrowRight", "ArrowDown", " ", "PageDown", "Enter", "ArrowLeft", "ArrowUp", "PageUp", "Backspace", "Home", "End"]);

/** Kartenfläche (Bühnenpixel) */
const MAP_BOX = { left: 470, top: 20, width: 990, height: 1040 };

/**
 * Beamer: eine Seite, ein zentraler Zustand (pitch → invite → map → closing).
 * Folgt Server-Zustand und BroadcastChannel; ohne Control Room steuern die Tasten direkt.
 * Zeigt nie Admin-Elemente, Fehlermeldungen oder Verbindungsprobleme – bei Ausfall bleibt der letzte Stand stehen.
 */
export function PresentShell() {
  const source = useSource();
  const sync = usePresentationSync(source, "beamer");
  const state = sync.state;
  const mode: PresentationMode = state?.mode ?? "pitch";
  const demo = state?.demo ?? false;
  const stats = useBeamerStats(source, demo);
  const event = usePolled(source ? source.eventsCurrent : null, 5000);
  const joinUrl = event.data?.joinUrl ?? stats.data?.event?.joinUrl ?? DEFAULT_JOIN_URL;

  const stage = useStageScale(W, H);
  const reduced = useReducedMotion();
  const idle = useIdle(2000);
  const now = useNow(5000);

  const deckRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const inviteRef = useRef<HTMLDivElement>(null);
  const mapLayerRef = useRef<HTMLDivElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GermanyMapHandle>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const shown = useRef<PresentationMode | null>(null);
  const mapActive = mode === "map" || mode === "closing";
  // Deck (WebGL) erst laden, wenn der Pitch einmal gezeigt wurde: ein Neuladen im Kartenmodus bleibt leicht
  const [deckMounted, setDeckMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmaliges Einschalten
    if (mode === "pitch" && state) setDeckMounted(true);
  }, [mode, state]);

  /* ───────── Choreografie ───────── */
  useLayoutEffect(() => {
    if (!state) return;
    const from = shown.current;
    const to = state.mode;
    if (from === to) return;
    shown.current = to;
    const r = {
      deck: deckRef.current!,
      qr: qrRef.current!,
      invite: inviteRef.current!,
      map: mapLayerRef.current!,
      side: sideRef.current!,
      closing: closingRef.current!,
      glow: glowRef.current!,
    };
    if (Object.values(r).some((el) => !el)) return;
    tl.current?.kill();
    const d = reduced || from === null ? 0 : 1;
    const t = gsap.timeline({ defaults: { ease: "power3.inOut", overwrite: "auto" } });
    tl.current = t;

    // Deck
    t.to(r.deck, to === "pitch" ? { autoAlpha: 1, scale: 1, duration: 0.7 * d, ease: "power2.out" } : { autoAlpha: 0, scale: 0.985, duration: 0.55 * d, ease: "power2.in" }, to === "pitch" ? 0.15 * d : 0);

    // QR
    if (to === "invite") {
      const fromHidden = from === "pitch" || from === "closing" || from === null;
      if (fromHidden) {
        gsap.set(r.qr, { ...QR.invite, scale: 0.9, rotateX: 18, transformPerspective: 1400, autoAlpha: 0, "--reveal": 0 });
        gsap.set(r.glow, { autoAlpha: 0, scale: 0.7 });
      }
      t.to(r.glow, { autoAlpha: 1, scale: 1, duration: 1.4 * d, ease: "power2.out" }, 0.25 * d);
      t.to(r.qr, { ...QR.invite, scale: 1, rotateX: 0, autoAlpha: 1, duration: 1.0 * d, ease: "expo.out" }, 0.35 * d);
      t.to(r.qr, { "--reveal": 1, duration: 1.1 * d, ease: "power2.out" }, 0.55 * d);
      t.fromTo(r.invite.querySelectorAll("[data-in]"), { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.8 * d, stagger: 0.08 * d, ease: "power3.out" }, 0.6 * d);
      t.to(r.invite, { autoAlpha: 1, duration: 0.01 }, 0.55 * d);
    } else {
      t.to(r.invite, { autoAlpha: 0, duration: 0.45 * d, ease: "power2.in" }, 0);
      t.to(r.glow, { autoAlpha: 0, duration: 0.6 * d }, 0);
      if (to === "map") {
        gsap.set(r.qr, { "--reveal": 1 });
        t.to(r.qr, { ...QR.map, scale: 1, rotateX: 0, autoAlpha: 1, duration: 1.15 * d, ease: "power3.inOut" }, from === "invite" ? 0.1 * d : 0.5 * d);
      } else {
        t.to(r.qr, { autoAlpha: 0, scale: 0.92, duration: 0.45 * d, ease: "power2.in" }, 0);
      }
    }

    // Karte
    if (to === "map") {
      const enter = from !== "closing";
      if (enter) gsap.set(r.map, { x: 0, scale: 0.97 });
      t.to(r.map, { autoAlpha: 1, x: 0, scale: 1, duration: 1.3 * d, ease: "power2.out" }, (from === "invite" ? 0.45 : 0.25) * d);
      if (enter) t.call(() => mapRef.current?.intro(), [], (from === "invite" ? 0.45 : 0.25) * d);
      t.fromTo(r.side.querySelectorAll("[data-in]"), { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.8 * d, stagger: 0.1 * d, ease: "power3.out" }, 0.9 * d);
      t.to(r.side, { autoAlpha: 1, duration: 0.01 }, 0.85 * d);
    } else if (to === "closing") {
      t.to(r.map, { autoAlpha: 0.42, x: 430, scale: 0.92, duration: 1.4 * d }, 0);
      t.to(r.side, { autoAlpha: 0, duration: 0.4 * d }, 0);
    } else {
      t.to(r.map, { autoAlpha: 0, scale: 0.97, duration: 0.5 * d, ease: "power2.in" }, 0);
      t.to(r.side, { autoAlpha: 0, duration: 0.4 * d }, 0);
    }

    // Abschluss
    if (to === "closing") {
      t.to(r.closing, { autoAlpha: 1, duration: 0.01 }, 0.45 * d);
      t.fromTo(r.closing.querySelectorAll("[data-in]"), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.9 * d, stagger: 0.12 * d, ease: "power3.out" }, 0.5 * d);
    } else {
      t.to(r.closing, { autoAlpha: 0, duration: 0.4 * d }, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur Moduswechsel lösen die Choreografie aus
  }, [state?.mode, reduced, !!state]);

  useEffect(() => () => void tl.current?.kill(), []);

  /* ───────── Tasten (Capture-Phase: das Deck erhält keine eigenen Tasten) ───────── */
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });
  const command = sync.command;
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const s = stateRef.current;
      // Neues Deck blättert Unterschritte selbst und meldet nur Folienwechsel (onSlideChange)
      if (s?.mode === "pitch" && DECK_HANDLES_KEYS && DECK_NAV_KEYS.has(e.key)) return;
      e.stopImmediatePropagation();
      if (!s) return;
      const a = keyToAction(e.key, s, PITCH_SLIDE_COUNT, LIVE_SLIDE);
      if (!a) return;
      e.preventDefault();
      if (a.kind === "fullscreen") toggleFullscreen();
      else command(a.patch);
    },
    [command],
  );
  useEffect(() => {
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [onKey]);

  // Vom Deck gemeldeter Wechsel: Weiter nach der Live-Folie heißt Einladen (Vertrag: „live“ endet mit invite)
  const onSlideChange = useCallback(
    (n: number) => {
      const s = stateRef.current;
      if (s?.mode === "pitch" && s.slide === LIVE_SLIDE && n === LIVE_SLIDE + 1) command({ mode: "invite" });
      else command({ slide: n });
    },
    [command],
  );
  const onLive = useCallback(() => command({ mode: "invite" }), [command]);

  const scale = stage?.scale ?? 1;
  const left = stage ? (window.innerWidth - W * scale) / 2 : 0;
  const top = stage ? (window.innerHeight - H * scale) / 2 : 0;
  const counts = stats.data?.counts;
  const ready = !!stage && !!state;

  return (
    <div className="fp-root" data-idle={idle} data-mode={mode}>
      {/* Bühne */}
      <div className="fp-stage" style={{ transform: `translate(${left}px, ${top}px) scale(${scale})`, visibility: ready ? "visible" : "hidden" }}>
        <div className="fp-grain" />

        {/* Karte */}
        <div ref={mapLayerRef} className="fp-layer" style={{ transformOrigin: "50% 50%" }}>
          <div style={{ position: "absolute", ...MAP_BOX }}>
            <GermanyMap
              ref={mapRef}
              stats={stats.data}
              active={mapActive}
              quiet={mode === "closing"}
              width={MAP_BOX.width}
              height={MAP_BOX.height}
              pixelScale={scale * (stage?.dpr ?? 1)}
              reduced={reduced}
            />
          </div>
        </div>

        {/* Karte: Kopf, Kennzahlen, Aktivität */}
        <div ref={sideRef} className="fp-layer">
          <div data-in style={{ position: "absolute", left: 96, top: 84 }}>
            <Brand />
          </div>
          <div data-in style={{ position: "absolute", left: 96, top: 170, display: "flex", alignItems: "center", gap: 14 }}>
            <span className="fp-live-dot" />
            <span className="fp-eyebrow">Live</span>
          </div>
          <div data-in style={{ position: "absolute", left: 96, bottom: 96 }}>
            <Kpis counts={counts} />
          </div>
          {event.data?.title && (
            <div data-in style={{ position: "absolute", left: 96, top: 214, width: 380, fontSize: 26, lineHeight: 1.3, color: "var(--fp-dim)" }}>
              {event.data.title}
            </div>
          )}
          <div data-in style={{ position: "absolute", left: 1470, top: 92, width: 360 }}>
            <div style={{ fontSize: 22, fontWeight: 600, color: "var(--fp-dim)", marginBottom: 14, letterSpacing: "0.01em" }}>Gerade passiert</div>
            <ActivityList activity={stats.data?.activity ?? []} now={now ?? 0} />
          </div>
          <div data-in style={{ position: "absolute", left: 1584, top: 736, width: 240, textAlign: "center", fontSize: 20, color: "var(--fp-dim)" }}>
            Noch nicht dabei?
          </div>
        </div>

        {/* Einladung */}
        <div ref={glowRef} className="fp-layer" style={{ pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              left: QR.invite.left - 260,
              top: QR.invite.top - 260,
              width: QR.invite.width + 520,
              height: QR.invite.width + 520,
              background: "radial-gradient(closest-side, rgba(91,141,239,0.32), rgba(91,141,239,0.08) 55%, transparent)",
            }}
          />
        </div>
        <div ref={inviteRef} className="fp-layer">
          <div style={{ position: "absolute", left: 1070, top: 0, bottom: 0, width: 760, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div data-in style={{ marginBottom: 40 }}>
              <Brand />
            </div>
            <h1 data-in style={{ fontSize: 104, lineHeight: 1.02, fontWeight: 650, letterSpacing: "-0.035em", margin: 0 }}>
              Scannen.
              <br />
              Mitmachen.
            </h1>
            <p data-in style={{ fontSize: 36, lineHeight: 1.35, color: "var(--fp-dim)", margin: "36px 0 0", maxWidth: 680 }}>
              Ihr Unternehmen erscheint live auf der Karte – mit passenden Ausschreibungen.
            </p>
            <p data-in style={{ fontSize: 32, fontWeight: 550, margin: "48px 0 0", color: "var(--fp-fg)", letterSpacing: "-0.005em" }}>
              {displayUrl(joinUrl)}
            </p>
            <div data-in style={{ marginTop: 64, display: "flex", alignItems: "center", gap: 18, fontSize: 30, color: "var(--fp-dim)" }}>
              <span className="fp-live-dot" />
              <span>
                <CountUp value={counts?.joined ?? 0} className="font-semibold text-[var(--fp-fg)]" />{" "}
                {(counts?.joined ?? 0) === 1 ? "Unternehmen ist dabei" : "Unternehmen sind dabei"}
              </span>
            </div>
          </div>
        </div>

        {/* QR (wandert zwischen Einladung und Karte) */}
        <div ref={qrRef} className="fp-qr" style={{ ...QR.invite, height: "auto", aspectRatio: "1 / 1" }}>
          <QrCode text={joinUrl} label={`QR-Code: ${displayUrl(joinUrl)}`} />
        </div>

        {/* Abschluss */}
        <div ref={closingRef} className="fp-layer">
          <div style={{ position: "absolute", left: 120, top: 0, bottom: 0, width: 980, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div data-in style={{ marginBottom: 56 }}>
              <Brand big />
            </div>
            <h1 data-in style={{ fontSize: 128, lineHeight: 0.98, fontWeight: 680, letterSpacing: "-0.04em", margin: 0 }}>
              Weniger suchen.
              <br />
              <span style={{ color: "var(--fp-accent-2)" }}>Mehr bauen.</span>
            </h1>
            <p data-in style={{ fontSize: 34, lineHeight: 1.4, color: "var(--fp-dim)", margin: "40px 0 0", maxWidth: 820 }}>
              Foresight bringt Bauunternehmen und öffentliche Ausschreibungen zusammen, die wirklich zueinander passen.
            </p>
            <div data-in style={{ display: "flex", gap: 72, marginTop: 72 }}>
              <ClosingStat value={counts?.joined ?? 0} label={demo ? "Unternehmen (Demo)" : "Unternehmen heute live"} />
              <ClosingStat value={counts?.analyzed ?? 0} label="analysiert" />
              <ClosingStat value={counts?.matches ?? 0} label="passende Ausschreibungen" accent />
            </div>
            <p data-in style={{ fontSize: 30, margin: "80px 0 0", color: "var(--fp-fg)", fontWeight: 550 }}>
              Vielen Dank.
            </p>
          </div>
        </div>

        {demo && <div className="fp-demo-badge">Demo · simulierte Teilnehmer</div>}
        {source?.kind === "fixture" && <div className="fp-dev-tag">Entwicklung · {source.label}</div>}
      </div>

      {/* Pitch-Deck (eigene Letterbox, über der Bühne) */}
      <div ref={deckRef} className="fp-deck-layer">
        {state && deckMounted && <DeckView slide={state.slide} onSlideChange={onSlideChange} onLive={onLive} joinUrl={joinUrl} />}
        {demo && <div className="fp-demo-badge" style={{ position: "fixed", top: 24, scale: Math.max(0.5, scale) }}>Demo · simulierte Teilnehmer</div>}
      </div>
    </div>
  );
}

function Brand({ big = false }: { big?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: big ? 18 : 14 }}>
      <ForesightMark tone="onDark" className={big ? "size-[52px]" : "size-[40px]"} />
      <span style={{ fontSize: big ? 50 : 38, fontWeight: 620, letterSpacing: "-0.015em", lineHeight: 1 }}>Foresight</span>
    </span>
  );
}

function ClosingStat({ value, label, accent }: { value: number; label: string; accent?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 96, lineHeight: 1, fontWeight: 650, letterSpacing: "-0.035em", color: accent ? "var(--fp-accent-2)" : "var(--fp-fg)" }}>
        <CountUp value={value} duration={1600} />
      </span>
      <span style={{ fontSize: 24, color: "var(--fp-dim)" }}>{label}</span>
    </div>
  );
}
