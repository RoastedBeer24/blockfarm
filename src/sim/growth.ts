// 성장: 여섯 능력치(D&D 방식)와 기술 레벨. 둘은 따로다. 능력치는 타고난 몸과 머리이고, 기술은 하면서 는다 (docs/combat.md 6장).
import { ART_LIST } from "./arts";
import { perk, sturdy } from "./calling";
import { type Item, ITEM } from "./items";
import type { Player } from "./types";
import type { World } from "./world";

export type Stat = "str" | "dex" | "con" | "int" | "wis" | "cha";
export type Stats = Record<Stat, number>;
/** 이름과, 지금 실제로 하는 일. 새 쓰임이 생기면 여기에 덧붙인다. */
export const STATS: [Stat, string, string][] = [
  ["str", "근력", "들 수 있는 무게, 던지고 밀치는 거리, 무기 피해"], ["dex", "민첩", "약점 공격 피해, 가벼운 무기 피해, 은신"], ["con", "건강", "체력, 스태미나, 화염 저항"],
  ["int", "지능", "제작 속도, 지팡이의 주문"], ["wis", "지혜", "수확할 때 추가로 얻을 확률, 드루이드 지팡이와 성인의 주문"], ["cha", "매력", "판매 가격, 하프와 수정구와 책의 주문"],
];
/** 처음에 나눠 넣는 여섯 점수. */
export const ARRAY = [15, 14, 13, 12, 10, 8];
export const MOST_STAT = 20;
/** 점수의 보정치: 10이 0이고 두 점마다 1씩이다. */
export const mod = (score: number): number => Math.floor((score - 10) / 2);
export const statsOf = (l: number[]): Stats => Object.fromEntries(STATS.map(([k], i) => [k, l[i]])) as Stats;
/** 보통 사람. 보정치가 모두 0이라 규칙의 숫자가 그대로 나온다. */
export const plain = (): Stats => statsOf([10, 10, 10, 10, 10, 10]);
/** 능력치가 없던 저장에 주는 것. */
export const DEFAULT = [15, 13, 14, 8, 12, 10];

export type Skill = "farm" | "gather" | "fight";
export const SKILLS: [Skill, string, string][] = [
  ["farm", "농사", "작물을 심고, 물을 주고, 수확하면 오른다. 레벨마다 추가 수확 확률 +2%"], ["gather", "채집", "나무를 베고 바위를 캐면 오른다. 레벨마다 도구의 위력 +4%"], ["fight", "전투", "몬스터를 쓰러뜨리면 오른다. 레벨마다 체력 +5, 능력치 1점"],
];
export const TOP = 12;
/** 그 레벨이 되는 데 모두 얼마가 드는가. */
export const needs = (level: number): number => 25 * level * (level + 1);
export const levelOf = (xp: number): number => {
  let l = 0;
  while (l < TOP && xp >= needs(l + 1)) l++;
  return l;
};
export const maxHealth = (p: Player): number => 100 + sturdy(p) + mod(p.stats.con) * 10 + levelOf(p.skills.fight) * 5;
export const maxStamina = (p: Player): number => 100 + mod(p.stats.con) * 8;
/** 무기의 피해에 곱하는 몫. 가벼운 날은 근력과 민첩 가운데 높은 쪽을 쓴다. */
export const might = (p: Player): number => perk(p, "hurt") * (p.health < maxHealth(p) / 2 ? perk(p, "rage") : 1) * (1 + 0.06 * mod(p.weapon.fine ? Math.max(p.stats.str, p.stats.dex) : p.stats.str));

export const growth = {
  /** 기술이 는다. 레벨이 오르면 알린다. 전투 레벨은 능력치 1점을 준다. */
  gain(this: World, p: Player, k: Skill, xp: number): void {
    const was = levelOf(p.skills[k]);
    p.skills[k] = Math.min(needs(TOP), Math.round((p.skills[k] + xp * perk(p, "learn")) * 10) / 10);
    const now = levelOf(p.skills[k]);
    if (now <= was) return;
    if (k === "fight") (p.points += now - was), (p.health = Math.min(maxHealth(p), p.health + 5 * (now - was)));
    const got = k === "fight" ? ART_LIST.filter(([, a]) => a.level !== undefined && a.level > was && a.level <= now).map(([id]) => id) : [];
    this.events.push({ type: "level", who: p.id, skill: k, level: now, ...(got.length && { arts: got }) });
  },
  /** 남은 점수로 능력치를 올린다. */
  raise1(this: World, p: Player, k: Stat): void {
    if (p.points < 1 || !(p.stats[k] < MOST_STAT)) return;
    p.points--, p.stats[k]++;
  },
  /** 출하할 때의 값. 함께 있는 사람 가운데 가장 매력 있는 사람이 흥정한다. */
  worth(this: World, k: Item): number {
    return Math.max(1, Math.round(ITEM[k].price * (1 + 0.03 * Math.max(...this.players.map((p) => mod(p.stats.cha))))));
  },
};
