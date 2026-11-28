"use client";

/**
 * WP3 · OpportunityMap – MapLibre-Karte mit Score-Säulen (3D) bzw. Score-Kreisen (2D).
 * Erstellt die Karte genau einmal; Prop-Änderungen laufen über setData / Paint-Properties.
 */
import "maplibre-gl/dist/maplibre-gl.css";
import "./map.css";

import {
  AttributionControl,
  getWorkerUrl,
  Map as MLMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { boundsOf, columnFeatures, located, pointFeatures, radiusFeatures, TIER_COLOR } from "./geo";
import { InfoCard } from "./info-card";
import { addOverlayLayers, growExpr, LAYERS_2D, LAYERS_3D, restyleBasemap, STYLE_URL } from "./style";
import type { OpportunityMapProps } from "./types";

type View = "2d" | "3d";
type Status = "loading" | "ready" | "error";

const PITCH_3D = 55;
const BEARING_3D = -15;
const LOAD_TIMEOUT_MS = 8000;
const GROW_TOTAL_MS = 1300;

// ── Media-Queries als externer Store ──
function subscribeMedia(cb: () => void) {
  const qs = [window.matchMedia("(min-width: 1024px)"), window.matchMedia("(prefers-reduced-motion: reduce)")];
  qs.forEach((q) => q.addEventListener("change", cb));
  return () => qs.forEach((q) => q.removeEventListener("change", cb));
}
function mediaSnapshot(): string {
  const wide = window.matchMedia("(min-width: 1024px)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return `${wide ? 1 : 0}${reduced ? 1 : 0}`;
}
function useMedia() {
  const s = useSyncExternalStore(subscribeMedia, mediaSnapshot, () => "10");
  return { wide: s[0] === "1", reduced: s[1] === "1" };
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * MapLibre 6 leitet die Worker-URL aus `import.meta.url` ab – unter Turbopack zeigt das ins Leere.
 * Daher die Worker-Datei explizit als Asset referenzieren.
 */
function ensureWorkerUrl() {
  if (workerSet) return;
  workerSet = true;
  try {
    setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
  } catch {
    /* Standard behalten */
  }
  void getWorkerUrl;
}
let workerSet = false;

function prefersReduced(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function OpportunityMap({
  matches,
  company,
  selectedId,
  onSelect,
  onOpen,
  mode = "auto",
  className,
}: OpportunityMapProps) {
  const media = useMedia();
  const [userView, setUserView] = useState<View | null>(null);
  const view: View = userView ?? (mode === "auto" ? (media.wide && !media.reduced ? "3d" : "2d") : mode);

  const [status, setStatus] = useState<Status>(() =>
    typeof window !== "undefined" && !hasWebGL() ? "error" : "loading",
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const coordRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const focusCardRef = useRef(false);
  const fittedRef = useRef(false);
  const growRaf = useRef<number | null>(null);
  const grownRef = useRef(false);

  const pts = useMemo(() => located(matches), [matches]);
  const missing = matches.length - pts.length;
  const selected = useMemo(() => matches.find((m) => m.id === selectedId) ?? null, [matches, selectedId]);

  // Neueste Werte für Event-Handler der (einmal erzeugten) Karte
  const live = useRef({ pts, selectedId, view, onSelect });
  useEffect(() => {
    live.current = { pts, selectedId, view, onSelect };
  });

  // ── Säulen-Geometrie (zoomabhängig, damit die Säulen auf dem Schirm gleich groß bleiben) ──
  const refreshColumns = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource<GeoJSONSource>("fs-cols");
    const { pts: p, selectedId: sel, view: v } = live.current;
    if (!src || v !== "3d") return;
    src.setData(columnFeatures(p, map.getZoom(), map.getBearing(), sel));
  }, []);

  const setGrow = useCallback((t: number) => {
    const map = mapRef.current;
    if (!map || !map.getLayer("fs-columns")) return;
    map.setPaintProperty("fs-columns", "fill-extrusion-height", growExpr(t));
    map.setPaintProperty("fs-columns-cap", "fill-extrusion-base", growExpr(t));
    map.setPaintProperty("fs-columns-cap", "fill-extrusion-height", growExpr(t, ["get", "cap"]));
  }, []);

  const runGrow = useCallback(() => {
    if (growRaf.current !== null) cancelAnimationFrame(growRaf.current);
    if (prefersReduced()) {
      setGrow(10_000);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = now - start;
      setGrow(t);
      growRaf.current = t < GROW_TOTAL_MS ? requestAnimationFrame(tick) : null;
    };
    setGrow(0);
    growRaf.current = requestAnimationFrame(tick);
  }, [setGrow]);

  // ── Karte einmalig erzeugen ──
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasWebGL()) return;

    let map: MLMap;
    let loaded = false;
    let disposed = false;
    const fail = (reason: unknown) => {
      if (disposed || loaded) return;
      console.warn("[OpportunityMap] Fallback auf Liste:", reason);
      disposed = true;
      setStatus("error");
      try {
        map?.remove();
      } catch {
        /* egal */
      }
      mapRef.current = null;
    };

    const initView = live.current.view;
    try {
      ensureWorkerUrl();
      map = new MLMap({
        container,
        style: STYLE_URL,
        center: [12.1, 49.0],
        zoom: 7.5,
        pitch: initView === "3d" ? PITCH_3D : 0,
        bearing: initView === "3d" ? BEARING_3D : 0,
        maxPitch: 70,
        attributionControl: false,
        fadeDuration: 150,
      });
    } catch {
      queueMicrotask(() => setStatus("error"));
      return;
    }
    mapRef.current = map;
    map.addControl(new AttributionControl({ compact: false }), "bottom-right");
    map.addControl(new NavigationControl({ showCompass: true, visualizePitch: true }), "bottom-right");

    const timer = window.setTimeout(() => fail("timeout"), LOAD_TIMEOUT_MS);
    map.on("error", (e) => {
      // Einzelne Kachelfehler sind nicht fatal; Stil/Glyphen/Worker schon
      if (!loaded && !("tile" in e && e.tile)) fail(e.error ?? e);
    });

    map.on("load", () => {
      if (disposed) return;
      loaded = true;
      window.clearTimeout(timer);
      restyleBasemap(map);
      addOverlayLayers(map);
      try {
        map.setSky({ "sky-color": "#F1EFE9", "horizon-color": "#ECE9E2", "fog-color": "#F1EFE9", "fog-ground-blend": 0.85, "horizon-fog-blend": 0.6, "sky-horizon-blend": 0.6, "atmosphere-blend": 0 });
        map.setLight({ anchor: "viewport", color: "#ffffff", intensity: 0.32, position: [1.4, 200, 35] });
      } catch {
        /* optional */
      }
      setStatus("ready");
    });

    // Interaktion
    const pick = (id: unknown) => {
      if (typeof id !== "string") return;
      focusCardRef.current = true;
      live.current.onSelect(id);
    };
    for (const layer of ["fs-columns", "fs-pt"]) {
      map.on("click", layer, (e) => {
        e.preventDefault();
        pick(e.features?.[0]?.properties?.id);
      });
      map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
    }
    map.on("click", "fs-clusters", async (e) => {
      e.preventDefault();
      const f = e.features?.[0];
      const src = map.getSource<GeoJSONSource>("fs-pts");
      if (!f || !src || f.geometry.type !== "Point") return;
      const z = await src.getClusterExpansionZoom(f.properties?.cluster_id as number);
      map.easeTo({ center: f.geometry.coordinates as [number, number], zoom: z + 0.3, duration: prefersReduced() ? 0 : 600 });
    });
    map.on("mouseenter", "fs-clusters", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "fs-clusters", () => (map.getCanvas().style.cursor = ""));
    map.on("click", (e) => {
      if (e.defaultPrevented) return;
      if (live.current.selectedId !== null) live.current.onSelect(null);
    });

    // Säulen beim Zoomen/Drehen nachführen (rAF-gedrosselt)
    let colRaf: number | null = null;
    const onCam = () => {
      if (colRaf !== null) return;
      colRaf = requestAnimationFrame(() => {
        colRaf = null;
        refreshColumns();
      });
    };
    map.on("zoom", onCam);
    map.on("rotate", onCam);

    // Koordinatenanzeige (direkt ins DOM, kein Re-Render)
    const onMove = () => {
      const el = coordRef.current;
      if (!el) return;
      const c = map.getCenter();
      const f = (v: number) => v.toFixed(3).replace(".", ",");
      el.textContent = `${f(c.lat)}° N · ${f(c.lng)}° O · Z ${map.getZoom().toFixed(1).replace(".", ",")}`;
    };
    map.on("move", onMove);
    map.once("idle", onMove);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      if (colRaf !== null) cancelAnimationFrame(colRaf);
      if (growRaf.current !== null) cancelAnimationFrame(growRaf.current);
      try {
        map.remove();
      } catch {
        /* egal */
      }
      mapRef.current = null;
      fittedRef.current = false;
      grownRef.current = false;
    };
  }, [refreshColumns]);

  // ── Firma: Vermesserpunkt + Suchradius (als Layer, damit Ausschreibungen darüber liegen) ──
  const cPoint = company.location.point;
  const cLat = cPoint?.lat;
  const cLng = cPoint?.lng;
  const radius = company.searchRadiusKm;
  const cLabel = company.location.label;
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const src = map.getSource<GeoJSONSource>("fs-radius");
    if (cLat === undefined || cLng === undefined) {
      src?.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    src?.setData(radiusFeatures({ lat: cLat, lng: cLng }, radius, cLabel));
  }, [status, cLat, cLng, radius, cLabel]);

  // ── Ausschreibungen: Daten ──
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    map.getSource<GeoJSONSource>("fs-pts")?.setData(pointFeatures(pts, null));
  }, [status, pts]);

  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    map.getSource<GeoJSONSource>("fs-flat")?.setData(pointFeatures(pts, selectedId));
    refreshColumns();

    if (!fittedRef.current) {
      const all = pts.map((m) => m.tender.point);
      if (cLat !== undefined && cLng !== undefined) all.push({ lat: cLat, lng: cLng });
      const b = boundsOf(all);
      if (b) {
        // erst endgültig, sobald Ausschreibungen mit Standort da sind
        fittedRef.current = pts.length > 0;
        const w = map.getContainer().clientWidth;
        const pad = w < 640 ? 36 : 72;
        // Grundriss-Fit ohne Neigung, danach Neigung/Drehung übernehmen
        const cam = map.cameraForBounds(b, {
          padding: { top: pad + 40, bottom: pad + 24, left: pad, right: pad },
          maxZoom: 11,
          bearing: 0,
        });
        if (cam) {
          const pitched = map.getPitch() > 10;
          // geneigte Ansicht staucht den Grundriss – etwas näher heran
          map.jumpTo({ ...cam, zoom: (cam.zoom ?? 8) + (pitched ? 0.45 : 0), pitch: map.getPitch(), bearing: map.getBearing() });
        }
        refreshColumns();
      }
    }
  }, [status, pts, selectedId, refreshColumns, cLat, cLng]);

  // ── Ansicht 2D/3D ──
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map) return;
    const vis = (ids: string[], on: boolean) =>
      ids.forEach((id) => map.getLayer(id) && map.setLayoutProperty(id, "visibility", on ? "visible" : "none"));
    vis(LAYERS_2D, view === "2d");
    vis(LAYERS_3D, view === "3d");
    const reduced = prefersReduced();
    map.easeTo({
      pitch: view === "3d" ? PITCH_3D : 0,
      bearing: view === "3d" ? BEARING_3D : 0,
      duration: reduced ? 0 : 700,
    });
    if (view === "3d") {
      refreshColumns();
      if (!grownRef.current || !reduced) {
        grownRef.current = true;
        runGrow();
      }
    }
    if (view === "2d") map.touchPitch.disable();
    else map.touchPitch.enable();
  }, [status, view, refreshColumns, runGrow]);

  // ── Auswahl: Kamera ──
  const selLat = selected?.tender.point?.lat;
  const selLng = selected?.tender.point?.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (status !== "ready" || !map || selLat === undefined || selLng === undefined) return;
    const w = map.getContainer().clientWidth;
    const wideCard = w >= 640;
    const cam = {
      center: [selLng, selLat] as [number, number],
      zoom: Math.max(map.getZoom(), wideCard ? 9.6 : 9.2),
      pitch: live.current.view === "3d" ? PITCH_3D : 0,
      bearing: live.current.view === "3d" ? BEARING_3D : 0,
      // Versatz statt Padding (Padding bliebe dauerhaft im Transform)
      offset: (wideCard ? [-170, 0] : [0, -120]) as [number, number],
    };
    if (prefersReduced()) map.easeTo({ ...cam, duration: 0 }); // = jumpTo, aber mit offset
    else map.flyTo({ ...cam, duration: 1200, essential: false });
  }, [status, selLat, selLng, selectedId]);

  // Nach Klick auf einen Marker die Karte (Overlay) fokussieren – Esc schließt
  useEffect(() => {
    if (selected && focusCardRef.current) {
      focusCardRef.current = false;
      cardRef.current?.focus({ preventScroll: true });
    }
  }, [selected]);

  const closeCard = useCallback(() => onSelect(null), [onSelect]);

  if (status === "error") {
    return (
      <div className={`fs-map-fallback relative grid h-full min-h-64 w-full place-items-center bg-concrete bg-plan-grid ${className ?? ""}`}>
        <div role="status" className="max-w-xs rounded-[3px] border border-rule bg-[#FBFAF7] px-4 py-3 text-center">
          <p className="label-mono text-steel">Lageplan</p>
          <p className="mt-1 text-sm font-medium text-ink">Karte nicht verfügbar – Liste verwenden</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fs-map @container relative h-full min-h-64 w-full overflow-hidden bg-[#F1EFE9] ${className ?? ""}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selectedId !== null) onSelect(null);
      }}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Karte der Ausschreibungen" role="region" />

      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-plan-grid">
          <span className="label-mono animate-pulse text-steel">Lageplan wird geladen …</span>
        </div>
      )}

      {/* Kopf: Schriftfeld-artig */}
      <div className="pointer-events-none absolute top-3 left-3 flex max-w-[calc(100%-7rem)] flex-col items-start gap-1.5">
        <div className="fs-chip pointer-events-auto">
          <span className="text-ink">Lageplan</span>
          <span className="text-rule">|</span>
          <span className="tabular text-ink">{pts.length}</span>
          <span>Standorte</span>
          <span ref={coordRef} className="tabular hidden text-steel @2xl:inline" />
        </div>
        {missing > 0 && (
          <div className="fs-chip pointer-events-auto" role="note">
            <span className="inline-block size-1.5 rounded-full bg-steel" aria-hidden />
            {missing === 1 ? "1 Ausschreibung ohne Standort" : `${missing} Ausschreibungen ohne Standort`}
          </div>
        )}
      </div>

      {/* 2D | 3D */}
      <div
        className="absolute top-3 right-3 flex overflow-hidden rounded-[3px] border border-rule bg-[#FBFAF7] font-mono text-[0.7rem]"
        role="group"
        aria-label="Kartenansicht"
      >
        {(["2d", "3d"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setUserView(v)}
            className={`h-7 px-2.5 tracking-[0.08em] transition-colors ${
              view === v ? "bg-ink text-paper" : "text-steel hover:bg-concrete hover:text-ink"
            }`}
          >
            {v.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Legende */}
      <div
        className={`fs-legend pointer-events-none absolute right-3 bottom-7 left-3 flex-wrap gap-y-1 @xl:right-auto @xl:bottom-3 ${selected ? "hidden @xl:flex" : "flex"}`}
        aria-label="Legende Match-Score"
      >
        <span className="text-steel">Score</span>
        <LegendItem color={TIER_COLOR.top} label="≥80 Top" />
        <LegendItem color={TIER_COLOR.good} label="60–79" />
        <LegendItem color={TIER_COLOR.fair} label="40–59" outline={view === "2d"} />
        <LegendItem color={TIER_COLOR.low} label="<40" />
        <LegendItem color={TIER_COLOR.none} label="ohne Score" />
      </div>

      {selected && (
        <div className="pointer-events-none absolute inset-x-2 bottom-8 z-10 @xl:inset-x-auto @xl:top-12 @xl:right-3 @xl:bottom-auto @xl:w-80">
          <InfoCard ref={cardRef} match={selected} onClose={closeCard} onOpen={onOpen} />
        </div>
      )}
    </div>
  );
}

function LegendItem({ color, label, outline }: { color: string; label: string; outline?: boolean }) {
  return (
    <span className="flex items-center gap-1">
      <span
        className="inline-block size-2.5 rounded-[1px]"
        style={outline ? { boxShadow: `inset 0 0 0 1.5px ${color}`, background: "#fff" } : { background: color }}
        aria-hidden
      />
      <span className="tabular text-ink-2">{label}</span>
    </span>
  );
}


