/**
 * Clustering naher Marker in Kartenkoordinaten.
 *
 * Greedy-Zuordnung in stabiler Reihenfolge (Beitrittsreihenfolge), danach so lange zusammenführen, bis alle
 * Schwerpunkte mindestens `radius` auseinanderliegen. Damit überlappen Cluster-Scheiben mit Radius ≤ radius/2 nie.
 * Der Schlüssel eines Clusters ist das älteste Mitglied – er bleibt bei neuen Beitritten stabil (kein Flackern).
 */

export type ClusterInput = { id: string; x: number; y: number };

export type Cluster = { key: string; x: number; y: number; ids: string[] };

export function clusterPoints(points: readonly ClusterInput[], radius: number): Cluster[] {
  const r2 = radius * radius;
  const clusters: { key: string; sx: number; sy: number; ids: string[] }[] = [];
  for (const p of points) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i]!;
      const n = c.ids.length;
      const dx = c.sx / n - p.x;
      const dy = c.sy / n - p.y;
      const d = dx * dx + dy * dy;
      if (d <= r2 && d < bestD) {
        best = i;
        bestD = d;
      }
    }
    if (best >= 0) {
      const c = clusters[best]!;
      c.sx += p.x;
      c.sy += p.y;
      c.ids.push(p.id);
    } else {
      clusters.push({ key: p.id, sx: p.x, sy: p.y, ids: [p.id] });
    }
  }

  // Schwerpunkte können durch Zuwachs zusammenrücken: nachführen
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const a = clusters[i]!;
        const b = clusters[j]!;
        const dx = a.sx / a.ids.length - b.sx / b.ids.length;
        const dy = a.sy / a.ids.length - b.sy / b.ids.length;
        if (dx * dx + dy * dy < r2) {
          a.sx += b.sx;
          a.sy += b.sy;
          a.ids.push(...b.ids);
          clusters.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  return clusters.map((c) => ({ key: c.key, x: c.sx / c.ids.length, y: c.sy / c.ids.length, ids: c.ids }));
}

/** Höchstens `max` Linien: Spotlight zuerst, dann neueste Teilnehmer, dabei starke Treffer vor schwachen. */
export function limitEdges<E extends { anonLabel: string; strong: boolean }>(
  edges: readonly E[],
  rankOf: (label: string) => number,
  max: number,
  focus?: string | null,
): E[] {
  return [...edges]
    .sort((a, b) => {
      const fa = a.anonLabel === focus ? 0 : 1;
      const fb = b.anonLabel === focus ? 0 : 1;
      if (fa !== fb) return fa - fb;
      const r = rankOf(a.anonLabel) - rankOf(b.anonLabel);
      if (r !== 0) return r;
      return Number(b.strong) - Number(a.strong);
    })
    .slice(0, max);
}
