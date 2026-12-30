// 머리 모양. 머리통을 빈틈없이 덮는 바탕 위에, 끝이 가늘어지는 가닥(clump)을 겹쳐 만든다.
// 규칙: 관자놀이와 뒤통수에 맨살이 보이지 않는다. 가닥은 정수리에서 흘러내린다. 끝은 뭉툭하게 자르지 않고 좁힌다.
// 정수리에서 튀어나온 것은 hairTop에 달아 모자를 쓰면 숨긴다.

import { cel, D, hash, on, type Paint, pick, sculpt } from "../kit";
import type { ModelDef, Texel, V3 } from "../types";
import { bones, N } from "./rig";

/** front에는 앞머리가 모인다. 앞머리와 뒷머리는 따로 고른다. */
type Hand = ReturnType<typeof sculpt> & { front: ReturnType<typeof sculpt>; /** 바탕이 옆에서 내려온 높이와, 귀 앞 가닥의 끝 (오른쪽, 왼쪽). */ side?: number; ear?: Partial<Record<Side, [at: number, tip: number]>>; /** 면마다의 가닥 [자리, 너비, 끝]. */ rows?: Partial<Record<Side, [number, number, number][]>> };
/** 가마(머리카락이 도는 중심)의 자리. */
const WHORL = [0.6, 1.4];
/** 가닥의 색: 한쪽 모서리는 빛, 반대쪽은 그늘이라 가닥마다 부피가 생긴다. 끝으로 갈수록 어둡다. */
const strand = (o: { lift?: number; ring?: boolean; tip?: boolean } = {}): Paint => (t: Texel) => {
  const p = on(t);
  let v = 0.5 + (o.lift ?? 0);
  if (p.n === 1) {
    if (t.ny < 0) return D.hair[1];
    // 윗면: 가마에서 퍼져 나가는 결과 둥근 윤기
    const x = t.x - WHORL[0], z = t.z - WHORL[1], r = Math.hypot(x, z), a = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 22);
    v = 0.62 + (r < 0.8 ? -0.3 : 0);
    if (hash(a, 3) < 0.26 && r > 1) v = 0.5 - (r > 3.6 ? 0 : 0.2);
    else if (r > 3.1 + hash(a, 5) * 0.6 && r < 4 + hash(a, 7) * 0.6) v = 0.8;
    return pick(D.hair, v);
  }
  if (p.w > 1.4) v += p.u < 0.5 ? 0.25 : p.w - p.u < 0.5 ? -0.25 : 0;
  if (p.w > 3.4 && hash(Math.floor(p.u * 2), t.box.from[0] * 3 + t.nx) < 0.14 && p.top > 1) v -= 0.25;
  if (p.low < (o.tip ? 1 : 0.5)) v -= 0.25;
  // 엔젤링: 가닥을 따라 가운데가 처지는 밝은 띠
  const at = N + 8.4 + (hash(t.box.from[0], t.box.from[2]) > 0.5 ? 0.5 : 0);
  if (o.ring && t.y > at && t.y < at + 0.9 && p.side > 0.4) v = 1;
  return pick(D.hair, v);
};

const mat3 = (r: typeof D.accent): Paint => (t) => pick(r, on(t).n === 1 ? 0.75 : on(t).low < 0.5 ? 0.25 : 0.5);
type Side = "F" | "B" | "R" | "L";
interface Clump { at: number; w: number; top: number; tip: number; tilt?: number; out?: number; thick?: number; lift?: number; ring?: boolean; bone?: string; taper?: number }
/** 가닥 하나: 넓은 몸통에 좁은 끝을 잇는다. at은 면을 따라간 자리(앞뒤는 x, 옆은 z), tilt는 끝이 쏠리는 각도, out은 머리에서 뜬 정도. */
function clump(hand: Hand, side: Side, c: Clump): void {
  const h = side === "F" ? hand.front : hand;
  if (c.top > 8 && Math.abs(c.tilt ?? 0) < 24) ((hand.rows ??= {})[side] ??= []).push([c.at, c.w, c.tip]);
  if ((side === "R" || side === "L") && c.at < -1.5 && c.top > 8 && c.at < (hand.ear?.[side]?.[0] ?? 0)) (hand.ear ??= {})[side] = [c.at, c.tip];
  const thick = c.thick ?? 1.3, out = c.out ?? 0, tilt = c.tilt ?? 0, len = c.top - c.tip, cut = c.tip + Math.min(2.6, len * 0.3), k = c.taper ?? 0.68, w = c.w / 2, s = Math.sign(tilt);
  const face = { F: -4.9, B: 4.5, R: 5.4, L: -5.4 }[side], dir = side === "F" || side === "L" ? -1 : 1;
  const box = (a: number, b: number, lo: number, hi: number, d0: number, d1: number): [V3, V3] => {
    const p = [face + dir * (out + d0), face + dir * (out + d1)].sort((q, r) => q - r);
    return side === "F" || side === "B" ? [[a, N + lo, p[0]], [b, N + hi, p[1]]] : [[p[0], N + lo, a], [p[1], N + hi, b]];
  };
  const mid = face + dir * (out + thick / 2);
  const rot: V3 = side === "F" || side === "B" ? [0, 0, tilt] : [-tilt, 0, 0], pivot: V3 = side === "F" || side === "B" ? [c.at, N + c.top, mid] : [mid, N + c.top, c.at];
  const bone = c.bone ?? "head", [a0, a1] = box(c.at - w, c.at + w, cut, c.top, 0, thick);
  h.add(bone, a0, a1, strand({ lift: c.lift, ring: c.ring !== false }), rot, pivot);
  const shift = s * w * (1 - k) * 0.8, [b0, b1] = box(c.at - w * k + shift, c.at + w * k + shift, c.tip, cut + 0.3, 0.15, thick - 0.15);
  h.add(bone, b0, b1, strand({ lift: c.lift, tip: true }), rot, pivot);
}
const both = (h: Hand, c: Clump): void => {
  clump(h, "R", c);
  clump(h, "L", { ...c, bone: c.bone?.replace(/R$/, "L") });
};
/** 머리통을 덮는 바탕. side와 back은 옆과 뒤에서 내려오는 높이 (N에서 잰다). */
function base(h: Hand, side: number, back: number): void {
  h.side = side;
  h.add("head", [-5.8, N + side, -4.3], [5.8, N + 10.6, 5], strand({ ring: true }));
  h.add("head", [-5.6, N + back, 2.2], [5.6, N + side + 0.5, 5.1], strand({ lift: -0.2 }));
  h.add("head", [-5.4, N + 9.4, -4.9], [5.4, N + 11, 5.1], strand());
  // 정수리: 가마에서 사방으로 흘러내리는 가닥이 둥근 지붕을 이룬다. 폭과 끝의 높이를 달리해 계단처럼 보이지 않게 한다
  const top: V3 = [WHORL[0], N + 11.6, WHORL[1]];
  for (const [x, z, w, y] of [[-3.7, -5.4, 4, 10.7], [0.2, -5.9, 4.2, 10.9], [3.9, -5.4, 4, 10.6], [6, -2.4, 4, 10.5], [6.1, 1.4, 4, 10.6], [5.6, 4.6, 4, 10.4], [2.4, 5.8, 4.2, 10.6], [-1.6, 5.9, 4.2, 10.5], [-5.2, 5, 4, 10.4], [-6.1, 1.6, 4.2, 10.6], [-6, -2.4, 4, 10.5]] as const)
    h.bar("hairCrown", [top[0] + x * 0.1, top[1], top[2] + (z - 1.4) * 0.1], [x, N + y, z], w, 1.1, strand());
}
const spike = (h: Hand, bone: string, pts: V3[], w: number) =>
  pts.slice(1).forEach((q, i) => h.bar(bone, pts[i], q, w * (1 - i * 0.28), w * (1 - i * 0.28), strand({ lift: 0.1 })));

/** 머리색으로 칠한 자리만 다른 채널로 옮긴다. */
const recolor = (paint: Paint, to: typeof D.hair, where: (t: Texel) => boolean): Paint => (t) => {
  const c = paint(t), i = D.hair.indexOf(c);
  return i >= 0 && where(t) ? to[i] : c;
};
/**
 * 머리 끝과 앞머리 한 가닥은 따로 물들일 수 있게 다른 채널로 칠한다. 고르지 않으면 머리색과 같아 보이지 않는다.
 * 끝은 그 머리의 가장 아래에서 셋에 하나까지, 가닥마다 들쭉날쭉하게. 위로 선 머리는 위쪽이 끝이다.
 */
function tint(name: string, h: Hand): void {
  const up = name === "mohawk" || name === "spiky", loose = h.boxes.filter((b) => (up ? b.bone === "hairTop" : b.bone !== "hairCrown" && b.bone !== "hairTop"));
  if (loose.length && !BALD.includes(name)) {
    const lo = Math.min(...loose.map((b) => b.from[1])), hi = up ? Math.max(...loose.map((b) => b.to[1])) : N + 9, span = up ? 2.6 : Math.max(2, (hi - lo) * 0.36);
    for (const b of loose) b.paint = recolor(b.paint, D.tip, (t) => {
      const jag = hash(Math.floor(t.x * 1.3), Math.floor(t.z * 1.3), 4) * 1.6 - 0.8;
      return up ? t.y > hi - span + jag : t.y < lo + span + jag;
    });
  }
  // 앞머리의 한 가닥: 가르마 옆(x가 2.6쯤)에 있는 덩이 하나
  const mid = (b: { from: V3; to: V3 }) => (b.from[0] + b.to[0]) / 2, front = h.front.boxes.filter((b) => b.bone === "head" && b.to[0] - b.from[0] < 5);
  if (!front.length) return;
  // 비슷한 자리면 가장 앞에 나온 것을 고른다. 뒤에 묻힌 가닥은 물들여도 보이지 않는다
  const far = (b: { from: V3; to: V3 }) => Math.abs(mid(b) - 2.6) + b.from[2] * 1.2;
  const at = mid(front.reduce((a, b) => (far(b) < far(a) ? b : a)));
  for (const b of front) if (Math.abs(mid(b) - at) < 0.7) b.paint = recolor(b.paint, D.streak, () => true);
}
/** 가닥을 성기게 드리운 앞머리. */
const LOOSE = new Set(["thin", "strands", "lock", "back", "split", "rise", "curly"]);
const BALD = ["bald", "shaved", "crop"];
/** 이름 하나로 뒷머리(hair-)와 앞머리(bang-)를 만든다. 비어 있는 쪽은 만들지 않는다. */
const make = (name: string, fn: (h: Hand) => void): ModelDef[] => {
  const h: Hand = { ...sculpt(), front: sculpt() };
  fn(h);
  // 앞머리가 드리운 그늘. 이마를 드러낸 머리에는 없다
  if (h.front.boxes.length > 4 && !["back", "lock"].includes(name)) h.front.add("head", [-5.45, N + 7.6, -5.2], [5.45, N + 9.8, -5.05], () => D.skin[1]);
  // 관자놀이: 앞머리와 옆의 가닥이 만나는 모서리를 메운다. 어떤 앞머리와 짝지어도 그 사이로 살이 비치지 않는다
  if (h.side !== undefined) for (const [s, k] of [["R", 1], ["L", -1]] as const) {
    const lo = Math.min(7.6, (h.ear?.[s]?.[1] ?? h.side) + 0.7), dark = strand({ lift: -0.2, tip: true });
    h.add("head", [k > 0 ? 4.95 : -6.05, N + lo, -5.35], [k > 0 ? 6.05 : -4.95, N + 10.5, -2.9], dark);
  }
  // 이웃한 가닥 사이로 살이 실처럼 비치지 않게 어두운 머리칼을 받친다. 일부러 성기게 드리운 앞머리는 그대로 둔다
  for (const s of ["F", "R", "L"] as const) {
    const row = [...(h.rows?.[s] ?? [])].sort((a, b) => a[0] - b[0]);
    if (s === "F" && LOOSE.has(name)) continue;
    row.slice(1).forEach(([at, w, tip], i) => {
      const [a0, , t0] = row[i], lo = Math.max(tip, t0) + 0.5, hi = s === "F" ? 10.4 : Math.max(lo + 1, (h.side ?? 5) + 1);
      if (lo > hi - 0.6 || at - a0 > w + 1.6) return;
      const deep = 0.02 * (i % 4), dark = strand({ lift: -0.22, tip: true });
      if (s === "F") h.front.add("head", [a0, N + lo, -5.34 - deep], [at, N + hi, -5.12 - deep], dark);
      else { const k = s === "R" ? 1 : -1, x = [k * 5.42, k * (5.66 + deep)].sort((p, q) => p - q); h.add("head", [x[0], N + lo, a0], [x[1], N + hi, at], dark); }
    });
  }
  tint(name, h);
  return ([["hair", h.boxes], ["bang", h.front.boxes]] as const).filter(([, b]) => b.length).map(([k, boxes]) => ({ name: `${k}-${name}`, bones, boxes, anims: [], density: 2 }));
};
/** 바짝 깎은 머리: 살갗에 붙은 얇은 한 겹. 이마와 귀 둘레의 선이 또렷하고, 정수리는 둥글다. side는 귀 위의 높이. */
function buzz(h: { add: Hand["add"] }, side: number): void {
  const fuzz: Paint = (t) => pick(D.hair, on(t).n === 1 && t.ny > 0 ? 0.5 : on(t).low < 0.5 ? 0.25 : hash(Math.floor(t.x) + Math.floor(t.z) * 7, Math.floor(t.y)) < 0.12 ? 0.25 : 0.4);
  h.add("head", [-5.78, N + side, -2.6], [5.78, N + 9.4, 4.85], fuzz);
  h.add("head", [-5.72, N + side + 2, -4.2], [5.72, N + 9.5, -2.2], fuzz);
  h.add("head", [-5.4, N + side - 2, 3.4], [5.4, N + side + 0.4, 4.9], fuzz);
  h.add("head", [-5.5, N + 9, -5.25], [5.5, N + 10.5, 4.7], fuzz);
}
/** 둥근 정수리. 머리 상자의 윗면이 그대로 보이면 네모나 보인다. */
const dome = (h: { add: Hand["add"] }, paint: Paint, up = 0) => {
  h.add("hairCrown", [-4.9, N + 9.9 + up, -4.5], [4.9, N + 11 + up, 4.1], paint);
  h.add("hairCrown", [-5.3, N + 9.8 + up, -3.4], [5.3, N + 10.7 + up, 3.2], paint);
  h.add("hairCrown", [-3.7, N + 10.8 + up, -3.3], [3.7, N + 11.7 + up, 3], paint);
};
/** 머리에 박힌 둥근 덩이 하나. */
const curl = (h: { add: Hand["add"] }, bone: string, x: number, y: number, z: number, r: number, i: number) => h.add(bone, [x - r, N + y - r, z - r], [x + r, N + y + r, z + r], (t) => pick(D.hair, cel(t, { low: r * 0.5, lift: (i % 3) * 0.12 - 0.1 })), [0, i * 37, (i % 4) * 9 - 14]);
/** 앞머리 한 줄: [자리, 끝, 기울기, 뜬 정도]. */
const fringe = (h: Hand, w: number, taper: number, list: [number, number, number, number][]) => {
  for (const [at, tip, tilt, out] of list) clump(h, "F", { at, w, top: 10.7, tip, tilt, out, taper });
};
/** 땋은 줄: 좌우로 번갈아 기운 덩이가 갈수록 작아진다. */
const plait = (h: Hand, bones: [string, string], x: number, y0: number, z: number, n: number, w0: number) => {
  for (let i = 0; i < n; i++) {
    const y = y0 - i * 1.9, w = w0 - i * 0.12, s = i % 2 ? 1 : -1;
    h.add(bones[i < n / 2 ? 0 : 1], [x - w + s * 0.25, y - 1.4, z - w + (i % 2) * 0.14], [x + w + s * 0.25, y + 1, z + w + (i % 2) * 0.14], strand({ lift: i % 2 ? 0.08 : -0.06, ring: false }), [0, 0, s * 15]);
  }
};

const made: ModelDef[] = [
  // 덥수룩한 짧은 머리: 옆으로 넘긴 앞머리와 삐친 뒷머리
  ...make("short", (h) => {
    base(h, 5.2, 2);
    clump(h, "F", { at: 4.7, w: 2.6, top: 10.6, tip: 3.8, tilt: 5 });
    clump(h, "F", { at: 2.7, w: 2.8, top: 10.7, tip: 5.4, tilt: 13, out: 0.35 });
    clump(h, "F", { at: 0.3, w: 3, top: 10.8, tip: 5.6, tilt: 16, out: 0.6 });
    clump(h, "F", { at: -2.2, w: 3, top: 10.7, tip: 5.8, tilt: -12, out: 0.35 });
    clump(h, "F", { at: -4.5, w: 2.6, top: 10.6, tip: 4, tilt: -7 });
    both(h, { at: -3.4, w: 2.4, top: 10.2, tip: 2.6, tilt: 4 });
    both(h, { at: -1, w: 2.8, top: 10.2, tip: 5, tilt: -8, out: 0.3 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 3.4, tilt: -12, out: 0.4 });
    both(h, { at: 4, w: 2.6, top: 9.8, tip: 1.2, tilt: -9 });
    for (const [at, tip, tilt, out] of [[-4.4, 0.8, -9, 0], [-2.2, 1.8, -5, 0.4], [0.1, 0.2, 3, 0.1], [2.4, 1.6, 7, 0.4], [4.5, 0.6, 9, 0]]) clump(h, "B", { at, w: 2.8, top: 10, tip, tilt, out });
    spike(h, "hairTop", [[0.6, N + 12, 1.2], [1.4, N + 13.8, 0.2], [0.2, N + 14.8, -1.6], [-1.6, N + 14.4, -2.8]], 1.1);
    spike(h, "hairTop", [[-3.4, N + 11.2, 2], [-5.2, N + 12.4, 3.2]], 1.7);
    spike(h, "hairTop", [[2.6, N + 11.4, 3], [3.6, N + 12.6, 4.8]], 1.6);
  }),
  // 단발: 턱선에서 안으로 말린다
  ...make("bob", (h) => {
    base(h, 3.6, 0.6);
    for (const [at, tilt] of [[4.2, 2], [2, 1], [-0.2, -1], [-2.4, -1], [-4.4, -2]]) clump(h, "F", { taper: 0.88, at, w: 2.5, top: 10.7, tip: 5.9, tilt, out: at === -0.2 ? 0.45 : Math.abs(at) < 3 ? 0.25 : 0 });
    both(h, { taper: 0.88, at: -4, w: 2.6, top: 10.2, tip: -0.6, tilt: 1, out: 0.25 });
    both(h, { taper: 0.88, at: -1.5, w: 3, top: 10.2, tip: -0.2, out: 0.5 });
    both(h, { taper: 0.88, at: 1.4, w: 3.2, top: 10.2, tip: -0.8, out: 0.35 });
    both(h, { taper: 0.88, at: 4.1, w: 2.8, top: 10, tip: -0.4, tilt: -2, out: 0.1 });
    for (const [at, tip, out] of [[-4.6, -0.6, 0], [-2.4, -1, 0.35], [0, -0.7, 0.55], [2.4, -1, 0.35], [4.6, -0.6, 0]]) clump(h, "B", { taper: 0.88, at, w: 2.8, top: 10, tip, out });
    // 안으로 말린 끝단
    h.add("head", [-5.7, N - 0.4, 1.2], [5.7, N + 1.4, 5], strand({ lift: -0.22 }));
  }),
  // 양갈래: 귀 뒤 높은 곳에서 묶어 부풀었다가 가늘게 떨어진다
  ...make("twin", (h) => {
    base(h, 4.4, 1.6);
    clump(h, "F", { at: 4.6, w: 2.4, top: 10.6, tip: 4.4, tilt: 3 });
    clump(h, "F", { at: 2.5, w: 2.6, top: 10.7, tip: 5.6, tilt: 7, out: 0.3 });
    clump(h, "F", { at: 0, w: 2.6, top: 10.8, tip: 5, out: 0.55 });
    clump(h, "F", { at: -2.5, w: 2.6, top: 10.7, tip: 5.6, tilt: -7, out: 0.3 });
    clump(h, "F", { at: -4.6, w: 2.4, top: 10.6, tip: 4.4, tilt: -3 });
    // 얼굴 옆으로 내려온 긴 옆머리, 묶은 쪽으로 빗어 넘긴 결
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: -1.4, tilt: 2, out: 0.15 });
    both(h, { at: -1.6, w: 2.8, top: 10.2, tip: 3.6, tilt: -16, out: 0.25 });
    both(h, { at: 0.8, w: 2.6, top: 10.2, tip: 4, tilt: -8, out: 0.1 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 1.6, tilt: 6, out: 0 });
    for (const [at, tip, tilt] of [[-4.2, 2.2, 8], [-1.6, 1, 4], [1.6, 1, -4], [4.2, 2.2, -8]]) clump(h, "B", { at, w: 3, top: 10, tip, tilt, out: Math.abs(at) < 3 ? 0.25 : 0 });
    // 갈래: 매듭 → 부푼 윗단 → 가운데 → 끝. 단마다 안팎으로 조금씩 꺾는다
    const tail = (from: V3, to: V3, rot: V3, o = {}) => h.pair("hairR", from, to, strand(o), rot, [7.2, N + 8.4, 2.4]);
    h.pair("hairR", [5.8, N + 7.4, 1.2], [8, N + 9.6, 3.6], (t) => D.accent[on(t).side < 0.5 ? 1 : on(t).top < 0.5 ? 3 : 2], [0, 0, 20]);
    tail([6.2, N + 5.4, 0.6], [9.4, N + 8.8, 4.2], [0, 0, 24], { ring: true });
    tail([5.7, N + 0.6, 0], [9.9, N + 6.4, 4.8], [0, 0, 15]);
    tail([6.2, N - 4, 0.5], [9.6, N + 1.4, 4.3], [0, 0, 9]);
    tail([6.7, N - 7.4, 1.1], [9.1, N - 3.2, 3.7], [0, 0, 6]);
    tail([7.1, N - 9.4, 1.7], [8.5, N - 7, 3.1], [0, 0, 4], { tip: true });
    // 갈래에서 삐져나온 가닥
    tail([9, N - 1.6, 1.4], [10.4, N + 4.6, 3.2], [0, 0, 17], { lift: 0.1, tip: true });
    tail([6.8, N - 3.6, 3.9], [8.6, N + 3.6, 5.3], [0, 0, 12], { lift: -0.1, tip: true });
    tail([6.9, N - 2.4, -0.7], [8.5, N + 4, 0.6], [0, 0, 13], { tip: true });
  }),
  // 긴 생머리: 등 뒤로 여러 가닥이 길이를 달리해 떨어진다
  ...make("long", (h) => {
    base(h, 3, -0.5);
    clump(h, "F", { at: 4.5, w: 2.6, top: 10.6, tip: 3.6, tilt: 4 });
    clump(h, "F", { at: 2.6, w: 3, top: 10.7, tip: 5, tilt: 12, out: 0.35 });
    clump(h, "F", { at: -0.4, w: 3, top: 10.8, tip: 5.8, tilt: -10, out: 0.6 });
    clump(h, "F", { at: -2.8, w: 2.8, top: 10.7, tip: 5, tilt: -11, out: 0.35 });
    clump(h, "F", { at: -4.6, w: 2.4, top: 10.6, tip: 3.6, tilt: -4 });
    both(h, { at: -3.8, w: 2.4, top: 10.2, tip: -4.4, tilt: 2, out: 0.2 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 0.8, out: 0.4 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: -1.2, out: 0.3 });
    both(h, { at: 4.1, w: 2.8, top: 10, tip: -2.4, tilt: 2, out: 0.1 });
    for (const [at, out] of [[-4.2, 0], [0, 0.4], [4.2, 0]]) clump(h, "B", { at, w: 4.2, top: 10, tip: 0, out });
    h.add("hairBack", [-5.7, N - 4.5, 3.6], [5.7, N + 4.5, 5.4], strand({ lift: -0.1 }));
    h.add("hairEnd", [-5.2, N - 8.4, 3.7], [5.2, N - 3.6, 5.2], strand({ lift: -0.15 }));
    for (const [at, w, tip, tilt, out] of [[-4.5, 2.8, -10.2, -3, 0.2], [-2.2, 2.8, -11.6, -1, 0.55], [0.1, 2.6, -10.6, 0, 0.75], [2.4, 2.8, -11.8, 1, 0.55], [4.6, 2.8, -9.8, 3, 0.2]]) {
      clump(h, "B", { bone: "hairBack", at, w, top: 6, tip: -5, tilt, out: out + 0.2, ring: false });
      clump(h, "B", { bone: "hairEnd", at: at - tilt * 0.16, w: w * 0.92, top: -3, tip, tilt, out, ring: false });
    }
    spike(h, "hairTop", [[0.4, N + 12, 0.4], [0.6, N + 13.4, -0.8], [-0.6, N + 13.8, -2]], 0.8);
  }),
  // 포니테일: 뒤로 빗어 높이 묶었다
  ...make("pony", (h) => {
    base(h, 4.6, 2);
    for (const [at, tip, tilt, out] of [[4.6, 4.2, 4, 0], [2.4, 5.8, 9, 0.35], [-0.2, 5.4, -7, 0.55], [-2.6, 5.8, -10, 0.3], [-4.6, 4.2, -4, 0]]) clump(h, "F", { at, w: 2.6, top: 10.7, tip, tilt, out });
    both(h, { at: -3.8, w: 2, top: 10.2, tip: 0.6, tilt: 3, out: 0.15 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 4.4, tilt: -22, out: 0.2 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: 3.8, tilt: -20, out: 0.3 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 3, tilt: -10, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 16], [-1.6, 6], [1.6, -6], [4.2, -16]]) clump(h, "B", { at, w: 3, top: 10, tip: 2.6, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairBack", [-1.5, N + 7.6, 5.2], [1.5, N + 9.8, 7.6], mat3(D.accent));
    h.add("hairBack", [-2.2, N + 4.4, 6.2], [2.2, N + 9.6, 9.2], strand({ ring: true }), [-14, 0, 0], [0, N + 9, 6.6]);
    h.add("hairBack", [-2.6, N - 1, 6], [2.6, N + 5, 9.2], strand(), [-5, 0, 0], [0, N + 5, 7]);
    h.add("hairEnd", [-2.1, N - 6, 6.4], [2.1, N - 0.4, 9], strand());
    h.add("hairEnd", [-1.2, N - 8.6, 6.9], [1.4, N - 5.4, 8.6], strand({ tip: true }));
    h.add("hairEnd", [1.6, N - 4.4, 6.8], [3, N + 0.4, 8.4], strand({ lift: 0.1, tip: true }), [0, 0, 6]);
  }),
  // 땋은 머리: 등 가운데로 한 갈래
  ...make("braid", (h) => {
    base(h, 4, 1);
    for (const [at, tip, tilt, out] of [[4.6, 3.6, 5, 0], [2.6, 5, 13, 0.35], [0.4, 6.4, 18, 0.55], [-1.6, 6.4, -18, 0.55], [-3.4, 5, -13, 0.3], [-4.8, 3.6, -5, 0]]) clump(h, "F", { at, w: 2.5, top: 10.7, tip, tilt, out });
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: -0.6, tilt: 2, out: 0.15 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 2.6, tilt: -10, out: 0.35 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 1.8, tilt: -12, out: 0.3 });
    both(h, { at: 4.2, w: 2.6, top: 10, tip: 1, tilt: -8, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 14], [-1.6, 7], [1.6, -7], [4.2, -14]]) clump(h, "B", { at, w: 3, top: 10, tip: 0.6, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    // 땋은 매듭: 좌우로 번갈아 기운 덩이가 갈수록 작아진다
    for (let i = 0; i < 7; i++) {
      const y = N + 2.6 - i * 2.1, w = 2.3 - i * 0.17, bone = i < 3 ? "hairBack" : "hairEnd", s = i % 2 ? 1 : -1;
      h.add(bone, [-w + s * 0.3, y - 1.5, 4.9 + (i % 2) * 0.14], [w + s * 0.3, y + 1.1, 7.5 + (i % 2) * 0.14], strand({ lift: i % 2 ? 0.08 : -0.06, ring: i === 1 }), [0, 0, s * 16]);
    }
    h.add("hairEnd", [-1.1, N - 13, 5.2], [1.1, N - 11.8, 7.2], mat3(D.accent));
    h.add("hairEnd", [-0.9, N - 15, 5.4], [0.9, N - 12.8, 7], strand({ tip: true }));
  }),
  // 물결 긴 머리: 아래로 갈수록 부풀며 굽이친다
  ...make("wave", (h) => {
    base(h, 3, -0.5);
    for (const [at, tip, tilt, out] of [[4.6, 2.8, 8, 0], [2.7, 5.2, 18, 0.35], [-0.6, 6.2, -14, 0.6], [-3, 4.8, -16, 0.35], [-4.7, 2.8, -8, 0]]) clump(h, "F", { at, w: 2.8, top: 10.7, tip, tilt, out });
    both(h, { at: -3.6, w: 2.8, top: 10.2, tip: 1.4, tilt: 8, out: 0.3, taper: 0.9 });
    both(h, { at: -3.4, w: 2.6, top: 2.8, tip: -5, tilt: -10, out: 0.7, ring: false });
    both(h, { at: -0.8, w: 3, top: 10.2, tip: 0.4, tilt: -8, out: 0.5, taper: 0.9 });
    both(h, { at: 1.8, w: 3.2, top: 10.2, tip: -0.6, tilt: 8, out: 0.35, taper: 0.9 });
    both(h, { at: 4.2, w: 2.8, top: 10, tip: -1, tilt: -6, out: 0.15, taper: 0.9 });
    for (const [at, out] of [[-4.2, 0], [0, 0.4], [4.2, 0]]) clump(h, "B", { at, w: 4.2, top: 10, tip: 0, out });
    h.add("hairBack", [-6.1, N - 3.6, 3.5], [6.1, N + 4, 5.6], strand({ lift: -0.1 }));
    h.add("hairEnd", [-6.4, N - 7.6, 3.6], [6.4, N - 3, 5.7], strand({ lift: -0.15 }));
    [-5, -2.9, -0.9, 1.1, 3, 5].forEach((at, i) => {
      const s = i % 2 ? 1 : -1;
      clump(h, "B", { bone: "hairBack", at, w: 2.7, top: 6, tip: -2.6, tilt: s * 9, out: 0.7 + (i % 3) * 0.17, ring: false, taper: 0.95 });
      clump(h, "B", { bone: "hairEnd", at: at + s * 0.7, w: 2.9, top: -2, tip: -9.4 - (i % 3) * 0.8, tilt: s * -11, out: 0.8 + (i % 3) * 0.17, ring: false, taper: 0.75 });
    });
  }),
  // 곱슬: 크고 작은 덩이가 뭉게뭉게 얹혔다
  ...make("curly", (h) => {
    base(h, 4.6, 1.6);
    h.ear = { R: [-4, 2], L: [-4, 2] };
    [[4.9, 7, 1.5], [3, 8.6, 1.75], [0.6, 9, 1.8], [-1.9, 8.7, 1.75], [-4.3, 7.8, 1.7]].forEach(([x, y, r], i) => curl(h.front, "head", x, y, -5.2, r, i));
    for (const s of [-1, 1]) [[-3.4, 7.6, 1.9], [-3.2, 4.4, 1.6], [-0.4, 8.2, 2], [0, 4.8, 2], [2.6, 7, 2.1], [2.8, 3.2, 1.9], [4.4, 1.2, 1.6]].forEach(([z, y, r], i) => curl(h, "head", s * 6, y, z, r, i + 3));
    [[-4.4, 7.6, 2.1], [-1.6, 8.2, 2.1], [1.4, 7.8, 2.2], [4.3, 7.4, 2], [-3.2, 4.2, 2.1], [0, 4.4, 2.2], [3.2, 4, 2.1], [-4.4, 1.2, 1.8], [-1.6, 0.8, 1.9], [1.5, 1, 1.9], [4.3, 1.2, 1.7]].forEach(([x, y, r], i) => curl(h, "head", x, y, 5.2, r, i));
    [[-3.6, 11.2, -2.6, 2.1], [0.2, 11.7, -3, 2.2], [3.6, 11.2, -2.2, 2], [-4, 11.3, 1.4, 2.2], [0, 12.3, 0.8, 2.4], [3.9, 11.4, 1.8, 2.1], [-1.8, 11.4, 4, 2.1], [2.2, 11.3, 4.2, 2]].forEach(([x, y, z, r], i) => curl(h, "hairTop", x, y, z, r, i));
  }),
  // 삐죽머리: 위로 뻗은 뾰족한 가닥
  ...make("spiky", (h) => {
    base(h, 5.4, 2.6);
    for (const [at, tip, tilt, out] of [[4.6, 4.6, 14, 0], [2.4, 6, 22, 0.4], [-0.2, 5.2, 6, 0.6], [-2.6, 6, -20, 0.4], [-4.6, 4.6, -14, 0]]) clump(h, "F", { at, w: 2.7, top: 10.7, tip, tilt, out, taper: 0.45 });
    both(h, { at: -3.4, w: 2.4, top: 10.2, tip: 3, tilt: -6, taper: 0.45 });
    both(h, { at: -0.8, w: 2.8, top: 10.2, tip: 4.2, tilt: -20, out: 0.35, taper: 0.45 });
    both(h, { at: 2, w: 3, top: 10.2, tip: 3, tilt: -26, out: 0.4, taper: 0.45 });
    both(h, { at: 4.2, w: 2.6, top: 9.8, tip: 1.8, tilt: -20, taper: 0.45 });
    for (const [at, tip, tilt, out] of [[-4.2, 1, -20, 0.1], [-1.8, 0.2, -10, 0.5], [0.8, 1, 8, 0.3], [3.8, 0.4, 20, 0.1]]) clump(h, "B", { at, w: 3, top: 10, tip, tilt, out, taper: 0.45 });
    // 위로 뻗은 가닥: 밑은 넓고 끝은 가늘다. 앞에서 뒤로 갈수록 눕는다
    for (const [x, z, dx, y, dz, w] of [[0.6, -3.4, -1, 14.6, -5.6, 3.4], [-3.4, -2.2, -6.4, 14.2, -3.8, 3.2], [3.6, -2, 6.8, 14.4, -2.8, 3.2], [0, 0.4, 1.2, 15.8, 0.2, 3.8], [-3.8, 2, -8, 13.4, 3.4, 3.2], [3.8, 2.4, 7.8, 13.6, 4.2, 3.2], [-1.4, 3.8, -2.6, 14.2, 8, 3.4], [2, 3.8, 4, 13.8, 8, 3.2]])
      [0, 1, 2].forEach((k) => {
        const at = (u: number): V3 => [x + (dx - x) * u, N + 10.2 + (y - 10.2) * (u * 1.25 - 0.25 * u * u), z + (dz - z) * u];
        h.bar("hairTop", at(k / 3), at((k + 1) / 3 + 0.05), w * [1, 0.7, 0.38][k], w * [0.9, 0.62, 0.34][k], strand({ lift: 0.05 * k, ring: false }));
      });
  }),
  // 올림머리: 양쪽 위로 둥글게 말아 올렸다
  ...make("bun", (h) => {
    base(h, 4.4, 1.8);
    for (const [at, tip, out] of [[4.4, 5, 0], [2.2, 5.6, 0.3], [0, 5.3, 0.5], [-2.2, 5.6, 0.3], [-4.4, 5, 0]]) clump(h, "F", { at, w: 2.5, top: 10.7, tip, tilt: at * 1.4, out, taper: 0.85 });
    both(h, { at: -3.9, w: 2, top: 10.2, tip: -0.8, tilt: 2, out: 0.2 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 4, tilt: -10, out: 0.25 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: 3.4, tilt: -6, out: 0.3 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 2.4, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 8], [-1.6, 3], [1.6, -3], [4.2, -8]]) clump(h, "B", { at, w: 3, top: 10, tip: 1.8, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    // 말아 올린 덩이: 머리에 붙여 앉히고, 돌려 겹친 블록 셋으로 둥글린다
    h.pair("hairTop", [2.4, N + 10.6, 1], [6, N + 11.9, 4.6], mat3(D.accent), [0, 20, 0]);
    h.pair("hairTop", [2.3, N + 11.6, 0.9], [6.1, N + 14.2, 4.7], strand({ ring: false }), [0, 12, 0]);
    h.pair("hairTop", [2.7, N + 11.5, 0.5], [5.7, N + 13.7, 5.1], strand({ ring: false, lift: 0.1 }), [0, 50, 0]);
    h.pair("hairTop", [2.9, N + 14, 1.5], [5.5, N + 14.9, 4.1], strand({ lift: 0.05 }), [0, 30, 0]);
  }),
  // 짧게 친 머리
  ...make("crop", (h) => {
    h.side = 5.4;
    h.add("head", [-5.75, N + 5.4, -4.4], [5.75, N + 10.4, 4.95], strand({ ring: true }));
    h.add("head", [-5.55, N + 3, 1.6], [5.55, N + 5.8, 5], strand({ lift: -0.22 }));
    h.add("hairCrown", [-5.3, N + 9.6, -5], [5.3, N + 11.4, 5], strand());
    h.add("hairCrown", [-4.2, N + 11, -4], [4.2, N + 12.2, 4.2], strand({ lift: 0.05 }));
    for (const [at, tip, tilt] of [[4.4, 7.4, 6], [2.2, 8, 10], [0, 7.6, 4], [-2.2, 8, -8], [-4.4, 7.4, -6]]) clump(h, "F", { at, w: 2.5, top: 10.9, tip, tilt, out: Math.abs(at) < 3 ? 0.25 : 0, taper: 0.8 });
    both(h, { at: -3.6, w: 1.8, top: 9.6, tip: 3.6, taper: 0.8 });
    both(h, { at: -1, w: 2.8, top: 9.8, tip: 6, tilt: -8, out: 0.15, taper: 0.8, thick: 0.9 });
    both(h, { at: 1.8, w: 2.8, top: 9.8, tip: 5, tilt: -8, out: 0.1, taper: 0.8, thick: 0.9 });
    for (const [at, tip, tilt] of [[-4.2, 3.8, -5], [-1.5, 3, -2], [1.4, 3.4, 3], [4.2, 3.8, 5]]) clump(h, "B", { at, w: 2.9, top: 9.8, tip, tilt, out: Math.abs(at) < 3 ? 0.25 : 0.05, taper: 0.8, thick: 1 });
    for (const [x, z] of [[-2.6, -3.4], [0.4, -4], [3, -3.2]]) spike(h, "hairTop", [[x, N + 11.6, z + 1], [x + 0.6, N + 13, z - 0.8]], 1.6);
  }),
  // 옆가르마: 한쪽으로 크게 넘겨 턱까지 내려온다
  ...make("part", (h) => {
    base(h, 3.8, 0.8);
    clump(h, "F", { at: 4.7, w: 2.4, top: 10.7, tip: 3.2, tilt: 6 });
    clump(h, "F", { at: 3, w: 2.2, top: 10.8, tip: 6.4, tilt: 20, out: 0.3 });
    clump(h, "F", { at: 0.6, w: 3, top: 11, tip: 6.2, tilt: -28, out: 0.65 });
    clump(h, "F", { at: -1.6, w: 3, top: 10.8, tip: 4.6, tilt: -24, out: 0.45 });
    clump(h, "F", { at: -4, w: 3, top: 10.7, tip: 1.8, tilt: -8, out: 0.2 });
    both(h, { at: -3.6, w: 2.6, top: 10.2, tip: -0.2, tilt: 2, out: 0.25 });
    both(h, { at: -1, w: 3, top: 10.2, tip: 0.4, tilt: -3, out: 0.45 });
    both(h, { at: 1.8, w: 3, top: 10.2, tip: 0, tilt: -4, out: 0.3 });
    both(h, { at: 4.2, w: 2.7, top: 10, tip: 0.2, tilt: -4, out: 0.1 });
    for (const [at, tip, out] of [[-4.4, 0, 0], [-1.6, -0.6, 0.35], [1.4, -0.4, 0.5], [4.4, 0, 0]]) clump(h, "B", { at, w: 3.2, top: 10, tip, tilt: at * 0.8, out });
    spike(h, "hairTop", [[2.4, N + 11.8, -1], [0.2, N + 13.2, -2.6], [-2.8, N + 12.8, -3.6]], 1.8);
  }),
  // 낮게 묶은: 목덜미에서 묶어 등으로 늘어뜨렸다
  ...make("low", (h) => {
    base(h, 3.8, 1);
    both(h, { at: -3.7, w: 2.2, top: 10.2, tip: 0.8, tilt: 3, out: 0.15 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 2.4, tilt: -14, out: 0.3 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 1.6, tilt: -12, out: 0.25 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 0.8, tilt: -8, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 12], [-1.6, 5], [1.6, -5], [4.2, -12]]) clump(h, "B", { at, w: 3, top: 10, tip: 0.4, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairBack", [-1.4, N - 0.6, 4.9], [1.4, N + 1.3, 7.2], mat3(D.accent));
    h.add("hairBack", [-1.9, N - 5, 5.1], [1.9, N - 0.3, 7.6], strand());
    h.add("hairEnd", [-1.6, N - 9, 5.3], [1.6, N - 4.6, 7.4], strand());
    h.add("hairEnd", [-0.9, N - 11, 5.7], [0.9, N - 8.7, 7], strand({ tip: true }));
  }),
  // 옆으로 묶은: 한쪽 어깨 앞으로 늘어뜨린 한 갈래
  ...make("side", (h) => {
    base(h, 3.8, 0.8);
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: -0.4, tilt: 2, out: 0.2 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 1.6, tilt: -6, out: 0.35 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 0.8, tilt: -4, out: 0.3 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 0.6, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 16], [-1.6, 16], [1.4, 14], [4.2, 8]]) clump(h, "B", { at, w: 3.2, top: 10, tip: 0.4, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairR", [5.3, N - 0.6, -2.6], [7.7, N + 1.4, 0], mat3(D.accent), [0, 0, 10]);
    h.add("hairR", [4.9, N - 4.6, -3.6], [8.1, N, -0.2], strand(), [0, 0, 4]);
    h.add("hairR", [4.6, N - 8.4, -4], [7.4, N - 4, -0.9], strand(), [0, 0, -4]);
    h.add("hairR", [4.6, N - 10.6, -3.5], [6.4, N - 8, -1.5], strand({ tip: true }), [0, 0, -8]);
  }),
  // 반묶음: 윗머리만 뒤에서 묶고 나머지는 어깨까지 푼다
  ...make("half", (h) => {
    base(h, 3, -0.2);
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: -2.6, tilt: 2, out: 0.2 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 3.2, tilt: -26, out: 0.5 });
    both(h, { at: 1.4, w: 3, top: 9, tip: -1.4, out: 0.2 });
    both(h, { at: 4.1, w: 2.8, top: 10, tip: -2, out: 0.05 });
    h.add("hairBack", [-5.6, N - 3.6, 3.5], [5.6, N + 4, 5.3], strand({ lift: -0.12 }));
    for (const [at, tip, out] of [[-4.5, -4.8, 0.2], [-2.2, -5.8, 0.5], [0.1, -5, 0.7], [2.4, -6, 0.5], [4.6, -4.8, 0.2]]) clump(h, "B", { bone: "hairBack", at, w: 2.7, top: 8, tip, tilt: at * 0.5, out });
    h.add("hairBack", [-1.7, N + 6.4, 6], [1.7, N + 8.4, 7.9], mat3(D.accent));
    h.pair("hairBack", [1.1, N + 6.2, 6.3], [3.9, N + 8.8, 7.5], mat3(D.accent), [0, 0, 16]);
    h.add("hairBack", [-1.8, N + 1, 6.4], [1.8, N + 6.6, 8.2], strand());
    h.add("hairBack", [-1.1, N - 1.2, 6.6], [1.1, N + 1.3, 7.9], strand({ tip: true }));
  }),
  // 양 갈래 땋은
  ...make("braids", (h) => {
    base(h, 4, 1.4);
    both(h, { at: -3.6, w: 2.2, top: 10.2, tip: 1.6, tilt: -4, out: 0.1 });
    both(h, { at: -1, w: 2.8, top: 10.2, tip: 2.4, tilt: -8, out: 0.3 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 1.6, tilt: -2, out: 0.25 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 1.6, tilt: 6, out: 0.05 });
    for (const [at, tilt] of [[-4.2, -10], [-1.6, -7], [1.6, 7], [4.2, 10]]) clump(h, "B", { at, w: 3, top: 10, tip: 1.2, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    for (const s of [1, -1]) {
      const bone = s > 0 ? "hairR" : "hairL";
      plait(h, [bone, bone], s * 6.4, N + 0.6, 0.6, 6, 1.7);
      h.add(bone, [s * 6.4 - 0.95, N - 11, -0.3], [s * 6.4 + 0.95, N - 10, 1.6], mat3(D.accent));
      h.add(bone, [s * 6.4 - 0.75, N - 12.6, 0], [s * 6.4 + 0.75, N - 10.8, 1.4], strand({ tip: true }));
    }
  }),
  // 땋아 두른: 땋은 머리를 정수리 둘레에 감았다
  ...make("crown", (h) => {
    base(h, 4.4, 1.8);
    both(h, { at: -3.8, w: 1.9, top: 10.2, tip: 0.8, tilt: 2, out: 0.1 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 4, tilt: -10, out: 0.2 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 3.2, tilt: -8, out: 0.25 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 2.6, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 6], [-1.6, 3], [1.6, -3], [4.2, -6]]) clump(h, "B", { at, w: 3, top: 10, tip: 2, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, x = Math.sin(a) * 5.3, z = Math.cos(a) * 4.7 + 0.2, d = (a * 180) / Math.PI;
      h.add("hairTop", [x - 1.55, N + 10.6 + (i % 2) * 0.13, z - 1], [x + 1.55, N + 12.7 + (i % 2) * 0.13, z + 1], strand({ ring: false, lift: i % 2 ? 0.1 : -0.04 }), [0, d, i % 2 ? 14 : -14]);
    }
  }),
  // 모히칸: 옆은 짧게 밀고 가운데만 세웠다
  ...make("mohawk", (h) => {
    buzz(h, 5.2);
    dome(h, (t) => pick(D.hair, t.ny > 0.5 ? 0.5 : 0.4));
    [[-4.6, 13.2, -16], [-2.8, 14.6, -8], [-0.9, 15.4, 0], [1, 15.2, 8], [2.9, 14.2, 17], [4.5, 12.6, 28]].forEach(([z, y, tilt], i) => {
      h.add("hairTop", [-1.4 + (i % 2) * 0.12, N + 9.8, z - 1.25], [1.4 + (i % 2) * 0.12, N + y - 1.4, z + 1.25], strand({ ring: false }), [tilt, 0, 0]);
      h.add("hairTop", [-0.85, N + y - 1.9, z - 0.85 + tilt * 0.03], [0.85, N + y + 0.5, z + 0.85 + tilt * 0.03], strand({ ring: false, lift: 0.12 }), [tilt, 0, 0]);
    });
    // 뒤통수까지 이어지는 갈기
    h.add("head", [-1.3, N + 5, 4.4], [1.3, N + 10.4, 6.1], strand({ ring: false }), [-8, 0, 0]);
    h.add("head", [-0.9, N + 2.6, 4.3], [0.9, N + 5.6, 5.5], strand({ tip: true }));
  }),
  // 밀어 버린: 그루터기만 남았다
  ...make("shaved", (h) => {
    buzz(h, 5);
    dome(h, (t) => pick(D.hair, t.ny > 0.5 ? 0.5 : 0.4));
  }),
  // 민머리: 살갗 그대로. 정수리는 둥글고 빛이 한 점 맺힌다
  ...make("bald", (h) => {
    const scalp: Paint = (t) => (t.ny > 0.5 && t.y > N + 11.5 && Math.hypot(t.x + 1.4, t.z + 1.2) < 0.9 ? D.skin[3] : pick(D.skin, t.ny > 0.5 ? 0.6 : 0.5));
    dome(h, scalp);
    h.add("head", [-4.6, N + 3.4, 4.4], [4.6, N + 9.4, 5.2], scalp);
  }),
  // 늑대 갈기: 위는 짧고 목덜미만 길게 뻗쳤다
  ...make("wolf", (h) => {
    base(h, 4.6, 1);
    both(h, { at: -3.4, w: 2.4, top: 10.2, tip: 1.6, tilt: -8, out: 0.1, taper: 0.5 });
    both(h, { at: -0.8, w: 2.8, top: 10.2, tip: 3.4, tilt: -16, out: 0.4, taper: 0.5 });
    both(h, { at: 1.8, w: 3, top: 10.2, tip: 1.2, tilt: -18, out: 0.35, taper: 0.5 });
    both(h, { at: 4.2, w: 2.6, top: 10, tip: -2.2, tilt: -10, out: 0.1, taper: 0.5 });
    for (const [at, tip, tilt, out] of [[-4.2, -2.8, -14, 0.1], [-2.1, -4, -7, 0.45], [0.2, -3.2, 2, 0.6], [2.4, -4.2, 8, 0.4], [4.3, -2.6, 15, 0.1]]) clump(h, "B", { at, w: 2.8, top: 9, tip, tilt, out, taper: 0.5 });
    for (const [at, tip, tilt] of [[-3, 4.4, -12], [0, 3.8, 4], [3, 4.6, 13]]) clump(h, "B", { at, w: 3.2, top: 10.4, tip, tilt, out: 1.1, taper: 0.5 });
    spike(h, "hairTop", [[-2, N + 11.4, 0], [-4, N + 13.2, 1.6]], 2);
    spike(h, "hairTop", [[1.6, N + 11.6, -1], [2.6, N + 13.6, -0.2]], 2);
    spike(h, "hairTop", [[0.2, N + 11.4, 3], [0.4, N + 13, 5.6]], 2.2);
  }),
  // 말아 내린: 귀 옆에 돌돌 말린 두 갈래
  ...make("ringlet", (h) => {
    base(h, 4.4, 1.6);
    both(h, { at: -3.8, w: 2, top: 10.2, tip: 0, tilt: 2, out: 0.1 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 4.2, tilt: -14, out: 0.25 });
    both(h, { at: 1.4, w: 2.8, top: 10.2, tip: 4, tilt: -4, out: 0.15 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 2, tilt: 5, out: 0 });
    for (const [at, tilt] of [[-4.2, 7], [-1.6, 3], [1.6, -3], [4.2, -7]]) clump(h, "B", { at, w: 3, top: 10, tip: 1.4, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.pair("hairR", [5.9, N + 6.2, 0.6], [8.3, N + 8.3, 3.2], mat3(D.accent), [0, 0, 14]);
    [2.3, 2.45, 2.3, 2.05, 1.7, 1.25].forEach((r, i) => {
      const y = N + 4.6 - i * 2.3, x = 8.1 - i * 0.12;
      h.pair("hairR", [x - r, y - 1.3, 1.9 - r], [x + r, y + 1.3, 1.9 + r], strand({ ring: i === 0, lift: i % 2 ? 0.1 : -0.06 }), [0, 20 + i * 26, i % 2 ? 9 : -7]);
    });
  }),
  // 부푼: 크게 부풀린 곱슬
  ...make("puff", (h) => {
    base(h, 4.6, 1.6);
    h.ear = { R: [-4, 2.2], L: [-4, 2.2] };
    // 공 모양으로 고르게 박은 덩이. 얼굴 앞은 비운다
    let k = 0;
    for (let i = 0; i < 46; i++) {
      const y = 1 - (i + 0.5) / 30, a = i * 2.39996;
      if (y < -0.62) break;
      const q = Math.sqrt(1 - y * y), x = Math.cos(a) * q, z = Math.sin(a) * q;
      if (z < -0.35 && y < 0.35) continue;
      curl(h, y > 0.42 ? "hairTop" : "head", x * 6.1, 7.2 + y * 5.6, 0.6 + z * 5.7, 2.05 + (k % 3) * 0.2, k++);
    }
  }),
  // 낮은 양갈래: 목덜미 양옆에서 묶어 앞으로 늘어뜨렸다
  ...make("lowtwin", (h) => {
    base(h, 3.8, 1);
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: 0.6, tilt: 2, out: 0.15 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 2, tilt: -8, out: 0.3 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 1.2, tilt: -4, out: 0.25 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 0.8, tilt: 4, out: 0.05 });
    for (const [at, tilt] of [[-4.2, -9], [-1.6, -5], [1.6, 5], [4.2, 9]]) clump(h, "B", { at, w: 3, top: 10, tip: 0.8, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.pair("hairR", [5.4, N - 0.5, 0.4], [7.6, N + 1.2, 2.8], mat3(D.accent), [0, 0, 8]);
    h.pair("hairR", [5.1, N - 4.8, -0.1], [8.1, N, 3.1], strand(), [0, 0, 5]);
    h.pair("hairR", [5.2, N - 8.6, 0.2], [7.8, N - 4.2, 2.8], strand());
    h.pair("hairR", [5.6, N - 10.8, 0.7], [7.3, N - 8.2, 2.3], strand({ tip: true }), [0, 0, -5]);
  }),
  // 낮게 올린: 목덜미에 둥글게 말아 붙였다
  ...make("lowbun", (h) => {
    base(h, 4, 1.2);
    both(h, { at: -3.8, w: 1.9, top: 10.2, tip: 0.2, tilt: 2, out: 0.15 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 3, tilt: -16, out: 0.25 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 2.2, tilt: -14, out: 0.25 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 1.6, tilt: -8, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 14], [-1.6, 6], [1.6, -6], [4.2, -14]]) clump(h, "B", { at, w: 3, top: 10, tip: 1.6, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairBack", [-2.5, N + 0.4, 5], [2.5, N + 4.4, 8], strand({ ring: false }), [0, 0, 8]);
    h.add("hairBack", [-2, N - 0.1, 5.2], [2, N + 4.9, 7.8], strand({ ring: false, lift: 0.1 }), [0, 0, 48]);
    h.add("hairBack", [-1.4, N + 1.1, 7.7], [1.4, N + 3.7, 8.7], strand({ ring: false, lift: -0.08 }), [0, 0, 20]);
    h.add("hairBack", [-0.4, N + 0.8, 8.1], [0.4, N + 5.6, 8.9], mat3(D.accent), [0, 0, -38]);
  }),
  // 뒤로 넘긴: 결을 살려 빗어 넘겼다
  ...make("swept", (h) => {
    base(h, 4.8, 1.8);
    both(h, { at: -3.2, w: 2.4, top: 10.2, tip: 4.6, tilt: -34, out: 0.15, taper: 0.6 });
    both(h, { at: -0.4, w: 2.8, top: 10.2, tip: 3.4, tilt: -34, out: 0.35, taper: 0.6 });
    both(h, { at: 2.4, w: 2.8, top: 9.8, tip: 2, tilt: -28, out: 0.25, taper: 0.6 });
    for (const [at, tip, tilt, out] of [[-4, 0.6, 6, 0.1], [-1.5, -0.2, 2, 0.5], [1.3, 0.2, -3, 0.4], [4, 0.6, -7, 0.1]]) clump(h, "B", { at, w: 3.1, top: 10, tip, tilt, out, taper: 0.55 });
    for (const [i, x] of [-3.6, -1.2, 1.2, 3.6].entries()) h.bar("hairTop", [x, N + 11.2, -3], [x * 1.05, N + 11.9 + (i % 2) * 0.3, 3.8], 2.5, 1.5, strand({ lift: i % 2 ? 0.08 : 0 }));
    spike(h, "hairTop", [[0.4, N + 11.6, 3], [0.6, N + 12.2, 6], [0.2, N + 11.4, 7.4]], 1.8);
  }),
  // 아주 긴: 허리 아래까지 곧게 내려온다
  ...make("verylong", (h) => {
    base(h, 3, -0.5);
    both(h, { at: -3.8, w: 2.4, top: 10.2, tip: -6, tilt: 2, out: 0.2 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 0, out: 0.4 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: -2, out: 0.3 });
    both(h, { at: 4.1, w: 2.8, top: 10, tip: -3.4, tilt: 2, out: 0.1 });
    for (const [at, out] of [[-4.2, 0], [0, 0.4], [4.2, 0]]) clump(h, "B", { at, w: 4.2, top: 10, tip: 0, out });
    h.add("hairBack", [-5.8, N - 5, 3.6], [5.8, N + 4.5, 5.5], strand({ lift: -0.1 }));
    h.add("hairEnd", [-5.5, N - 13, 3.8], [5.5, N - 4, 5.4], strand({ lift: -0.15 }));
    for (const [at, w, tip, tilt, out] of [[-4.5, 2.9, -14.4, -2, 0.2], [-2.2, 2.9, -15.6, -1, 0.5], [0.1, 2.8, -14.8, 0, 0.7], [2.4, 2.9, -15.8, 1, 0.5], [4.6, 2.9, -14.2, 2, 0.2]]) {
      clump(h, "B", { bone: "hairBack", at, w, top: 6, tip: -5.4, tilt, out: out + 0.2, ring: false });
      clump(h, "B", { bone: "hairEnd", at, w: w * 0.96, top: -3.4, tip, tilt, out, ring: false });
    }
  }),
  // 바깥으로 뻗친: 어깨 위에서 끝이 휙 들린다
  ...make("flip", (h) => {
    base(h, 3.4, 0.4);
    both(h, { at: -3.9, w: 2.4, top: 10.2, tip: 0.8, tilt: 2, out: 0.2, taper: 0.9 });
    both(h, { at: -1.3, w: 2.9, top: 10.2, tip: 0.6, out: 0.45, taper: 0.9 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 0.4, out: 0.35, taper: 0.9 });
    both(h, { at: 4.2, w: 2.7, top: 10, tip: 0.6, out: 0.1, taper: 0.9 });
    for (const [at, out] of [[-4.4, 0], [-1.6, 0.35], [1.4, 0.5], [4.4, 0]]) clump(h, "B", { at, w: 3.1, top: 10, tip: 0.6, out, taper: 0.9 });
    // 들린 끝
    for (const [i, z] of [-3.4, -0.6, 2.2, 4.4].entries()) h.pair("head", [5.6, N - 0.9 + (i % 2) * 0.2, z - 1.4], [8.2, N + 0.9 + (i % 2) * 0.2, z + 1.2], strand({ ring: false, tip: true, lift: i % 2 ? 0.08 : 0 }), [0, 0, 26], [6, N + 0.6, z]);
    for (const [i, x] of [-4, -1.4, 1.4, 4].entries()) h.add("head", [x - 1.4, N - 0.8 + (i % 2) * 0.2, 4.7], [x + 1.4, N + 1 + (i % 2) * 0.2, 7.4], strand({ ring: false, tip: true }), [-26, 0, 0], [x, N + 0.6, 5]);
  }),
  // 층진: 길이를 달리해 자른 중간 머리
  ...make("layered", (h) => {
    base(h, 3.6, 0.4);
    both(h, { at: -3.6, w: 2.4, top: 10.2, tip: -0.8, tilt: 5, out: 0.2, taper: 0.5 });
    both(h, { at: -1, w: 2.8, top: 10.2, tip: 2.6, tilt: -9, out: 0.55, taper: 0.5 });
    both(h, { at: 1.8, w: 2.9, top: 9.4, tip: -0.6, tilt: -7, out: 0.3, taper: 0.5 });
    both(h, { at: 4.2, w: 2.6, top: 10, tip: -2, tilt: -4, out: 0.1, taper: 0.5 });
    h.add("hairBack", [-5.3, N - 2.8, 3.5], [5.3, N + 4, 5.2], strand({ lift: -0.14 }));
    for (const [at, tip, tilt, out] of [[-4.3, -4.4, -6, 0.15], [-2.1, -5.6, -3, 0.4], [0.2, -4.8, 1, 0.55], [2.4, -5.8, 4, 0.4], [4.4, -4.2, 7, 0.15]]) clump(h, "B", { bone: "hairBack", at, w: 2.7, top: 7, tip, tilt, out, taper: 0.5, ring: false });
    for (const [at, tip, tilt] of [[-3.4, 1.8, -6], [-0.8, 0.8, -2], [1.9, 1.6, 4], [4, 2.2, 8]]) clump(h, "B", { at, w: 3, top: 10.2, tip, tilt, out: 1.05, taper: 0.5 });
  }),
  // 높이 땋은: 정수리에서 묶어 한 갈래로 땋았다
  ...make("highbraid", (h) => {
    base(h, 4.6, 2);
    both(h, { at: -3.8, w: 2, top: 10.2, tip: 2, tilt: 3, out: 0.1 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 4.6, tilt: -24, out: 0.2 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: 4, tilt: -22, out: 0.3 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 3.2, tilt: -12, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 16], [-1.6, 6], [1.6, -6], [4.2, -16]]) clump(h, "B", { at, w: 3, top: 10, tip: 2.8, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairBack", [-1.6, N + 8.2, 5], [1.6, N + 10.6, 7.8], mat3(D.accent), [-18, 0, 0]);
    plait(h, ["hairBack", "hairEnd"], 0, N + 7.4, 8, 9, 2);
    h.add("hairEnd", [-1.05, N - 9.9, 7.1], [1.05, N - 8.8, 9.1], mat3(D.accent));
    h.add("hairEnd", [-0.85, N - 11.8, 7.3], [0.85, N - 9.6, 8.8], strand({ tip: true }));
  }),
  // 옆을 민: 한쪽은 짧게 밀고 반대쪽으로 넘겼다
  ...make("undercut", (h) => {
    buzz(h, 5);
    // 민 쪽의 관자놀이까지 짧은 털이 이어진다
    h.pair("head", [4.95, N + 3.6, -5.32], [5.74, N + 10.3, -2.5], (t) => pick(D.hair, on(t).low < 0.5 ? 0.25 : 0.38));
    // 넘긴 쪽의 뒤 모서리
    h.add("head", [-5.9, N + 3, 3.2], [-4.6, N + 10.2, 5.2], strand({ lift: -0.2, tip: true }));
    h.add("hairCrown", [-5.4, N + 9.4, -5], [5.2, N + 11.6, 5], strand());
    for (const [z, y, w] of [[-3.6, 2.2, 2.7], [-1, 1.2, 2.9], [1.8, 1.8, 2.9], [4.1, 3, 2.4]]) clump(h, "L", { at: z, w, top: 10.6, tip: y, out: 0.3, tilt: -4, taper: 0.6 });
    for (const [i, z] of [-3.4, -0.6, 2.2, 4.2].entries()) h.bar("hairTop", [3.6, N + 11.4, z], [-5, N + 12 + (i % 2) * 0.25, z + 0.3], 2.8, 1.5, strand({ lift: i % 2 ? 0.08 : 0 }));
    for (const [at, tip, tilt] of [[-4.2, 2.4, -6], [-1.8, 4, -10]]) clump(h, "B", { at, w: 3, top: 10.4, tip, tilt, out: 0.2 });
  }),
  // ---- 앞머리만
  // 크게 넘긴: 한쪽으로 물결치듯 쓸어 넘겼다
  ...make("sweep", (h) => fringe(h, 3, 0.62, [[4.7, 3.4, 8, 0], [3.2, 6.8, -18, 0.3], [1, 6.6, -30, 0.7], [-1.4, 5.2, -26, 0.5], [-3.6, 3, -14, 0.3], [-4.9, 1.8, -6, 0]])),
  // 두 가닥: 이마 가운데로 길게 두 올
  ...make("strands", (h) => fringe(h, 1.5, 0.45, [[5, 4.4, 4, 0], [3.4, 7.6, 12, 0.2], [1.2, 4.4, 9, 0.5], [-0.8, 4.8, -10, 0.45], [-3.2, 7.6, -12, 0.2], [-4.9, 4.4, -4, 0]])),
  // 둥근: 가운데가 짧고 옆으로 갈수록 길다
  ...make("arch", (h) => fringe(h, 2.3, 0.94, [[4.7, 3.6, 0, 0], [2.5, 5.7, 0, 0.3], [0.2, 6.6, 0, 0.44], [-2.1, 5.7, 0, 0.3], [-4.5, 3.6, 0, 0]])),
  // 비스듬한: 한쪽 눈썹에서 반대쪽 뺨까지 사선으로 잘랐다
  ...make("slant", (h) => fringe(h, 2.4, 0.9, [[4.7, 7, -4, 0], [2.6, 6.5, -5, 0.3], [0.4, 6, -5, 0.45], [-1.8, 5, -5, 0.35], [-4, 3.6, -4, 0.15], [-5, 2.2, -2, 0]])),
  // 숱 많은: 도톰하게 겹쳐 내렸다
  ...make("heavy", (h) => {
    fringe(h, 2.6, 0.8, [[4.6, 5, 3, 0], [2.4, 5.8, 5, 0.3], [0, 5.6, 0, 0.45], [-2.4, 5.8, -5, 0.3], [-4.6, 5, -3, 0]]);
    fringe(h, 2.4, 0.7, [[3.5, 7, 8, 0.95], [1.2, 6.8, 4, 1.1], [-1.2, 6.9, -4, 1.02], [-3.5, 7, -8, 0.9]]);
  }),
  // 일자: 눈썹 위에서 가지런히 잘랐다
  ...make("blunt", (h) => fringe(h, 2.3, 0.97, [[4.6, 6.1, 0, 0], [2.4, 6, 0, 0.3], [0.1, 6.1, 0, 0.42], [-2.2, 6, 0, 0.3], [-4.5, 6.1, 0, 0]])),
  // 가운데 가르마: 커튼처럼 양옆으로 흐른다
  ...make("curtain", (h) => fringe(h, 2.7, 0.6, [[4.8, 2, 4, 0], [3.4, 4.4, 14, 0.3], [1.7, 7, 26, 0.55], [-1.5, 7, -26, 0.68], [-3.3, 4.4, -14, 0.3], [-4.7, 2, -4, 0]])),
  // 눈을 덮은: 한쪽 눈이 머리카락 뒤로 숨는다
  ...make("veil", (h) => fringe(h, 2.9, 0.75, [[4.6, 5, 6, 0], [2.6, 6.6, -16, 0.3], [0.4, 6.2, -20, 0.6], [-1.6, 3.4, -10, 0.45], [-3.4, 1.8, -5, 0.3], [-4.9, 1.6, -3, 0]])),
  // 성긴: 가는 가닥이 듬성듬성
  ...make("thin", (h) => fringe(h, 1.3, 0.6, [[4.9, 4, 3, 0], [3.5, 5.8, 5, 0.2], [1.9, 6, 3, 0.3], [0.2, 5.6, -2, 0.4], [-1.5, 6, -4, 0.3], [-3.3, 5.8, -5, 0.2], [-4.8, 4, -3, 0]])),
  // 넘긴: 이마를 드러내고 뒤로 빗었다
  ...make("back", (h) => {
    for (const [i, x] of [-4.2, -2.1, 0, 2.1, 4.2].entries()) h.front.bar("hairCrown", [x, N + 9.4, -5.3], [x * 0.8, N + 12.1 + (i % 2) * 0.2, -1.6], 2.4, 1.4, strand({ lift: i % 2 ? 0.08 : 0 }));
    clump(h, "F", { at: 5, w: 1.6, top: 10.2, tip: 5.6, tilt: 3 });
    clump(h, "F", { at: -5, w: 1.6, top: 10.2, tip: 5.6, tilt: -3 });
  }),
  // 한 가닥: 이마로 흘러내린 한 올
  ...make("lock", (h) => {
    for (const [i, x] of [-4, -1.8, 2.6, 4.6].entries()) h.front.bar("hairCrown", [x, N + 9.6, -5.3], [x * 0.8, N + 12 + (i % 2) * 0.2, -1.8], 2.3, 1.3, strand({ lift: i % 2 ? 0.08 : 0 }));
    clump(h, "F", { at: 0.8, w: 1.7, top: 10.8, tip: 4.8, tilt: -14, out: 0.5, taper: 0.5 });
    clump(h, "F", { at: 5, w: 1.6, top: 10.2, tip: 5, tilt: 3 });
    clump(h, "F", { at: -5, w: 1.6, top: 10.2, tip: 5, tilt: -3 });
  }),
  // 세모꼴: 가운데가 뾰족하게 내려온다
  ...make("point", (h) => fringe(h, 2.5, 0.55, [[4.6, 6.8, -8, 0], [2.5, 6, -10, 0.3], [0, 4.2, 0, 0.55], [-2.5, 6, 10, 0.3], [-4.6, 6.8, 8, 0]])),
  // 짧은: 이마 위에서 삐죽삐죽하게 끊었다
  ...make("choppy", (h) => fringe(h, 2, 0.8, [[4.7, 7, 5, 0], [3, 7.7, -4, 0.25], [1.2, 6.9, 6, 0.4], [-0.6, 7.6, -5, 0.5], [-2.4, 7, 4, 0.3], [-4.3, 7.5, -6, 0]])),
  // ---- 54판에 더한 뒷머리
  // 말고 늘어뜨린: 양쪽 위에 둥글게 말고, 거기서 긴 갈래가 내려온다
  ...make("bunstail", (h) => {
    base(h, 4.4, 1.6);
    both(h, { at: -3.8, w: 2, top: 10.2, tip: -0.6, tilt: 2, out: 0.15 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 3.8, tilt: -12, out: 0.25 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: 3.4, tilt: -4, out: 0.3 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 2.2, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 8], [-1.6, 3], [1.6, -3], [4.2, -8]]) clump(h, "B", { at, w: 3, top: 10, tip: 1.6, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.pair("hairTop", [3.4, N + 10.2, 0.4], [6.6, N + 11.5, 3.6], mat3(D.accent), [0, 0, -24]);
    h.pair("hairTop", [3.3, N + 11.3, 0.1], [7, N + 14.3, 3.9], strand({ ring: false }), [0, 16, -14]);
    h.pair("hairTop", [3.7, N + 11.1, -0.3], [6.6, N + 13.9, 4.3], strand({ ring: false, lift: 0.1 }), [0, 52, -14]);
    for (const [y0, y1, w, x, t] of [[2.6, 10.8, 1.5, 7.6, 9], [-3.4, 3.2, 1.4, 7.9, 4], [-8.6, -2.6, 1.15, 7.9, 0], [-11, -8, 0.7, 7.8, -4]] as const) h.pair("hairR", [x - w, N + y0, 1.4 - w], [x + w, N + y1, 1.4 + w], strand({ ring: false, tip: y0 < -9 }), [0, 0, t]);
  }),
  // 정수리에 묶은: 바짝 당겨 꼭대기에서 짧게 묶었다
  ...make("topknot", (h) => {
    base(h, 5, 2.4);
    both(h, { at: -3.2, w: 2.2, top: 10.2, tip: 4.6, tilt: -18, out: 0.05, thick: 0.9 });
    both(h, { at: -0.6, w: 2.8, top: 10.2, tip: 4.4, tilt: -14, out: 0.12, thick: 0.9 });
    both(h, { at: 2.2, w: 2.8, top: 10.2, tip: 3.6, tilt: -8, out: 0.08, thick: 0.9 });
    for (const [at, tilt] of [[-4, 10], [-1.4, 4], [1.4, -4], [4, -10]]) clump(h, "B", { at, w: 2.9, top: 10, tip: 3, tilt, out: Math.abs(at) < 3 ? 0.2 : 0, thick: 0.9 });
    h.add("hairTop", [-1.5, N + 11.4, 1], [1.5, N + 13, 4], mat3(D.accent));
    h.add("hairTop", [-1.9, N + 12.8, 0.7], [1.9, N + 15.2, 4.3], strand({ ring: false }), [0, 20, 0]);
    for (const [x, z, dx, dz] of [[-0.8, 2, -2.6, 0.6], [0.9, 2.2, 2.8, 1.4], [0, 3, 0.4, 5.6]]) spike(h, "hairTop", [[x, N + 14.6, z], [dx, N + 16.4, dz], [dx * 1.6, N + 16.2, dz * 1.2]], 1.6);
  }),
  // 옆으로 땋은: 한쪽 어깨 앞으로 굵게 땋아 내렸다
  ...make("sidebraid", (h) => {
    base(h, 3.8, 0.8);
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: 0.4, tilt: 2, out: 0.2 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 1.8, tilt: -6, out: 0.35 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 1, tilt: -4, out: 0.3 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 0.8, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 18], [-1.6, 17], [1.4, 14], [4.2, 8]]) clump(h, "B", { at, w: 3.2, top: 10, tip: 0.6, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    plait(h, ["hairR", "hairR"], 6, N + 0.8, -2.3, 6, 1.8);
    h.add("hairR", [5.1, N - 11, -3.2], [6.9, N - 10, -1.4], mat3(D.accent));
    h.add("hairR", [5.3, N - 12.9, -3], [6.7, N - 10.8, -1.6], strand({ tip: true }));
  }),
  // 굵게 꼰: 여러 줄을 굵게 꼬아 늘어뜨렸다
  ...make("dread", (h) => {
    base(h, 4.6, 2);
    h.ear = { R: [-4, 0], L: [-4, 0] };
    const rope = (bone: string, x: number, z: number, y0: number, y1: number, i: number) => {
      const n = 3, d = (y0 - y1) / n;
      for (let k = 0; k < n; k++) h.add(bone, [x - 0.85, N + y0 - d * (k + 1) - 0.2, z - 0.85], [x + 0.85, N + y0 - d * k, z + 0.85], strand({ ring: false, lift: (i + k) % 2 ? 0.1 : -0.08, tip: k === n - 1 }), [0, (i * 31 + k * 40) % 90, 0]);
      if (i % 3 === 0) h.add(bone, [x - 1, N + y1 + 1.4, z - 1], [x + 1, N + y1 + 2.6, z + 1], mat3(D.accent), [0, (i * 31) % 90, 0]);
    };
    for (const s of [1, -1]) [[-3.6, -1.6], [-1.4, -3], [0.9, -2.4], [3.2, -3.4]].forEach(([z, y], i) => rope(s > 0 ? "hairR" : "hairL", s * 6.5, z, 9.4, y, i + (s > 0 ? 0 : 5)));
    [[-4.6, -4.2], [-2.7, -5.8], [-0.8, -5], [1.1, -6.2], [3, -5.2], [4.8, -4]].forEach(([x, y], i) => rope("hairBack", x, 5.7, 9, y, i + 2));
    for (const [x, z] of [[-3.4, -2.6], [0, -3.2], [3.4, -2.4], [-3.6, 1.6], [0.2, 1.4], [3.6, 2]]) h.bar("hairTop", [x * 0.4, N + 11.6, z * 0.4 + 0.6], [x * 1.3, N + 11.2, z * 1.4], 1.8, 1.6, strand({ ring: false }));
  }),
  // 가볍게 친: 귀가 드러나는 짧은 머리에 끝만 흩날린다
  ...make("pixie", (h) => {
    base(h, 5.6, 2.8);
    both(h, { at: -3.8, w: 1.8, top: 10.2, tip: 2.4, tilt: 5, out: 0.1, taper: 0.45 });
    both(h, { at: -1.6, w: 2.6, top: 10.2, tip: 5.4, tilt: -16, out: 0.3, taper: 0.5 });
    both(h, { at: 1.2, w: 2.8, top: 10.2, tip: 4.2, tilt: -18, out: 0.3, taper: 0.5 });
    both(h, { at: 3.9, w: 2.5, top: 10, tip: 2.8, tilt: -14, out: 0.05, taper: 0.5 });
    for (const [at, tip, tilt, out] of [[-4.2, 2.4, -8, 0], [-2, 1.4, -4, 0.3], [0.2, 2, 2, 0.45], [2.4, 1.2, 5, 0.3], [4.3, 2.4, 9, 0]]) clump(h, "B", { at, w: 2.6, top: 10, tip, tilt, out, taper: 0.45 });
    spike(h, "hairTop", [[1.4, N + 11.6, 0.4], [2.6, N + 13, -1], [2.4, N + 13.2, -2.6]], 1.3);
    spike(h, "hairTop", [[-2.2, N + 11.4, 2.4], [-3.6, N + 12.4, 4]], 1.4);
  }),
  // 바가지: 귀 높이에서 둥글고 가지런히 잘랐다
  ...make("bowl", (h) => {
    base(h, 5, 3.2);
    for (const [at, w, out] of [[-3.9, 2.6, 0.3], [-1.4, 3, 0.55], [1.4, 3, 0.55], [4, 2.7, 0.3]]) both(h, { at, w, top: 10.3, tip: 3.4, out, taper: 0.97 });
    for (const [at, out] of [[-4.4, 0.2], [-2.2, 0.5], [0, 0.65], [2.2, 0.5], [4.4, 0.2]]) clump(h, "B", { at, w: 2.7, top: 10.2, tip: 3.2, out, taper: 0.97 });
    h.add("head", [-5.4, N + 1.6, 2.6], [5.4, N + 3.6, 4.9], strand({ lift: -0.25 }));
  }),
  // 헝클어진: 자다 일어난 것처럼 사방으로 뻗쳤다
  ...make("messy", (h) => {
    base(h, 4.8, 1.8);
    both(h, { at: -3.4, w: 2.4, top: 10.2, tip: 2, tilt: 10, out: 0.15, taper: 0.5 });
    both(h, { at: -1, w: 2.7, top: 10.2, tip: 3.6, tilt: -24, out: 0.5, taper: 0.45 });
    both(h, { at: 1.5, w: 2.9, top: 10.2, tip: 1.8, tilt: 14, out: 0.35, taper: 0.5 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 1.2, tilt: -22, out: 0.15, taper: 0.45 });
    for (const [at, tip, tilt, out] of [[-4.2, 0.4, -22, 0.1], [-2.2, 1.6, 14, 0.55], [0, 0, -10, 0.35], [2.2, 1.4, 20, 0.6], [4.2, 0.2, 12, 0.1]]) clump(h, "B", { at, w: 2.7, top: 10, tip, tilt, out, taper: 0.45 });
    for (const [x, z, dx, dy, dz] of [[-3, -1.6, -5.8, 13, -3.4], [2.8, -1.2, 5.6, 13.4, -1.4], [-0.6, 0.6, -1.6, 14.6, 1.6], [-3.4, 3, -6.6, 12, 4.6], [3.2, 3.2, 6.2, 12.4, 5], [0.6, 3.6, 1.6, 13.4, 6.4]]) spike(h, "hairTop", [[x, N + 11, z], [(x + dx) / 2, N + (11.4 + dy) / 2 + 0.4, (z + dz) / 2], [dx, N + dy, dz]], 2);
  }),
  // 딱 붙여 넘긴: 기름을 발라 목덜미까지 빗었다
  ...make("slick", (h) => {
    base(h, 5.2, 1.6);
    for (const [at, tip] of [[-2.8, 5], [0, 3.8], [2.8, 2.6]]) both(h, { at, w: 2.9, top: 10.4, tip, tilt: -40, out: 0.05, thick: 0.8, taper: 0.9 });
    for (const [at, tip, out] of [[-4, 0.6, 0], [-1.4, 0, 0.25], [1.4, 0, 0.4], [4, 0.6, 0.1]]) clump(h, "B", { at, w: 2.9, top: 10.2, tip, out, thick: 0.9, taper: 0.85 });
    for (const [i, x] of [-4, -2, 0, 2, 4].entries()) h.bar("hairTop", [x, N + 10.9, -4.2], [x * 0.94, N + 11.3 + (i % 2) * 0.16, 4.4], 2.1, 1, strand({ lift: i % 2 ? 0.12 : 0 }));
  }),
  // 풍성하게 묶은: 높이 묶은 갈래가 크게 부풀어 허리까지 내려온다
  ...make("bigpony", (h) => {
    base(h, 4.6, 2);
    both(h, { at: -3.8, w: 2, top: 10.2, tip: -0.4, tilt: 3, out: 0.15 });
    both(h, { at: -1.4, w: 2.8, top: 10.2, tip: 4.6, tilt: -24, out: 0.2 });
    both(h, { at: 1.4, w: 3, top: 10.2, tip: 4, tilt: -22, out: 0.3 });
    both(h, { at: 4, w: 2.6, top: 10, tip: 3.2, tilt: -12, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 16], [-1.6, 6], [1.6, -6], [4.2, -16]]) clump(h, "B", { at, w: 3, top: 10, tip: 2.8, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairBack", [-1.8, N + 8.6, 4.9], [1.8, N + 11.2, 7.8], mat3(D.accent), [-20, 0, 0]);
    h.add("hairBack", [-3, N + 4.6, 6.4], [3, N + 11.4, 10.6], strand({ ring: true }), [-16, 0, 0], [0, N + 10, 7]);
    h.add("hairBack", [-3.7, N - 2.6, 6.5], [3.7, N + 6, 11], strand(), [-4, 0, 0], [0, N + 6, 8]);
    h.add("hairEnd", [-3.3, N - 9.4, 6.4], [3.3, N - 1.8, 10.4], strand());
    h.add("hairEnd", [-2, N - 13, 6.8], [2.2, N - 8.8, 9.6], strand({ tip: true }));
    for (const s of [1, -1]) h.add("hairEnd", [s * 3.4 - 0.9, N - 9.8, 7.2], [s * 3.4 + 0.9, N - 0.6, 9.4], strand({ lift: 0.1, tip: true }), [0, 0, s * 5]);
  }),
  // 긴 반묶음: 윗머리만 묶고 나머지는 허리까지 푼다
  ...make("longhalf", (h) => {
    base(h, 3, -0.4);
    both(h, { at: -3.8, w: 2.2, top: 10.2, tip: -5, tilt: 2, out: 0.2 });
    both(h, { at: -1.2, w: 2.8, top: 10.2, tip: 3, tilt: -26, out: 0.5 });
    both(h, { at: 1.4, w: 3, top: 9, tip: -1.6, out: 0.2 });
    both(h, { at: 4.1, w: 2.8, top: 10, tip: -2.8, out: 0.05 });
    h.add("hairBack", [-5.6, N - 4.6, 3.5], [5.6, N + 4, 5.3], strand({ lift: -0.12 }));
    h.add("hairEnd", [-5.2, N - 9.6, 3.6], [5.2, N - 3.8, 5.1], strand({ lift: -0.16 }));
    for (const [at, tip, out] of [[-4.5, -11, 0.2], [-2.2, -12.6, 0.5], [0.1, -11.6, 0.7], [2.4, -12.8, 0.5], [4.6, -11, 0.2]]) clump(h, "B", { bone: "hairBack", at, w: 2.7, top: 8, tip: -4.8, tilt: at * 0.4, out }), clump(h, "B", { bone: "hairEnd", at, w: 2.6, top: -3, tip, tilt: at * 0.4, out: out - 0.1, ring: false });
    h.add("hairBack", [-1.3, N + 6.6, 6], [1.3, N + 8.6, 7.7], mat3(D.accent));
    h.add("hairBack", [-2, N + 0.2, 6.5], [2, N + 6.8, 8.2], strand());
    h.add("hairBack", [-1.2, N - 2.6, 6.7], [1.2, N + 0.6, 7.9], strand({ tip: true }));
  }),
  // 뒤로 뻗친 긴: 굵은 가닥이 갈기처럼 등 뒤로 뻗는다
  ...make("mane", (h) => {
    base(h, 4.4, 0.8);
    both(h, { at: -3.4, w: 2.4, top: 10.2, tip: 0.4, tilt: 4, out: 0.1, taper: 0.45 });
    both(h, { at: -0.8, w: 2.8, top: 10.2, tip: 2.6, tilt: -20, out: 0.45, taper: 0.45 });
    both(h, { at: 1.8, w: 3, top: 10.2, tip: 0, tilt: -22, out: 0.4, taper: 0.45 });
    both(h, { at: 4.2, w: 2.6, top: 10, tip: -3, tilt: -16, out: 0.1, taper: 0.45 });
    h.add("hairBack", [-5, N - 3, 3.5], [5, N + 4, 5.2], strand({ lift: -0.15 }));
    const at = (p: V3, q: V3, u: number): V3 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * 3.14) * 0.6, p[2] + (q[2] - p[2]) * u];
    [[[-3.8, 9, 4.6], [-7.4, 2.4, 8.8]], [[0, 9.8, 4.8], [0.6, 4.6, 10.6]], [[3.8, 9, 4.6], [7.6, 2.8, 8.6]], [[-4, 5, 4.8], [-7, -4.4, 8.2]], [[-1.4, 5.6, 5.2], [-2.4, -5.6, 9.6]], [[1.6, 5.4, 5.2], [2.8, -6.6, 9.2]], [[4, 5, 4.8], [7.2, -4, 7.8]]].forEach(([p, q], i) => {
      const a: V3 = [p[0], N + p[1], p[2]], b: V3 = [q[0], N + q[1], q[2]];
      [0, 1, 2].forEach((k) => h.bar(k < 2 ? "hairBack" : "hairEnd", at(a, b, k / 3), at(a, b, (k + 1) / 3 + 0.04), [3, 2.3, 1.2][k], [2.4, 1.8, 1][k], strand({ ring: false, lift: (i % 2) * 0.1, tip: k === 2 })));
    });
    spike(h, "hairTop", [[-1.8, N + 11.4, 0], [-3.4, N + 13.2, 2.6], [-4, N + 12.8, 4.6]], 2);
    spike(h, "hairTop", [[1.8, N + 11.6, 0.4], [2.8, N + 13.6, 3], [3, N + 13, 5.4]], 2.1);
  }),
  // 짧게 묶은: 목덜미에서 짧은 꼬리로 묶었다
  ...make("shortpony", (h) => {
    base(h, 4.2, 1.4);
    both(h, { at: -3.6, w: 2.2, top: 10.2, tip: 1.2, tilt: 3, out: 0.15, taper: 0.55 });
    both(h, { at: -1.1, w: 2.8, top: 10.2, tip: 3.2, tilt: -18, out: 0.3 });
    both(h, { at: 1.6, w: 3, top: 10.2, tip: 2.2, tilt: -16, out: 0.25 });
    both(h, { at: 4.1, w: 2.6, top: 10, tip: 1.6, tilt: -10, out: 0.05 });
    for (const [at, tilt] of [[-4.2, 14], [-1.6, 6], [1.6, -6], [4.2, -14]]) clump(h, "B", { at, w: 3, top: 10, tip: 1.4, tilt, out: Math.abs(at) < 3 ? 0.3 : 0 });
    h.add("hairBack", [-1.2, N + 1.4, 4.9], [1.2, N + 3.4, 6.9], mat3(D.accent));
    h.add("hairBack", [-1.6, N - 1.6, 6], [1.6, N + 3, 8.2], strand({ ring: false }), [-24, 0, 0], [0, N + 2.6, 6]);
    h.add("hairBack", [-0.9, N - 3.2, 6.6], [1, N - 0.8, 8.4], strand({ tip: true }), [-24, 0, 0], [0, N + 2.6, 6]);
    spike(h, "hairTop", [[-1.4, N + 11.4, 1.6], [-2.6, N + 12.8, 3]], 1.5);
  }),
  // 층진 긴: 정수리부터 등까지 층을 내어 바깥으로 흩날린다
  ...make("shag", (h) => {
    base(h, 3.4, 0);
    both(h, { at: -3.6, w: 2.4, top: 10.2, tip: -2.4, tilt: 6, out: 0.2, taper: 0.5 });
    both(h, { at: -1, w: 2.8, top: 10.4, tip: 3.2, tilt: -12, out: 0.65, taper: 0.5 });
    both(h, { at: 1.8, w: 2.9, top: 9.4, tip: -1, tilt: -9, out: 0.35, taper: 0.5 });
    both(h, { at: 4.2, w: 2.6, top: 10, tip: -3.4, tilt: -6, out: 0.1, taper: 0.5 });
    h.add("hairBack", [-5.4, N - 4, 3.5], [5.4, N + 4, 5.2], strand({ lift: -0.14 }));
    h.add("hairEnd", [-4.8, N - 7.8, 3.6], [4.8, N - 3.2, 5], strand({ lift: -0.18 }));
    for (const [at, tip, tilt, out] of [[-4.4, 3.6, -10, 0.7], [-1.6, 2.4, -4, 1.1], [1.4, 3, 5, 1], [4.2, 3.8, 11, 0.7]]) clump(h, "B", { at, w: 3.1, top: 10.4, tip, tilt, out, taper: 0.5 });
    for (const [at, tip, tilt, out] of [[-4.3, -5, -9, 0.2], [-2.1, -6.4, -4, 0.45], [0.2, -5.4, 1, 0.6], [2.4, -6.8, 5, 0.45], [4.4, -4.8, 10, 0.2]]) clump(h, "B", { bone: "hairBack", at, w: 2.8, top: 6, tip, tilt, out, taper: 0.5, ring: false });
    for (const [at, tip, tilt] of [[-3.4, -10.4, -7], [-0.8, -11.6, -2], [1.8, -10.8, 4], [4, -9.8, 9]]) clump(h, "B", { bone: "hairEnd", at, w: 2.6, top: -3.4, tip, tilt, out: 0.15, taper: 0.45, ring: false });
  }),
  // 층을 낸 긴 생머리: 뺨 옆은 가지런히 자르고 뒤는 허리까지 곧게 내린다
  ...make("princess", (h) => {
    base(h, 3, -0.5);
    both(h, { at: -4, w: 2.3, top: 10.3, tip: 0.6, out: 0.75, taper: 0.98 });
    both(h, { at: -1.4, w: 2.9, top: 10.2, tip: -3.4, out: 0.3, taper: 0.95 });
    both(h, { at: 1.5, w: 3, top: 10.2, tip: -3.6, out: 0.4, taper: 0.95 });
    both(h, { at: 4.2, w: 2.7, top: 10, tip: -3.8, out: 0.1, taper: 0.95 });
    h.add("hairBack", [-5.8, N - 5, 3.6], [5.8, N + 4.5, 5.5], strand({ lift: -0.1 }));
    h.add("hairEnd", [-5.6, N - 12.4, 3.7], [5.6, N - 4, 5.4], strand({ lift: -0.12 }));
    for (const [at, out] of [[-4.6, 0.2], [-2.3, 0.5], [0, 0.7], [2.3, 0.5], [4.6, 0.2]]) clump(h, "B", { bone: "hairBack", at, w: 2.7, top: 10, tip: -5, out, taper: 0.98 }), clump(h, "B", { bone: "hairEnd", at, w: 2.6, top: -3.4, tip: -12.8, out: out - 0.1, taper: 0.98, ring: false });
  }),
  // ---- 54판에 더한 앞머리
  // 옆만 긴: 이마는 가지런히, 양 끝은 턱까지 똑바로 내렸다
  ...make("hime", (h) => { fringe(h, 2.2, 0.98, [[2.7, 6, 0, 0.3], [0.5, 6.1, 0, 0.42], [-1.7, 6, 0, 0.36]]); fringe(h, 1.9, 0.97, [[4.9, 0.8, 0, 0.1], [-4.6, 0.8, 0, 0.1]]); }),
  // 엇갈린: 두 갈래가 이마 위에서 겹친다
  ...make("cross", (h) => fringe(h, 2.7, 0.55, [[4.7, 3.8, 5, 0], [3, 5.6, -22, 0.35], [0.9, 6.2, -30, 0.95], [-1, 6, 28, 0.6], [-3, 5.4, 20, 0.3], [-4.8, 3.8, -5, 0]])),
  // 위로 세운: 이마를 드러내고 앞을 세웠다
  ...make("rise", (h) => {
    for (const [i, x] of [-4, -2, 0, 2, 4].entries()) for (const [k, y0, y1, z0, z1, w] of [[0, 9.4, 12.4, -5, -5.4, 2.5], [1, 12, 14.6 - Math.abs(x) * 0.25 + (i % 2) * 0.5, -5.3, -4, 1.7]] as const) h.front.bar("hairTop", [x, N + y0, z0], [x * (1.04 + k * 0.1), N + y1, z1], w, w * 0.8, strand({ lift: i % 2 ? 0.1 : 0, ring: false }));
    clump(h, "F", { at: 5, w: 1.6, top: 10.2, tip: 5.4, tilt: 3 }), clump(h, "F", { at: -5, w: 1.6, top: 10.2, tip: 5.4, tilt: -3 });
  }),
  // 아주 짧은: 이마 위쪽에서 가지런히 잘랐다
  ...make("mini", (h) => fringe(h, 2.1, 0.96, [[4.6, 7.9, 0, 0], [2.5, 8.1, 0, 0.25], [0.4, 8, 0, 0.35], [-1.7, 8.1, 0, 0.3], [-3.8, 7.9, 0, 0.15], [-5, 6, 0, 0]])),
  // 부푼: 둥글게 부풀려 이마를 덮었다
  ...make("fluffy", (h) => { fringe(h, 3, 0.86, [[4.4, 4.8, 6, 0.1], [1.9, 5.5, 10, 0.55], [-0.8, 5.3, -4, 0.8], [-3.2, 5.6, -10, 0.45], [-4.9, 4.6, -5, 0.05]]); fringe(h, 2.8, 0.8, [[3, 7.6, 14, 1.15], [0.4, 7.4, 4, 1.4], [-2.4, 7.6, -12, 1.08]]); }),
  // 한쪽으로 긴: 한쪽은 짧고 반대쪽은 턱까지 내려온다
  ...make("oneside", (h) => fringe(h, 2.7, 0.7, [[4.8, 6.6, 4, 0], [2.8, 7, -14, 0.3], [0.6, 6.4, -22, 0.6], [-1.6, 4.6, -16, 0.42], [-3.4, 1.4, -6, 0.3], [-4.9, -1.2, -2, 0.1]])),
  // 갈라진: 좁은 가닥이 세 곳에서 갈라진다
  ...make("split", (h) => fringe(h, 2, 0.4, [[4.9, 3.6, 4, 0], [3.4, 5, 12, 0.25], [1.8, 5.8, -10, 0.45], [0.2, 4.6, 6, 0.58], [-1.6, 5.8, -8, 0.4], [-3.2, 5, -14, 0.28], [-4.9, 3.6, -4, 0]])),
  // 축 처진: 물에 젖은 듯 무겁게 눈가까지 내려온다
  ...make("wet", (h) => fringe(h, 2.4, 0.6, [[4.8, 1.8, 0, 0], [2.8, 3.4, 3, 0.3], [0.7, 5, 4, 0.5], [-1.4, 4.8, -4, 0.42], [-3.3, 3.2, -3, 0.26], [-4.9, 1.8, 0, 0]])),
];
/** 옆머리: 앞머리와 뒷머리 사이에서 귀 앞으로 내려온다. 어떤 머리와도 함께 고르므로 가장 바깥에 둔다. */
const lock = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h: Hand = { ...sculpt(), front: sculpt() };
  fn(h);
  return { name: `lock-${name}`, bones, boxes: h.boxes, anims: [], density: 2 };
};
const fall = (h: Hand, l: [number, number, number, number, number?, number?][]) => l.forEach(([at, w, top, tip, tilt = 0, out = 1.05]) => both(h, { bone: "hairR", at, w, top, tip, tilt, out, thick: 1.1, ring: false, taper: 0.6 }));
export const locks: ModelDef[] = [
  lock("long", (h) => fall(h, [[-4, 1.9, 9.4, 1.4, 0], [-4, 1.7, 1.8, -7.4, -2]])),
  lock("short", (h) => fall(h, [[-4, 2, 9.4, 1.2, -6]])),
  lock("braid", (h) => { fall(h, [[-3.8, 1.9, 9.4, 3, 0]]); for (const s of [1, -1]) plait(h, s > 0 ? ["hairR", "hairR"] : ["hairL", "hairL"], s * 7, N + 2.6, -3.8, 5, 1.05), h.add(s > 0 ? "hairR" : "hairL", [s * 7 - 0.7, N - 7.6, -4.5], [s * 7 + 0.7, N - 6.6, -3.1], mat3(D.accent)); }),
  lock("curl", (h) => { fall(h, [[-3.8, 1.9, 9.4, 4, 0]]); [1.35, 1.45, 1.3, 1.05].forEach((r, i) => h.pair("hairR", [7 - r, N + 2.8 - i * 2 - 1.1, -3.8 - r], [7 + r, N + 2.8 - i * 2 + 1.1, -3.8 + r], strand({ ring: false, lift: i % 2 ? 0.12 : -0.05 }), [0, 20 + i * 28, i % 2 ? 9 : -8])); }),
  lock("wavy", (h) => fall(h, [[-4.2, 2, 9.4, 4.6, 6], [-3.6, 2, 5, 0, -12, 1.3], [-4.2, 1.8, 0.6, -5, 10, 1.15]])),
  lock("thick", (h) => fall(h, [[-3.6, 2.9, 9.6, 0.6, 0, 1.1], [-3.6, 2.6, 1, -4.6, -4, 1.2]])),
  lock("tied", (h) => { fall(h, [[-4, 1.9, 9.4, -0.6, 0], [-4, 1.6, -1.2, -7.6, 0]]); h.pair("hairR", [6.2, N - 1.5, -5], [7.9, N - 0.4, -3], mat3(D.accent)), h.pair("hairR", [6.2, N - 3.9, -5.02], [7.88, N - 3, -3.02], mat3(D.accent)); }),
  lock("bead", (h) => { fall(h, [[-4, 1.5, 9.4, -5.4, 0]]); for (const [i, y] of [3.4, 0.4, -2.6].entries()) h.pair("hairR", [6.1, N + y, -5], [8, N + y + 1.3, -3], i === 1 ? mat3(D.trim) : mat3(D.accent), [0, 45, 0]); }),
];
export const hairs = made.filter((m) => m.name.startsWith("hair-")), bangs = made.filter((m) => m.name.startsWith("bang-"));
