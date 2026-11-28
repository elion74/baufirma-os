/** Basemap-Umfärbung (OpenFreeMap Positron → neutrales, entsättigtes Grau) und eigene Layer. */
import type * as GeoJSON from "geojson";
import type { ExpressionSpecification, Map as MLMap } from "maplibre-gl";
import { TIER_COLOR } from "./geo";

export const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const C = {
  land: "#F3F3F2",
  landAlt: "#EFEFED",
  wood: "#ECECEA",
  park: "#EDEDEB",
  water: "#DFE1E3",
  waterLine: "#D6D9DB",
  building: "#E7E7E4",
  buildingLine: "#DEDEDB",
  roadMinor: "#FAFAF9",
  roadMajor: "#FFFFFF",
  casing: "#E4E4E1",
  rail: "#DCDCD9",
  boundary: "#C8C8C4",
  labelStrong: "#4A4A47",
  label: "#7A7A75",
  labelSoft: "#9A9A95",
  halo: "#F5F5F4",
} as const;

/** Layer-Ids des Positron-Stils, die ausgeblendet werden (POI-/Schilder-Rauschen) */
const HIDE = [
  "highway-shield-non-us",
  "highway-shield-us-interstate",
  "road_shield_us",
  "airport",
  "aeroway-taxiway",
  "aeroway-runway-casing",
  "aeroway-area",
  "aeroway-runway",
  "highway-name-path",
  "label_country_1",
  "label_country_2",
  "label_country_3",
  "landcover_ice_shelf",
  "landcover_glacier",
  "boundary_disputed",
  "label_state",
];

export function restyleBasemap(map: MLMap) {
  const style = map.getStyle();
  for (const layer of style.layers ?? []) {
    const id = layer.id;
    const set = (prop: string, value: Parameters<MLMap["setPaintProperty"]>[2]) => {
      try {
        map.setPaintProperty(id, prop as Parameters<MLMap["setPaintProperty"]>[1], value);
      } catch {
        /* Eigenschaft existiert in diesem Layer nicht – ignorieren */
      }
    };
    if (HIDE.includes(id)) {
      map.setLayoutProperty(id, "visibility", "none");
      continue;
    }
    if (layer.type === "raster") {
      map.setLayoutProperty(id, "visibility", "none");
      continue;
    }
    if (id === "background") set("background-color", C.land);
    else if (id === "park") set("fill-color", C.park);
    else if (id === "water") set("fill-color", C.water);
    else if (id === "landuse_residential") set("fill-color", C.landAlt);
    else if (id === "landcover_wood") set("fill-color", C.wood);
    else if (id === "waterway") set("line-color", C.waterLine);
    else if (id === "building") {
      set("fill-color", C.building);
      set("fill-outline-color", C.buildingLine);
    } else if (id === "road_area_pier" || id === "road_pier") {
      set(layer.type === "fill" ? "fill-color" : "line-color", C.land);
    } else if (layer.type === "line" && id.includes("casing")) set("line-color", C.casing);
    else if (layer.type === "line" && id.startsWith("railway")) set("line-color", id.includes("dash") ? C.land : C.rail);
    else if (layer.type === "line" && (id.includes("subtle") || id === "highway_path")) set("line-color", C.casing);
    else if (layer.type === "line" && id.includes("motorway")) set("line-color", C.roadMajor);
    else if (layer.type === "line" && id.includes("major")) set("line-color", C.roadMajor);
    else if (layer.type === "line" && id.includes("minor")) set("line-color", C.roadMinor);
    else if (layer.type === "line" && id.startsWith("tunnel")) set("line-color", C.roadMinor);
    else if (layer.type === "line" && id.startsWith("boundary")) {
      set("line-color", C.boundary);
    } else if (layer.type === "symbol") {
      if (id === "label_village") map.setLayerZoomRange(id, 10.5, 24);
      if (id === "label_other") map.setLayerZoomRange(id, 12, 24);
      if (id === "label_town") map.setLayerZoomRange(id, 8.4, 24);
      // Deutsche Ortsnamen statt name_en
      map.setLayoutProperty(id, "text-field", ["coalesce", ["get", "name:de"], ["get", "name"]]);
      const strong = id === "label_city" || id === "label_city_capital" || id === "label_town";
      const water = id.startsWith("water");
      set("text-color", strong ? C.labelStrong : water ? "#8C9194" : id === "label_village" ? C.label : C.labelSoft);
      set("text-halo-color", C.halo);
      set("text-halo-width", 1.4);
      set("text-halo-blur", 0);
    }
  }
}

export const FONT_BOLD = ["Noto Sans Bold"];
export const FONT_REG = ["Noto Sans Regular"];

const tierColor: ExpressionSpecification = [
  "match",
  ["get", "tier"],
  "top",
  TIER_COLOR.top,
  "good",
  TIER_COLOR.good,
  "fair",
  TIER_COLOR.fair,
  "low",
  TIER_COLOR.low,
  "#FFFFFF",
];
const tierStroke: ExpressionSpecification = [
  "match",
  ["get", "tier"],
  "top",
  "#FFFFFF",
  "good",
  "#FFFFFF",
  "fair",
  "#FFFFFF",
  "low",
  "#FFFFFF",
  TIER_COLOR.none,
];
const tierText: ExpressionSpecification = [
  "match",
  ["get", "tier"],
  "top",
  "#FFFFFF",
  "good",
  "#FFFFFF",
  "fair",
  "#2B2C2F",
  "low",
  "#3F3F3C",
  "#787873",
];

/** Höhenausdruck der Wachstumsanimation: h · easeOutCubic(clamp((T − delay)/D)) */
export function growExpr(t: number, plus?: ExpressionSpecification): ExpressionSpecification {
  const p: ExpressionSpecification = ["min", 1, ["max", 0, ["/", ["-", t, ["get", "delay"]], 820]]];
  const eased: ExpressionSpecification = ["-", 1, ["^", ["-", 1, p], 3]];
  const h: ExpressionSpecification = ["*", ["get", "h"], eased];
  return plus ? ["+", h, plus] : h;
}

export const LAYERS_2D = ["fs-clusters", "fs-cluster-count", "fs-pt-halo", "fs-pt", "fs-pt-label"];
export const LAYERS_3D = ["fs-buildings", "fs-col-halo", "fs-col-base", "fs-columns", "fs-columns-cap"];

export function addOverlayLayers(map: MLMap) {
  const empty: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
  map.addSource("fs-radius", { type: "geojson", data: empty });
  map.addSource("fs-flat", { type: "geojson", data: empty });
  map.addSource("fs-cols", { type: "geojson", data: empty });
  map.addSource("fs-pts", {
    type: "geojson",
    data: empty,
    cluster: true,
    clusterRadius: 34,
    clusterMaxZoom: 9,
    clusterProperties: { maxScore: ["max", ["get", "score"]] },
  });

  const firstSymbol = map.getStyle().layers?.find((l) => l.type === "symbol")?.id;

  // Suchradius: Außen leicht abgedeckt, innen ein Hauch Akzent, dünne gestrichelte Linie
  map.addLayer(
    {
      id: "fs-mask",
      type: "fill",
      source: "fs-radius",
      filter: ["==", ["get", "kind"], "mask"],
      paint: { "fill-color": "#E4E4E1", "fill-opacity": 0.28 },
    },
    firstSymbol,
  );
  map.addLayer(
    {
      id: "fs-area",
      type: "fill",
      source: "fs-radius",
      filter: ["==", ["get", "kind"], "area"],
      paint: { "fill-color": "#1F5FBF", "fill-opacity": 0.035 },
    },
    firstSymbol,
  );
  map.addLayer(
    {
      id: "fs-ring",
      type: "line",
      source: "fs-radius",
      filter: ["==", ["get", "kind"], "ring"],
      paint: { "line-color": "#1F5FBF", "line-width": 1.1, "line-dasharray": [3, 3], "line-opacity": 0.7 },
    },
    firstSymbol,
  );
  map.addLayer({
    id: "fs-radius-label",
    type: "symbol",
    source: "fs-radius",
    filter: ["==", ["get", "kind"], "label"],
    layout: {
      "text-field": ["get", "text"],
      "text-font": FONT_REG,
      "text-size": 11,
      "text-max-width": 30,
      "text-anchor": "top",
      "text-offset": [0, 0.7],
      "text-allow-overlap": true,
      "text-pitch-alignment": "viewport",
    },
    paint: { "text-color": "#1F5FBF", "text-halo-color": "#F5F5F4", "text-halo-width": 2 },
  });

  // Firmenstandort: schlichter Akzentpunkt mit weißem Ring
  map.addLayer({
    id: "fs-hq",
    type: "circle",
    source: "fs-radius",
    filter: ["==", ["get", "kind"], "hq"],
    paint: {
      "circle-radius": 6,
      "circle-color": "#1F5FBF",
      "circle-stroke-color": "#FFFFFF",
      "circle-stroke-width": 2.5,
      "circle-pitch-alignment": "viewport",
    },
  });
  map.addLayer({
    id: "fs-hq-label",
    type: "symbol",
    source: "fs-radius",
    filter: ["==", ["get", "kind"], "hq"],
    layout: {
      "text-field": ["get", "text"],
      "text-font": FONT_BOLD,
      "text-size": 12,
      "text-anchor": "left",
      "text-offset": [1.1, 0],
      "text-allow-overlap": true,
      "text-pitch-alignment": "viewport",
    },
    paint: { "text-color": "#171717", "text-halo-color": "#FFFFFF", "text-halo-width": 2 },
  });

  // OSM-Gebäude in 3D, sehr dezent, erst ab Zoom 14
  if (map.getSource("openmaptiles")) {
    map.addLayer({
      id: "fs-buildings",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      layout: { visibility: "none" },
      paint: {
        "fill-extrusion-color": "#ECECEA",
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, ["coalesce", ["get", "render_height"], 6]],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.75,
      },
    });
  }

  // ── 3D: Score-Säulen ──
  map.addLayer({
    id: "fs-col-halo",
    type: "circle",
    source: "fs-flat",
    filter: ["==", ["get", "sel"], 1],
    layout: { visibility: "none" },
    paint: {
      "circle-radius": 20,
      "circle-color": "rgba(31,95,191,0.10)",
      "circle-stroke-color": "#1F5FBF",
      "circle-stroke-width": 1.5,
      "circle-pitch-alignment": "map",
    },
  });
  map.addLayer({
    id: "fs-col-base",
    type: "circle",
    source: "fs-flat",
    layout: { visibility: "none" },
    paint: {
      "circle-radius": 2.2,
      "circle-color": "#2B2C2F",
      "circle-pitch-alignment": "map",
    },
  });
  map.addLayer({
    id: "fs-columns",
    type: "fill-extrusion",
    source: "fs-cols",
    layout: { visibility: "none" },
    paint: {
      "fill-extrusion-color": ["get", "color"],
      "fill-extrusion-height": growExpr(0),
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": 0.94,
      "fill-extrusion-vertical-gradient": true,
    },
  });
  map.addLayer({
    id: "fs-columns-cap",
    type: "fill-extrusion",
    source: "fs-cols",
    filter: ["==", ["get", "sel"], 1],
    layout: { visibility: "none" },
    paint: {
      "fill-extrusion-color": ["get", "capColor"],
      "fill-extrusion-base": growExpr(0),
      "fill-extrusion-height": growExpr(0, ["get", "cap"]),
      "fill-extrusion-opacity": 0.94,
    },
  });

  // ── 2D: Kreise + Cluster ──
  map.addLayer({
    id: "fs-clusters",
    type: "circle",
    source: "fs-pts",
    filter: ["has", "point_count"],
    layout: { visibility: "none" },
    paint: {
      "circle-radius": ["step", ["get", "point_count"], 15, 4, 18, 8, 21],
      "circle-color": "#FFFFFF",
      "circle-stroke-width": ["case", [">=", ["get", "maxScore"], 80], 2.5, 1.5],
      "circle-stroke-color": ["case", [">=", ["get", "maxScore"], 80], TIER_COLOR.top, "#2B2C2F"],
    },
  });
  map.addLayer({
    id: "fs-cluster-count",
    type: "symbol",
    source: "fs-pts",
    filter: ["has", "point_count"],
    layout: {
      visibility: "none",
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": FONT_BOLD,
      "text-size": 12,
      "text-allow-overlap": true,
    },
    paint: { "text-color": "#171717" },
  });
  map.addLayer({
    id: "fs-pt-halo",
    type: "circle",
    source: "fs-flat",
    filter: ["==", ["get", "sel"], 1],
    layout: { visibility: "none" },
    paint: {
      "circle-radius": 22,
      "circle-color": "rgba(31,95,191,0.10)",
      "circle-stroke-color": "#1F5FBF",
      "circle-stroke-width": 1.5,
    },
  });
  map.addLayer({
    id: "fs-pt",
    type: "circle",
    source: "fs-pts",
    filter: ["!", ["has", "point_count"]],
    layout: { visibility: "none", "circle-sort-key": ["get", "score"] },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["get", "score"], -1, 8, 0, 9, 100, 14],
      "circle-color": tierColor,
      "circle-stroke-color": tierStroke,
      "circle-stroke-width": ["match", ["get", "tier"], "none", 1.2, 1.5],
    },
  });
  map.addLayer({
    id: "fs-pt-label",
    type: "symbol",
    source: "fs-pts",
    filter: ["!", ["has", "point_count"]],
    layout: {
      visibility: "none",
      "text-field": ["get", "label"],
      "text-font": FONT_BOLD,
      "text-size": ["interpolate", ["linear"], ["get", "score"], -1, 10, 100, 12],
      "text-allow-overlap": true,
      "text-ignore-placement": true,
    },
    paint: { "text-color": tierText },
  });
}
