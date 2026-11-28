import * as THREE from "three";
import { LABELS, type SiteEngine } from "./engine/scene";

export type LabelRefs = { box: (HTMLDivElement | null)[]; lines: (HTMLSpanElement | null)[][]; shown: number[] };

const _v = new THREE.Vector3();

/** Projiziert die Label-Anker in Bildschirmkoordinaten und setzt Stil/Tipp-Effekt direkt am DOM. */
export function projectLabels(engine: SiteEngine, R: LabelRefs, cam: THREE.Camera, w: number, h: number) {
  for (let i = 0; i < LABELS.length; i++) {
    const el = R.box[i];
    if (!el) continue;
    const s = engine.labelState[i];
    _v.copy(engine.labelPos[i]).project(cam);
    const o = _v.z > 1 ? 0 : s.o;
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < 0.01 ? "hidden" : "visible";
    if (o < 0.01) continue;
    const x = (_v.x * 0.5 + 0.5) * w;
    const y = (-_v.y * 0.5 + 0.5) * h + (1 - o) * 8;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (LABELS[i].type && R.shown[i] !== s.chars) {
      R.shown[i] = s.chars;
      let left = s.chars;
      LABELS[i].lines.forEach((txt, li) => {
        const span = R.lines[i]?.[li];
        if (!span) return;
        const n = Math.max(0, Math.min(txt.length, left));
        span.textContent = txt.slice(0, n) + (left > 0 && left < txt.length ? "▍" : "");
        left -= txt.length;
      });
    }
  }
}
