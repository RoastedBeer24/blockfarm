// 물건과 작물의 표. 새 물건은 ITEMS에 한 줄, 새 작물은 CROPS에 한 덩이를 더하면 가방, 출하, 먹기, 땔감, 저장에 저절로 들어간다.
import type { Kind } from "./types";

export interface ItemDef {
  name: string;
  /** 출하 상자의 값 (골드). */
  price: number;
  about: string;
  /** 먹으면 되찾는 체력. raw면 구울 수 있다. */
  food?: number; raw?: boolean;
  /** 땔감으로 더 타는 시간 (초). */
  fuel?: number;
  /** 땅에 놓으면 되는 물건의 종류. */
  place?: Kind;
  /** 심으면 자라는 작물과, 주문할 때의 값. */
  seed?: Crop; cost?: number;
}
const item = <T extends Record<string, ItemDef>>(t: T): { [K in keyof T]: ItemDef } => t;
export type Crop = "carrot" | "tomato" | "cabbage" | "sunflower";
export const ITEM = item({
  seedCarrot: { name: "당근 씨앗", price: 8, cost: 20, seed: "carrot", about: "물을 주면 3일 만에 다 자란다" },
  seedTomato: { name: "토마토 씨앗", price: 20, cost: 50, seed: "tomato", about: "물을 주면 5일 만에 다 자라고, 수확한 뒤에도 2일마다 다시 열린다" },
  seedCabbage: { name: "양배추 씨앗", price: 14, cost: 35, seed: "cabbage", about: "물을 주면 4일 만에 다 자란다" },
  seedSunflower: { name: "해바라기 씨앗", price: 12, cost: 30, seed: "sunflower", about: "물을 주면 4일 만에 다 자란다" },
  carrot: { name: "당근", price: 35, food: 12, raw: true, about: "갓 뽑은 당근" },
  tomato: { name: "토마토", price: 40, food: 10, raw: true, about: "잘 익은 토마토" },
  cabbage: { name: "양배추", price: 60, food: 14, raw: true, about: "묵직한 양배추" },
  sunflower: { name: "해바라기", price: 50, food: 6, raw: true, about: "씨가 꽉 찬 해바라기" },
  apple: { name: "사과", price: 20, food: 12, raw: true, about: "나무를 흔들면 떨어진다" },
  roast: { name: "구운 음식", price: 50, food: 45, about: "모닥불에 구웠다" },
  gel: { name: "젤리", price: 8, about: "슬라임이 남긴 끈적한 덩어리" },
  core: { name: "코어", price: 45, about: "슬라임의 속에 있던 결정" },
  plank: { name: "판자", price: 4, fuel: 120, about: "땔감으로도, 재료로도 쓴다" },
  coal: { name: "숯", price: 10, fuel: 300, about: "오래 타는 땔감" },
  straw: { name: "짚", price: 2, fuel: 30, about: "빨리 타는 땔감. 끈을 만드는 데도 쓴다" },
  stone: { name: "돌", price: 3, about: "바위에서 캔 돌" },
  shard: { name: "항아리 조각", price: 1, about: "깨진 항아리에서 나온 조각. 다시 구우면 항아리가 된다" },
  rope: { name: "끈", price: 6, about: "짚으로 만든 끈" },
  flint: { name: "부싯돌", price: 8, about: "모닥불, 횃불, 마른 풀과 짚, 기름에 불을 붙인다. 닳지 않는다" },
  torch: { name: "횃불", price: 6, place: "torch", about: "땅에 놓고 불을 붙인다. 끄면 남은 만큼 다시 쓴다" },
  campfire: { name: "모닥불", price: 14, place: "campfire", about: "땅에 놓고 불을 붙인다. 굽고, 숯을 만든다. 땔감을 넣으면 오래 간다" },
  bench: { name: "작업대", price: 30, place: "bench", about: "가까이 서면 나무로 된 물건을 만들 수 있다" },
  crate: { name: "나무 상자", price: 15, place: "crate", about: "쌓거나 밟고 올라설 수 있다" },
  pail: { name: "양동이", price: 12, place: "pail", about: "물이나 기름을 담아 옮긴다" },
  tub: { name: "큰 통", price: 28, place: "water", about: "물이나 기름을 24kg까지 담는다" },
  jar: { name: "항아리", price: 10, place: "jar", about: "담아서 던지면 깨지며 쏟아진다" },
});
export type Item = keyof typeof ITEM;
export const ALL = Object.keys(ITEM) as Item[];
export type Bag = Record<Item, number>;
export const emptyBag = (): Bag => Object.fromEntries(ALL.map((k) => [k, 0])) as Bag;
export const SEEDS = ALL.filter((k) => ITEM[k].seed);
export const RAW = ALL.filter((k) => ITEM[k].raw);
export const FUELS = ALL.filter((k) => ITEM[k].fuel).sort((a, b) => ITEM[a].fuel! - ITEM[b].fuel!);
/** 알아서 먹을 때의 차례: 많이 채우는 것부터. */
export const MEALS = ALL.filter((k) => ITEM[k].food).sort((a, b) => ITEM[b].food! - ITEM[a].food!);

export interface CropDef {
  item: Item; seed: Item;
  /** 물을 준 날이 이만큼이면 다 자란다. again이면 포기가 남고, 그만큼 뒤에 다시 열린다. */
  days: number; again?: number;
  /** 거두는 동작, 걸리는 시간, 손에 들어오는 때, 손놀림이 닿는 때(0..1)들. */
  clip: string; time: number; at: number; beats: number[];
  /** 자라는 철: 0 봄, 1 여름, 2 가을, 3 겨울. */
  when: number[];
  /** 낫을 쓴다. */
  sickle?: boolean;
  /** 헤치고 갈 때의 굵기와 빠르기, 키. */
  r: number; slow: number; h: number;
}
export const CROPS: Record<Crop, CropDef> = {
  carrot: { when: [0], item: "carrot", seed: "seedCarrot", days: 3, clip: "pull", time: 1.15, at: 0.7, beats: [0.26, 0.44], r: 0.26, slow: 0.75, h: 0.75 },
  tomato: { when: [1], item: "tomato", seed: "seedTomato", days: 5, again: 2, clip: "pick", time: 1.3, at: 1.02, beats: [0.19, 0.43, 0.67], r: 0.36, slow: 0.55, h: 1.05 },
  cabbage: { when: [0], item: "cabbage", seed: "seedCabbage", days: 4, clip: "reap", time: 1.2, at: 0.72, beats: [0.3, 0.48], sickle: true, r: 0.4, slow: 0.6, h: 0.5 },
  sunflower: { when: [1, 2], item: "sunflower", seed: "seedSunflower", days: 4, clip: "snip", time: 1.05, at: 0.48, beats: [0.42], sickle: true, r: 0.22, slow: 0.7, h: 1.5 },
};
export const isCrop = (name: string): name is Crop => name in CROPS;
