/** Klassennamen aus present.css (globales CSS mit Präfix fp-, da CSS-Module über den Tailwind-Loader global landen). */
import "./present.css";

export const s = {
  breathe: "fp-breathe",
  callout: "fp-callout",
  edge: "fp-edge",
  edgeFade: "fp-edgeFade",
  fadeIn: "fp-fadeIn",
  flap: "fp-flap",
  flapIn: "fp-flapIn",
  liveDot: "fp-liveDot",
  marquee: "fp-marquee",
  node: "fp-node",
  nodeEnter: "fp-nodeEnter",
  pulse: "fp-pulse",
  ringDash: "fp-ringDash",
  riseIn: "fp-riseIn",
  scan: "fp-scan",
  sweep: "fp-sweep",
} as const;
