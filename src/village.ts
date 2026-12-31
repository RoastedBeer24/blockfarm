// 마을: 땅, 길, 건물, 소품, 가게 주인. 농장과 같은 세상의 먼 좌표(AT)에 놓인다. 여기 적은 자리는 모두 마을 안의 좌표다.
// 마을의 건물과 나무는 세계의 끝처럼 부서지지도 타지도 않는다. 앞면은 남쪽(+z)이고, 각도 π/2면 동쪽(+x)을 본다.
import type { MapDef } from "./maps";
import type { Spot } from "./render/place";
import type { Place, ShopId } from "./sim/types";

/** 농장의 좌표에서 이만큼 떨어져 있다. 서로 보이지 않을 만큼 멀다. */
export const AT: [number, number] = [200, 0];
const W = 60, H = 52, EAST = 55, SOUTH = 47, E = Math.PI / 2;
/** 서쪽 들머리: 절벽 사이로 난 길. */
const PASS: [number, number] = [21, 26];
/** 북쪽 들머리: 목장으로 가는 길. */
const LANE: [number, number] = [10, 15];
/** 북쪽 문을 나섰다가 돌아와 서는 자리. */
export const LANE_IN = { x: AT[0] + 12.5, z: AT[1] + 4 };
const digits = (s: string) => [...s].map(Number), NORTH = digits("555554443333444333344555544433334444333344455544433334445555"), WEST = digits("5555554443334445678888888888765334445554443334445555");
const high = (x: number, z: number): boolean => {
  if (z >= PASS[0] && z < PASS[1] && x < 8) return false;
  if (x >= LANE[0] && x < LANE[1] && z < 8) return false;
  if (x < 0 || z < 0) return true;
  return z < (NORTH[Math.floor(x)] ?? 3) - 1 || x < (WEST[Math.floor(z)] ?? 3);
};
const SQUARE = { x: 30, z: 26, r: 7.4 };
/** 분수의 못: 가운데, 물이 담긴 넓이와 높이. */
export const FOUNTAIN = { x: SQUARE.x, z: SQUARE.z, r: 1.78, y: 0.5 };
/** 돌을 깐 자리: 광장, 큰길, 가게 앞. */
const slabs: [number, number, number, number][] = [[8, 22, 24, 25], [36, 24, 55, 27], [28, 32, 32, 47], [15, 15, 26, 18], [25, 14, 35, 18], [28, 14, 32, 22], [38, 15, 44, 18], [34, 16, 40, 19], [42, 24, 51, 28], [9, 29, 12, 36], [9, 25, 12, 30], [32, 18, 36, 21], [20, 18, 24, 21], [46, 15, 50, 25]];
export const paved = (x: number, z: number): boolean => Math.hypot(x - SQUARE.x, z - SQUARE.z) < SQUARE.r || slabs.some(([a, b, c, d]) => x >= a && z >= b && x < c && z < d);

/** 건물: 모델, 자리, 이름, 문 앞의 자리. 안은 rooms.ts에 있다. */
export interface House { model: string; spot: Spot; name: string; door: [number, number] }
export const HOUSES: House[] = [
  { model: "town-store", spot: [20.5, 0, 12.2, 0], name: "잡화점", door: [18.9, 15] },
  { model: "town-clinic", spot: [30, 0, 11, 0], name: "진료소", door: [30, 13.6] },
  { model: "town-temple", spot: [41, 0, 11.2, 0], name: "사원", door: [41, 15.3] },
  { model: "town-inn", spot: [46.6, 0, 21, 0], name: "여관", door: [46.6, 24] },
  { model: "town-smithy", spot: [8.6, 0, 33, E], name: "대장간", door: [11.2, 31.7] },
  { model: "town-carpenter", spot: [9.6, 0, 40.4, E], name: "목공소", door: [12.2, 39.3] },
  { model: "town-museum", spot: [21, 0, 38.2, 0], name: "박물관", door: [21, 42.4] },
  { model: "town-home-0", spot: [38.4, 0, 38, 0], name: "파란 지붕 집", door: [38.4, 40.6] },
  { model: "town-home-1", spot: [48, 0, 35.4, 0], name: "붉은 지붕 집", door: [49, 38] },
  { model: "town-home-2", spot: [50.6, 0, 12.4, 0], name: "보라 지붕 집", door: [49.9, 15] },
];
/** 거리에 나와 있는 사람. 가게와 집 안에 있는 사람은 rooms.ts에 있다. look은 차림의 이름(LOOKS), yaw는 서 있는 쪽이다 (0이면 북쪽, π면 남쪽). */
export interface Folk { id: string; name: string; x: number; z: number; yaw: number; shop?: ShopId; lines: string[] }
export const FOLKS: Folk[] = [
  { id: "hugo", name: "휴고", x: 34.6, z: 30.6, yaw: 0.8, lines: ["분수 물은 산에서 내려온다네.", "남쪽 문은 호수로 가는 길인데, 아직 길을 고치는 중이야.", "자네가 그 농장을 맡은 사람이군."] },
  { id: "nina", name: "니나", x: 25.2, z: 31.2, yaw: -0.9, lines: ["안녕! 농장에 고라니도 와?", "나는 커서 모험가가 될 거야.", "밤에 숲에서 이상한 소리가 났어."] },
];
const rot = (x: number, z: number, dx: number, dz: number): [number, number] => [x + AT[0] + dx, z + AT[1] + dz];
/** 지역에 선 사람들과 긴 의자들의 할 일 자리. at은 지역의 자리다. */
export const folkPlaces = (at: [number, number], l: Folk[]): Place[] => l.map((q) => ({ kind: "folk", x: at[0] + q.x, z: at[1] + q.z, r: q.shop ? 0.9 : 0.32, name: q.name, id: q.id, ...(q.shop && { shop: q.shop }) }));
export const seatPlaces = (at: [number, number], l: Spot[]): Place[] => l.flatMap(([x, , z, r]) => [-0.37, 0.37].map((k): Place => { const fx = Math.sin(r), fz = Math.cos(r); return { kind: "seat", x: at[0] + x + fz * k, z: at[1] + z - fx * k, r: 0.3, name: "긴 의자", to: [at[0] + x + fz * k + fx * 0.72, at[1] + z - fx * k + fz * 0.72, Math.atan2(-fx, -fz)] }; }));
/** 긴 의자. 하나에 둘이 앉는다. */
const SEATS: Spot[] = [[30, 0, 20.6, 0], [35.4, 0, 26, -E], [24.6, 0, 26, E]];
/** 마을과 농장에서 할 일이 있는 자리. 좌표는 세계의 것이다. */
export const placesOf = (gate: { x: number; z: number }, ranch: [number, number, number]): Place[] => [
  { kind: "road", x: gate.x, z: gate.z, r: 0.9, name: "마을", to: [...rot(10.2, 23.5, 0, 0), -E] },
  { kind: "road", x: AT[0] + 7, z: 23.5, r: 1.1, name: "농장", to: [gate.x - 1.7, gate.z, E] },
  { kind: "road", x: AT[0] + 12.5, z: AT[1] + 2.4, r: 1.1, name: "목장", to: ranch },
  ...folkPlaces(AT, FOLKS), ...seatPlaces(AT, SEATS),
  { kind: "well", x: AT[0] + FOUNTAIN.x, z: AT[1] + FOUNTAIN.z, r: 2.05, name: "분수" },
  { kind: "board", x: AT[0] + 24.4, z: 20.1, r: 0.6, name: "게시판", id: "board" },
  { kind: "board", x: AT[0] + 30, z: 45.6, r: 0.7, name: "남쪽 문", id: "south" },
  { kind: "board", x: AT[0] + 53.6, z: 25.5, r: 0.7, name: "동쪽 문", id: "east" },
];
/** 읽을 글. */
export const NOTES: Record<string, string[]> = {
  board: ["광장 게시판", "잡화점: 제철 씨앗과 농장 물건을 판다.", "진료소: 다친 사람은 언제든 오시오.", "여관, 대장간, 목공소, 박물관, 사원은 누구나 들어와 구경할 수 있습니다.", "목장으로 가는 길은 북서쪽 문입니다.", "남쪽과 동쪽 길은 고치는 중. 돌아가지 말고 기다려 주시오."],
  south: ["호수로 가는 문", "길을 고치는 중이라 닫혀 있다."],
  east: ["바닷가로 가는 문", "길을 고치는 중이라 닫혀 있다."],
};

const rail = (from: number, to: number, at: (k: number) => Spot, gap: [number, number]): Spot[] => Array.from({ length: to - from }, (_, i) => from + i).filter((k) => k < gap[0] || k >= gap[1]).map(at);
const walls: Spot[] = [[10, 0, 2, 0], [14.02, 0, 2, 0, 0.94], [6.4, 0, 21, -E], [6.4, 0, 25.02, -E, 0.94], ...rail(3, SOUTH, (z) => [EAST, 0, z, -E], [24, 27]), ...rail(4, EAST, (x) => [x, 0, SOUTH, 0], [28, 31])];
const around = (r: number, n: number, turn = 0): [number, number][] => Array.from({ length: n }, (_, i) => [SQUARE.x + Math.cos(turn + (i / n) * 2 * Math.PI) * r, SQUARE.z + Math.sin(turn + (i / n) * 2 * Math.PI) * r]);
const NORTHWAY: [number, number][] = [[12, -18], [12.8, -9], [12.5, 0], [12.5, 5], [13, 12], [12.4, 18], [12.6, 22.6]];
export const VILLAGE: MapDef = {
  id: "village", w: W, h: H, high,
  path: [NORTHWAY, [[-14, 25.4], [-6, 24], [0, 23.5], [9, 23.5]], [[10.5, 35], [11.4, 39.4], [13, 43], [21, 43.6], [28, 44]], [[32, 42], [38.4, 41.6], [44, 39.6], [49, 38.8]], [[54, 25.6], [58, 25.6], [64, 27]], [[29.6, 46], [29.6, 50], [31, 58]]],
  field: [], paved,
  set: {
    ...Object.fromEntries(HOUSES.map((q) => [q.model, [q.spot]])),
    "town-fountain": [[SQUARE.x, 0, SQUARE.z, 0]],
    "town-board": [[24.4, 0, 19.6, 0.3]],
    "town-lamp": [...around(6.6, 6, 0.52), [15, 0, 21.4], [15, 0, 25.7], [27, 0, 40.6], [33, 0, 40.6], [40.6, 0, 27.9], [51.6, 0, 27.9]].map((q): Spot => (q.length === 2 ? [q[0], 0, q[1], 0] : [q[0], 0, q[2], 0])),
    "town-seat": SEATS,
    "town-bed": [[26, 0, 16.6 + 1.9, 0], [36.4, 0, 14, 0], [44.6, 0, 17.6, 0, 0.9], [35.6, 0, 33.8, 0.4], [15.6, 0, 30.4, E]],
    "town-stall": [[39.6, 0, 30.4, 0.1], [43.2, 0, 31, -0.08]],
    "town-sacks": [[24.6, 0, 14.9, 0.4], [14.4, 0, 33.4, 1.2, 0.9], [41.4, 0, 30.9, 2.1, 0.8]],
    "town-post": [[13.8, 0, 20.4, 0.2]],
    barrel: [[25.1, 0, 12.4, 0.4], [12.6, 0, 36.2, 0.2], [51.2, 0, 21.8, 1]],
    crate: [[25.2, 0, 13.7, 0.2], [45.2, 0, 31.6, 0.5]],
    "tree-0": [[15.4, 0, 9.6, 0.4], [15.8, 0, 46 - 9.6, 1.2, 0.95], [52, 0, 30.8, 2, 0.95], [33.6, 0, 44.4, 0.7, 0.9]],
    "tree-1": [[36, 0, 9, 0.2], [27, 0, 34.4, 1.4, 0.9], [44, 0, 43.6, 0.9], [13.2, 0, 30, 0.3, 0.85]],
    "tree-blossom": [[25.4, 0, 9.4, 0.9, 0.9], [36.4, 0, 21.4 - 1.6, 0.5, 0.85], [22.8, 0, 32.2 - 0.6, 2, 0.85], [52, 0, 42.4, 1.5]],
    bush: [[15.6, 0, 14, 0.3], [35.2, 0, 11.8, 1.1], [45.4, 0, 8.6, 2], [42.6, 0, 37, 0.8], [53, 0, 34, 0.2], [16.8, 0, 44.8, 2.2], [26, 0, 45.4, 0.7], [9.8, 0, 19.2, 1.4]],
  },
  strewn: [], grass: 1500,
  start: { x: 10.2, z: 23.5 }, loose: {} as MapDef["loose"], zones: [], springs: [], places: [], pond: null, seasons: true, once: [],
  porch: [30, 2, 20], sign: "", view: { x: 30, z: 26 }, inside: { x0: 3, z0: 3, x1: EAST, z1: SOUTH },
  rim: {
    road: [NORTHWAY, [[54, 25.6], [58, 25.6], [64, 27]], [[29.6, 46], [29.6, 50], [31, 58]], [[-14, 25.4], [0, 23.5]]],
    set: {
      ...Object.fromEntries([0, 1, 2].map((k) => [`wall-${k}`, walls.filter((q) => (Math.floor(q[0]) * 7 + Math.floor(q[2]) * 5) % 3 === k)])),
      pillar: [[EAST, 0, 24, 0], [EAST, 0, 27, 0], [EAST, 0, SOUTH, 0], [28, 0, SOUTH, 0], [31, 0, SOUTH, 0], [6.4, 0, 22, 0], [6.4, 0, 25, 0], [11, 0, 2, 0], [14, 0, 2, 0]],
      gate: [[11.25, 0, 2, 0], [EAST, 0, 24.25, -E], [28.25, 0, SOUTH, 0], [6.4, 0, 22.25, -E]],
    },
    beyond: () => false,
  },
};
