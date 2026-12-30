import type { Matter } from "./matter";
// 무기와 피해의 숫자. 새 무기는 여기에 한 줄씩 더한다 (docs/combat.md 2, 3장).
export type Hurt = "slash" | "pierce" | "blunt" | "fire";
export interface Blow {
  kind: Hurt;
  /** 약점을 노릴 수 있는 곧고 좁은 공격. */
  precise?: boolean;
  power: number;
  /** 스태미나. */
  cost: number;
  /** 걸리는 시간과, 그중 닿는 때 (초). */
  time: number;
  from: number;
  to: number;
  /** 이 때부터 다음 공격이나 구르기로 넘어갈 수 있다. */
  free: number;
  /** 닿는 거리(칸)와 퍼지는 각도(라디안). */
  reach: number;
  arc: number;
  /** 앞으로 내딛는 거리. */
  step: number;
  /** 맞는 순간 멈추는 시간. */
  stop: number;
  /** 맞은 것을 미는 힘. */
  push: number;
  clip: string;
  /** 공중에서: 몸을 띄워 두는가, 땅에 닿을 때까지 내리꽂는가. */
  hover?: boolean;
  plunge?: boolean;
  /** 맞은 것을 굳히는 시간. */
  stun?: number;
  name?: string;
  /** 스킬이면 그 이름. 스킬에는 알맞은 도구의 배수가 붙지 않는다. */
  art?: string;
  /** 맞은 것을 띄우는 빠르기, 앞으로 끌어오는가, 땅을 울리는가, 언 것을 깨는가. */
  up?: number; pull?: boolean; slam?: boolean; crack?: boolean;
  /** 이 동안 맞으면 막고 바로 되받아친다. 맞지 않으면 치지 않는다. */
  guard?: [number, number];
  /** 여러 번 치는 것: 이때마다 다시 맞을 수 있다. */
  waves?: number[];
}
/** 스킬 칸이 있는 무기. 끼운 스킬은 무기마다 따로 기억한다. */
export type Arm = "sword" | "axe" | "sickle" | "greataxe" | "mace";
/** 무기 분류 (docs/gear.md 6장). 동작과 규격은 분류가, 이름과 숫자는 무기가 정한다. */
export type BreedId = "straight" | "axe" | "greataxe" | "mace" | "sickle";
export interface Breed {
  name: string; /** 장비 탭에 적는 특징. */ trait: string;
  /** 두 손으로 드는가. 서고 걷는 자세가 달라지고 방패를 들지 못한다. */
  hands: 1 | 2;
  /** 무게(kg)와 길이(분류의 표에 곱한다)의 범위. 이 안에서만 정해야 같은 동작으로 몸을 파고들지 않는다. */
  mass: [number, number]; long: [number, number];
  /** 연격과 점프 공격. 무게 1.6kg으로 휘두를 때의 숫자다. */
  blows: Blow[]; air: Blow[];
  /** 재질에 따라 곱하는 피해. */
  bite?: Partial<Record<Matter, number>>;
  /** 휘두르는 동안 맞아도 끊기지 않는다. */
  poise?: boolean;
}
export interface Weapon {
  name: string; /** 스킬 칸이 있으면 그 무기의 이름과 분류. */ arm?: Arm; breed?: BreedId;
  /** 가벼운 날: 근력 대신 민첩으로도 휘두른다. */
  fine?: boolean;
  /** 무게(kg). 빠르기와 스태미나와 미는 힘이 여기서 정해진다 (heft). */
  mass: number;
  /** 베기나 캐기를 이어 할 때의 휘두르기. 없으면 연격의 첫째. */
  work?: Blow;
  /** 재질에 따라 곱하는 피해. 연장이 제 일에 강한 까닭이다. */
  bite?: Partial<Record<Matter, number>>;
  tool?: "axe" | "pick" | "sickle" | "hoe"; model: string; blows: Blow[]; air: Blow[];
}
/** 표의 숫자는 이 무게(롱소드)를 휘두를 때의 것이다. */
const EVEN = 1.6;
/** 무거울수록 느리고 숨차며, 맞은 것을 멀리 민다. 표에는 길이만 적고 무게는 여기서 한 번에 매긴다. */
export function heft(b: Blow, mass: number): Blow {
  const k = mass / EVEN, slow = k ** 0.4, tire = k ** 0.6, shove = k ** 0.5;
  return { ...b, time: b.time * slow, from: b.from * slow, to: b.to * slow, free: b.free * slow, cost: Math.round(b.cost * tire), push: b.push * shove, ...(b.waves && { waves: b.waves.map((t) => t * slow) }) };
}
function forge(w: Weapon): Weapon {
  const put = (b: Blow) => heft(b, w.mass);
  return { ...w, blows: w.blows.map(put), air: w.air.map(put), work: w.work && put(w.work) };
}
/** 받는 피해의 비율. 재질이나 적마다 표 하나. */
export type Guard = Record<Hurt, number>;
/** 약점을 정밀하게 맞히면 저항을 무시하고 이만큼 곱한다. */
export const CRIT = 2;

/** 연장을 머리 위로 치켜들고 떨어지며 내리찍는다. */
const drop = (kind: Hurt, power: number): Blow => ({ kind, power, cost: 12, time: 0.74, from: 0.18, to: 0.24, free: 0.62, reach: 1.05, arc: 7, step: 0.25, stop: 0.13, push: 1.2, clip: "drop", plunge: true });
const PLUNGE: Blow[] = [
    { kind: "slash", power: 11, cost: 10, time: 0.46, from: 0.16, to: 0.27, free: 0.3, reach: 1.75, arc: 2.8, step: 0.3, stop: 0.06, push: 0.6, clip: "air", hover: true },
    { kind: "pierce", precise: true, power: 20, cost: 14, time: 0.72, from: 0.18, to: 0.24, free: 0.62, reach: 0.95, arc: 7, step: 0.2, stop: 0.12, push: 1.2, clip: "plunge", plunge: true },
  ];
export const BREEDS: Record<BreedId, Breed> = {
  straight: { name: "직검", trait: "두루 알맞다", hands: 1, mass: [1.2, 2.2], long: [0.9, 1.15], air: PLUNGE,
    // 무거운 쇠를 휘두르는 만큼 준비와 거두는 데 시간이 든다. 닿는 순간만 빠르다
    blows: [
    { kind: "slash", power: 10, cost: 9, time: 0.78, from: 0.3, to: 0.41, free: 0.54, reach: 1.75, arc: 2.5, step: 0.45, stop: 0.07, push: 0.6, clip: "cut1" },
    { kind: "slash", power: 10, cost: 9, time: 0.76, from: 0.28, to: 0.39, free: 0.52, reach: 1.75, arc: 2.5, step: 0.45, stop: 0.07, push: 0.6, clip: "cut2" },
    { kind: "pierce", precise: true, power: 14, cost: 12, time: 0.95, from: 0.39, to: 0.49, free: 0.72, reach: 2.25, arc: 0.5, step: 0.85, stop: 0.11, push: 1, clip: "stab" },
  ] },
  // 머리가 무거워 크게 돌린다. 비껴 내리찍고, 되돌려 휩쓸고, 온몸으로 쪼갠다
  axe: { name: "도끼", trait: "나무에 강하다", hands: 1, mass: [1.8, 2.8], long: [0.9, 1.1], air: [drop("slash", 20)], bite: { tree: 3, wood: 3 },
    blows: [
    { kind: "slash", power: 14, cost: 9, time: 0.8, from: 0.34, to: 0.44, free: 0.58, reach: 1.6, arc: 2, step: 0.35, stop: 0.09, push: 0.9, clip: "hew1" },
    { kind: "slash", power: 14, cost: 9, time: 0.82, from: 0.35, to: 0.47, free: 0.6, reach: 1.65, arc: 2.9, step: 0.3, stop: 0.08, push: 1, clip: "hew2" },
    { kind: "slash", power: 24, cost: 13, time: 1.05, from: 0.46, to: 0.54, free: 0.82, reach: 1.6, arc: 0.9, step: 0.4, stop: 0.14, push: 1.4, clip: "cleave", stun: 0.5 },
  ] },
  // 두 손으로 크게 돌린다. 느리지만 맞아도 멈추지 않고, 앞의 것을 한꺼번에 쓴다
  greataxe: { name: "큰 도끼", trait: "휘두르는 동안 맞아도 공격이 끊기지 않는다", hands: 2, mass: [4, 7], long: [0.92, 1.1], air: [{ ...drop("slash", 34), reach: 1.4, time: 0.58, from: 0.14, to: 0.19, free: 0.49 }], bite: { tree: 2, wood: 2 }, poise: true,
    blows: [
      { kind: "slash", power: 23, cost: 10, time: 0.86, from: 0.36, to: 0.47, free: 0.64, reach: 2.05, arc: 2.6, step: 0.4, stop: 0.11, push: 1.1, clip: "great1", stun: 0.4 },
      { kind: "slash", power: 23, cost: 10, time: 0.88, from: 0.36, to: 0.5, free: 0.66, reach: 2.1, arc: 3.3, step: 0.35, stop: 0.1, push: 1.3, clip: "great2", stun: 0.4 },
      { kind: "slash", power: 40, cost: 14, time: 1.1, from: 0.48, to: 0.56, free: 0.86, reach: 2, arc: 1, step: 0.5, stop: 0.18, push: 1.5, clip: "great3", stun: 0.8 },
    ] },
  // 쇠뭉치로 친다. 베이지 않는 것도 울리고, 맞은 것은 잠깐씩 굳는다
  mace: { name: "철퇴", trait: "적을 잘 굳히고, 돌과 언 것에 강하다", hands: 1, mass: [1.8, 3], long: [0.9, 1.15], air: [drop("blunt", 18)], bite: { stone: 1.3, clay: 2.5 },
    blows: [
      { kind: "blunt", power: 12, cost: 9, time: 0.78, from: 0.32, to: 0.42, free: 0.56, reach: 1.55, arc: 1.9, step: 0.4, stop: 0.09, push: 0.8, clip: "mace1", stun: 0.55 },
      { kind: "blunt", power: 12, cost: 9, time: 0.8, from: 0.34, to: 0.46, free: 0.58, reach: 1.6, arc: 2.7, step: 0.3, stop: 0.09, push: 0.9, clip: "hew2", stun: 0.55 },
      { kind: "blunt", power: 21, cost: 13, time: 1, from: 0.44, to: 0.52, free: 0.78, reach: 1.55, arc: 1, step: 0.4, stop: 0.14, push: 1.2, clip: "mace3", stun: 1.1 },
    ] },
  sickle: { name: "낫", trait: "풀과 곡식을 벤다", hands: 1, mass: [0.5, 1], long: [0.9, 1.1], air: [PLUNGE[0]], bite: { straw: 2.5 },
    blows: [{ kind: "slash", power: 5, cost: 7, time: 0.76, from: 0.27, to: 0.42, free: 0.52, reach: 1.6, arc: 3, step: 0.15, stop: 0.03, push: 0.3, clip: "cut1" }] },
};
/** 분류에 속한 무기 하나. might는 위력, long은 길이에 곱한다. 같은 분류의 무기를 더할 때는 여기 한 줄과 모델 하나면 된다. */
const make = (arm: Arm, breed: BreedId, q: { name: string; mass: number; model: string; might?: number; long?: number } & Partial<Weapon>): Weapon => {
  const { might = 1, long = 1, ...more } = q, b = BREEDS[breed], fit = (m: Blow): Blow => ({ ...m, power: Math.round(m.power * might), reach: m.reach * long });
  return forge({ arm, breed, bite: b.bite, ...more, blows: b.blows.map(fit), air: b.air.map(fit) });
};
export const LONGSWORD = make("sword", "straight", { name: "롱소드", mass: 1.6, model: "held-sword" });
/** 이어 베는 벌목은 따로다. */
export const AXE = make("axe", "axe", { name: "도끼", mass: 2.4, model: "held-axe", tool: "axe", work: { kind: "slash", power: 13, cost: 8, time: 0.73, from: 0.31, to: 0.38, free: 0.53, reach: 1.45, arc: 1.5, step: 0.2, stop: 0.09, push: 0.5, clip: "swing" } });
export const PICK: Weapon = forge({
  name: "곡괭이", mass: 2.9, model: "held-pick", tool: "pick", bite: { stone: 3, clay: 3 }, air: [drop("pierce", 18)],
  blows: [{ kind: "pierce", power: 12, cost: 8, time: 0.72, from: 0.3, to: 0.37, free: 0.53, reach: 1.45, arc: 1.2, step: 0.2, stop: 0.09, push: 0.4, clip: "swing" }],
});
export const SICKLE = make("sickle", "sickle", { name: "낫", mass: 0.7, fine: true, model: "held-sickle", tool: "sickle" });
export const HOE_TOOL: Weapon = forge({
  name: "괭이", mass: 1.3, model: "held-hoe", tool: "hoe", bite: { clay: 2, straw: 1.5 }, air: [drop("blunt", 10)],
  blows: [{ kind: "blunt", power: 6, cost: 8, time: 0.85, from: 0.36, to: 0.45, free: 0.62, reach: 1.45, arc: 1.2, step: 0.15, stop: 0.05, push: 0.4, clip: "swing" }],
});
export const GREATAXE = make("greataxe", "greataxe", { name: "큰 도끼", mass: 5, model: "held-greataxe" });
export const MACE = make("mace", "mace", { name: "철퇴", mass: 2.4, model: "held-mace" });
/** 저장과 입력이 이 차례를 쓴다. 새 무기는 맨 뒤에 더한다. */
export const TOOLS = [LONGSWORD, AXE, PICK, SICKLE, HOE_TOOL, GREATAXE, MACE];
/** 누구나 처음부터 가진 것. 나머지는 얻어야 든다. */
const BASIC = 5;
export const owns = (p: { own?: Arm[] }, tool: number): boolean => tool < BASIC || (!!TOOLS[tool]?.arm && !!p.own?.includes(TOOLS[tool].arm!));
export const isArm = (k: unknown): k is Arm => TOOLS.some((w) => w.arm === k);
/** 그 무기의 분류. */
export const breedOf = (arm: Arm): BreedId => TOOLS.find((w) => w.arm === arm)!.breed!;
