// 지도: 땅의 크기와 높낮이, 길, 처음부터 놓인 것. 게임은 농장(FARM)을 쓰고, 점검 도구는 온갖 물건이 놓인 시험장(YARD)을 쓴다(주소 뒤에 ?yard).
import type { Creature } from "./sim/creatures";
import type { Gap } from "./sim/visits";
import type { Spot } from "./render/place";
import { Pond, type Round } from "./sim/pond";
import type { Crop, Item } from "./sim/items";
import type { Kind, Place, Zone } from "./sim/types";
import type { Liquid } from "./sim/stuff";

export type Loose = Exclude<Kind, "grass" | "fixture" | Creature | "branch" | "stone" | "rock" | "bush" | "sign" | "mailbox" | "bin" | "giant" | "bit">;
/** 자리를 하나하나 적지 않고 흩뿌리는 것: 이름들, 수, 크기의 범위, 서로 띄우는 거리. */
export interface Strewn { names: string[]; n: number; size: [number, number]; gap: number; /** 울타리 밖에만 놓는다. */ outside?: boolean }
export interface MapDef {
  id: string;
  w: number; h: number;
  /** 칸마다 높은 땅인가. */
  high: (x: number, z: number) => boolean;
  path: [number, number][][];
  /** 처음부터 일궈 둔 밭. */
  field: { x: number; z: number; crop: Crop; grown: number }[];
  /** 붙박이와 그 자리. */
  set: Record<string, Spot[]>;
  strewn: Strewn[];
  /** 풀과 꽃을 심어 보는 횟수. */
  grass: number;
  start: { x: number; z: number };
  /** 들고 밀 수 있는 것: x, z, 도는 각도. */
  loose: Record<Loose, [number, number, number][]>;
  zones: Zone[];
  springs: { x: number; z: number; r: number; liquid: Liquid }[];
  places: Place[];
  pond: Pond | null;
  /** 계절과 날씨가 있는가. */
  seasons?: boolean;
  /** 치우면 다시 나지 않는 것. */
  once: string[];
  /** 처음 가방에 든 것. 적지 않으면 시험용 묶음이다. */
  kit?: Partial<Record<Item, number>>;
  /** 문가의 등불, 메인 화면이 비추는 곳. */
  porch: [number, number, number];
  /** 팻말에 적힌 글. */
  sign: string;
  view: { x: number; z: number };
  /** 돌을 깐 칸인가 (마을). */
  paved?: (x: number, z: number) => boolean;
  /** 울타리 안의 넓이 (농장). */
  inside: { x0: number; z0: number; x1: number; z1: number };
  /** 야생동물이 넘어오는 무너진 담의 틈. */
  gaps?: Gap[];
  /** 넘을 수 없는 둘레가 있는가. beyond는 예전에 붙박이였으나 이제 바깥 풍경이 된 자리다 (저장의 차례를 맞추는 데 쓴다). */
  rim?: { set: Record<string, Spot[]>; beyond: (name: string, spot: Spot) => boolean; /** 예전의 길. */ road: [number, number][][] };
}
const step = (north: number[], west: number[]) => (x: number, z: number): boolean => {
  if (x < 0 || z < 0) return true;
  return z < (north[Math.floor(x)] ?? 3) - 1 || x < (west[Math.floor(z)] ?? 2) - 1;
};
const digits = (s: string) => [...s].map(Number);
const none: MapDef["loose"] = { dummy: [], barrel: [], water: [], oil: [], pail: [], jar: [], boulder: [], torch: [], campfire: [], crate: [], bench: [], chest: [], log: [], saw: [], spark: [], frost: [] };
/** 울타리 한 줄: 한 칸짜리를 잇는다. 뺄 구간을 적으면 그 사이가 들머리가 된다. */
const rail = (from: number, to: number, at: (k: number) => Spot, gap: [number, number] = [0, 0]): Spot[] => Array.from({ length: to - from }, (_, i) => from + i).filter((k) => k < gap[0] || k >= gap[1]).map(at);

// ---- 농장: 뒤쪽 두 변은 절벽, 앞쪽 두 변은 돌담. 집 앞만 치워져 있고 나머지는 버려진 땅이다
const EAST = 54, SOUTH = 47, POND: Round[] = [{ x: 41, z: 11.4, r: 3.2 }, { x: 44.3, z: 12.4, r: 2.9 }, { x: 38.3, z: 12.6, r: 2.3 }, { x: 42, z: 14, r: 2.3 }];
/** 돌담이 무너져 낮아진 두 칸: 남쪽과 동쪽. */
const GAPS: Gap[] = [{ x: 31, z: SOUTH - 1.5, dx: 0, dz: 1 }, { x: EAST - 1.5, z: 34, dx: 1, dz: 0 }], fallen = (q: Spot): boolean => GAPS.some((g) => (g.dz ? q[2] === SOUTH && Math.abs(q[0] + 0.5 - g.x) < 1 : q[0] === EAST && Math.abs(q[2] + 0.5 - g.z) < 1));
export const FARM: MapDef = {
  id: "farm", w: 60, h: 52,
  high: step(digits("555555444444444445566655444333445554443333445555444433344444"), digits("5555544433334444554433333444555444333444455444333333")),
  path: [[[13, 11.2], [13.2, 13.2], [15, 15.6], [20, 17.4], [28, 17.2], [36, 18.8], [46, 20.2], [54, 20.4], [56, 20.8], [57.7, 22.4], [58.3, 25], [58, 28.4], [58.7, 32], [61, 35]]],
  field: [],
  set: {
    house: [[13, 0, 8.4, 0]], bin: [[16.9, 0, 10.2, 0]], sign: [[15.6, 0, 12.4, 0.3]], mailbox: [[10.4, 0, 11.4, -0.1]],
    // 예전의 나무 울타리. 이제 놓지 않지만, 옛 저장의 차례와 널린 것의 자리를 맞추느라 남긴다 (rim.beyond)
    fence: [...rail(3, SOUTH, (z) => [EAST, 0, z, -Math.PI / 2], [19, 22]), [2.2, 0, SOUTH, 0], ...rail(3, EAST, (x) => [x, 0, SOUTH, 0])],
    post: [[EAST, 0, 19, 0], [EAST, 0, SOUTH, 0]],
    reed: [[37.1, 0, 10.5, 0.4], [36.6, 0, 11.5, 1.6, 0.9], [46.8, 0, 11.3, 2.2, 1.05], [46.9, 0, 13.3, 0.9, 0.85], [39.7, 0, 15, 2.8, 0.95], [44.4, 0, 15.1, 1.2]],
    lily: [[40.2, 0, 10.3, 0.3], [43.6, 0, 11.2, 1.9, 0.9], [42.4, 0, 14.5, 3.6, 1.1]],
    "tree-0": [[7, 1.5, 2, 0.4], [24.4, 1.5, 1.6, 2], [1.6, 1.5, 9.4, 1], [45, 1.5, 1.8, 2.6], [1.6, 1.5, 28.4, 0.3]],
    "tree-1": [[19.6, 1.5, 2.2, 0.2, 0.95], [33, 1.5, 1.6, 1.4], [1.4, 1.5, 17, 0], [55, 1.5, 1.2, 0.8]],
    "tree-blossom": [[2.4, 1.5, 2.4, 0.3], [20.6, 0, 8.2, 0.9], [7.4, 0, 9.4, 1.8, 0.95]],
  },
  strewn: [
    { names: ["tree-0", "tree-1", "tree-0", "tree-blossom"], n: 30, size: [0.9, 1.1], gap: 1.5 },
    { names: ["tree-1", "tree-0", "tree-0"], n: 24, size: [0.95, 1.15], gap: 0.9, outside: true },
    { names: ["rock"], n: 13, size: [0.85, 1.15], gap: 0.5 },
    { names: ["bush"], n: 20, size: [0.85, 1.1], gap: 0.3 },
    { names: ["stone-0", "stone-1"], n: 80, size: [0.85, 1.2], gap: 0.12 },
    { names: ["branch"], n: 52, size: [0.8, 1.1], gap: 0.12 },
    { names: ["weed-0", "weed-1", "weed-0"], n: 170, size: [0.85, 1.25], gap: 0.08 },
  ],
  grass: 2100,
  start: { x: 13.3, z: 13 },
  loose: none,
  zones: [], springs: [], places: [{ kind: "door", x: 13, z: 10.5, r: 0.55 }],
  pond: new Pond(POND), seasons: true,
  once: ["rock", "bush", "stone-0", "stone-1", "branch", "weed-0", "weed-1", "reed", "lily"],
  kit: { seedCarrot: 10 },
  sign: "동쪽 길을 따라가면 연못이 나온다. 새벽 2시 전에는 잠들어야 한다",
  porch: [13.9, 2.1, 11.2], view: { x: 19, z: 13.5 },
  inside: { x0: 2, z0: 2, x1: EAST, z1: SOUTH },
  gaps: GAPS,
  rim: {
    road: [[[46, 20.2], [54, 20.4], [57, 20.9]]],
    set: {
      ...Object.fromEntries([0, 1, 2].map((k) => [`wall-${k}`, [...rail(3, SOUTH, (z) => [EAST, 0, z, -Math.PI / 2], [19, 22]), ...rail(2, EAST, (x) => [x, 0, SOUTH, 0])].filter((q) => !fallen(q) && (q[0] * 7 + q[2] * 5) % 3 === k)])),
      "wall-gap": [...rail(3, SOUTH, (z) => [EAST, 0, z, -Math.PI / 2], [19, 22]), ...rail(2, EAST, (x) => [x, 0, SOUTH, 0])].filter(fallen),
      pillar: [[EAST, 0, 19, 0], [EAST, 0, 22, 0], [EAST, 0, SOUTH, 0]],
      gate: [[EAST, 0, 19.25, -Math.PI / 2]],
    },
    beyond: (name, q) => name === "fence" || name === "post" || q[1] > 0 || q[0] > EAST || q[2] > SOUTH,
  },
};

// ---- 시험장: 예전 시험판의 땅. 점검 도구가 이 위에서 돈다
const cells: [number, number][] = [];
for (let y = 12; y < 17; y++) for (let x = 12; x < 19; x++) if (!(y === 12 && x > 16) && !(y === 16 && x === 12)) cells.push([x, y]);
const ROWS = { 12: "sunflower", 13: "tomato", 14: "carrot", 15: "cabbage", 16: "carrot" } as const;
export const YARD: MapDef = {
  id: "yard", w: 42, h: 40,
  high: step(digits("55544333222233445556655444"), digits("6654433332223332222")),
  path: [[[8, 9.6], [8.1, 12], [9.2, 15], [9.6, 18.6], [13, 19.6], [19, 19.2], [28, 20.4], [35, 19.4], [42, 20.8]], [[9.6, 18.6], [8, 22], [8.4, 26], [10.4, 31], [9.6, 40]]],
  field: cells.map(([x, z]) => ({ x, z, crop: ROWS[z as 12], grown: z === 16 ? 0.34 : 1 })),
  set: {
    house: [[8, 0, 6.9, 0]],
    "tree-0": [[13.4, 0, 6, 0.4], [0.5, 1.5, 9, 1], [20.6, 1.5, 2.6, 2], [3.6, 0, 19.6, 1.2, 1.05], [33.2, 0, 13.6, 2.2], [27.6, 0, 27.4, 0.6, 1.1], [5, 0, 30.6, 1.9], [37.6, 0, 30.2, 1.1], [18.4, 0, 36, 0.4]],
    "tree-1": [[23.8, 0, 7.4, 0.2, 1.05], [11.6, 1.5, 0.6, 2], [1, 1.5, 14, 0], [17, 1.5, 1.6, 1, 0.9], [31, 0, 7.6, 1.4], [38.4, 0, 9.4, 0.5, 1.1], [15.6, 0, 27.4, 2.6], [32.6, 0, 34.8, 1.7]],
    "tree-blossom": [[17.8, 0, 7, 0.9], [2.4, 1.5, 2, 0.3], [26.4, 0, 14.6, 0.5, 0.95], [35.6, 0, 24.4, 0.2], [23.4, 0, 33.2, 1.5]],
    rock: [[20.8, 0, 9.4, 0.4], [4.9, 0, 14.6, 1.6, 0.8], [15.8, 0, 4.4, 2.4, 0.7], [23, 0, 17.8, 0.9, 0.7], [29.4, 0, 11.6, 1.2], [20.6, 0, 26.2, 0.3, 0.9], [36.4, 0, 16.2, 2, 1.1], [12.6, 0, 32.8, 0.8]],
    fence: [...rail(11, 20, (x) => [x, 0, 11.2, 0]), ...rail(0, 6, (z) => [20, 0, 11.2 + z, -Math.PI / 2])],
    post: [[20, 0, 17.2, 0]],
    scarecrow: [[18.6, 0, 12.45, 0.3, 0.9]],
    crate: [[10.1, 0, 11.9, 0.3], [11.2, 0, 17.6, -0.2]],
    bush: [[25.6, 0, 11.2, 0.3], [31.6, 0, 20.4, 1.2], [14.2, 0, 22.4, 2], [6.2, 0, 12.6, 0.8], [18.4, 0, 9.2, 2.6], [29, 0, 24.6, 0.4], [22.4, 0, 23.4, 1.7]],
    sign: [[10.4, 0, 10.2, 0.3]], bin: [[11.9, 0, 8.7, 0]], well: [[4.2, 0, 11.6, 0.3]], ruin: [[23, 0, 11, -0.35]],
  },
  strewn: [], grass: 1150,
  start: { x: 22.6, z: 19 },
  loose: {
    dummy: [[22.6, 14.6, 0.35], [24.4, 15.8, 0.7], [21.6, 16.6, 0.1]],
    barrel: [[25.3, 18.3, 0.2], [26.2, 18.7, 0.9], [27.4, 21.8, 0.4]],
    water: [[29.6, 16, 0.3], [24.6, 13, 1]],
    oil: [[32.8, 18.2, 0.6]],
    pail: [[5.6, 10.9, 0.4], [26, 17.2, 1.2]],
    jar: [[20.8, 18.2, 0], [21.4, 18, 0.5], [21, 18.8, 1], [26.7, 16.2, 0.2]],
    boulder: [[29.6, 22, 0.5], [30.6, 17.6, 1.4]],
    torch: [[27.3, 20, 0], [29.6, 19, 0]],
    campfire: [[28.4, 17.8, 0]],
    crate: [[10.1, 11.9, 0.3], [11.2, 17.6, -0.2], [24.9, 19.7, 0.5]],
    bench: [], chest: [], log: [], saw: [],
    spark: [[24.9, 21.9, 0.4], [33.2, 30.8, 1]],
    frost: [[21, 22, 0.8], [30.4, 28.2, 2]],
  },
  zones: [{ name: "슬라임 풀밭", x0: 29, z0: 25.6, x1: 39.5, z1: 36, foe: "slime", max: 3, every: 14 }, { name: "염소 풀밭", x0: 15.5, z0: 27.5, x1: 26, z1: 35, foe: "goat", max: 1, every: 5 }],
  springs: [{ x: 31.4, z: 30.6, r: 1.3, liquid: "water" }, { x: 34.6, z: 32.4, r: 1.1, liquid: "oil" }],
  places: [{ kind: "well", x: 4.2, z: 11.6, r: 0.6 }, { kind: "door", x: 8, z: 9, r: 0.55 }],
  pond: null, once: [],
  sign: "서쪽은 우물, 북쪽은 집. 동남쪽 풀밭에는 슬라임이 산다. 새벽 2시 전에는 잠들어야 한다",
  porch: [8.9, 2.1, 9.7], view: { x: 17, z: 14 },
  inside: { x0: 0, z0: 0, x1: 42, z1: 40 },
};
/** 지금 쓰는 지도. 그림 시안(index.html)은 html에 적어 둔 대로 시험장을 쓴다. */
export const MAP: MapDef = typeof document !== "undefined" && (document.documentElement.dataset.map === "yard" || new URLSearchParams(location.search).has("yard")) ? YARD : FARM;
