// 종족: 능력치는 출신이 맡고, 종족은 타고난 특성 하나와 직접 쓰는 힘 하나까지를 준다 (docs/species.md).
// 새 종족은 SPECIES에 한 줄이면 되고, 겉모습은 looks.ts의 KIN에 적는다. 새 힘은 POWERS와 invoke에 적는다.
import { type Perk, perk } from "./calling";
import { maxHealth } from "./growth";
import { NATURE } from "./matter";
import { away, type Body, dirOf, type Input, level, type Player, TICK, turnTo, yawOf } from "./types";
import { fair } from "./creatures";
import type { World } from "./world";

export type Power = "faerie" | "spark" | "heal" | "breath";
/** 직접 쓰는 힘: 하루에 쓰는 수, 동작의 길이와 결과가 나는 때, 닿는 거리와 너비(라디안). */
export const POWERS: Record<Power, { name: string; about: string; uses: number; time: number; at: number; reach: number; arc: number }> = {
  faerie: { name: "요정 불", about: "앞의 몬스터에 12초 동안 빛을 붙인다. 빛이 붙으면 약점 피해를 더 받는다", uses: 3, time: 0.62, at: 0.26, reach: 6, arc: 1.7 },
  spark: { name: "불꽃", about: "가리킨 곳으로 불씨를 던진다. 마른 것에 불이 붙는다", uses: 5, time: 0.5, at: 0.22, reach: 6, arc: 0.24 },
  heal: { name: "치유의 손", about: "곁의 동료나 자신의 체력을 40 회복한다. 쓰러진 동료도 일으킨다", uses: 3, time: 0.7, at: 0.3, reach: 2, arc: 2.4 },
  breath: { name: "숨결", about: "앞으로 불이나 냉기를 뿜는다", uses: 3, time: 0.86, at: 0.28, reach: 3.4, arc: 1 },
};
export interface Kin { name: string; about: string; /** 늘 있는 특성. */ traits: string[]; perk: Perk; power?: Power; /** 함께 고르는 것: 재주, 기술, 원소. */ gift?: "feat" | "skill" | "element" }
const NIGHT = "밤눈: 밤에 더 밝게 본다";
export const SPECIES = {
  human: { name: "인간", about: "어디서나 뿌리내리는 가장 흔한 사람들", traits: ["폭넓은 재능: 시작 재주를 하나 더 고른다"], perk: {}, gift: "feat" },
  elf: { name: "엘프", about: "오래 살며 숲의 소리를 듣는 사람들", traits: [NIGHT, "가벼운 발: 몬스터가 1칸 더 가까이 와야 알아챈다"], perk: { night: 1, hush: 1 } },
  halfelf: { name: "하프엘프", about: "두 세계에서 자라 무엇이든 빨리 배운다", traits: [NIGHT, "재빠른 배움: 고른 기술 하나를 1레벨 더 높게 시작한다"], perk: { night: 1 }, gift: "skill" },
  drow: { name: "드로우", about: "땅속 깊은 도시에서 온 어둠의 엘프", traits: ["깊은 밤눈: 밤에도 낮처럼 본다"], perk: { night: 2 }, power: "faerie" },
  dwarf: { name: "드워프", about: "산 밑에서 돌과 쇠를 다루어 온 사람들", traits: [NIGHT, "단단한 몸: 최대 체력 +10", "돌을 아는 손: 바위를 캐는 위력 +20%"], perk: { night: 1, tough: 10, mine: 1.2 } },
  halfling: { name: "하플링", about: "작고 느긋하며 운이 따르는 사람들", traits: ["타고난 운: 추가 수확에 실패하면 한 번 더 기회가 있다"], perk: { again: 1 } },
  gnome: { name: "노움", about: "작은 손으로 별난 물건을 만들어 낸다", traits: [NIGHT, "아끼는 손: 만들 때 20% 확률로 재료 하나를 아낀다"], perk: { night: 1, thrift: 0.2 } },
  halforc: { name: "하프오크", about: "쉽게 쓰러지지 않는 강인한 사람들", traits: [NIGHT, "끈질김: 하루에 한 번, 쓰러지는 대신 체력 1로 버틴다"], perk: { night: 1, grit: 1 } },
  tiefling: { name: "티플링", about: "먼 조상의 뿔과 불을 물려받았다", traits: [NIGHT, "불의 피: 불에 절반만 다친다"], perk: { night: 1, burn: 0.5 }, power: "spark" },
  aasimar: { name: "아시마르", about: "하늘의 빛을 조금 나누어 가졌다", traits: ["빛나는 몸: 밤에 둘레를 은은하게 밝힌다"], perk: { glow: 1 }, power: "heal" },
  dragonkin: { name: "용인", about: "사람의 모습에 용의 뿔과 꼬리를 지녔다", traits: ["용의 비늘: 고른 원소를 절반만 받는다"], perk: {}, power: "breath", gift: "element" },
} satisfies Record<string, Kin>;
export type SpeciesId = keyof typeof SPECIES;
export const SPECIES_LIST = Object.entries(SPECIES) as [SpeciesId, Kin][];
export const isSpecies = (k: unknown): k is SpeciesId => typeof k === "string" && Object.hasOwn(SPECIES, k);
export const kinOf = (p: { species?: SpeciesId | "" }): Kin | null => (p.species ? SPECIES[p.species] : null);
export const ELEMENTS: Record<string, [string, Perk]> = { fire: ["불", { burn: 0.5 }], ice: ["냉기", { chill: 0.5 }] };
/** 오늘 남은 힘. */
export const left = (p: Player): number => { const k = kinOf(p)?.power; return k ? POWERS[k].uses - (p.used ?? 0) : 0; };
const LIT = 12;
/** 빛이 붙어 있는가. */
export const isLit = (w: World, b: Body): boolean => (b.life?.lit ?? 0) > w.n * TICK;
/** 숨결이 지나는 세 자리: 떨어진 거리와 너비. */
const PUFFS = [[0.95, 0.5], [1.85, 0.72], [2.8, 0.95]] as const;

export const powers = {
  /** 힘을 쓰기 시작한다. */
  invoke(this: World, p: Player, i: Input): boolean {
    const k = kinOf(p)?.power;
    p.want.power = 0;
    if (!k) return false;
    const no = (need: string): boolean => (this.events.push({ type: "lack", who: p.id, need }), false);
    if (left(p) <= 0) return no("오늘은 힘을 다 썼다. 자고 나면 다시 찬다");
    const face = i.aim ?? p.yaw;
    if (k === "faerie" && !this.glimpse(p, face).length) return no("빛을 붙일 몬스터가 앞에 없다");
    if (k === "heal" && !this.patient(p)) return no("다친 사람이 곁에 없다");
    this.begin(p, "power");
    p.yaw = face;
    [p.dx, p.dz] = dirOf(p.yaw);
    p.far = Math.min(POWERS[k].reach, Math.max(0.8, i.far ?? POWERS[k].reach));
    this.events.push({ type: "power", who: p.id, power: k, ice: p.gift === "ice" });
    return true;
  },
  /** 앞에 보이는 몬스터. */
  glimpse(this: World, p: Player, yaw: number): Body[] {
    const { reach, arc } = POWERS.faerie;
    return this.solid.filter((b) => fair(b) && b.gone <= 0 && !b.by && Math.hypot(b.x - p.x, b.z - p.z) < reach + b.r && Math.abs(turnTo(yaw, yawOf(b.x - p.x, b.z - p.z))) < arc / 2 && !this.walls.between(p.x, p.z, b.x, b.z, p.y + 0.9, 0, b.r));
  },
  /** 손이 닿는 사람 가운데 가장 급한 사람. 모두 멀쩡하면 없다. */
  patient(this: World, p: Player): Player | null {
    const near = this.players.filter((q) => (q === p || (Math.hypot(q.x - p.x, q.z - p.z) < POWERS.heal.reach && Math.abs(q.y - p.y) < 1)) && !q.bed && q.health < maxHealth(q) - 0.5);
    return near.sort((a, b) => Number(!!b.down) - Number(!!a.down) || a.health / maxHealth(a) - b.health / maxHealth(b) || a.id - b.id)[0] ?? null;
  },
  /** 힘을 쓰는 동안. */
  wielding(this: World, p: Player): void {
    const k = kinOf(p)!.power!, q = POWERS[k], now = (at: number) => p.t >= at && p.t < at + TICK;
    // 결과가 날 때 하나를 쓴다. 그 전에 끊기면 줄지 않는다
    if (now(q.at)) p.used = (p.used ?? 0) + 1;
    if (k === "breath") PUFFS.forEach(([far, r], n) => { if (now(q.at + n * 0.09)) this.puff(p, far, r, n); });
    else if (!now(q.at)) return;
    else if (k === "faerie") for (const b of this.glimpse(p, p.yaw)) (b.life!.lit = this.n * TICK + LIT), this.events.push({ type: "lit", target: b.id });
    else if (k === "spark") this.ember(p);
    else {
      const o = this.patient(p);
      if (!o) return;
      const was = o.health;
      if (o.down) (o.down = false), (o.state = { ...o.state, burn: 0 }), (o.mercy = 2);
      o.health = Math.min(maxHealth(o), o.health + 40);
      this.events.push({ type: "mend", who: p.id, target: o.id, amount: Math.round(o.health - was) });
    }
  },
  /** 숨결 한 덩이. 벽 너머로는 가지 않는다. */
  puff(this: World, p: Player, far: number, r: number, n: number, heat = 0): void {
    const x = p.x + p.dx * far, z = p.z + p.dz * far, ice = !heat && p.gift === "ice";
    if (this.walls.between(p.x, p.z, x, z, p.y + 0.9)) return;
    this.events.push({ type: "puff", x, y: p.y, z, r, ice });
    ice ? this.frost(x, z, r, p.id) : this.scald(x, z, r, p.y);
    for (const b of this.solid) if (b.life && b.gone <= 0 && !b.by && !p.struck.includes(b.id) && Math.abs(b.y - p.y) < 1.2 && away(b, x, z) < r + b.r) {
      p.struck.push(b.id);
      if (this.spare(b, p.x, p.z)) continue;
      const amount = Math.max(1, Math.round((heat ? perk(p, "hunt") : 1) * (ice ? 9 : (heat || 16) * this.guardOf(b).fire)));
      this.events.push({ type: "scorch", target: b.id, amount }), this.damage(b, amount);
      if (b.gone <= 0) this.stagger(b, 0.4, p);
    }
    if (n === 2) this.noise(x, z);
  },
  /** 둘레에 불을 옮긴다: 풀과 잎은 바로 붙고, 나무로 된 것은 데워진다. 얼음은 녹고 기름은 타오른다. */
  scald(this: World, x: number, z: number, r: number, y: number): void {
    const near = (b: Body) => b.gone <= 0 && !b.by && b.y < y + 1.6 && b.y + b.h > y - 0.3 && Math.hypot(b.x - x, b.z - z) < r + b.r && (r < 1 || !this.walls.between(x, z, b.x, b.z, y + 0.9, 0, b.r));
    for (const b of [...this.solid, ...this.around(x, z, 2)]) {
      if (!near(b)) continue;
      if (b.state.wet > 0) b.state.wet = Math.max(0, b.state.wet - 3);
      else if (b.kind === "grass" || b.mat === "leaf") this.kindle(b);
      else if (NATURE[b.mat].ignite) this.feed(b, 1.3), (b.state.fed = 1.5);
    }
    for (const q of this.puddles) if (level(q, y) && Math.hypot(q.x - x, q.z - z) < q.r + r) {
      if (q.liquid === "oil") q.burn! > 0 || this.flare(q);
      else if (q.ice! > 0 && !q.pond) q.ice = 0.01;
    }
  },
  /** 불씨가 날아가 처음 닿는 곳에 떨어진다. */
  ember(this: World, p: Player): void {
    const [fx, fz] = [p.dx, p.dz], x0 = p.x, z0 = p.z, high = p.y + 0.75;
    let d = 0.45, hit: Body | null = null;
    for (; d < p.far && !hit; d += 0.12) {
      const x = x0 + fx * d, z = z0 + fz * d;
      if (this.walls.between(x0, z0, x, z, high)) break;
      hit = [...this.solid, ...this.around(x, z, 1)].find((b) => b.gone <= 0 && !b.by && b.kind !== "grass" && !(b.fix && b.h < 0.5) && b.y < high && b.y + b.h > high - 0.35 && away(b, x, z) < b.r + 0.06) ?? null;
    }
    const x = x0 + fx * d, z = z0 + fz * d;
    this.events.push({ type: "ember", x: x0 + fx * 0.4, y: high, z: z0 + fz * 0.4, x1: x, y1: hit ? high : this.walls.land(x, z) + 0.05, z1: z });
    if (hit?.life && !this.spare(hit, p.x, p.z)) {
      const amount = Math.max(1, Math.round(11 * this.guardOf(hit).fire));
      this.events.push({ type: "scorch", target: hit.id, amount }), this.damage(hit, amount);
      if (hit.gone <= 0) this.feed(hit, 0.8);
    }
    this.scald(x, z, 0.32, hit ? p.y : this.walls.land(x, z));
  },
  /** 쓰러질 일을 하루에 한 번 버틴다. */
  endure(this: World, p: Player): boolean {
    if (p.gritted || !kinOf(p)?.perk.grit) return false;
    (p.gritted = true), (p.health = 1), (p.mercy = 2), (p.state.burn = 0), (p.hurtT = 0);
    this.events.push({ type: "endure", who: p.id });
    return true;
  },
};
/** 하룻밤이 지나면 힘이 다시 찬다. */
export const refreshed = (p: Player): void => void ((p.used = 0), (p.gritted = false));
