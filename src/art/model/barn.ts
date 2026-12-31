// 외양간과 그 식구: 농장에 짓는 외양간 한 벌, 숫염소와 숫양, 새끼, 털을 깎은 양, 젖과 털 (docs/barn.md).
// 앞면은 +Z이고 16단위가 한 칸이다. 자리는 sim/shed.ts의 barn과 같다. 가축은 앞이 -Z다.
import { cel, flat, from, hash, hex, mat, type Paint, pick, type Ramp, sculpt, wood } from "./kit";
import { frame, goatBoxes, goatBones, grown } from "./beasts";
import { hay, sheepBoxes, sheepBones, slats, straw } from "./ranch";
import { C, make } from "./things";
import { block, pane, T, tiles } from "./town";
import type { ModelDef } from "./types";

const red = from("#a8463e"), trim = from("#efe3cc"), white = mat(trim), skin = slats(red, 4.2), beam = wood(C.wood), pale = wood(C.pale), iron = mat(C.iron, { lift: 0.1 }), tin = from("#b9c0cc"), slate = from("#6d6a80");
type Box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, p: Paint) => void;
/** 지붕의 꺾인 선: 처마, 꺾이는 곳, 꼭대기 (x, y). */
const EAVE: [number, number] = [59, 33], KNEE: [number, number] = [41, 52], TOP: [number, number] = [0, 66];
/** 그 높이에서 지붕 밑의 반너비. */
const under = (y: number): number => { const [a, b] = y < KNEE[1] ? [EAVE, KNEE] : [KNEE, TOP]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
const water = (name: string, r: Ramp): ModelDef => make(name, (h) => h.add("root", [11.6, 2.2, -34.8], [45.2, 3, -29.2], (t) => pick(r, 0.55 + (hash(Math.floor(t.x / 3), Math.floor(t.z / 1.4)) - 0.5) * 0.24)));

/** 새끼: 몸이 짧고 머리가 크고 뿔이 없다. 게임에서 절반쯤으로 줄이므로 크게 그린다. */
const young = (name: string, coat: Ramp, face: Ramp, woolly: boolean): ModelDef => {
  const b = sculpt(), fur: Paint = (t) => { const n = hash(Math.floor(t.x * 0.9 + t.nx * 7), Math.floor(t.y * 0.9), Math.floor(t.z * 0.9) + t.nz * 5); return pick(coat, cel(t, { low: 0.9 }) + (n < (woolly ? 0.26 : 0.1) ? -0.2 : n > 0.88 ? 0.2 : 0)); };
  b.add("body", [-3.1, 6.2, -4], [3.1, 11.4, 4.8], fur), b.add("body", [-3.6, 7.2, -3.2], [3.6, 10.6, 4], fur), b.add("body", [-2.4, 5.7, -3], [2.4, 11.9, 3.8], fur);
  b.add("tail", [-0.9, 9, 4.6], [0.9, 11.4, 6.2], fur, [-24, 0, 0], [0, 10.6, 4.8]);
  b.add("neck", [-1.9, 9, -6], [1.9, 13.4, -3.2], fur, [14, 0, 0], [0, 10, -4.4]);
  b.add("head", [-2.7, 11.8, -9.6], [2.7, 16.8, -4.6], mat(face)), b.add("head", [-1.8, 12, -11.4], [1.8, 14.4, -9.4], mat(face)), b.add("head", [-0.8, 13.2, -11.7], [0.8, 14, -11.2], flat(from("#b08a80")[1]));
  if (woolly) b.add("head", [-2.9, 15.4, -8.6], [2.9, 17.8, -4.4], fur);
  else b.pair("head", [0.7, 16.6, -7.2], [1.7, 17.6, -6.2], mat(from("#8d7a68")));
  b.add("jaw", [-1.5, 11.2, -10.8], [1.5, 12.1, -7], mat(face, { lift: -0.06 }));
  b.pair("head", [2.66, 13.9, -8.6], [2.8, 14.9, -7.7], flat(hex("#241c2c")));
  b.pair("earR", [2.5, 14, -7], [5.7, 15.1, -5.6], mat(face), [0, 0, -20], [2.6, 14.6, -6.3]);
  // 다리가 길고 가늘다
  for (const [a, c, z, z1] of [["foreR", "shinR", -2.8, -2.8], ["hindR", "hockR", 3.4, 3.6]] as const) b.pair(a, [1, 3.6, z - 1], [2.9, 8, z + 1], fur), b.pair(c, [1.2, 0.9, z1 - 0.7], [2.7, 4, z1 + 0.7], mat(woolly ? face : coat)), b.pair(c, [1.1, 0, z1 - 0.8], [2.8, 1.1, z1 + 0.75], mat(from("#4d3f47")));
  return grown(name, b.boxes, frame({ leg: 7.2, fore: -2.8, hind: 3.4, wide: 2, knee: 3.4, neck: [0, 10, -4], head: [0, 13, -6], jaw: [0, 11.8, -7.6], ear: [2.6, 14.6, -6.3], tail: [0, 10.6, 4.8] }));
};
const FLEECE = from("#efe6d6"), PATCH = from("#b98a5e"), DARK = from("#8b6c5a"), DUSK = from("#5a4540"), CREAM = from("#f1eadb"), SKIN = from("#e3c9ae"), SOOT = from("#5a4a52"), BROWN = from("#a98b74"), COCOA = from("#6b5148");

export const barn: ModelDef[] = [
  // 바닥, 돌 턱, 건초통, 물통, 짚 깐 잠자리
  make("bed-barn", (h) => {
    const box: Box = (x0, x1, y0, y1, z0, z1, p) => h.add("root", [x0, y0, z0], [x1, y1, z1], p), sill = block(C.stone, 6, 3.4);
    box(-53.4, 53.4, 0, 0.7, -37.4, 37.4, (t) => (hash(Math.floor(t.x * 0.5), Math.floor(t.z * 1.2)) < 0.24 ? pick(hay, 0.4 + (hash(Math.floor(t.x * 1.6), Math.floor(t.z * 3)) - 0.5) * 0.5) : pick(C.pale, 0.3 - (((t.z % 7) + 7) % 7 < 0.6 ? 0.3 : 0))));
    box(-54.7, 54.7, 0, 5.2, -38.7, -36.5, sill), box(-54.7, -15.4, 0, 5.2, 36.5, 38.7, sill), box(15.4, 54.7, 0, 5.2, 36.5, 38.7, sill);
    for (const s of [-1, 1]) box(Math.min(s * 54.7, s * 52.5), Math.max(s * 54.7, s * 52.5), 0, 5.1, -36.4, 36.4, sill);
    // 잠자리: 양옆에 짚이 두툼하다
    for (const s of [-1, 1]) for (const [a, b, z0, z1, y] of [[33, 51.6, -8, 33, 1.7], [35, 50, -5.6, 30, 2.2], [15.6, 31, 6, 34, 1.4]]) box(Math.min(s * a, s * b), Math.max(s * a, s * b), 0.6, y, z0, z1, straw);
    // 건초통: 다리 넷에 얕은 통, 뒤에 살이 선 시렁
    for (const x of [-46.6, -4]) for (const z of [-36, -29.4]) box(x, x + 2.4, 0.6, 5, z, z + 2, beam);
    box(-47.2, -0.8, 4, 5.4, -36.4, -27.5, pale), box(-47.2, -0.8, 5.2, 9, -28.9, -27.5, pale), box(-47.2, -45.8, 5.2, 9, -36.2, -28.8, pale), box(-2.2, -0.8, 5.2, 9, -36.2, -28.8, pale);
    for (let i = 0; i < 8; i++) box(-44.6 + i * 5.8, -43.4 + i * 5.8, 5.2, 20, -36.3, -35.3, beam);
    box(-47, -1, 19.4, 21, -36.4, -35, beam);
    // 물통: 쇠테를 두른 나무통
    const [x0, x1] = [9.8, 47];
    box(x0, x1, 0.6, 2.2, -36.4, -27.6, beam), box(x0, x1, 2, 8.6, -36.4, -34.9, pale), box(x0, x1, 2, 8.6, -29.1, -27.6, pale), box(x0, x0 + 1.6, 2, 8.6, -35, -29, pale), box(x1 - 1.6, x1, 2, 8.6, -35, -29, pale);
    for (const x of [17, 28.4, 38.4]) box(x, x + 1.4, 1.4, 8.8, -27.7, -27.2, mat(tin));
  }),
  // 남은 건초와 물: 남은 만큼 올라온다
  make("bed-barnfeed", (h) => { h.add("root", [-45.6, 3.6, -35.2], [-2.4, 7.4, -29], straw); for (const [x, w, y] of [[-37, 6, 9.2], [-24, 7, 8.7], [-10.6, 6, 9.4]]) h.add("root", [x - w, 7, -34.8], [x + w, y, -29.6], straw); }),
  water("bed-barnwater", from("#5fa6dc")), water("bed-barnice", from("#cfe6f2")),
  // 쌓인 헌 짚 한 무더기
  make("bed-barnmuck", (h) => { const old = mat(from("#8f7440"), { grain: 0.4 }); h.add("root", [-5, 0.4, -3.6], [5, 1.5, 3.6], old), h.add("root", [-3.2, 1.4, -2.4], [2.6, 2.5, 2], old, [0, 14, 0]), h.add("root", [2, 0.4, 2.6], [6.4, 1.2, 5.6], old, [0, 30, 0], [4, 0, 4]); }),
  ...(["n", "s", "w", "e"] as const).map((k) => make(`bed-barnwall-${k}`, (h) => {
    const box: Box = (x0, x1, y0, y1, z0, z1, p) => h.add("root", [x0, y0, z0], [x1, y1, z1], p);
    if (k === "w" || k === "e") {
      const s = k === "e" ? 1 : -1, side = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
      box(...side(52.7, 54.4), 5.1, 36.6, -36, 36, skin);
      for (const z of [-18, 18]) {
        const [a, b] = side(54, 55.4), [c, d] = side(54.1, 55);
        box(a, b, 15, 27, z - 6.4, z + 6.4, white), box(...side(54.6, 55.7), 16.4, 25.6, z - 5, z + 5, (t) => pick(C.glass, 0.4 + (Math.floor((t.y - t.z) / 3) % 3 ? 0 : 0.35))), box(...side(55, 56), 16.4, 25.6, z - 0.6, z + 0.6, white), box(c, d, 13.4, 15, z - 7.2, z + 7.2, white);
      }
      return;
    }
    const f = k === "s" ? 1 : -1, z = (a: number, b: number): [number, number] => (f > 0 ? [a, b] : [-b, -a]), at = z(36.7, 38.4);
    if (k === "n") box(-54.4, 54.4, 5.2, 34, ...at, skin);
    else box(-54.4, -15.4, 5.2, 34, ...at, skin), box(15.4, 54.4, 5.2, 34, ...at, skin), box(-15.6, 15.6, 31.6, 34, ...at, skin);
    // 박공: 꺾인 지붕 밑을 계단으로 채운다
    for (let y = 34; y < 62.5; y += 1.5) { const w = Math.min(54.4, under(y + 1.5) - 1.6); box(-w, w, y, y + 1.5, ...at, skin); }
    for (const x of [-55, 51.6]) box(x, x + 3.4, 0.2, 34, ...z(36.2, 39), white);
    box(-51.4, 51.4, 34.4, 36.4, ...z(37, 39.1), white);
    if (k === "s") {
      box(-17.4, -15.2, 0.4, 33.4, 36.2, 39.3, white), box(15.2, 17.4, 0.4, 33.4, 36.2, 39.3, white), box(-17.6, 17.6, 31.4, 33.6, 36.1, 39.4, white);
      // 다락문과 X자 덧댄 판자
      box(-9, 9, 39, 53.6, 38.2, 39.2, white), box(-7.4, 7.4, 40.4, 52.2, 38.8, 39.7, slats(from("#8f3a35"), 3.4));
      for (const a of [38, -38]) h.add("root", [-8.8, 45.4, 39.5], [8.8, 47.2, 40.1 + a / 400], white, [0, 0, a], [0, 46.3, 39.6]);
      for (const x of [-35, 35]) pane(h, x, 20, 38.4, 10, 9);
    }
  })),
  // 문짝: 두 짝이 같은 모델이고 하나는 뒤집어 단다
  make("bed-barnleaf", (h) => {
    h.add("root", [0.2, 1, -0.8], [14.9, 31, 0.8], slats(from("#8f3a35"), 3.6));
    for (const s of [0, 1]) { const z0 = s ? 0.7 : -1.6, z1 = s ? 1.6 : -0.7; for (const y of [1.6, 14.8, 28]) h.add("root", [0.3, y, z0], [14.8, y + 2.4, z1], white); for (const x of [0.3, 12.6]) h.add("root", [x, 1.7, z0 + 0.1], [x + 2.2, 30.3, z1 - 0.1], white); }
    for (const y of [6, 23]) h.add("root", [-0.4, y, -1.9], [5, y + 1.2, 1.9], iron);
  }),
  make("bed-barnroof", (h) => {
    // 지붕널은 기울기마다 한 장이다. 앞뒤로 처마가 나온다
    const slab = (s: number, a: [number, number], b: [number, number], p: Paint) => {
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]) + 1.4, deg = (Math.atan2(b[1] - a[1], a[0] - b[0]) * 180) / Math.PI;
      h.add("root", s > 0 ? [b[0] - 0.4, b[1], -43] : [-b[0] - len, b[1], -43], s > 0 ? [b[0] + len, b[1] + 2.6, 43] : [-b[0] + 0.4, b[1] + 2.6, 43], p, [0, 0, -s * deg], [s * b[0], b[1], 0]);
    };
    const skin = tiles(slate);
    for (const s of [1, -1]) slab(s, EAVE, KNEE, skin), slab(s, KNEE, TOP, skin);
    h.add("root", [-2.6, TOP[1] + 0.4, -43.8], [2.6, TOP[1] + 4, 43.8], mat(slate, { lift: -0.12 }));
    // 환기탑
    h.add("root", [-6, TOP[1] + 1, -6], [6, TOP[1] + 10, 6], white), h.add("root", [-6.4, TOP[1] + 3.6, -4], [6.4, TOP[1] + 8.4, 4], flat(T.dark[1])), h.add("root", [-4, TOP[1] + 3.6, -6.4], [4, TOP[1] + 8.4, 6.4], flat(T.dark[1]));
    h.add("root", [-7.6, TOP[1] + 9.8, -7.6], [7.6, TOP[1] + 12, 7.6], mat(slate)), h.add("root", [-4.6, TOP[1] + 11.8, -4.6], [4.6, TOP[1] + 14, 4.6], mat(slate, { lift: -0.08 }));
  }),
  make("loot-barn", (h) => {
    h.add("root", [-3.8, 0, -2.8], [3.8, 3.4, 2.8], slats(red, 1.2)), h.add("root", [-1.4, 0.1, 2.6], [1.4, 2.7, 3.1], white), h.add("root", [-1, 0.1, 2.9], [1, 2.3, 3.3], flat(from("#8f3a35")[1])), h.add("root", [-2.6, 3.2, -2.7], [2.6, 5.4, 2.7], slats(red, 1.2));
    for (const s of [-1, 1]) h.add("root", s > 0 ? [2.6, 5.2, -3.3] : [-5.4, 5.2, -3.3], s > 0 ? [5.4, 6, 3.3] : [-2.6, 6, 3.3], tiles(slate), [0, 0, -s * 52], [s * 2.6, 5.2, 0]), h.add("root", s > 0 ? [0, 6.6, -3.3] : [-3, 6.6, -3.3], s > 0 ? [3, 7.4, 3.3] : [0, 7.4, 3.3], tiles(slate), [0, 0, -s * 24], [0, 6.6, 0]);
  }),
  make("loot-barnPlan", (h) => {
    const paper = from("#c98a72");
    h.add("root", [-3.4, 0.4, -2.4], [3.4, 0.9, 2.4], (t) => { const x = Math.abs(t.x), z = t.z; return t.ny < 0.5 ? paper[1] : (Math.abs(x - 2.1) < 0.25 && z > -0.4 && z < 1.6) || (Math.abs(z - 1.6) < 0.25 && x < 2.3) || (Math.abs(x - 0.7) < 0.2 && z > 0.2 && z < 1.6) || (Math.abs(x + z * 0.7 - 1.9) < 0.3 && z < -0.3 && z > -1.3) || (Math.abs(x * 0.4 + z + 1.7) < 0.28 && x < 2.8 && z < -1) ? T.white[4] : paper[2]; });
    for (const s of [-1, 1]) h.add("root", [s * 3.7 - 0.7, 0, -2.6], [s * 3.7 + 0.7, 1.4, 2.6], mat(paper, { lift: 0.1 }));
  }),
  // 양털 가위: 날 둘이 둥근 손잡이로 이어져 있다
  make("loot-shears", (h) => {
    for (const s of [-1, 1]) h.add("root", [s > 0 ? 0.2 : -1.5, 0.3, -4.6], [s > 0 ? 1.5 : -0.2, 1, 0.6], mat(tin, { lift: 0.15 }), [0, -s * 9, 0], [0, 0, 0.6]), h.add("root", [s > 0 ? 0.7 : -1.9, 0.2, 0.4], [s > 0 ? 1.9 : -0.7, 1.3, 3.6], mat(from("#7a4a34")), [0, s * 8, 0], [s * 1.2, 0, 0.6]);
    h.add("root", [-1.9, 0.3, 3.3], [1.9, 1.2, 4.5], iron);
  }),
  make("loot-milk", (h) => {
    h.add("root", [-1.9, 0, -1.9], [1.9, 4.6, 1.9], (t) => pick(T.white, cel(t) + (t.y < 0.7 ? -0.15 : 0))), h.add("root", [-2.2, 0.5, -1.5], [2.2, 4, 1.5], mat(T.white)), h.add("root", [-1.5, 0.5, -2.2], [1.5, 4, 2.2], mat(T.white));
    h.add("root", [-1.1, 4.5, -1.1], [1.1, 6.4, 1.1], mat(T.white)), h.add("root", [-1.4, 6.2, -1.4], [1.4, 7.2, 1.4], mat(from("#6f9ad0"))), h.add("root", [-1.3, 1.5, 2.1], [1.3, 3.2, 2.5], mat(from("#6f9ad0")));
  }),
  make("loot-wool", (h) => { const curl: Paint = (t) => { const n = hash(Math.floor(t.x * 0.9 + t.nx * 7), Math.floor(t.y * 0.9), Math.floor(t.z * 0.9) + t.nz * 5); return pick(CREAM, cel(t) + (n < 0.28 ? -0.22 : n > 0.84 ? 0.2 : 0)); }; h.add("root", [-3.2, 0, -2.4], [3.2, 3.6, 2.4], curl), h.add("root", [-2.6, 0.4, -3], [2.6, 3, 3], curl), h.add("root", [-3.8, 0.6, -1.6], [3.8, 2.8, 1.6], curl), h.add("root", [-2, 3.4, -1.6], [2.2, 4.8, 1.6], curl); }),
  make("loot-litter", (h) => { const old = mat(from("#8f7440"), { grain: 0.4 }); h.add("root", [-3.4, 0, -2.6], [3.4, 1.8, 2.6], old), h.add("root", [-2.2, 1.6, -1.8], [2, 3, 1.6], old, [0, 16, 0]); for (const [x, z, a] of [[-2.6, 1.8, 30], [2.4, -1.4, -24], [1.2, 2.2, 70]]) h.add("root", [x - 1.6, 1.6, z - 0.3], [x + 1.6, 2.2, z + 0.3], straw, [0, a, 8]); }),
  // ---- 숫염소, 새끼 염소
  { ...grown("billy", goatBoxes(FLEECE, PATCH, true), goatBones) }, { ...grown("billy-1", goatBoxes(DARK, DUSK, true), goatBones) },
  young("kid", FLEECE, PATCH, false), young("kid-1", DARK, DUSK, false),
  // ---- 숫양, 새끼 양, 털을 깎은 양
  ...([[CREAM, SKIN], [CREAM, SOOT], [BROWN, COCOA]] as const).flatMap(([w, f], i) => { const t = i ? `-${i}` : ""; return [grown(`ram${t}`, sheepBoxes(w, f, { ram: true }), sheepBones), grown(`shorn${t}`, sheepBoxes(w, f, { bald: true }), sheepBones), grown(`shornram${t}`, sheepBoxes(w, f, { ram: true, bald: true }), sheepBones), young(`lamb${t}`, w, f, true)]; }),
];
