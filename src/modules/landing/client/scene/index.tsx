"use client";

/**
 * Öffentliche API der Landing-3D-Szene „Jede Baustelle beginnt als Linie".
 *
 *   const SiteScene = dynamic(() => import("@/modules/landing/client/scene"), { ssr: false });
 *   <SiteScene progress={progressRef} quality="high" paused={!visible} />
 *
 * progress: 0–0.25 Plan · 0.25–0.55 Materialisieren · 0.55–0.80 Verbinden · 0.80–1.00 Planansicht
 */
export { SiteScene, default } from "./SiteCanvas";
export type { SiteSceneProps, SceneStats } from "./SiteCanvas";
export { ScenePoster } from "./ScenePoster";
export { canRenderWebGL } from "./webgl";
