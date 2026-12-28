// 머리 모양. 뭉툭한 가닥 블록을 겹쳐 만들고, 윤기는 머리를 두르는 띠(엔젤링)로 넣는다.
// 윗머리에서 튀어나온 가닥은 hairTop에 달아 모자를 쓰면 숨긴다.

import { D, hash, on, type Paint, pick, sculpt } from "../kit";
import type { ModelDef, Texel, V3 } from "../types";
import { bones, N } from "./rig";

type Hand = ReturnType<typeof sculpt>;
const hair = (lift = 0, ring = true): Paint => (t: Texel) => {
  const p = on(t), strand = Math.floor(p.u * 2), s = hash(strand, t.nx * 3 + t.nz * 5, t.box.from[0]);
  let v = 0.5 + lift;
  if (p.n === 1) return pick(D.hair, v + (t.ny > 0 ? 0.25 : -0.25) - (s < 0.12 ? 0.25 : 0));
  if (s < 0.15) v -= 0.25;
  if ((p.h > 1.5 && p.low < 0.5) || (p.h > 5 && p.low < 1.5 && s > 0.5)) v -= 0.25;
  // 엔젤링: 가닥마다 높이가 한두 픽셀씩 어긋나는 밝은 띠
  const at = N + 8.7 + (s > 0.62 ? 0.5 : 0);
  if (ring && t.y > at && t.y < at + 0.55 + (s > 0.4 ? 0.5 : 0)) v = s < 0.15 ? 0.75 : 1;
  return pick(D.hair, v);
};
/** 뒤통수와 정수리. low는 뒷머리가 내려오는 높이. */
function cap(h: Hand, low: number): void {
  h.add("head", [-5.9, N + 8.5, -5.3], [5.9, N + 10.9, 5.2], hair());
  h.add("head", [-5, N + 10.8, -4.4], [5, N + 11.7, 4.4], hair(0.05, false));
  h.add("head", [-5.9, low, 3.4], [5.9, N + 9, 5.6], hair());
  h.pair("head", [5.4, N + 4.6, -1.6], [6.3, N + 9.6, 4.6], hair());
}
/** 앞머리 가닥 하나: 가운데 x, 폭, 끝 높이, 기울기. */
const lock = (h: Hand, x: number, w: number, tip: number, tilt: number, z = -5.9, lift = 0) =>
  h.add("head", [x - w / 2, N + tip, z], [x + w / 2, N + 10.6, z + 1.5], hair(lift), [0, 0, tilt], [x, N + 10.4, z]);

const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  return { name: `hair-${name}`, bones, boxes: h.boxes, anims: [], density: 2 };
};
const spike = (h: Hand, bone: string, p: V3, q: V3, w: number) => h.bar(bone, p, q, w, w, hair(0.1, false));

export const hairs: ModelDef[] = [
  // 덥수룩한 짧은 머리: 삐친 가닥과 더듬이 하나
  make("short", (h) => {
    cap(h, N + 2.6);
    h.add("head", [-4.4, N + 1.2, 3.2], [4.4, N + 3, 5], hair(-0.1, false));
    lock(h, 4.4, 2.6, 5.4, 6);
    lock(h, 1.9, 3, 6.6, 10, -6.1, 0.05);
    lock(h, -1, 3.2, 6, -8, -6.2, 0.05);
    lock(h, -3.8, 2.8, 5.6, -10);
    h.pair("head", [5.2, N + 3.4, -4.6], [6.1, N + 10, -1.4], hair());
    h.pair("head", [5.5, N + 4, 1.4], [7, N + 6.6, 4.8], hair(-0.05, false), [0, 0, 18]);
    spike(h, "head", [3, N + 4, 5], [4.6, N + 2.4, 7.4], 2);
    spike(h, "head", [-2.6, N + 4.4, 5], [-4.4, N + 3, 7.6], 2);
    spike(h, "head", [0, N + 7, 5], [0.6, N + 6, 7.4], 2.4);
    spike(h, "hairTop", [3.4, N + 11, 1], [5.4, N + 12.8, 2.2], 1.8);
    spike(h, "hairTop", [-3, N + 11, 0], [-5, N + 12.8, 1], 1.8);
    spike(h, "hairTop", [0.4, N + 11.4, -1], [-0.6, N + 13.8, -2], 0.9);
    spike(h, "hairTop", [-0.6, N + 13.6, -2], [-2.4, N + 14, -3.2], 0.8);
  }),
  // 단발: 턱선에서 가지런히 자른 옆머리
  make("bob", (h) => {
    cap(h, N - 0.4);
    lock(h, 3.9, 3.2, 6.2, 3);
    lock(h, 1, 3, 6.4, 1, -6.1, 0.05);
    lock(h, -1.8, 3, 6.4, -2, -6);
    lock(h, -4.3, 2.6, 6, -4);
    h.pair("head", [5, N + 0.4, -5.6], [6.4, N + 10, -2.6], hair());
    h.pair("head", [5.3, N - 0.2, -2.7], [6.6, N + 9.4, 5], hair());
    h.pair("head", [4.6, N - 0.6, 2], [6.8, N + 1.6, 5.8], hair(-0.05, false));
  }),
  // 양갈래: 높게 묶어 허리까지 내려온다
  make("twin", (h) => {
    cap(h, N + 2);
    lock(h, 4.2, 2.6, 5.6, 5);
    lock(h, 1.8, 2.8, 6.4, 7, -6.1, 0.05);
    lock(h, -0.4, 2, 5.6, 0, -6.2, 0.05);
    lock(h, -2.6, 2.8, 6.4, -7, -6.1);
    lock(h, -4.6, 2.4, 5.4, -5);
    h.pair("head", [5, N - 0.6, -5.5], [6.2, N + 9.8, -3.6], hair());
    h.pair("hairR", [5.7, N + 7, 0], [8, N + 9.6, 2.8], (t) => D.accent[on(t).side < 0.5 ? 1 : 2]);
    h.pair("hairR", [6.6, N + 2.4, -1], [10.2, N + 9, 3.6], hair(0.05), [0, 0, 14], [6.6, N + 8.6, 1]);
    h.pair("hairR", [7.8, N - 3.6, -0.7], [11.2, N + 3.4, 3.3], hair(0, false), [0, 0, 5], [8, N + 3, 1]);
    h.pair("hairR", [8.6, N - 8, -0.1], [10.8, N - 3, 2.7], hair(-0.05, false));
    spike(h, "hairTop", [0.6, N + 11.4, 0], [1.6, N + 13.4, -1.4], 0.9);
  }),
  // 긴 생머리
  make("long", (h) => {
    cap(h, N + 2);
    lock(h, 3.6, 3.6, 6, 8);
    lock(h, 0.4, 3, 7, 10, -6.1, 0.05);
    lock(h, -2.4, 3.2, 6.2, -10, -6.1);
    lock(h, -4.6, 2.4, 5, -5);
    h.pair("head", [4.9, N - 3, -5.4], [6.3, N + 10, -3.2], hair());
    h.pair("head", [5.4, N + 1, -3.2], [6.4, N + 9.4, 5], hair());
    h.add("hairBack", [-6.1, N - 4, 3.8], [6.1, N + 5, 6], hair(0, false));
    h.add("hairEnd", [-5.8, N - 9, 4], [5.8, N - 3.4, 5.9], hair(-0.03, false));
    h.pair("hairEnd", [2.6, N - 10.6, 4.2], [5, N - 8.4, 5.7], hair(-0.1, false));
  }),
];
