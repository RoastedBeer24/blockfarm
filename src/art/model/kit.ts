// 블록 모델을 적는 도구: 색띠, 명암, 재질의 색칠, 블록 놓기.
// 텍스처는 1단위에 2픽셀(ModelDef.density 2)을 전제로 한다.

import { band, type Channel, DEFAULT } from "../dye";
import type { BoxDef, RGBA, Texel, V3 } from "./types";

export type Ramp = RGBA[];
export type Paint = BoxDef["paint"];
export const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const solid = (r: number[][]): Ramp => r.map((c) => [c[0], c[1], c[2], 255]);
export const from = (base: string): Ramp => solid(band(base));
/** 염색되는 색띠. */
export const D = Object.fromEntries(Object.entries(DEFAULT).map(([k, r]) => [k, solid(r)])) as Record<Channel, Ramp>;
export const INK = hex("#3a2338"), WHITE = hex("#ffffff");

export const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 색띠에서 v(0..1)의 자리를 고른다. */
export const pick = (r: Ramp, v: number): RGBA => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + 0.5)))];

/** 면 위에서의 자리: 가로 u와 세로 v(단위), 가장자리까지의 거리. n은 면이 보는 축. */
export function on(t: Texel) {
  const f = [t.fx, t.fy, t.fz], size = [0, 1, 2].map((k) => t.box.to[k] - t.box.from[k]);
  const n = f.reduce((b, q, k) => (Math.abs(q - 0.5) > Math.abs(f[b] - 0.5) ? k : b), 0), a = n === 0 ? 2 : 0, b = n === 1 ? 2 : 1;
  const u = f[a] * size[a], v = f[b] * size[b];
  return { n, u, v, w: size[a], h: size[b], side: Math.min(u, size[a] - u), top: size[b] - v, low: v };
}
/** 만화처럼 끊어지는 명암. 윗면과 윗모서리는 밝고, 아래쪽은 한 단계 어둡다. 넓은 가운데는 고른 색 그대로 남긴다. */
export function cel(t: Texel, o: { edge?: boolean; low?: number; lift?: number } = {}): number {
  const p = on(t);
  let v = 0.5 + (o.lift ?? 0);
  if (p.n === 1) return v + (t.ny > 0 ? 0.25 : -0.25);
  if (o.edge !== false && p.h > 1.4 && p.top < 0.5) v += 0.25;
  if (p.low < (o.low ?? Math.min(1, p.h * 0.25))) v -= 0.25;
  return v;
}
export const mat = (r: Ramp, o: { edge?: boolean; low?: number; lift?: number; grain?: number } = {}): Paint => (t) =>
  pick(r, cel(t, o) + (o.grain && hash(Math.floor(t.x * 2) + t.nx * 9, Math.floor(t.y * 2), Math.floor(t.z * 2) + t.nz * 9) < o.grain ? -0.25 : 0));
/** 천: 세로 주름 몇 줄. */
export const cloth = (r: Ramp, o: { fold?: number; low?: number; lift?: number } = {}): Paint => (t) => {
  const p = on(t), k = Math.floor(p.u * 2) + Math.floor(t.box.from[0] * 3);
  return pick(r, cel(t, o) - (p.n !== 1 && p.v < p.h * 0.62 && hash(k, t.nx * 3 + t.nz) < (o.fold ?? 0.16) ? 0.25 : 0));
};
/** 나뭇결: 결은 긴 쪽으로 흐른다. */
export const wood = (r: Ramp, lift = 0): Paint => (t) => {
  const p = on(t), long = p.h >= p.w, a = Math.floor((long ? p.u : p.v) * 2), b = Math.floor((long ? p.v : p.u) / 2.5);
  return pick(r, cel(t, { lift }) - (hash(a, b, t.box.from[1] + t.box.from[0]) < 0.2 ? 0.25 : 0));
};
export const flat = (c: RGBA): Paint => () => c;

/** 블록을 놓는 손. add는 하나, pair는 좌우로, bar는 두 점을 잇는 막대. */
export function sculpt() {
  const boxes: BoxDef[] = [];
  let count = 0;
  const add = (bone: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) =>
    void boxes.push({ name: `${bone}_b${count++}`, bone, from, to, paint, ...(rot ? { rot, pivot: pivot ?? ([0, 1, 2].map((k) => (from[k] + to[k]) / 2) as V3) } : {}) });
  const flip = (b: string) => b.replace(/R$/, "L");
  /** 오른쪽(+X)에 적으면 왼쪽에도 놓는다. */
  const pair = (bone: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) => {
    add(bone, from, to, paint, rot, pivot);
    add(flip(bone), [-to[0], from[1], from[2]], [-from[0], to[1], to[2]], paint, rot && [rot[0], -rot[1], -rot[2]], pivot && [-pivot[0], pivot[1], pivot[2]]);
  };
  const bar = (bone: string, p: V3, q: V3, w: number, h: number, paint: Paint) => {
    const d = [0, 1, 2].map((k) => q[k] - p[k]), l = Math.hypot(...d), m = [0, 1, 2].map((k) => (p[k] + q[k]) / 2), deg = 180 / Math.PI;
    add(bone, [m[0] - w / 2, m[1] - h / 2, m[2] - l / 2], [m[0] + w / 2, m[1] + h / 2, m[2] + l / 2], paint, [-Math.asin(d[1] / l) * deg, Math.atan2(d[0], d[2]) * deg, 0], m as V3);
  };
  return { boxes, add, pair, bar };
}
