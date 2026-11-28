/** Kleine, allokationsfreie Helfer für Animation. */

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Bereich [a,b] auf 0..1 abbilden (geclampt). */
export const range = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t * t;
export const sstep = (x: number, a: number, b: number) => smooth(range(x, a, b));

/** Kürzeste Winkeldifferenz b-a in (-PI, PI]. */
export function angleDelta(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Frame-rate-unabhängiges Dämpfen. */
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/**
 * Keyframe-Spur: times aufsteigend, values[k][channel]. Glatte Interpolation (smoothstep) zwischen Keys.
 * Schreibt in out, keine Allokation.
 */
export function sampleKeys(times: number[], values: number[][], t: number, out: number[]) {
  const n = times.length;
  if (t <= times[0]) {
    for (let c = 0; c < out.length; c++) out[c] = values[0][c];
    return out;
  }
  for (let i = 0; i < n - 1; i++) {
    if (t <= times[i + 1]) {
      const k = smooth((t - times[i]) / (times[i + 1] - times[i]));
      const a = values[i];
      const b = values[i + 1];
      for (let c = 0; c < out.length; c++) out[c] = a[c] + (b[c] - a[c]) * k;
      return out;
    }
  }
  for (let c = 0; c < out.length; c++) out[c] = values[n - 1][c];
  return out;
}
