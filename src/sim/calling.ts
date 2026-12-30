// 직업과 출신: 새 모험가를 만들 때 고른다. 직업은 싸우고 움직이는 특기 하나를, 출신은 능력치와 처음에 익힌 기술과 짐을 준다 (docs/combat.md 6장).
// 새 직업이나 출신은 여기에 한 줄이면 된다. 특기의 셈은 perk를 읽는 자리(아래 적은 곳)에 있다.
import { type Item, ITEM } from "./items";
import { MOST_STAT, needs, type Skill, type Stat, type Stats, statsOf } from "./growth";
import type { Player } from "./types";

/** 특기가 바꾸는 값. 모두 곱하는 몫이고, 적지 않으면 1이다. */
export interface Perk {
  /** 무기 피해 (growth.might), 약점 피해의 더함, 뜨거운 날의 화염 피해 (combat). */
  hurt?: number; crit?: number; fire?: number;
  /** 저절로 차는 체력 (elements.feel)과 스태미나 (world.step). */
  heal?: number; wind?: number;
  /** 덤불, 작물, 물을 헤칠 때 느려지는 몫 (world.step). */
  wade?: number;
  /** 추위에 어는 빠르기 (climate), 음식으로 차는 체력 (jobs.eat), 만드는 시간 (craft). */
  chill?: number; feast?: number; craft?: number;
}
export interface Calling { name: string; about: string; trait: string; perk: Perk; /** 어울리는 능력치 (STATS의 차례). */ stats: number[] }
export const CLASSES = {
  fighter: { name: "전사", about: "무기를 가장 잘 다룬다. 앞에 서서 버틴다", trait: "무기 피해 +10%", perk: { hurt: 1.1 }, stats: [15, 13, 14, 8, 12, 10] },
  rogue: { name: "도적", about: "빈틈을 찾아 정확히 찌른다", trait: "약점 공격 피해 +25%", perk: { crit: 0.25 }, stats: [10, 15, 13, 14, 12, 8] },
  ranger: { name: "사냥꾼", about: "숲과 물가를 제집처럼 다닌다", trait: "덤불, 작물, 얕은 물에서 절반만 느려진다", perk: { wade: 0.5 }, stats: [12, 15, 13, 10, 14, 8] },
  wizard: { name: "마법사", about: "불과 원소의 성질을 배웠다", trait: "달구거나 불붙인 무기의 화염 피해 +40%", perk: { fire: 1.4 }, stats: [8, 13, 14, 15, 12, 10] },
  cleric: { name: "성직자", about: "기도로 몸을 다스린다", trait: "저절로 회복하는 체력 두 배", perk: { heal: 2 }, stats: [13, 8, 14, 10, 15, 12] },
  bard: { name: "음유시인", about: "노래로 지치지 않고 길을 간다", trait: "스태미나 회복 +30%", perk: { wind: 1.3 }, stats: [8, 14, 13, 12, 10, 15] },
} satisfies Record<string, Calling>;
export type ClassId = keyof typeof CLASSES;

export interface Origin { name: string; about: string; /** 더하는 능력치: 앞은 2, 뒤는 1. */ up: [Stat, Stat]; /** 1레벨로 시작하는 기술. */ skill?: Skill; trait?: string; perk?: Perk; /** 가지고 오는 것. */ kit: Partial<Record<Item, number>> }
export const ORIGINS = {
  farmer: { name: "농부", about: "평생 흙을 만지며 자랐다", up: ["con", "wis"], skill: "farm", kit: { compost: 6 } },
  woodcutter: { name: "나무꾼", about: "깊은 숲에서 나무를 베어 살았다", up: ["str", "con"], skill: "gather", kit: { trunk: 3 } },
  miner: { name: "광부", about: "어두운 굴에서 돌을 캤다", up: ["str", "wis"], skill: "gather", kit: { stone: 10, coal: 3 } },
  soldier: { name: "병사", about: "성벽을 지키던 사람", up: ["con", "str"], skill: "fight", kit: { torch: 3 } },
  smith: { name: "대장장이", about: "망치와 불 곁에서 손이 여물었다", up: ["str", "int"], trait: "만드는 시간 -15%", perk: { craft: 0.85 }, kit: { flint: 1, coal: 5 } },
  cook: { name: "요리사", about: "여관 부엌에서 일했다", up: ["cha", "wis"], trait: "음식으로 회복하는 체력 +25%", perk: { feast: 1.25 }, kit: { skewer: 6 } },
  scholar: { name: "학자", about: "책 더미 속에서 세상을 배웠다", up: ["int", "wis"], trait: "만드는 시간 -10%", perk: { craft: 0.9 }, kit: { lamp: 1 } },
  drifter: { name: "떠돌이", about: "사철 길 위에서 잤다", up: ["dex", "con"], trait: "추위에 절반만 빠르게 언다", perk: { chill: 0.5 }, kit: { campfire: 1, flint: 1 } },
} satisfies Record<string, Origin>;
export type OriginId = keyof typeof ORIGINS;
/** 고른 것. 비어 있으면 정하지 않았다. */
export interface Self { calling: ClassId | ""; origin: OriginId | "" }
export const CLASS_LIST = Object.entries(CLASSES) as [ClassId, Calling][], ORIGIN_LIST = Object.entries(ORIGINS) as [OriginId, Origin][];
export const isClass = (k: unknown): k is ClassId => typeof k === "string" && Object.hasOwn(CLASSES, k);
export const isOrigin = (k: unknown): k is OriginId => typeof k === "string" && Object.hasOwn(ORIGINS, k);
/** 망가지거나 모르는 값은 정하지 않은 것으로 읽는다. */
export const selfOf = (q?: { calling?: unknown; origin?: unknown } | null): Self => ({ calling: isClass(q?.calling) ? q.calling : "", origin: isOrigin(q?.origin) ? q.origin : "" });
/** 직업과 출신의 특기를 곱한 몫. crit만은 더한다. */
export function perk(p: Partial<Self>, k: keyof Perk): number {
  const a = (p.calling ? (CLASSES[p.calling] as Calling).perk[k] : undefined), b = p.origin ? (ORIGINS[p.origin] as Origin).perk?.[k] : undefined;
  return k === "crit" ? (a ?? 0) + (b ?? 0) : (a ?? 1) * (b ?? 1);
}
/** 출신이 더하는 능력치. */
export const bonus = (o: OriginId | ""): Partial<Stats> => (o ? { [ORIGINS[o].up[0]]: 2, [ORIGINS[o].up[1]]: 1 } : {});
export const natural = (c: ClassId | ""): Stats => statsOf(c ? CLASSES[c].stats : CLASSES.fighter.stats);
/** 새 모험가에게 직업과 출신을 준다: 능력치, 처음 기술, 짐. */
export function settleSelf(p: Player, self: Self, stats: Stats, kit = true): void {
  (p.calling = self.calling), (p.origin = self.origin), (p.stats = { ...stats });
  if (!self.origin) return;
  const o: Origin = ORIGINS[self.origin];
  for (const [k, n] of Object.entries(bonus(self.origin)) as [Stat, number][]) p.stats[k] = Math.min(MOST_STAT, p.stats[k] + n);
  if (o.skill) p.skills[o.skill] = Math.max(p.skills[o.skill], needs(1));
  if (kit) for (const [k, n] of Object.entries(o.kit) as [Item, number][]) if (k in ITEM) p.bag[k] += n;
}
