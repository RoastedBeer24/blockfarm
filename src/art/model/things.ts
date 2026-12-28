// 농장의 물건: 집, 나무, 울타리, 작물, 허수아비, 상자, 우체통, 바위, 풀. 앞면은 +Z다. 16단위가 한 칸.
import { cel, cloth, flat, from, hash, hex, mat, on, type Paint, pick, sculpt, wood } from "./kit";
import type { ModelDef, V3 } from "./types";

type Hand = ReturnType<typeof sculpt>;
const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  return { name, bones: [{ name: "root", pivot: [0, 0, 0] }], boxes: h.boxes, anims: [], density: 2 };
};
const C = {
  wood: from("#a9744c"), pale: from("#d9ab74"), plaster: from("#f6e8cf"), roof: from("#d9665a"), stone: from("#a7a6b8"), leaf: from("#63b257"), leaf2: from("#8cc653"),
  blossom: from("#f7b3c8"), carrot: from("#f28a3c"), red: from("#e2504d"), cabbage: from("#9fd76c"), straw: from("#ecc874"), denim: from("#5d7fc0"), glass: from("#8fd3ea"), gold: from("#f4c24a"), soil: from("#7d5240"),
};
const leafy = (r = C.leaf): Paint => (t) => pick(r, cel(t, { low: Math.min(3, on(t).h * 0.3) }) - (hash(Math.floor(t.x / 1.5), Math.floor(t.y / 1.5), Math.floor(t.z / 1.5)) < 0.13 ? 0.25 : 0));
const rock: Paint = (t) => pick(C.stone, cel(t, { low: on(t).h * 0.3 }) - (hash(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2)) < 0.12 ? 0.25 : 0));

const tree = (name: string, r: typeof C.leaf, seed: number) =>
  make(name, (h) => {
    h.add("root", [-3, 0, -3], [3, 26, 3], wood(C.wood, -0.1));
    h.add("root", [-4.6, 0, -2], [4.6, 3, 2], wood(C.wood, -0.1), [0, 24, 0]);
    h.add("root", [-2, 0, -4.8], [2, 4, 4.8], wood(C.wood, -0.1), [0, 18, 0]);
    // 크기와 각도가 다른 덩어리를 어긋나게 뭉친다. 층층이 쌓인 떡처럼 보이지 않게 가운데를 비켜 놓는다
    const lump = (x: number, y: number, z: number, w: number, t: number, a: number) => h.add("root", [x - w, y, z - w], [x + w, y + t, z + w], leafy(r), [0, a, 0]);
    lump(0, 24, 0, 11, 17, 10 + seed * 20);
    lump(3 - seed * 2, 37, -2, 8.5, 12, 40 + seed * 14);
    lump(-2, 46, 1, 5, 7, 14);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + seed, d = 10 + hash(i, seed, 2) * 3, w = 5 + hash(i, seed, 1) * 2.6;
      lump(Math.cos(a) * d, 20 + (i % 2) * 8 + hash(i, seed) * 4, Math.sin(a) * d, w, w * 1.7, hash(seed, i) * 80);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09 + seed + 0.6;
      lump(Math.cos(a) * 8, 38 + hash(i, seed, 5) * 3, Math.sin(a) * 8, 4.4, 7.4, hash(seed, i, 3) * 80);
    }
  });
/** 작물이 앉는 자리는 한 칸(±8)이다. 잎은 사방으로 뻗은 막대. */
const leaves = (h: Hand, n: number, y: number, len: number, up: number, r = C.leaf, w = 2.4, turn = 0) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + turn, d: V3 = [Math.cos(a) * len, y + up, Math.sin(a) * len], m: V3 = [Math.cos(a) * len * 0.45, y + up * 0.85, Math.sin(a) * len * 0.45];
    h.bar("root", [0, y, 0], m, w * 0.6, 0.8, mat(r, { lift: -0.1 }));
    h.bar("root", m, d, w, 0.9, mat(r));
  }
};

export const things: ModelDef[] = [
  tree("tree-0", C.leaf, 0),
  tree("tree-1", C.leaf2, 1),
  tree("tree-blossom", C.blossom, 2),
  make("house", (h) => {
    const wall: Paint = (t) => pick(C.plaster, cel(t, { edge: false, low: 0 }) - (hash(Math.floor(t.x / 3 + t.z / 3), Math.floor(t.y / 1.5)) < 0.04 ? 0.25 : 0));
    const beam = wood(C.wood);
    h.add("root", [-37, 0, -29], [37, 5, 29], rock);
    h.add("root", [-35, 5, -27], [35, 38, 27], wall);
    for (const x of [-35.5, 32]) for (const z of [-27.5, 24]) h.add("root", [x, 4, z], [x + 3.5, 38, z + 3.5], beam);
    h.add("root", [-36, 35, 26.6], [36, 38, 28], beam);
    h.add("root", [34.6, 35, -27], [36, 38, 27], beam);
    h.add("root", [34.6, 19, -27], [35.8, 21, 27], beam);
    // 박공 안쪽을 채우는 벽
    for (let i = 0; i < 6; i++) h.add("root", [-34, 38 + i * 4, -24 + i * 4], [34, 42 + i * 4, 24 - i * 4], wall);
    // 기와지붕: 골이 지고 줄마다 어긋난다
    const tile: Paint = (t) => {
      const p = on(t), row = Math.floor(p.v / 5), x = p.u + (row & 1) * 4;
      if (p.n !== 1) return pick(C.roof, 0.25);
      return pick(C.roof, (t.ny > 0 ? 0.55 : 0.1) + (p.v % 5 < 0.6 ? -0.3 : p.v % 5 < 1.2 ? 0.2 : 0) - (x % 8 < 0.6 ? 0.25 : 0) + (hash(Math.floor(x / 8), row) < 0.16 ? 0.2 : 0));
    };
    h.add("root", [-41, 62.5, -0.8], [41, 66.5, 43], tile, [42, 0, 0], [0, 64, 0]);
    h.add("root", [-41, 62.5, -43], [41, 66.5, 0.8], tile, [-42, 0, 0], [0, 64, 0]);
    h.add("root", [-42, 64, -3], [42, 68.4, 3], mat(C.roof, { lift: -0.15 }));
    h.add("root", [18, 50, -16], [28, 76, -6], (t) => pick(C.stone, 0.5 + (Math.floor(t.y) % 4 === 0 ? -0.25 : 0) + (t.ny > 0 ? 0.25 : 0)));
    h.add("root", [16.5, 74, -17.5], [29.5, 77, -4.5], rock);
    // 문과 계단, 차양
    h.add("root", [-9, 4, 26.5], [9, 31, 28.4], beam);
    h.add("root", [-7, 4, 27.8], [7, 29, 29], (t) => (Math.abs(t.x) < 3.5 && t.y > 18 && t.y < 25 ? C.glass[Math.abs(t.x) < 0.5 ? 1 : t.y - t.x > 22 ? 3 : 2] : wood(from("#5a9a9a"))(t)));
    h.add("root", [4, 14, 28.8], [5.4, 16, 30], flat(C.gold[3]));
    h.add("root", [-11, 0, 28], [11, 3.4, 36], rock);
    h.add("root", [-12, 32, 26], [12, 34, 38], (t) => (Math.floor((t.x + 12) / 4) % 2 ? cloth(C.plaster)(t) : cloth(C.roof)(t)), [16, 0, 0], [0, 33, 27]);
    // 창: 앞 둘, 옆 하나. 화분을 달았다
    const pane = (a: number, y: number) => C.glass[Math.abs(a) < 0.6 || Math.abs(y - 21) < 0.6 ? 0 : a + y > 23 && a + y < 26 ? 4 : y > 21 ? 3 : 2];
    for (const x of [-22, 22]) {
      h.add("root", [x - 7, 13, 26.6], [x + 7, 29, 28.2], beam);
      h.add("root", [x - 5.5, 14.5, 27.4], [x + 5.5, 27.5, 28.6], (t) => (Math.abs(t.x - x) < 0.6 || Math.abs(t.y - 21) < 0.6 ? C.pale[3] : pane(t.x - x, t.y)));
      h.add("root", [x - 7.5, 9.5, 27.6], [x + 7.5, 13, 31.6], beam);
      for (let i = 0; i < 5; i++) {
        h.add("root", [x - 7 + i * 2.9, 12.6, 28], [x - 4.6 + i * 2.9, 14.6 + (i % 2), 31], mat(C.leaf));
        h.add("root", [x - 6.6 + i * 2.9, 14.4 + (i % 2), 28.6], [x - 5 + i * 2.9, 16 + (i % 2), 30.2], mat(i % 2 ? C.blossom : C.gold));
      }
    }
    h.add("root", [34.6, 13, -8], [36.2, 29, 8], beam);
    h.add("root", [35.4, 14.5, -6.5], [36.6, 27.5, 6.5], (t) => (Math.abs(t.z) < 0.6 || Math.abs(t.y - 21) < 0.6 ? C.pale[3] : pane(t.z, t.y)));
  }),
  make("fence", (h) => {
    h.add("root", [-1.8, 0, -1.8], [1.8, 13, 1.8], wood(C.pale));
    h.add("root", [-2.2, 12.6, -2.2], [2.2, 14, 2.2], wood(C.pale, 0.1));
    h.add("root", [1.6, 8.4, -0.9], [14.4, 10.8, 0.9], wood(C.pale), [0, 0, 1.6]);
    h.add("root", [1.6, 3.6, -0.9], [14.4, 6, 0.9], wood(C.pale), [0, 0, -1.4]);
  }),
  make("post", (h) => {
    h.add("root", [-1.8, 0, -1.8], [1.8, 13, 1.8], wood(C.pale));
    h.add("root", [-2.2, 12.6, -2.2], [2.2, 14, 2.2], wood(C.pale, 0.1));
  }),
  make("sprout", (h) => {
    h.add("root", [-0.6, 0, -0.6], [0.6, 3, 0.6], mat(C.leaf2));
    h.bar("root", [0, 2.8, 0], [3, 4.6, 0.6], 1.8, 0.8, mat(C.leaf2));
    h.bar("root", [0, 2.8, 0], [-3, 4.2, -0.6], 1.8, 0.8, mat(C.leaf2));
  }),
  make("carrot", (h) => {
    h.add("root", [-2.2, 0, -2.2], [2.2, 2.6, 2.2], mat(C.carrot, { lift: 0.1 }));
    h.add("root", [-1.2, 2.4, -1.2], [1.2, 3.2, 1.2], mat(C.leaf, { lift: -0.2 }));
    leaves(h, 5, 3, 4.6, 7, C.leaf, 2, 0.3);
    leaves(h, 3, 3, 2, 9.6, C.leaf2, 1.8, 1);
  }),
  make("cabbage", (h) => {
    const leaf: Paint = (t) => pick(C.cabbage, cel(t) + (on(t).n !== 1 && Math.abs(on(t).u - on(t).w / 2) < 0.5 ? 0.25 : 0));
    h.add("root", [-3.4, 0.6, -3.4], [3.4, 6.8, 3.4], leaf);
    h.add("root", [-2.6, 6.4, -2.6], [2.6, 7.8, 2.6], leaf, [0, 20, 0]);
    for (const [r, x, z] of [[[0, 0, -34], 4, 0], [[0, 0, 34], -4, 0], [[34, 0, 0], 0, 4], [[-34, 0, 0], 0, -4]] as [V3, number, number][])
      h.add("root", x ? [x - 0.5, 0, -3.6] : [-3.6, 0, z - 0.5], x ? [x + 0.5, 6, 3.6] : [3.6, 6, z + 0.5], mat(C.leaf, { lift: 0.05 }), r, [x, 0, z]);
  }),
  make("tomato", (h) => {
    h.add("root", [-0.7, 0, -0.7], [0.7, 17, 0.7], wood(C.pale));
    h.add("root", [-3.4, 5, -3.4], [3.4, 11, 3.4], leafy(), [0, 20, 0]);
    h.add("root", [-2.8, 10.6, -2.8], [2.8, 16, 2.8], leafy(), [0, 50, 0]);
    leaves(h, 4, 6, 5.6, 0.6, C.leaf, 2.6, 0.5);
    for (const [x, y, z] of [[3.4, 7, 2.4], [-3.2, 9, 2.8], [2.6, 11.6, -2.6], [0.4, 5.6, 4], [-3, 12.4, -1.4], [3, 13, 1.4]])
      h.add("root", [x - 1.4, y - 1.4, z - 1.4], [x + 1.4, y + 1.4, z + 1.4], (t) => (t.ny > 0.5 && on(t).side > 0.7 && on(t).low > 0.7 && on(t).top > 0.7 ? C.leaf[1] : mat(C.red)(t)));
  }),
  make("sunflower", (h) => {
    h.add("root", [-0.7, 0, -0.7], [0.7, 20, 0.7], mat(C.leaf));
    leaves(h, 3, 6, 5, 2.4, C.leaf, 3, 0.8);
    leaves(h, 2, 11, 4, 2, C.leaf, 2.6, 2);
    for (const a of [0, 45, 90, 135]) h.add("root", [-5.2, 20.4, 0.4], [5.2, 23, 1.4], mat(C.gold, { lift: 0.1 }), [0, 0, a], [0, 21.7, 1]);
    h.add("root", [-2.6, 19.1, 0.2], [2.6, 24.3, 2.2], mat(C.soil), [0, 0, 0]);
  }),
  make("scarecrow", (h) => {
    h.add("root", [-1, 0, -1], [1, 16, 1], wood(C.wood));
    h.add("root", [-11, 17, -0.9], [11, 18.8, 0.9], wood(C.wood));
    h.add("root", [-4, 11, -2.6], [4, 20, 2.6], cloth(C.denim));
    h.pair("root", [3.8, 15.6, -2], [9.6, 20, 2], cloth(C.denim));
    h.pair("root", [9.4, 16, -1.5], [11.6, 19.6, 1.5], mat(C.straw));
    h.add("root", [-3.4, 9, -2.2], [3.4, 11.4, 2.2], mat(C.straw, { grain: 0.3 }));
    h.add("root", [-1.5, 12.6, 2.4], [1.5, 15.6, 2.9], mat(C.gold));
    h.add("root", [-4.6, 20.4, -4], [4.6, 29, 4], (t) => {
      const x = Math.abs(t.x), y = t.y - 20.4;
      if (t.nz > 0.5 && ((x > 1.4 && x < 2.9 && y > 4 && y < 5.5) || (x < 2 && y > 1.8 && y < 2.4) || (x > 1.9 && x < 2.6 && y > 2.2 && y < 3))) return hex("#5a3a3c");
      if (t.nz > 0.5 && x > 2.8 && y > 2.6 && y < 3.6) return hex("#f0a07c");
      return cloth(from("#ecd3a4"))(t);
    });
    h.add("root", [-8, 28, -7.4], [8, 29.4, 7.4], mat(C.straw, { grain: 0.2 }), [0, 0, 4]);
    h.add("root", [-4.4, 29, -4], [4.4, 33.4, 4], (t) => (t.y < 30.6 ? C.red[t.nz ? 2 : 1] : mat(C.straw, { grain: 0.2 })(t)), [0, 0, 4], [0, 28, 0]);
  }),
  make("crate", (h) => {
    h.add("root", [-6.4, 0.5, -6.4], [6.4, 9, 6.4], wood(C.pale, -0.12));
    for (const y of [0, 7]) for (const s of [-1, 1]) {
      h.add("root", [-7, y, s * 6.6 - 0.7], [7, y + 2.6, s * 6.6 + 0.7], wood(C.pale));
      h.add("root", [s * 6.6 - 0.7, y, -7], [s * 6.6 + 0.7, y + 2.6, 7], wood(C.pale));
    }
    for (const [x, z, i] of [[-3.6, -3.4, 0], [0.4, -3.8, 1], [3.8, -2.6, 0], [-3.4, 0.8, 1], [0.8, 0.4, 0], [4, 1.8, 1], [-1.6, 4, 0], [2.6, 4.4, 1]])
      h.add("root", [x - 1.9, 8, z - 1.9], [x + 1.9, 11.4 + i, z + 1.9], mat(i ? C.red : C.carrot), [0, x * 14, 0]);
  }),
  make("mailbox", (h) => {
    h.add("root", [-1.2, 0, -1.2], [1.2, 12, 1.2], wood(C.wood));
    h.add("root", [-3.6, 11.4, -5], [3.6, 17, 5], mat(C.roof));
    h.add("root", [-2.6, 16.8, -5], [2.6, 18.4, 5], mat(C.roof));
    h.add("root", [-2.4, 13, 4.8], [2.4, 15, 5.4], flat(C.plaster[2]));
    h.add("root", [3.5, 14, 0], [4.4, 20, 1], flat(C.gold[2]));
    h.add("root", [3.5, 18, 0], [4.4, 20.4, 3.4], flat(C.gold[2]));
  }),
  make("rock", (h) => {
    h.add("root", [-7, 0, -5.6], [7, 7, 5.6], rock, [0, 16, 0]);
    h.add("root", [-4.6, 5, -3.6], [3, 11, 4], rock, [0, -14, 0]);
    h.add("root", [4, 0, 1], [10, 4.4, 7], rock, [0, 38, 0]);
  }),
  make("tuft", (h) => {
    for (const [x, z, dx, dz, y] of [[0, 0, 0.4, 0.4, 5], [1.4, 0.6, 2.4, 1, 3.8], [-1.4, 0.4, -2.4, 0.2, 4.2], [0.2, -1.2, 0.6, -2.2, 3.4]]) h.bar("root", [x, 0, z], [x + dx, y, z + dz], 1, 1, (t) => pick(C.leaf2, t.y < 1.5 ? 0.25 : t.y > y - 1.2 ? 0.75 : 0.5));
  }),
  make("flower", (h) => {
    for (const [x, z, y, r] of [[-1.6, 0.4, 5, 0], [1.8, -0.6, 6.4, 1], [0.6, 2, 4, 0]] as const) {
      h.add("root", [x - 0.4, 0, z - 0.4], [x + 0.4, y, z + 0.4], mat(C.leaf));
      h.add("root", [x - 1.5, y, z - 1.5], [x + 1.5, y + 1, z + 1.5], (t) => (Math.abs(t.x - x) < 0.6 && Math.abs(t.z - z) < 0.6 ? C.gold[2] : (r ? C.blossom : C.plaster)[t.ny > 0 ? 3 : 2]));
    }
  }),
];
