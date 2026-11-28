"use client";

import { useEffect, useRef, useState } from "react";

const DURATION = 600;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Zählt beim ersten Erscheinen in 600 ms hoch; spätere Änderungen springen direkt. Reduced-Motion → sofort. */
export function CountUp({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const [shown, setShown] = useState(0);
  const animated = useRef(false);

  useEffect(() => {
    if (animated.current || prefersReducedMotion() || value === 0) {
      animated.current = true;
      // Wert direkt übernehmen (kein Effekt-Kaskaden-Problem: einmaliger Sync nach externer Änderung)
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    animated.current = true;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / DURATION);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(eased * value));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={className}>
      <span aria-hidden="true">{shown.toLocaleString("de-DE")}</span>
      <span className="sr-only">{value.toLocaleString("de-DE")}</span>
    </span>
  );
}
