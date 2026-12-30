// 나중에 늘린 입을 것: 손과 팔, 허리, 목, 등, 그리고 옷과 신발. 손질법은 wear.ts와 같다.
// 허리와 손은 어떤 윗옷 위에도 걸치므로, 가장 두꺼운 옷(반폭 3.9, 앞뒤 2.7)보다 바깥에 둔다.

import { cel, cloth, D, flat, from, hash, mat, on, type Paint, pick, sculpt, wood } from "../kit";
import type { ModelDef } from "../types";
import { bones, HIP, N } from "./rig";
import { whiskers } from "./wear";

type Hand = ReturnType<typeof sculpt>;
type Trio = [number, number, number];
const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  return { name, bones, boxes: h.boxes, anims: [], density: 2 };
};
/** 오른쪽에 그린 것을 왼쪽으로 옮긴다. 꾸미는 화면에서 잘 보이는 쪽이다. */
const left = (name: string, fn: (h: Hand) => void): ModelDef => {
  const m = make(name, fn);
  for (const b of m.boxes) {
    [b.from[0], b.to[0]] = [-b.to[0], -b.from[0]];
    if (b.rot) b.rot = [b.rot[0], -b.rot[1], -b.rot[2]];
    if (b.pivot) b.pivot = [-b.pivot[0], b.pivot[1], b.pivot[2]];
  }
  return m;
};
const top = cloth(D.top), trim = cloth(D.trim), bottom = cloth(D.bottom), accent = mat(D.accent), shoe = mat(D.shoe), glove = mat(D.glove), belt = mat(D.belt);
const dark = from("#3b3550"), steel = from("#b9cbe0"), gold = from("#f4c24a"), brown = from("#8a5a3c"), sole = flat(dark[1]);
/** 끝단 한 줄을 다른 색으로. */
const hem = (body: Paint, edge: Paint, h = 0.5): Paint => (t) => (on(t).n !== 1 && on(t).low < h ? edge(t) : body(t));
/** 손을 덮는 것: 손등과 엄지. */
const mitt = (h: Hand, paint: Paint) => {
  h.pair("foreR", [2.82, 8.28, -1.33], [5.38, 10.35, 1.33], paint);
  h.pair("foreR", [2.48, 8.8, -1.62], [3.6, 10.3, -0.5], paint);
};
/** 허리를 두르는 띠. lo와 hi는 골반에서 잰 높이. */
const girdle = (h: Hand, lo: number, hi: number, paint: Paint, fat = 0) => h.add("body", [-4.02 - fat, HIP + lo, -2.82 - fat], [4.02 + fat, HIP + hi, 2.82 + fat], paint);

export const more: ModelDef[] = [
  // ---- 머리 장식: 어떤 머리에나 단다. 머리의 부피에 맞춰 바깥으로 밀린다 (render/fit.ts)
  make("pin-ribbon", (h) => {
    const silk = cloth(D.accent, { fold: 0.25 });
    h.pair("head", [0.5, N + 6.6, 6.2], [4.8, N + 10.4, 7.4], silk, [0, 0, 16], [0.5, N + 8.4, 6.8]);
    h.add("head", [-1, N + 7.2, 6.1], [1, N + 9.4, 7.8], mat(D.accent, { lift: 0.2 }));
    h.pair("head", [0.4, N + 1.2, 6.4], [2.4, N + 7.8, 7.1], silk, [0, 0, 12], [0.8, N + 7.6, 6.8]);
  }),
  // 여기부터 다섯은 앞을 보고 단다: 정면과 비스듬한 쪽에서 제 모양이 보인다
  left("pin-bow", (h) => {
    const silk = cloth(D.accent, { fold: 0.25 });
    for (const s of [-1, 1]) h.add("head", [4.4 + s * 1.5 - 1.2, N + 7.8, -7.1], [4.4 + s * 1.5 + 1.2, N + 10, -6.2], silk, [0, 0, s * 20], [4.4, N + 8.9, -6.6]);
    for (const s of [-1, 1]) h.add("head", [4.4 + s * 0.8 - 0.55, N + 5.4, -6.9], [4.4 + s * 0.8 + 0.55, N + 8.4, -6.3], silk, [0, 0, s * 12], [4.4, N + 8.6, -6.6]);
    h.add("head", [3.7, N + 8.1, -7.5], [5.1, N + 9.6, -6.25], mat(D.accent, { lift: 0.22 }));
  }),
  left("pin-clip", (h) => {
    h.add("head", [2.9, N + 8.2, -6.9], [6, N + 9, -6.2], mat(D.accent), [0, 0, -14]), h.add("head", [2.9, N + 6.8, -6.88], [6, N + 7.6, -6.2], mat(D.accent, { lift: 0.18 }), [0, 0, 14]);
  }),
  left("pin-flower", (h) => {
    // 꽃잎 다섯이 가운데를 둘러 벌어지고, 노란 수술이 앞으로 나온다
    for (let i = 0; i < 5; i++) h.add("head", [3.62, N + 9.3, -7 - (i % 2) * 0.12], [5.18, N + 11, -6.3 - (i % 2) * 0.05], (t) => pick(D.accent, on(t).top < 0.5 ? 0.8 : on(t).low < 0.5 ? 0.3 : 0.6), [0, 0, i * 72 + 18], [4.4, N + 8.7, -6.6]);
    h.add("head", [3.75, N + 8.05, -7.6], [5.05, N + 9.35, -6.35], mat(gold), [0, 0, 18]);
    for (const [r, z] of [[-122, -6.62], [-58, -6.7]]) h.add("head", [3.95, N + 9.9, z], [4.85, N + 12, z + 0.4], mat(from("#63b257"), { lift: 0.05 }), [0, 0, r], [4.4, N + 8.7, -6.5]);
  }),
  left("pin-feather", (h) => {
    const plume: Paint = (t) => (Math.abs(on(t).u - on(t).w / 2) < 0.3 ? D.trim[2] : cloth(D.accent)(t));
    h.add("head", [6.5, N + 7.4, 0.2], [7.1, N + 14, 2], plume, [-24, 0, -8], [6.8, N + 7.6, 1]), h.add("head", [6.55, N + 6.8, 1.5], [7.15, N + 11.6, 3], cloth(D.trim), [-46, 0, -8], [6.8, N + 7.6, 1]);
    h.add("head", [6.4, N + 6.7, 0.2], [7.7, N + 8.1, 1.7], mat(gold));
  }),
  make("pin-band", (h) => {
    h.add("head", [-6.5, N + 8.5, -6.6], [6.5, N + 9.7, -5.7], mat(D.accent)), h.pair("head", [6.2, N + 8.55, -6], [7.2, N + 9.65, 6], mat(D.accent)), h.add("head", [-6.5, N + 8.5, 5.7], [6.5, N + 9.7, 6.6], mat(D.accent));
  }),
  make("pin-braidband", (h) => {
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, x = Math.sin(a) * 6.95, z = Math.cos(a) * 6.75; h.add("head", [x - 1.25, N + 8.3 + (i % 2) * 0.12, z - 0.6], [x + 1.25, N + 9.8 + (i % 2) * 0.12, z + 0.6], mat(D.accent, { lift: i % 2 ? 0.14 : -0.05 }), [0, (a * 180) / Math.PI, i % 2 ? 16 : -16]); }
  }),
  left("pin-comb", (h) => {
    h.add("head", [6.5, N + 8.4, 0], [7.2, N + 9.6, 4.4], mat(gold));
    for (let i = 0; i < 4; i++) h.add("head", [6.55, N + 6.6, 0.3 + i * 1.1], [7.05, N + 8.6, 0.8 + i * 1.1], mat(gold, { lift: -0.15 }));
    for (const z of [1, 2.2, 3.4]) h.add("head", [6.6, N + 9.4, z - 0.45], [7.4, N + 10.3, z + 0.45], mat(D.accent), [45, 0, 0]);
  }),
  left("pin-star", (h) => {
    // 다섯 갈래의 별: 가운데에서 뻗은 끝이 뾰족하게 좁아진다
    for (let i = 0; i < 5; i++) for (const [w, a, b, z] of [[0.75, 0.2, 1.3, 0], [0.38, 1.2, 2.1, 0.06]]) h.add("head", [4.4 - w, N + 8.6 + a, -6.95 + z + (i % 2) * 0.05], [4.4 + w, N + 8.6 + b, -6.25 - z - (i % 2) * 0.03], mat(D.accent, { lift: 0.12 }), [0, 0, i * 72], [4.4, N + 8.6, -6.6]);
    h.add("head", [3.8, N + 8, -7.2], [5, N + 9.2, -6.3], mat(D.trim), [0, 0, 45]);
  }),
  left("pin-leaf", (h) => {
    // 가지 하나에 잎 셋과 열매 둘
    const leaf = from("#63b257");
    h.bar("head", [2.4, N + 9.8, -6.5], [6, N + 7.6, -6.5], 0.5, 0.5, mat(brown));
    for (const [i, [x, y, r]] of [[2.9, 10.4, 34], [4.6, 9.6, 8], [5.6, 6.9, -40]].entries()) h.add("head", [x - 1.25, N + y - 0.55, -6.95 - i * 0.05], [x + 1.25, N + y + 0.55, -6.4 - i * 0.03], mat(leaf, { lift: i % 2 ? 0.16 : 0 }), [0, 0, r]);
    for (const [x, y] of [[3.7, 8], [4.9, 7.7]]) h.add("head", [x - 0.5, N + y - 0.5, -7.2], [x + 0.5, N + y + 0.5, -6.3], mat(D.accent));
  }),
  // ---- 손과 팔
  make("hand-short", (h) => {
    mitt(h, glove);
    h.pair("foreR", [2.7, 10, -1.5], [5.5, 11, 1.5], mat(D.glove, { lift: 0.2 }));
  }),
  make("hand-long", (h) => {
    mitt(h, glove);
    h.pair("foreR", [2.62, 10.1, -1.72], [5.72, 12.7, 1.72], glove);
    h.pair("foreR", [2.45, 12, -1.95], [5.92, 13.1, 1.95], mat(D.glove, { lift: 0.22 }));
  }),
  make("hand-gauntlet", (h) => {
    const plate = mat(steel), seam: Paint = (t) => (on(t).n !== 1 && Math.floor(t.y * 2) % 3 === 0 ? steel[1] : plate(t));
    mitt(h, mat(steel, { lift: -0.15 }));
    h.pair("foreR", [4.3, 8.6, -1.6], [5.7, 10.5, 1.6], plate);
    h.pair("foreR", [2.5, 10.3, -1.85], [5.95, 12.8, 1.85], seam);
    h.pair("foreR", [2.3, 12.3, -2.1], [6.2, 13.3, 2.1], hem(plate, accent));
  }),
  make("hand-half", (h) => {
    // 손끝이 드러난 장갑
    h.pair("foreR", [2.8, 9.3, -1.36], [5.4, 10.4, 1.36], glove);
    h.pair("foreR", [2.7, 10.1, -1.55], [5.55, 11.2, 1.55], mat(D.glove, { lift: -0.2 }));
    h.pair("foreR", [5.3, 9.5, -0.8], [5.65, 10.2, 0.8], accent);
  }),
  make("hand-wrap", (h) => {
    // 비스듬히 감은 천
    const cloths: Paint = (t) => (on(t).n !== 1 && Math.floor(t.y * 2 + t.x + t.z) % 3 === 0 ? D.trim[1] : pick(D.trim, cel(t)));
    h.pair("foreR", [2.8, 9.2, -1.36], [5.42, 10.4, 1.36], cloths);
    h.pair("foreR", [2.68, 10.2, -1.62], [5.6, 12.9, 1.62], cloths);
    h.pair("foreR", [5.3, 11.2, 0.6], [5.95, 12, 2.2], mat(D.trim), [14, 0, 0]);
  }),
  make("hand-bracer", (h) => {
    // 가죽 팔보호대: 끈 두 줄로 조였다
    h.pair("foreR", [2.55, 10.2, -1.8], [5.85, 13.1, 1.8], glove);
    for (const y of [10.7, 12.2]) h.pair("foreR", [2.42, y, -1.95], [5.98, y + 0.5, 1.95], mat(D.glove, { lift: -0.25 }));
    h.pair("foreR", [5.75, 11, -0.7], [6.2, 12.5, 0.7], accent);
  }),
  make("hand-bangle", (h) => {
    h.pair("foreR", [2.6, 10.3, -1.7], [5.8, 10.85, 1.7], mat(gold));
    h.pair("foreR", [2.66, 11.2, -1.64], [5.74, 11.65, 1.64], mat(gold, { lift: 0.2 }));
    h.pair("foreR", [5.6, 10.15, -0.45], [6.05, 11, 0.45], mat(D.accent, { lift: 0.15 }));
  }),
  make("hand-lace", (h) => {
    // 레이스 장갑: 끝이 물결진다
    const lace: Paint = (t) => (on(t).n !== 1 && (Math.floor(on(t).u * 2) + Math.floor(t.y * 2)) % 2 === 0 ? D.glove[3] : pick(D.glove, cel(t)));
    mitt(h, glove);
    h.pair("foreR", [2.55, 10.2, -1.8], [5.85, 11.2, 1.8], lace);
    h.pair("foreR", [2.3, 10.9, -2.05], [6.1, 11.7, 2.05], mat(D.glove, { lift: 0.25 }));
  }),
  // ---- 허리
  make("waist-belt", (h) => {
    girdle(h, 0.7, 2.4, belt);
    h.add("body", [-1.2, HIP + 0.5, -3.35], [1.2, HIP + 2.6, -2.75], mat(gold));
    h.add("body", [-0.6, HIP + 1, -3.5], [0.6, HIP + 2.1, -3.2], mat(D.belt, { lift: -0.25 }));
  }),
  make("waist-pouch", (h) => {
    girdle(h, 0.8, 1.9, belt);
    h.add("body", [-0.8, HIP + 0.6, -3.25], [0.8, HIP + 2.1, -2.75], mat(gold));
    for (const [x, w] of [[-3, 1.7], [2.9, 2]]) {
      h.add("body", [x - w / 2, HIP - 0.9, -3.7], [x + w / 2, HIP + 1.2, -2.7], belt);
      h.add("body", [x - w / 2 - 0.12, HIP + 0.4, -3.85], [x + w / 2 + 0.12, HIP + 1.4, -2.65], mat(D.belt, { lift: 0.2 }));
      h.add("body", [x - 0.25, HIP + 0.1, -4], [x + 0.25, HIP + 0.7, -3.7], accent);
    }
    h.add("body", [3.9, HIP - 0.6, -1], [4.9, HIP + 1.5, 1.2], mat(D.belt, { lift: -0.1 }));
  }),
  make("waist-sash", (h) => {
    // 옆에서 묶어 늘어뜨린 천
    const silk = cloth(D.belt, { fold: 0.3 });
    girdle(h, 0.6, 2.7, silk);
    h.add("body", [-4.5, HIP + 0.7, -3.2], [-2.9, HIP + 2.4, -1.8], mat(D.belt, { lift: 0.15 }));
    h.add("skirtF", [-4.6, HIP - 4.6, -3.3], [-3, HIP + 1.2, -2.7], hem(silk, accent), [-7, 0, -5], [-3.8, HIP + 1.2, -3]);
    h.add("skirtF", [-3.3, HIP - 3.2, -3.42], [-1.9, HIP + 1.2, -2.85], hem(silk, accent), [-9, 0, 6], [-2.8, HIP + 1.2, -3]);
  }),
  make("waist-chain", (h) => {
    const link: Paint = (t) => (Math.floor(on(t).u * 2) % 3 === 2 ? gold[1] : gold[3]);
    h.add("body", [-4.05, HIP + 1.2, -2.86], [4.05, HIP + 1.75, 2.86], link);
    h.pair("skirtF", [1.4, HIP - 0.4, -3.2], [3.6, HIP + 0.05, -2.86], link, [-4, 0, 22], [3.8, HIP + 1.2, -3]);
    h.add("body", [-0.7, HIP + 0.7, -3.3], [0.7, HIP + 2.1, -2.8], mat(D.accent, { lift: 0.15 }), [0, 0, 45]);
  }),
  make("waist-apron", (h) => {
    const linen = cloth(D.trim, { fold: 0.2 });
    girdle(h, 1, 1.9, mat(D.belt));
    h.add("skirtF", [-3.3, HIP - 4.8, -3.35], [3.3, HIP + 1.4, -2.8], hem(linen, mat(D.belt), 0.6), [-9, 0, 0], [0, HIP + 1.2, -2.9]);
    h.add("skirtF", [-1.4, HIP - 2.6, -3.75], [1.4, HIP - 0.6, -3.3], mat(D.trim, { lift: -0.2 }), [-9, 0, 0], [0, HIP + 1.2, -2.9]);
    h.pair("body", [0.3, HIP + 0.6, 2.8], [2.6, HIP + 2.4, 3.5], mat(D.belt, { lift: 0.1 }), [0, 0, 16]);
  }),
  make("waist-potion", (h) => {
    // 물약 병을 꽂은 벨트
    girdle(h, 0.8, 1.9, belt);
    h.add("body", [-0.7, HIP + 0.6, -3.2], [0.7, HIP + 2.1, -2.75], mat(steel));
    for (const [x, r] of [[-3.1, D.eye], [-1.7, D.accent], [2.1, D.top], [3.4, D.eye]] as const) {
      h.add("body", [x - 0.5, HIP - 0.2, -3.75], [x + 0.5, HIP + 1.5, -2.8], mat(r, { lift: 0.25 }));
      h.add("body", [x - 0.32, HIP + 1.4, -3.6], [x + 0.32, HIP + 2.2, -2.95], wood(brown));
    }
  }),
  make("waist-bow", (h) => {
    // 등 뒤의 큰 리본
    const silk = cloth(D.belt, { fold: 0.25 });
    girdle(h, 0.8, 2.2, silk);
    h.pair("body", [0.4, HIP + 0.4, 2.8], [4.2, HIP + 3.6, 3.9], silk, [0, 0, 15], [0.4, HIP + 1.6, 3]);
    h.add("body", [-0.8, HIP + 0.9, 2.9], [0.8, HIP + 2.5, 4.2], mat(D.belt, { lift: 0.2 }));
    h.pair("skirtB", [0.3, HIP - 4.6, 3], [2, HIP + 1, 3.6], hem(silk, accent), [8, 0, 9], [0.8, HIP + 1, 3]);
  }),
  make("waist-cloth", (h) => {
    // 앞뒤로 길게 드리운 허리천
    const long = cloth(D.belt, { fold: 0.22 });
    girdle(h, 0.9, 1.9, mat(D.shoe));
    h.add("skirtF", [-1.9, HIP - 6.4, -3.35], [1.9, HIP + 1.3, -2.8], hem(long, accent, 0.7), [-8, 0, 0], [0, HIP + 1.2, -2.9]);
    h.add("skirtB", [-2.3, HIP - 6.4, 2.8], [2.3, HIP + 1.3, 3.35], hem(long, accent, 0.7), [8, 0, 0], [0, HIP + 1.2, 2.9]);
    h.add("body", [-1, HIP + 0.6, -3.5], [1, HIP + 2.2, -2.8], mat(gold));
  }),
  // ---- 목
  make("extra-ribbon", (h) => {
    h.pair("body", [0.2, N - 2.5, -3.6], [2.7, N - 0.7, -2.9], mat(D.accent), [0, 0, 14], [0.2, N - 1.6, -3.2]);
    h.add("body", [-0.6, N - 2.2, -3.8], [0.6, N - 1, -2.9], mat(D.accent, { lift: 0.2 }));
    h.pair("body", [0.2, N - 5, -3.35], [1.3, N - 1.9, -2.9], hem(mat(D.accent), mat(D.accent, { lift: -0.25 })), [0, 0, 10]);
  }),
  make("extra-bandana", (h) => {
    // 목에 두른 세모 천: 앞으로 갈수록 좁아진다
    const cloths: Paint = (t) => (on(t).n !== 1 && hash(Math.floor(t.x * 1.4), Math.floor(t.y * 1.4)) < 0.16 ? D.trim[2] : pick(D.accent, cel(t)));
    h.add("body", [-4, N - 1.5, -3.1], [4, N + 0.5, 3], cloths);
    h.add("body", [-3, N - 2.8, -3.35], [3, N - 1.2, -2.6], cloths);
    h.add("body", [-1.7, N - 4, -3.4], [1.7, N - 2.6, -2.65], cloths);
    h.add("body", [-0.7, N - 5, -3.35], [0.7, N - 3.8, -2.7], cloths);
    h.add("body", [-0.9, N - 1.4, 2.8], [0.9, N + 0.2, 3.9], mat(D.accent, { lift: 0.15 }));
  }),
  make("extra-collar", (h) => {
    // 높이 세운 깃
    const stiff = hem(mat(D.cloak), mat(D.trim), 0.5), lined: Paint = (t) => (t.nz < -0.5 || on(t).top < 0.5 ? D.accent[2] : stiff(t));
    h.pair("body", [3.2, N - 1.4, -2.6], [4.4, N + 2.2, 3], lined, [0, 0, -12], [3.6, N - 1, 0]);
    h.add("body", [-3.8, N - 1.3, 2.4], [3.8, N + 2.8, 3.5], stiff, [10, 0, 0], [0, N - 1, 3]);
    h.add("body", [-4, N - 1.7, -2.9], [4, N - 0.7, 3.2], mat(D.cloak, { lift: -0.1 }));
  }),
  make("extra-cravat", (h) => {
    // 주름 잡은 목장식
    h.add("body", [-3, N - 0.9, -2.75], [3, N + 0.5, 2.75], trim);
    [[2.1, -1.4], [1.7, -2.7], [1.3, -4]].forEach(([w, y], i) => h.add("body", [-w, N + y - 1, -3.5 + i * 0.12], [w, N + y + 0.5, -2.75], hem(cloth(D.trim, { fold: 0.35 }), mat(D.trim, { lift: -0.25 })), [-6, 0, 0]));
    h.add("body", [-0.55, N - 1.2, -3.85], [0.55, N - 0.1, -3.3], mat(D.accent, { lift: 0.15 }));
  }),
  make("extra-beads", (h) => {
    // 굵은 구슬 목걸이
    for (let i = 0; i < 9; i++) {
      const a = ((i - 4) / 4) * 1.15, x = Math.sin(a) * 3.7, y = N - 1 - Math.cos(a) * 2.9 + 1.1;
      h.add("body", [x - 0.52, y - 0.52, -3.45 + Math.abs(i - 4) * 0.07], [x + 0.52, y + 0.52, -2.6], mat(i % 2 ? D.accent : D.trim, { lift: 0.12 }), [0, 0, i * 17]);
    }
  }),
  // ---- 등
  make("extra-halfcape", (h) => {
    // 왼쪽 어깨만 덮는 망토
    const cape: Paint = (t) => (on(t).n !== 1 && on(t).low < 0.7 ? D.accent[2] : cloth(D.cloak, { fold: 0.24 })(t));
    h.add("body", [-7.1, N - 2.4, -2.9], [-0.6, N + 0.4, 3.3], cloth(D.cloak, { lift: 0.08 }));
    h.add("back", [-6.6, N - 10.4, 2.9], [0.4, N - 0.8, 3.8], cape, [6, 0, 0], [-3, N - 1, 3.2]);
    h.add("body", [-0.8, N - 1.7, -3.2], [4.2, N - 0.6, 3.1], mat(D.shoe, { lift: -0.15 }), [0, 0, -9]);
    h.add("body", [-1.6, N - 2, -3.6], [0.2, N - 0.3, -2.8], mat(gold));
  }),
  make("extra-torn", (h) => {
    // 끝이 찢긴 망토: 자락마다 길이가 다르다
    const cape = cloth(D.cloak, { fold: 0.3 });
    h.add("body", [-4.6, N - 1.9, -3.2], [4.6, N + 0.5, 3.7], cloth(D.cloak, { lift: 0.06 }));
    h.add("back", [-4.9, N - 8, 3.3], [4.9, N - 0.8, 4.2], cape, [6, 0, 0], [0, N - 1, 3.8]);
    for (const [x, w, y] of [[-4, 1.9, -12.4], [-2, 2, -10.6], [0.1, 2.1, -13], [2.2, 1.9, -11], [4.1, 1.7, -12]]) h.add("back", [x - w / 2, N + y, 3.36], [x + w / 2, N - 7.4, 4.12], cape, [6, 0, 0], [0, N - 1, 3.8]);
    h.add("body", [-4.8, N - 2.2, -3.5], [-2.4, N - 0.2, -2.6], mat(D.shoe));
  }),
  make("extra-lute", (h) => {
    // 비스듬히 멘 류트. 목은 뒷머리 아래에서 끝난다
    const rot: Trio = [0, 0, 32], pivot: Trio = [0, HIP + 4, 5], wooden = wood(from("#b8743c"));
    h.add("back", [-2.6, HIP - 0.6, 3.2], [2.6, HIP + 4.6, 5.6], wooden, rot, pivot);
    h.add("back", [-1.9, HIP + 4.3, 3.3], [1.9, HIP + 6, 5.4], wooden, rot, pivot);
    h.add("back", [-0.9, HIP + 1.4, 5.5], [0.9, HIP + 3.2, 5.8], flat(dark[0]), rot, pivot);
    h.add("back", [-0.6, HIP + 5.8, 3.9], [0.6, HIP + 10.4, 4.9], wood(brown), rot, pivot);
    h.add("back", [-0.95, HIP + 10, 3.8], [0.95, HIP + 11.6, 5], wood(brown, -0.1), rot, pivot);
    h.add("body", [-0.55, HIP + 0.8, -3.15], [0.55, N + 0.4, -2.55], mat(D.shoe, { lift: -0.2 }), [0, 0, -38]);
  }),
  make("extra-bedroll", (h) => {
    // 말아 묶은 침낭과 작은 가방
    const roll: Paint = (t) => (Math.abs(t.nx) > 0.5 ? D.trim[(Math.floor((t.y + t.z) * 1.6) % 2) + 1] : pick(D.cloak, cel(t)));
    h.add("back", [-3, HIP + 1.6, 3], [3, N - 3, 5.6], mat(D.shoe));
    h.add("back", [-3.2, N - 5.4, 2.95], [3.2, N - 3, 5.9], mat(D.shoe, { lift: 0.18 }));
    h.add("back", [-5.2, N - 3.1, 2.95], [5.2, N - 0.3, 5.75], roll);
    h.add("back", [-5, N - 2.9, 2.7], [5, N - 0.5, 6], roll);
    for (const x of [-2.6, 2.6]) h.add("back", [x - 0.4, N - 3.3, 2.6], [x + 0.4, N - 0.1, 6.15], mat(D.accent));
    h.pair("body", [1.7, HIP + 2.4, -3], [2.6, N - 0.2, -2.4], mat(D.shoe, { lift: -0.2 }));
  }),
  make("extra-basket", (h) => {
    // 엮은 등바구니와 비져나온 풀
    const weave: Paint = (t) => pick(brown, cel(t) + ((Math.floor(on(t).u * 1.5) + Math.floor(on(t).v * 1.5)) % 2 ? 0.2 : -0.05));
    h.add("back", [-3, HIP + 0.8, 3], [3, N - 3, 6.6], weave);
    h.add("back", [-3.5, N - 3.6, 2.8], [3.5, N - 2.4, 7.1], mat(brown, { lift: 0.2 }));
    for (const [x, z, y, r] of [[-1.7, 4.2, 0.2, D.top], [0.4, 5.4, 1, D.accent], [1.8, 4.1, -0.3, D.top]] as const) {
      h.add("back", [x - 0.4, N - 3, z - 0.4], [x + 0.4, N + y - 0.8, z + 0.4], mat(from("#5aa05a")));
      h.add("back", [x - 0.8, N + y - 1.2, z - 0.8], [x + 0.8, N + y + 0.3, z + 0.8], mat(r === D.top ? from("#7cc06a") : r), [0, 30, 0]);
    }
    h.pair("body", [1.7, HIP + 2.4, -3], [2.6, N - 0.2, -2.4], mat(D.shoe, { lift: -0.2 }));
  }),
  // ---- 윗옷
  make("top-sleeveless", (h) => {
    h.add("body", [-3.35, HIP + 0.4, -2.02], [3.35, N - 0.6, 2.02], top);
    h.add("body", [-3.5, HIP - 0.2, -2.15], [3.5, HIP + 0.8, 2.15], mat(D.top, { lift: -0.2 }));
    h.pair("armR", [2.85, N - 1.7, -1.5], [5.5, N - 0.3, 1.5], hem(top, trim));
    h.add("body", [-1.5, N - 1.6, -2.3], [1.5, N - 0.5, -1.9], trim);
    h.add("body", [-3.6, HIP + 0.9, -2.3], [3.6, HIP + 1.7, 2.3], mat(D.shoe));
  }),
  make("top-corset", (h) => {
    // 부푼 소매 셔츠 위에 끈으로 조인 코르셋
    const lace: Paint = (t) => (t.nz < -0.5 && Math.abs(t.x) < 1.1 ? (Math.floor(t.y * 2) % 2 === 0 ? D.trim[3] : D.top[0]) : mat(D.top)(t));
    h.add("body", [-3.3, N - 4, -1.98], [3.3, N - 0.5, 1.98], trim);
    h.add("body", [-3.5, HIP + 0.2, -2.25], [3.5, N - 3.4, 2.25], lace);
    h.pair("body", [0.9, N - 4.4, -2.45], [3.2, N - 2.6, -1.9], top, [0, 0, 10]);
    h.pair("body", [2, N - 3.2, -2.1], [2.9, N - 0.4, 2.1], mat(D.top, { lift: 0.15 }));
    h.pair("armR", [2.6, 13.4, -2.1], [6.5, N - 0.4, 2.1], cloth(D.trim, { fold: 0.3 }));
    h.pair("foreR", [2.6, 11.2, -1.9], [6, 13.6, 1.9], cloth(D.trim, { fold: 0.3 }));
    h.pair("foreR", [2.75, 10.4, -1.6], [5.55, 11.4, 1.6], mat(D.top));
  }),
  make("top-poncho", (h) => {
    // 네 귀를 드리운 판초: 끝에 무늬 두 줄
    const band: Paint = (t) => { const p = on(t); return p.n !== 1 && p.low < 0.6 ? D.trim[2] : p.n !== 1 && p.low > 1.2 && p.low < 1.9 ? D.accent[Math.floor(p.u * 2) % 3 === 0 ? 3 : 2] : cloth(D.top, { fold: 0.2 })(t); };
    h.add("body", [-3.35, HIP + 0.4, -2], [3.35, N - 0.5, 2], trim);
    h.add("body", [-3.65, HIP + 0.4, -2.25], [3.65, HIP + 1.4, 2.25], mat(D.shoe));
    h.add("body", [-4.7, N - 5.4, -3.05], [4.7, N - 0.5, 3.05], band);
    h.add("body", [-3, N - 7, -3.2], [3, N - 4.6, 3.2], band);
    h.pair("armR", [3, N - 3.4, -2.6], [6.9, N + 0.2, 2.6], band);
    h.add("body", [-3.3, N - 1.1, -2.7], [3.3, N + 0.6, 2.7], mat(D.accent));
    h.pair("foreR", [2.8, 10.4, -1.55], [5.5, 13.2, 1.55], trim);
  }),
  make("top-chain", (h) => {
    // 사슬 갑옷: 고리 무늬
    const mail: Paint = (t) => pick(steel, cel(t) + ((Math.floor(on(t).u * 2) + Math.floor(on(t).v * 2)) % 2 ? -0.25 : 0));
    h.add("body", [-3.45, HIP + 0.2, -2.1], [3.45, N - 0.4, 2.1], mail);
    h.add("skirtF", [-3.6, HIP - 2.6, -2.5], [3.6, HIP + 0.8, -1.8], mail, [-7, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtB", [-3.6, HIP - 2.6, 1.8], [3.6, HIP + 0.8, 2.5], mail, [7, 0, 0], [0, HIP + 1, 2]);
    h.add("body", [-3.75, HIP + 0.8, -2.45], [3.75, HIP + 1.8, 2.45], mat(D.shoe));
    h.add("body", [-3.3, N - 1.3, -2.5], [3.3, N + 0.5, 2.5], mail);
    h.pair("armR", [2.75, 13, -1.8], [5.95, N - 0.2, 1.8], mail);
    h.pair("armR", [3, N - 2.3, -2.2], [6.5, N + 0.2, 2.2], hem(top, accent));
  }),
  make("top-bard", (h) => {
    // 음유시인: 두 색을 엇갈린 옷과 트인 소매
    const half: Paint = (t) => (t.x > 0 ? top(t) : mat(D.accent)(t));
    h.add("body", [-3.5, HIP + 0.3, -2.1], [3.5, N - 0.4, 2.1], half);
    h.add("skirtF", [-3.7, HIP - 1.6, -2.55], [3.7, HIP + 1, -1.7], hem(half, trim), [-9, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtB", [-3.7, HIP - 1.6, 1.7], [3.7, HIP + 1, 2.55], hem(half, trim), [9, 0, 0], [0, HIP + 1, 2]);
    h.add("body", [-3.75, HIP + 0.8, -2.35], [3.75, HIP + 1.6, 2.35], mat(gold));
    for (const y of [2.6, 4.4, 6.2]) h.add("body", [-0.4, HIP + y, -2.5], [0.4, HIP + y + 0.8, -2.05], mat(gold));
    const puff: Paint = (t) => (on(t).n !== 1 && Math.floor(on(t).u * 1.4) % 2 ? D.trim[2] : top(t));
    h.add("armR", [2.6, N - 3.8, -2.3], [6.7, N + 0.1, 2.3], puff);
    h.add("armL", [-6.7, N - 3.8, -2.3], [-2.6, N + 0.1, 2.3], (t) => (on(t).n !== 1 && Math.floor(on(t).u * 1.4) % 2 ? D.trim[2] : pick(D.accent, cel(t))));
    h.pair("foreR", [2.75, 10.2, -1.55], [5.55, 14, 1.55], trim);
  }),
  make("top-tabard", (h) => {
    // 갑옷 위에 걸친 문장 겉옷
    const crest: Paint = (t) => {
      const y = t.y - HIP - 5, x = Math.abs(t.x);
      return t.nz < -0.5 && ((x < 0.6 && y > -2 && y < 2.4) || (x < 1.7 && y > 0.3 && y < 1.4)) ? D.accent[2] : on(t).n !== 1 && on(t).side < 0.5 ? D.trim[2] : top(t);
    };
    h.add("body", [-3.4, HIP + 0.4, -2.02], [3.4, N - 0.5, 2.02], mat(steel, { lift: -0.2 }));
    h.add("body", [-2.7, HIP + 0.6, -2.55], [2.7, N - 0.2, 2.55], crest);
    h.add("skirtF", [-2.7, HIP - 5, -2.75], [2.7, HIP + 1.2, -2.1], hem(crest, accent, 0.7), [-7, 0, 0], [0, HIP + 1, -2.3]);
    h.add("skirtB", [-2.7, HIP - 5, 2.1], [2.7, HIP + 1.2, 2.75], hem(crest, accent, 0.7), [7, 0, 0], [0, HIP + 1, 2.3]);
    h.add("body", [-3.8, HIP + 0.9, -2.68], [3.8, HIP + 1.9, 2.68], mat(D.shoe));
    h.pair("armR", [2.8, N - 3, -2], [6.4, N + 0.2, 2], mat(steel));
    h.pair("armR", [2.85, 13, -1.6], [5.7, N - 2.6, 1.6], mat(steel, { lift: -0.25 }));
    h.pair("foreR", [2.8, 10.4, -1.55], [5.5, 13.2, 1.55], mat(steel, { lift: -0.1 }));
  }),
  // ---- 아래옷
  make("bottom-plaid", (h) => {
    // 격자 치마
    const plaid: Paint = (t) => { const p = on(t), a = Math.floor(p.u * 2) % 4 === 0, b = Math.floor(p.v * 2) % 4 === 0; return p.n === 1 ? D.bottom[1] : a && b ? D.accent[2] : a || b ? D.bottom[3] : pick(D.bottom, cel(t, { edge: false })); };
    h.add("body", [-3.35, HIP - 0.8, -2.05], [3.35, HIP + 1.5, 2.05], (t) => (t.y > HIP + 0.7 ? D.shoe[2] : plaid(t)));
    h.add("skirtF", [-3.9, HIP - 3.4, -2.6], [3.9, HIP + 0.6, -1.7], plaid, [-10, 0, 0], [0, HIP + 0.8, -2]);
    h.add("skirtB", [-3.9, HIP - 3.4, 1.7], [3.9, HIP + 0.6, 2.6], plaid, [10, 0, 0], [0, HIP + 0.8, 2]);
    h.pair("body", [2.8, HIP - 3.2, -2.4], [3.75, HIP + 0.6, 2.4], plaid, [0, 0, 9], [3.2, HIP + 0.8, 0]);
  }),
  make("bottom-slit", (h) => {
    // 앞이 트인 긴 치마와 붙는 바지
    const long = hem(cloth(D.bottom, { fold: 0.28 }), accent, 0.6);
    h.add("body", [-3.3, HIP - 0.7, -2], [3.3, HIP + 1.5, 2], (t) => (t.y > HIP + 0.8 ? D.accent[2] : bottom(t)));
    h.add("skirtB", [-4, HIP - 7.4, 1.7], [4, HIP + 0.7, 2.6], long, [8, 0, 0], [0, HIP + 0.8, 2]);
    h.pair("body", [2.8, HIP - 7, -2.4], [3.8, HIP + 0.7, 2.5], long, [0, 0, 7], [3.2, HIP + 0.8, 0]);
    h.add("skirtF", [-3.9, HIP - 6.8, -2.6], [-0.9, HIP + 0.7, -1.8], long, [-7, 0, -5], [-2.4, HIP + 0.8, -2]);
    h.pair("legR", [0.06, 4.6, -1.52], [3.04, HIP - 0.2, 1.52], mat(D.trim, { lift: -0.2 }));
    h.pair("shinR", [0.1, 1, -1.48], [3, 5.3, 1.48], mat(D.trim, { lift: -0.2 }));
  }),
  make("bottom-cargo", (h) => {
    // 허벅지에 주머니를 단 바지
    h.add("body", [-3.25, HIP - 0.8, -1.98], [3.25, HIP + 1.4, 1.98], (t) => (t.y > HIP + 0.6 ? D.shoe[2] : bottom(t)));
    h.pair("legR", [-0.02, 4.6, -1.75], [3.3, HIP + 0.1, 1.75], bottom);
    h.pair("shinR", [0, 1.4, -1.7], [3.2, 5.4, 1.7], bottom);
    h.pair("legR", [3, 5.6, -1.2], [3.95, 8, 1.3], mat(D.bottom, { lift: 0.18 }));
    h.pair("legR", [2.95, 7.4, -1.3], [4.1, 8.2, 1.4], mat(D.bottom, { lift: -0.2 }));
    h.pair("shinR", [-0.12, 1.2, -1.85], [3.32, 2.1, 1.85], mat(D.bottom, { lift: -0.2 }));
  }),
  make("bottom-bloomer", (h) => {
    // 무릎 위에서 부풀어 조인 반바지
    const puff = cloth(D.bottom, { fold: 0.32 });
    h.add("body", [-3.4, HIP - 0.8, -2.1], [3.4, HIP + 1.4, 2.1], (t) => (t.y > HIP + 0.6 ? D.accent[2] : puff(t)));
    h.pair("legR", [-0.02, 6.6, -2.2], [3.8, HIP + 0.1, 2.2], puff);
    h.pair("legR", [0, 5.9, -1.8], [3.3, 6.9, 1.8], hem(mat(D.trim), mat(D.trim, { lift: -0.25 })));
  }),
  make("bottom-striped", (h) => {
    // 세로줄 바지
    const line: Paint = (t) => (on(t).n !== 1 && Math.floor(on(t).u * 2) % 3 === 1 ? D.bottom[3] : pick(D.bottom, cel(t)));
    h.add("body", [-3.2, HIP - 0.8, -1.95], [3.2, HIP + 1.4, 1.95], (t) => (t.y > HIP + 0.6 ? D.shoe[1] : line(t)));
    h.pair("legR", [0, 4.6, -1.66], [3.16, HIP + 0.1, 1.66], line);
    h.pair("shinR", [0, 1.2, -1.64], [3.14, 5.4, 1.64], line);
  }),
  // ---- 신발
  make("shoes-laced", (h) => {
    // 끈을 엇갈려 맨 장화
    const laced: Paint = (t) => (t.nz < -0.5 && on(t).side > 0.7 && (Math.floor(t.x * 2) + Math.floor(t.y * 2)) % 2 === 0 ? D.trim[2] : shoe(t));
    h.pair("shinR", [-0.1, 0.6, -1.78], [3.2, 5.2, 1.78], laced);
    h.pair("shinR", [-0.2, 4.6, -1.92], [3.3, 5.4, 1.92], mat(D.shoe, { lift: 0.2 }));
    h.pair("shinR", [-0.1, 0.5, -3.2], [3.2, 2.1, -1.4], shoe);
    h.pair("shinR", [-0.2, -0.1, -3.4], [3.3, 0.7, 1.95], sole);
  }),
  make("shoes-plate", (h) => {
    // 강철 장화: 발등을 마디로 나눴다
    const plate = mat(steel);
    h.pair("shinR", [-0.15, 0.8, -1.8], [3.25, 5, 1.8], plate);
    h.pair("shinR", [-0.3, 4.4, -2.3], [3.4, 5.8, 1.95], hem(plate, accent));
    h.pair("shinR", [0.9, 1.4, -2.2], [2.2, 5, -1.7], mat(steel, { lift: 0.2 }));
    for (const [z, y] of [[-2.2, 2], [-2.9, 1.7], [-3.6, 1.3]]) h.pair("shinR", [-0.1 + (z + 2.2) * -0.1, 0.4, z], [3.2 + (z + 2.2) * 0.1, y, z + 1], plate);
    h.pair("shinR", [-0.2, -0.1, -3.5], [3.3, 0.6, 1.9], sole);
  }),
  make("shoes-clogs", (h) => {
    // 통나무를 깎은 신
    const log = wood(from("#c99456"));
    h.pair("shinR", [-0.1, 0.2, -3], [3.2, 1.6, 1.7], log);
    h.pair("shinR", [0.3, 0.6, -3.8], [2.8, 1.9, -2.6], log);
    h.pair("shinR", [0, 1.4, -2.6], [3.1, 2.1, -1.2], log);
    h.pair("shinR", [0.02, 1.2, -1.55], [3.08, 3.4, 1.55], trim);
  }),
  make("shoes-heels", (h) => {
    // 굽 있는 구두와 발목 끈
    h.pair("shinR", [0, 0.7, -2.9], [3.1, 1.8, 0.2], shoe);
    h.pair("shinR", [0.1, 0.9, -0.2], [3, 2.6, 1.7], shoe);
    h.pair("shinR", [0, -0.1, -3], [3.1, 0.8, -1], sole);
    h.pair("shinR", [0.9, -0.1, 0.6], [2.2, 1, 1.65], sole);
    h.pair("shinR", [0.05, 2.9, -1.5], [3.05, 3.5, 1.5], accent);
  }),
  make("shoes-stocking", (h) => {
    // 허벅지까지 오는 양말과 낮은 신
    h.pair("legR", [0.16, 4.7, -1.42], [2.94, 7.2, 1.42], (t) => (on(t).n !== 1 && on(t).top < 0.6 ? D.accent[2] : pick(D.trim, cel(t))));
    h.pair("shinR", [0.24, 1, -1.32], [2.86, 5.4, 1.32], mat(D.trim));
    h.pair("shinR", [-0.05, 0.4, -3], [3.15, 1.7, 1.75], shoe);
    h.pair("shinR", [-0.12, -0.1, -3.1], [3.22, 0.55, 1.85], sole);
  }),
  // ---- 귀, 수염, 얼굴 장식
  make("ear-stud", (h) => h.pair("head", [5.9, N + 2.6, -0.9], [6.7, N + 3.4, -0.1], mat(gold, { lift: 0.15 }))),
  make("ear-cuff", (h) => {
    h.pair("head", [5.95, N + 4.5, -1.1], [6.6, N + 5.8, 0.9], mat(steel));
    h.pair("head", [5.9, N + 2.4, -0.9], [6.6, N + 3.2, 0], mat(D.accent, { lift: 0.15 }));
    h.pair("head", [6.05, N + 0.4, -0.7], [6.45, N + 2.6, -0.3], mat(steel, { lift: 0.15 }));
  }),
  make("beard-stubble", (h) => {
    // 까칠하게 자란 짧은 수염: 얼굴에 붙은 얇은 한 겹. 살빛이 그늘지고 군데군데 털이 보인다
    const dot: Paint = (t) => (hash(Math.floor(t.x * 2), Math.floor(t.y * 2), Math.floor(t.z * 2)) < 0.16 ? D.hair[1] : D.skin[1]);
    h.pair("head", [2.9, N + 1, -5.24], [4.54, N + 2, -3.6], dot);
    h.add("head", [-3.04, N - 0.04, -5.24], [3.04, N + 1, -3.4], dot);
    h.pair("head", [4.5, N + 1.96, -5.22], [5.54, N + 3, -3.2], dot);
    h.pair("head", [0.4, N + 2, -5.24], [1.6, N + 2.5, -5.1], dot);
  }),
  make("beard-braided", (h) => {
    // 두 갈래로 땋은 수염
    whiskers(h, [-0.9, -1.6, -1.5, -0.4, 0.3]);
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) h.add("head", [s * 1.8 - 1 + i * 0.12, N - 3.8 - i * 1.6, -5.62 - (i % 2) * 0.12], [s * 1.8 + 1 - i * 0.12, N - 1.4 - i * 1.6, -4.2], mat(D.hair, { lift: i % 2 ? 0.1 : -0.05 }), [0, 0, (i % 2 ? 1 : -1) * 13]);
      h.add("head", [s * 1.8 - 0.85, N - 7.7, -5.76], [s * 1.8 + 0.85, N - 6.8, -4.1], accent);
    }
  }),
  make("deco-half", (h) => {
    // 한쪽 얼굴만 가린 가면: 눈구멍을 비워 둔다
    const porcelain = mat(D.trim);
    h.add("head", [0.35, N + 5.6, -5.75], [5.6, N + 8, -5.2], porcelain);
    h.add("head", [0.35, N + 2.6, -5.78], [0.95, N + 5.8, -5.22], porcelain);
    h.add("head", [3.7, N + 2.6, -5.72], [5.62, N + 5.8, -5.21], porcelain);
    h.add("head", [1.2, N + 1.6, -5.74], [5.3, N + 2.95, -5.23], porcelain);
    h.add("head", [1.6, N + 0.7, -5.7], [4.1, N + 1.8, -5.24], porcelain);
    h.add("head", [2, N + 6.8, -5.95], [3.6, N + 7.4, -5.6], accent);
    h.add("head", [5.44, N + 5.4, -5.2], [5.64, N + 6, 5.2], mat(D.shoe));
  }),
  make("deco-bandage", (h) => {
    // 한쪽 눈에 감은 붕대: 눈을 덮고 이마를 비스듬히 지난다
    const wrap: Paint = (t) => (on(t).n !== 1 && Math.floor(t.y * 2) % 3 === 0 ? D.trim[1] : pick(D.trim, 0.6));
    h.add("head", [-5.62, N + 2.6, -5.72], [-0.7, N + 6.1, -5.2], wrap);
    h.add("head", [-0.9, N + 5.6, -5.7], [5.5, N + 7.1, -5.22], wrap, [0, 0, 10], [0, N + 6, -5.4]);
  }),
  make("deco-wide", (h) => {
    // 알이 큰 안경
    const wire = mat(D.accent, { lift: -0.2 });
    for (const c of [2.6, -2.6]) {
      for (const y of [6.35, 2.05]) h.add("head", [c - 1.75, N + y, -5.62], [c + 1.75, N + y + 0.3, -5.25], wire);
      for (const x of [-2, 1.7]) h.add("head", [c + x, N + 2.3, -5.6], [c + x + 0.3, N + 6.4, -5.27], wire);
    }
    h.add("head", [-0.65, N + 4.9, -5.64], [0.65, N + 5.2, -5.3], wire);
  }),
];
