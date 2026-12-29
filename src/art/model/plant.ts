// 작물을 짓는 부품: 잎, 뿌리, 열매, 꽃, 이삭, 버섯과, 그것으로 한 포기를 세우는 모양 열여섯.
// 어느 작물이 무엇으로 되어 있는지는 crops.ts에 적는다. 16단위가 한 칸이고 앞면은 +Z다.
import { cel, from, hash, on, type Paint, pick, type Ramp, sculpt, wood } from "./kit";
import type { V3 } from "./types";

type Hand = ReturnType<typeof sculpt>;
const ramps = new Map<string, Ramp>();
export const tone = (c: string): Ramp => ramps.get(c) ?? (ramps.set(c, from(c)), ramps.get(c)!);
/** 고른 색에 명암. lift는 밝기, speck은 얼룩. */
export const flesh = (c: string, lift = 0, speck = 0): Paint => (t) => pick(tone(c), cel(t, { lift }) - (speck && hash(Math.floor(t.x * 1.4) + t.nx * 9, Math.floor(t.y * 1.4), Math.floor(t.z * 1.4) + t.nz * 9) < speck ? 0.25 : 0));
/** 잎: 가운데 잎맥이 밝다. */
export const leafP = (c: string, lift = 0, vein = ""): Paint => (t) => {
  const p = on(t), mid = p.n === 1 && Math.abs(p.u - p.w / 2) < (p.w > 3 ? 0.4 : 0.26) && p.w > 1.8;
  return mid && vein ? tone(vein)[3] : pick(tone(c), cel(t, { lift }) + (mid ? 0.25 : 0));
};
/** 아래에서 위로 색이 바뀐다. at은 바뀌는 높이(0..1). */
export const fade = (lo: string, hi: string, at = 0.5): Paint => (t) => pick(tone(t.fy + (hash(Math.floor(t.x * 2), Math.floor(t.z * 2)) - 0.5) * 0.12 > at ? hi : lo), cel(t));
/** 세로 줄무늬. */
export const stripe = (a: string, b: string, n = 3): Paint => (t) => { const p = on(t); return pick(tone(p.n !== 1 && Math.floor((p.u / p.w) * n * 2 + 0.5) % 2 ? b : a), cel(t)); };
export const spot = (a: string, b: string, k = 0.2, s = 1): Paint => (t) => pick(tone(hash(Math.floor(t.x / s) + t.nx * 7, Math.floor(t.y / s), Math.floor(t.z / s) + t.nz * 7) < k ? b : a), cel(t));
const lush = (c: string): Paint => (t) => pick(tone(c), cel(t, { low: Math.min(3, on(t).h * 0.3) }) - (hash(Math.floor(t.x / 1.5), Math.floor(t.y / 1.5), Math.floor(t.z / 1.5)) < 0.13 ? 0.25 : 0));
const asPaint = (c: string | Paint, lift = 0): Paint => (typeof c === "string" ? flesh(c, lift) : c);
type Hue = string | Paint;

/** 붓: 자리와 크기를 옮겨 가며 블록을 놓는다. */
export class Pen {
  constructor(readonly h: Hand, readonly bone = "root", readonly o: V3 = [0, 0, 0], readonly k = 1, readonly seed = 1) {}
  at(x: number, y: number, z: number, k = 1, bone = this.bone): Pen {
    return new Pen(this.h, bone, [this.o[0] + x * this.k, this.o[1] + y * this.k, this.o[2] + z * this.k], this.k * k, this.seed + x * 3.1 + z * 1.7);
  }
  rnd(i: number, j = 0): number {
    return hash(i + 0.5, j + 0.5, this.seed);
  }
  private spot(p: V3): V3 {
    return [this.o[0] + p[0] * this.k, this.o[1] + p[1] * this.k, this.o[2] + p[2] * this.k];
  }
  /** 가운데가 (x, z)이고 바닥이 y인 블록. */
  box(x: number, y: number, z: number, w: number, t: number, d: number, c: Hue, rot?: V3, pivot?: V3): void {
    this.h.add(this.bone, this.spot([x - w / 2, y, z - d / 2]), this.spot([x + w / 2, y + t, z + d / 2]), asPaint(c), rot, pivot && this.spot(pivot));
  }
  bar(p: V3, q: V3, w: number, t: number, c: Hue): void {
    this.h.bar(this.bone, this.spot(p), this.spot(q), w * this.k, t * this.k, asPaint(c));
  }
  /** 각도 a로 r0에서 r1까지, 높이 y0에서 y1까지 뻗은 잎이나 가지. */
  ray(a: number, r0: number, y0: number, r1: number, y1: number, w: number, t: number, c: Hue): void {
    const u = Math.cos(a), v = Math.sin(a);
    this.bar([u * r0, y0, v * r0], [u * r1, y1, v * r1], w, t, c);
  }
}
/** 부품 하나: 높이와 그리는 법. 바닥이 y=0이다. */
export interface Bit { t: number; draw: (p: Pen) => void }
const bit = (t: number, draw: (p: Pen) => void): Bit => ({ t, draw });
const TAU = Math.PI * 2;

// ---- 잎
export type Leafage = (p: Pen, g: number) => void;
export const G = { mid: "#63b257", lime: "#8cc653", deep: "#3f8f4c", blue: "#5f9f86", grey: "#9db894", yellow: "#c3d25a", dark: "#2f7044", olive: "#8a9a4a", red: "#a8485a" };
/** 깃털 같은 잎. */
export const feather = (c = G.mid, n = 5, l = 8, w = 1.2): Leafage => (p, g) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + p.rnd(1) * 2, r = l * (0.42 + 0.2 * p.rnd(i)) * g, y = l * (0.85 + 0.3 * p.rnd(i, 1)) * g;
    p.ray(a, 0.4, 0, r * 0.5, y * 0.62, w * 0.7, 0.7, c), p.ray(a, r * 0.5, y * 0.6, r, y, w, 0.7, c);
    for (const s of [-1, 1]) { const u = Math.cos(a), v = Math.sin(a), x = u * r * 0.62, z = v * r * 0.62; p.bar([x, y * 0.72, z], [x - v * s * 2.4 * g, y * 0.92, z + u * s * 2.4 * g], w, 0.6, i % 2 ? c : G.lime); }
  }
};
/** 곧고 긴 잎 (양파, 마늘, 붓꽃). bend는 끝이 눕는 정도. */
export const strap = (c = G.mid, n = 6, l = 11, w = 1.6, bend = 0.4): Leafage => (p, g) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + p.rnd(2) * 3, r = 1 + bend * l * 0.35, y = l * (0.75 + 0.35 * p.rnd(i)) * g;
    p.ray(a, 0.3, 0, r * 0.5 * g, y * 0.7, w, 0.7, leafP(c, i % 2 ? 0 : -0.1)), p.ray(a, r * 0.5 * g, y * 0.68, r * 1.5 * g + 0.3, y * (1 - bend * 0.35), w * 0.8, 0.6, leafP(c, 0.08));
  }
};
/** 잎자루 끝의 넓은 잎. vein은 잎맥과 잎자루의 색. */
export const broad = (c = G.mid, n = 5, l = 7, w = 3.6, vein = "", up = 0.9): Leafage => (p, g) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + p.rnd(3) * 3, r = l * (0.75 + 0.3 * p.rnd(i)) * g, y = l * up * (0.8 + 0.4 * p.rnd(i, 2)) * g, u = Math.cos(a), v = Math.sin(a);
    p.ray(a, 0.3, 0, r * 0.45, y * 0.8, Math.max(0.8, w * 0.3), 0.9, vein || c), p.ray(a, r * 0.36, y * 0.7, r * 0.62, y * 0.94, w * 0.72 * g, 0.7, leafP(c, i % 2 ? 0.02 : -0.08, vein)), p.ray(a, r * 0.56, y * 0.92, r * 1.04, y, w * g, 0.8, leafP(c, i % 2 ? 0.05 : -0.05, vein));
    p.bar([u * r * 1, y * 0.99, v * r * 1], [u * r * 1.34, y * 0.84, v * r * 1.34], w * 0.52 * g, 0.7, leafP(c, 0.08, vein));
  }
};
/** 둥글게 겹친 포기. ruffle이면 가장자리가 들쭉날쭉하다. */
export const rosette = (c = G.lime, inner = c, n = 7, r = 6, y = 4.5, w = 4, o: { ruffle?: boolean; flat?: number; vein?: string } = {}): Leafage => (p, g) => {
  const f = o.flat ?? 1;
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < n - ring * 2; i++) {
    const m = n - ring * 2, a = (i / m) * TAU + ring * 0.5 + p.rnd(4), R = r * (1 - ring * 0.3) * g, Y = y * (0.55 + ring * 0.38) * f * g + 0.6, col = ring === 2 ? inner : c, u = Math.cos(a), v = Math.sin(a);
    p.ray(a, 0.5, 0.2 + ring * 0.3, R, Y, w * (1 - ring * 0.16) * g, 0.8, leafP(col, (ring - 1) * 0.1, o.vein));
    if (o.ruffle) for (const s of [-1, 1]) p.box(u * R * 0.9 - v * s * w * 0.42 * g, Y - 0.5, v * R * 0.9 + u * s * w * 0.42 * g, 1.5 * g, 1.3 * g, 1.5 * g, leafP(col, 0.12), [0, i * 40, 0]);
  }
};
export const none: Leafage = () => {};
export const both = (...l: Leafage[]): Leafage => (p, g) => l.forEach((f) => f(p, g));
/** 줄기 하나에 층층이 난 잎. */
export const stem = (c = G.mid, tall = 14, tiers = 4, len = 5, w = 3, st = c, droop = 0.6): Leafage => (p, g) => {
  p.box(0, 0, 0, 1.3, tall * g, 1.3, st);
  const m = Math.max(1, Math.round(tiers * g));
  for (let j = 0; j < m; j++) for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + j * 1.9 + p.rnd(5), y = (tall * g * (j + 0.8)) / (m + 0.4), l = len * (1.1 - (0.5 * j) / tiers) * (0.6 + 0.4 * g);
    p.ray(a, 0.4, y, l * 0.4, y + 1.5, w * 0.5, 0.7, leafP(c, -0.08)), p.ray(a, l * 0.36, y + 1.5, l * 0.78, y + 1.6 - droop, w * 0.96, 0.7, leafP(c, 0.05)), p.ray(a, l * 0.74, y + 1.6 - droop * 0.9, l * 1.1, y + 1.4 - droop * 2.6, w * 0.54, 0.6, leafP(c, 0.1));
  }
};
/** 덤불처럼 뭉친 잎. */
export const lump = (c = G.mid, w = 8, t = 8, y = 2, n = 3): Leafage => (p, g) => {
  p.box(0, 0, 0, 1.3, y + 1, 1.3, wood(tone("#a9744c")));
  for (let i = 0; i < n; i++) { const a = p.rnd(6) * 6 + (i * TAU) / n, d = i ? w * 0.26 : 0, k = (i ? 0.72 : 1) * g; p.box(Math.cos(a) * d, y + (i ? p.rnd(i) * t * 0.35 : 0), Math.sin(a) * d, w * k, t * k, w * k, lush(c), [0, 20 + i * 37, 0]); }
};

// ---- 거둔 것
/** 끝이 가는 뿌리. */
export const taper = (c: Hue, w = 3.2, l = 8, o: { cap?: string; top?: Leafage; tip?: number; rings?: boolean } = {}): Bit => bit(l, (p) => {
  const n = 4;
  for (let i = 0; i < n; i++) { const k = 1 - (i / n) * (1 - (o.tip ?? 0.3)), y = l - (l / n) * (i + 1); p.box((i % 2 ? 0.12 : -0.06) * w * 0.2, y - 0.1, 0, w * k, l / n + 0.2, w * k, i === 0 && o.cap ? o.cap : c, [0, i * 9, 0]); }
  p.box(0, -l * 0.14, 0, w * 0.18, l * 0.16, w * 0.18, c);
});
/** 둥근 것: 세 블록을 엇갈려 모서리를 죽인다. */
export const round = (c: Hue, w = 5, t = w * 0.9, o: { cap?: Hue; stem?: string; leaf?: string; tail?: boolean; crown?: string; base?: Hue } = {}): Bit => bit(t, (p) => {
  const q = w * 0.72;
  p.box(0, t * 0.1, 0, w, t * 0.74, q, c), p.box(0, t * 0.12, 0, q, t * 0.72, w, c), p.box(0, 0, 0, q * 0.95, t, q * 0.95, c);
  if (o.cap) p.box(0, t * 0.62, 0, w * 0.9, t * 0.42, w * 0.9, o.cap, [0, 12, 0]);
  if (o.base) p.box(0, -t * 0.02, 0, w * 0.84, t * 0.3, w * 0.84, o.base, [0, 12, 0]);
  if (o.tail) p.box(0, -t * 0.34, 0, w * 0.16, t * 0.4, w * 0.16, o.base ?? c);
  if (o.stem) p.box(0, t * 0.96, 0, w * 0.14, w * 0.28, w * 0.14, o.stem);
  if (o.leaf) p.ray(0.6, 0, t, w * 0.5, t + w * 0.22, w * 0.3, 0.5, o.leaf);
  if (o.crown) for (let i = 0; i < 4; i++) p.ray((i * TAU) / 4 + 0.4, 0, t * 1.02, w * 0.42, t * 0.98, w * 0.2, 0.5, o.crown);
});
/** 골이 진 호박. */
export const ribbed = (c: Hue, w = 9, t = 6, o: { stem?: string; alt?: Hue } = {}): Bit => bit(t, (p) => {
  for (let i = 0; i < 4; i++) p.box(0, i % 2 ? 0.05 * t : 0, 0, w, t * (i % 2 ? 0.92 : 1), w * 0.36, i % 2 && o.alt ? o.alt : c, [0, i * 45, 0], [0, 0, 0]);
  p.box(0, t * 0.08, 0, w * 0.74, t * 0.86, w * 0.74, c, [0, 22, 0]);
  if (o.stem) p.box(0, t * 0.94, 0, w * 0.15, t * 0.3, w * 0.15, o.stem, [0, 10, 14]);
});
/** 누운 긴 열매. end는 끝이 부푸는 정도, bow는 휘는 정도. */
export const lying = (c: Hue, l = 9, w = 2.6, o: { end?: number; bow?: number; cap?: string; tip?: Hue; bumps?: string } = {}): Bit => bit(w, (p) => {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, k = w * (1 + ((o.end ?? 1) - 1) * u) * (i === 0 || i === n - 1 ? 0.84 : 1), x = -l / 2 + l * u;
    p.box(x, (o.bow ?? 0) * Math.sin(u * Math.PI) * 1.6, 0, l / n + 0.3, k, k, i === n - 1 && o.tip ? o.tip : c);
    if (o.bumps) for (const s of [-1, 1]) p.box(x + s * 0.4, (o.bow ?? 0) * Math.sin(u * Math.PI) * 1.6 + k * 0.86, s * k * 0.2, 0.8, k * 0.24, 0.8, o.bumps);
  }
  if (o.cap) p.box(-l / 2 - 0.6, w * 0.3, 0, 1.6, w * 0.5, w * 0.5, o.cap);
});
/** 선 채 매달리는 긴 열매. 위가 가늘고 아래가 굵거나 그 반대다. */
export const hang = (c: Hue, l = 7, w = 2.4, o: { end?: number; cap?: string; tip?: string } = {}): Bit => bit(l, (p) => {
  const n = 4;
  for (let i = 0; i < n; i++) { const u = i / (n - 1), k = w * (1 + ((o.end ?? 1) - 1) * u) * (i === n - 1 ? 0.8 : 1); const y = l - (l / n) * (i + 1), q = i === n - 1 && o.tip ? o.tip : c; if (w > 2) p.box(0, y, 0, k, l / n + 0.12, k * 0.74, q), p.box(0, y, 0, k * 0.74, l / n + 0.12, k, q); else p.box((i % 2) * 0.12, y, 0, k, l / n + 0.2, k, q, [0, i * 11, 0]); }
  if (o.cap) p.box(0, l - 0.2, 0, w * 0.86, w * 0.36, w * 0.86, o.cap), p.box(0, l + w * 0.3, 0, w * 0.26, w * 0.5, w * 0.26, o.cap);
});
/** 울퉁불퉁한 덩이 여럿. */
export const lumps = (c: Hue, n = 3, w = 3.4, o: { long?: number; tip?: string; hair?: string } = {}): Bit => bit(w * 1.7, (p) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.2 + p.rnd(i) * 0.6, d = n > 1 ? w * 0.56 : 0, y = i > 2 ? w * 0.68 : 0, L = w * (o.long ?? 1.25) * (0.85 + 0.3 * p.rnd(i, 1));
    p.box(Math.cos(a) * d, y, Math.sin(a) * d, L, w * 0.8, w * 0.86, c, [0, a * 57 + 30, 0]), p.box(Math.cos(a) * d, y + w * 0.08, Math.sin(a) * d, L * 0.72, w * 0.9, w * 0.72, c, [0, a * 57 + 30, 0]);
    if (o.tip) p.box(Math.cos(a) * (d + L * 0.4), y + w * 0.5, Math.sin(a) * (d + L * 0.4), w * 0.34, w * 0.44, w * 0.34, o.tip);
    if (o.hair) p.ray(a, d + w * 0.3, y + w * 0.3, d + w * 0.9, y, 0.4, 0.4, o.hair);
  }
});
/** 양파와 마늘. */
export const bulb = (c: Hue, w = 5, o: { neck?: string; cloves?: boolean; roots?: string; tall?: number } = {}): Bit => bit(w * (o.tall ?? 0.9), (p) => {
  const t = w * (o.tall ?? 0.9);
  if (o.cloves) for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; p.box(Math.cos(a) * w * 0.24, 0, Math.sin(a) * w * 0.24, w * 0.46, t * 0.8, w * 0.46, c, [0, -a * 57, 0]); }
  else p.box(0, t * 0.1, 0, w, t * 0.6, w * 0.74, c), p.box(0, t * 0.12, 0, w * 0.74, t * 0.58, w, c);
  p.box(0, 0, 0, w * 0.7, t * 0.86, w * 0.7, c, [0, 45, 0]), p.box(0, t * 0.8, 0, w * 0.36, t * 0.3, w * 0.36, c), p.box(0, t * 1.02, 0, w * 0.16, t * 0.45, w * 0.16, o.neck ?? c);
  if (o.roots) for (let i = 0; i < 4; i++) p.ray(i * 1.6, w * 0.08, 0, w * 0.26, -t * 0.2, 0.4, 0.4, o.roots);
});
/** 줄기 다발. 아래와 위의 색, 끝에 달리는 것. */
export const stalks = (lo: string, hi: string, n = 5, l = 11, w = 1.6, o: { leaf?: string; tie?: string; spread?: number; tip?: Bit; at?: number; lw?: number } = {}): Bit => bit(l, (p) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = i ? w * (n > 3 ? 1 : 0.8) : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, s = o.spread ?? 0.1, y = l * (0.82 + 0.18 * p.rnd(i));
    p.box(x, 0, z, w, y, w, fade(lo, hi, o.at ?? 0.5), [Math.sin(a) * s * 60 * (i ? 1 : 0), 0, 0], [x, 0, z]);
    if (o.leaf) p.ray(a, d + s * y * 0.6, y * 0.92, d + s * y + 2.6, y + 1.8, o.lw ?? 2.2, 0.7, leafP(o.leaf, 0.05));
    if (o.tip) o.tip.draw(p.at(x, y - 0.2, z));
  }
  if (o.tie) p.box(0, l * 0.32, 0, w * 3.1, 1.2, w * 3.1, o.tie, [0, 20, 0]);
});
/** 잎을 묶은 다발: 심은 모습과 같은 잎을 작게 세운다. */
export const bunch = (f: Leafage, k = 0.72, base = ""): Bit => bit(6, (p) => { f(p.at(0, base ? 1 : 0, 0, k), 1); if (base) p.box(0, 0, 0, 2.6, 2.2, 2.6, base); });
/** 결구한 잎채소. */
export const headed = (c: Hue, w = 6.4, t = 6, o: { vein?: string; wrap?: string; point?: boolean; crinkle?: string } = {}): Bit => bit(t, (p) => {
  const c1 = typeof c === "string" ? leafP(c, 0, o.vein) : c, c2 = typeof c === "string" ? leafP(c, 0.15, o.vein) : c;
  p.box(0, 0.2, 0, w, t * 0.8, w * 0.8, c1), p.box(0, 0.3, 0, w * 0.8, t * 0.76, w, c1), p.box(0, t * 0.5, 0, w * 0.72, t * 0.5, w * 0.72, c2, [0, 22, 0]);
  if (o.point) p.box(0, t * 0.9, 0, w * 0.44, t * 0.26, w * 0.44, c2, [0, 45, 0]);
  if (o.wrap) for (let i = 0; i < 4; i++) p.ray((i * TAU) / 4 + 0.4, w * 0.36, 0.2, w * 0.66, t * 0.62, w * 0.62, 0.7, leafP(o.wrap, 0, o.vein));
  if (o.crinkle) for (let i = 0; i < 7; i++) { const a = i * 0.9; p.box(Math.cos(a) * w * 0.42, t * (0.3 + 0.35 * p.rnd(i)), Math.sin(a) * w * 0.42, w * 0.26, w * 0.2, w * 0.26, o.crinkle, [0, i * 33, 0]); }
});
/** 콜리플라워와 브로콜리: 알갱이가 뭉친 머리. cone이면 뾰족하게 쌓인다. */
export const curd = (c: string, st: string, w = 7, o: { cone?: boolean; n?: number; wrap?: string } = {}): Bit => bit(w * 0.9, (p) => {
  const n = o.n ?? 9;
  p.box(0, 0, 0, w * 0.42, w * 0.5, w * 0.42, st);
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = w * 0.36 * Math.sqrt(i / n), s = w * (o.cone ? 0.34 - 0.012 * i : 0.34), y = w * (o.cone ? 0.95 - 0.55 * Math.sqrt(i / n) : 0.5 - 0.18 * (i / n)); p.box(Math.cos(a) * d, y - s * 0.3, Math.sin(a) * d, s, s * (o.cone ? 1.25 : 1), s, flesh(c, i % 3 === 0 ? 0.12 : 0, 0.16), [0, i * 31, 0]); }
  if (o.wrap) for (let i = 0; i < 5; i++) p.ray(i * 1.257, w * 0.24, w * 0.1, w * 0.62, w * 0.62, w * 0.44, 0.7, leafP(o.wrap));
});
/** 꼬투리. n은 불룩한 콩의 수. */
export const pod = (c: Hue, l = 7, w = 1.6, o: { n?: number; bow?: number; wing?: string; peek?: string; cap?: string } = {}): Bit => bit(l, (p) => {
  const n = o.n ?? 4, bow = o.bow ?? 1;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, x = Math.sin(u * Math.PI) * bow, y = l * (1 - u);
    p.box(x, y - l / n / 2 - 0.15, 0, w * (i === n - 1 ? 0.7 : 1), l / n + 0.3, w * 0.8, c);
    if (o.peek) p.box(x + w * 0.2, y - 0.5, w * 0.36, w * 0.6, w * 0.6, w * 0.3, o.peek);
    if (o.wing) for (const s of [-1, 1]) p.box(x + s * w * 0.6, y - l / n / 2, 0, w * 0.5, l / n, 0.5, o.wing);
  }
  if (o.cap) p.box(0, l - 0.1, 0, w * 0.6, 0.9, w * 0.6, o.cap);
});
/** 여러 개를 부채처럼 펼친다 (꼬투리, 고추). */
export const fan = (b: Bit, n = 3, a = 24, gap = 1.6): Bit => bit(b.t, (p) => {
  for (let i = 0; i < n; i++) { const m = i - (n - 1) / 2, q = new Tilt(p.h, p.bone, p.o, p.k, p.seed + i); q.turn = m * -a, q.about = [0, b.t, 0]; b.draw(q.shift(m * gap, 0, (i % 2) * 0.7)); }
});
/** 가운데 축으로 함께 기울이는 붓: 놓는 블록의 가운데를 돌려 옮기고 블록도 그만큼 기울인다. */
class Tilt extends Pen {
  turn = 0; about: V3 = [0, 0, 0];
  shift(x: number, y: number, z: number): Tilt {
    const q = new Tilt(this.h, this.bone, [this.o[0] + x * this.k, this.o[1] + y * this.k, this.o[2] + z * this.k], this.k, this.seed);
    return (q.turn = this.turn), (q.about = this.about), q;
  }
  override box(x: number, y: number, z: number, w: number, t: number, d: number, c: Hue): void {
    const r = (this.turn * Math.PI) / 180, dx = x - this.about[0], dy = y + t / 2 - this.about[1], X = this.about[0] + dx * Math.cos(r) - dy * Math.sin(r), Y = this.about[1] + dx * Math.sin(r) + dy * Math.cos(r);
    super.box(X, Y - t / 2, z, w, t, d, c, [0, 0, this.turn]);
  }
}
/** 낱알 한 줌. */
export const pile = (c: Hue, n = 11, w = 1.9, c2: Hue = c): Bit => bit(w * 2.4, (p) => {
  for (let i = 0; i < n; i++) { const top = i >= n - 1 ? 2 : i >= n - 4 ? 1 : 0, a = i * 2.4, d = top === 2 ? 0 : top ? w * 0.7 : w * 0.62 * Math.sqrt(i + 0.4); p.box(Math.cos(a) * d, top * w * 0.62, Math.sin(a) * d, w, w * 0.78, w * 0.82, i % 3 === 1 ? c2 : c, [0, i * 47, 0]); }
});
/** 송이: 포도처럼 아래로 좁아진다. */
export const drupe = (c: Hue, n = 11, w = 1.9, o: { stem?: string; leaf?: string; c2?: Hue } = {}): Bit => bit(w * 3.6, (p) => {
  const rows = [5, 4, 3, 1];
  let i = 0;
  rows.forEach((m, r) => { for (let j = 0; j < m && i < n; j++, i++) { const a = (j * TAU) / m + r, d = m > 1 ? w * (0.86 - r * 0.16) : 0; p.box(Math.cos(a) * d, w * (3 - r) * 0.86, Math.sin(a) * d, w, w, w, i % 4 === 1 && o.c2 ? o.c2 : c, [0, i * 29, 0]); } });
  if (o.stem) p.box(0, w * 3.3, 0, 0.7, w * 1.1, 0.7, o.stem);
  if (o.leaf) p.ray(0.5, 0, w * 3.7, w * 1.7, w * 4, w * 1.4, 0.6, leafP(o.leaf));
});
/** 열매 몇 알과 잎 (베리, 체리, 견과). */
export const trio = (b: Bit, n = 3, gap = 3, o: { leaf?: string; stem?: string } = {}): Bit => bit(b.t * 1.6, (p) => {
  for (let i = 0; i < n; i++) { const a = i * 2.1 + 0.5, up = i >= 3; b.draw(p.at(up ? 0 : Math.cos(a) * gap * 0.62, up ? b.t * 0.8 : 0, up ? 0 : Math.sin(a) * gap * 0.62)); if (o.stem) p.bar([Math.cos(a) * gap * 0.62, b.t, Math.sin(a) * gap * 0.62], [0, b.t + gap * 1.2, 0], 0.5, 0.5, o.stem); }
  if (o.leaf) for (const a of [0.8, 3.6]) p.ray(a, 0.3, b.t * (o.stem ? 1 : 0.95) + (o.stem ? gap * 1.1 : 0), gap * 0.95, b.t * 1.12 + (o.stem ? gap * 1.2 : 0), gap * 0.6, 0.5, leafP(o.leaf));
});

// ---- 이삭. 바닥이 줄기의 끝이다
export type EarKind = "spike" | "bearded" | "droop" | "panicle" | "oat" | "plume" | "tail" | "cob" | "bead" | "broom" | "tuft";
export const ear = (kind: EarKind, c: string, c2 = c): Bit => bit({ spike: 6, bearded: 6, droop: 5, panicle: 4, oat: 6, plume: 6, tail: 6, cob: 7, bead: 5, broom: 7, tuft: 4 }[kind], (p) => {
  const s = p.rnd(9) > 0.5 ? 1 : -1;
  if (kind === "spike" || kind === "bearded") {
    for (let i = 0; i < 4; i++) p.box(i % 2 ? 0.35 : -0.35, i * 1.3, 0, 1.6, 1.6, 1.5, flesh(i % 2 ? c2 : c)), kind === "bearded" && p.bar([i % 2 ? 0.8 : -0.8, i * 1.3 + 1, 0.3], [i % 2 ? 1.8 : -1.8, i * 1.3 + 4.6, 0.6], 0.35, 0.35, flesh(c2, 0.2));
    if (kind === "spike") p.box(0, 5.2, 0, 1, 1.2, 1, c);
  } else if (kind === "droop") for (let i = 0; i < 5; i++) { const u = i / 4; p.box(s * u * u * 3.4, 1.5 * i * (1 - u * 0.62), 0, 1.7 - u * 0.4, 1.9, 1.7 - u * 0.4, flesh(i % 2 ? c2 : c, 0, 0.2)); }
  else if (kind === "panicle") for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6, u = Math.cos(a), v = Math.sin(a); p.bar([0, 0, 0], [u * 1.8, 2.4, v * 1.8], 0.5, 0.5, c2); for (let j = 0; j < 3; j++) p.box(u * (1.9 + j * 0.8), 2.2 - j * 1.25, v * (1.9 + j * 0.8), 1.1, 1.3, 1.1, c); }
  else if (kind === "oat") for (let i = 0; i < 6; i++) { const a = i * 2.2, y = i * 0.95, r = 2.4 - i * 0.26; p.ray(a, 0, y, r, y + 0.7, 0.4, 0.4, c2), p.box(Math.cos(a) * r, y - 0.9, Math.sin(a) * r, 0.9, 1.7, 0.9, c); }
  else if (kind === "plume") { for (let i = 0; i < 9; i++) { const a = i * 2.4, y = i * 0.62, r = 1.3 * Math.sin(((i + 1.5) / 10) * Math.PI); p.box(Math.cos(a) * r, y, Math.sin(a) * r, 1.7, 1.7, 1.7, flesh(i % 3 ? c : c2), [0, i * 31, 0]); } }
  else if (kind === "tail") for (let i = 0; i < 6; i++) { const u = i / 5; p.box(s * u * 1.6, 1.2 * i, u * 1.2, 1.9 - u * 0.8, 1.5, 1.9 - u * 0.8, flesh(i % 2 ? c2 : c)); if (i % 2) p.bar([s * u * 1.6, 1.2 * i, u], [s * (2.4 + u), -1.8 + i * 0.6, u + 1], 0.9, 0.9, c2); }
  else if (kind === "cob") { p.box(0, 0.8, 0, 2.6, 5.8, 2.6, spot(c, c2, 0.3, 0.8)), p.box(0, 6.2, 0, 1.7, 1.2, 1.7, c); for (const a of [0.4, 2.5, 4.6]) p.ray(a, 0.9, 0, 2.1, 4.4, 2.4, 0.6, leafP(G.lime)); p.box(0, 7.2, 0, 0.8, 1.6, 0.8, "#b5662e"); }
  else if (kind === "bead") for (let i = 0; i < 5; i++) { const a = i * 2.5, y = 0.4 + i * 0.8, r = 1.7 - i * 0.2; p.ray(a, 0, y - 0.4, r, y + 0.4, 0.4, 0.4, G.lime), p.box(Math.cos(a) * r, y, Math.sin(a) * r, 1.4, 1.5, 1.4, i % 2 ? c2 : c, [0, 30, 0]); }
  else if (kind === "broom") for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 1 + p.rnd(i) * 2; p.ray(a, 0.2, 0, r, 6 + p.rnd(i, 1) * 1.4, 0.6, 0.6, c2), p.ray(a, r * 0.8, 5, r * 1.3, 7.4 + p.rnd(i), 1, 0.9, c); }
  else for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.8 + p.rnd(i); p.ray(a, 0, 0, r, 3 + p.rnd(i, 3) * 1.4, 0.5, 0.5, c2), p.box(Math.cos(a) * r, 2.8, Math.sin(a) * r, 0.8, 1, 0.8, c); }
});
/** 묶은 이삭. */
export const sheaf = (e: Bit, straw = "#d9b45c", n = 5, l = 8): Bit => bit(l + e.t, (p) => {
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = i ? 1.3 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d; p.bar([x * 0.9, 0, z * 0.9], [x * 1.5, l, z * 1.5], 0.7, 0.7, straw), e.draw(p.at(x * 1.55, l - 0.3, z * 1.55, 0.82)); }
  p.box(0, l * 0.46, 0, 3.6, 1.2, 3.6, "#c4584f", [0, 24, 0]);
});

// ---- 꽃. 위를 보고 핀다. 바닥이 줄기의 끝이다
export type BloomKind = "daisy" | "cup" | "trumpet" | "pom" | "poppy" | "star" | "globe" | "bell" | "swept" | "umbel" | "rose" | "lily" | "crocus" | "disc";
export const bloom = (kind: BloomKind, c: string, mid = "#f4c24a", w = 5, c2 = c): Bit => bit({ daisy: 1.4, cup: w * 0.9, trumpet: 3, pom: w * 0.6, poppy: 2, star: 1.4, globe: w * 0.6, bell: 3, swept: 3.4, umbel: 3, rose: w * 0.6, lily: 3, crocus: 3.6, disc: 2 }[kind], (p) => {
  const petals = (n: number, r0: number, r1: number, y0: number, y1: number, W: number, col: string, off = 0) => { for (let i = 0; i < n; i++) p.ray((i * TAU) / n + off, r0, y0, r1, y1, W, 0.6, leafP(col, i % 2 ? 0.08 : 0, i % 2 ? "" : c2 !== c ? c2 : "")); };
  if (kind === "daisy") petals(8, w * 0.12, w * 0.5, 0.5, 0.9, w * 0.2, c), p.box(0, 0.5, 0, w * 0.34, 1.1, w * 0.34, mid);
  else if (kind === "disc") petals(10, w * 0.2, w * 0.52, 0.6, 1.2, w * 0.2, c), p.box(0, 0.4, 0, w * 0.52, 1.3, w * 0.52, spot(mid, "#5e3a2e", 0.3, 0.6)), p.box(0, 0.5, 0, w * 0.4, 1.5, w * 0.62, mid);
  else if (kind === "star") petals(5, 0.2, w * 0.5, 0.4, 0.9, w * 0.3, c), p.box(0, 0.5, 0, w * 0.22, 1, w * 0.22, mid);
  else if (kind === "cup") { p.box(0, 0, 0, w * 0.62, w * 0.6, w * 0.62, c); for (let i = 0; i < 4; i++) p.ray((i * TAU) / 4, w * 0.26, w * 0.12, w * 0.36, w * 0.92, w * 0.44, 0.7, flesh(i % 2 ? c2 : c, 0.06)); }
  else if (kind === "trumpet") petals(6, 0.3, w * 0.5, 0.4, 0.7, w * 0.24, c), p.box(0, 0.6, 0, w * 0.34, w * 0.44, w * 0.34, mid), p.box(0, w * 0.44, 0, w * 0.44, 0.9, w * 0.44, flesh(mid, 0.15));
  else if (kind === "pom") for (let i = 0; i < 4; i++) p.box(0, i * w * 0.13, 0, w * (1 - i * 0.2), w * 0.24, w * (1 - i * 0.2), flesh(i % 2 ? c2 : c, i * 0.05, 0.14), [0, i * 27, 0]);
  else if (kind === "rose") { p.box(0, 0, 0, w * 0.66, w * 0.46, w * 0.66, c), p.box(0, w * 0.2, 0, w * 0.4, w * 0.36, w * 0.4, flesh(c, 0.12), [0, 30, 0]); for (let i = 0; i < 4; i++) p.ray(i * 1.57 + 0.5, w * 0.2, w * 0.08, w * 0.48, w * 0.36, w * 0.44, 0.7, flesh(c, -0.06)); }
  else if (kind === "poppy") petals(4, 0.4, w * 0.48, 0.3, w * 0.24, w * 0.48, c), p.box(0, 0.3, 0, w * 0.22, 1.2, w * 0.22, mid);
  else if (kind === "lily") { petals(6, 0.3, w * 0.4, 0.2, w * 0.36, w * 0.24, c), petals(6, w * 0.36, w * 0.6, w * 0.36, w * 0.26, w * 0.18, c); for (const a of [0.3, 2.4, 4.5]) p.ray(a, 0, 0.6, w * 0.16, w * 0.5, 0.5, 0.5, mid); }
  else if (kind === "globe") for (let i = 0; i < 10; i++) { const a = i * 2.4, d = w * 0.4 * Math.sqrt(i / 10); p.box(Math.cos(a) * d, w * (0.34 - 0.3 * (i / 10)), Math.sin(a) * d, w * 0.32, w * 0.3, w * 0.32, flesh(i % 3 ? c : c2, 0, 0.12), [0, i * 33, 0]); }
  else if (kind === "bell") { p.bar([0, 0, 0], [w * 0.4, 1.6, 0], 0.5, 0.5, G.mid), p.box(w * 0.42, -w * 0.36, 0, w * 0.36, w * 0.6, w * 0.36, c); for (const a of [0, 2.1, 4.2]) p.ray(a, 0.1, -w * 0.2, 0.1 + w * 0.2, -w * 0.5, w * 0.22, 0.5, c2); }
  else if (kind === "swept") { p.box(0, 0, 0, w * 0.26, 0.9, w * 0.26, mid); for (let i = 0; i < 5; i++) p.ray(i * 1.257, w * 0.1, 0.4, w * 0.24, w * 0.78, w * 0.26, 0.6, flesh(i % 2 ? c2 : c)); }
  else if (kind === "crocus") { for (let i = 0; i < 5; i++) p.ray(i * 1.257, 0.3, 0, w * 0.3, w * 0.72, w * 0.28, 0.6, flesh(i % 2 ? c2 : c)); for (const a of [0.3, 2.4, 4.5]) p.ray(a, 0, 0.8, w * 0.34, w * 0.66, 0.5, 0.5, mid); }
  else for (let i = 0; i < 7; i++) { const a = i ? (i * TAU) / 6 : 0, r = i ? w * 0.42 : 0, y = i ? 2 : 2.4; p.bar([0, 0, 0], [Math.cos(a) * r, y, Math.sin(a) * r + 0.01], 0.4, 0.4, G.lime), p.box(Math.cos(a) * r, y, Math.sin(a) * r, w * 0.24, 0.8, w * 0.24, flesh(i % 2 ? c2 : c), [0, 30, 0]); }
});
/** 줄기를 따라 핀 꽃 (히아신스, 라벤더). */
export const spire = (c: string, c2 = c, n = 6, w = 2.6): Bit => bit(n * 1.1, (p) => { for (let i = 0; i < n; i++) { const k = w * (1 - (i / n) * 0.45); p.box(0, i * 1.1, 0, k, 1, k, flesh(i % 2 ? c2 : c), [0, i * 29, 0]); if (w > 2) for (const s of [0, 1.57]) p.box(0, i * 1.1 + 0.1, 0, k * 1.35, 0.7, 0.8, flesh(i % 2 ? c : c2), [0, s * 57 + i * 29, 0]); } });
/** 꽃다발. */
export const posy = (b: Bit, n = 3, l = 7, leaf = G.mid, k = 0.8): Bit => bit(l + b.t, (p) => {
  for (let i = 0; i < n; i++) { const a = i * 2.1 + 0.6, d = n > 1 ? 2.3 : 0, y = l * (0.84 + 0.16 * p.rnd(i)); p.bar([Math.cos(a) * d * 0.2, 0, Math.sin(a) * d * 0.2], [Math.cos(a) * d, y, Math.sin(a) * d], 0.8, 0.8, leaf), b.draw(p.at(Math.cos(a) * d, y - 0.2, Math.sin(a) * d, k)); }
  for (const a of [0.2, 3.2]) p.ray(a, 0.3, l * 0.3, 2.6, l * 0.62, 1.8, 0.6, leafP(leaf));
});

// ---- 허브와 버섯
/** 잔가지: 줄기에 작은 잎이 마주 난다. */
export const sprig = (c: string, leaf: "needle" | "round" | "fine" | "oval" | "frill" = "oval", l = 8, st = c): Bit => bit(l, (p) => {
  p.box(0, 0, 0, 0.7, l, 0.7, st);
  const n = { needle: 5, round: 4, fine: 5, oval: 4, frill: 3 }[leaf], w = { needle: 0.5, round: 1.8, fine: 0.8, oval: 1.9, frill: 2.2 }[leaf], r = { needle: 1.9, round: 1.9, fine: 2.4, oval: 2.8, frill: 2.4 }[leaf];
  for (let i = 0; i < n; i++) { const a = i * 1.7, y = l * (0.2 + (0.76 * i) / n), R = r * (1 - 0.35 * (i / n)); for (const s of [0, Math.PI]) { p.ray(a + s, 0.2, y, R, y + (leaf === "needle" ? 1.4 : 0.8), w, 0.5, leafP(c, i % 2 ? 0.08 : 0)); if (leaf === "frill" && s) p.box(Math.cos(a + s) * R, y + 0.3, Math.sin(a + s) * R, 1.3, 0.9, 1.3, flesh(c, 0.14)); } }
  p.box(0, l - 0.3, 0, w * 0.9, 1, w * 0.9, flesh(c, 0.12), [0, 45, 0]);
});
export type CapKind = "dome" | "flat" | "shelf" | "morel" | "cone" | "needle" | "ear" | "funnel" | "truffle";
export const shroom = (kind: CapKind, cap: Hue, st = "#f0e4cf", w = 5): Bit => bit(w * 0.95, (p) => {
  const foot = (a: number, t: number) => (p.box(0, 0, 0, w * a, t, w * a, st), p.box(0, 0, 0, w * a * 1.2, t * 0.3, w * a * 1.2, st, [0, 45, 0]));
  if (kind === "dome") foot(0.34, w * 0.55), p.box(0, w * 0.42, 0, w, w * 0.3, w * 0.76, cap), p.box(0, w * 0.42, 0, w * 0.76, w * 0.3, w, cap), p.box(0, w * 0.6, 0, w * 0.7, w * 0.28, w * 0.7, cap, [0, 20, 0]);
  else if (kind === "flat") foot(0.26, w * 0.62), p.box(0, w * 0.52, 0, w * 1.05, w * 0.18, w * 0.8, cap), p.box(0, w * 0.52, 0, w * 0.8, w * 0.18, w * 1.05, cap), p.box(0, w * 0.64, 0, w * 0.5, w * 0.14, w * 0.5, cap, [0, 30, 0]);
  else if (kind === "morel") { foot(0.34, w * 0.5); for (let i = 0; i < 4; i++) p.box(0, w * (0.42 + i * 0.24), 0, w * (0.74 - i * 0.12), w * 0.28, w * (0.74 - i * 0.12), cap, [0, i * 24, 0]); }
  else if (kind === "cone") foot(0.24, w * 0.8), p.box(0, w * 0.5, 0, w * 0.66, w * 0.5, w * 0.66, cap), p.box(0, w * 0.95, 0, w * 0.46, w * 0.36, w * 0.46, cap, [0, 30, 0]), p.box(0, w * 1.26, 0, w * 0.24, w * 0.2, w * 0.24, cap);
  else if (kind === "needle") for (let i = 0; i < 9; i++) { const a = i * 2.4, d = w * 0.13 * Math.sqrt(i), y = w * (1.1 + 0.4 * p.rnd(i)); p.bar([Math.cos(a) * d * 0.6, 0, Math.sin(a) * d * 0.6], [Math.cos(a) * d * 1.6, y, Math.sin(a) * d * 1.6 + 0.01], 0.6, 0.6, st), p.box(Math.cos(a) * d * 1.6, y - 0.2, Math.sin(a) * d * 1.6, 1.2, 0.9, 1.2, cap, [0, i * 20, 0]); }
  else if (kind === "shelf") for (let i = 0; i < 3; i++) p.box((i - 1) * w * 0.34, w * (0.1 + i * 0.26), i * 0.5, w * (1 - i * 0.14), w * 0.2, w * 0.74, cap, [-12, (i - 1) * 16, 0]);
  else if (kind === "ear") for (let i = 0; i < 4; i++) p.box((i % 2 ? 0.26 : -0.24) * w, w * i * 0.18, (i > 1 ? 0.1 : -0.12) * w, w * 0.72, w * 0.5, w * 0.24, cap, [-22, i * 52 - 40, 0]);
  else if (kind === "funnel") { foot(0.24, w * 0.6); for (let i = 0; i < 6; i++) p.ray(i * 1.047, w * 0.1, w * 0.42, w * 0.52, w * (0.86 + 0.14 * (i % 2)), w * 0.44, 0.8, cap); p.box(0, w * 0.5, 0, w * 0.4, w * 0.14, w * 0.4, flesh("#c98a34")); }
  else p.box(0, 0, 0, w * 0.9, w * 0.7, w * 0.76, cap, [0, 15, 0]), p.box(w * 0.1, w * 0.1, 0, w * 0.7, w * 0.72, w * 0.9, cap, [0, 50, 0]);
});

// ---- 한 포기: 모양마다 부품을 세우는 법. g는 자란 정도 (0.6이면 덜 자란 모습)
export interface CropArt { plant: (p: Pen, g: number) => void; loot: Bit; /** 열매 말고 잎까지 계절을 타는가. */ tint?: string }
const fruitPen = (p: Pen) => p.at(0, 0, 0, 1, "fruit");
export const root = (b: Bit, top: Leafage, o: { show?: number; loot?: Bit; k?: number } = {}): CropArt => ({
  plant: (p, g) => { const show = (o.show ?? 1.6) * g, k = (o.k ?? 1) * (0.5 + 0.5 * g); b.draw(p.at(0, show - b.t * k, 0, k)); top(p.at(0, show - 0.2, 0), g); },
  loot: o.loot ?? bit(b.t + 4, (p) => (b.draw(p), top(p.at(0, b.t, 0, 0.42), 1))),
});
export const tuber = (b: Bit, top: Leafage, o: { bloom?: Bit; n?: number; y?: number } = {}): CropArt => ({
  plant: (p, g) => { top(p, g); if (o.bloom && g > 0.9) for (let i = 0; i < (o.n ?? 3); i++) { const a = i * 2.1 + 1; o.bloom.draw(p.at(Math.cos(a) * 2.4, (o.y ?? 9) + p.rnd(i) * 1.6, Math.sin(a) * 2.4, 0.7)); } },
  loot: b,
});
export const leafy = (f: Leafage, o: { base?: string; k?: number; lootK?: number; loot?: Bit } = {}): CropArt => ({ plant: (p, g) => f(p.at(0, 0, 0, o.k ?? 1), 0.55 + 0.45 * g), loot: o.loot ?? bunch(f, o.lootK ?? 0.74, o.base) });
export const head = (b: Bit, wrap: Leafage, y = 0.6): CropArt => ({ plant: (p, g) => { wrap(p, g); if (g > 0.9) b.draw(p.at(0, y, 0)); else b.draw(p.at(0, y, 0, 0.42)); }, loot: b });
export const grain = (e: Bit, o: { t?: number; n?: number; st?: string; blade?: string; leaves?: number; loot?: Bit; k?: number; w?: number } = {}): CropArt => ({
  plant: (p, g) => {
    const n = o.n ?? 6, tall = o.t ?? 13, st = o.st ?? "#cda64c", green = o.blade ?? G.lime;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + p.rnd(7) * 3, d = n === 1 ? 0 : 4.6 * (0.5 + 0.5 * p.rnd(i)), x = Math.cos(a) * d, z = Math.sin(a) * d, y = tall * (0.86 + 0.2 * p.rnd(i, 1)) * g, col = g > 0.9 ? st : green, w = o.w ?? 0.8;
      p.box(x, 0, z, w, y, w, col);
      for (let j = 0; j < (o.leaves ?? 1); j++) { const b = a + 1.3 + j * 2.3, Y = y * (0.26 + 0.24 * j); p.bar([x, Y, z], [x + Math.cos(b) * 2.4, Y + 2.2, z + Math.sin(b) * 2.4], w * 1.4, 0.5, leafP(g > 0.9 && !o.blade ? st : green)), p.bar([x + Math.cos(b) * 2.3, Y + 2.1, z + Math.sin(b) * 2.3], [x + Math.cos(b) * 4.2, Y + 1.2, z + Math.sin(b) * 4.2], w * 1.1, 0.4, leafP(g > 0.9 && !o.blade ? st : green, 0.08)); }
      if (g > 0.9) e.draw(p.at(x, y - 0.3, z, o.k ?? 1));
    }
  },
  loot: o.loot ?? sheaf(e, o.st),
});
/** 떨기: 잎 뭉치와 열매. */
export const bush = (f: Bit, loot: Bit, o: { leaf?: string; w?: number; t?: number; y?: number; n?: number; k?: number; stake?: boolean; up?: boolean; body?: Leafage; r?: number } = {}): CropArt => ({
  plant: (p, g) => {
    const w = o.w ?? 7, t = o.t ?? 7, y = o.y ?? 4, c = o.leaf ?? G.mid, n = o.n ?? 6;
    if (o.stake && g > 0.9) p.box(0, 0, 0, 1.3, y + t * 1.8, 1.3, wood(tone("#d9ab74")));
    if (o.body) o.body(p, g);
    else { p.box(0, 0, 0, 1.2, (y + 1) * g, 1.2, G.deep), p.box(0, y * g, 0, w * 0.8 * g, t * 1.1 * g, w * 0.8 * g, lush(c), [0, 20, 0]); for (let i = 0; i < 5; i++) { const a = i * 1.257 + p.rnd(8) * 2, d = w * 0.36 * g, k = w * (0.46 + 0.12 * p.rnd(i)) * g; p.box(Math.cos(a) * d, (y + (i % 2 ? 0.55 : 0.05) * t + p.rnd(i, 2)) * g, Math.sin(a) * d, k, k * 0.95, k, lush(c), [0, i * 31 + 10, 0]); } p.box(0.4, (y + t * 1.05) * g, -0.3, w * 0.5 * g, t * 0.4 * g, w * 0.5 * g, lush(c), [0, 52, 0]); for (let i = 0; i < 4; i++) p.ray(i * 1.57 + 0.5, 1, y * g + 1, w * 0.8 * g, y * g + 1.4 + (i % 2) * 2.4, 2 * g, 0.7, leafP(c, 0.06)); }
    if (g > 0.9) for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, u = n > 1 ? i / (n - 1) : 0.5, r = (o.r ?? w * 0.56) * (1.1 - u * 0.22), Y = y + t * (0.1 + 1.25 * u) - (o.up ? 0 : f.t * (o.k ?? 0.5) * 0.5); f.draw(fruitPen(p).at(Math.cos(a) * r, Y, Math.sin(a) * r, o.k ?? 0.5)); }
  },
  loot,
});
/** 받침대를 타는 덩굴. 받침대는 심을 때 함께 선다. */
export const vine = (f: Bit, loot: Bit, o: { leaf?: string; n?: number; k?: number; tall?: number; bloom?: Bit; lw?: number } = {}): CropArt => ({
  plant: (p, g) => {
    const H = o.tall ?? 23, pole = wood(tone("#c08a58")), c = o.leaf ?? G.mid, n = o.n ?? 6;
    for (const s of [-1, 1]) p.box(s * 6, 0, 0, 1.3, H, 1.3, pole);
    for (const y of [H * 0.32, H * 0.62, H * 0.92]) p.box(0, y, 0, 14, 0.9, 0.9, pole);
    const top = H * (g > 0.9 ? 0.98 : 0.55), m = Math.round(g > 0.9 ? 16 : 8);
    p.bar([-2, 0, 0.4], [-3.4, top * 0.7, 0.8], 0.9, 0.9, G.deep), p.bar([2.4, 0, 0.4], [3, top * 0.8, 0.8], 0.9, 0.9, G.deep);
    for (let i = 0; i < m; i++) { const x = (((i * 7) % 11) / 10 - 0.5) * 12, y = 1.5 + (top - 3) * ((i + 0.5) / m), s = i % 2 ? 1 : -1, w = (o.lw ?? 4) * (0.66 + 0.3 * p.rnd(i)); p.box(Math.max(-5.4, Math.min(5.4, x)), y, s * 1.2, w, w * 0.9, 0.8, leafP(c, i % 3 ? 0 : 0.12), [s * -14, 0, i * 37]); }
    if (g > 0.9) for (let i = 0; i < n; i++) { const x = (((i * 0.382 + 0.14) % 1) - 0.5) * 11, y = H * (0.28 + (0.5 * i) / n); f.draw(fruitPen(p).at(x, y, 2.4 + (i % 2) * 0.5, o.k ?? 0.6)); }
    if (o.bloom) for (let i = 0; i < 4; i++) o.bloom.draw((g > 0.9 ? p : p).at(-4.5 + i * 3, top * (0.5 + 0.14 * i), 1.8, 0.5));
  },
  loot,
});
/** 땅을 기는 덩굴과 큰 열매. */
export const creeper = (f: Bit, o: { leaf?: string; k?: number; n?: number; loot?: Bit; bloom?: Bit; lw?: number; mound?: boolean } = {}): CropArt => ({
  plant: (p, g) => {
    const c = o.leaf ?? G.mid, w = o.lw ?? 4.6;
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.5, many = (o.n ?? 1) > 1, r = (many ? 2.6 + p.rnd(i) : 4.8 + p.rnd(i) * 1.8) * g, y = ((many ? 3.4 : 2.4) + p.rnd(i, 1) * 2) * g, u = Math.cos(a), v = Math.sin(a); p.ray(a, 0, 0.5, r, y, 0.8, 0.8, G.deep), p.box(u * r, y, v * r, w * g, 0.9, w * g, leafP(c), [(v > 0 ? 1 : -1) * 14, 0, 0]), p.box(u * r, y + 0.3, v * r, w * 0.62 * g, 0.9, w * 1.24 * g, leafP(c, 0.08), [0, a * 57, 0]); }
    if (g > 0.9) { const n = o.n ?? 1; for (let i = 0; i < n; i++) { const a = i * 2.2 + 0.9, d = n > 1 ? 5.6 : 1.2; f.draw(fruitPen(p).at(Math.cos(a) * d, 0, Math.sin(a) * d + (n > 1 ? 0 : 1.6), o.k ?? 1)); } if (o.bloom) o.bloom.draw(p.at(-4, 4, -2, 0.7)); }
  },
  loot: o.loot ?? f,
});
/** 곧은 줄기 끝의 꽃이나 봉오리. */
export const tall = (b: Bit, o: { n?: number; t?: number; leaf?: Leafage; st?: string; k?: number; r?: number; loot?: Bit; hues?: string[]; make?: (c: string) => Bit } = {}): CropArt => ({
  plant: (p, g) => {
    const n = o.n ?? 4;
    (o.leaf ?? strap(G.mid, 5, 7, 1.6, 0.5))(p, 0.6 + 0.4 * g);
    if (g > 0.9) for (let i = 0; i < n; i++) { const a = i * (TAU / n) + 0.7, d = n > 1 ? (o.r ?? 3.6) : 0, y = (o.t ?? 9) * (0.85 + 0.25 * p.rnd(i)), x = Math.cos(a) * d, z = Math.sin(a) * d; p.box(x, 0, z, 0.9, y, 0.9, o.st ?? G.mid), (o.make && o.hues ? o.make(o.hues[i % o.hues.length]) : b).draw(p.at(x, y - 0.2, z, o.k ?? 0.8)); }
    else p.box(0, 0, 0, 0.9, (o.t ?? 9) * 0.6, 0.9, o.st ?? G.mid), p.box(0, (o.t ?? 9) * 0.55, 0, 1.8, 2, 1.8, G.lime, [0, 30, 0]);
  },
  loot: o.loot ?? posy(b, Math.min(3, o.n ?? 3), 7, o.st),
});
/** 낮게 모여 핀 꽃. */
export const mat = (b: Bit, o: { n?: number; t?: number; leaf?: Leafage; k?: number; hues?: string[]; make?: (c: string) => Bit; loot?: Bit } = {}): CropArt => ({
  plant: (p, g) => {
    (o.leaf ?? rosette(G.mid, G.lime, 7, 5.4, 2, 2.4))(p, 0.6 + 0.4 * g);
    if (g > 0.9) for (let i = 0; i < (o.n ?? 6); i++) { const n = o.n ?? 6, a = i * 2.4 + 0.4, d = 5 * Math.sqrt((i + 0.5) / n), y = (o.t ?? 3.6) * (0.8 + 0.4 * p.rnd(i)); p.box(Math.cos(a) * d, 0.4, Math.sin(a) * d, 0.7, y, 0.7, G.mid), (o.make && o.hues ? o.make(o.hues[i % o.hues.length]) : b).draw(p.at(Math.cos(a) * d, y + 0.2, Math.sin(a) * d, o.k ?? 0.62)); }
  },
  loot: o.loot ?? posy(b, 4, 5, G.mid, 0.74),
});
/** 여러 줄기의 허브. */
export const herb = (b: Bit, o: { n?: number; k?: number; r?: number; loot?: Bit; bloom?: Bit } = {}): CropArt => ({
  plant: (p, g) => { const n = o.n ?? 6; for (let i = 0; i < n; i++) { const a = i * 2.4, d = (o.r ?? 4.4) * Math.sqrt((i + 0.2) / n), k = (o.k ?? 1) * (0.55 + 0.45 * g) * (0.84 + 0.3 * p.rnd(i)); b.draw(p.at(Math.cos(a) * d, 0, Math.sin(a) * d, k)); if (o.bloom && g > 0.9) o.bloom.draw(p.at(Math.cos(a) * d, b.t * k, Math.sin(a) * d, 0.5)); } },
  loot: o.loot ?? bit(b.t, (p) => { for (let i = 0; i < 3; i++) b.draw(p.at((i - 1) * 1.7, 0, i === 1 ? 0.9 : -0.5)); p.box(0, 1, 0, 4.4, 1.1, 2.6, "#c4584f"); }),
});
/** 해마다 남는 낮은 나무. */
export const shrub = (f: Bit, loot: Bit, o: { leaf?: string; w?: number; t?: number; n?: number; k?: number; arch?: boolean; spiky?: string; bare?: boolean } = {}): CropArt => ({
  plant: (p, g) => {
    const w = (o.w ?? 9) * g, t = (o.t ?? 9) * g, c = o.leaf ?? G.mid, bough = p.at(0, 0, 0, 1, "bough"), bark = wood(tone("#8f6248"));
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; bough.ray(a, 0.4, 0, w * 0.3, t * 0.7 + 2, 1.1, 1.1, bark), bough.ray(a, w * 0.28, t * 0.66 + 1.8, w * 0.5, t + 2.4, 0.8, 0.8, bark); }
    if (!o.bare) {
      p.box(0, 2.2, 0, w * 0.8, t * 0.96, w * 0.8, lush(c), [0, 14, 0]), p.box(0, 2.4 + t * 0.78, 0, w * 0.54, t * 0.4, w * 0.54, lush(c), [0, 44, 0]);
      for (let i = 0; i < 7; i++) { const a = i * 0.898 + 0.8, k = w * (0.4 + 0.12 * p.rnd(i, 4)); p.box(Math.cos(a) * w * 0.4, 1.6 + (i % 3) * t * 0.28 + p.rnd(i), Math.sin(a) * w * 0.4, k, Math.min(k, t * 0.5), k, lush(c), [0, i * 37, 0]); }
      if (o.arch) for (let i = 0; i < 5; i++) p.ray(i * 1.257, w * 0.4, t + 1, w * 0.86, t * 0.4, 2, 1, leafP(c));
      if (o.spiky) for (let i = 0; i < 10; i++) { const a = i * 2.4; p.ray(a, w * 0.4, 3 + (i % 5) * t * 0.18, w * 0.7, 4 + (i % 5) * t * 0.2, 1, 0.6, o.spiky); }
    }
    if (g > 0.9) for (let i = 0; i < (o.n ?? 9); i++) { const n = o.n ?? 9, a = i * 2.4 + 0.2, u = i / n, r = w * (0.68 - 0.24 * u); f.draw(fruitPen(p).at(Math.cos(a) * r, 3 + t * (0.1 + 0.92 * u), Math.sin(a) * r, o.k ?? 0.5)); }
  },
  loot,
});
/** 과일나무. shape: 둥근 것, 뾰족한 것, 넓은 것, 늘어진 것. */
export const orchard = (f: Bit, loot: Bit, o: { leaf?: string; shape?: "ball" | "cone" | "wide" | "tall" | "droop"; n?: number; k?: number; bark?: string; s?: number; bloom?: string } = {}): CropArt => ({
  plant: (p, g) => {
    const s = (o.s ?? 1) * (g > 0.9 ? 1 : 0.5), q = p.at(0, 0, 0, s), bough = q.at(0, 0, 0, 1, "bough"), bark = wood(tone(o.bark ?? "#a9744c"), -0.05), c = o.leaf ?? G.mid, shape = o.shape ?? "ball";
    const H = { ball: 19, cone: 13, wide: 19, tall: 16, droop: 21 }[shape];
    bough.box(0, 0, 0, 4, H + 4, 4, bark), bough.box(0, 0, 0, 6.4, 2.4, 3, bark, [0, 28, 0]);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; bough.ray(a, 1, H - 2, 7.5, H + 8 + (i % 2) * 3, 1.7, 1.7, bark), bough.ray(a, 5, H + 4, 5 + 3 * Math.cos(i), H + 13, 1.2, 1.2, bark); }
    const L = (x: number, y: number, z: number, w: number, t: number, a: number) => q.box(x, y, z, w, t, w, lush(o.bloom && a % 3 < 1 ? o.bloom : c), [0, a, 0]);
    const at: [number, number, number][] = [];
    const rim = (n: number, r: number, y: number, w: number, t: number, off = 0) => { for (let i = 0; i < n; i++) { const a = (i * TAU) / n + off + p.rnd(21) * 1.3; L(Math.cos(a) * r * (0.86 + 0.3 * p.rnd(i, 22)), y + p.rnd(i, y) * 3.4, Math.sin(a) * r * (0.86 + 0.3 * p.rnd(i, 22)), w * (0.86 + 0.3 * p.rnd(i, 23)), t, 11 + i * 23), at.push([Math.cos(a + 0.5) * (r + w * 0.46), y + t * 0.3, Math.sin(a + 0.5) * (r + w * 0.46)], [Math.cos(a) * (r + w * 0.3), y + t + 0.6, Math.sin(a) * (r + w * 0.3)]); } };
    if (shape === "ball") L(0, H, 0, 17, 15, 12 + p.rnd(24) * 60), rim(5, 8, H - 1, 9.4, 9), L(0, H + 12, 0, 12, 8, 40), rim(3, 5, H + 9, 7, 7, 0.6);
    else if (shape === "cone") L(0, H - 2, 0, 18, 9, 10), rim(5, 7.4, H - 3, 8, 7), L(0, H + 6, 0, 14, 9, 40), rim(3, 5, H + 6, 6, 6, 0.4), L(0, H + 14, 0, 9, 8, 22), L(0, H + 21, 0, 5, 6, 50);
    else if (shape === "wide") L(0, H + 1, 0, 20, 10, 12), rim(6, 10, H, 8.6, 7.6), L(1, H + 9, 0, 13, 6, 41);
    else if (shape === "tall") L(0, H, 0, 13, 14, 12), rim(4, 5.6, H - 1, 7.6, 9), L(0, H + 12, 0, 11, 12, 40), rim(3, 4.4, H + 12, 6, 7, 0.7), L(0, H + 23, 0, 7, 6, 14);
    else { L(0, H, 0, 17, 9, 12), L(0, H + 7, 0, 11, 6, 40), rim(7, 8.6, H - 9, 4.6, 14, 0.2); }
    if (g > 0.9) for (let i = 0; i < Math.min(at.length, (o.n ?? 7) + 3); i++) { const [x, y, z] = at[i % at.length], k = (o.k ?? 0.62) * 1.45; f.draw(q.at(0, 0, 0, 1, "fruit").at(x, y - f.t * k * (i % 2 ? 0.2 : 0.5), z, k)); }
  },
  loot,
});
/** 통나무 위의 버섯. 통나무는 자리가 그린다. */
export const fungi = (b: Bit, o: { n?: number; k?: number; loot?: Bit } = {}): CropArt => ({
  plant: (p, g) => { const n = o.n ?? 5; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 11, z = (i % 2 ? 1 : -1) * 1.1; b.draw(p.at(x, 0, z, (o.k ?? 0.8) * 0.86 * (0.4 + 0.6 * g) * (0.78 + 0.4 * p.rnd(i)))); } },
  loot: o.loot ?? bit(b.t, (p) => { for (let i = 0; i < 3; i++) b.draw(p.at([-2.4, 2.2, 0][i], 0, [0, -0.6, 2][i], [0.86, 0.74, 0.62][i])); }),
});
export const custom = (plant: (p: Pen, g: number) => void, loot: Bit): CropArt => ({ plant, loot });
export { bit };
