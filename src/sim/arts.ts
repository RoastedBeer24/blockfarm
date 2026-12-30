// 무기 스킬: 배워서 맞는 장비에 끼운다 (docs/gear.md 3-2). 새 스킬은 ARTS에 한 줄, 동작은 rig.ts, 그림은 ui.ts에 더한다.
// 숫자는 롱소드로 쓸 때의 것이고, 다른 장비에 끼우면 그 장비의 무게와 위력과 길이를 따른다.
import { levelOf } from "./growth";
import type { Player } from "./types";
import { type Arm, type Blow, BREEDS, type BreedId, breedOf, type Gain, heft, TOOLS } from "./weapons";
import type { World } from "./world";

export type ArtId = "pommel" | "spin" | "dash" | "sweep" | "rise" | "leap" | "crush" | "hook" | "parry" | "flurry" | "behind" | "retreat" | "quake" | "trip" | "bash" | "longshot" | "fan" | "fireshot";
export interface Art {
  name: string; /** 단추에 적는 짧은 이름. */ short: string; about: string;
  /** 끼울 수 있는 무기 분류. */
  fits: BreedId[];
  /** 배우는 길: 처음부터 알거나(0), 그 전투 레벨에서 배운다. 비우면 다른 길(NPC 등)로만 배운다. */
  level?: number;
  /** 방패를 함께 들어야 쓴다. */
  shield?: boolean;
  /** 무기의 위력과 길이를 따르지 않는다 (방패나 화살이 치는 것). */
  plain?: boolean;
  blow: Omit<Blow, "clip">;
}
export const ARTS: Record<ArtId, Art> = {
  pommel: { name: "폼멜 타격", short: "폼멜", about: "칼자루 끝으로 짧게 쳐서 1.3초 굳힌다", fits: ["straight"], level: 0, blow: { kind: "blunt", power: 13, cost: 14, time: 0.58, from: 0.18, to: 0.27, free: 0.4, reach: 1.2, arc: 1.3, step: 0.5, stop: 0.09, push: 0.8, stun: 1.3 } },
  spin: { name: "회전 베기", short: "회전", about: "둘레를 한 바퀴 벤다", fits: ["straight", "axe", "greataxe", "sickle", "staff"], level: 1, blow: { kind: "slash", power: 15, cost: 26, time: 0.92, from: 0.26, to: 0.52, free: 0.74, reach: 1.95, arc: 7, step: 0.5, stop: 0.05, push: 1.6 } },
  dash: { name: "돌진 찌르기", short: "돌진", about: "앞으로 3칸 파고들어 찌른다. 약점을 노린다", fits: ["straight", "thrust", "dagger"], level: 2, blow: { kind: "pierce", precise: true, power: 18, cost: 20, time: 0.86, from: 0.24, to: 0.44, free: 0.66, reach: 1.9, arc: 0.6, step: 3, stop: 0.1, push: 1.2 } },
  sweep: { name: "휩쓸기", short: "휩쓸기", about: "앞을 넓게 후려 여럿을 밀어낸다", fits: ["axe", "greataxe", "mace", "staff"], level: 2, blow: { kind: "slash", power: 13, cost: 20, time: 0.94, from: 0.36, to: 0.52, free: 0.72, reach: 2.05, arc: 3.5, step: 0.5, stop: 0.07, push: 3.4, stun: 0.4 } },
  rise: { name: "올려 베기", short: "올려", about: "맞은 것을 띄운다. 무거울수록 덜 뜬다", fits: ["straight", "axe", "greataxe"], level: 3, blow: { kind: "slash", power: 14, cost: 18, time: 0.84, from: 0.3, to: 0.42, free: 0.62, reach: 1.8, arc: 1.6, step: 0.5, stop: 0.09, push: 0.5, stun: 0.9, up: 6.4 } },
  leap: { name: "뛰어 찍기", short: "뛰어", about: "앞으로 뛰어올라 내리찍는다. 둘레가 비틀거린다", fits: ["axe", "greataxe", "mace"], level: 4, blow: { kind: "slash", power: 22, cost: 24, time: 1, from: 0.46, to: 0.54, free: 0.8, reach: 1.5, arc: 7, step: 2, stop: 0.12, push: 1.6, stun: 0.8, slam: true } },
  crush: { name: "힘껏 내려치기", short: "내려", about: "모았다가 크게 쪼갠다. 언 것을 깬다", fits: ["straight", "axe", "greataxe", "mace"], level: 5, blow: { kind: "slash", power: 32, cost: 30, time: 1.25, from: 0.66, to: 0.76, free: 1.02, reach: 1.85, arc: 0.9, step: 0.6, stop: 0.16, push: 1.6, stun: 0.6, crack: true } },
  hook: { name: "걸어 당기기", short: "당기기", about: "날로 걸어 앞으로 끌어온다", fits: ["axe", "greataxe", "sickle"], level: 6, blow: { kind: "blunt", power: 8, cost: 16, time: 0.86, from: 0.3, to: 0.42, free: 0.62, reach: 2.6, arc: 0.9, step: 0.1, stop: 0.06, push: 0, stun: 0.9, pull: true } },
  parry: { name: "받아치기", short: "받아", about: "잠깐 막고, 그 사이 맞으면 되받아 벤다", fits: ["straight", "thrust", "dagger"], level: 6, blow: { kind: "slash", power: 24, cost: 16, time: 1, from: 0.58, to: 0.7, free: 0.86, reach: 2, arc: 2.6, step: 0.5, stop: 0.12, push: 1.6, stun: 1.2, guard: [0.05, 0.5] } },
  flurry: { name: "몰아치기", short: "몰아", about: "좌우로 세 번 잇달아 벤다", fits: ["straight", "axe", "sickle", "dagger", "staff"], level: 7, blow: { kind: "slash", power: 9, cost: 28, time: 1.3, from: 0.24, to: 0.98, free: 1.06, reach: 1.8, arc: 2.4, step: 1.4, stop: 0.04, push: 0.4, stun: 0.3, waves: [0.52, 0.8] } },
  bash: { name: "방패 치기", short: "방패", about: "방패로 후려쳐 크게 밀어내고 굳힌다. 방패를 들어야 한다", fits: ["straight", "axe", "mace", "dagger", "thrust", "sickle"], level: 2, shield: true, plain: true, blow: { kind: "blunt", power: 12, cost: 18, time: 0.72, from: 0.24, to: 0.34, free: 0.52, reach: 1.3, arc: 1.8, step: 0.8, stop: 0.1, push: 3, stun: 1.4 } },
  behind: { name: "뒤로 돌아 찌르기", short: "뒤로", about: "몬스터를 끼고 돌아 등 뒤를 찌른다. 뒤에서 찌르면 치명타다", fits: ["dagger"], level: 3, blow: { kind: "pierce", precise: true, power: 20, cost: 24, time: 0.95, from: 0.45, to: 0.55, free: 0.78, reach: 1.7, arc: 1, step: 0.5, stop: 0.12, push: 0.6, stun: 0.5, behind: true } },
  retreat: { name: "찌르고 물러나기", short: "물러", about: "찌르고 곧바로 뒤로 2칸 물러난다", fits: ["thrust"], level: 3, blow: { kind: "pierce", precise: true, power: 16, cost: 18, time: 0.9, from: 0.26, to: 0.36, free: 0.72, reach: 2.3, arc: 0.5, step: 0.9, stop: 0.08, push: 0.8, stun: 0.4, back: 2 } },
  trip: { name: "걸어 넘기기", short: "걸기", about: "낮게 쓸어 앞의 것들을 넘어뜨린다", fits: ["staff"], level: 3, blow: { kind: "blunt", power: 8, cost: 18, time: 0.86, from: 0.32, to: 0.46, free: 0.64, reach: 2.2, arc: 2.6, step: 0.3, stop: 0.06, push: 0.3, stun: 1.7, up: 3 } },
  quake: { name: "땅 울리기", short: "울림", about: "땅을 내리쳐 둘레를 모두 굳히고 띄운다", fits: ["mace"], level: 6, blow: { kind: "blunt", power: 10, cost: 30, time: 1.15, from: 0.54, to: 0.62, free: 0.9, reach: 3, arc: 7, step: 0.2, stop: 0.14, push: 1, stun: 1.4, up: 3, slam: true } },
  longshot: { name: "꿰뚫는 화살", short: "꿰뚫기", about: "한 줄로 선 것들을 넷까지 꿰뚫는다", fits: ["bow"], level: 2, plain: true, blow: { kind: "pierce", precise: true, power: 24, cost: 24, time: 1.1, from: 0.6, to: 0.64, free: 0.9, reach: 9, arc: 0.3, step: 0, stop: 0, push: 1, shot: { n: 1, pass: 3 } } },
  fireshot: { name: "불화살", short: "불화살", about: "화살촉에 불을 붙여 쏜다. 닿은 곳에 불이 옮는다", fits: ["bow"], level: 4, plain: true, blow: { kind: "pierce", precise: true, power: 16, cost: 22, time: 1.1, from: 0.6, to: 0.64, free: 0.9, reach: 9, arc: 0.3, step: 0, stop: 0, push: 0.6, shot: { n: 1, fire: true } } },
  fan: { name: "세 갈래 화살", short: "세 갈래", about: "화살 3개를 부채꼴로 한 번에 쏜다", fits: ["bow"], level: 5, plain: true, blow: { kind: "pierce", precise: true, power: 15, cost: 26, time: 1.1, from: 0.6, to: 0.64, free: 0.9, reach: 9, arc: 0.8, step: 0, stop: 0, push: 0.6, shot: { n: 3 } } },
};
export const ART_LIST = Object.entries(ARTS) as [ArtId, Art][];
/** 그 무기에 끼울 수 있는 스킬인가. */
export const suits = (id: ArtId, arm: Arm): boolean => ARTS[id].fits.includes(breedOf(arm));
export const isArt = (k: unknown): k is ArtId => typeof k === "string" && Object.hasOwn(ARTS, k);
export type Sets = Record<Arm, (ArtId | "")[]>;
/** 처음에 끼워져 있는 것. 롱소드는 폼멜 타격 하나, 나머지는 없다. */
export const freshSets = (): Sets => Object.fromEntries(TOOLS.flatMap((w) => (w.arm ? [[w.arm, [w.arm === "sword" ? "pommel" : "", "", ""]]] : []))) as Sets;

/** 그 장비로 쓸 때의 움직임. 베는 스킬도 철퇴로 쓰면 타격이 된다. 한 번 셈해 두고 늘 같은 것을 준다. 온몸을 쓰는 것이라, 낫처럼 가벼운 날도 몸이 도는 것보다 빨라지지는 않는다. */
const FORGED = new Map<string, Blow>();
export function blowOf(id: ArtId, tool: number): Blow {
  const key = `${tool}${id}`, w = TOOLS[tool];
  let b = FORGED.get(key);
  if (!b) {
    const q = ARTS[id].blow, own = ARTS[id].plain, k = own ? 1 : w.blows[0].power / TOOLS[0].blows[0].power, far = own ? 1 : w.blows[0].reach / TOOLS[0].blows[0].reach;
    FORGED.set(key, (b = heft({ ...q, kind: q.kind === "slash" && w.blows.every((b) => b.kind !== "slash") ? w.blows[0].kind : q.kind, power: Math.round(q.power * k), reach: q.reach * far, clip: id, art: id, name: ARTS[id].name }, Math.max(1.1, w.mass))));
  }
  return b;
}
/** 배운 스킬인가. 레벨로 배우는 것은 따로 적지 않고 전투 레벨에서 바로 셈한다. */
export const knows = (p: Pick<Player, "skills" | "taught">, id: ArtId): boolean => { const n = ARTS[id].level; return (n !== undefined && levelOf(p.skills.fight) >= n) || !!p.taught?.includes(id); };
/** 지금 든 장비에 끼운 것. 스킬 칸이 없는 도구면 비어 있다. */
export const setOf = (p: Pick<Player, "weapon" | "sets">): (ArtId | "")[] => (p.weapon.arm ? p.sets[p.weapon.arm] : []);
/** 지금 든 장비의 몇 번째 칸의 움직임. */
export const artAt = (p: Player, i: number): Blow | null => { const id = setOf(p)[i]; return id && (!ARTS[id].shield || shielded(p)) ? blowOf(id, p.tool) : null; };
/** 지금 왼손에 방패가 있는가. 두 손으로 드는 무기와는 함께 들지 못한다. */
export const shielded = (p: Pick<Player, "shield" | "weapon">): boolean => !!p.shield && !!p.weapon.breed && BREEDS[p.weapon.breed].hands === 1;
/** 저장에서 읽는다. 모르는 것, 맞지 않는 것, 겹친 것은 비운다. */
export function readSets(q: unknown): Sets {
  const out = freshSets(), from = (q ?? {}) as Partial<Record<Arm, unknown[]>>;
  for (const arm of Object.keys(out) as Arm[]) if (Array.isArray(from[arm])) out[arm] = [0, 1, 2].map((i) => { const k = from[arm]![i]; return isArt(k) && suits(k, arm) && from[arm]!.indexOf(k) === i ? k : ""; });
  return out;
}
export interface Fit { arm: Arm; at: number; art: ArtId | ""; /** 스킬이 아니라 방패를 들거나 내린다. */ shield?: boolean }
export const arts = {
  /** 스킬을 끼우거나 뺀다. 같은 장비의 다른 칸에 있던 것이면 두 칸을 바꾼다. */
  fitArt(this: World, p: Player, q: Fit): boolean {
    if (q.shield !== undefined) return (p.shield = q.shield && !!p.own?.includes("shield")), true;
    const set = p.sets[q.arm];
    if (!set || !(q.at in set)) return false;
    if (q.art && !(isArt(q.art) && suits(q.art, q.arm) && knows(p, q.art))) return false;
    const was = q.art ? set.indexOf(q.art) : -1;
    if (was >= 0) set[was] = set[q.at];
    set[q.at] = q.art;
    return true;
  },
  /** 시험: 레벨과 상관없이 모두 배운다. 완성할 때 뺀다. */
  teachAll(this: World): void {
    this.players[0].taught = ART_LIST.map(([k]) => k);
  },
  /** 시험: 무기를 모두 받는다. 방패와 화살도 준다. 얻는 길을 만들면 뺀다. */
  giveArms(this: World): void {
    this.players[0].own = TOOLS.flatMap((w) => (w.arm ? [w.arm as Gain] : [])).concat("shield");
    this.players[0].shield = true, this.players[0].bag.arrow += 20;
  },
};
