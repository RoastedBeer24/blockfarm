// 첫 몬스터 시안: 밤송이. 가시 껍질을 뒤집어쓴 알밤이 통통 튀어 다닌다. 화가 나면 몸을 말고 굴러온다.
import { cel, flat, from, hash, hex, mat, on, type Paint, pick, sculpt, WHITE } from "./kit";
import type { AnimDef, BoneDef, ModelDef, V3 } from "./types";

const shell = from("#a3b94a"), tip = from("#e6dc7a"), nut = from("#a5573a"), pale = from("#f2d3a2");
const { boxes, add, pair, bar } = sculpt();
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 1.5, 0] },
  { name: "shell", parent: "body", pivot: [0, 7, 2] },
  { name: "faceOpen", parent: "body", pivot: [0, 6, -5] },
  { name: "faceBlink", parent: "body", pivot: [0, 6, -5] },
  { name: "legR", parent: "root", pivot: [2.4, 2.4, 0] },
  { name: "legL", parent: "root", pivot: [-2.4, 2.4, 0] },
];
// 알밤: 아래는 옅고 위는 윤이 난다
const skin: Paint = (t) => {
  const p = on(t);
  if (p.n !== 1 && t.y < 3.4) return pick(pale, t.y < 2.4 ? 0.25 : 0.5);
  if (p.n !== 1 && t.y > 9 && t.y < 9.6 && t.x > 1 && t.x < 3.5) return nut[4];
  return pick(nut, cel(t, { low: 0 }));
};
add("body", [-5, 1.6, -4.6], [5, 10.4, 4.6], skin);
add("body", [-4, 10.2, -3.8], [4, 11.6, 3.8], skin);
const FACE = [
  ".bbb........bbb.",
  "...bb......bb...",
  ".KKKKK....KKKKK.",
  ".KHHKK....KHHKK.",
  ".KHHKK....KHHKK.",
  ".KKKKK....KKKKK.",
  ".KKKHK....KKKHK.",
  "..KKK......KKK..",
  "rr...mmmmmm...rr",
  "......TmmT......",
];
const SHUT = FACE.map((r, i) => (i === 6 ? ".KKKKK....KKKKK." : i > 1 && i < 8 ? "................" : r));
const INK = hex("#2c1624"), CO: Record<string, ReturnType<typeof hex>> = { K: INK, H: WHITE, b: nut[0], r: hex("#e8875e"), m: hex("#5e2230"), T: WHITE };
for (const [bone, map] of [["faceOpen", FACE], ["faceBlink", SHUT]] as const)
  add(bone, [-4, 3.5, -4.75], [4, 8.5, -4.5], (t) => CO[map[Math.floor((8.5 - t.y) * 2)]?.[Math.floor((4 - t.x) * 2)]] ?? skin(t));
// 가시 껍질: 뒤와 옆, 정수리를 덮고 이마에서 벌어진다
const husk: Paint = (t) => pick(shell, cel(t) - (hash(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) < 0.24 ? 0.25 : 0));
add("shell", [-6.2, 2.4, 0.4], [6.2, 11.8, 6.2], husk);
add("shell", [-6, 11, -3.6], [6, 13.2, 5], husk);
pair("shell", [4.8, 5.4, -1.8], [6.3, 12, 1], husk);
pair("shell", [2.2, 11, -5.4], [5.8, 13, -3.4], husk, [0, 0, -16]);
/** 가시: 뿌리는 풀빛, 끝은 노랗다. */
const spine = (p: V3, d: V3, l = 3.4, w = 1.3) => {
  const n = Math.hypot(...d), q = [0, 1, 2].map((k) => p[k] + (d[k] / n) * l) as V3, m = [0, 1, 2].map((k) => p[k] + (d[k] / n) * l * 0.6) as V3;
  bar("shell", p, m, w, w, mat(shell, { lift: 0.12 }));
  bar("shell", m, q, w * 0.6, w * 0.6, flat(tip[3]));
};
for (const [x, z] of [[-4.4, -2.4], [0, -2.8], [4.4, -2.4], [-2.4, 0.6], [2.4, 0.6], [-4.6, 3.4], [0, 3.8], [4.6, 3.4]]) spine([x, 12.4, z], [x * 0.16, 1, (z - 0.5) * 0.16]);
for (const s of [-1, 1]) for (const [y, z] of [[10.4, -1.6], [10, 2.4], [7.4, 0.2], [7, 4], [4.2, 2.2]]) spine([s * 5.8, y, z], [s, (y - 7) * 0.12, (z - 1) * 0.14], 3);
for (const [x, y] of [[-3.8, 10], [0, 10.6], [3.8, 10], [-2, 7.2], [2, 7.2], [-4, 4.4], [0, 4.2], [4, 4.4]]) spine([x, y, 5.8], [x * 0.14, (y - 7) * 0.14, 1], 3);
pair("legR", [1.2, 0, -2.2], [3.8, 2.6, 1.6], mat(nut, { lift: -0.2 }));
pair("legR", [1.1, 0, -2.9], [3.9, 1.1, -1.2], mat(nut));

const idle: AnimDef = {
  name: "idle", length: 1.6, loop: "loop",
  tracks: {
    body: { pos: [[0, 0, 0, 0], [0.8, 0, -0.6, 0], [1.6, 0, 0, 0]], rot: [[0, 0, 0, 2], [0.8, 0, 0, -2], [1.6, 0, 0, 2]] },
    shell: { rot: [[0, 0, 0, 0], [0.8, 4, 0, 0], [1.6, 0, 0, 0]] },
  },
};
const hop: AnimDef = {
  name: "walk", length: 0.6, loop: "loop",
  tracks: {
    root: { pos: [[0, 0, 0, 0], [0.12, 0, 0, 0], [0.32, 0, 5, 0], [0.5, 0, 0, 0], [0.6, 0, 0, 0]] },
    body: { pos: [[0, 0, -0.9, 0], [0.16, 0, 0.4, 0], [0.32, 0, 0.6, 0], [0.5, 0, -1, 0], [0.6, 0, -0.9, 0]], rot: [[0, -8, 0, 0], [0.2, 8, 0, 0], [0.4, -6, 0, 0], [0.6, -8, 0, 0]] },
    legR: { rot: [[0, 0, 0, 0], [0.32, 34, 0, 0], [0.5, 0, 0, 0], [0.6, 0, 0, 0]] },
    legL: { rot: [[0, 0, 0, 0], [0.32, -26, 0, 0], [0.5, 0, 0, 0], [0.6, 0, 0, 0]] },
    shell: { rot: [[0, 0, 0, 0], [0.24, -6, 0, 0], [0.5, 8, 0, 0], [0.6, 0, 0, 0]] },
  },
};
export const burr: ModelDef = { name: "burr", bones, boxes, anims: [idle, hop], density: 2 };
