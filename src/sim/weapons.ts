// 무기와 피해의 숫자. 새 무기는 여기에 한 줄씩 더한다 (docs/combat.md 2, 3장).
export type Hurt = "slash" | "pierce" | "blunt";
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
}
export interface Weapon { name: string; blows: Blow[] }
export const LONGSWORD: Weapon = {
  name: "롱소드",
  blows: [
    { kind: "slash", power: 10, cost: 9, time: 0.42, from: 0.13, to: 0.22, free: 0.26, reach: 1.75, arc: 2.5, step: 0.35, stop: 0.05, push: 0.5, clip: "cut1" },
    { kind: "slash", power: 10, cost: 9, time: 0.42, from: 0.12, to: 0.21, free: 0.26, reach: 1.75, arc: 2.5, step: 0.35, stop: 0.05, push: 0.5, clip: "cut2" },
    { kind: "pierce", precise: true, power: 14, cost: 12, time: 0.56, from: 0.2, to: 0.29, free: 0.4, reach: 2.25, arc: 0.5, step: 0.75, stop: 0.09, push: 1, clip: "stab" },
  ],
};
/** 받는 피해의 비율. 적과 물건마다 표 하나. */
export type Guard = Record<Hurt, number>;
export const STRAW: Guard = { slash: 1, pierce: 0.8, blunt: 0.6 };
