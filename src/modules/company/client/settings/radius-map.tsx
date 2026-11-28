"use client";

/**
 * Kleine Umkreis-Karte für die Einstellungen. Nutzt Basiskarte und Geometrie-Helfer des
 * Kartenmoduls; der Kreis folgt dem Schieberegler per rAF-Interpolation.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import "@/modules/opportunities/client/map/map.css";

import type * as GeoJSON from "geojson";
import { Map as MLMap, NavigationControl, AttributionControl, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { circleRing } from "@/modules/opportunities/client/map/geo";
import { FONT_REG, STYLE_URL, restyleBasemap } from "@/modules/opportunities/client/map/style";
import type { GeoPoint } from "@/shared/view-models";

export type RadiusPoint = { id: string; point: GeoPoint; distanceKm: number; fit: boolean };

type Props = {
  center: GeoPoint;
  radiusKm: number;
  points: RadiusPoint[];
  label: string;
};

const BRAND = "#1F5FBF";
const TWEEN_MS = 280;
const LOAD_TIMEOUT_MS = 8000;

let workerSet = false;
function ensureWorkerUrl() {
  if (workerSet) return;
  workerSet = true;
  try {
    setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
  } catch {
    /* Standard behalten */
  }
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

function circleBounds(c: GeoPoint, km: number): [[number, number], [number, number]] {
  const dLat = km / 111.32;
  const dLng = km / (111.32 * Math.cos((c.lat * Math.PI) / 180));
  return [
    [c.lng - dLng, c.lat - dLat],
    [c.lng + dLng, c.lat + dLat],
  ];
}

function areaData(c: GeoPoint, km: number, label: string): GeoJSON.FeatureCollection {
  const ring = circleRing(c, km, 128);
  const world: [number, number][] = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  const bottom = ring[Math.round(ring.length / 2)]!;
  return {
    type: "FeatureCollection",
    features: [
      { type: "Feature", geometry: { type: "Polygon", coordinates: [world, [...ring].reverse()] }, properties: { kind: "mask" } },
      { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: { kind: "area" } },
      { type: "Feature", geometry: { type: "LineString", coordinates: ring }, properties: { kind: "ring" } },
      { type: "Feature", geometry: { type: "Point", coordinates: bottom }, properties: { kind: "label", text: `${Math.round(km)} km` } },
      { type: "Feature", geometry: { type: "Point", coordinates: [c.lng, c.lat] }, properties: { kind: "hq", text: label } },
    ],
  };
}

function pointData(points: RadiusPoint[], km: number): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.point.lng, p.point.lat] },
      properties: { id: p.id, state: p.distanceKm > km ? "out" : p.fit ? "fit" : "in" },
    })),
  };
}

export default function RadiusMap({ center, radiusKm, points, label }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const shownRef = useRef(radiusKm);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(() =>
    typeof window !== "undefined" && !hasWebGL() ? "error" : "loading",
  );
  const live = useRef({ center, points, label });
  useEffect(() => {
    live.current = { center, points, label };
  });

  // Karte einmalig erzeugen
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !hasWebGL()) return;
    let loaded = false;
    let map: MLMap;
    try {
      ensureWorkerUrl();
      map = new MLMap({
        container: el,
        style: STYLE_URL,
        bounds: circleBounds(live.current.center, shownRef.current),
        fitBoundsOptions: { padding: 32 },
        attributionControl: false,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        fadeDuration: 0,
      });
    } catch {
      queueMicrotask(() => setStatus("error"));
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    const timer = window.setTimeout(() => !loaded && setStatus("error"), LOAD_TIMEOUT_MS);
    map.on("error", (e) => {
      if (!loaded && !("tile" in e && e.tile)) setStatus("error");
    });
    map.on("load", () => {
      loaded = true;
      window.clearTimeout(timer);
      restyleBasemap(map);
      const { center: c, points: p, label: l } = live.current;
      map.addSource("rs-area", { type: "geojson", data: areaData(c, shownRef.current, l) });
      map.addSource("rs-pts", { type: "geojson", data: pointData(p, shownRef.current) });
      map.addLayer({ id: "rs-mask", type: "fill", source: "rs-area", filter: ["==", ["get", "kind"], "mask"], paint: { "fill-color": "#FAFAF9", "fill-opacity": 0.55 } });
      map.addLayer({ id: "rs-fill", type: "fill", source: "rs-area", filter: ["==", ["get", "kind"], "area"], paint: { "fill-color": BRAND, "fill-opacity": 0.05 } });
      map.addLayer({ id: "rs-ring", type: "line", source: "rs-area", filter: ["==", ["get", "kind"], "ring"], paint: { "line-color": BRAND, "line-width": 1.5 } });
      map.addLayer({
        id: "rs-pt",
        type: "circle",
        source: "rs-pts",
        paint: {
          "circle-radius": ["match", ["get", "state"], "out", 3, 4.5],
          "circle-color": ["match", ["get", "state"], "fit", BRAND, "in", "#6E6E69", "#C4C4C0"],
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": ["match", ["get", "state"], "out", 0, 1.5],
          "circle-opacity": ["match", ["get", "state"], "out", 0.8, 1],
          "circle-radius-transition": { duration: 150 },
          "circle-color-transition": { duration: 150 },
        },
      });
      map.addLayer({
        id: "rs-hq",
        type: "circle",
        source: "rs-area",
        filter: ["==", ["get", "kind"], "hq"],
        paint: { "circle-radius": 5.5, "circle-color": "#1B1C1E", "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 2 },
      });
      map.addLayer({
        id: "rs-label",
        type: "symbol",
        source: "rs-area",
        filter: ["in", ["get", "kind"], ["literal", ["label", "hq"]]],
        layout: {
          "text-field": ["get", "text"],
          "text-font": FONT_REG,
          "text-size": 12,
          "text-anchor": ["match", ["get", "kind"], "hq", "left", "top"],
          "text-offset": ["match", ["get", "kind"], "hq", ["literal", [0.9, 0]], ["literal", [0, 0.5]]],
          "text-allow-overlap": true,
        },
        paint: { "text-color": ["match", ["get", "kind"], "hq", "#171717", BRAND], "text-halo-color": "#FAFAF9", "text-halo-width": 1.5 },
      });
      setStatus("ready");
    });
    return () => {
      window.clearTimeout(timer);
      try {
        map.remove();
      } catch {
        /* egal */
      }
      mapRef.current = null;
    };
  }, []);

  // Kreis animieren, danach Kamera nachführen
  const cLat = center.lat;
  const cLng = center.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const c = { lat: cLat, lng: cLng };
    const from = shownRef.current;
    const to = radiusKm;
    const draw = (km: number) => {
      shownRef.current = km;
      map.getSource<GeoJSONSource>("rs-area")?.setData(areaData(c, km, live.current.label));
      map.getSource<GeoJSONSource>("rs-pts")?.setData(pointData(live.current.points, km));
    };
    const fit = (duration: number) =>
      map.fitBounds(circleBounds(c, to), { padding: 32, duration: reducedMotion() ? 0 : duration, maxZoom: 11 });

    if (reducedMotion() || from === to) {
      draw(to);
      const t = window.setTimeout(() => fit(520), 0);
      return () => window.clearTimeout(t);
    }
    let raf = 0;
    let settle = 0;
    // Wächst der Kreis, zoomt die Karte gleichzeitig heraus; schrumpft er, erst danach hinein.
    const growing = to > from;
    if (growing) fit(TWEEN_MS + 260);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / TWEEN_MS);
      draw(from + (to - from) * easeOut(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else if (!growing) settle = window.setTimeout(() => fit(520), 180);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(settle);
    };
  }, [status, radiusKm, cLat, cLng]);

  // Punkte (Daten) aktualisieren
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    map.getSource<GeoJSONSource>("rs-pts")?.setData(pointData(points, shownRef.current));
  }, [status, points]);

  if (status === "error") {
    return (
      <div className="bg-muted grid h-full w-full place-items-center px-6 text-center">
        <div>
          <p className="text-foreground text-sm font-medium">Karte nicht verfügbar</p>
          <p className="text-muted-foreground mt-1 text-[0.8125rem]">Die Zahlen gelten trotzdem.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fs-map relative h-full w-full overflow-hidden bg-[#F3F3F2]">
      <div ref={containerRef} className="h-full w-full" role="img" aria-label={`Karte: Suchradius ${radiusKm} km um ${label}`} />
      {status === "loading" && (
        <div className="bg-muted pointer-events-none absolute inset-0 grid place-items-center">
          <span className="text-muted-foreground animate-pulse text-sm">Karte wird geladen …</span>
        </div>
      )}
    </div>
  );
}
