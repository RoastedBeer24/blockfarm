// 물건과 작물의 표. 새 물건은 ITEMS에 한 줄, 새 작물은 crops.ts에 한 줄을 더하면 가방, 출하, 먹기, 땔감, 저장에 저절로 들어간다.
import { type Bed, type Crop, type CropDef, CROPS, fed, isCrop, type Seed, worthOf } from "./crops";
import type { Kind } from "./types";
export { type Crop, type CropDef, CROPS, isCrop };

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
  /** 놓으면 작물을 심는 자리가 된다. */
  bed?: Bed;
  /** 심으면 자라는 작물과, 주문할 때의 값. */
  seed?: Crop; cost?: number;
}
const item = <T extends Record<string, ItemDef>>(t: T): { [K in keyof T]: ItemDef } => t;
const GOODS = item({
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
  chest: { name: "보관 상자", price: 34, place: "chest", about: "가방의 물건을 넣어 둔다. 마흔여덟 칸이고, 한 칸에 같은 것이 몇 개든 들어간다" },
  pail: { name: "양동이", price: 12, place: "pail", about: "물이나 기름을 담아 옮긴다" },
  tub: { name: "큰 통", price: 28, place: "water", about: "물이나 기름을 24kg까지 담는다" },
  jar: { name: "항아리", price: 10, place: "jar", about: "담아서 던지면 깨지며 쏟아진다" },
  paddy: { name: "논둑", price: 4, bed: "paddy", about: "갈아 둔 빈 밭에 놓으면 물이 고여 논이 된다. 물을 주지 않아도 된다" },
  log: { name: "버섯 통나무", price: 12, bed: "log", about: "빈 땅에 놓고 버섯을 심는다. 물을 주지 않아도 된다" },
  pot: { name: "화분", price: 8, bed: "pot", about: "빈 땅에 놓고 추위에 약한 작물을 심는다. 어느 계절에나 자란다" },
});
type Goods = keyof typeof GOODS;
export type Item = Goods | Crop | Seed;
const span = (c: CropDef): string => `${fed(c.bed) ? "" : "물을 주면 "}${c.days}일 만에 다 자란다${c.again && c.again !== c.days ? `. 그 뒤 ${c.again}일마다 다시 거둔다` : ""}`;
const grown = Object.fromEntries((Object.keys(CROPS) as Crop[]).flatMap((k) => {
  const c = CROPS[k], { cost, ...worth } = worthOf(k);
  return [
    [c.seed, { name: `${c.name} ${c.form === "tree" || c.form === "shrub" ? "묘목" : "씨앗"}`, price: Math.round(cost * 0.4), cost, seed: k, about: span(c) }],
    [k, { name: c.name, ...worth, about: c.about }],
  ] as [string, ItemDef][];
})) as Record<Crop | Seed, ItemDef>;
export const ITEM: Record<Item, ItemDef> = { ...grown, ...GOODS };
export const ALL = Object.keys(ITEM) as Item[];
export type Bag = Record<Item, number>;
export const emptyBag = (): Bag => Object.fromEntries(ALL.map((k) => [k, 0])) as Bag;
export const SEEDS = ALL.filter((k) => ITEM[k].seed);
export const RAW = ALL.filter((k) => ITEM[k].raw);
export const FUELS = ALL.filter((k) => ITEM[k].fuel).sort((a, b) => ITEM[a].fuel! - ITEM[b].fuel!);
/** 알아서 먹을 때의 차례: 많이 채우는 것부터. */
export const MEALS = ALL.filter((k) => ITEM[k].food).sort((a, b) => ITEM[b].food! - ITEM[a].food!);
