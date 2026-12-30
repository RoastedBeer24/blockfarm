// 종족의 부품: 뿔, 꼬리, 엄니와 비늘과 빛의 무늬, 귀. 뿔과 엄니는 horn, 비늘과 무늬는 scale 채널로 물들인다.
// 티플링은 매끈하게 휜 뿔과 가는 꼬리, 용인은 마디가 진 각진 뿔과 굵은 꼬리다. 둘이 한눈에 달라 보여야 한다.
import { cel, D, hash, mat, on, type Paint, pick, sculpt } from "../kit";
import type { ModelDef, V3 } from "../types";
import { bones, HIP, N } from "./rig";

type Hand = ReturnType<typeof sculpt>;
const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  return { name, bones, boxes: h.boxes, anims: [], density: 2 };
};
/** 점을 잇는 막대. 끝으로 갈수록 w0에서 w1로 가늘어진다. 이음새가 벌어지지 않게 조금씩 겹친다. */
const chain = (h: Hand, bone: string, pts: V3[], w0: number, w1: number, paint: Paint, flat = 1): void => pts.slice(1).forEach((q, i) => {
  const p = pts[i], k = i / Math.max(1, pts.length - 2), w = w0 + (w1 - w0) * k, l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), e = i < pts.length - 2 ? (w * 0.3) / l : 0;
  h.bar(bone, p, [0, 1, 2].map((n) => q[n] + (q[n] - p[n]) * e) as V3, w, w * flat, paint);
});
const sides = (f: (s: number) => void): void => [1, -1].forEach(f);
const at = (s: number, pts: V3[]): V3[] => pts.map(([x, y, z]) => [x * s, N + y, z]);
/** 매끈한 뿔: 옅은 줄이 몇 가닥 돈다. */
const smooth: Paint = (t) => pick(D.horn, cel(t, { low: 0.4 }) - (hash(Math.floor(t.fz * 7), t.box.from[1]) < 0.22 ? 0.25 : 0));
/** 마디가 진 뿔: 고른 간격으로 짙은 띠를 두른다. */
const ringed: Paint = (t) => { const l = t.box.to[2] - t.box.from[2]; return pick(D.horn, (t.fz * l) % 1.5 < 0.5 ? 0.25 : cel(t, { low: 0.3, lift: 0.05 })); };
const ivory = mat(D.horn, { lift: 0.25 });
/** 비늘: 엇갈린 줄. 배 쪽은 밝다. */
const scaled: Paint = (t) => {
  const p = on(t), row = Math.floor(p.v * 1.4 + t.fz * 6), odd = (Math.floor(p.u * 1.4) + row) % 2;
  return pick(D.scale, t.ny < -0.5 ? 0.75 : cel(t) - (odd ? 0.25 : 0));
};
const skin: Paint = (t) => pick(D.skin, cel(t));

export const ears: ModelDef[] = [
  // 하플링: 옆으로 솟은 둥근 귀
  make("ear-round", (h) => { h.pair("head", [5.6, N + 2.8, -0.6], [6.9, N + 5.8, 0.6], skin), h.pair("head", [6.7, N + 3.4, -0.5], [7.6, N + 5.4, 0.7], skin), h.pair("head", [6, N + 3.5, -0.8], [6.9, N + 5.1, -0.5], () => D.skin[1]); }),
  // 하프엘프: 짧고 뾰족한 귀
  make("ear-half", (h) => sides((s) => {
    h.bar("head", [s * 5.7, N + 4.2, 0], [s * 7, N + 5, 0.5], 0.9, 2.3, skin);
    h.bar("head", [s * 6.8, N + 4.9, 0.45], [s * 8.1, N + 6.1, 1], 0.7, 1.2, skin);
  })),
  // 노움: 크고 둥근 귀
  make("ear-gnome", (h) => {
    const inner: Paint = (t) => (t.nz < -0.5 && on(t).side > 0.45 && on(t).top > 0.6 && on(t).low > 0.6 ? D.skin[1] : skin(t));
    h.pair("head", [5.6, N + 2.4, -0.7], [7.3, N + 6.4, 0.9], inner);
    h.pair("head", [7.1, N + 3.2, -0.5], [8.6, N + 7.1, 1.1], inner);
    h.pair("head", [8.4, N + 4.4, -0.2], [9.5, N + 7.7, 1.2], skin);
  }),
];
/** 머리 위에 뜬 빛의 고리: 여덟 모로 두른다. */
const halo = (h: Hand, r: number, y: number, w: number, paint: Paint): void => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, b = a + Math.PI / 4, k = 1.03; h.bar("head", [Math.cos(a) * r * k, N + y, Math.sin(a) * r * k], [Math.cos(b) * r * k, N + y, Math.sin(b) * r * k], w, 0.7, paint); } };
export const horns: ModelDef[] = [
  // ---- 아시마르: 빛의 고리와, 귀 위의 작은 날개
  make("horn-halo", (h) => halo(h, 4.6, 15.6, 0.9, (t) => D.scale[t.ny > 0.5 ? 4 : 3])),
  make("horn-wing", (h) => sides((s) => { for (const [y, l, z] of [[8.2, 4.6, 0.4], [7, 3.8, 0.7], [5.9, 2.8, 0.9]] as const) h.bar("head", [s * 5.8, N + y, z - 1], [s * (6.6 + l * 0.35), N + y + l * 0.55, z + l * 0.75], 0.6, 1.3, mat(D.trim, { lift: y > 8 ? 0 : -0.1 })); })),
  // ---- 티플링
  make("horn-sweep", (h) => sides((s) => chain(h, "head", at(s, [[3.3, 9.2, -3.6], [4.3, 12.5, -3.4], [5.1, 14.5, -1.4], [5.4, 15.2, 1.4], [5.2, 14.9, 3.4]]), 2.1, 0.9, smooth))),
  make("horn-curl", (h) => sides((s) => chain(h, "head", at(s, [[4.4, 9.6, -2.6], [7.4, 11.1, -1.6], [8.7, 9.8, 0.8], [8.6, 7.2, 1.5], [8.4, 5.5, -0.3], [8.5, 6, -2.3]]), 2.3, 1, smooth))),
  make("horn-short", (h) => sides((s) => chain(h, "head", at(s, [[3.4, 9.2, -3.7], [4.3, 12.3, -4], [4.2, 14.2, -4.9]]), 1.8, 1, smooth))),
  // ---- 용인
  make("horn-straight", (h) => sides((s) => chain(h, "head", at(s, [[4, 9.2, -1.8], [5.5, 12.4, 0.6], [6.7, 14.4, 3.8], [7.1, 15.4, 6.6]]), 2.3, 1, ringed))),
  make("horn-branch", (h) => sides((s) => {
    chain(h, "head", at(s, [[3.6, 9.4, -1.6], [5, 13, -0.6], [6.2, 15.8, 1], [6.4, 17.4, 2.6]]), 1.9, 0.9, ringed);
    h.bar("head", [s * 4.9, N + 12.9, -0.7], [s * 7.1, N + 14, -2.4], 1.2, 1.2, ringed);
    h.bar("head", [s * 6.1, N + 15.5, 0.9], [s * 8, N + 16.6, 0.4], 0.95, 0.95, ringed);
  })),
  make("horn-double", (h) => sides((s) => {
    chain(h, "head", at(s, [[4.2, 9.4, -1.2], [5.8, 12.2, 1.4], [6.8, 13.6, 4.4]]), 2.1, 1.1, ringed);
    chain(h, "head", at(s, [[5.2, 7.2, -0.4], [7.6, 8.4, 1.6], [8.6, 8.8, 4]]), 1.5, 0.9, ringed);
  })),
];
const TAIL: V3[] = [[0, HIP - 0.6, 1.2], [0, HIP - 2.8, 3.9], [0, HIP - 5, 5.4]], END: V3[] = [[0, HIP - 5, 5.4], [0, HIP - 6.1, 7.4], [0, HIP - 5.4, 9.6], [0, HIP - 3.2, 10.9]];
export const tails: ModelDef[] = [
  // 티플링: 살빛의 가는 꼬리. 끝이 뾰족한 잎 모양이다
  make("tail-spade", (h) => {
    chain(h, "tail", TAIL, 1.3, 1.1, skin), chain(h, "tailEnd", END, 1, 0.8, skin);
    h.bar("tailEnd", [0, HIP - 3.6, 10.7], [0, HIP - 1.8, 11.6], 3.1, 0.8, mat(D.skin, { lift: -0.2 }));
    h.bar("tailEnd", [0, HIP - 2.2, 11.4], [0, HIP - 0.3, 12.3], 1.7, 0.7, mat(D.skin, { lift: -0.2 }));
  }),
  make("tail-tuft", (h) => {
    const fur: Paint = (t) => pick(D.hair, cel(t) - (Math.floor(on(t).u * 2) % 2 ? 0.25 : 0));
    chain(h, "tail", TAIL, 1.3, 1.1, skin), chain(h, "tailEnd", END, 1, 0.8, skin);
    h.bar("tailEnd", [0, HIP - 4, 10.4], [0, HIP - 1.6, 11.8], 1.9, 1.9, fur);
    h.bar("tailEnd", [0, HIP - 2, 11.5], [0, HIP - 0.4, 12.5], 1.1, 1.1, fur);
  }),
  // 용인: 비늘 덮인 굵은 꼬리
  make("tail-scale", (h) => (chain(h, "tail", TAIL, 3.3, 2.7, scaled, 0.9), chain(h, "tailEnd", END, 2.3, 1.1, scaled, 0.9))),
  make("tail-spike", (h) => {
    chain(h, "tail", TAIL, 3.3, 2.7, scaled, 0.9), chain(h, "tailEnd", END, 2.3, 1.1, scaled, 0.9);
    // 등줄기를 따라 난 돌기
    for (const [bone, y, z, l] of [["tail", 7.6, 3.6, 1.7], ["tail", 5.6, 5.4, 1.6], ["tailEnd", 4.4, 7.2, 1.4], ["tailEnd", 5, 9.2, 1.2], ["tailEnd", 6.6, 10.4, 1]] as const) h.bar(bone, [0, y, z], [0, y + l, z + l * 0.25], 0.7, 1.1, ringed);
  }),
];
/** 뺨의 비늘: 광대에서 턱 옆으로 엇갈려 내려온다. 눈과 입 둘레는 비운다. */
const cheeks = (h: Hand): void => {
  const one: Paint = (t) => pick(D.scale, on(t).low < 0.4 ? 0.25 : on(t).top < 0.4 ? 0.75 : 0.5);
  for (const [x, y] of [[4.75, 4.1], [4.2, 3], [4.95, 2.9], [4.5, 1.95], [3.75, 1.9]] as const) h.pair("head", [x, N + y, -5.32], [Math.min(5.53, x + 0.62), N + y + 0.8, -5.08], one);
  for (const [y, z] of [[5.2, -4.8], [5.2, -3.6], [4.2, -4.2], [4.2, -3], [3.2, -4.8], [3.2, -3.6], [2.3, -4.2]] as const) h.pair("head", [5.42, N + y, z], [5.68, N + y + 0.8, z + 0.9], one);
};
/** 팔의 비늘: 아래팔의 바깥쪽을 덮는다. */
const plates = (h: Hand): void => { for (const [y, z, w] of [[12.2, -0.9, 1.1], [11.3, -0.3, 1.3], [10.4, -1, 1.2], [12.1, 0.35, 0.8]] as const) h.pair("foreR", [5.05, y, z], [5.36, y + 0.85, z + w], (t) => pick(D.scale, on(t).low < 0.5 ? 0.25 : 0.5)); };
/** 빛의 무늬: 가는 줄. 눈처럼 보이는 점은 두지 않는다. */
const line: Paint = () => D.scale[2];
const rays = (h: Hand): void => {
  // 눈 밑에서 뺨으로 내려오는 줄과, 이마의 빛살
  h.pair("head", [2, N + 1.3, -5.3], [2.5, N + 2.5, -5.08], line), h.pair("head", [3, N + 1.7, -5.3], [3.5, N + 2.5, -5.08], line);
  h.add("head", [-0.25, N + 6.2, -5.3], [0.25, N + 8.4, -5.08], line), h.pair("head", [0.75, N + 6.8, -5.3], [1.25, N + 8, -5.08], line);
};
/** 엄니: 아랫입술 양 끝에서 위로 솟는다. */
const TUSK = (h: Hand, big: number): void => { h.pair("head", [1.05, N + 0.85, -5.6], [1.65 + big * 0.2, N + 1.7, -5.1], ivory), h.pair("head", [1.12, N + 1.6, -5.54], [1.58 + big * 0.12, N + 2.15 + big * 0.85, -5.14], ivory); };
/** 코. 살빛이고 끝은 조금 붉다. */
const nose = (h: Hand, w: number, y: number, l: number, high: number): void => h.add("head", [-w / 2, N + y, -5.1 - l], [w / 2, N + y + high, -5.08], (t) => (t.nz < -0.5 ? (t.y < N + y + high * 0.6 ? D.skin[1] : D.skin[2]) : skin(t)));
/** 발등과 발목의 털. */
const FUR: Paint = (t) => pick(D.hair, cel(t) - ((Math.floor(t.x * 2) + Math.floor(t.y * 2) * 2 + Math.floor(t.z * 2)) % 3 === 0 ? 0.25 : 0));
export const signs: ModelDef[] = [
  make("sign-tusk", (h) => TUSK(h, 0)), make("sign-tusks", (h) => TUSK(h, 1)),
  make("sign-scale", cheeks), make("sign-scales", (h) => (cheeks(h), plates(h))),
  make("sign-nose", (h) => nose(h, 1.9, 2.1, 0.95, 1.5)), make("sign-longnose", (h) => (nose(h, 1.1, 2.3, 0.8, 1.2), nose(h, 0.8, 2.35, 1.6, 0.8))),
  make("sign-feet", (h) => { h.pair("shinR", [0.2, 0.9, -2.1], [2.9, 1.75, -0.9], FUR), h.pair("shinR", [0.15, 1.3, -1.4], [2.95, 2.9, 1.4], FUR); }),
  make("sign-glow", rays), make("sign-glows", (h) => (rays(h), h.pair("foreR", [5.04, 10.2, -0.25], [5.3, 13, 0.25], line), h.pair("foreR", [5.04, 11.4, -0.9], [5.31, 11.9, 0.9], line))),
];
export const kin = [ears, horns, signs, tails];
