// 목장: 동물과 축산 용품을 사는 곳. 마을처럼 농장과 같은 세상의 먼 좌표(RANCH_AT)에 있다. 여기 적은 자리는 모두 목장 안의 좌표다.
// 동물은 풀밭(PENS)마다 정해진 수가 살고, 울타리 문은 사람이 다가가면 열렸다가 저절로 닫힌다.
import type { MapDef } from "./maps";
import type { Spot } from "./render/place";
import type { Place, Swing, Zone } from "./sim/types";
import { type Folk, type House, folkPlaces, seatPlaces } from "./village";

/** 농장과 마을 사이의 빈 좌표. 어느 쪽에서도 보이지 않을 만큼 떨어져 있다. */
export const RANCH_AT: [number, number] = [90, 0];
const W = 56, H = 46, EAST = 51, SOUTH = 41, E = Math.PI / 2;
const digits = (s: string) => [...s].map(Number), NORTH = digits("55555444333333444333334443333333344443333344433333444555"), WEST = digits("5555554443334444333344443333334444333344443333");
const high = (x: number, z: number): boolean => x < 0 || z < 0 || z < (NORTH[Math.floor(x)] ?? 3) - 1 || x < (WEST[Math.floor(z)] ?? 3);

export const RANCH_HOUSES: House[] = [
  { model: "ranch-barn", spot: [41, 0, 10.4, 0], name: "외양간", door: [41, 14.4] },
  { model: "ranch-house", spot: [10.6, 0, 26, 0], name: "목장 주인의 집", door: [9.6, 28.8] },
];
export const RANCH_FOLKS: Folk[] = [
  { id: "marta", name: "마르타", x: 25.7, z: 20.2, yaw: Math.PI, shop: "ranch", lines: ["어서 와. 동물이 보고 싶으면 울타리 안으로 들어가도 돼.", "닭은 닭장에, 염소와 양은 외양간에 산단다. 집부터 지어 두렴.", "건초를 손에 들고 있으면 양도 염소도 따라온단다."] },
  { id: "finn", name: "핀", x: 34.6, z: 26.4, yaw: E, lines: ["닭들은 모이만 보면 정신없이 달려와.", "울타리 문은 놓으면 저절로 닫혀. 그래서 양이 나간 적이 없지.", "비가 와도 양은 끄떡없어. 염소는 질색하지만."] },
];
/** 울타리를 두른 곳: 이름, 넓이, 사는 동물과 수, 문이 난 자리 (남쪽이나 북쪽 울타리의 x). */
interface Pen { name: string; x0: number; z0: number; x1: number; z1: number; foe: Zone["foe"]; max: number; gate: number; side: "n" | "s" }
export const PENS: Pen[] = [
  { name: "양 풀밭", x0: 6, z0: 5, x1: 18, z1: 16, foe: "sheep", max: 4, gate: 14, side: "s" },
  { name: "염소 풀밭", x0: 20, z0: 5, x1: 31, z1: 14, foe: "goat", max: 3, gate: 24, side: "s" },
  { name: "닭 마당", x0: 37, z0: 23, x1: 48, z1: 32, foe: "chicken", max: 6, gate: 41, side: "n" },
];
/** 문의 너비 (칸). */
const GATE = 2;
/** 울타리의 높이. 뛰면 넘을 수 있다. */
const RAIL = 0.95;
/** 세계의 좌표로 옮긴 풀밭과 문. 동물은 울타리에서 조금 떨어져 다닌다. */
export const RANCH_ZONES: Zone[] = PENS.map((q) => ({ name: q.name, x0: q.x0 + 0.6 + RANCH_AT[0], z0: q.z0 + (q.side === "n" ? 1.3 : 0.6) + RANCH_AT[1], x1: q.x1 - 0.6 + RANCH_AT[0], z1: q.z1 - (q.side === "s" ? 1.3 : 0.6) + RANCH_AT[1], foe: q.foe, max: q.max, every: 0.2, kept: true }));
export const swingsOf = (): Swing[] => PENS.map((q) => {
  const x = q.gate + RANCH_AT[0], z = (q.side === "s" ? q.z1 : q.z0) + RANCH_AT[1];
  return { x: x + GATE / 2, z, out: 1, open: false, block: { p: [[x, z - 0.1], [x + GATE, z - 0.1], [x + GATE, z + 0.1], [x, z + 0.1]], lo: 0, hi: RAIL, off: false } };
});
/** 한 칸짜리 울타리로 두른다. 문의 자리는 비워 둔다. */
const fences: Spot[] = PENS.flatMap((q) => {
  const l: Spot[] = [];
  for (let x = q.x0; x < q.x1; x++) for (const z of [q.z0, q.z1]) if (!(z === (q.side === "s" ? q.z1 : q.z0) && x >= q.gate && x < q.gate + GATE)) l.push([x, 0, z, 0]);
  for (let z = q.z0; z < q.z1; z++) l.push([q.x0, 0, z, -E], [q.x1, 0, z, -E]);
  return l;
});
/** 줄이 끝나는 모서리와 문의 왼쪽 기둥. */
const posts: Spot[] = PENS.flatMap((q): Spot[] => [[q.x1, 0, q.z1, 0], [q.gate, 0, q.side === "s" ? q.z1 : q.z0, 0]]);
export const RANCH_SEATS: Spot[] = [[14.6, 0, 27.6, 0], [31.4, 0, 27.4, E]];
/** 풀이 닳은 마당: 흙길을 여러 줄 겹쳐 둥글게 편다. */
const YARD = { x: 28.6, z: 23.6, rx: 6.4, rz: 3 };
const yard: MapDef["path"] = Array.from({ length: 7 }, (_, i) => { const k = i / 3 - 1, w = YARD.rx * Math.sqrt(1 - k * k * 0.9), z = YARD.z + k * YARD.rz; return [[YARD.x - w, z], [YARD.x + w, z]]; });
export const RANCH_WELL = { x: 20.6, z: 27.6 };
/** 읽을 글. */
export const RANCH_NOTES: Record<string, string[]> = {
  ranch: ["목장 안내판", "양 풀밭과 염소 풀밭은 북쪽, 닭 마당은 동쪽.", "울타리 문은 다가가면 열리고 저절로 닫힙니다.", "건초와 모이는 매대에서 팝니다.", "동물을 데려가려면 농장에 살 집이 먼저 있어야 합니다."],
};
const rail = (from: number, to: number, at: (k: number) => Spot, gap: [number, number] = [0, 0]): Spot[] => Array.from({ length: to - from }, (_, i) => from + i).filter((k) => k < gap[0] || k >= gap[1]).map(at);
const walls: Spot[] = [...rail(3, SOUTH, (z) => [EAST, 0, z, -E]), ...rail(4, EAST, (x) => [x, 0, SOUTH, 0], [25, 28])];
const ROADS: MapDef["path"] = [[[26.5, 62], [26.8, 54], [26.5, 46], [26.5, 40], [27, 32], [28, 26]], [[24, 23.6], [18, 24], [15, 19], [15, 16.6]], [[25, 21], [25, 14.6]], [[34, 22.6], [38, 20.6], [41, 17.6], [41, 15]], [[39, 20.4], [42, 21.4], [42, 22.6]], [[19, 24.2], [16, 29.8], [9.8, 30]]];
export const RANCH: MapDef = {
  id: "ranch", w: W, h: H, high,
  path: [...ROADS, ...yard], field: [],
  set: {
    ...Object.fromEntries(RANCH_HOUSES.map((q) => [q.model, [q.spot]])),
    fence: fences, post: posts,
    "ranch-coop": [[43.4, 0, 25.4, 0]],
    "ranch-stall": [[28, 0, 19.2, 0]],
    "ranch-bales": [[34.6, 0, 11.4, 0.1], [47.4, 0, 14.4, -0.2], [23.4, 0, 18.4, 0.5]],
    "ranch-bale": [[35.4, 0, 14.4, 0.6], [32.2, 0, 19.6, -0.3], [16, 0, 6.9, 0.4], [22, 0, 6.6, -0.3]],
    "ranch-heap": [[46.6, 0, 18.6, 0.4]],
    "ranch-trough": [[10, 0, 6.6, 0], [27.6, 0, 6.4, 0], [39.4, 0, 30.6, 0.05]],
    "ranch-cart": [[20.6, 0, 20.4, 0.7]],
    "ranch-cans": [[37, 0, 15.4, 0.3], [6.4, 0, 30.4, 0]],
    well: [[RANCH_WELL.x, 0, RANCH_WELL.z, 0]],
    "town-board": [[23.6, 0, 37.4, 0.25]], "town-post": [[30, 0, 37.6, -0.2]],
    "town-seat": RANCH_SEATS,
    "town-lamp": [[23.6, 0, 33, 0], [30.4, 0, 30.4, 0], [36.4, 0, 17.6, 0], [21.6, 0, 22.8, 0], [13.4, 0, 30.8, 0]],
    "town-bed": [[13.4, 0, 33.6, 0.1]],
    barrel: [[45.6, 0, 14.6, 0.3], [5.8, 0, 28.6, 0.2]], crate: [[31.6, 0, 18, 0.2], [30.8, 0, 16.8, 0.8]],
    "tree-0": [[33.8, 0, 6.2, 0.5], [18.6, 0, 33.4, 1.2, 0.95], [46.4, 0, 36.2, 2], [8.4, 0, 19.6, 0.4, 0.9]],
    "tree-1": [[6.6, 0, 36, 0.2], [34.6, 0, 35.4, 1.4, 0.95], [19.2, 0, 17.8, 0.8, 0.85]],
    "tree-blossom": [[12.4, 0, 37.4, 1.1, 0.95], [40.4, 0, 36.4, 0.4, 0.9]],
    bush: [[4.8, 0, 22.4, 0.3], [16.6, 0, 26.2, 1.1], [33, 0, 31.6, 0.7], [20.4, 0, 38.4, 2], [48.8, 0, 20.4, 0.9], [36.2, 0, 38.8, 1.7], [9, 0, 33.8, 2.2]],
  },
  strewn: [], grass: 1500,
  start: { x: 26.5, z: 38.6 }, loose: {} as MapDef["loose"], zones: [], springs: [], places: [], pond: null, seasons: true, once: [],
  porch: [10, 2, 30], sign: "", view: { x: 27, z: 22 }, inside: { x0: 3, z0: 3, x1: EAST, z1: SOUTH },
  rim: {
    road: [ROADS[0]],
    set: {
      ...Object.fromEntries([0, 1, 2].map((k) => [`wall-${k}`, walls.filter((q) => (Math.floor(q[0]) * 7 + Math.floor(q[2]) * 5) % 3 === k)])),
      pillar: [[EAST, 0, SOUTH, 0], [25, 0, SOUTH, 0], [28, 0, SOUTH, 0]], gate: [[25.25, 0, SOUTH, 0]],
    },
    beyond: () => false,
  },
};
/** 목장에서 할 일이 있는 자리 (세계의 좌표). 마을의 북쪽 문에서 온다. back은 그 문 앞이다. */
export const ranchPlaces = (back: { x: number; z: number }): Place[] => [
  { kind: "road", x: RANCH_AT[0] + 26.5, z: RANCH_AT[1] + SOUTH - 0.4, r: 1.1, name: "마을", to: [back.x, back.z, Math.PI] },
  ...folkPlaces(RANCH_AT, RANCH_FOLKS), ...seatPlaces(RANCH_AT, RANCH_SEATS),
  { kind: "well", x: RANCH_AT[0] + RANCH_WELL.x, z: RANCH_AT[1] + RANCH_WELL.z, r: 0.75, name: "우물" },
  { kind: "board", x: RANCH_AT[0] + 23.6, z: RANCH_AT[1] + 37.9, r: 0.6, name: "안내판", id: "ranch" },
];
/** 목장으로 들어서는 자리. */
export const RANCH_IN: [number, number, number] = [RANCH_AT[0] + 26.5, RANCH_AT[1] + SOUTH - 2.4, 0];
