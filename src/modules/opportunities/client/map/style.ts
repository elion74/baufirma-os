/** Basemap-Umfärbung (OpenFreeMap Positron → Palette „Absteckung") und eigene Layer. */
import type * as GeoJSON from "geojson";
import type { ExpressionSpecification, Map as MLMap } from "maplibre-gl";
import { TIER_COLOR } from "./geo";

export const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const C = {
  land: "#F1EFE9",
  landAlt: "#EBE8E1",
  wood: "#E6E4DC",
  park: "#E8E6DE",
  water: "#CBD2D6",
  waterLine: "#C2CACF",
  building: "#E3DFD7",
  buildingLine: "#D8D3C9",
  roadMinor: "#FBFAF7",
  roadMajor: "#FFFFFF",
  casing: "#DEDAD1",
  rail: "#D6D2C9",
  boundary: "#BDB8AE",
  labelStrong: "#3A3F44",
  label: "#6B747C",
  labelSoft: "#8E959B",
  halo: "#F5F3EE",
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
      set("text-color", strong ? C.labelStrong : water ? "#7F8B92" : id === "label_village" ? C.label : C.labelSoft);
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
  "#FFFFFF",
  "low",
  "#EFECE6",
  "#F5F3EE",
];
const tierStroke: ExpressionSpecification = [
  "match",
  ["get", "tier"],
  "top",
  "#FFFFFF",
  "good",
  "#FFFFFF",
  "fair",
  TIER_COLOR.fair,
  "low",
  TIER_COLOR.low,
  "#B9B4AA",
];
const tierText: ExpressionSpecification = [
  "match",
  ["get", "tier"],
  "top",
  "#FFFFFF",
  "good",
  "#F5F3EE",
  "fair",
  "#16181A",
  "#6B747C",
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

function addSurveyImages(map: MLMap) {
  const pr = 2;
  const size = 48;
  const c = document.createElement("canvas");
  c.width = c.height = size * pr;
  const g = c.getContext("2d");
  if (g) {
    g.scale(pr, pr);
    const m = size / 2;
    g.fillStyle = "#F5F3EE";
    g.strokeStyle = "#16181A";
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(m, m, 11, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.lineWidth = 1.4;
    g.beginPath();
    for (const [x1, y1, x2, y2] of [
      [m, 3, m, m - 7],
      [m, m + 7, m, size - 3],
      [3, m, m - 7, m],
      [m + 7, m, size - 3, m],
    ]) {
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
    }
    g.stroke();
    g.fillStyle = "#E0137A";
    g.beginPath();
    g.arc(m, m, 3.8, 0, Math.PI * 2);
    g.fill();
    if (!map.hasImage("fs-survey")) map.addImage("fs-survey", g.getImageData(0, 0, c.width, c.height), { pixelRatio: pr });
  }
  const px = new Uint8Array(8 * 8 * 4);
  for (let i = 0; i < px.length; i += 4) px.set([22, 24, 26, 255], i);
  if (!map.hasImage("fs-pill")) map.addImage("fs-pill", { width: 8, height: 8, data: px }, { pixelRatio: 2 });
}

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

  // Suchradius: Außenbereich leicht abgedeckt, innen hell, gestrichelte Messlinie
  map.addLayer(
    {
      id: "fs-mask",
      type: "fill",
      source: "fs-radius",
      filter: ["==", ["get", "kind"], "mask"],
      paint: { "fill-color": "#DCD8CF", "fill-opacity": 0.32 },
    },
    firstSymbol,
  );
  map.addLayer(
    {
      id: "fs-area",
      type: "fill",
      source: "fs-radius",
      filter: ["==", ["get", "kind"], "area"],
      paint: { "fill-color": "#FFFFFF", "fill-opacity": 0.18 },
    },
    firstSymbol,
  );
  map.addLayer(
    {
      id: "fs-ring",
      type: "line",
      source: "fs-radius",
      filter: ["==", ["get", "kind"], "ring"],
      paint: { "line-color": "#6B747C", "line-width": 1.2, "line-dasharray": [3, 2.5], "line-opacity": 0.85 },
    },
    firstSymbol,
  );
  map.addLayer({
    id: "fs-radius-label",
    type: "symbol",
    source: "fs-radius",
    filter: ["==", ["get", "kind"], "label"],
    layout: {
      "text-field": ["upcase", ["get", "text"]],
      "text-font": FONT_BOLD,
      "text-size": 10,
      "text-letter-spacing": 0.16,
      "text-max-width": 30,
      "text-anchor": "top",
      "text-offset": [0, 0.7],
      "text-allow-overlap": true,
      "text-pitch-alignment": "viewport",
    },
    paint: { "text-color": "#3A3F44", "text-halo-color": "#F5F3EE", "text-halo-width": 2 },
  });

  // Firmenstandort: Vermesserpunkt (Kreis + Fadenkreuz, magenta Zentrum)
  addSurveyImages(map);
  map.addLayer({
    id: "fs-hq",
    type: "symbol",
    source: "fs-radius",
    filter: ["==", ["get", "kind"], "hq"],
    layout: {
      "icon-image": "fs-survey",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "icon-pitch-alignment": "viewport",
    },
  });
  map.addLayer({
    id: "fs-hq-label",
    type: "symbol",
    source: "fs-radius",
    filter: ["==", ["get", "kind"], "hq"],
    layout: {
      "text-field": ["upcase", ["get", "text"]],
      "text-font": FONT_BOLD,
      "text-size": 10,
      "text-letter-spacing": 0.12,
      "text-anchor": "left",
      "text-offset": [2.3, 0],
      "icon-image": "fs-pill",
      "icon-text-fit": "both",
      "icon-text-fit-padding": [3, 6, 2, 6],
      "icon-anchor": "left",
      "icon-offset": [0, 0],
      "text-allow-overlap": true,
      "icon-allow-overlap": true,
      "text-pitch-alignment": "viewport",
    },
    paint: { "text-color": "#F5F3EE" },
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
        "fill-extrusion-color": "#ECE9E2",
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
      "circle-color": "rgba(224,19,122,0.10)",
      "circle-stroke-color": "#E0137A",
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
      "circle-color": "#16181A",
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
      "circle-color": "#F5F3EE",
      "circle-stroke-width": ["case", [">=", ["get", "maxScore"], 80], 2.5, 1.5],
      "circle-stroke-color": ["case", [">=", ["get", "maxScore"], 80], TIER_COLOR.top, "#16181A"],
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
    paint: { "text-color": "#16181A" },
  });
  map.addLayer({
    id: "fs-pt-halo",
    type: "circle",
    source: "fs-flat",
    filter: ["==", ["get", "sel"], 1],
    layout: { visibility: "none" },
    paint: {
      "circle-radius": 22,
      "circle-color": "rgba(224,19,122,0.10)",
      "circle-stroke-color": "#E0137A",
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
      "circle-stroke-width": ["match", ["get", "tier"], "fair", 1.6, "low", 1.2, "none", 1, 1.5],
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
