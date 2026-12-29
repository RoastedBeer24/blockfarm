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
}
export interface Weapon { name: string; /** 가벼운 날: 근력 대신 민첩으로도 휘두른다. */ fine?: boolean; /** 무게(kg). 빠르기와 스태미나와 미는 힘이 여기서 정해진다 (forge). */ mass: number; /** 베기나 캐기를 이어 할 때의 휘두르기. 없으면 연격의 첫째. */ work?: Blow; /** 재질에 따라 곱하는 피해. 연장이 제 일에 강한 까닭이다. */ bite?: Partial<Record<Matter, number>>; tool?: "axe" | "pick" | "sickle" | "hoe"; model: string; blows: Blow[]; air: Blow[]; /** 장착한 스킬 (셋까지). */ skills: Blow[] }
/** 표의 숫자는 이 무게(롱소드)를 휘두를 때의 것이다. */
const EVEN = 1.6;
/** 무거울수록 느리고 숨차며, 맞은 것을 멀리 민다. 표에는 길이만 적고 무게는 여기서 한 번에 매긴다. */
function forge(w: Weapon): Weapon {
  const k = w.mass / EVEN, slow = k ** 0.4, tire = k ** 0.6, shove = k ** 0.5;
  const heft = (b: Blow): Blow => ({ ...b, time: b.time * slow, from: b.from * slow, to: b.to * slow, free: b.free * slow, cost: Math.round(b.cost * tire), push: b.push * shove });
  return { ...w, blows: w.blows.map(heft), air: w.air.map(heft), skills: w.skills.map(heft), work: w.work && heft(w.work) };
}
export const LONGSWORD: Weapon = forge({
  name: "롱소드", mass: 1.6, model: "held-sword",
  // 무거운 쇠를 휘두르는 만큼 준비와 거두는 데 시간이 든다. 닿는 순간만 빠르다
  blows: [
    { kind: "slash", power: 10, cost: 9, time: 0.78, from: 0.3, to: 0.41, free: 0.54, reach: 1.75, arc: 2.5, step: 0.45, stop: 0.07, push: 0.6, clip: "cut1" },
    { kind: "slash", power: 10, cost: 9, time: 0.76, from: 0.28, to: 0.39, free: 0.52, reach: 1.75, arc: 2.5, step: 0.45, stop: 0.07, push: 0.6, clip: "cut2" },
    { kind: "pierce", precise: true, power: 14, cost: 12, time: 0.95, from: 0.39, to: 0.49, free: 0.72, reach: 2.25, arc: 0.5, step: 0.85, stop: 0.11, push: 1, clip: "stab" },
  ],
  air: [
    { kind: "slash", power: 11, cost: 10, time: 0.46, from: 0.16, to: 0.27, free: 0.3, reach: 1.75, arc: 2.8, step: 0.3, stop: 0.06, push: 0.6, clip: "air", hover: true },
    { kind: "pierce", precise: true, power: 20, cost: 14, time: 0.72, from: 0.18, to: 0.24, free: 0.62, reach: 0.95, arc: 7, step: 0.2, stop: 0.12, push: 1.2, clip: "plunge", plunge: true },
  ],
  skills: [
    { name: "돌진 찌르기", kind: "pierce", precise: true, power: 18, cost: 20, time: 0.86, from: 0.24, to: 0.44, free: 0.66, reach: 1.9, arc: 0.6, step: 3, stop: 0.1, push: 1.2, clip: "dash" },
    { name: "회전 베기", kind: "slash", power: 15, cost: 26, time: 0.92, from: 0.26, to: 0.52, free: 0.74, reach: 1.95, arc: 7, step: 0.5, stop: 0.05, push: 1.6, clip: "spin" },
    { name: "칼자루 치기", kind: "blunt", power: 13, cost: 14, time: 0.58, from: 0.18, to: 0.27, free: 0.4, reach: 1.2, arc: 1.3, step: 0.5, stop: 0.09, push: 0.8, clip: "pommel", stun: 1.3 },
  ],
});
/** 받는 피해의 비율. 재질이나 적마다 표 하나. */
export type Guard = Record<Hurt, number>;
/** 약점을 정밀하게 맞히면 저항을 무시하고 이만큼 곱한다. */
export const CRIT = 2;

/** 연장을 머리 위로 치켜들고 떨어지며 내리찍는다. */
const drop = (kind: Hurt, power: number): Blow => ({ kind, power, cost: 12, time: 0.74, from: 0.18, to: 0.24, free: 0.62, reach: 1.05, arc: 7, step: 0.25, stop: 0.13, push: 1.2, clip: "drop", plunge: true });
/** 도끼: 머리가 무거워 크게 돌린다. 비껴 내리찍고, 되돌려 휩쓸고, 온몸으로 쪼갠다. 이어 베는 벌목은 따로다. */
export const AXE: Weapon = forge({
  name: "도끼", mass: 2.4, model: "held-axe", tool: "axe", bite: { tree: 3, wood: 3 }, skills: [], air: [drop("slash", 20)],
  blows: [
    { kind: "slash", power: 14, cost: 9, time: 0.8, from: 0.34, to: 0.44, free: 0.58, reach: 1.6, arc: 2, step: 0.35, stop: 0.09, push: 0.9, clip: "hew1" },
    { kind: "slash", power: 14, cost: 9, time: 0.82, from: 0.35, to: 0.47, free: 0.6, reach: 1.65, arc: 2.9, step: 0.3, stop: 0.08, push: 1, clip: "hew2" },
    { kind: "slash", power: 24, cost: 13, time: 1.05, from: 0.46, to: 0.54, free: 0.82, reach: 1.6, arc: 0.9, step: 0.4, stop: 0.14, push: 1.4, clip: "cleave", stun: 0.5 },
  ],
  work: { kind: "slash", power: 13, cost: 8, time: 0.73, from: 0.31, to: 0.38, free: 0.53, reach: 1.45, arc: 1.5, step: 0.2, stop: 0.09, push: 0.5, clip: "swing" },
});
export const PICK: Weapon = forge({
  name: "곡괭이", mass: 2.9, model: "held-pick", tool: "pick", bite: { stone: 3, clay: 3 }, skills: [], air: [drop("pierce", 18)],
  blows: [{ kind: "pierce", power: 12, cost: 8, time: 0.72, from: 0.3, to: 0.37, free: 0.53, reach: 1.45, arc: 1.2, step: 0.2, stop: 0.09, push: 0.4, clip: "swing" }],
});
export const SICKLE: Weapon = forge({
  name: "낫", mass: 0.7, fine: true, model: "held-sickle", tool: "sickle", bite: { straw: 2.5 }, skills: [], air: [LONGSWORD.air[0]],
  blows: [{ kind: "slash", power: 5, cost: 7, time: 0.76, from: 0.27, to: 0.42, free: 0.52, reach: 1.6, arc: 3, step: 0.15, stop: 0.03, push: 0.3, clip: "cut1" }],
});
export const HOE_TOOL: Weapon = forge({
  name: "괭이", mass: 1.3, model: "held-hoe", tool: "hoe", bite: { clay: 2, straw: 1.5 }, skills: [], air: [drop("blunt", 10)],
  blows: [{ kind: "blunt", power: 6, cost: 8, time: 0.85, from: 0.36, to: 0.45, free: 0.62, reach: 1.45, arc: 1.2, step: 0.15, stop: 0.05, push: 0.4, clip: "swing" }],
});
export const TOOLS = [LONGSWORD, AXE, PICK, SICKLE, HOE_TOOL];
