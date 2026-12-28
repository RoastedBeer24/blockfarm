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
}
export interface Weapon { name: string; blows: Blow[]; air: Blow[] }
export const LONGSWORD: Weapon = {
  name: "롱소드",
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
};
/** 받는 피해의 비율. 재질이나 적마다 표 하나. */
export type Guard = Record<Hurt, number>;
