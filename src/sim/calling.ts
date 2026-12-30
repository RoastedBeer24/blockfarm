// 직업과 출신: D&D의 클래스와 배경을 따른다. 새 모험가를 만들 때 고른다 (docs/combat.md 6장).
// 직업은 생명 주사위(체력)와 어울리는 능력치, 특기 하나를 준다. 출신은 능력치 셋 가운데 +2와 +1(또는 셋에 +1씩), 익힌 기술 하나, 시작 재주 하나, 짐을 준다.
// 아직 없는 것(주문, 판정, 내성)은 지금 있는 규칙(불, 추위, 회복, 만들기)에 맞춰 옮겼다. 새 직업이나 출신은 여기에 한 줄이면 된다.
import { type ArtId, suits } from "./arts";
import { type Gain, TOOLS } from "./weapons";
import { type Item, ITEM } from "./items";
import { MOST_STAT, levelOf, needs, type Skill, SKILLS, type Stat, type Stats, statsOf } from "./growth";
import { ELEMENTS, isSpecies, type Kin, SPECIES, type SpeciesId } from "./species";
import type { Player } from "./types";
import type { World } from "./world";

/** 특기와 재주가 바꾸는 값. PLUS에 있는 것은 더하고, 나머지는 곱하는 몫이다. */
export interface Perk {
  /** 무기 피해 (growth.might), 체력이 절반 아래일 때의 무기 피해, 몬스터에게 주는 피해, 뜨거운 무기의 화염 피해 (combat). */
  /** 주문의 세기, 마나가 차는 빠르기 (spells.ts). */
  spell?: number; mana?: number;
  hurt?: number; rage?: number; hunt?: number; fire?: number;
  /** 저절로 차는 체력 (elements.feel)과 다친 뒤 회복이 시작되기까지, 스태미나 회복 (world.step). */
  heal?: number; rest?: number; wind?: number;
  /** 덤불, 작물, 물을 헤칠 때 느려지는 몫, 걷고 뛰는 빠르기 (world.step). */
  wade?: number; pace?: number;
  /** 불에 다치는 몫, 추위에 어는 빠르기, 음식으로 차는 체력, 만드는 시간, 던지고 밀치는 힘, 기술 경험치. */
  burn?: number; chill?: number; feast?: number; craft?: number; fling?: number; learn?: number;
  /** 더하는 것: 약점 피해의 배수, 추가 수확의 확률, 몬스터가 알아채는 거리(칸, 준다), 최대 체력, 몬스터를 쓰러뜨리면 차는 체력. */
  crit?: number; luck?: number; hush?: number; tough?: number; reap?: number;
  /** 종족의 것: 바위를 캐는 위력(곱한다). 밤눈(1, 깊은 것은 2), 빛나는 몸, 한 번 더 오는 추가 수확의 기회, 재료를 아낄 확률, 쓰러질 일을 버티기. */
  mine?: number; night?: number; glow?: number; again?: number; thrift?: number; grit?: number;
}
const PLUS = new Set<keyof Perk>(["crit", "luck", "hush", "tough", "reap", "night", "glow", "again", "thrift", "grit"]);
export interface Calling { name: string; about: string; /** 생명 주사위. */ die: 6 | 8 | 10 | 12; trait: string; effect: string; perk: Perk; /** 곁(AURA)의 동료에게도 미치는 것. */ aura?: Perk; /** 어울리는 능력치 (STATS의 차례). */ stats: number[];
  /** 시작 장비와, 처음부터 아는 스킬. sword가 아니면 롱소드 대신 받는다. */
  gear: Gain[]; art: ArtId }
export const AURA = 6;
export const CLASSES = {
  barbarian: { name: "바바리안", about: "분노를 힘으로 바꾸는 전사", die: 12, trait: "분노", effect: "체력이 절반 아래면 무기 피해 +25%", perk: { rage: 1.25 }, stats: [15, 13, 14, 10, 12, 8], gear: ["greataxe"], art: "sweep" },
  bard: { name: "바드", about: "노래로 동료의 기운을 북돋운다", die: 8, trait: "고취", effect: "스태미나 회복 +20%. 곁의 동료도 +15%", perk: { wind: 1.2 }, aura: { wind: 1.15 }, stats: [8, 14, 12, 13, 10, 15], gear: ["rapier", "harp"], art: "discord" },
  cleric: { name: "클레릭", about: "신의 힘을 빌려 상처를 돌본다", die: 8, trait: "치유의 기도", effect: "저절로 회복하는 체력 두 배. 곁의 동료는 +50%", perk: { heal: 2 }, aura: { heal: 1.5 }, stats: [14, 8, 13, 10, 15, 12], gear: ["mace", "seal", "shield"], art: "sacred" },
  druid: { name: "드루이드", about: "자연과 하나가 되어 살아간다", die: 8, trait: "자연의 걸음", effect: "덤불, 작물, 얕은 물에서 거의 느려지지 않는다", perk: { wade: 0.3 }, stats: [8, 12, 14, 13, 15, 10], gear: ["oak"], art: "thorn" },
  fighter: { name: "파이터", about: "모든 무기를 갈고닦은 싸움꾼", die: 10, trait: "재기의 숨", effect: "다친 뒤 5초가 아니라 2초 만에 회복이 시작된다", perk: { rest: 0.4 }, stats: [15, 14, 13, 8, 10, 12], gear: ["sword", "shield"], art: "pommel" },
  monk: { name: "몽크", about: "몸과 마음을 수련한 무술가", die: 8, trait: "날랜 발", effect: "걷고 뛰는 속도 +10%", perk: { pace: 1.1 }, stats: [12, 15, 13, 10, 14, 8], gear: ["staff"], art: "flurry" },
  paladin: { name: "팔라딘", about: "맹세를 지키는 성스러운 기사", die: 10, trait: "수호의 기운", effect: "무기 피해 +5%. 곁의 동료와 함께 받는 피해 -10%", perk: { hurt: 1.05 }, aura: {}, stats: [15, 10, 13, 8, 12, 14], gear: ["sword", "seal", "shield"], art: "smite" },
  ranger: { name: "레인저", about: "사냥감을 끝까지 쫓는 야생의 추적자", die: 10, trait: "사냥꾼의 눈", effect: "몬스터에게 주는 피해 +15%", perk: { hunt: 1.15 }, stats: [12, 15, 13, 8, 14, 10], gear: ["bow"], art: "longshot" },
  rogue: { name: "로그", about: "빈틈을 노리는 재주꾼", die: 8, trait: "급소 찌르기", effect: "약점 공격 피해 +25%", perk: { crit: 0.25 }, stats: [12, 15, 13, 14, 10, 8], gear: ["dagger"], art: "behind" },
  sorcerer: { name: "소서러", about: "핏줄에 용의 마력이 흐른다", die: 6, trait: "용의 핏줄", effect: "불에 절반만 다치고, 불의 주문과 뜨거운 무기의 화염 피해 +15%", perk: { burn: 0.5, fire: 1.15 }, stats: [10, 13, 14, 8, 12, 15], gear: ["orb"], art: "firebolt" },
  warlock: { name: "워락", about: "이계의 존재와 계약해 힘을 얻었다", die: 8, trait: "계약의 축복", effect: "몬스터를 쓰러뜨리면 체력 12 회복", perk: { reap: 12 }, stats: [8, 14, 13, 12, 10, 15], gear: ["tome"], art: "darkbolt" },
  wizard: { name: "위저드", about: "책으로 원소의 이치를 익힌 학자", die: 6, trait: "비전 연구", effect: "주문 피해 +15%, 마나 회복 +25%", perk: { spell: 1.15, mana: 1.25 }, stats: [8, 12, 13, 15, 14, 10], gear: ["wand"], art: "frostbolt" },
} satisfies Record<string, Calling>;
export type ClassId = keyof typeof CLASSES;
/** 생명 주사위가 바꾸는 최대 체력. 8면이 보통이다. */
const DIE = { 6: -10, 8: 0, 10: 10, 12: 20 };

/** 시작 재주. 여러 출신이 같은 재주를 줄 수 있다. */
export const FEATS = {
  faith: ["마법 입문: 신성", "저절로 회복하는 체력 +25%", { heal: 1.25 }], nature: ["마법 입문: 자연", "추위에 몸이 어는 속도 절반", { chill: 0.5 }], arcane: ["마법 입문: 비전", "마나 회복 +20%", { mana: 1.2 }],
  crafter: ["제작자", "만드는 시간 -20%", { craft: 0.8 }], skilled: ["다재다능", "기술 경험치 +20%", { learn: 1.2 }], alert: ["경계", "몬스터가 1칸 더 가까이 와야 알아챈다", { hush: 1 }], musician: ["연주자", "스태미나 회복 +10%", { wind: 1.1 }],
  tough: ["강골", "최대 체력 +15", { tough: 15 }], healer: ["치료사", "음식으로 회복하는 체력 +25%", { feast: 1.25 }], lucky: ["행운", "추가 수확 확률 +5%", { luck: 0.05 }], brawler: ["선술집 싸움꾼", "던지고 밀치는 힘 +20%", { fling: 1.2 }], savage: ["맹렬한 공격", "무기 피해 +5%", { hurt: 1.05 }],
} satisfies Record<string, [string, string, Perk]>;
export type FeatId = keyof typeof FEATS;
/** 종족과 함께 고르는 것: [이름, 부르는 말, 하는 일]. */
export const giftsOf = (s: SpeciesId): [string, string, string][] => {
  const g = (SPECIES[s] as Kin).gift;
  if (g === "feat") return Object.entries(FEATS).map(([k, [n, t]]) => [k, n, t]);
  if (g === "skill") return SKILLS.map(([k, n]) => [k, n, `${n} 기술을 1레벨 더 높게 시작한다`]);
  return g === "element" ? Object.entries(ELEMENTS).map(([k, [n]]) => [k, n, k === "ice" ? "추위에 몸이 절반 속도로 얼고, 냉기를 뿜는다" : "불에 절반만 다치고, 불을 뿜는다"]) : [];
};
export interface Origin { name: string; about: string; /** 올릴 수 있는 능력치 셋. */ up: [Stat, Stat, Stat]; feat: keyof typeof FEATS; /** 1레벨로 시작하는 기술. */ skill: Skill; /** 가지고 오는 것. */ kit: Partial<Record<Item, number>> }
export const ORIGINS = {
  acolyte: { name: "수행사제", about: "사원에서 기도하며 밭을 돌보았다", up: ["int", "wis", "cha"], feat: "faith", skill: "farm", kit: { lamp: 1 } },
  artisan: { name: "장인", about: "공방에서 손기술을 익혔다", up: ["str", "dex", "int"], feat: "crafter", skill: "gather", kit: { plank: 8, rope: 2 } },
  charlatan: { name: "사기꾼", about: "그럴듯한 말로 여러 신분을 살았다", up: ["dex", "con", "cha"], feat: "skilled", skill: "gather", kit: { rope: 3 } },
  criminal: { name: "범죄자", about: "뒷골목에서 눈에 띄지 않는 법을 배웠다", up: ["dex", "con", "int"], feat: "alert", skill: "fight", kit: { rope: 2, torch: 2 } },
  entertainer: { name: "예능인", about: "장터와 축제를 돌며 무대에 섰다", up: ["str", "dex", "cha"], feat: "musician", skill: "fight", kit: { torch: 4 } },
  farmer: { name: "농부", about: "흙을 일구며 튼튼하게 자랐다", up: ["str", "con", "wis"], feat: "tough", skill: "farm", kit: { compost: 6 } },
  guard: { name: "경비병", about: "성문 위에서 밤을 새웠다", up: ["str", "int", "wis"], feat: "alert", skill: "fight", kit: { torch: 3 } },
  guide: { name: "길잡이", about: "길 없는 들과 숲으로 사람을 이끌었다", up: ["dex", "con", "wis"], feat: "nature", skill: "gather", kit: { campfire: 1, flint: 1 } },
  hermit: { name: "은둔자", about: "외딴 오두막에서 약초를 키웠다", up: ["con", "wis", "cha"], feat: "healer", skill: "farm", kit: { skewer: 4, flint: 1 } },
  merchant: { name: "상인", about: "마차를 끌고 도시를 오갔다", up: ["con", "int", "cha"], feat: "lucky", skill: "gather", kit: { crate: 1, rope: 1 } },
  noble: { name: "귀족", about: "저택에서 예법과 검술을 배웠다", up: ["str", "int", "cha"], feat: "skilled", skill: "fight", kit: { lamp: 1 } },
  sage: { name: "현자", about: "도서관과 약초원에서 세월을 보냈다", up: ["con", "int", "wis"], feat: "arcane", skill: "farm", kit: { coal: 4 } },
  sailor: { name: "선원", about: "거친 바다와 항구의 싸움판을 겪었다", up: ["str", "dex", "wis"], feat: "brawler", skill: "gather", kit: { rope: 4 } },
  scribe: { name: "서기", about: "조용한 방에서 글을 옮겨 적었다", up: ["dex", "int", "wis"], feat: "skilled", skill: "farm", kit: { lamp: 1 } },
  soldier: { name: "병사", about: "전장에서 살아남는 법을 몸으로 익혔다", up: ["str", "dex", "con"], feat: "savage", skill: "fight", kit: { torch: 2, coal: 2 } },
  wayfarer: { name: "방랑자", about: "거리에서 자라 정처 없이 떠돌았다", up: ["dex", "wis", "cha"], feat: "lucky", skill: "gather", kit: { campfire: 1 } },
} satisfies Record<string, Origin>;
export type OriginId = keyof typeof ORIGINS;
/** 출신의 능력치를 나누는 법: [+2, +1]의 자리. 마지막은 셋에 +1씩이다. */
export const SPREADS: [number, number][] = [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [-1, -1]];
/** 고른 것. 비어 있으면 정하지 않았다. spread는 SPREADS의 차례다. */
/** species는 종족, gift는 종족과 함께 고른 것(재주, 기술, 원소)이다. */
export interface Self { calling: ClassId | ""; origin: OriginId | ""; spread: number; species: SpeciesId | ""; gift: string }
export const NOBODY: Self = { calling: "", origin: "", spread: 0, species: "", gift: "" };
export const CLASS_LIST = Object.entries(CLASSES) as [ClassId, Calling][], ORIGIN_LIST = Object.entries(ORIGINS) as [OriginId, Origin][];
export const isClass = (k: unknown): k is ClassId => typeof k === "string" && Object.hasOwn(CLASSES, k);
export const isOrigin = (k: unknown): k is OriginId => typeof k === "string" && Object.hasOwn(ORIGINS, k);
/** 53판의 출신을 가장 가까운 것으로 옮긴다. */
const OLD: Record<string, OriginId> = { woodcutter: "guide", miner: "artisan", smith: "artisan", cook: "hermit", scholar: "sage", drifter: "wayfarer" };
/** 망가지거나 모르는 값은 정하지 않은 것으로 읽는다. */
export const selfOf = (q?: { calling?: unknown; origin?: unknown; spread?: unknown; species?: unknown; gift?: unknown } | null): Self => {
  const o = typeof q?.origin === "string" ? OLD[q.origin] ?? q.origin : "";
  const species = isSpecies(q?.species) ? q.species : "", gifts = species ? giftsOf(species) : [];
  return { species, gift: gifts.find(([k]) => k === q?.gift)?.[0] ?? gifts[0]?.[0] ?? "", calling: isClass(q?.calling) ? q.calling : "", origin: isOrigin(o) ? o : "", spread: typeof q?.spread === "number" && SPREADS[q.spread] ? q.spread : 0 };
};
/** 직업의 특기, 출신의 재주, 종족의 특성을 합친 몫. */
export function perk(p: Partial<Self>, k: keyof Perk): number {
  let out = PLUS.has(k) ? 0 : 1;
  const put = (q?: Perk): void => { const v = q?.[k]; if (v !== undefined) out = PLUS.has(k) ? out + v : out * v; };
  if (p.calling) put(CLASSES[p.calling].perk);
  const feat = p.origin ? ORIGINS[p.origin].feat : "";
  if (feat) put(FEATS[feat][2]);
  if (p.species) {
    const kin: Kin = SPECIES[p.species], g = p.gift ?? "";
    put(kin.perk);
    // 같은 재주를 두 번 가질 수는 없다
    if (kin.gift === "feat" && g in FEATS && g !== feat) put(FEATS[g as FeatId][2]);
    if (kin.gift === "element") put(ELEMENTS[g]?.[1]);
  }
  return out;
}
/** 최대 체력에 더하는 몫: 생명 주사위와 강골. */
export const sturdy = (p: Partial<Self>): number => (p.calling ? DIE[CLASSES[p.calling].die] : 0) + perk(p, "tough");
/** 출신이 더하는 능력치. */
export function bonus(q: Self): Partial<Stats> {
  if (!q.origin) return {};
  const up = ORIGINS[q.origin].up, [a, b] = SPREADS[q.spread] ?? SPREADS[0];
  return a < 0 ? Object.fromEntries(up.map((k) => [k, 1])) : { [up[a]]: 2, [up[b]]: 1 };
}
export const natural = (c: ClassId | ""): Stats => statsOf(CLASSES[c || "fighter"].stats);
/** 새 모험가에게 직업과 출신을 준다: 능력치, 처음 기술, 짐. */
export function settleSelf(p: Player, self: Self, stats: Stats, kit = true): void {
  // 이미 받은 것은 다시 받지 않는다 (종족만 나중에 고를 때)
  const fresh = !p.origin && !!self.origin, born = !p.species && !!self.species;
  Object.assign(p, self), (p.stats = { ...stats });
  const learn = (): void => { if (born && (SPECIES[self.species as SpeciesId] as Kin).gift === "skill") { const k = self.gift as Skill; p.skills[k] = Math.max(p.skills[k], needs(levelOf(p.skills[k]) + 1)); } };
  if (!fresh) return learn();
  const o: Origin = ORIGINS[self.origin as OriginId];
  for (const [k, n] of Object.entries(bonus(self)) as [Stat, number][]) p.stats[k] = Math.min(MOST_STAT, p.stats[k] + n);
  p.skills[o.skill] = Math.max(p.skills[o.skill], needs(1));
  learn();
  if (kit) for (const [k, n] of Object.entries(o.kit) as [Item, number][]) if (k in ITEM) p.bag[k] += n;
}
export const callings = {
  /** 직업의 시작 장비를 준다. keep이면 쓰던 롱소드를 그대로 둔다 (예전 저장). */
  outfit(this: World, p: Player, keep: boolean): void {
    if (p.outfitted || !p.calling) return;
    const c: Calling = CLASSES[p.calling], arms = c.gear.filter((k) => k !== "sword" && !p.own?.includes(k));
    (p.outfitted = true), (p.own = [...(p.own ?? []), ...arms]);
    if (c.gear.includes("shield")) (p.shield = true), (p.board = 100);
    if (c.gear.includes("bow")) p.bag.arrow += 20;
    if (!(p.taught ??= []).includes(c.art)) p.taught.push(c.art);
    // 처음 아는 것은 맞는 장비의 첫 칸에 끼워져 있다
    for (const k of c.gear) if (k !== "shield" && suits(c.art, k) && !p.sets[k].includes(c.art)) { const at = p.sets[k].indexOf(""); if (at >= 0) p.sets[k][at] = c.art; }
    if (keep || c.gear.includes("sword")) return;
    p.unarmed = true;
    this.equip(p, TOOLS.findIndex((w) => w.arm === c.gear[0]));
  },
  /** 제 몫에, 곁에 있는 동료의 기운을 곱한다. 같은 직업이 여럿이어도 한 번만 친다. */
  blessed(this: World, p: Player, k: keyof Perk): number {
    let best = 1;
    for (const q of this.players) if (q !== p && !q.down && q.calling && Math.hypot(q.x - p.x, q.z - p.z) < AURA) best = Math.max(best, (CLASSES[q.calling] as Calling).aura?.[k] ?? 1);
    return perk(p, k) * best;
  },
  /** 받는 피해의 몫. 팔라딘과 그 곁에 있으면 준다. */
  guarded(this: World, p: Player): number {
    return ((p.ward ?? 0) > 0 ? 0.6 : 1) * (this.players.some((q) => !q.down && q.calling === "paladin" && Math.hypot(q.x - p.x, q.z - p.z) < AURA) ? 0.9 : 1);
  },
};
export const skillName = (k: Skill): string => SKILLS.find(([q]) => q === k)![1];
