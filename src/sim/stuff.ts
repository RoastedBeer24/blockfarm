// 담기는 것과 남는 것의 표. 새 액체나 물건은 여기에 줄을 더한다.
import type { Guard } from "./weapons";

export type Item = "gel" | "core" | "plank" | "coal" | "shard" | "stone" | "straw" | "seed" | "carrot" | "tomato" | "cabbage" | "sunflower" | "apple" | "roast";
export const ITEMS: Record<Item, string> = {
  gel: "젤리", core: "코어", plank: "널빤지", coal: "숯", shard: "사금파리", stone: "돌", straw: "짚", seed: "씨앗", carrot: "당근", tomato: "토마토", cabbage: "양배추", sunflower: "해바라기", apple: "사과", roast: "구운 음식",
};
export type Bag = Record<Item, number>;
export const emptyBag = (): Bag => Object.fromEntries(Object.keys(ITEMS).map((k) => [k, 0])) as Bag;

interface Leave {
  /** 부서졌을 때와 다 탔을 때 남는 것. */
  broke?: Item[]; ash?: Item[];
  /** 씨앗으로 다시 심는다. */
  sown?: boolean;
  /** 며칠 뒤 아침에 돌아오는가. 적지 않으면 다음 날이다. 심는 것은 저절로 돌아오지 않는다. */
  days?: number;
  /** 거두면 얻는 것. */
  crop?: Item;
}
const TREE: Leave = { broke: ["plank", "plank", "plank", "plank"], ash: ["coal", "coal"], days: 3 };
/** 이름(붙박이의 모델 이름이나 물건의 종류)마다 남는 것. */
export const LEAVE: Record<string, Leave> = {
  "tree-0": TREE, "tree-1": TREE, "tree-blossom": TREE, bush: { days: 2 },
  house: { ash: ["coal", "coal", "coal"] },
  fence: { broke: ["plank"], ash: ["coal"] }, post: { broke: ["plank"], ash: ["coal"] },
  crate: { broke: ["plank", "plank"], ash: ["coal"] }, sign: { broke: ["plank"], ash: ["coal"] },
  scarecrow: { broke: ["plank", "straw"], ash: ["coal"] },
  rock: { broke: ["stone", "stone", "stone"], days: 2 }, boulder: { broke: ["stone", "stone"] },
  bin: { broke: ["plank", "plank"], ash: ["coal"] },
  sunflower: { crop: "sunflower", sown: true }, tomato: { crop: "tomato", sown: true }, carrot: { crop: "carrot", sown: true }, cabbage: { crop: "cabbage", sown: true }, sprout: { sown: true },
barrel: { broke: ["plank", "plank"], ash: ["coal"] }, water: { broke: ["plank", "plank"], ash: ["coal"] }, oil: { broke: ["plank", "plank"], ash: ["coal"] },
  pail: { broke: ["plank"], ash: ["coal"] }, jar: { broke: ["shard", "shard"] }, torch: { ash: ["coal"] },
};
/** 작물마다 거두는 동작: 걸리는 시간과 손에 들어오는 때(초). again이면 포기는 남고 열매만 다시 열린다. */
export const HARVEST: Partial<Record<Item, { clip: string; time: number; at: number; again?: boolean }>> = {
  carrot: { clip: "pull", time: 1.15, at: 0.7 },
  tomato: { clip: "pick", time: 1.3, at: 1.02, again: true },
  cabbage: { clip: "reap", time: 1.2, at: 0.72 },
  sunflower: { clip: "snip", time: 1.05, at: 0.48 },
};
/** 땔감으로 넣으면 더 타는 시간. */
export const FUEL: Partial<Bag> = { straw: 20, plank: 70, coal: 140 };

/** 날로 먹는 것과 되찾는 체력. 구우면 모두 구운 음식이 된다. */
export const FOOD: Partial<Bag> = { sunflower: 6, tomato: 10, carrot: 12, apple: 12, cabbage: 14, roast: 45 };
export const RAW = (Object.keys(FOOD) as Item[]).filter((k) => k !== "roast");
/** 기름 바른 검에 불을 붙이면 더해지는 화염 피해의 몫과, 타는 시간. */
export const FLAME_EDGE = { share: 0.7, keep: 14 };
/** 수정이 터지는 넓이와 다시 차는 시간. */
export const GEM = { spark: { r: 1.7, cool: 5 }, frost: { r: 2, cool: 7 } };

// ---- 액체
export type Liquid = "water" | "oil";
/** 슬라임이 액체를 빨아들였을 때 얻는 힘. */
export interface Infusion {
  name: string;
  /** 가득 빨아들였을 때 받는 피해의 비율. 덜 찼으면 제 비율과 섞는다. */
  guard: Guard;
  /** 더해지는 체력, 뛰는 빠르기의 배수, 덮치는 넓이의 더함. */
  life: number; pace: number; wide: number;
  /** 미끄러지며 움직인다. */
  glide?: boolean;
  /** 빨아들인 것이 빠지는 데 걸리는 시간. */
  keep: number;
  about: string;
}
export const LIQUIDS: Record<Liquid, { name: string; keep: number; into: Infusion }> = {
  water: { name: "물", keep: 14, into: { name: "물먹은", guard: { slash: 0.2, pierce: 0.4, blunt: 0.65, fire: 0.3 }, life: 25, pace: 0.85, wide: 0.4, keep: 60, about: "물을 머금어 크고 튼튼하며 불이 붙지 않는다" } },
  oil: { name: "기름", keep: 90, into: { name: "기름진", guard: { slash: 0.14, pierce: 0.3, blunt: 0.22, fire: 2.4 }, life: 0, pace: 1.35, wide: 0, glide: true, keep: 80, about: "기름을 머금어 미끄러지고, 타격이 헛돈다. 대신 불에 몹시 약하다" } },
};
/** 이만한 무게(kg)를 쏟으면 넓이가 POOL칸이 된다. */
export const POUR = 24;
export const POOL = 1.7;

// ---- 하루와 돈
/** 하루는 오전 6시에 시작해 새벽 2시에 끝난다 (분). 게임의 10분이 실제 7초라 하루가 14분쯤이다. */
export const DAY = { from: 360, to: 1560, pace: 10 / 7 };
/** 물 준 날 밤마다 자라는 정도. 다시 열리는 것은 더 빠르다. */
export const GROW = { step: 0.25, again: 0.35 };
/** 물뿌리개에 담기는 횟수. */
export const CAN = 20;
export const PRICE: Record<Item, number> = {
  carrot: 35, tomato: 40, cabbage: 60, sunflower: 50, apple: 20, roast: 50, gel: 8, core: 45, plank: 4, coal: 10, stone: 3, straw: 2, shard: 1, seed: 10,
};
export const SEED_COST = 20;
