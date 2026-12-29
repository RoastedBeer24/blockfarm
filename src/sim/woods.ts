// 나무의 종류. 통나무와 판자와 그것으로 만든 물건은 저마다 무게, 튼튼함, 타는 정도가 다르다.
// 새 나무는 WOODS에 한 줄이면 통나무, 판자, 나무 물건이 모두 생긴다. 참나무가 기준(1)이라 열쇠에 꼬리가 붙지 않는다.
export interface WoodDef {
  name: string; tail: string; about: string;
  /** 참나무에 견준 무게, 튼튼함, 불이 붙기까지의 시간, 타는 시간. */
  mass: number; hard: number; tough: number; last: number;
}
export const WOODS = {
  oak: { name: "참나무", tail: "", about: "무겁고 단단하다. 불이 더디 붙고 오래 탄다", mass: 1, hard: 1, tough: 1, last: 1 },
  pine: { name: "소나무", tail: "Pine", about: "가볍다. 무르고, 송진이 많아 불이 쉽게 붙는다", mass: 0.72, hard: 0.7, tough: 0.55, last: 0.75 },
  cherry: { name: "벚나무", tail: "Cherry", about: "붉은 빛이 돈다. 무게와 단단함이 중간이다", mass: 0.86, hard: 0.88, tough: 0.9, last: 0.9 },
} satisfies Record<string, WoodDef>;
export type Wood = keyof typeof WOODS;
export const WOOD_KEYS = Object.keys(WOODS) as Wood[];
type Tail = "" | "Pine" | "Cherry";
/** 나무마다 따로 있는 물건의 열쇠. */
export type Wooden<B extends string> = `${B}${Tail}`;
export const inWood = <B extends string>(base: B, w: Wood | undefined): Wooden<B> => `${base}${WOODS[w ?? "oak"].tail}` as Wooden<B>;
/** 저절로 난 나무와 심은 나무가 어느 나무인가. */
const TREES: Record<string, Wood> = { "tree-0": "pine", "tree-1": "oak", "tree-blossom": "cherry", walnut: "oak", chestnut: "oak", olive: "oak", fig: "oak", persimmon: "oak" };
export const woodOf = (tree: string): Wood => TREES[tree] ?? "cherry";
