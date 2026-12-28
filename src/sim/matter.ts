// 재질과 상태의 규칙 (docs/world-rules.md). 검도 통도 풀도 사람도 이 표를 똑같이 따른다.
// 새 재질이나 성질은 여기에 줄을 더한다. 물건마다 따로 짜지 않는다.
import type { Guard } from "./weapons";

export type Matter = "wood" | "grass" | "straw" | "clay" | "stone" | "iron" | "flesh";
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
  /** 받는 피해의 비율. */
  guard: Guard;
}
export const NATURE: Record<Matter, Nature> = {
  wood: { ignite: 1.1, burn: 9, hurt: 4, guard: { slash: 1, pierce: 0.6, blunt: 1.2, fire: 1.2 } },
  grass: { ignite: 0.2, burn: 2.2, hurt: 0, ash: true, guard: { slash: 1, pierce: 1, blunt: 1, fire: 1 } },
  straw: { ignite: 0.7, burn: 6, hurt: 5, guard: { slash: 1, pierce: 0.8, blunt: 0.6, fire: 1.3 } },
  clay: { guard: { slash: 0.7, pierce: 0.9, blunt: 2, fire: 0 } },
  stone: { guard: { slash: 0.05, pierce: 0.1, blunt: 0.4, fire: 0 } },
  iron: { glow: 1.5, keep: 20, guard: { slash: 0.1, pierce: 0.1, blunt: 0.5, fire: 0 } },
  flesh: { ignite: 0.45, burn: 4, hurt: 4, guard: { slash: 1, pierce: 1, blunt: 1, fire: 1 } },
};
/** 달궈진 날이 더하는 화염 피해의 몫. */
export const HOT_EDGE = 0.25;

// ---- 무게와 힘
export const canLift = (strength: number, mass: number): boolean => mass <= strength * 4;
export const throwFar = (strength: number, mass: number): number => Math.min(10, (strength * 4) / mass);
export const shoveFar = (strength: number, mass: number): number => Math.min(4, (strength * 6) / mass);
/** 부딪힌 빠르기와 무게로 타격 피해를 셈한다. 살살 닿으면 없다. */
export const impact = (speed: number, mass: number): number => (speed < 2.6 ? 0 : Math.round(mass ** 0.6 * speed * 0.28));

/** 불에 닿고 젖는 모든 것이 가진 상태. 숫자는 남은 시간(초), heat는 불에 닿은 시간. */
export interface State { burn: number; hot: number; wet: number; heat: number }
export const calm = (): State => ({ burn: 0, hot: 0, wet: 0, heat: 0 });
export type Change = "ignite" | "glow" | "out" | "hiss" | "dry" | null;

/** 불에 t초 닿았다. */
export function warm(s: State, m: Matter, t: number): Change {
  const n = NATURE[m];
  if (s.wet > 0) {
    // 젖은 것은 먼저 마른다
    s.wet = Math.max(0, s.wet - t * 5);
    return s.wet === 0 ? "dry" : null;
  }
  if (s.burn > 0) return null;
  s.heat += t;
  if (n.ignite !== undefined && s.heat >= n.ignite) {
    s.burn = n.burn!;
    s.heat = 0;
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
  s.hot = s.burn = s.heat = 0;
  s.wet = Math.max(s.wet, t);
  return was;
}
/** 시간이 흐른다. 불이 다 타서 꺼지면 "out". */
export function pass(s: State, dt: number): Change {
  if (s.hot > 0 && (s.hot -= dt) <= 0) s.hot = 0;
  if (s.wet > 0 && (s.wet -= dt) <= 0) s.wet = 0;
  if (s.burn > 0 && (s.burn -= dt) <= 0) return (s.burn = 0), "out";
  if (s.heat > 0) s.heat = Math.max(0, s.heat - dt * 0.4);
  return null;
}
