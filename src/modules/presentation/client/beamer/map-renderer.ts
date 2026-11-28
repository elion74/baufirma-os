"use client";

import type { BeamerStats } from "@/shared/contracts/presentation";
import { clusterPoints, limitEdges, type Cluster } from "../../model/cluster";
import { diffParticipants, EventQueue, type Spot } from "../../model/events";
import { MAP_H, MAP_W, STATES } from "../germany";

/**
 * Deutschlandkarte als Canvas-2D-Renderer (ein Canvas, ein requestAnimationFrame-Takt).
 *
 * Entscheidung Canvas statt SVG: bei 100 Teilnehmern, 40 Linien und Partikeln wären SVG-Knoten pro Frame zu
 * aktualisieren. Hier wird die statische Grundkarte einmal in ein Offscreen-Canvas gerendert (Schatten, Glanz,
 * Punktraster, Grenzen) und pro Frame nur als Bild gezeichnet; darüber liegen die dynamischen Ebenen.
 *
 * Koordinaten: Kartenkoordinaten wie in germany.ts (x = (lng − 5.8)·cos 51°·100, y = (55.1 − lat)·100).
 */

const COS51 = Math.cos((51 * Math.PI) / 180);
export const project = (lat: number, lng: number): [number, number] => [(lng - 5.8) * COS51 * 100, (55.1 - lat) * 100];

type Pt = [number, number];
type Participant = BeamerStats["participants"][number];

const CLUSTER_R = 24; // Karteneinheiten (≈ 30 px): Scheiben bis CLUSTER_R/2 überlappen nie
const MAX_LINES = 28;
const BASE_PAD = 46;
const BASE_HEADROOM = 1.25;

const C = {
  accent: "91,141,239",
  bright: "156,192,255",
  white: "234,241,255",
  warm: "214,196,160",
  muted: "120,132,160",
};

type MarkerAnim = { appearAt: number; doneAt: number | null; x: number; y: number };
type ClusterAnim = { x: number; y: number; n: number; bumpAt: number };

export type RendererOptions = { reduced: boolean; fontFamily: string };

export class MapRenderer {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private px = 1;
  private fit = 1;
  private base: HTMLCanvasElement | null = null;
  private baseScale = 0;
  private raf = 0;
  private active = false;
  private last = 0;

  private stats: BeamerStats | null = null;
  private prevParticipants: Participant[] | null = null;
  private eventKey: string | null = null;
  private queue = new EventQueue();
  private spot: Spot | null = null;
  private spotEndAt = 0;
  private lastSpotAt = 0;

  private participants = new Map<string, Participant>();
  private rank = new Map<string, number>();
  private markers = new Map<string, MarkerAnim>();
  private clusters: Cluster[] = [];
  private clusterOf = new Map<string, string>();
  private clusterAnim = new Map<string, ClusterAnim>();
  private tenders = new Map<string, Pt>();
  private edges: BeamerStats["edges"] = [];
  private pulses: { x: number; y: number; at: number; strong: boolean }[] = [];

  private cam = { x: MAP_W / 2, y: MAP_H / 2, z: 1 };
  private camTarget = { x: MAP_W / 2, y: MAP_H / 2, z: 1 };
  private introAt = -1;
  private fps = { frames: 0, since: 0, value: 0 };
  /** ruhig: keine Auftritte, Kamera in Übersicht (Abschluss) */
  private quiet = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: RendererOptions,
  ) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("Canvas 2D nicht verfügbar");
    this.ctx = ctx;
  }

  get currentFps() {
    return this.fps.value;
  }

  /** Größe in CSS-Pixeln der Bühne, `pixelScale` = Bühnenskalierung × devicePixelRatio */
  setSize(w: number, h: number, pixelScale: number) {
    const px = Math.min(3, Math.max(0.5, pixelScale));
    if (w === this.w && h === this.h && Math.abs(px - this.px) < 0.01) return;
    this.w = w;
    this.h = h;
    this.px = px;
    this.canvas.width = Math.round(w * px);
    this.canvas.height = Math.round(h * px);
    this.fit = Math.min((w - 60) / MAP_W, (h - 90) / MAP_H);
    this.base = null;
    this.draw(performance.now());
  }

  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    if (on) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else cancelAnimationFrame(this.raf);
  }

  setQuiet(q: boolean) {
    this.quiet = q;
  }

  /** Einblendung der Karte (Grenzen ziehen sich, Marker erscheinen gestaffelt) */
  intro() {
    this.introAt = this.opts.reduced ? -1 : performance.now();
  }

  destroy() {
    this.setActive(false);
    this.base = null;
  }

  /* ───────── Daten ───────── */

  setData(stats: BeamerStats) {
    const now = performance.now();
    const eventKey = stats.event?.id ?? "none";
    if (this.eventKey !== null && eventKey !== this.eventKey) {
      // neue Präsentationssession: alles zurücksetzen, nichts nachspielen
      this.queue.reset();
      this.prevParticipants = null;
      this.markers.clear();
      this.clusterAnim.clear();
      this.pulses = [];
      this.spot = null;
    }
    this.eventKey = eventKey;

    const events = diffParticipants(this.prevParticipants, stats.participants, Date.now());
    const first = this.prevParticipants === null;
    this.prevParticipants = stats.participants;
    this.stats = stats;

    this.tenders.clear();
    for (const t of stats.tenders) if (t.point) this.tenders.set(t.id, project(t.point.lat, t.point.lng));

    const byJoin = [...stats.participants].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
    this.participants = new Map(byJoin.map((p) => [p.anonLabel, p]));
    // Rang 0 = jüngster Teilnehmer
    this.rank = new Map(byJoin.map((p, i) => [p.anonLabel, byJoin.length - 1 - i]));

    for (const p of byJoin) {
      if (!p.point) continue;
      const [x, y] = project(p.point.lat, p.point.lng);
      const m = this.markers.get(p.anonLabel);
      if (!m) {
        // Bestand erscheint mit der Einblendung, neue Teilnehmer mit Puls
        this.markers.set(p.anonLabel, { appearAt: first ? -1e9 : now, doneAt: p.status === "done" ? (first ? -1e9 : now) : null, x, y });
        if (!first) this.pulses.push({ x, y, at: now, strong: false });
      } else {
        m.x = x;
        m.y = y;
        if (p.status === "done" && m.doneAt === null) {
          m.doneAt = now;
          this.pulses.push({ x, y, at: now, strong: true });
        }
        if (p.status !== "done") m.doneAt = null;
      }
    }
    for (const k of [...this.markers.keys()]) if (!this.participants.has(k)) this.markers.delete(k);

    // Cluster in stabiler Reihenfolge (Beitritt)
    this.clusters = clusterPoints(
      byJoin.filter((p) => p.point).map((p) => ({ id: p.anonLabel, x: this.markers.get(p.anonLabel)!.x, y: this.markers.get(p.anonLabel)!.y })),
      CLUSTER_R,
    );
    this.clusterOf.clear();
    const keys = new Set<string>();
    for (const c of this.clusters) {
      keys.add(c.key);
      for (const id of c.ids) this.clusterOf.set(id, c.key);
      const a = this.clusterAnim.get(c.key);
      if (!a) this.clusterAnim.set(c.key, { x: c.x, y: c.y, n: c.ids.length, bumpAt: -1e9 });
      else if (a.n !== c.ids.length) {
        if (c.ids.length > a.n) a.bumpAt = now;
        a.n = c.ids.length;
      }
    }
    for (const k of [...this.clusterAnim.keys()]) if (!keys.has(k)) this.clusterAnim.delete(k);

    this.edges = stats.edges.filter((e) => this.tenders.has(e.tenderId) && this.participants.get(e.anonLabel)?.point);
    // Ohne Standort kein Marker und kein Auftritt (Liste und Kennzahlen zählen trotzdem)
    this.queue.push(events.filter((e) => this.participants.get(e.label)?.point));
    if (!this.active) this.draw(now);
  }

  /* ───────── Takt ───────── */

  private frame = (t: number) => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    this.fps.frames++;
    if (t - this.fps.since > 1000) {
      this.fps.value = Math.round((this.fps.frames * 1000) / (t - this.fps.since));
      this.fps.frames = 0;
      this.fps.since = t;
    }
    this.update(t, dt);
    this.draw(t);
  };

  private update(t: number, dt: number) {
    if (!this.quiet && this.queue.tick(Date.now())) {
      const s = this.queue.spot;
      this.spot = s && this.participants.has(s.label) ? s : null;
      if (this.spot) {
        this.spotEndAt = t + this.spot.duration;
        this.lastSpotAt = t;
        this.spotStart = t;
      }
    }
    if (this.spot && (t > this.spotEndAt || this.quiet)) this.spot = null;

    // Kamera: sanft, nie hektisch (kritisch gedämpft, Zeitkonstante ~1,4 s)
    const focus = this.spot ? this.markers.get(this.spot.label) : null;
    if (focus && !this.opts.reduced) {
      this.camTarget = {
        x: MAP_W / 2 + (focus.x - MAP_W / 2) * 0.32,
        y: MAP_H / 2 + (focus.y - MAP_H / 2) * 0.32,
        z: 1.07,
      };
    } else if (t - this.lastSpotAt > 2500 || this.opts.reduced) {
      this.camTarget = { x: MAP_W / 2, y: MAP_H / 2, z: 1 };
    }
    const k = 1 - Math.exp(-dt / 1.4);
    this.cam.x += (this.camTarget.x - this.cam.x) * k;
    this.cam.y += (this.camTarget.y - this.cam.y) * k;
    this.cam.z += (this.camTarget.z - this.cam.z) * k;

    // Cluster-Positionen gleiten
    const ck = 1 - Math.exp(-dt / 0.35);
    for (const c of this.clusters) {
      const a = this.clusterAnim.get(c.key);
      if (!a) continue;
      a.x += (c.x - a.x) * ck;
      a.y += (c.y - a.y) * ck;
    }
    this.pulses = this.pulses.filter((p) => t - p.at < 2400);
  }

  private spotStart = 0;

  /* ───────── Zeichnen ───────── */

  private toScreen(x: number, y: number): Pt {
    const s = this.fit * this.cam.z;
    return [(x - this.cam.x) * s + this.w / 2, (y - this.cam.y) * s + this.h / 2];
  }

  private draw(t: number) {
    const ctx = this.ctx;
    if (!this.w || !this.h) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.px, 0, 0, this.px, 0, 0);

    const intro = this.introAt < 0 ? 1 : Math.min(1, (t - this.introAt) / 1600);
    const ease = 1 - Math.pow(1 - intro, 3);
    if (intro >= 1) this.introAt = -1;

    // Grundkarte
    this.ensureBase();
    if (this.base) {
      const s = this.fit * this.cam.z * (0.965 + 0.035 * ease);
      ctx.save();
      ctx.globalAlpha = ease;
      ctx.translate(this.w / 2, this.h / 2);
      ctx.scale(s, s);
      ctx.translate(-this.cam.x, -this.cam.y);
      ctx.drawImage(this.base, -BASE_PAD, -BASE_PAD, MAP_W + 2 * BASE_PAD, MAP_H + 2 * BASE_PAD);
      ctx.restore();
    }
    if (intro < 1) this.drawBorderSweep(ease);
    if (!this.stats) return;

    const dataAlpha = intro < 1 ? Math.max(0, (intro - 0.35) / 0.65) : 1;
    ctx.save();
    ctx.globalAlpha = dataAlpha;
    this.drawTenders(t);
    this.drawEdges(t);
    this.drawPulses(t);
    this.drawMarkers(t);
    ctx.restore();
    this.drawLabel(t);
  }

  /** Statische Grundkarte einmalig rendern (bei Größenänderung neu) */
  private ensureBase() {
    const scale = this.fit * this.px * BASE_HEADROOM;
    if (this.base && Math.abs(scale - this.baseScale) < 0.001) return;
    this.baseScale = scale;
    const c = document.createElement("canvas");
    c.width = Math.ceil((MAP_W + 2 * BASE_PAD) * scale);
    c.height = Math.ceil((MAP_H + 2 * BASE_PAD) * scale);
    const g = c.getContext("2d");
    if (!g) return;
    g.scale(scale, scale);
    g.translate(BASE_PAD, BASE_PAD);
    const u = 1 / (this.fit * BASE_HEADROOM); // ≈ 1 Bildschirmpixel in Karteneinheiten

    const all = new Path2D();
    const paths = STATES.map((s) => new Path2D(s.d));
    for (const p of paths) all.addPath(p);

    // 1) weicher Schlagschatten (Tiefe)
    g.save();
    g.shadowColor = "rgba(0,0,0,0.75)";
    g.shadowBlur = 38 * scale;
    g.shadowOffsetY = 22 * scale;
    g.fillStyle = "#0a1020";
    g.fill(all);
    g.restore();

    // 2) leuchtende Außenkontur: breiter Strich, danach Fläche darüber (deckt die Innenhälfte ab)
    g.save();
    g.lineJoin = "round";
    g.shadowColor = "rgba(80,130,255,0.55)";
    g.shadowBlur = 16 * scale;
    g.strokeStyle = "rgba(150,186,255,0.55)";
    g.lineWidth = 3.4 * u;
    g.stroke(all);
    g.shadowBlur = 0;
    g.strokeStyle = "rgba(214,228,255,0.9)";
    g.lineWidth = 2.2 * u;
    g.stroke(all);
    g.restore();

    // 3) Fläche mit dezentem Verlauf
    const grad = g.createLinearGradient(0, 0, MAP_W * 0.4, MAP_H);
    grad.addColorStop(0, "#15233f");
    grad.addColorStop(0.55, "#101b33");
    grad.addColorStop(1, "#0c1528");
    g.fillStyle = grad;
    g.fill(all);

    // 4) feines Punktraster (moderne Datenoptik), auf Deutschland begrenzt
    g.save();
    g.clip(all);
    const step = 6.2;
    g.fillStyle = "rgba(150,180,240,0.13)";
    for (let y = 0; y < MAP_H; y += step) {
      const off = (Math.round(y / step) % 2) * (step / 2);
      for (let x = off; x < MAP_W; x += step) {
        g.beginPath();
        g.arc(x, y, 0.62, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Lichtkante oben links
    const sheen = g.createRadialGradient(MAP_W * 0.3, MAP_H * 0.15, 10, MAP_W * 0.3, MAP_H * 0.15, MAP_H * 0.9);
    sheen.addColorStop(0, "rgba(120,160,255,0.10)");
    sheen.addColorStop(1, "rgba(120,160,255,0)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, MAP_W, MAP_H);
    g.restore();

    // 5) Bundeslandgrenzen, sehr leise
    g.save();
    g.lineJoin = "round";
    g.strokeStyle = "rgba(150,180,240,0.2)";
    g.lineWidth = 1 * u;
    for (const p of paths) g.stroke(p);
    g.restore();

    this.base = c;
  }

  private drawBorderSweep(ease: number) {
    // Grenzen „ziehen sich“ während der Einblendung
    const ctx = this.ctx;
    ctx.save();
    const s = this.fit * this.cam.z * (0.965 + 0.035 * ease);
    ctx.translate(this.w / 2, this.h / 2);
    ctx.scale(s, s);
    ctx.translate(-this.cam.x, -this.cam.y);
    ctx.strokeStyle = `rgba(${C.bright},${0.9 * (1 - ease)})`;
    ctx.lineWidth = 1.4 / s;
    ctx.setLineDash([900 * ease, 900]);
    for (const st of STATES) ctx.stroke(new Path2D(st.d));
    ctx.restore();
  }

  private visibleEdges() {
    const focus = this.spot?.kind === "done" ? this.spot.label : null;
    return limitEdges(this.edges, (l) => this.rank.get(l) ?? 999, MAX_LINES, focus);
  }

  private originOf(label: string): Pt | null {
    const ck = this.clusterOf.get(label);
    const a = ck ? this.clusterAnim.get(ck) : null;
    if (a && (this.clusters.find((c) => c.key === ck)?.ids.length ?? 1) > 1) return [a.x, a.y];
    const m = this.markers.get(label);
    return m ? [m.x, m.y] : null;
  }

  private drawTenders(t: number) {
    const ctx = this.ctx;
    const targeted = new Set(this.visibleEdges().map((e) => e.tenderId));
    const spotTargets = this.spot?.kind === "done" ? new Set(this.edges.filter((e) => e.anonLabel === this.spot!.label).map((e) => e.tenderId)) : null;
    for (const [id, [mx, my]] of this.tenders) {
      const [x, y] = this.toScreen(mx, my);
      const hit = targeted.has(id);
      const sp = spotTargets?.has(id);
      const r = sp ? 5.2 : hit ? 4 : 3;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      if (sp) {
        const k = Math.min(1, (t - this.spotStart - 900) / 500);
        if (k > 0) {
          ctx.fillStyle = `rgba(${C.bright},${0.18 * k})`;
          ctx.fillRect(-r * 2.4, -r * 2.4, r * 4.8, r * 4.8);
        }
      }
      ctx.fillStyle = sp ? `rgba(${C.white},0.95)` : hit ? `rgba(${C.white},0.62)` : `rgba(${C.white},0.26)`;
      ctx.fillRect(-r / 2, -r / 2, r, r);
      ctx.restore();
    }
  }

  private arc(a: Pt, b: Pt): { p0: Pt; c: Pt; p1: Pt } {
    const [x1, y1] = a;
    const [x2, y2] = b;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(0.32, 10 / len + 0.18);
    let nx = -dy * k;
    let ny = dx * k;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    return { p0: a, c: [mx + nx, my + ny], p1: b };
  }

  private drawEdges(t: number) {
    const ctx = this.ctx;
    const edges = this.visibleEdges();
    const spotLabel = this.spot?.kind === "done" ? this.spot.label : null;
    ctx.save();
    ctx.lineCap = "round";
    let si = 0;
    for (const e of edges) {
      const o = this.originOf(e.anonLabel);
      const tp = this.tenders.get(e.tenderId);
      if (!o || !tp) continue;
      const a = this.toScreen(o[0], o[1]);
      const b = this.toScreen(tp[0], tp[1]);
      const { c } = this.arc(a, b);
      const isSpot = e.anonLabel === spotLabel;
      const rank = this.rank.get(e.anonLabel) ?? 99;
      if (isSpot) {
        const delay = 350 + si++ * 160;
        const k = this.opts.reduced ? 1 : Math.max(0, Math.min(1, (t - this.spotStart - delay) / 900));
        const ek = 1 - Math.pow(1 - k, 3);
        if (ek <= 0) continue;
        ctx.strokeStyle = `rgba(${C.bright},0.95)`;
        ctx.lineWidth = e.strong ? 2.4 : 1.7;
        ctx.shadowColor = `rgba(${C.accent},0.9)`;
        ctx.shadowBlur = 10;
        this.strokePartial(a, c, b, ek);
        ctx.shadowBlur = 0;
        if (ek < 1) {
          const [hx, hy] = quad(a, c, b, ek);
          this.glowDot(hx, hy, 4.2, 1);
        } else if (!this.opts.reduced) {
          for (let j = 0; j < 3; j++) {
            const ph = ((t - this.spotStart) / 1300 + j / 3) % 1;
            const [px, py] = quad(a, c, b, ph);
            this.glowDot(px, py, 2.4, 0.9);
          }
        }
      } else {
        // ruhige Linien: jüngere etwas deutlicher, ältere sehr leise
        const fresh = rank < 6;
        const alpha = (e.strong ? 0.22 : 0.13) * (fresh ? 1 : 0.55);
        ctx.strokeStyle = `rgba(${C.bright},${alpha})`;
        ctx.lineWidth = e.strong ? 1.3 : 1;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
        ctx.stroke();
        if (!this.opts.reduced && rank < 24) {
          // ein langsamer Datenpartikel je Linie, Phase je Kante verschieden
          const period = 4200 + (hash(e.anonLabel + e.tenderId) % 2400);
          const ph = ((t + hash(e.tenderId + e.anonLabel) * 7) % period) / period;
          const [px, py] = quad(a, c, b, ph);
          const fade = Math.sin(ph * Math.PI);
          this.glowDot(px, py, 1.6, 0.55 * fade);
        }
      }
    }
    ctx.restore();
  }

  private strokePartial(a: Pt, c: Pt, b: Pt, k: number) {
    // Teilstück einer quadratischen Bézierkurve (de Casteljau)
    const ctx = this.ctx;
    const ac: Pt = [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
    const end = quad(a, c, b, k);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(ac[0], ac[1], end[0], end[1]);
    ctx.stroke();
  }

  private glowDot(x: number, y: number, r: number, a: number) {
    if (a <= 0.01) return;
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, `rgba(${C.white},${a})`);
    g.addColorStop(0.35, `rgba(${C.bright},${a * 0.55})`);
    g.addColorStop(1, `rgba(${C.accent},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawPulses(t: number) {
    if (this.opts.reduced) return;
    const ctx = this.ctx;
    for (const p of this.pulses) {
      const k = (t - p.at) / (p.strong ? 2200 : 1700);
      if (k < 0 || k > 1) continue;
      const [x, y] = this.toScreen(p.x, p.y);
      const e = 1 - Math.pow(1 - k, 2.4);
      ctx.strokeStyle = `rgba(${C.bright},${(p.strong ? 0.75 : 0.5) * (1 - k)})`;
      ctx.lineWidth = p.strong ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(x, y, 6 + e * (p.strong ? 46 : 30), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawMarkers(t: number) {
    const introStart = this.introAt >= 0 ? this.introAt : -1;
    const spotLabel = this.spot?.label ?? null;
    let idx = 0;
    for (const c of this.clusters) {
      const a = this.clusterAnim.get(c.key);
      if (!a) continue;
      idx++;
      const introK = introStart >= 0 ? clamp01((t - introStart - 600 - idx * 18) / 500) : 1;
      if (c.ids.length > 1) {
        this.drawCluster(c, a, t, introK, spotLabel !== null && c.ids.includes(spotLabel));
        continue;
      }
      const id = c.ids[0]!;
      const m = this.markers.get(id);
      const p = this.participants.get(id);
      if (!m || !p) continue;
      const appear = this.opts.reduced ? 1 : clamp01((t - m.appearAt) / 650) * introK;
      if (appear <= 0) continue;
      const [x, y] = this.toScreen(a.x, a.y);
      const focus = id === spotLabel;
      this.drawParticipant(x, y, p.status, m, t, appear, focus);
    }
  }

  private drawParticipant(x: number, y: number, status: Participant["status"], m: MarkerAnim, t: number, appear: number, focus: boolean) {
    const ctx = this.ctx;
    const pop = backOut(appear);
    const r = (focus ? 6.4 : 5) * pop;
    if (status === "error") {
      ctx.fillStyle = `rgba(${C.muted},${0.7 * appear})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (status === "done") {
      const dk = m.doneAt === null || this.opts.reduced ? 1 : clamp01((t - m.doneAt) / 700);
      // Halo
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 3.6);
      halo.addColorStop(0, `rgba(${C.accent},${0.38 * appear})`);
      halo.addColorStop(1, `rgba(${C.accent},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${C.accent},${appear})`;
      ctx.beginPath();
      ctx.arc(x, y, r * (0.55 + 0.45 * backOut(dk)), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${C.white},${0.95 * appear})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // in Arbeit: Ring mit langsam umlaufendem Bogen
    ctx.strokeStyle = `rgba(${C.bright},${0.5 * appear})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${C.accent},${0.55 * appear})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    if (!this.opts.reduced) {
      const rot = (t / 2400) * Math.PI * 2;
      ctx.strokeStyle = `rgba(${C.white},${0.9 * appear})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y, r + 3, rot, rot + Math.PI * 0.55);
      ctx.stroke();
    }
  }

  private drawCluster(c: Cluster, a: ClusterAnim, t: number, introK: number, focus: boolean) {
    const ctx = this.ctx;
    const [x, y] = this.toScreen(a.x, a.y);
    const n = c.ids.length;
    const bump = this.opts.reduced ? 0 : Math.max(0, 1 - (t - a.bumpAt) / 600);
    const r = Math.min(CLUSTER_R / 2 - 1, 6 + 1.6 * Math.sqrt(n)) * this.fit * this.cam.z * (1 + 0.1 * bump) * backOut(introK);
    if (r <= 0.5) return;
    let working = 0;
    let done = 0;
    for (const id of c.ids) {
      const s = this.participants.get(id)?.status;
      if (s === "done") done++;
      else if (s !== "error") working++;
    }
    const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4);
    halo.addColorStop(0, `rgba(${C.accent},${(focus ? 0.4 : 0.26) * introK})`);
    halo.addColorStop(1, `rgba(${C.accent},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();

    const fill = ctx.createLinearGradient(x, y - r, x, y + r);
    fill.addColorStop(0, `rgba(108,156,248,${0.96 * introK})`);
    fill.addColorStop(1, `rgba(62,110,214,${0.96 * introK})`);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${C.white},${0.55 * introK})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Anteil fertig als feiner Ring
    if (done > 0 && done < n) {
      ctx.strokeStyle = `rgba(${C.white},${0.9 * introK})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 3.5, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * done) / n);
      ctx.stroke();
    }
    if (working > 0 && !this.opts.reduced) {
      const rot = (t / 2400) * Math.PI * 2;
      ctx.strokeStyle = `rgba(${C.bright},${0.6 * introK})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r + 7, rot, rot + Math.PI * 0.4);
      ctx.stroke();
    }

    ctx.fillStyle = `rgba(255,255,255,${introK})`;
    ctx.font = `650 ${Math.round(Math.max(14, r * 0.8))}px ${this.opts.fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(n), x, y + 0.5);
  }

  private drawLabel(t: number) {
    const s = this.spot;
    if (!s) return;
    const m = this.markers.get(s.label);
    if (!m) return;
    const ck = this.clusterOf.get(s.label);
    const a = ck ? this.clusterAnim.get(ck) : null;
    const [x, y] = this.toScreen(a?.x ?? m.x, a?.y ?? m.y);
    const life = t - this.spotStart;
    const remain = this.spotEndAt - t;
    const alpha = this.opts.reduced ? 1 : clamp01(life / 280) * clamp01(remain / 320);
    if (alpha <= 0) return;

    const title = s.label;
    const sub =
      s.kind === "done"
        ? s.matchCount === 1
          ? "1 passende Ausschreibung"
          : s.matchCount > 0
            ? `${s.matchCount} passende Ausschreibungen`
            : "Analyse fertig"
        : s.kind === "joined"
          ? "ist beigetreten"
          : "Analyse nicht möglich";

    const ctx = this.ctx;
    const f1 = `650 22px ${this.opts.fontFamily}`;
    const f2 = `500 18px ${this.opts.fontFamily}`;
    ctx.font = f1;
    const w1 = ctx.measureText(title).width;
    ctx.font = f2;
    const w2 = ctx.measureText(sub).width;
    const padX = 18;
    const bw = Math.max(w1, w2) + padX * 2;
    const bh = 66;
    const right = x < this.w * 0.58;
    let bx = right ? x + 26 : x - 26 - bw;
    let by = y - bh / 2 - (this.opts.reduced ? 0 : 6 * (1 - alpha));
    bx = Math.max(8, Math.min(this.w - bw - 8, bx));
    by = Math.max(8, Math.min(this.h - bh - 8, by));

    ctx.save();
    ctx.globalAlpha = alpha;
    // Verbindung Marker → Etikett
    ctx.strokeStyle = `rgba(${C.bright},0.5)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + (right ? 9 : -9), y);
    ctx.lineTo(right ? bx : bx + bw, y);
    ctx.stroke();

    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = "rgba(9,14,28,0.88)";
    ctx.fill();
    ctx.strokeStyle = s.kind === "error" ? "rgba(160,170,190,0.35)" : `rgba(${C.bright},0.42)`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = f1;
    ctx.fillStyle = `rgba(${C.white},1)`;
    ctx.fillText(title, bx + padX, by + 28);
    ctx.font = f2;
    ctx.fillStyle = s.kind === "done" ? `rgba(${C.bright},1)` : "rgba(190,200,220,0.85)";
    ctx.fillText(sub, bx + padX, by + 52);
    ctx.restore();
  }
}

/* ───────── Hilfen ───────── */

function quad(a: Pt, c: Pt, b: Pt, k: number): Pt {
  const u = 1 - k;
  return [u * u * a[0] + 2 * u * k * c[0] + k * k * b[0], u * u * a[1] + 2 * u * k * c[1] + k * k * b[1]];
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function backOut(k: number) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  const x = clamp01(k);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
