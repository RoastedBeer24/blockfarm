// 재질과 상태의 규칙 (docs/world-rules.md). 검도 통도 풀도 사람도 이 표를 똑같이 따른다.
// 새 재질이나 성질은 여기에 줄을 더한다. 물건마다 따로 짜지 않는다.
import type { Guard } from "./weapons";

export type Matter = "wood" | "tree" | "leaf" | "grass" | "straw" | "clay" | "stone" | "iron" | "flesh" | "gel" | "pulp";
export interface Nature {
  /** 불에 이만큼(초) 닿으면 불이 붙는다. 없으면 타지 않는다. */
  ignite?: number;
  /** 타는 시간과 1초마다 받는 피해. */
  burn?: number;
  hurt?: number;
  /** 다 타면 사라진다. */
  ash?: boolean;
  /** 불에 이만큼 닿으면 달궈지고, 이만큼 간다. */
  glow?: number;
  keep?: number;
  /** 부딪혀 되튀는 정도와, 땅에 끌리는 정도 (1이 보통). */
  bounce: number; grip: number;
  /** 부딪힌 상대에게 충격을 돌려주는 정도 (0..1, 돌이 1)와, 스스로 상하지 않고 견디는 충격의 빠르기. */
  hard: number; tough: number;
  /** 받는 피해의 비율. */
  guard: Guard;
}
export const NATURE: Record<Matter, Nature> = {
  wood: { ignite: 1.1, burn: 9, hurt: 4, bounce: 0.3, grip: 1, hard: 0.8, tough: 5.5, guard: { slash: 1, pierce: 0.6, blunt: 1.2, fire: 1.2 } },
  // 살아 있는 나무는 속이 젖어 있어 더디게 붙지만, 한번 붙으면 오래 탄다
  tree: { ignite: 1.9, burn: 13, hurt: 0, ash: true, bounce: 0.2, grip: 1, hard: 0.9, tough: 9, guard: { slash: 0.5, pierce: 0.3, blunt: 0.4, fire: 1 } },
  leaf: { ignite: 0.5, burn: 4.5, hurt: 0, ash: true, bounce: 0.1, grip: 1.4, hard: 0.12, tough: 99, guard: { slash: 1, pierce: 0.6, blunt: 0.5, fire: 1 } },
  grass: { ignite: 0.2, burn: 2.2, hurt: 0, ash: true, bounce: 0.1, grip: 1.4, hard: 0.3, tough: 99, guard: { slash: 1, pierce: 1, blunt: 1, fire: 1 } },
  straw: { ignite: 0.7, burn: 6, hurt: 5, bounce: 0.12, grip: 1.3, hard: 0.25, tough: 99, guard: { slash: 1, pierce: 0.8, blunt: 0.6, fire: 1.3 } },
  clay: { bounce: 0.2, grip: 0.95, hard: 0.8, tough: 2.2, guard: { slash: 0.7, pierce: 0.9, blunt: 2, fire: 0 } },
  stone: { bounce: 0.12, grip: 1.2, hard: 1, tough: 8, guard: { slash: 0.12, pierce: 0.2, blunt: 0.4, fire: 0 } },
  iron: { glow: 1.5, keep: 20, bounce: 0.28, grip: 0.8, hard: 1, tough: 99, guard: { slash: 0.1, pierce: 0.1, blunt: 0.5, fire: 0 } },
  // 젤리는 물리 충격을 먹는다. 참격이 가장 안 듣고, 타격은 그나마 듣는다
  gel: { ignite: 1.4, burn: 4, hurt: 4, bounce: 0.3, grip: 1, hard: 0.3, tough: 0, guard: { slash: 0.2, pierce: 0.4, blunt: 0.75, fire: 1.1 } },
  // 채소와 열매: 물기가 많아 더디게 타고, 무르다
  pulp: { ignite: 3.2, burn: 5, hurt: 6, ash: true, bounce: 0.18, grip: 1.2, hard: 0.28, tough: 99, guard: { slash: 1, pierce: 1, blunt: 0.6, fire: 1 } },
  flesh: { ignite: 0.45, burn: 4, hurt: 4, bounce: 0.1, grip: 1.2, hard: 0.35, tough: 0, guard: { slash: 1, pierce: 1, blunt: 1, fire: 1 } },
};
/** 달궈진 날이 더하는 화염 피해의 몫. */
export const HOT_EDGE = 0.25;

// ---- 무게와 힘
export const canLift = (strength: number, mass: number): boolean => mass <= strength * 4;
export const throwFar = (strength: number, mass: number): number => Math.min(10, (strength * 4) / mass);
export const shoveFar = (strength: number, mass: number): number => Math.min(4, (strength * 6) / mass);
/** 던진 것이 나는 길. far칸 떨어진 자리에 닿으려면 옆으로 얼마나 빨리 던져야 하는가. */
export const THROW = { up: 3.6, high: 1.5, gravity: 23.8 };
export const flightTime = (THROW.up + Math.sqrt(THROW.up ** 2 + 2 * THROW.gravity * THROW.high)) / THROW.gravity;
/** 부딪힌 빠르기와 무게로 타격 피해를 셈한다. 살살 닿으면 없다. */
export const impact = (speed: number, mass: number): number => (speed < 2.6 ? 0 : Math.round(mass ** 0.6 * speed * 0.28));

/** 떨어진 자리가 충격을 돌려주는 정도: 흙과 풀밭, 깐 길, 얼음, 물. */
export const SOIL = 0.55, PAVED = 1, ICE = 0.8, WATER = 0.12;
/**
 * 무른 것에 맞으면 덜 아프다. 나무보다 단단하면 그대로다.
 * 부딪힌 것이 상대를 상하게 할 만큼 묵직한가는 dents가 본다: 무게 x 빠르기 x 단단함이 상대의 튼튼함(체력과 재질)을 넘어야 한다.
 * 그래서 섬유나 당근은 아무리 던져도 집에 흠도 못 내고, 항아리는 제가 깨질 뿐이고, 돌은 팻말을 상하게 한다.
 */
export const soft = (hard: number): number => Math.min(1, hard / 0.8);
const HOLD: Partial<Record<Matter, number>> = { wood: 0.22, stone: 0.4, iron: 0.5, clay: 0.12, straw: 0.12, tree: 0.3 };
export const dents = (speed: number, mass: number, hard: number, m: Matter, hp: number): boolean => mass * speed * hard >= Math.min(hp, 1e4) * (HOLD[m] ?? 0.1);
/** 살아 있는 것이 던진 것에 맞은 아픔. */
export const ache = (speed: number, mass: number, hard: number): number => impact(speed, mass) * soft(hard);
/** 부딪힌 것이 스스로 받는 피해. 무른 데에 떨어지거나 재질이 견디는 충격이면 없다. */
export const jar = (speed: number, mass: number, m: Matter, hard: number, tough = NATURE[m].tough): number => {
  const over = speed * hard - tough;
  return over > 0 ? impact(over + 2.6, mass) * NATURE[m].guard.blunt : 0;
};

/** 불에 닿고 젖는 모든 것이 가진 상태. 숫자는 남은 시간(초), heat는 쌓인 열, oil은 기름이 묻은 것, fed는 방금까지 불에 닿아 있던 것. */
export interface State { burn: number; hot: number; wet: number; heat: number; oil?: number; fed?: number; /** 얼어 있는 시간. */ ice?: number }
export const calm = (): State => ({ burn: 0, hot: 0, wet: 0, heat: 0, oil: 0, fed: 0 });
export type Change = "freeze" | "melt" | "ignite" | "glow" | "out" | "hiss" | "dry" | null;

/** 불에 t초 닿았다. */
export function warm(s: State, m: Matter, t: number): Change {
  const n = NATURE[m];
  if ((s.ice ?? 0) > 0) {
    // 언 것은 먼저 녹아 젖는다
    if ((s.ice! -= t * 6) > 0) return null;
    (s.ice = 0), (s.wet = 4);
    return "melt";
  }
  if (s.wet > 0) {
    // 젖은 것은 먼저 마른다
    s.wet = Math.max(0, s.wet - t * 5);
    return s.wet === 0 ? "dry" : null;
  }
  if (s.burn > 0) return null;
  const oily = (s.oil ?? 0) > 0;
  s.heat += t * (oily ? 8 : 1);
  s.fed = 0.3;
  if (n.ignite !== undefined && s.heat >= n.ignite) {
    s.burn = n.burn! * (oily ? 1.4 : 1);
    s.heat = s.oil = 0;
    return "ignite";
  }
  if (n.glow !== undefined && s.heat >= n.glow) {
    const fresh = s.hot <= 0;
    s.hot = n.keep!;
    s.heat = n.glow;
    return fresh ? "glow" : null;
  }
  return null;
}
/** 물에 닿았다. */
export function soak(s: State, t: number): Change {
  const was: Change = s.hot > 0 ? "hiss" : s.burn > 0 ? "out" : null;
  s.hot = s.burn = s.heat = s.oil = 0;
  s.wet = Math.max(s.wet, t);
  return was;
}
/** 차가운 것에 닿았다. 불은 꺼지고, 젖은 것은 더 오래 언다. */
export function chill(s: State, t: number): Change {
  const was: Change = s.hot > 0 ? "hiss" : s.burn > 0 ? "out" : "freeze";
  if (was === "freeze") s.ice = Math.max(s.ice ?? 0, s.wet > 0 ? t * 1.8 : t);
  s.hot = s.burn = s.heat = s.wet = 0;
  return was;
}
/** 기름이 묻었다. 불이 쉽게 붙고 크게 탄다. */
export function smear(s: State, t: number): void {
  s.wet = 0;
  s.oil = Math.max(s.oil ?? 0, t);
}
/** 시간이 흐른다. 불이 다 타서 꺼지면 "out". */
export function pass(s: State, dt: number): Change {
  if (s.hot > 0 && (s.hot -= dt) <= 0) s.hot = 0;
  if (s.wet > 0 && (s.wet -= dt) <= 0) s.wet = 0;
  if (s.burn > 0 && (s.burn -= dt) <= 0) return (s.burn = 0), "out";
  if (s.ice && (s.ice -= dt) <= 0) (s.ice = 0), (s.wet = Math.max(s.wet, 3));
  if (s.oil) s.oil = Math.max(0, s.oil - dt);
  // 불에서 떨어지면 식는다
  if ((s.fed = Math.max(0, (s.fed ?? 0) - dt)) <= 0 && s.heat > 0) s.heat = Math.max(0, s.heat - dt * 0.4);
  return null;
}

/** 살피기에서 보여 줄 재질의 이름과 성질. */
export const ABOUT: Record<Matter, string> = {
  wood: "나무. 불에 탄다", tree: "살아 있는 나무. 오래 불을 대면 탄다", leaf: "잎. 쉽게 탄다", grass: "풀. 빨리 탄다", straw: "짚. 쉽게 탄다", clay: "도자기. 부딪히면 깨진다",
  stone: "돌. 타지 않고 단단하다", iron: "철. 불에 대면 달궈진다", pulp: "채소와 열매. 무르고 물기가 많다", flesh: "사람의 몸. 불에 타고 물에 젖는다", gel: "젤리. 참격과 관통이 잘 통하지 않는다. 안쪽의 코어가 약점이다",
};
