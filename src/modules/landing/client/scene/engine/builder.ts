import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();

export type PartOpts = {
  ry?: number;
  rx?: number;
  rz?: number;
  /** Kanten (EdgesGeometry) für diesen Teil erzeugen. Zahl = Schwellwinkel. */
  edges?: boolean | number;
  /** Zusätzliche Vertex-Attribute mit konstantem Wert (z. B. aPart für Arbeiter). */
  attrs?: Record<string, number>;
};

/**
 * Sammelt farbige Teilgeometrien und verschmilzt sie zu EINER Geometrie (ein Draw Call)
 * plus optional einer verschmolzenen Kanten-Geometrie.
 */
export class GeoBuilder {
  parts: THREE.BufferGeometry[] = [];
  edgeParts: THREE.BufferGeometry[] = [];
  attrNames = new Set<string>();

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, matrix?: THREE.Matrix4, opts: PartOpts = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g === geo) g = geo.clone();
    geo.dispose();
    g.deleteAttribute("uv");
    g.deleteAttribute("uv1");
    if (matrix) g.applyMatrix4(matrix);
    const n = g.attributes.position.count;
    _c.set(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      col[i * 3] = _c.r;
      col[i * 3 + 1] = _c.g;
      col[i * 3 + 2] = _c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (opts.attrs) {
      for (const [k, v] of Object.entries(opts.attrs)) {
        this.attrNames.add(k);
        g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n).fill(v), 1));
      }
    }
    this.parts.push(g);
    if (opts.edges) {
      const eg = new THREE.EdgesGeometry(g, typeof opts.edges === "number" ? opts.edges : 25);
      this.edgeParts.push(eg);
    }
    return g;
  }

  /** Quader, (x,y,z) = Mittelpunkt der Unterseite. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.ColorRepresentation, opts: PartOpts = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    return this.add(g, color, trs(x, y, z, opts), opts);
  }

  /** Zylinder, (x,y,z) = Mittelpunkt der Unterseite. */
  cyl(x: number, y: number, z: number, rt: number, rb: number, h: number, seg: number, color: THREE.ColorRepresentation, opts: PartOpts = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    g.translate(0, h / 2, 0);
    return this.add(g, color, trs(x, y, z, opts), opts);
  }

  /** Dünner Stab (quadratischer Querschnitt) zwischen zwei Punkten. */
  strut(a: THREE.Vector3Like, b: THREE.Vector3Like, t: number, color: THREE.ColorRepresentation, opts: PartOpts = {}) {
    _dir.set(b.x - a.x, b.y - a.y, b.z - a.z);
    const len = _dir.length();
    const g = new THREE.BoxGeometry(t, len, t);
    g.translate(0, len / 2, 0);
    _q.setFromUnitVectors(_up, _dir.normalize());
    _m.compose(_p.set(a.x, a.y, a.z), _q, _s.set(1, 1, 1));
    return this.add(g, color, _m.clone(), opts);
  }

  geo(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, opts: PartOpts = {}) {
    return this.add(g, color, trs(x, y, z, opts), opts);
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false)!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    g.computeBoundingSphere();
    return g;
  }

  buildEdges(): THREE.BufferGeometry | null {
    if (!this.edgeParts.length) return null;
    const g = mergeGeometries(this.edgeParts, false)!;
    for (const p of this.edgeParts) p.dispose();
    this.edgeParts = [];
    return g;
  }
}

export function trs(x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number } = {}, sx = 1, sy = 1, sz = 1) {
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz));
}

/** Kehrt Wicklung und Normalen um (für Innenflächen wie die Baugrube). */
export function flipGeometry(g: THREE.BufferGeometry) {
  const geo = g.index ? g.toNonIndexed() : g;
  const pos = geo.attributes.position.array as Float32Array;
  const nor = geo.attributes.normal?.array as Float32Array | undefined;
  for (let i = 0; i < pos.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      const t = pos[i + 3 + k];
      pos[i + 3 + k] = pos[i + 6 + k];
      pos[i + 6 + k] = t;
      if (nor) {
        const tn = nor[i + 3 + k];
        nor[i + 3 + k] = nor[i + 6 + k];
        nor[i + 6 + k] = tn;
      }
    }
  }
  if (nor) for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
  return geo;
}
