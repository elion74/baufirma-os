/**
 * Architekturmodell-Palette: zurückhaltend, natürlich, entsättigt.
 * Materialfarben wie im Modellbau (Gras-Flock, Kies, Beton, Asphalt), Maschinen in gedämpftem Signalgelb.
 * Akzent #1f5fbf ausschließlich für Interaktion (Auswahl/Treffer).
 */
export const D = {
  bg: "#F1F1EF",
  white: "#F1EFEA",
  paper: "#E6E3DC",
  /** Gelände: Gras (Flock), Böschung, Baufeld */
  terrain: "#B5BE9D",
  terrainDim: "#A2AB8D",
  grassLight: "#C2C8AB",
  site: "#D3CEC2",
  section: "#E2DDD3",
  /** Straße fertig / frischer Asphalt / Markierung / Bord */
  road: "#77797B",
  asphalt: "#5C5F62",
  marking: "#E9E6DE",
  curb: "#CDCBC5",
  sidewalk: "#D9D6CF",
  gravel: "#C9C3B6",
  soil: "#B3A48D",
  concrete: "#D6D4CE",
  brick: "#A9806E",
  roof: "#8F8A84",
  glass: "#93A4AC",
  steel: "#9A9C9A",
  anthracite: "#4A4D50",
  dark: "#3A3C3F",
  water: "#8EA6B4",
  waterDeep: "#7C95A4",
  /** Vegetation: drei Laubtöne, Nadelbaum, Hecke */
  tree: "#869775",
  treeLight: "#9DAA86",
  treeDark: "#6E8163",
  conifer: "#66786A",
  hedge: "#8E9C7E",
  trunk: "#7C7369",
  /** Maschinen und Personen */
  machine: "#D1A644",
  machineDark: "#B98B33",
  orange: "#C98647",
  vest: "#DB8C3E",
  helmet: "#F2F0EA",
  helmetY: "#E2BF4E",
  skin: "#C9A58A",
  trousers: "#545A63",
  figure: "#E2E2DE",
  accent: "#1f5fbf",
} as const;
