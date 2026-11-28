"use client";

/**
 * Öffentliche API der 3D-Szenen.
 *
 * Diorama (Overview, Architekturmodell):
 *   const Diorama = dynamic(() => import("@/modules/landing/client/scene").then((m) => m.Diorama), { ssr: false });
 *   <Diorama highlights={...} selectedZone={zone} onZoneSelect={setZone} paused={!visible} />
 *   Fallback ohne WebGL: <DioramaPoster /> (canRenderWebGL()).
 *
 * SiteScene (Landing-Scrollstory, Legacy):
 *   const SiteScene = dynamic(() => import("@/modules/landing/client/scene"), { ssr: false });
 *   <SiteScene progress={progressRef} quality="high" paused={!visible} />
 */
export { SiteScene, default } from "./SiteCanvas";
export type { SiteSceneProps, SceneStats } from "./SiteCanvas";
export { ScenePoster } from "./ScenePoster";
export { canRenderWebGL } from "./webgl";
export { Diorama } from "./diorama/Diorama";
export type { DioramaStats, DioramaExtraProps } from "./diorama/Diorama";
export { DioramaPoster } from "./diorama/DioramaPoster";
export type { DioramaProps, ZoneId, ZoneHighlight } from "./diorama";
export { ZONE_LABEL } from "./diorama";
