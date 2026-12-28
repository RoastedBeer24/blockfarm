// 머리 모양. 머리통을 빈틈없이 덮는 바탕 위에, 끝이 가늘어지는 가닥(clump)을 겹쳐 만든다.
// 규칙: 관자놀이와 뒤통수에 맨살이 보이지 않는다. 가닥은 정수리에서 흘러내린다. 끝은 뭉툭하게 자르지 않고 좁힌다.
// 정수리에서 튀어나온 것은 hairTop에 달아 모자를 쓰면 숨긴다.

import { D, hash, on, type Paint, pick, sculpt } from "../kit";
import type { ModelDef, Texel, V3 } from "../types";
import { bones, N } from "./rig";

type Hand = ReturnType<typeof sculpt>;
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

type Side = "F" | "B" | "R" | "L";
interface Clump { at: number; w: number; top: number; tip: number; tilt?: number; out?: number; thick?: number; lift?: number; ring?: boolean; bone?: string; taper?: number }
/** 가닥 하나: 넓은 몸통에 좁은 끝을 잇는다. at은 면을 따라간 자리(앞뒤는 x, 옆은 z), tilt는 끝이 쏠리는 각도, out은 머리에서 뜬 정도. */
function clump(h: Hand, side: Side, c: Clump): void {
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

const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  return { name: `hair-${name}`, bones, boxes: h.boxes, anims: [], density: 2 };
};

export const hairs: ModelDef[] = [
  // 덥수룩한 짧은 머리: 옆으로 넘긴 앞머리와 삐친 뒷머리
  make("short", (h) => {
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
  make("bob", (h) => {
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
  make("twin", (h) => {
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
  make("long", (h) => {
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
];
