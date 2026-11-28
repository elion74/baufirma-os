"use client";

import { lazy, Suspense, useSyncExternalStore } from "react";
import { cn } from "@/shared/lib/utils";
import { Bautafel } from "./bautafel";

/** Desktop-Story (GSAP + Bühne) wird NUR geladen, wenn Desktop & Motion erlaubt & WebGL vorhanden. */
// React.lazy statt next/dynamic: der Chunk wird erst beim ersten Rendern angefragt (kein Preload auf Mobil).
const Story = lazy(() => import("./story"));

const QUERY = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";

let webgl: boolean | null = null;
function hasWebGL() {
  // TODO(Orchestrator): nach Merge von WP5a durch canRenderWebGL() aus "@/modules/landing/client/scene" ersetzen
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement("canvas");
    webgl = !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    webgl = false;
  }
  return webgl;
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getMode = () => (window.matchMedia(QUERY).matches && hasWebGL() ? "story" : "sign");
const getServerMode = () => "pending" as const;

export function Landing() {
  const mode = useSyncExternalStore(subscribe, getMode, getServerMode);

  if (mode === "story")
    return (
      <Suspense fallback={<div className="bg-night min-h-svh" />}>
        <Story />
      </Suspense>
    );
  return (
    // Vor der Hydration entscheidet CSS: Desktop sieht eine leere Nachtfläche statt Bautafel-Flackern.
    <div className={cn(mode === "pending" && "md:motion-safe:invisible")}>
      <Bautafel />
    </div>
  );
}
