// 가방의 물건 하나하나의 무게와 재질. 던지고, 내려치고, 떨어뜨릴 때 붙박이와 똑같은 규칙(matter.ts)을 따르게 한다.
import type { Form } from "./crops";
import { CROPS, type Crop, isCrop, ITEM, type Item } from "./items";
import type { Matter } from "./matter";

type Stuff = [kg: number, mat: Matter];
/** 재료와 만든 것. 여기에 없는 것은 아래의 substance가 갈래로 정한다. */
const STUFF: Partial<Record<string, Stuff>> = {
  potion: [0.4, "clay"], manaPotion: [0.4, "clay"], warmPotion: [0.4, "clay"],
  meat: [0.9, "pulp"], steak: [0.6, "pulp"], feather: [0.01, "straw"], hide: [1.6, "pulp"], pelt: [5, "pulp"], fang: [0.03, "clay"], tusk: [0.25, "clay"], claw: [0.05, "clay"],
  gel: [0.4, "gel"], core: [0.3, "stone"], coal: [0.3, "wood"], stick: [0.35, "wood"], firewood: [1.4, "wood"], skewer: [0.05, "wood"], straw: [0.15, "straw"], egg: [0.06, "pulp"], friedEgg: [0.06, "pulp"], hay: [0.4, "straw"], coop: [14, "wood"], barn: [14.5, "wood"], barnPlan: [0.05, "straw"], shears: [0.5, "iron"], milk: [0.6, "clay"], wool: [0.4, "straw"], litter: [0.4, "straw"], coopPlan: [0.05, "straw"], feed: [0.5, "straw"], fiber: [0.08, "straw"], rope: [0.4, "straw"],
  compost: [0.8, "pulp"], ash: [0.2, "pulp"], stone: [1.6, "stone"], shard: [0.25, "clay"], flint: [0.3, "stone"], arrow: [0.05, "wood"], dike: [6, "stone"], pave: [4, "stone"], gravel: [3, "stone"], lamp: [7, "iron"], pump: [8, "iron"], pot: [2, "clay"], paddy: [2, "pulp"],
  bed: [14, "wood"], bedRed: [14, "wood"], table: [12, "wood"], chair: [4, "wood"], stool: [2.5, "wood"], dresser: [14, "wood"], wardrobe: [14, "wood"], bookcase: [14, "wood"], counter: [14, "stone"], hearth: [14, "stone"], houseplant: [4, "clay"], rug: [3, "straw"], rugBlue: [3, "straw"], rugGreen: [3, "straw"], picture: [1.5, "wood"], pictureSea: [1.5, "wood"], sconce: [1, "iron"],
  scare: [4, "straw"], trough: [3, "wood"], sluice: [3, "wood"], wheel: [12, "wood"], composter: [6, "wood"], log: [4, "wood"], plank: [1.8, "wood"], rail: [3, "wood"], gate: [5, "wood"],
};
/** 작물의 생김새마다의 무게. */
const CROP: Record<Form, number> = { root: 0.2, tuber: 0.3, mud: 0.3, leaf: 0.3, head: 0.9, grain: 0.1, fruit: 0.15, vine: 0.06, gourd: 2.4, stalk: 0.4, low: 0.08, herb: 0.05, shrub: 0.03, tree: 0.2, mush: 0.05, water: 0.2 };
const memo = new Map<Item, Stuff>();
export function substance(k: Item): Stuff {
  const old = memo.get(k);
  if (old) return old;
  const d = ITEM[k], seed = d.seed, crop = isCrop(k) ? CROPS[k as Crop] : null, base = STUFF[d.base ?? k] ?? STUFF[k];
  const got: Stuff = base ? base : seed ? (["tree", "shrub"].includes(CROPS[seed].form) ? [0.5, "wood"] : [0.02, "straw"]) : crop ? [CROP[crop.form], crop.form === "herb" || crop.form === "grain" ? "straw" : "pulp"] : d.food ? [0.3, "pulp"] : d.fuel ? [0.8, "wood"] : [0.5, "clay"];
  return memo.set(k, got), got;
}
/** 성기고 가벼운 것이 떨어지는 빠르기의 끝과, 한 순간마다 남는 옆으로 가는 빠르기. 너울거리며 떨어진다. */
export const FLOAT = { fall: 2.8, keep: 0.988 };
/** 바람을 타는 가볍고 성긴 것(섬유, 짚, 꽃)은 멀리 날지 못한다. 던질 수 있는 거리에 곱한다. */
export const flies = (mass: number, mat: Matter): number => ((mat === "straw" || mat === "leaf" || mat === "grass") && mass < 1 ? 0.35 + 0.35 * Math.min(1, mass / 0.4) : 1);
