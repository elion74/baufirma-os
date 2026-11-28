"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";

export type SlideProps = {
  active: boolean;
  step: number;
};

/** Prozentfreies Ease-Set: ruhig, „keynote“-artig. */
export const EASE = {
  out: "power3.out",
  inOut: "power2.inOut",
  expo: "expo.out",
};

export function useReducedMotion() {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setR(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * GSAP-Timeline pro Folie mit Labels `s0`, `s1`, … (Ende des jeweiligen Unterschritts).
 * - Betreten vorwärts: spielt bis `s0`.
 * - Betreten rückwärts/Deep-Link: springt ohne Animation zum Label des Schritts.
 * - Schritt vor: spielt bis zum Label; Schritt zurück: spielt schnell rückwärts.
 * - Verlassen: nach der Ausblende alles zurücksetzen (wieder abspielbar).
 * - prefers-reduced-motion: immer sofortige Zustände.
 */
export function useStepTimeline(
  scope: React.RefObject<HTMLElement | null>,
  active: boolean,
  step: number,
  build: (tl: gsap.core.Timeline, ctx: { reduced: boolean }) => void,
) {
  const reduced = useReducedMotion();
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const ctxRef = useRef<gsap.Context | null>(null);
  const stepRef = useRef(step);
  const buildRef = useRef(build);
  useIso(() => {
    buildRef.current = build;
  });

  // Betreten / Verlassen
  useIso(() => {
    if (!active) {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const t = window.setTimeout(() => {
        ctx.revert();
        if (ctxRef.current === ctx) {
          ctxRef.current = null;
          tlRef.current = null;
        }
      }, 700);
      return () => window.clearTimeout(t);
    }
    ctxRef.current?.revert();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ paused: true });
      buildRef.current(tl, { reduced });
      tlRef.current = tl;
    }, scope.current ?? undefined);
    ctxRef.current = ctx;
    const tl = tlRef.current!;
    const label = `s${step}`;
    if (reduced || step > 0) tl.seek(label, false);
    else tl.tweenTo(label);
    stepRef.current = step;
  }, [active]);

  // Unterschritte
  useEffect(() => {
    const tl = tlRef.current;
    if (!active || !tl || stepRef.current === step) return;
    const label = `s${step}`;
    const back = step < stepRef.current;
    stepRef.current = step;
    tl.pause();
    if (reduced) tl.seek(label, false);
    else if (back) {
      const d = Math.abs(tl.time() - tl.labels[label]);
      tl.tweenTo(label, { duration: Math.min(0.55, d), ease: EASE.inOut });
    } else tl.tweenTo(label);
  }, [active, step, reduced]);

  useEffect(() => () => ctxRef.current?.revert(), []);
}
