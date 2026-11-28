/** Strikte Palette „Absteckung" – Werte aus CREATIVE_DIRECTION.md. */
export const C = {
  ink: "#16181A",
  ink2: "#3A3F44",
  steel: "#6B747C",
  rule: "#D3CFC6",
  concrete: "#E7E4DD",
  paper: "#F5F3EE",
  night: "#111315",
  night2: "#1C1F22",
  chalk: "#F2EFE6",
  mark: "#E0137A",
  safety: "#E8A317",
  // abgeleitete Modellbau-Töne (nur Helligkeitsstufen der Palette)
  gravel: "#CEC9BF",
  soil: "#ABA396",
  soilDark: "#8F887D",
  glass: "#3B4248",
  water: "#23292D",
  asphalt: "#4A5056",
  skin: "#C4B2A0",
} as const;

export type PaletteKey = keyof typeof C;
