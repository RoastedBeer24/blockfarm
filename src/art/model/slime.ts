// 녹색 슬라임. 바닥에 퍼진 자락 위로 물방울처럼 솟은 몸. 몸속에 기포가 떠 있고 정수리 끝이 말려 있다.
import { from, hash, hex, on, type Paint, pick, sculpt } from "./kit";
import type { AnimDef, BoneDef, ModelDef } from "./types";

const gel = from("#5fc95a"), deep = from("#2f9a5c");
const { boxes, add } = sculpt();
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 0, 0] },
  { name: "top", parent: "body", pivot: [0, 7, 0] },
  { name: "tip", parent: "top", pivot: [0, 11, 0.4] },
  { name: "faceOpen", parent: "body", pivot: [0, 4.6, -5.6] },
  { name: "faceBlink", parent: "body", pivot: [0, 4.6, -5.6] },
];
/** 젤리: 아래는 짙고 위로 갈수록 맑다. 블록의 모서리를 밝히지 않아 여러 블록이 한 덩어리로 읽힌다. 속에는 기포가 떠 있다. */
const jelly: Paint = (t) => {
  const p = on(t);
  if (p.n === 1) return t.ny < 0 ? deep[1] : pick(gel, t.y > 6 ? 0.75 : 0.5);
  const y = t.y + Math.sin(t.x * 0.9 + t.z * 0.7) * 0.5;
  if (y < 1.1) return deep[1];
  if (y < 2.6) return deep[2];
  if (y < 4.4) return gel[1];
  const cell = 2.5, bx = Math.floor((t.x + t.z * 2) / cell), by = Math.floor(t.y / cell), fx = (((t.x + t.z * 2) % cell) + cell) % cell, fy = t.y % cell;
  if (hash(bx, by, 3) < 0.13 && fx < 1.1 && fy < 1.1) return gel[fx < 0.55 && fy > 0.5 ? 4 : 3];
  return y > 8.4 ? gel[3] : gel[2];
};
/** 여덟 모로 둥글린 층: 네모와 45도 돌린 네모를 겹친다. */
const round = (bone: string, r: number, lo: number, hi: number) => {
  const k = r * 0.76;
  add(bone, [-r, lo, -k], [r, hi - 0.25, k], jelly);
  add(bone, [-k, lo, -r], [k, hi, r], jelly);
  add(bone, [-r * 0.9, lo, -r * 0.55], [r * 0.9, hi - 0.5, r * 0.55], jelly, [0, 45, 0], [0, lo, 0]);
  add(bone, [-r * 0.55, lo, -r * 0.9], [r * 0.55, hi - 0.5, r * 0.9], jelly, [0, 45, 0], [0, lo, 0]);
};
round("body", 7.4, 0, 1.3);
round("body", 6.7, 0, 6.6);
round("top", 6, 6, 8.8);
round("top", 4.4, 8.4, 10.3);
add("tip", [-2, 10, -1.6], [2, 11.3, 2.2], jelly);
add("tip", [-1, 11, 0], [1, 12.4, 2], jelly, [-18, 0, 0]);
// 창문 같은 윤기
add("top", [1.6, 6.9, -6.25], [3.8, 8.3, -5.8], () => gel[4]);
add("top", [0.6, 7.6, -6.2], [1.1, 8.3, -5.8], () => gel[4]);
const FACE = [
  "................",
  "..KK........KK..",
  ".KHKK......KHKK.",
  ".KKKK......KKKK.",
  ".KKKK......KKKK.",
  "..KK........KK..",
  "rr....m..m....rr",
  "......mmmm......",
];
const SHUT = FACE.map((r, i) => (i === 4 ? ".KKKK......KKKK." : i > 0 && i < 6 ? "................" : r));
const INK = hex("#173a33"), CO: Record<string, ReturnType<typeof hex>> = { K: INK, H: hex("#e9fbe6"), r: hex("#a6dc7c"), m: hex("#1d5a45") };
for (const [bone, map] of [["faceOpen", FACE], ["faceBlink", SHUT]] as const)
  add(bone, [-4, 2.2, -6.95], [4, 6.2, -6.6], (t) => CO[map[Math.floor((6.2 - t.y) * 2)]?.[Math.floor((4 - t.x) * 2)]] ?? jelly(t));

/** 눌리고 늘어나는 정도 [시각, 높이]. 부피가 그대로이도록 옆은 반대로 움직인다. */
const squash = (keys: [number, number][]) => keys.map(([t, y]) => [t, 1 / Math.sqrt(y), y, 1 / Math.sqrt(y)] as [number, number, number, number]);
const idle: AnimDef = {
  name: "idle", length: 1.8, loop: "loop",
  tracks: {
    body: { scale: squash([[0, 1], [0.45, 0.93], [0.9, 1], [1.35, 1.05], [1.8, 1]]) },
    top: { rot: [[0, 0, 0, 2], [0.9, 0, 0, -2], [1.8, 0, 0, 2]] },
    tip: { rot: [[0, 0, 0, 6], [0.45, 5, 0, 0], [0.9, 0, 0, -6], [1.35, -5, 0, 0], [1.8, 0, 0, 6]] },
  },
};
const hop: AnimDef = {
  name: "walk", length: 0.8, loop: "loop",
  tracks: {
    root: { pos: [[0, 0, 0, 0], [0.18, 0, 0, 0], [0.4, 0, 7, 0], [0.62, 0, 0, 0], [0.8, 0, 0, 0]] },
    body: { scale: squash([[0, 0.92], [0.14, 0.68], [0.26, 1.24], [0.4, 1.06], [0.58, 1.16], [0.68, 0.66], [0.8, 0.92]]) },
    top: { rot: [[0, 0, 0, 0], [0.26, 8, 0, 0], [0.5, -8, 0, 0], [0.68, 6, 0, 0], [0.8, 0, 0, 0]] },
    tip: { rot: [[0, 0, 0, 0], [0.14, 10, 0, 0], [0.3, 24, 0, 0], [0.55, -26, 0, 0], [0.7, 14, 0, 0], [0.8, 0, 0, 0]] },
  },
};
export const slime: ModelDef = { name: "slime", bones, boxes, anims: [idle, hop], density: 2 };
