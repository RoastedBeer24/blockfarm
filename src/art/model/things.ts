// 농장의 물건: 집, 나무, 울타리, 작물, 허수아비, 상자, 우체통, 바위, 풀. 앞면은 +Z다. 16단위가 한 칸.
import { type Ramp, cel, cloth, flat, from, hash, hex, mat, on, type Paint, pick, sculpt, wood } from "./kit";
import type { ModelDef, V3 } from "./types";

export type Hand = ReturnType<typeof sculpt>;
export const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  const bones = [{ name: "root", pivot: [0, 0, 0] as V3 }, ...(h.boxes.some((b) => b.bone === "bough") ? [{ name: "bough", parent: "root", pivot: [0, 0, 0] as V3 }] : [])];
  return { name, bones, boxes: h.boxes, anims: [], density: 2 };
};
export const C = {
  wood: from("#a9744c"), pale: from("#d9ab74"), plaster: from("#f6e8cf"), roof: from("#d9665a"), stone: from("#a7a6b8"), leaf: from("#63b257"), leaf2: from("#8cc653"),
  blossom: from("#f7b3c8"), carrot: from("#f28a3c"), red: from("#e2504d"), cabbage: from("#9fd76c"), straw: from("#ecc874"), denim: from("#5d7fc0"), glass: from("#8fd3ea"), gold: from("#f4c24a"), soil: from("#7d5240"), iron: from("#5b5f74"), moss: from("#7fae54"), crystal: from("#6fd6e8"),
};
const leafy = (r = C.leaf): Paint => (t) => pick(r, cel(t, { low: Math.min(3, on(t).h * 0.3) }) - (hash(Math.floor(t.x / 1.5), Math.floor(t.y / 1.5), Math.floor(t.z / 1.5)) < 0.13 ? 0.25 : 0));
export const rock: Paint = (t) => pick(C.stone, cel(t, { low: on(t).h * 0.3 }) - (hash(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2)) < 0.12 ? 0.25 : 0));

const tree = (name: string, r: typeof C.leaf, seed: number, k: string) =>
  make(name, (h) => {
    const skin = wood(TIMBER[k].bark, 0.05);
    h.add("root", [-3, 0, -3], [3, 40, 3], skin);
    h.add("root", [-4.6, 0, -2], [4.6, 3, 2], skin, [0, 24, 0]);
    h.add("root", [-2, 0, -4.8], [2, 4, 4.8], skin, [0, 18, 0]);
    // 크기와 각도가 다른 덩어리를 어긋나게 뭉친다. 층층이 쌓인 떡처럼 보이지 않게 가운데를 비켜 놓는다
    const lump = (x: number, y: number, z: number, w: number, t: number, a: number) => h.add("root", [x - w, y + 13, z - w], [x + w, y + 13 + t, z + w], leafy(r), [0, a, 0]);
    // 잎 속의 가지. 잎이 지거나 타면 드러난다
    for (const [y, a, l, up] of [[20, 0.5, 11, 9], [23, 2.7, 11, 10], [27, 4.4, 10, 9], [31, 1.4, 8, 9], [34, 3.6, 7, 8]] as const) {
      const c = Math.cos(a + seed), s = Math.sin(a + seed);
      h.bar("bough", [c * 1.5, y, s * 1.5], [c * l, y + up, s * l], 2.2, 2.2, skin);
      h.bar("bough", [c * l * 0.62, y + up * 0.62, s * l * 0.62], [c * l * 0.62 - s * 4.4, y + up + 3, s * l * 0.62 + c * 4.4], 1.4, 1.4, skin);
    }
    h.add("bough", [-1.7, 39, -1.7], [1.7, 48, 1.7], skin, [0, 20, 4]);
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

/** 나무마다의 빛깔: 짙은 데와 밝은 데, 껍질. 참나무는 꼬리가 없다. */
interface Timber { wood: Ramp; pale: Ramp; bark: Ramp }
const TIMBER: Record<string, Timber> = {
  "": { wood: C.wood, pale: C.pale, bark: from("#7d5a44") },
  "-pine": { wood: from("#c79a58"), pale: from("#ecd08c"), bark: from("#b0744c") },
  "-cherry": { wood: from("#8e4638"), pale: from("#cf7a62"), bark: from("#7a4048") },
};
const inWoods = (name: string, f: (P: Timber) => (h: Hand) => void): ModelDef[] => Object.entries(TIMBER).map(([k, P]) => make(name + k, f(P)));
/** 통나무의 겉과 마구리. 벚나무는 가로로 줄이 간다. */
const barkOf = (P: Timber, k: string): Paint => (t) => (Math.abs(t.ny) > 0.5 ? pick(P.pale, 0.35 + (Math.floor(Math.max(Math.abs(t.x), Math.abs(t.z)) * 1.4) % 2) * 0.3) : k === "-cherry" ? pick(P.bark, cel(t) - (Math.floor(t.y * 1.1) % 3 === 0 && hash(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) < 0.7 ? -0.3 : 0)) : wood(P.bark)(t));
/** 보관 상자: 뚜껑(lid)이 뒤쪽 경첩을 축으로 열린다. 속은 비어 있어 열면 안이 보인다. */
const chest = (name: string, P: Timber): ModelDef => {
  const h = sculpt(), side = wood(P.wood), rim = wood(P.pale, 0.05), iron = mat(C.iron, { lift: 0.12 }), dark = from("#4a3a34"), inner: Paint = (t) => pick(dark, 0.35 + t.y * 0.05);
  // 바닥과 네 벽. 바닥은 풀이 뚫고 나와 보이지 않게 높다. 앞뒤 벽은 옆 벽 사이에 끼운다
  h.add("root", [-5.9, 0.6, -4], [5.9, 5, 4], inner);
  for (const s of [-1, 1]) {
    h.add("root", [s * 6.45 - 0.55, 0.5, -4.9], [s * 6.45 + 0.55, 6.6, 4.9], (t) => (t.nx * s < -0.5 ? inner(t) : side(t)));
    h.add("root", [-5.9, 0.5, s * 4.45 - 0.45], [5.9, 6.55, s * 4.45 + 0.45], (t) => (t.nz * s < -0.5 ? inner(t) : side(t)));
    // 받침 나무와 위쪽 테
    h.add("root", [-7.3, 0, s * 4.7 - 0.6], [7.3, 1.5, s * 4.7 + 0.6], rim);
    h.add("root", [s * 6.8 - 0.5, 0.05, -4.1], [s * 6.8 + 0.5, 1.45, 4.1], rim);
    // 앞뒤를 감은 쇠띠
    for (const x of [-4.3, 4.3]) h.add("root", [x - 0.8, 1.5, s * 5.05 - 0.25], [x + 0.8, 6.5, s * 5.05 + 0.25], iron);
  }
  // 뚜껑: 앞뒤로 둥글게 세 층
  h.add("lid", [-7.05, 6.75, -5.1], [7.05, 8.7, 5.1], rim);
  h.add("lid", [-6.8, 8.7, -4.5], [6.8, 10, 4.5], side);
  h.add("lid", [-6.6, 10, -2.9], [6.6, 11, 2.9], side);
  for (const x of [-4.3, 4.3]) {
    h.add("lid", [x - 0.8, 6.9, -5.4], [x + 0.8, 9, 5.4], iron);
    h.add("lid", [x - 0.8, 9, -4.8], [x + 0.8, 10.3, 4.8], iron);
    h.add("lid", [x - 0.8, 10.3, -3.2], [x + 0.8, 11.3, 3.2], iron);
  }
  h.add("lid", [-1.3, 5, 5.15], [1.3, 8.2, 5.95], mat(C.gold));
  h.add("lid", [-0.4, 5.7, 5.8], [0.4, 6.9, 6.1], flat(dark[1]));
  return { name, bones: [{ name: "root", pivot: [0, 0, 0] }, { name: "lid", parent: "root", pivot: [0, 6.75, -5.1] }], boxes: h.boxes, anims: [], density: 2 };
};

/** 여덟 모의 테. 바깥 반지름 r, 안쪽 반지름 q. */
const ring = (h: Hand, r: number, q: number, lo: number, hi: number, p: Paint) => {
  for (let i = 0; i < 8; i++) h.add("root", [-r * 0.415, lo, q], [r * 0.415, hi, r], p, [0, i * 45, 0], [0, 0, 0]);
};
/** 그릇의 바닥: 안은 어둡고 밖은 제 빛깔이다. */
const floorOf = (p: Paint): Paint => (t) => (t.ny < -0.5 ? p(t) : from("#4a3a34")[1]);
/** 통: 배가 부른 널과 쇠테. 물통은 뚜껑이 없어 물이 보인다. */
const barrel = (h: Hand, wet: boolean) => {
  if (wet) {
    // 물통은 속이 비었다. 담긴 만큼의 높이에 게임이 수면을 그린다 (src/play/water.ts)
    const pale = wood(from("#8f7a63"), 0.02), band = mat(C.iron, { lift: 0.1 }), inside: Paint = (t) => (Math.abs(t.nz) > 0.5 && t.z < 4.75 && t.nz < 0 ? pick(from("#5d4a3e"), 0.4) : pale(t));
    ring(h, 5, 4.1, 0, 3.4, inside), ring(h, 5.7, 4.6, 3.2, 12, inside), ring(h, 5.1, 4.1, 11.8, 15.6, inside);
    for (const [lo, hi, r] of [[1.4, 2.6, 5.35], [5, 6, 6.05], [9.2, 10.2, 6.05], [13, 14.2, 5.45]]) ring(h, r, r - 0.5, lo, hi, band);
    h.add("root", [-4.2, 0.1, -1.9], [4.2, 0.9, 1.9], floorOf(pale)), h.add("root", [-1.9, 0.12, -4.2], [1.9, 0.88, 4.2], floorOf(pale)), h.add("root", [-3.1, 0.14, -3.1], [3.1, 0.86, 3.1], floorOf(pale));
    return;
  }
  const stave = wood(wet ? from("#8f7a63") : C.wood, 0.02), hoop = mat(C.iron, { lift: 0.1 });
  // 물통의 위쪽은 속을 비워 둔다. 물은 게임이 그 안에 출렁이게 그린다 (src/play/water.ts)
  for (const [r, lo, hi, p] of [[4.9, 0, 3.4, stave], [5.6, 3.2, 11.8, stave], [5.3, 1.4, 2.6, hoop], [6, 5, 6, hoop], [6, 9, 10, hoop], ...(wet ? [] : [[4.9, 11.6, 15, stave], [5.3, 12.4, 13.6, hoop]])] as [number, number, number, Paint][]) {
    h.add("root", [-r, lo, -r * 0.62], [r, hi, r * 0.62], p);
    h.add("root", [-r * 0.62, lo, -r], [r * 0.62, hi, r], p);
    h.add("root", [-r * 0.86, lo + 0.1, -r * 0.86], [r * 0.86, hi - 0.1, r * 0.86], p);
  }
  if (!wet) return h.add("root", [-3.6, 14.4, -3.6], [3.6, 15.2, 3.6], (t) => (t.ny < 0.5 ? C.wood[1] : wood(C.pale)(t)));
  ring(h, 5.1, 4, 11.6, 15.6, stave);
  ring(h, 5.5, 4.9, 12.6, 13.8, hoop);
  h.add("root", [-3.9, 11.7, -3.9], [3.9, 12, 3.9], flat(from("#2d6f9e")[1]), [0, 22.5, 0]);
};

/** 밭의 허수아비. 예전부터 서 있던 것과 만들어 세우는 것이 같은 모습이다. */
const scarecrow = (h: Parameters<Parameters<typeof make>[1]>[0]): void => {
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
  };
export const things: ModelDef[] = [
  ...Object.entries(TIMBER).map(([k, P]) => chest(`chest${k}`, P)),
  tree("tree-0", C.leaf, 0, "-pine"),
  tree("tree-1", C.leaf2, 1, ""),
  tree("tree-blossom", C.blossom, 2, "-cherry"),
  make("house", (h) => {
    const wall: Paint = (t) => pick(C.plaster, cel(t, { edge: false, low: 0 }) - (hash(Math.floor(t.x / 3 + t.z / 3), Math.floor(t.y / 1.5)) < 0.04 ? 0.25 : 0));
    const beam = wood(C.wood);
    h.add("root", [-37, 0, -29], [37, 5, 29], rock);
    h.add("root", [-35, 5, -27], [35, 38, 27], wall);
    // 허리 높이까지 쌓은 돌벽과 모서리 돌
    h.add("root", [-35.8, 4, -27.8], [35.8, 11, 27.8], (t) => {
      const p = on(t), row = Math.floor(p.v / 2.4), x = p.u + (row & 1) * 2.6, id = Math.floor(x / 5.2);
      if (p.n === 1) return C.stone[3];
      return pick(C.stone, 0.5 + (hash(id, row, t.nx) - 0.5) * 0.5 + (p.v % 2.4 < 0.5 ? -0.4 : p.v % 2.4 > 1.9 ? 0.2 : 0) - (x % 5.2 < 0.5 ? 0.4 : 0));
    });
    // 벽의 빗댄 나무
    for (const s of [-1, 1]) h.add("root", [s * 33 - 1, 11, 26.8], [s * 33 + 1, 37, 27.9], beam, [0, 0, s * 9], [s * 33, 24, 27]);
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
    // 박공에 단 깃발과 문 위의 등불
    h.add("root", [35.4, 30, -3.4], [36.6, 44, 3.4], (t) => (Math.abs(t.z) + Math.abs(t.y - 38) * 0.8 < 1.8 ? C.gold[3] : on(t).low < 1 ? C.gold[2] : cloth(from("#4a6fb5"))(t)));
    h.add("root", [34.8, 43.4, -4.2], [37.4, 44.8, 4.2], beam);
    for (const x of [-11.5, 11.5]) {
      h.add("root", [x - 0.6, 27, 27.5], [x + 0.6, 28.2, 31.4], flat(C.iron[1]));
      h.add("root", [x - 1.5, 22.6, 29], [x + 1.5, 26.4, 32], (t) => (on(t).side < 0.5 || t.ny ? C.iron[1] : C.gold[4]));
      h.add("root", [x - 1.9, 26.2, 28.6], [x + 1.9, 27.1, 32.4], flat(C.iron[1]));
    }
    // 문과 계단
    h.add("root", [-9, 4, 26.5], [9, 31, 28.4], beam);
    h.add("root", [-7, 4, 27.8], [7, 29, 29], (t) => (Math.abs(t.x) < 3.5 && t.y > 18 && t.y < 25 ? C.glass[Math.abs(t.x) < 0.5 ? 1 : t.y - t.x > 22 ? 3 : 2] : (Math.abs(t.y - 9) < 0.8 || Math.abs(t.y - 26.6) < 0.8 ? C.iron[2] : wood(C.wood, 0.1)(t))));
    h.add("root", [4, 14, 28.8], [5.4, 16, 30], flat(C.gold[3]));
    h.add("root", [-11, 0, 28], [11, 3.4, 36], rock);
    h.add("root", [-10.5, 31, 26.4], [10.5, 33.4, 31], wood(C.wood, -0.1), [14, 0, 0], [0, 32, 27]);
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
  // 농장을 두른 돌담: 한 칸짜리를 이어 놓는다. 돌의 길이를 달리한 두 벌을 섞는다
  ...[0, 1, 2].map((k) => make(`wall-${k}`, (h) => {
    const moss: Paint = (t) => (hash(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2) + k * 7) < (t.ny > 0.5 ? 0.5 : t.y > 14 ? 0.2 : t.y < 3 ? 0.24 : 0.05) ? pick(C.leaf, cel(t, { low: 3 }) - 0.1) : rock(t));
    // 틈으로 보이는 어두운 속
    h.add("root", [0, 0, -2.7], [16, 14.4, 2.7], (t) => pick(C.stone, 0.08 + t.y * 0.004));
    const rows: [number, number, number[]][] = [[0, 4.9, [[0.2, 6.6, 15.8], [0.2, 9.2, 15.8], [0.2, 5, 10.6, 15.8]][k]], [5.2, 9.7, [[0.2, 4.4, 11, 15.8], [0.2, 3.6, 8.2, 15.8], [0.2, 7.6, 15.8]][k]], [10, 14.2, [[0.2, 8.4, 15.8], [0.2, 6.2, 12, 15.8], [0.2, 4.6, 11.4, 15.8]][k]]];
    rows.forEach(([lo, hi, cuts], j) => cuts.slice(1).forEach((to, i) => { const out = 3.3 + hash(i, j, k) * 0.7; h.add("root", [cuts[i] + (i ? 0.35 : 0), lo, -out], [to, hi - hash(j, i, k + 3) * 0.5, out], moss); }));
    // 덮개돌
    h.add("root", [0.1, 14.2, -4.3], [k === 1 ? 9 : 15.9, 16.8, 4.3], moss);
    if (k === 1) h.add("root", [9.4, 14.2, -4.1], [15.9, 16.4, 4.1], moss);
  })),
  // 무너진 담: 아랫단만 남고 돌이 흩어져 있다. 야생동물이 이리로 넘어온다
  make("wall-gap", (h) => {
    const moss: Paint = (t) => (hash(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2) + 5) < (t.ny > 0.5 ? 0.5 : 0.2) ? pick(C.leaf, cel(t, { low: 2 }) - 0.1) : rock(t));
    for (const [x, x1, y, d] of [[0.2, 5.2, 4.6, 3.6], [5.6, 10.2, 3.2, 3.9], [10.6, 15.8, 4.2, 3.5]]) h.add("root", [x, 0, -d], [x1, y, d], moss);
    h.add("root", [1.2, 4.6, -2.6], [4.6, 6.8, 2.2], moss, [0, 9, 0]);
    for (const [x, z, s, a] of [[3, 6.4, 2, 20], [8.6, -6.2, 1.7, 40], [12.6, 6, 1.5, -25], [7, 6.8, 1.1, 10]]) h.add("root", [x - s, 0, z - s], [x + s, s * 1.2, z + s], moss, [0, a, 0]);
  }),
  make("pillar", (h) => {
    const moss: Paint = (t) => (hash(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2)) < (t.ny > 0.5 ? 0.4 : 0.07) ? pick(C.leaf, cel(t, { low: 3 }) - 0.1) : rock(t));
    h.add("root", [-5.6, 0, -5.6], [5.6, 5, 5.6], moss);
    for (let i = 0; i < 4; i++) h.add("root", [-4.9 + (i % 2) * 0.3, 5 + i * 5.2, -4.7 - (i % 2) * 0.3], [4.8 + (i % 2) * 0.3, 10 + i * 5.2, 4.9 - (i % 2) * 0.2], moss);
    h.add("root", [-6, 25.8, -6], [6, 28.6, 6], moss);
    h.add("root", [-3.6, 28.6, -3.6], [3.6, 31, 3.6], moss);
  }),
  // 마을로 가는 문: 두 짝이 닫혀 있다. 길이는 두 칸 반이고 +X로 뻗는다
  make("gate", (h) => {
    for (const s of [0, 1]) {
      const x0 = s ? 20.3 : 0.2;
      for (let i = 0; i < 5; i++) h.add("root", [x0 + i * 3.94, 1.2, -0.9], [x0 + i * 3.94 + 3.7, 21 + (s ? 4 - i : i) * 0.9, 0.9], wood(C.wood, (i % 2) * 0.12 - 0.06));
      for (const y of [4, 16]) for (const z of [-1, 1]) h.add("root", [x0 + 0.1, y, z * 1.3 - 0.4], [x0 + 19.3, y + 2.6, z * 1.3 + 0.4], wood(C.pale, -0.05));
      for (const y of [4.6, 16.6]) for (const z of [-1, 1]) h.add("root", [s ? x0 + 10 : x0 - 0.1, y, z * 1.9 - 0.25], [s ? x0 + 19.5 : x0 + 9.4, y + 1.4, z * 1.9 + 0.25], mat(C.iron, { lift: 0.1 }));
    }
    h.add("root", [14.6, 10, -1.9], [25.6, 12.4, -0.95], mat(C.iron)), h.add("root", [14.6, 10, 0.95], [25.6, 12.4, 1.9], mat(C.iron));
    for (const z of [-1, 1]) h.add("root", [18.4, 9, z * 2.2 - 0.5], [21.8, 13.2, z * 2.2 + 0.5], mat(C.gold));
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
  make("scarecrow", scarecrow),
  make("bed-scare", scarecrow),
  // 훈련용 허수아비: 짚을 채운 자루 몸통에 낡은 방패와 투구
  make("dummy", (h) => {
    const sack: Paint = (t) => pick(from("#d9b988"), cel(t) - (Math.floor(t.y) % 5 === 0 && on(t).n !== 1 ? 0.25 : 0));
    h.add("root", [-1.6, 0, -1.6], [1.6, 12, 1.6], wood(C.wood));
    h.add("root", [-5.6, 0, -1.4], [5.6, 1.8, 1.4], wood(C.wood, -0.1), [0, 45, 0], [0, 0, 0]);
    h.add("root", [-5.6, 0.1, -1.4], [5.6, 1.7, 1.4], wood(C.wood, -0.1), [0, -45, 0], [0, 0, 0]);
    h.add("root", [-9.4, 17, -1.1], [9.4, 19.2, 1.1], wood(C.pale));
    h.add("root", [-4.2, 9.6, -3], [4.2, 20.6, 3], sack);
    h.add("root", [-3.6, 8.2, -2.4], [3.6, 10.2, 2.4], mat(C.straw, { grain: 0.3 }));
    h.add("root", [-4.5, 13.4, -3.3], [4.5, 15.2, 3.3], mat(C.wood, { lift: -0.2 }));
    h.add("root", [-3, 20.4, -2.8], [3, 26, 2.8], sack);
    h.add("root", [-3.6, 23.6, -3.4], [3.6, 27.4, 3.4], mat(C.iron, { lift: 0.25 }));
    h.add("root", [-0.7, 27, -3.6], [0.7, 28.6, 3.6], mat(C.iron));
    h.add("root", [-4.2, 23, -4], [4.2, 24.2, 4], mat(C.iron));
    h.add("root", [6, 12.6, 0.8], [11.4, 21.4, 2.2], (t) => (on(t).side < 0.8 || on(t).low < 0.8 || on(t).top < 0.8 ? C.iron[2] : Math.abs(t.x - 8.7) < 0.7 || Math.abs(t.y - 17) < 0.7 ? C.plaster[2] : wood(from("#4a6fb5"))(t)));
    h.pair("root", [8.6, 16.6, -0.9], [10.2, 19.6, 0.9], mat(C.straw, { grain: 0.3 }));
  }),
  // 토막 낸 통나무: 세워 만들고, 눕힌 모습은 게임이 돌려서 보인다
  ...Object.entries(TIMBER).flatMap(([k, P]) => {
    const skin = barkOf(P, k), body = (h: Hand, r: number, top: number) => {
      for (const [a, b, c] of [[1, 0.55, 0], [0.55, 1, 0.06], [0.84, 0.84, 0.03]] as const) h.add("root", [-r * a, c, -r * b], [r * a, top - c, r * b], skin);
    };
    return [
      make(`log${k}`, (h) => { body(h, 3.1, 15.2), h.add("root", [2.5, 9, -0.7], [4.4, 10.3, 0.6], skin, [0, 0, 24], [2.6, 9.6, 0]); }),
      make(`loot-plank${k}`, (h) => {
        // 켜서 쌓은 판자 세 장. 마구리에 나이테가 보인다
        const board = (r: Ramp): Paint => (t) => (Math.abs(t.nx) > 0.5 ? pick(P.pale, 0.55 + (Math.floor(on(t).u * 2) % 2 ? 0 : 0.2)) : wood(r)(t));
        h.add("root", [-4.4, 0, -2.4], [4.4, 1.1, -0.1], board(P.pale), [0, 4, 0]);
        h.add("root", [-4.2, 0, 0.2], [4.5, 1.1, 2.5], board(P.wood), [0, -3, 0]);
        h.add("root", [-4.4, 1.15, -1.3], [4.2, 2.2, 1.2], board(P.pale), [0, -12, 0]);
      }),
    ];
  }),
  // 톱질대: X자 다리 둘에 통나무를 걸친다
  make("saw", (h) => {
    for (const x of [-5, 5]) {
      h.bar("root", [x, 0, -4.8], [x, 10.6, 3.4], 1.7, 1.5, wood(C.pale)), h.bar("root", [x + (x > 0 ? -1.7 : 1.7), 0, 4.8], [x + (x > 0 ? -1.7 : 1.7), 10.6, -3.4], 1.7, 1.5, wood(C.wood, 0.05));
    }
    h.add("root", [-6.4, 2.6, -0.8], [6.4, 4.2, 0.8], wood(C.wood)), h.add("root", [-6, 5.4, -0.7], [6, 6.8, 0.7], wood(C.pale, -0.05));
    h.add("root", [-2.4, 0, 1.6], [0.6, 0.5, 4.4], flat(C.pale[3])), h.add("root", [0.8, 0, -3.6], [3, 0.45, -1.4], flat(C.pale[4]));
  }),
  // 톱: 손에서 앞으로 뻗는다
  make("handsaw", (h) => {
    h.add("root", [-0.5, -1.5, -1.6], [0.5, 1.7, 1.4], wood(C.wood));
    h.add("root", [-0.16, -1.3, -11.6], [0.16, 1.5, -1.5], mat(from("#c9d2de"), { lift: 0.1 }));
    for (let i = 0; i < 6; i++) h.add("root", [-0.15, -1.9, -11.2 + i * 1.6], [0.15, -1.25, -10.4 + i * 1.6], mat(from("#c9d2de"), { lift: 0.25 }), [0, 0, 0]);
  }),
  make("loot-stick", (h) => {
    const bark = wood(from("#8f6448"));
    h.bar("root", [-5, 0.6, -1.4], [5, 1.1, 1.2], 1.1, 1.1, bark), h.bar("root", [0.6, 1, 0.1], [3.6, 2.6, -2.6], 0.8, 0.8, bark), h.bar("root", [-2.4, 0.8, -0.6], [-4.4, 1.6, 2.2], 0.75, 0.75, bark);
    h.add("root", [3.2, 2.2, -3.4], [4.8, 2.7, -2], mat(C.leaf2), [0, 30, 0]);
  }),
  make("loot-firewood", (h) => {
    const split: Paint = (t) => (t.ny > 0.4 || Math.abs(t.nx) > 0.5 ? wood(C.pale)(t) : wood(from("#7d5a44"))(t));
    h.add("root", [-4.2, 0, -2.7], [4.2, 1.9, -0.4], split, [0, 5, 0]), h.add("root", [-4, 0, 0.3], [4.3, 2, 2.6], split, [0, -6, 0]), h.add("root", [-4.1, 2, -1.3], [4, 3.9, 1], split, [0, 14, 0]);
  }),
  make("loot-skewer", (h) => {
    for (const [x, a] of [[-1, 6], [0.6, -5]] as const) h.add("root", [x - 0.3, -4.4, -0.3 + x * 0.3], [x + 0.3, 4.6, 0.3 + x * 0.3], wood(C.pale, 0.1), [0, 0, a]), h.add("root", [x - 0.16, 4.5, -0.16 + x * 0.3], [x + 0.16, 5.6, 0.16 + x * 0.3], wood(C.pale, 0.3), [0, 0, a], [x, 0, 0]);
  }),
  // 꼬치구이 셋: 채소, 버섯, 과일
  ...([["loot-kebab", ["#e58a3a", "#6fae4c", "#d9524a", "#e8b44c"]], ["loot-kebabMush", ["#b98a62", "#e6d3b4", "#9a6a4a", "#dcbf98"]], ["loot-kebabFruit", ["#d9524a", "#f0b24a", "#a45a9a", "#f2d06a"]]] as [string, string[]][]).map(([name, hues], k) => make(name, (h) => {
    h.add("root", [-0.3, -3.4, -0.3], [0.3, 7.6, 0.3], wood(C.pale));
    hues.forEach((hue, i) => {
      const r = from(hue), y = -0.8 + i * 1.95, w = 1.55 - (i % 2) * 0.2, seared: Paint = (t) => (on(t).n !== 1 && hash(Math.floor(t.x * 2), Math.floor(t.y * 2), Math.floor(t.z * 2) + k) < 0.16 ? r[0] : mat(r, { lift: 0.08 })(t));
      if (k === 1) h.add("root", [-w, y + 0.7, -w], [w, y + 1.7, w], seared, [0, i * 21, 0]), h.add("root", [-0.7, y - 0.05, -0.7], [0.7, y + 0.75, 0.7], mat(from("#efe2c8")), [0, i * 21, 0]);
      else h.add("root", [-w, y, -w], [w, y + 1.75, w], seared, [0, i * 23 + 8, 0]), k === 2 && h.add("root", [-w * 0.6, y + 0.2, -w * 1.12], [w * 0.6, y + 1.5, w * 1.12], seared, [0, i * 23 + 8, 0]);
    });
  })),
  // 들고 던질 수 있는 것들
  make("barrel", (h) => barrel(h, false)),
  make("water", (h) => barrel(h, true)),
  ...inWoods("pail", (P) => (h) => {
    const stave = wood(P.pale, -0.05), hoop = mat(C.iron, { lift: 0.1 });
    h.add("root", [-2.7, 0, -2.7], [2.7, 1, 2.7], flat(from("#2d6f9e")[0]), [0, 22.5, 0]);
    ring(h, 3.4, 2.5, 0, 6.4, stave);
    ring(h, 3.7, 3.3, 1, 1.9, hoop);
    ring(h, 3.7, 3.3, 4.6, 5.5, hoop);
    h.pair("root", [3.2, 6, -0.5], [3.9, 9, 0.5], mat(C.iron));
    h.add("root", [-3.9, 8.6, -0.5], [3.9, 9.4, 0.5], mat(C.iron, { lift: 0.2 }));
  }),
  make("jar", (h) => {
    // 속이 빈 항아리: 배가 부르고 목이 조금 좁다. 위에서 담긴 것이 보인다
    const r = from("#c9764f"), dark = from("#6e3b30"), clay: Paint = (t) => (t.nz < -0.5 ? pick(dark, 0.45) : on(t).n !== 1 && t.y > 4.6 && t.y < 5.4 ? C.plaster[2] : mat(r)(t));
    ring(h, 2.9, 1.6, 0, 1, clay), ring(h, 3.8, 2.8, 0.9, 6.2, clay), ring(h, 3, 2.2, 6, 7.6, clay), ring(h, 3.5, 2.2, 7.5, 8.8, clay);
    h.add("root", [-2.9, 0.3, -1.4], [2.9, 1.1, 1.4], floorOf(mat(r))), h.add("root", [-1.4, 0.32, -2.9], [1.4, 1.08, 2.9], floorOf(mat(r))), h.add("root", [-2.1, 0.34, -2.1], [2.1, 1.06, 2.1], floorOf(mat(r)));
  }),
  make("boulder", (h) => {
    h.add("root", [-6.4, 0, -5], [6.4, 9.4, 5], rock, [0, 14, 0]);
    h.add("root", [-5, 0.2, -6.4], [5, 8.6, 6.4], rock, [0, 14, 0]);
    h.add("root", [-4.4, 8, -4], [4, 11.2, 4], rock, [0, -12, 0]);
  }),
  // 횃불: 가늘고 긴 자루에 역청 먹인 천을 층층이 감고 끈으로 동였다. 불빛은 불꽃이 낸다 (머리에 주황을 칠하면 꺼져도 타는 것 같다)
  make("torch", (h) => {
    const tar = from("#4a3a3c"), wrap = (lift: number): Paint => (t) => pick(tar, on(t).n !== 1 && on(t).low < 0.5 ? 0.2 : 0.5 + lift);
    h.add("root", [-0.65, 0, -0.65], [0.65, 8.4, 0.65], wood(C.wood));
    h.add("root", [-0.9, 2.2, -0.9], [0.9, 3.8, 0.9], mat(from("#8a5a44")));
    ring(h, 1.15, 0.6, 7.2, 8.1, mat(from("#b98a5a")));
    ring(h, 1.45, 0.8, 8, 9.2, wrap(-0.1));
    ring(h, 1.65, 0.9, 9.1, 10.4, wrap(0.05));
    ring(h, 1.35, 0.75, 10.3, 11.4, wrap(-0.05));
    h.add("root", [-0.75, 11.2, -0.75], [0.75, 11.9, 0.75], wrap(-0.2));
    h.add("root", [1.2, 6.6, -0.5], [1.6, 8.4, 0.4], wrap(0.1), [0, 0, 10]);
  }),
  make("campfire", (h) => {
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785, x = Math.cos(a) * 6, z = Math.sin(a) * 6;
      h.add("root", [x - 1.9, 0, z - 1.6], [x + 1.9, 2.2 + (i % 3) * 0.5, z + 1.6], rock, [0, -a * 57.3 + 90, 0]);
    }
    for (const a of [20, 80, 140]) h.add("root", [-4.6, 1 + a / 90, -1], [4.6, 2.8 + a / 90, 1], (t) => (Math.abs(t.x) < 2 && Math.abs(t.z) < 2 ? hex("#ff9a3c") : wood(C.wood, -0.15)(t)), [0, a, 0]);
    h.add("root", [-2.4, 0, -2.4], [2.4, 0.8, 2.4], () => hex("#e8622c"));
  }),
  // 빈 나무 상자: 뚜껑을 덮고 가로대를 덧댔다
  ...inWoods("box", (P) => (h) => {
    h.add("root", [-6.2, 0.4, -6.2], [6.2, 10.6, 6.2], wood(P.pale, -0.12));
    for (const y of [0, 8.2]) for (const s of [-1, 1]) {
      h.add("root", [-7, y, s * 6.3 - 0.7], [7, y + 2.4, s * 6.3 + 0.7], wood(P.pale));
      h.add("root", [s * 6.3 - 0.7, y, -7], [s * 6.3 + 0.7, y + 2.4, 7], wood(P.pale));
    }
    for (const s of [-1, 1]) h.add("root", [-0.9, 2, s * 6.4 - 0.55], [0.9, 8.6, s * 6.4 + 0.55], wood(P.wood)), h.add("root", [s * 6.4 - 0.55, 2, -0.9], [s * 6.4 + 0.55, 8.6, 0.9], wood(P.wood));
    for (const z of [-4, 0, 4]) h.add("root", [-5.7, 10.2, z - 1.8], [5.7, 11.3, z + 1.8], wood(P.pale, z ? 0 : 0.08));
  }),
  // 작업대: 두꺼운 상판에 바이스와 망치, 켜다 만 널
  ...inWoods("bench", (P) => (h) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) h.add("root", [x * 5.6 - 1.2, 0, z * 4 - 1.2], [x * 5.6 + 1.2, 9.6, z * 4 + 1.2], wood(P.wood, -0.1));
    h.add("root", [-6, 2.6, -3.4], [6, 3.8, 3.4], wood(P.wood));
    h.add("root", [-7.8, 9.4, -5.6], [7.8, 11.8, -0.1], wood(P.pale));
    h.add("root", [-7.6, 9.4, 0.1], [7.6, 11.7, 5.6], wood(P.pale, -0.1));
    h.add("root", [-6.4, 7.6, 4.6], [6.4, 9.5, 5.3], wood(P.wood));
    h.add("root", [3.6, 11.4, 2.6], [6.8, 13.6, 6.4], mat(C.iron));
    h.add("root", [4.6, 12, 6.2], [5.8, 13, 8], mat(C.iron, { lift: 0.2 }));
    h.add("root", [-6.2, 11.7, -3.2], [0.8, 12.7, -1], wood(P.pale, 0.1), [0, 16, 0]);
    h.add("root", [-4.6, 11.75, 1.8], [0.4, 12.6, 2.7], wood(P.wood), [0, -24, 0]);
    h.add("root", [-0.6, 11.7, 0.8], [1, 13.3, 4.2], mat(C.iron, { lift: 0.1 }), [0, -24, 0]);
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
  // 길잡이 팻말과 등불
  make("sign", (h) => {
    h.add("root", [-1.3, 0, -1.3], [1.3, 24, 1.3], wood(C.wood));
    h.add("root", [-7, 15, 1.2], [6, 19.4, 2.4], wood(C.pale));
    h.add("root", [-4.6, 9.4, 1.2], [7.4, 13.4, 2.4], wood(C.pale, -0.1), [0, 0, -4]);
    h.add("root", [0.6, 21.4, -0.5], [7, 22.6, 0.5], wood(C.wood));
    h.add("root", [4.2, 15.8, -1.5], [7.2, 20.2, 1.5], (t) => (on(t).side < 0.5 || t.ny ? C.iron[1] : C.gold[4]));
    h.add("root", [3.8, 20, -1.9], [7.6, 21, 1.9], flat(C.iron[1]));
  }),
  // 지붕 얹은 돌우물
  make("well", (h) => {
    for (const a of [0, 45, 90, 135]) h.add("root", [-9, 0, -3.8], [9, 9, 3.8], rock, [0, a, 0], [0, 0, 0]);
    ring(h, 9.4, 6.8, 8.6, 11.4, rock);
    h.add("root", [-6, 8.8, -6], [6, 9.1, 6], flat(from("#2d6f9e")[0]), [0, 22.5, 0]);
    h.pair("root", [7.2, 0, -1], [9.2, 27, 1], wood(C.wood));
    h.add("root", [-9, 20, -0.8], [9, 21.6, 0.8], wood(C.pale));
    h.add("root", [-0.3, 15, -0.3], [0.3, 20.4, 0.3], flat(C.straw[1]));
    h.add("root", [-2, 11.6, -2], [2, 15.2, 2], (t) => (Math.abs(on(t).low - 2.4) < 0.4 ? C.iron[2] : wood(C.pale)(t)));
    const slab: Paint = (t) => pick(C.roof, (t.ny > 0 ? 0.55 : 0.2) - (Math.floor(on(t).v / 2.4) % 2 ? 0.15 : 0) - (Math.floor(on(t).u / 3 + Math.floor(on(t).v / 2.4) * 0.5) % 3 === 0 ? 0.2 : 0));
    h.add("root", [-11, 28, -0.6], [11, 29.6, 10.6], slab, [34, 0, 0], [0, 29.6, 0]);
    h.add("root", [-11, 28, -10.6], [11, 29.6, 0.6], slab, [-34, 0, 0], [0, 29.6, 0]);
    h.add("root", [-11.6, 28.8, -1.2], [11.6, 30.8, 1.2], wood(C.wood));
  }),
  // 슬라임이 남기는 것: 젤리 조각과 코어
  // ---- 야생동물의 전리품
  make("loot-meat", (h) => {
    // 뼈가 붙은 두툼한 살. 가장자리에 흰 기름이 돈다
    const red = from("#c4525a"), fat = from("#f0d8c4"), bone = from("#f3ead6"), slab: Paint = (t) => (Math.abs(t.ny) > 0.5 && (Math.abs(t.x + 0.4) > 2.3 || Math.abs(t.z) > 1.6) ? pick(fat, cel(t)) : pick(red, cel(t) + (hash(Math.floor(t.x * 1.6), Math.floor(t.y), Math.floor(t.z * 1.6)) < 0.18 ? 0.3 : 0)));
    h.add("root", [-3.4, 0, -2.2], [2.6, 2, 2.2], slab), h.add("root", [-2.6, 0.1, -2.8], [1.8, 1.9, 2.8], slab);
    h.add("root", [2.2, 0.5, -0.7], [5, 1.6, 0.7], mat(bone)), h.add("root", [4.6, 0.2, -1.1], [5.8, 1.9, 1.1], mat(bone));
  }),
  make("loot-steak", (h) => {
    const crust = from("#8a4a2a"), sear: Paint = (t) => (t.ny > 0.5 ? (Math.floor((t.x - t.z) * 0.9 + 40) % 3 === 0 ? crust[0] : pick(from("#b8703c"), 0.7)) : pick(crust, cel(t)));
    h.add("root", [-3.6, 0, -2.6], [3.6, 0.5, 2.6], mat(C.leaf, { lift: -0.1 }), [0, 12, 0]);
    h.add("root", [-3, 0.5, -2], [2.2, 2.3, 2], sear), h.add("root", [-2.3, 0.6, -2.5], [1.5, 2.2, 2.5], sear);
    h.add("root", [1.9, 0.9, -0.6], [4.6, 1.8, 0.6], mat(from("#f3ead6"))), h.add("root", [4.2, 0.6, -1], [5.2, 2.1, 1], mat(from("#f3ead6")));
  }),
  make("loot-feather", (h) => {
    const black = from("#4a4763"), sheen = from("#7a72a8"), vane: Paint = (t) => pick(Math.floor(t.z * 1.3 + Math.abs(t.x) * 1.4 + 40) % 4 === 0 ? sheen : black, cel(t));
    h.add("root", [-0.25, 0.2, -4.6], [0.25, 0.6, 4.6], mat(from("#d8d0c0")));
    h.add("root", [-1.3, 0.1, -2.6], [1.3, 0.45, 2.4], vane), h.add("root", [-0.9, 0.12, -4], [0.9, 0.42, -2.6], vane), h.add("root", [-0.8, 0.12, 2.4], [0.8, 0.42, 3.4], vane);
  }),
  make("loot-hide", (h) => {
    // 둘둘 만 가죽. 끝이 풀려 안쪽의 옅은 빛이 보인다
    const fur = from("#a06e48"), skin = from("#e0bd92"), coat: Paint = (t) => pick(Math.abs(t.nx) > 0.5 ? skin : fur, cel(t) - (hash(Math.floor(t.x * 1.5), Math.floor(t.y * 1.5), Math.floor(t.z * 1.5)) < 0.25 ? 0.25 : 0));
    h.add("root", [-3.8, 0.2, -1.7], [3.8, 3.2, 1.7], coat), h.add("root", [-3.7, 0.7, -2.1], [3.7, 2.7, 2.1], coat), h.add("root", [-3.6, 0, 1.4], [3.6, 0.5, 4], (t) => pick(t.ny > 0.5 ? skin : fur, cel(t)));
    for (const x of [-2.2, 1.6]) h.add("root", [x, 0, -2.3], [x + 0.7, 3.5, 2.3], mat(C.straw));
  }),
  make("loot-pelt", (h) => {
    const fur = from("#5a3f33"), skin = from("#b98f6c"), coat: Paint = (t) => pick(Math.abs(t.nx) > 0.5 ? skin : fur, cel(t, { low: 0.7 }) - (hash(Math.floor(t.x), Math.floor(t.y * 0.8), Math.floor(t.z)) < 0.35 ? 0.25 : 0));
    h.add("root", [-5, 0.2, -2.4], [5, 4.4, 2.4], coat), h.add("root", [-4.9, 0.9, -3], [4.9, 3.7, 3], coat), h.add("root", [-4.6, 0, 2.2], [4.6, 0.7, 5.4], coat);
    // 앞발 하나가 늘어져 있다
    h.add("root", [2.4, 0, 4.6], [4.8, 1.1, 7], coat); for (const x of [2.6, 3.4, 4.2]) h.add("root", [x, 0.1, 6.9], [x + 0.45, 0.6, 8], mat(from("#cfc3ae")));
    for (const x of [-3, 1.8]) h.add("root", [x, 0, -3.2], [x + 0.9, 4.7, 3.2], mat(C.red, { lift: -0.1 }));
  }),
  make("loot-fang", (h) => {
    const ivory = mat(from("#f6efe0"));
    for (const [x, a] of [[-1.3, 14], [1.3, -20]]) h.add("root", [x - 0.6, 0.1, -2.6], [x + 0.6, 1.2, 0.4], ivory, [0, a, 0]), h.add("root", [x - 0.4, 0.15, 0.3], [x + 0.4, 1, 2.4], ivory, [0, a * 1.8, 0], [x, 0.5, 0.3]), h.add("root", [x - 0.7, 0, -3.3], [x + 0.7, 1.4, -2.4], mat(from("#c99a80")), [0, a, 0], [x, 0.5, -1]);
  }),
  make("loot-tusk", (h) => {
    const ivory = mat(from("#efe4cc")), root = mat(from("#a87f5e"));
    h.add("root", [-3.6, 0, -1], [-1.6, 1.9, 1], root), h.add("root", [-1.8, 0.1, -0.85], [1, 1.7, 0.85], ivory, [0, 14, 0], [-1.6, 0.9, 0]), h.add("root", [0.6, 0.2, -1.5], [2.8, 1.5, -0.2], ivory, [0, 40, 0], [0.8, 0.9, -0.8]), h.add("root", [2, 0.35, -2.9], [3.8, 1.3, -2.1], ivory, [0, 66, 0], [2.4, 0.8, -2.4]);
  }),
  make("loot-claw", (h) => {
    const horn = mat(from("#8f8070")), tip = mat(from("#cfc3ae")), fur = mat(from("#5a3f33"));
    h.add("root", [-3.2, 0, -1.2], [-1.2, 2.2, 1.2], fur), h.add("root", [-1.4, 0.3, -0.8], [0.8, 1.9, 0.8], horn, [0, 0, 8]), h.add("root", [0.5, 0.3, -0.6], [2.4, 1.5, 0.6], tip, [0, 0, -14], [0.6, 1.1, 0]), h.add("root", [2, 0, -0.4], [3.6, 0.8, 0.4], tip, [0, 0, -30], [2.1, 0.7, 0]);
  }),
  make("loot-gel", (h) => {
    // 말랑하게 퍼진 방울: 아래는 넓고 위는 둥글다. 윗면에 빛이 맺힌다
    const g = from("#4fcf78"), jelly = (lift: number): Paint => (t) => (t.ny > 0.5 && on(t).side < 0.6 ? g[4] : pick(g, cel(t, { lift })));
    h.add("root", [-3, 0, -2.2], [3, 1.6, 2.2], jelly(-0.1));
    h.add("root", [-2.2, 0.1, -3], [2.2, 1.5, 3], jelly(-0.1));
    h.add("root", [-2.3, 1.4, -1.8], [2.3, 3.2, 1.8], jelly(0));
    h.add("root", [-1.3, 3, -1], [1.1, 4, 1], jelly(0.2));
    h.add("root", [2.6, 0, 1.9], [4, 1.1, 3.2], jelly(0.05), [0, 20, 0]);
  }),

  make("loot-core", (h) => {
    const g = from("#d6f04e");
    // 위아래가 뾰족한 결정. 돌려 겹쳐 모를 낸다
    for (const [r, lo, hi, v] of [[0.45, 0, 0.9, -0.1], [1, 0.7, 1.9, 0], [1.55, 1.7, 3.9, 0.1], [1.05, 3.7, 5.1, 0.2], [0.5, 4.9, 6.1, 0.3]]) for (const a of [12, 57]) h.add("root", [-r, lo + (a > 20 ? 0.12 : 0), -r], [r, hi - (a > 20 ? 0.12 : 0), r], mat(g, { lift: v }), [0, a, 0]);
  }),
  // 치면 터지는 수정 둘. 번개는 노랗고 뾰족하며, 서리는 푸르고 넓적하다
  ...([["spark", "#f2d84a", [[0, 0, 2.3, 15, 6], [-3, 1.4, 1.6, 9, -20], [3, -1, 1.5, 11, 18], [0.6, 3.2, 1.3, 7, 0]]], ["frost", "#9fdcf4", [[0, 0, 2.7, 12, -5], [-3.2, -0.6, 2, 8, -24], [3, 1.2, 2.1, 9, 22], [0, -3, 1.6, 6.4, 0]]]] as [string, string, number[][]][]).map(([name, hue, list]) => make(name, (h) => {
    const g = from(hue);
    h.add("root", [-5, 0, -4], [5, 1.8, 4], rock, [0, 20, 0]);
    h.add("root", [-4, 0, -5], [4, 1.6, 5], rock, [0, 20, 0]);
    for (const [x, z, w, t, a] of list) {
      h.add("root", [x - w, 1, z - w], [x + w, t, z + w], mat(g, { lift: 0.05 }), [0, 45, a], [x, 1, z]);
      h.add("root", [x - w * 0.55, t - 0.4, z - w * 0.55], [x + w * 0.55, t + w * 0.9, z + w * 0.55], mat(g, { lift: 0.3 }), [0, 45, a], [x, 1, z]);
    }
  })),
  // 씨앗 주머니: 끈으로 여민 베주머니. 앞에 무엇의 씨앗인지 달려 있다
  ...(["seedCarrot", "seedTomato", "seedCabbage", "seedSunflower"] as const).map((name) => make(`loot-${name}`, (h) => {
    const bag = from("#dcc49a"), sack = cloth(bag, { fold: 0.22 });
    h.add("root", [-2.6, 0, -1.8], [2.6, 3.8, 1.8], sack);
    h.add("root", [-2.2, 3.6, -1.5], [2.2, 4.8, 1.5], sack);
    h.add("root", [-1.2, 4.6, -0.9], [1.2, 5.4, 0.9], mat(from("#7a4a34")));
    h.add("root", [-1.9, 5.3, -1.3], [1.9, 6.7, 1.3], cloth(bag, { lift: 0.1 }));
    const tag = (x0: number, y0: number, x1: number, y1: number, r: typeof C.red, z = 2.5) => h.add("root", [x0, y0, 1.7], [x1, y1, z], mat(r));
    if (name === "seedCarrot") tag(-0.8, 1.2, 0.8, 2.6, C.carrot), tag(-0.4, 0.4, 0.4, 1.3, C.carrot, 2.4), tag(-0.9, 2.5, 0.9, 3.4, C.leaf, 2.4);
    else if (name === "seedTomato") tag(-1.3, 0.6, 1.3, 2.7, C.red), tag(-0.7, 2.6, 0.7, 3.3, C.leaf, 2.4);
    else if (name === "seedCabbage") tag(-1.5, 0.6, 1.5, 3, C.cabbage), tag(-0.7, 1.1, 0.7, 2.4, C.leaf, 2.8);
    else tag(-1.5, 0.5, 1.5, 3.3, C.gold), tag(-0.7, 1.2, 0.7, 2.6, C.soil, 2.8);
  })),
  make("loot-carrot", (h) => {
    h.add("root", [-1.6, 3, -1.6], [1.6, 7.6, 1.6], mat(C.carrot, { lift: 0.1 }));
    h.add("root", [-1, 0.8, -1], [1, 3.2, 1], mat(C.carrot));
    h.add("root", [-0.4, -0.8, -0.4], [0.4, 1, 0.4], mat(C.carrot, { lift: -0.1 }));
    leaves(h, 4, 7.4, 3, 5, C.leaf, 1.6, 0.3);
  }),
  make("loot-tomato", (h) => {
    for (const [x, y, z] of [[-1.5, 0, 0.4], [1.6, 0.2, 0], [0, 1.9, -0.6]]) {
      h.add("root", [x - 1.4, y, z - 1.4], [x + 1.4, y + 2.7, z + 1.4], mat(C.red));
      h.add("root", [x - 0.6, y + 2.5, z - 0.6], [x + 0.6, y + 3, z + 0.6], mat(C.leaf));
    }
  }),
  make("loot-cabbage", (h) => {
    h.add("root", [-3, 0, -3], [3, 5.6, 3], mat(C.cabbage));
    h.add("root", [-2.3, 5.2, -2.3], [2.3, 6.6, 2.3], mat(C.cabbage, { lift: 0.15 }), [0, 20, 0]);
    h.add("root", [-3.5, 0.4, -2.4], [3.5, 3.6, 2.4], mat(C.leaf, { lift: 0.1 }));
    h.add("root", [-1, -0.7, -1], [1, 0.3, 1], mat(C.plaster));
  }),
  make("loot-sunflower", (h) => {
    for (const a of [0, 45, 90, 135]) h.add("root", [-4.8, 3.6, 0.4], [4.8, 6.2, 1.3], mat(C.gold, { lift: 0.1 }), [0, 0, a], [0, 4.9, 1]);
    h.add("root", [-2.4, 2.5, 0.2], [2.4, 7.3, 2], mat(C.soil));
    h.add("root", [-0.5, -3.4, 0], [0.5, 2.8, 1], mat(C.leaf));
  }),
  // 낫. 손에서 앞으로 뻗어 안쪽으로 굽는다
  make("sickle", (h) => {
    h.add("root", [-0.6, -0.6, -2], [0.6, 0.6, 3], wood(C.wood));
    h.add("root", [-0.3, -0.7, -4.6], [0.3, 0.7, -1.8], mat(from("#c9d2de")));
    h.add("root", [-0.3, -0.7, -5.8], [2.6, 0.7, -4.4], mat(from("#c9d2de"), { lift: 0.1 }));
    h.add("root", [2.2, -0.6, -5.4], [4.6, 0.6, -4], mat(from("#c9d2de"), { lift: 0.2 }), [0, -28, 0]);
  }),
  // 물뿌리개. 손잡이가 손에 오고 주둥이가 앞으로 뻗는다
  make("can", (h) => {
    const tin = mat(from("#8fa6bd"));
    h.add("root", [-2.2, -5.4, -2.6], [2.2, -1, 2.6], tin);
    h.add("root", [-2.6, -5, -2], [2.6, -1.4, 2], tin);
    h.add("root", [-0.6, -4.4, -6], [0.6, -3.2, -2.4], tin, [-26, 0, 0], [0, -3.8, -2.4]);
    h.add("root", [-1.5, -2.6, -7], [1.5, -1.2, -5.6], mat(C.gold), [-26, 0, 0], [0, -3.8, -2.4]);
    h.add("root", [-0.5, -1, 1.6], [0.5, 0.6, 2.6], mat(C.iron));
    h.add("root", [-0.5, 0, -1.6], [0.5, 0.8, 2.6], mat(C.iron));
    h.add("root", [-0.5, -1.2, -2.4], [0.5, 0.6, -1.4], mat(C.iron));
  }),
  // 출하 상자: 뚜껑이 비스듬한 나무 궤짝
  make("bin", (h) => {
    h.add("root", [-8, 0, -5], [8, 8, 5], wood(C.wood));
    for (const x of [-8.4, 6.8]) h.add("root", [x, 0, -5.4], [x + 1.6, 8.6, 5.4], wood(C.pale));
    h.add("root", [-8.8, 7.8, -5.8], [8.8, 9.6, 5.8], wood(C.pale), [9, 0, 0], [0, 8.6, 0]);
    h.add("root", [-1.4, 5.4, 5], [1.4, 8, 5.8], mat(C.gold));
    h.add("root", [-8.2, 2.4, -5.2], [8.2, 3.4, 5.2], mat(C.iron));
  }),
  make("loot-roast", (h) => {
    // 갈라 구운 덩이 둘을 넓은 잎에 올렸다. 겉은 그을리고 속은 노릇하다
    const crust = from("#a65f30"), flesh = from("#f0bf62"), baked: Paint = (t) => (t.ny > 0.5 ? (Math.floor((t.x + t.z) * 1.1) % 3 === 0 ? flesh[1] : pick(flesh, 0.7)) : pick(crust, cel(t)));
    h.add("root", [-3.8, 0, -2.6], [3.8, 0.5, 2.6], mat(C.leaf, { lift: -0.1 }), [0, 12, 0]), h.add("root", [-2.6, 0.05, -3.5], [2.6, 0.45, 3.5], mat(C.leaf, { lift: -0.1 }), [0, 12, 0]);
    h.add("root", [-2.9, 0.5, -1.9], [0.1, 2.6, 1.3], baked, [0, 20, 0]), h.add("root", [0.1, 0.5, -1], [2.9, 2.3, 2.1], baked, [0, -14, 0]);
    h.add("root", [-1.7, 2.6, -0.7], [-0.9, 3.2, 0.1], mat(C.leaf2), [0, 30, 0]);
  }),

  make("loot-apple", (h) => {
    const shine: Paint = (t) => (t.nz > 0.5 && t.x < -0.6 && t.y > 2 && t.y < 3 ? C.red[4] : pick(C.red, cel(t)));
    h.add("root", [-2.1, 0.5, -1.7], [2.1, 3.5, 1.7], shine);
    h.add("root", [-1.7, 0.4, -2.1], [1.7, 3.6, 2.1], shine);
    h.add("root", [-1.3, 0, -1.3], [1.3, 0.8, 1.3], mat(C.red, { lift: -0.2 }));
    h.add("root", [-0.3, 3.2, -0.3], [0.3, 5, 0.3], wood(C.wood), [0, 0, -10]);
    h.add("root", [0.3, 4, -0.7], [2.4, 4.5, 0.7], mat(C.leaf, { lift: 0.1 }), [0, 20, 16]);
  }),


  make("loot-coal", (h) => {
    const k = from("#4a4250"), lump = (v: number): Paint => (t) => (hash(Math.floor(t.x * 2), Math.floor(t.y * 2), Math.floor(t.z * 2)) < 0.07 ? k[4] : pick(k, cel(t, { lift: v })));
    h.add("root", [-2.8, 0, -2], [0.6, 2.4, 1.2], lump(0), [0, 22, 0]);
    h.add("root", [-0.2, 0, -0.9], [2.9, 2, 2.1], lump(0.12), [0, -16, 0]);
    h.add("root", [-1.6, 0, 0.8], [0.6, 1.4, 2.8], lump(-0.05), [0, 40, 0]);
    h.add("root", [-1.5, 1.8, -1], [1.3, 3.8, 1.2], lump(0.08), [0, 52, 0]);
  }),

  make("loot-shard", (h) => {
    // 깨진 항아리: 둥근 배의 조각과 입술 조각
    const clay = from("#c9764f"), inside = from("#8a4a34"), bit: Paint = (t) => (t.nz < -0.5 ? inside[2] : t.y > 3 ? C.plaster[2] : pick(clay, cel(t)));
    h.add("root", [-3, 0, -0.6], [-0.2, 3.8, 0.3], bit, [-28, 0, 0], [-1.6, 0, 0]);
    h.add("root", [-0.4, 0, -0.5], [1.6, 2.7, 0.4], bit, [-28, 0, 0], [0.6, 0, 0]);
    h.add("root", [0.8, 0, 1], [3.4, 0.9, 2.8], mat(clay, { lift: 0.1 }), [0, 28, 0]);
    h.add("root", [-2.8, 0, 1.6], [-1.2, 0.8, 2.9], mat(clay), [0, -20, 0]);
  }),

  make("loot-stone", (h) => {
    h.add("root", [-3, 0, -2.2], [1.4, 2.8, 1.8], rock, [0, 18, 0]);
    h.add("root", [-2, 2.6, -1.5], [0.8, 3.7, 1], rock, [0, 30, 0]);
    h.add("root", [0.6, 0, -0.6], [3.4, 2, 2.4], rock, [0, -22, 0]);
    h.add("root", [-1.6, 0, 1.7], [0.4, 1.2, 3.2], rock, [0, 10, 0]);
  }),

  // 짚을 꼬아 감은 끈
  // 화살: 쏘는 것(arrow)은 촉이 -Z를 보고, 떨어진 것은 세 대가 묶여 있다
  make("arrow", (h) => {
    h.add("root", [-0.25, -0.25, -5], [0.25, 0.25, 5], wood(from("#c89a5e"))), h.add("root", [-0.55, -0.55, -6.6], [0.55, 0.55, -4.8], mat(C.iron, { lift: 0.2 }));
    h.add("root", [-0.85, -0.15, 3], [0.85, 0.15, 5.2], mat(C.red)), h.add("root", [-0.15, -0.85, 3], [0.15, 0.85, 5.2], mat(C.red));
  }),
  // 던진 단검과, 휘감는 뿌리
  make("knife", (h) => {
    h.add("root", [-0.4, -0.4, 1], [0.4, 0.4, 4], mat(C.denim)), h.add("root", [-1.1, -0.35, 0.2], [1.1, 0.35, 1], mat(C.gold)), h.add("root", [-0.8, -0.2, -4.2], [0.8, 0.2, 0.4], mat(C.stone, { lift: 0.25 })), h.add("root", [-0.4, -0.2, -5.4], [0.4, 0.2, -4], mat(C.stone, { lift: 0.4 }));
  }),
  make("roots", (h) => {
    const bark = wood(from("#7d5a34"));
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + (i % 2) * 0.3, d = 5 + (i % 3) * 7, x = Math.cos(a) * d, z = Math.sin(a) * d, b = a + 1.4, w = 1.9 - (i % 3) * 0.25;
      const at = (k: number, y: number): [number, number, number] => [x + Math.cos(b) * k, y, z + Math.sin(b) * k];
      h.bar("root", at(-5, -0.6), at(-2, 3.4), w, w, bark), h.bar("root", at(-2, 3.2), at(2, 4.4 + (i % 2)), w * 0.9, w * 0.9, bark), h.bar("root", at(2, 4.6 + (i % 2)), at(5, -0.4), w * 0.75, w * 0.75, bark);
      if (i % 2) h.add("root", [x - 0.9, 4.8, z - 0.9], [x + 0.9, 5.5, z + 0.9], mat(C.leaf2), [0, i * 40, 0], [x, 5, z]);
    }
  }),
  make("loot-arrow", (h) => {
    for (const [y, z, a] of [[0.5, -1.2, 8], [0.5, 1.2, -7], [1.6, 0, 2]]) {
      const rot: [number, number, number] = [0, a, 0], p: [number, number, number] = [0, y, z];
      h.add("root", [-5, y - 0.35, z - 0.35], [4.2, y + 0.35, z + 0.35], wood(from("#c89a5e")), rot, p), h.add("root", [4, y - 0.6, z - 0.6], [6, y + 0.6, z + 0.6], mat(C.iron, { lift: 0.2 }), rot, p);
      h.add("root", [-5.4, y - 0.2, z - 0.95], [-3, y + 0.2, z + 0.95], mat(C.red), rot, p);
    }
    h.add("root", [-0.8, 0, -2.1], [0.8, 2.3, 2.1], mat(C.straw));
  }),
  make("loot-rope", (h) => {
    const cord: Paint = (t) => pick(C.straw, cel(t) - (Math.floor(on(t).u * 2 + on(t).v * 2) % 3 === 0 ? 0.25 : 0));
    ring(h, 3.8, 2.3, 0, 1.4, cord);
    ring(h, 3.6, 2.1, 1.35, 2.7, cord);
    h.add("root", [1.6, 0.2, 2.6], [2.9, 1.3, 5.6], cord, [0, 30, 0]);
    h.add("root", [-0.8, -0.05, 1.7], [0.8, 2.9, 4.1], mat(C.red, { lift: -0.1 }));
  }),
  // 부싯돌: 날카롭게 쪼갠 검은 돌 두 쪽
  make("loot-flint", (h) => {
    const dark = from("#565068"), chip: Paint = (t) => pick(dark, cel(t) + (hash(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) < 0.2 ? 0.25 : 0));
    h.add("root", [-3.2, 0, -1.8], [0.6, 2, 1.6], chip, [0, 20, 0]);
    h.add("root", [-2.5, 1.9, -1.1], [-0.2, 3.3, 0.9], chip, [0, 38, 8]);
    h.add("root", [0.6, 0, -0.4], [3.6, 1.6, 2], mat(C.stone, { lift: 0.1 }), [0, -28, 0]);
    h.add("root", [1.2, 1.5, 0.2], [2.8, 2.4, 1.5], mat(C.stone, { lift: 0.2 }), [0, -10, 0]);
  }),
  // 망치: 작업대에서 만들 때 손에 든다
  make("hammer", (h) => {
    h.add("root", [-0.45, -1, -0.45], [0.45, 7, 0.45], wood(C.wood));
    h.add("root", [-1.1, 5.6, -2.2], [1.1, 7.8, 2.2], mat(C.iron, { lift: 0.1 }));
  }),
  // ---- 짓기: 칸의 가운데에 기둥, 이웃 쪽으로 팔(+X로 반 칸). 화면이 이웃을 보고 돌려 붙인다
  ...inWoods("bed-rail", (P) => (h) => {
    h.add("root", [-1.8, 0, -1.8], [1.8, 13, 1.8], wood(P.wood));
    h.add("root", [-2.2, 12.6, -2.2], [2.2, 14, 2.2], wood(P.pale, 0.1));
  }),
  ...inWoods("bed-railarm", (P) => (h) => {
    h.add("root", [1.7, 8.6, -0.9], [8, 10.8, 0.9], wood(P.pale));
    h.add("root", [1.7, 3.8, -0.9], [8, 6, 0.9], wood(P.pale));
  }),
  ...inWoods("bed-gatepost", (P) => (h) => {
    for (const s of [-1, 1]) h.add("root", [s * 7.05 - 0.95, 0, -1.3], [s * 7.05 + 0.95, 14.6, 1.3], wood(P.wood)), h.add("root", [s * 6.95 - 1.05, 14.4, -1.6], [s * 6.95 + 1.05, 15.6, 1.6], wood(P.pale, 0.1));
  }),
  // 문짝은 경첩(x = 0)에서 +X로 뻗는다
  ...inWoods("bed-gateleaf", (P) => (h) => {
    for (const y of [2.6, 7, 11.2]) h.add("root", [0.5, y, -0.6], [11.6, y + 1.9, 0.6], wood(P.pale));
    for (const x of [0.3, 10]) h.add("root", [x, 1.8, -0.85], [x + 1.7, 13.8, 0.85], wood(P.wood, 0.05));
    h.bar("root", [2.2, 3.4, 0.9], [9.8, 11.8, 0.9], 1.5, 0.5, wood(P.wood, 0.12));
    h.add("root", [10.2, 7.2, 0.8], [11.4, 8.6, 1.6], mat(C.iron, { lift: 0.1 }));
  }),
  ...(() => {
    const dry: Paint = (t) => (hash(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2)) < (t.ny > 0.5 ? 0.22 : 0.05) ? pick(C.leaf, cel(t, { low: 3 }) - 0.1) : rock(t));
    return [
      make("bed-dike", (h) => {
        h.add("root", [-3.9, 0, -3.9], [3.9, 4.7, 3.9], dry), h.add("root", [-3.6, 4.7, -3.7], [3.7, 9, 3.6], dry, [0, 6, 0]), h.add("root", [-4.1, 9, -4.1], [4.1, 12.8, 4.1], dry);
      }),
      make("bed-dikearm", (h) => {
        h.add("root", [3.5, 0, -3.3], [8, 4.4, 3.2], dry), h.add("root", [3.3, 4.6, -3], [8, 8.4, 3.1], dry), h.add("root", [3.7, 8.6, -3.5], [8, 11.9, 3.5], dry);
      }),
    ];
  })(),
  // 홈통: 바닥 판과 네 모서리. 이웃이 없는 쪽은 끝판(end)으로 막고, 있는 쪽은 팔(arm)을 잇는다
  make("bed-trough", (h) => {
    h.add("root", [-3.3, 0.6, -3.3], [3.3, 1.7, 3.3], wood(C.wood, -0.1));
    for (const x of [-1, 1]) for (const z of [-1, 1]) h.add("root", [x * 3.05 - 0.65, 0.4, z * 3.05 - 0.65], [x * 3.05 + 0.65, 4.4, z * 3.05 + 0.65], wood(C.wood));
  }),
  make("bed-troughend", (h) => h.add("root", [2.5, 0.8, -2.35], [3.5, 3.9, 2.35], wood(C.pale))),
  make("bed-trougharm", (h) => {
    h.add("root", [3.3, 0.7, -2.5], [8, 1.65, 2.5], wood(C.wood, -0.1));
    for (const s of [-1, 1]) h.add("root", [3.8, 0.5, s * 2.95 - 0.5], [8, 3.8, s * 2.95 + 0.5], wood(C.pale));
    for (const s of [-1, 1]) h.add("root", [5.6, 0, s * 2.95 - 0.8], [6.8, 4.1, s * 2.95 + 0.8], wood(C.wood));
  }),
  // 마개: 홈통 위에 선 틀과 오르내리는 판
  make("bed-sluiceframe", (h) => {
    for (const s of [-1, 1]) h.add("root", [-0.8, 0, s * 4.4 - 0.7], [0.8, 10.4, s * 4.4 + 0.7], wood(C.wood));
    h.add("root", [-1, 10.2, -5.4], [1, 11.6, 5.4], wood(C.pale, 0.08));
  }),
  make("bed-sluicedoor", (h) => {
    h.add("root", [-0.35, 1.75, -2.3], [0.35, 6.2, 2.3], mat(C.iron, { lift: 0.12 })), h.add("root", [-0.3, 6.2, -0.4], [0.3, 11, 0.4], mat(C.iron)), h.add("root", [-0.6, 10.9, -1.4], [0.6, 11.9, 1.4], wood(C.red ?? C.wood));
  }),
  make("bed-pump", (h) => {
    h.add("root", [-3.4, 0, -3.4], [3.4, 1.6, 3.4], rock);
    h.add("root", [-1.9, 1.6, -1.9], [1.9, 13.2, 1.9], wood(C.wood)), h.add("root", [-2.3, 4, -2.3], [2.3, 5.2, 2.3], mat(C.iron, { lift: 0.1 })), h.add("root", [-2.4, 12.6, -2.4], [2.4, 14, 2.4], mat(C.iron, { lift: 0.1 }));
    h.add("root", [-0.8, 8.4, 1.9], [0.8, 10, 5.4], mat(C.iron, { lift: 0.05 })), h.add("root", [-0.8, 7.2, 4.2], [0.8, 8.5, 5.4], mat(C.iron, { lift: 0.05 }));
  }),
  make("bed-pumphandle", (h) => {
    h.add("root", [-0.55, -0.6, -7.4], [0.55, 0.6, 1.2], wood(C.pale)), h.add("root", [-0.9, -0.9, -8.6], [0.9, 0.9, -7.2], wood(C.wood)), h.add("root", [-0.4, -2.6, -0.5], [0.4, 0, 0.5], mat(C.iron));
  }),
  // 물레방아: 받침과, 가운데를 축으로 도는 바퀴
  make("bed-wheel", (h) => {
    for (const s of [-1, 1]) {
      h.bar("root", [-4.6, 0, s * 4.6], [-0.4, 9.4, s * 4.6], 1.6, 1.4, wood(C.wood)), h.bar("root", [4.6, 0, s * 4.6], [0.4, 9.4, s * 4.6], 1.6, 1.4, wood(C.wood));
      h.add("root", [-1.4, 8.4, s * 4.6 - 1], [1.4, 10.6, s * 4.6 + 1], wood(C.pale, 0.08));
    }
    h.add("root", [-5.6, 0, -5.6], [-3.8, 1.2, 5.6], wood(C.wood)), h.add("root", [3.8, 0, -5.6], [5.6, 1.2, 5.6], wood(C.wood));
  }),
  make("bed-wheelrim", (h) => {
    h.add("root", [-0.8, -0.8, -5.3], [0.8, 0.8, 5.3], wood(C.wood, -0.1));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) h.add("root", [-7.4, -0.55, s * 2.7 - 0.4], [7.4, 0.55, s * 2.7 + 0.4], wood(C.wood), [0, 0, i * 45]);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, c = Math.cos(a), q = Math.sin(a);
      h.add("root", [c * 7.6 - 0.5, q * 7.6 - 1.3, -3.1], [c * 7.6 + 0.5, q * 7.6 + 1.3, 3.1], wood(C.pale), [0, 0, i * 45 + 90]);
      const b = a + Math.PI / 8, d = Math.cos(b) * 6.6, e = Math.sin(b) * 6.6;
      for (const s of [-1, 1]) h.add("root", [d - 0.55, e - 2.7, s * 2.7 - 0.62], [d + 0.55, e + 2.7, s * 2.7 + 0.62], wood(C.pale, -0.05), [0, 0, (b * 180) / Math.PI]);
    }
  }),
  // 밭에 깐 짚: 얇은 줄기가 높이를 달리해 포개진다. 같은 높이에 면이 겹치지 않는다
  make("bed-mulch", (h) => {
    const hay: Paint = (t) => pick(C.straw, cel(t) - 0.05 - hash(Math.floor(t.x), Math.floor(t.z), 5) * 0.35);
    for (let i = 0; i < 26; i++) {
      const a = hash(i, 1), x = (hash(i, 2) - 0.5) * 11, z = (Math.floor(i / 2) / 12 - 0.5) * 12.4, l = 2.6 + a * 2, y = 0.35 + i * 0.028;
      h.add("root", [x - l, y, z - 0.42], [x + l, y + 0.5, z + 0.42], hay, [0, (hash(i, 3) - 0.5) * 64, 0]);
    }
  }),
  // 퇴비통: 사이가 벌어진 판자를 네 기둥에 두른 통. 속은 비어 있다
  make("bed-composter", (h) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) h.add("root", [x * 5.3 - 0.75, 0, z * 5.3 - 0.75], [x * 5.3 + 0.75, 11.6, z * 5.3 + 0.75], wood(C.wood));
    for (const [i, y] of [0.8, 3.6, 6.4, 9.2].entries()) for (const s of [-1, 1]) {
      h.add("root", [-4.5, y, s * 5.3 - 0.4], [4.5, y + 1.9, s * 5.3 + 0.4], wood(C.pale, i % 2 ? 0.05 : -0.04)), h.add("root", [s * 5.3 - 0.4, y, -4.5], [s * 5.3 + 0.4, y + 1.9, 4.5], wood(C.pale, i % 2 ? -0.04 : 0.05));
    }
  }),
  // 통에 든 것: 삭는 중인 풀과, 다 된 퇴비. 게임이 든 만큼 들어 올린다
  make("bed-binheap", (h) => {
    const mix: Paint = (t) => pick(hash(Math.floor(t.x / 1.5), Math.floor(t.z / 1.5), 2) < 0.4 ? C.moss : hash(Math.floor(t.x), Math.floor(t.z / 2), 4) < 0.5 ? C.straw : C.leaf, cel(t) - 0.1);
    h.add("root", [-4.7, 0, -4.7], [4.7, 1.4, 4.7], mix), h.add("root", [-3.2, 1.3, -2.8], [2.4, 2.3, 3], mix, [0, 14, 0]);
  }),
  make("bed-binsoil", (h) => {
    const muck = from("#54402c"), soil: Paint = (t) => pick(muck, cel(t) - (hash(Math.floor(t.x), Math.floor(t.z), 6) < 0.25 ? 0.3 : 0));
    h.add("root", [-4.7, 0, -4.7], [4.7, 1.4, 4.7], soil), h.add("root", [-3, 1.3, -3], [2.6, 2.4, 2.4], soil, [0, 20, 0]);
  }),
  make("loot-compost", (h) => {
    const muck = from("#54402c"), soil: Paint = (t) => pick(muck, cel(t) - (hash(Math.floor(t.x * 1.5), Math.floor(t.z * 1.5), Math.floor(t.y)) < 0.25 ? 0.3 : 0));
    h.add("root", [-4, 0, -3.6], [4, 2, 3.6], soil), h.add("root", [-2.9, 1.9, -2.5], [2.7, 3.7, 2.6], soil, [0, 12, 0]), h.add("root", [-1.5, 3.6, -1.4], [1.4, 4.8, 1.4], soil, [0, 30, 0]);
    h.bar("root", [-3.2, 2, 1.6], [-0.6, 4, 2.6], 0.5, 0.5, mat(C.straw)), h.add("root", [1, 3.6, 0.6], [3, 4.1, 1.8], mat(C.leaf), [0, 25, 14]);
  }),
  make("loot-ash", (h) => {
    const grey = from("#a9a6ab"), dust: Paint = (t) => pick(grey, cel(t) - (hash(Math.floor(t.x), Math.floor(t.z), Math.floor(t.y)) < 0.2 ? 0.4 : 0));
    h.add("root", [-4, 0, -3.4], [4, 1.3, 3.4], dust, [0, 8, 0]), h.add("root", [-2.7, 1.2, -2.3], [2.5, 2.6, 2.3], dust, [0, 24, 0]), h.add("root", [-1.2, 2.5, -1.1], [1.1, 3.4, 1.1], dust);
    h.bar("root", [1.4, 1.2, 1], [3.6, 2.4, 2.8], 0.8, 0.8, flat(C.iron[0]));
  }),
  make("loot-composter", (h) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) h.add("root", [x * 3.2 - 0.5, 0, z * 3.2 - 0.5], [x * 3.2 + 0.5, 6.8, z * 3.2 + 0.5], wood(C.wood));
    for (const y of [0.5, 2.6, 4.7]) for (const s of [-1, 1]) h.add("root", [-2.7, y, s * 3.2 - 0.25], [2.7, y + 1.4, s * 3.2 + 0.25], wood(C.pale)), h.add("root", [s * 3.2 - 0.25, y, -2.7], [s * 3.2 + 0.25, y + 1.4, 2.7], wood(C.pale, 0.04));
  }),
  make("loot-trough", (h) => {
    h.add("root", [-5.6, 0.2, -2], [5.6, 1.1, 2], wood(C.wood, -0.1));
    for (const s of [-1, 1]) h.add("root", [-5.8, 0, s * 2.4 - 0.45], [5.8, 3, s * 2.4 + 0.45], wood(C.pale)), h.add("root", [s * 4 - 0.6, 0, -3.1], [s * 4 + 0.6, 0.6, 3.1], wood(C.wood));
  }),
  make("loot-sluice", (h) => {
    for (const s of [-1, 1]) h.add("root", [s * 3.6 - 0.6, 0, -0.7], [s * 3.6 + 0.6, 7.4, 0.7], wood(C.wood));
    h.add("root", [-4.6, 7.2, -0.9], [4.6, 8.4, 0.9], wood(C.pale, 0.08)), h.add("root", [-2.9, 0.4, -0.35], [2.9, 4.6, 0.35], mat(C.iron, { lift: 0.12 })), h.add("root", [-0.4, 4.6, -0.3], [0.4, 7.2, 0.3], mat(C.iron));
  }),
  make("loot-pump", (h) => {
    h.add("root", [-2.2, 0, -2.2], [2.2, 1, 2.2], rock), h.add("root", [-1.2, 1, -1.2], [1.2, 7, 1.2], wood(C.wood)), h.add("root", [-1.5, 6.6, -1.5], [1.5, 7.5, 1.5], mat(C.iron, { lift: 0.1 })), h.add("root", [1.2, 4.2, -0.5], [3.6, 5.2, 0.5], mat(C.iron, { lift: 0.05 })), h.bar("root", [-1, 7.4, 0], [-5, 8.6, 0], 0.7, 0.7, wood(C.pale));
  }),
  make("loot-wheel", (h) => {
    h.add("root", [-0.6, 3.8, -1.7], [0.6, 5, 1.7], wood(C.wood));
    for (let i = 0; i < 4; i++) h.add("root", [-4, 4.05, -0.4], [4, 4.75, 0.4], wood(C.wood), [0, 0, i * 45], [0, 4.4, 0]);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.39, x = Math.cos(a) * 3.9, y = Math.sin(a) * 3.9 + 4.4; h.add("root", [x - 0.4, y - 1.65, -1.2], [x + 0.4, y + 1.65, 1.2], wood(C.pale), [0, 0, (a * 180) / Math.PI]); }
  }),
  make("bed-lamp", (h) => {
    h.add("root", [-2.4, 0, -2.4], [2.4, 2.2, 2.4], rock);
    h.add("root", [-1.2, 2, -1.2], [1.2, 24.6, 1.2], wood(C.wood));
    h.bar("root", [0, 22.6, 0], [6.6, 25, 0], 1.5, 1.5, wood(C.wood, 0.05));
    h.bar("root", [0.4, 18, 0], [4.4, 23.4, 0], 1.1, 1.1, wood(C.wood));
    // 매달린 등: 쇠틀 안에 불빛
    const iron = mat(C.iron, { lift: 0.05 });
    h.add("root", [5.6, 22.6, -0.4], [6.4, 24.4, 0.4], iron), h.add("root", [4, 21.4, -2], [8, 22.8, 2], iron), h.add("root", [4.2, 15.6, -1.8], [7.8, 16.6, 1.8], iron);
    for (const x of [4.3, 7.1]) for (const z of [-1.7, 1.1]) h.add("root", [x, 16.6, z], [x + 0.6, 21.4, z + 0.6], iron);
    h.add("root", [4.8, 16.6, -1.2], [7.2, 21.3, 1.2], (t) => pick(C.gold, 0.7 + (t.y - 16) * 0.06));
  }),
  // 가방에 든 모습
  ...inWoods("loot-rail", (P) => (h) => {
    for (const x of [-5, 0, 5]) h.add("root", [x - 0.8, 0, -0.8], [x + 0.8, 7.4, 0.8], wood(P.wood));
    for (const y of [1.8, 4.8]) h.add("root", [-6.2, y, -0.45], [6.2, y + 1.3, 0.45], wood(P.pale));
  }),
  ...inWoods("loot-gate", (P) => (h) => {
    for (const s of [-1, 1]) h.add("root", [s * 5.4 - 0.7, 0, -0.8], [s * 5.4 + 0.7, 8.4, 0.8], wood(P.wood));
    for (const y of [1.4, 3.8, 6.2]) h.add("root", [-4.6, y, -0.4], [4.6, y + 1.2, 0.4], wood(P.pale));
    h.bar("root", [-4, 1.8, 0.6], [4, 7, 0.6], 1, 0.4, wood(P.wood, 0.12));
  }),
  make("loot-dike", (h) => {
    h.add("root", [-5.6, 0, -2], [-0.2, 2.6, 2], rock), h.add("root", [0.1, 0, -2.1], [5.6, 2.5, 2], rock), h.add("root", [-3.4, 2.7, -1.8], [2.6, 5.1, 1.8], rock), h.add("root", [-5.5, 2.7, -1.7], [-3.6, 4.9, 1.7], rock), h.add("root", [2.8, 2.7, -1.8], [5.5, 5, 1.7], rock), h.add("root", [-5.9, 5.2, -2.3], [5.9, 6.8, 2.3], rock);
  }),
  make("loot-scare", (h) => {
    h.add("root", [-0.5, 0, -0.5], [0.5, 4, 0.5], wood(C.wood)), h.add("root", [-3.8, 3.6, -0.4], [3.8, 4.5, 0.4], wood(C.wood)), h.add("root", [-1.6, 1.8, -1], [1.6, 4.8, 1], cloth(C.denim));
    h.add("root", [-1.5, 4.8, -1.4], [1.5, 7.2, 1.4], cloth(from("#ecd3a4"))), h.add("root", [-2.7, 7, -2.5], [2.7, 7.7, 2.5], mat(C.straw, { grain: 0.2 })), h.add("root", [-1.5, 7.6, -1.4], [1.5, 9, 1.4], mat(C.straw, { grain: 0.2 }));
  }),
  make("loot-lamp", (h) => {
    const iron = mat(C.iron, { lift: 0.05 });
    h.add("root", [-2, 5.4, -2], [2, 6.4, 2], iron), h.add("root", [-0.9, 6.4, -0.9], [0.9, 7.2, 0.9], iron), h.add("root", [-2, 0, -2], [2, 0.9, 2], iron);
    for (const x of [-1.8, 1.3]) for (const z of [-1.8, 1.3]) h.add("root", [x, 0.9, z], [x + 0.5, 5.4, z + 0.5], iron);
    h.add("root", [-1.2, 0.9, -1.2], [1.2, 5.3, 1.2], (t) => pick(C.gold, 0.6 + t.y * 0.06));
  }),
  make("loot-pave", (h) => {
    h.add("root", [-4.6, 0, -4], [0.4, 1.5, 0.6], rock), h.add("root", [0.8, 0, -3.8], [4.6, 1.3, 1.6], rock), h.add("root", [-4.4, 0, 1], [-1, 1.4, 4.2], rock), h.add("root", [-0.6, 0, 2], [4.4, 1.6, 4.4], rock);
  }),
  make("loot-gravel", (h) => {
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = Math.sqrt(i) * 1.15, s = 0.9 + hash(i, 3) * 0.6; h.add("root", [Math.cos(a) * r - s, i < 4 ? 1 : 0, Math.sin(a) * r - s], [Math.cos(a) * r + s, (i < 4 ? 1 : 0) + s * 1.5, Math.sin(a) * r + s], (t) => pick(i % 3 ? C.stone : C.pale, cel(t)), [0, i * 40, 0]); }
  }),
  make("loot-fiber", (h) => {
    // 질긴 풀잎 한 다발: 가운데를 풀로 묶고, 잎 끝이 옆으로 휘어 늘어진다
    const blade = (dark: boolean): Paint => (t) => pick(dark ? C.leaf : C.moss, 0.25 + t.y * 0.07 + hash(Math.floor(t.x * 2), Math.floor(t.z * 2)) * 0.2);
    for (const [x, z, a, b, y] of [[0, 0, 4, 0, 8], [-0.9, 0.5, 0, 16, 7.4], [0.9, 0.3, 0, -18, 7.6], [0.2, -0.9, 18, 6, 7], [-0.3, 0.9, -20, -5, 6.6], [-1.2, -0.5, 10, 30, 6], [1.2, -0.5, 8, -32, 6.2]].map((q) => q as number[])) h.add("root", [x - 0.45, 0, z - 0.45], [x + 0.45, y, z + 0.45], blade(y < 7), [a, 0, b]);
    h.add("root", [-1.7, 1.9, -1.5], [1.7, 2.8, 1.5], mat(C.moss, { lift: 0.25 }));
  }),
  make("loot-straw", (h) => {
    // 허리를 묶은 짚단: 위아래가 벌어진다
    const hay = mat(C.straw, { grain: 0.3 });
    for (const [x, z, a, b] of [[-1.5, -0.6, 0, 12], [0, 0.9, -12, 0], [1.5, -0.4, 0, -12], [0, -1.1, 12, 0], [-0.7, 0.2, 0, 4], [0.8, 0.3, 0, -5]]) h.add("root", [x - 0.8, 0, z - 0.8], [x + 0.8, 7.4 - Math.abs(x) * 0.5, z + 0.8], hay, a ? [a, 0, 0] : [0, 0, b], [x * 0.5, 3.2, z * 0.5]);
    h.add("root", [-2, 2.6, -1.8], [2, 3.8, 1.8], mat(C.red));
  }),

  // 이끼 낀 유적: 부러진 기둥과 떠 있는 수정. 던전 지역의 들머리에 세운다
  make("ruin", (h) => {
    const old: Paint = (t) => (t.ny > 0 && hash(Math.floor(t.x / 2), Math.floor(t.z / 2)) < 0.6) || (t.y < 5 && hash(Math.floor(t.x), Math.floor(t.z), Math.floor(t.y / 2)) < 0.3) ? pick(C.moss, t.ny > 0 ? 0.6 : 0.4) : rock(t);
    h.add("root", [-14, 0, -7], [14, 3, 7], old);
    for (const [x, y] of [[-10, 30], [10, 19]] as const) {
      h.add("root", [x - 4, 2.6, -4], [x + 4, 6, 4], old);
      h.add("root", [x - 2.8, 5.6, -2.8], [x + 2.8, y, 2.8], (t) => (on(t).n !== 1 && Math.floor(on(t).u * 2) % 4 === 1 ? C.stone[1] : old(t)));
    }
    h.add("root", [-14, 29.6, -4], [-6, 33, 4], old);
    h.add("root", [-13.4, 32.6, -3.4], [0.5, 36, 3.4], old, [0, 0, -5], [-10, 33, 0]);
    h.add("root", [7.4, 18.6, -1.8], [11.6, 21.4, 2.2], old, [0, 0, 16]);
    h.add("root", [-2.2, 10, -2.2], [2.2, 19, 2.2], mat(C.crystal), [0, 45, 0]);
    h.add("root", [-1.4, 8, -1.4], [1.4, 21, 1.4], mat(C.crystal, { lift: 0.25 }), [0, 45, 0]);
  }),
  make("bush", (h) => {
    const lump = (x: number, z: number, w: number, y: number, t: number, a: number) => h.add("root", [x - w, y, z - w], [x + w, y + t, z + w], leafy(C.leaf2), [0, a, 0]);
    lump(0, 0, 6, 1, 10, 12);
    lump(5, 2.4, 4.2, 0, 7.4, 40);
    lump(-5, -1.6, 4.4, 0, 8, 70);
    lump(-1.4, 4.6, 4, 0, 6.6, 26);
    lump(1.6, -4.6, 4.2, 0, 7.6, 58);
    lump(0.4, 0.4, 3.8, 10, 3, 50);
    for (const [x, y, z] of [[4.4, 6, 6.4], [-3, 5.4, 8.6], [-8.6, 5, 1], [8.8, 5, 0], [2, 9.4, 5.4]]) h.add("root", [x - 0.8, y - 0.8, z - 0.8], [x + 0.8, y + 0.8, z + 0.8], mat(C.red));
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
  // 버려진 땅에 우거진 잡초: 억센 잎이 사방으로 벌어진다
  make("weed-0", (h) => {
    const green = from("#5f9a4a"), blade = (x: number, z: number, dx: number, dz: number, y: number, w: number) => h.bar("root", [x, 0, z], [x + dx, y, z + dz], w, w * 0.6, (t) => pick(green, t.y < 2 ? 0.2 : t.y > y - 1.8 ? 0.8 : 0.5));
    for (const [x, z, dx, dz, y, w] of [[0, 0, 0.6, -0.8, 11, 1.7], [1, 0.6, 3.4, 1.6, 9, 1.6], [-1, 0.4, -3.6, 0.8, 9.6, 1.6], [0.2, -1, 1, -3.8, 8.4, 1.5], [0, 1, -1.2, 3.8, 8, 1.5], [1.4, -0.8, 4.6, -2.2, 6, 1.4], [-1.4, -0.6, -4.4, -2.4, 6.2, 1.4], [0.8, 1.4, 2.8, 4, 5.6, 1.4]] as const) blade(x, z, dx, dz, y, w);
    h.add("root", [-2, 0, -2], [2, 1.6, 2], mat(green, { lift: -0.2 }), [0, 30, 0]);
  }),
  // 넓은 잎 사이로 마른 꽃대가 솟은 잡초
  make("weed-1", (h) => {
    const green = from("#7da850"), dry = from("#b99a52");
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.3, r = 4.4 + (i % 2) * 1.2, y = 3.4 + (i % 3) * 1.1;
      h.bar("root", [Math.cos(a) * 0.8, 0.4, Math.sin(a) * 0.8], [Math.cos(a) * r, y, Math.sin(a) * r], 2.5, 0.7, (t) => pick(green, on(t).side < 0.5 ? 0.3 : Math.abs(on(t).u - on(t).w / 2) < 0.4 ? 0.8 : 0.55));
    }
    for (const [x, z, dx, dz, y] of [[0.4, 0, 0.8, 0.5, 12.6], [-0.7, 0.5, -1.7, 0.9, 10.4], [0.2, -0.8, 0.8, -1.8, 9]] as const) {
      h.bar("root", [x, 0, z], [x + dx, y, z + dz], 0.8, 0.8, mat(dry, { lift: -0.1 }));
      h.add("root", [x + dx - 1, y - 0.6, z + dz - 1], [x + dx + 1, y + 2.4, z + dz + 1], mat(dry, { grain: 0.3 }), [0, 30, 0]);
    }
  }),
  // 밭을 일구기 전에 치워야 하는 돌
  make("stone-0", (h) => {
    h.add("root", [-4.4, 0, -3.4], [3, 4.6, 3], rock, [0, 20, 0]);
    h.add("root", [1, 0, -1.4], [5.2, 3, 3.6], rock, [0, -26, 0]);
    h.add("root", [-2.6, 4.2, -1.8], [1.2, 5.8, 1.6], rock, [0, 38, 0]);
  }),
  make("stone-1", (h) => {
    h.add("root", [-3.6, 0, -3.2], [3.4, 5.6, 2.8], rock, [0, -18, 0]);
    h.add("root", [-5.4, 0, 0.6], [-1.6, 2.6, 4], rock, [0, 24, 0]);
    h.add("root", [2.2, 0, 1.4], [4.8, 1.9, 4], rock, [0, 12, 0]);
  }),
  // 떨어진 굵은 나뭇가지
  make("branch", (h) => {
    const bark = wood(C.wood, -0.1), cut = flat(C.pale[3]);
    h.add("root", [-7, 0.2, -1.3], [6.4, 2.9, 1.3], bark, [0, 14, 0]);
    h.add("root", [-7.3, 0.6, -0.9], [-6.9, 2.5, 0.9], cut, [0, 14, 0], [0, 1.5, 0]);
    h.bar("root", [1.6, 1.8, 0.2], [5.4, 3.4, 4.6], 1.5, 1.5, bark);
    h.bar("root", [-2.6, 1.8, 0], [-4.4, 3.2, -4], 1.3, 1.3, bark);
    h.add("root", [4.2, 3, 3.6], [7, 3.8, 6], leafy(), [0, 30, 14]);
  }),
  // 연못가의 갈대와 물 위의 연잎
  make("reed", (h) => {
    const green = from("#6f9f4e"), head = from("#8a5a3c");
    for (const [x, z, dx, dz, y, top] of [[0, 0, 0.3, 0.4, 19, 1], [2.2, 1, 1, 0.6, 15, 1], [-2, 0.8, -1.2, 0.4, 16.6, 1], [0.6, -2, 1.4, -2, 12, 0], [-1.2, -1.4, -2.4, -1.6, 11, 0], [1, 2.2, 2.6, 2.4, 10, 0], [-1.6, 2, -2.4, 2.2, 9, 0]] as const) {
      h.bar("root", [x, -8, z], [x + dx, y, z + dz], 0.9, 0.7, (t) => pick(green, t.y < 1 ? 0.25 : t.y > y - 2 ? 0.75 : 0.5));
      if (top) h.add("root", [x + dx - 0.9, y - 0.8, z + dz - 0.9], [x + dx + 0.9, y + 3.6, z + dz + 0.9], mat(head)), h.add("root", [x + dx - 0.25, y + 3.4, z + dz - 0.25], [x + dx + 0.25, y + 5, z + dz + 0.25], mat(green));
    }
  }),
  make("lily", (h) => {
    const pad = from("#5fae5a"), leaf: Paint = (t) => pick(pad, t.ny > 0 ? (Math.abs(t.x) < 0.5 || Math.abs(t.z) < 0.5 ? 0.8 : on(t).side < 0.7 ? 0.35 : 0.55) : 0.25);
    h.add("root", [-4, 0, -3.2], [4, 0.6, 3.2], leaf, [0, 12, 0]);
    h.add("root", [-3.2, 0.04, -4], [3.2, 0.56, 4], leaf, [0, 12, 0]);
    h.add("root", [4.6, 0, 3], [8.4, 0.5, 6.6], leaf, [0, 34, 0]);
    h.add("root", [-1, 0.5, -1], [1, 2.4, 1], mat(C.blossom, { lift: 0.2 }), [0, 40, 0]);
    h.add("root", [-1.9, 0.5, -1.9], [1.9, 1.3, 1.9], mat(C.blossom), [0, 0, 0]);
  }),
];
