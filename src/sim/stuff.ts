// 담기는 것과 남는 것의 표. 새 액체나 물건은 여기에 줄을 더한다.
import type { Item } from "./items";
import type { Guard } from "./weapons";

interface Leave {
  /** 부서졌을 때와 다 탔을 때 남는 것. */
  broke?: Item[]; ash?: Item[];
  /** 며칠 뒤 아침에 돌아오는가. 적지 않으면 다음 날이다. 심는 것은 저절로 돌아오지 않는다. */
  days?: number;
}
const TREE: Leave = { broke: ["stick", "stick"], ash: ["coal", "coal"], days: 3 };
/** 이름(붙박이의 모델 이름이나 물건의 종류)마다 남는 것. */
export const LEAVE: Record<string, Leave> = {
  "tree-0": TREE, "tree-1": TREE, "tree-blossom": TREE, bush: { days: 2 },
  house: { ash: ["coal", "coal", "coal"] },
  fence: { broke: ["plank"], ash: ["coal"] }, post: { broke: ["plank"], ash: ["coal"] },
  crate: { broke: ["plank", "plank"], ash: ["coal"] }, sign: { broke: ["plank"], ash: ["coal"] },
  scarecrow: { broke: ["plank", "straw"], ash: ["coal"] },
  "stone-0": { broke: ["stone"] }, "stone-1": { broke: ["stone"] }, branch: { broke: ["stick"], ash: ["coal"] }, mailbox: { broke: ["plank"], ash: ["coal"] },
  rock: { broke: ["stone", "stone", "stone", "stone"], days: 2 }, boulder: { broke: ["stone", "stone"] },
  bin: { broke: ["plank", "plank"], ash: ["coal"] },
  coop: { ash: ["coal", "coal"] }, barn: { ash: ["coal", "coal", "coal"] },
  scare: { broke: ["stick", "fiber"], ash: ["coal"] }, rail: { broke: ["stick"], ash: ["coal"] }, gate: { broke: ["plank"], ash: ["coal"] }, mulch: { broke: ["straw"] }, composter: { broke: ["plank", "plank"], ash: ["coal"] }, lamp: { broke: ["plank"], ash: ["coal"] }, dike: { broke: ["stone"] }, trough: { broke: ["stick"], ash: ["coal"] }, sluice: { broke: ["plank"], ash: ["coal"] }, pump: { broke: ["plank", "stone", "stone"], ash: ["coal"] }, wheel: { broke: ["plank", "plank", "plank", "firewood"], ash: ["coal", "coal"] },
barrel: { broke: ["plank", "plank"], ash: ["coal"] }, water: { broke: ["plank", "plank"], ash: ["coal"] }, oil: { broke: ["plank", "plank"], ash: ["coal"] },
  pail: { broke: ["plank"], ash: ["coal"] }, jar: { broke: ["shard", "shard"] }, torch: { broke: ["stick"], ash: ["coal"] }, bench: { broke: ["plank", "plank", "plank", "plank"], ash: ["coal", "coal"] },
  chest: { broke: ["plank", "plank", "plank", "plank", "plank"], ash: ["coal", "coal"] },
  log: { broke: ["firewood", "firewood"], ash: ["coal", "coal"] }, saw: { broke: ["firewood", "firewood"], ash: ["coal", "coal"] },
};
/**
 * 타는 빠르기. last는 붙은 뒤 다 탈 때까지(초), tough는 불이 붙기까지 재질의 몇 배가 걸리는가.
 * 가늘고 마른 것은 금세 붙어 금세 타고, 굵고 물기 많은 것은 더디 붙어 오래 탄다. 적지 않으면 재질을 따른다.
 */
export const BURN: Record<string, { last: number; tough?: number }> = {
  grass: { last: 2.5 }, carrot: { last: 5, tough: 2.2 }, tomato: { last: 9, tough: 1.8 }, cabbage: { last: 8, tough: 3.5 }, sunflower: { last: 8, tough: 1.5 }, bush: { last: 13, tough: 1.4 }, "weed-0": { last: 4 }, reed: { last: 6, tough: 1.4 }, lily: { last: 4, tough: 60 }, "weed-1": { last: 4 }, branch: { last: 14, tough: 0.8 }, mailbox: { last: 16, tough: 1.2 },
  // 물기가 많고 두꺼운 큰 작물
  giant: { last: 24, tough: 7 },
  scarecrow: { last: 10 }, dummy: { last: 14 },
  mulch: { last: 5 }, composter: { last: 30, tough: 1.3 },
  scare: { last: 10 }, rail: { last: 24, tough: 1.3 }, gate: { last: 24, tough: 1.3 }, lamp: { last: 20, tough: 1.4 }, trough: { last: 20, tough: 1.2 }, sluice: { last: 20, tough: 1.2 }, pump: { last: 30, tough: 1.6 }, wheel: { last: 45, tough: 1.8 },
  sign: { last: 16, tough: 1.2 }, pail: { last: 13 }, post: { last: 22, tough: 1.5 }, crate: { last: 22, tough: 1.1 }, fence: { last: 26, tough: 1.4 }, bench: { last: 38, tough: 1.4 }, chest: { last: 38, tough: 1.6 }, log: { last: 55, tough: 1.7 }, saw: { last: 38, tough: 1.6 }, barrel: { last: 32, tough: 1.1 }, water: { last: 32 }, oil: { last: 32 }, bin: { last: 42, tough: 1.8 },
  "tree-0": { last: 60, tough: 2 }, "tree-1": { last: 50, tough: 2 }, "tree-blossom": { last: 45, tough: 1.8 }, house: { last: 120, tough: 3.5 },
};
/** 바람이 부는 쪽. 풀과 나무가 흔들리는 쪽과 불이 번지는 쪽이 같다. */
export const BREEZE: [number, number] = [0.86, 0.5];
/** 물 준 밭의 작물은 이만큼 더디 붙는다. 그래서 물을 주면 불이 번지는 것을 막는다. */
export const DAMP = 2;
/** 기름 바른 검에 불을 붙이면 더해지는 화염 피해의 몫과, 타는 시간. */
export const FLAME_EDGE = { share: 0.7, keep: 14 };
/** 나무가 넘어가 땅에 닿을 때까지와, 누워 있다가 판자로 나뉠 때까지(초). 남는 밑동의 높이(칸). */
export const FALL = { down: 1.35, lie: 0.9, stump: 0.6 };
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
  water: { name: "물", keep: 14, into: { name: "물", guard: { slash: 0.2, pierce: 0.4, blunt: 0.65, fire: 0.3 }, life: 25, pace: 0.85, wide: 0.4, keep: 60, about: "물을 흡수해 크고 튼튼하며 불이 붙지 않는다" } },
  oil: { name: "기름", keep: 90, into: { name: "기름", guard: { slash: 0.14, pierce: 0.3, blunt: 0.22, fire: 2.4 }, life: 0, pace: 1.35, wide: 0, glide: true, keep: 80, about: "기름을 흡수해 미끄러지고, 타격이 잘 통하지 않는다. 대신 불에 매우 약하다" } },
};
/** 이만한 무게(kg)를 쏟으면 넓이가 POOL칸이 된다. */
export const POUR = 24;
export const POOL = 1.7;

// ---- 하루와 돈
/** 하루는 오전 6시에 시작해 새벽 2시에 끝난다 (분). 게임의 10분이 실제 7초라 하루가 14분쯤이다. */
export const DAY = { from: 360, to: 1560, pace: 10 / 7 };
/** 물뿌리개에 담기는 횟수. */
export const CAN = 20;
/** 한 번 뿌리는 물의 무게 (kg). 그릇에 붓고 그릇에서 다시 담을 때 이만큼씩 오간다. */
export const DASH = 1.5;
/** 한 번 뿌릴 때 땅이나 물건 위에 떨어지는 무게 (kg). 나머지는 튀어 흩어진다. */
export const SHOWER = 0.9;
