// Lays out a universe as a sea chart: each story a territory in its own cell of the sea,
// each canon entry a marker between the stories it joins, and a road from marker to territory.
// Everything is seeded from names, so the same universe always draws the same map.
import type { Format } from "../domain/pipeline";
import type { Story } from "../domain/types";
import type { EntryKind, Universe } from "../storage/universes";
import { hash } from "./Contours";

export const MAP_W = 960;
export const MAP_H = 600;

export interface Territory {
  story: string;
  format: Format | null;
  cx: number;
  cy: number;
  r: number;
  d: string;
  label: string;
  tx: number;
  ty: number;
  size: number;
}
export interface Marker {
  title: string;
  kind: EntryKind;
  x: number;
  y: number;
  /** Position in the universe's entries. */
  index: number;
}
export interface Road {
  id: string;
  marker: number;
  story: string;
  d: string;
}
export interface MapLayout {
  territories: Territory[];
  markers: Marker[];
  roads: Road[];
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n: number) => n.toFixed(1);
const lc = (s: string) => s.trim().toLowerCase();

/** A soft closed outline inside the circle (cx, cy, r): eight wobbling points joined with Catmull-Rom curves. */
function blob(cx: number, cy: number, r: number, rand: () => number): string {
  const pts = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const rr = r * (0.8 + rand() * 0.18);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as const;
  });
  const at = (i: number) => pts[(i + pts.length) % pts.length];
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${f(c1[0])} ${f(c1[1])}, ${f(c2[0])} ${f(c2[1])}, ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d} Z`;
}

function fit(name: string, room: number, size: number): string {
  const max = Math.max(6, Math.floor(room / (size * 0.47)));
  return name.length <= max ? name : `${name.slice(0, max - 1).trimEnd()}…`;
}

export function layoutMap(u: Universe, stories: Story[]): MapLayout {
  const names: string[] = [];
  for (const s of [...u.stories, ...u.entries.flatMap((e) => Object.keys(e.appears))]) if (!names.some((n) => lc(n) === lc(s))) names.push(s);

  const n = Math.max(names.length, 1);
  const cols = Math.ceil(((n * MAP_W) / MAP_H) ** 0.5);
  const rows = Math.ceil(n / cols);
  const cw = MAP_W / cols;
  const ch = MAP_H / rows;
  const r = Math.min(Math.min(cw, ch) * 0.36, 160);

  const territories: Territory[] = names.map((story, i) => {
    const rand = rng(hash(`${u.title}|${story}`));
    const col = i % cols;
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const offset = ((cols - inRow) * cw) / 2;
    const jx = Math.max(0, cw / 2 - r) * 0.7;
    const jy = Math.max(0, ch / 2 - r) * 0.7;
    const cx = offset + col * cw + cw / 2 + (rand() - 0.5) * 2 * jx;
    const cy = row * ch + ch / 2 + (rand() - 0.5) * 2 * jy;
    const size = Math.max(13, Math.min(22, r / 6));
    const match = stories.find((s) => lc(s.title) === lc(story) || lc(s.key) === lc(story));
    return { story, format: match?.format ?? null, cx, cy, r, d: blob(cx, cy, r, rand), label: fit(story, r * 1.5, size), tx: cx - r * 0.72, ty: cy - r * 0.1, size };
  });
  const territory = (s: string) => territories.find((t) => lc(t.story) === lc(s));

  const markers: Marker[] = [];
  u.entries.forEach((e, i) => {
    const joined = Object.keys(e.appears).map(territory).filter((t): t is Territory => !!t);
    const rand = rng(hash(`${u.title}#${e.title}`));
    let x: number;
    let y: number;
    if (joined.length >= 2) {
      x = joined.reduce((a, t) => a + t.cx, 0) / joined.length;
      y = joined.reduce((a, t) => a + t.cy, 0) / joined.length;
    } else if (joined.length === 1) {
      const a = rand() * Math.PI * 2;
      x = joined[0].cx + Math.cos(a) * joined[0].r * 0.5;
      y = joined[0].cy + Math.sin(a) * joined[0].r * 0.5;
    } else {
      x = MAP_W * (0.2 + rand() * 0.6);
      y = MAP_H - 40;
    }
    const clamp = () => {
      x = Math.min(MAP_W - 24, Math.max(24, x));
      y = Math.min(MAP_H - 24, Math.max(24, y));
    };
    clamp();
    const [bx, by] = [x, y];
    for (let k = 1; markers.some((m) => Math.hypot(m.x - x, m.y - y) < 36) && k < 200; k++) {
      x = bx + Math.cos(k * 2.4) * (14 + 6 * k);
      y = by + Math.sin(k * 2.4) * (14 + 6 * k);
      clamp();
    }
    markers.push({ title: e.title, kind: e.kind, x, y, index: i });
  });

  const roads: Road[] = [];
  markers.forEach((m, i) => {
    Object.keys(u.entries[i].appears).forEach((story, k) => {
      const t = territory(story);
      if (!t) return;
      const [tx, ty] = [t.cx, t.cy - t.r * 0.15];
      const len = Math.hypot(tx - m.x, ty - m.y) || 1;
      const bend = (k % 2 ? 1 : -1) * Math.min(40, len * 0.25);
      const qx = (m.x + tx) / 2 + (-(ty - m.y) / len) * bend;
      const qy = (m.y + ty) / 2 + ((tx - m.x) / len) * bend;
      roads.push({ id: `road-${i}-${k}`, marker: i, story: t.story, d: `M ${f(m.x)} ${f(m.y)} Q ${f(qx)} ${f(qy)} ${f(tx)} ${f(ty)}` });
    });
  });

  return { territories, markers, roads };
}
