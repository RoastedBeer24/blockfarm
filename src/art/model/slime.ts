// 녹색 슬라임. 얼굴도 표정도 없다. 겉껍질(gel-slime)과 속(slime) 두 모델이 같은 뼈대로 움직인다.
// 겉껍질은 게임이 반투명한 젤리로 그린다 (src/render/gel.ts). 속에는 덩어리진 핵과 기포, 삼킨 것들이 떠 있다.
import { cel, from, hash, mat, type Paint, pick, sculpt } from "./kit";
import type { AnimDef, BoneDef, Key, ModelDef, V3 } from "./types";

const gel = from("#5fc95a"), pulp = from("#3f9f4a"), bone = from("#efe6cf"), gold = from("#f4c24a"), air = from("#d5f5bd");
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  // 바닥에 들러붙은 자락. 뛰면 늦게 떨어진다
  { name: "skirt", parent: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 0, 0] },
  { name: "core", parent: "body", pivot: [0, 5, 0] },
  { name: "top", parent: "body", pivot: [0, 7.2, 0] },
  { name: "tip", parent: "top", pivot: [0, 11, 0.4] },
];

// ---- 겉껍질: 층마다 네모와 45도 돌린 네모를 겹쳐 여덟 모로 둥글린다. 아래로 처지고 한쪽으로 살짝 기운다
const shell = sculpt(), wall: Paint = (t) => pick(gel, t.y < 2 ? 0.25 : t.y > 8 ? 0.75 : 0.5);
const slab = (b: string, r: number, lo: number, hi: number, x = 0, z = 0) => {
  const k = r * 0.74, d = r * 0.52;
  shell.add(b, [x - r, lo, z - k], [x + r, hi, z + k], wall);
  shell.add(b, [x - k, lo, z - r], [x + k, hi, z + r], wall);
  shell.add(b, [x - r * 0.93, lo, z - d], [x + r * 0.93, hi, z + d], wall, [0, 45, 0], [x, lo, z]);
  shell.add(b, [x - d, lo, z - r * 0.93], [x + d, hi, z + r * 0.93], wall, [0, 45, 0], [x, lo, z]);
};
slab("skirt", 8.2, 0, 0.8);
slab("skirt", 7.4, 0.7, 1.7, 0.2, 0);
// 흘러나온 자락과 방울
for (const [x, z, r, h] of [[7.6, -3.4, 1.9, 1], [-7.4, 3.8, 2.1, 0.9], [-4.6, -7.4, 1.7, 0.8], [3.6, 7.6, 2, 0.9], [-9.6, -1.4, 1, 0.7]]) shell.add("skirt", [x - r, 0, z - r], [x + r, h, z + r], wall, [0, x * 11, 0]);
for (const [r, lo, hi, x, z] of [[6.9, 1.2, 3, 0, 0], [7.4, 2.8, 5.4, 0, 0], [7.2, 5.2, 7.4, -0.1, 0.1]]) slab("body", r, lo, hi, x, z);
for (const [r, lo, hi, x, z] of [[6.7, 7.2, 8.8, -0.2, 0.2], [5.8, 8.6, 10, -0.3, 0.3], [4.6, 9.8, 11, -0.4, 0.4]]) slab("top", r, lo, hi, x, z);
slab("tip", 3, 10.8, 11.8, -0.5, 0.5);
// 옆구리를 타고 흐르는 살
for (const [x, z, y, w] of [[6.6, -2.6, 3, 1.9], [-6.4, -3, 2.4, 2.1], [-2.6, 6.9, 3.2, 2], [3, -6.8, 2, 1.7], [5, 5.2, 2.6, 2]]) shell.add("body", [x - w, y - 1, z - w], [x + w, y + 2.4, z + w], wall, [0, 45, 0]);
export const gelSlime: ModelDef = { name: "gel-slime", bones, boxes: shell.boxes, anims: [], density: 2 };

// ---- 속: 뭉친 핵, 기포, 삼킨 뼈다귀와 금화
const inside = sculpt();
const lump: Paint = (t) => pick(pulp, cel(t, { edge: false }) - (hash(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) < 0.25 ? 0.25 : 0));
inside.add("core", [-2.6, 2.6, -1.4], [1.6, 6, 2.6], lump, [0, 28, 0]);
inside.add("core", [-1.2, 4.6, -0.4], [2.4, 7.4, 2.8], lump, [0, -20, 0]);
inside.add("core", [-3.4, 3.4, 0.4], [-0.4, 5.4, 3.4], lump, [0, 50, 0]);
const p: V3 = [1.6, 2.6, -3.6], q: V3 = [4.6, 4.6, -1.6];
inside.bar("core", p, q, 0.8, 0.8, mat(bone));
for (const [e, s] of [[p, -1], [q, 1]] as const) for (const k of [-0.5, 0.5]) inside.add("core", [e[0] + s * 0.3 - 0.6, e[1] + k - 0.5, e[2] + s * 0.2 + k - 0.6], [e[0] + s * 0.3 + 0.6, e[1] + k + 0.5, e[2] + s * 0.2 + k + 0.6], mat(bone));
inside.add("core", [-4.6, 5.2, -3], [-2.4, 7.4, -2.5], (t) => gold[Math.abs(t.x + 3.5) < 0.5 && Math.abs(t.y - 6.3) < 0.5 ? 4 : t.nz ? 2 : 3], [0, 0, 24]);
for (const [x, y, z, r] of [[-1.8, 8, -2.4, 0.55], [3, 7.2, -2, 0.7], [0.6, 8.8, 1, 0.45], [-4.6, 3, -2.2, 0.6], [4.4, 6.2, 2.4, 0.55], [-3.6, 7.6, 2.6, 0.7], [0.2, 2, -4.6, 0.5]]) inside.add("top", [x - r, y - r, z - r], [x + r, y + r, z + r], (t) => air[t.ny > 0 || t.nx < 0 ? 4 : 3]);

/** 눌리고 늘어나는 정도 [시각, 높이]. 부피가 그대로이도록 옆은 반대로 움직인다. */
const squash = (keys: [number, number][]): Key[] => keys.map(([t, y]) => [t, 1 / Math.sqrt(y), y, 1 / Math.sqrt(y)]);
const idle: AnimDef = {
  name: "idle", length: 2.4, loop: "loop",
  tracks: {
    body: { scale: squash([[0, 1], [0.6, 0.9], [1.2, 1.02], [1.8, 1.07], [2.4, 1]]) },
    skirt: { scale: [[0, 1, 1, 1], [0.7, 1.06, 1, 1.06], [1.3, 1, 1, 1], [1.9, 0.96, 1, 0.96], [2.4, 1, 1, 1]] },
    top: { rot: [[0, 0, 0, 3], [0.6, 3, 0, 0], [1.2, 0, 0, -3], [1.8, -3, 0, 0], [2.4, 0, 0, 3]] },
    tip: { rot: [[0, 4, 0, 0], [0.6, 0, 0, 5], [1.2, -4, 0, 0], [1.8, 0, 0, -5], [2.4, 4, 0, 0]] },
    core: { rot: [[0, 0, 0, 0], [0.6, 5, 10, -4], [1.2, 0, 18, 0], [1.8, -5, 8, 4], [2.4, 0, 0, 0]], pos: [[0, 0, 0, 0], [0.9, 0, 0.5, 0], [1.8, 0, -0.3, 0], [2.4, 0, 0, 0]] },
  },
};
// 웅크렸다가, 바닥에 들러붙은 자락을 늘이며 떠오르고, 철퍼덕 퍼진다
const hop: AnimDef = {
  name: "walk", length: 1, loop: "loop",
  tracks: {
    root: { pos: [[0, 0, 0, 0], [0.26, 0, 0, 0], [0.5, 0, 6.5, 0], [0.7, 0, 0, 0], [1, 0, 0, 0]] },
    body: { scale: squash([[0, 0.96], [0.2, 0.62], [0.36, 1.34], [0.5, 1.08], [0.66, 1.2], [0.76, 0.56], [0.88, 1.1], [1, 0.96]]) },
    skirt: {
      pos: [[0, 0, 0, 0], [0.28, 0, 0, 0], [0.38, 0, -2.4, 0], [0.5, 0, 0.4, 0], [0.7, 0, 0, 0], [1, 0, 0, 0]],
      scale: [[0, 1, 1, 1], [0.2, 1.16, 1, 1.16], [0.38, 0.62, 2.6, 0.62], [0.5, 0.8, 1.4, 0.8], [0.68, 0.9, 1, 0.9], [0.78, 1.34, 0.9, 1.34], [1, 1, 1, 1]],
    },
    top: { rot: [[0, 0, 0, 0], [0.36, 10, 0, 0], [0.58, -10, 0, 0], [0.76, 8, 0, 0], [0.88, -4, 0, 0], [1, 0, 0, 0]] },
    tip: { rot: [[0, 0, 0, 0], [0.2, -8, 0, 0], [0.4, 22, 0, 0], [0.62, -24, 0, 0], [0.8, 16, 0, 0], [1, 0, 0, 0]] },
    // 속은 겉보다 한 박자 늦게 움직인다
    core: { pos: [[0, 0, 0, 0], [0.3, 0, -1.2, 0], [0.46, 0, -1, 0], [0.62, 0, 1.4, 0], [0.8, 0, -1, 0], [1, 0, 0, 0]] },
  },
};
export const slime: ModelDef = { name: "slime", bones, boxes: inside.boxes, anims: [idle, hop], density: 2 };
