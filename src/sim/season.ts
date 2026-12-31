// 계절과 날씨: 달력, 하루하루의 날씨 뽑기, 비와 번개와 바람과 눈이 하는 일, 언 연못. World에 붙는 함수들이다 (docs/seasons.md).
import { lastOf } from "./elements";
import { woodOf } from "./woods";
import { SCORCH, skyOf } from "./climate";
import { calm, soak } from "./matter";
import { fed } from "./crops";
import { CROPS, isCrop } from "./items";
import { DEEP, WADE } from "./pond";
import { BREEZE } from "./stuff";
import { flies, substance } from "./heft";
import { type Body, nameOf, type Player, TICK } from "./types";
import type { World } from "./world";

export const SEASONS = ["봄", "여름", "가을", "겨울"], LONG = 28, WINTER = 3;
export const seasonOf = (day: number): number => Math.floor((day - 1) / LONG) % 4;
export const dateOf = (day: number): number => ((day - 1) % LONG) + 1;
export const yearOf = (day: number): number => Math.floor((day - 1) / (LONG * 4)) + 1;
/** "여름 5일". 첫해가 지나면 햇수를 앞에 적는다. */
export const dateName = (day: number): string => `${yearOf(day) > 1 ? `${yearOf(day)}년째 ` : ""}${SEASONS[seasonOf(day)]} ${dateOf(day)}일`;

export type Sort = "sun" | "rain" | "storm" | "wind" | "heat" | "snow" | "blizzard";
export const WEATHER: Record<Sort, string> = { sun: "맑음", rain: "비", storm: "뇌우", wind: "센 바람", heat: "무더위", snow: "눈", blizzard: "눈보라" };
/** 계절마다 그 날씨가 나올 몫(%). 맑음은 나머지다. */
export const ODDS: Partial<Record<Sort, number>>[] = [{ rain: 27, wind: 15 }, { rain: 16, storm: 14, heat: 10 }, { rain: 20, storm: 3, wind: 25 }, { snow: 38, blizzard: 12 }];
/** 하루의 날씨: 무엇이, 몇 분부터 몇 분까지. */
export interface Weather { kind: Sort; from: number; to: number }
/** 농장의 수와 날짜에서 나오는 0..1의 수. 몇 번을 물어도 같다. */
function roll(luck: number, day: number, k: number): number {
  let h = Math.imul(luck ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(day + k * 7919, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d), (h = Math.imul(h ^ (h >>> 12), 0x297a2d39));
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const wetDay = (k: Sort) => k === "rain" || k === "storm";
/**
 * 그날의 날씨. 계절의 첫날부터 차례로 뽑으며 치우침을 고른다: 첫날은 맑고, 궂은 날은 3일까지만 이어지고,
 * 7일 넘게 비가 없으면 비가 온다 (겨울은 빼고).
 */
export function weatherOf(luck: number, day: number): Weather {
  const s = seasonOf(day), first = day - dateOf(day) + 1;
  let kind: Sort = "sun", rough = 0, dry = 0;
  for (let d = first; d <= day; d++) {
    kind = "sun";
    if (d > first) {
      let v = roll(luck, d, 1) * 100;
      for (const [k, n] of Object.entries(ODDS[s]) as [Sort, number][]) {
        if (v < n) { kind = k; break; }
        v -= n;
      }
      if (kind !== "sun" && rough >= 3) kind = "sun";
      else if (s !== WINTER && dry >= 7 && !wetDay(kind) && rough < 3) kind = "rain";
    }
    (rough = kind === "sun" ? 0 : rough + 1), (dry = wetDay(kind) ? 0 : dry + 1);
  }
  // 비와 눈은 오전, 오후, 종일 가운데 하나로 온다
  if (kind === "sun" || kind === "heat" || kind === "wind") return { kind, from: 0, to: 1600 };
  const part = roll(luck, day, 2), soft = roll(luck, day, 3) * 120;
  return part < 0.3 ? { kind, from: 0, to: 780 + soft } : part < 0.62 ? { kind, from: 780 + soft, to: 1600 } : { kind, from: 0, to: 1600 };
}
/** 사람의 몸무게를 견디는 얼음의 두께 (0..1). */
export const BEAR = 0.34;
export interface Hole { x: number; z: number; r: number; /** 뚫린 정도. 1이면 물이 드러난다. */ k: number }

export const season = {
  /** 오늘의 날씨. 시험하려고 정해 둔 것이 있으면 그것이다. */
  today(this: World): Weather {
    if (!this.seasons) return { kind: "sun", from: 0, to: 1600 };
    if (this.forced) return { kind: this.forced, from: 0, to: 1600 };
    if (this.sky?.day !== this.day || this.sky.luck !== this.luck) this.sky = { day: this.day, luck: this.luck, w: skyOf(this.luck, this.day) };
    return this.sky.w;
  },
  /** 그 날씨가 지금 얼마나 센가 (0..1). 시작과 끝은 서서히 바뀐다. */
  force(this: World, ...kinds: Sort[]): number {
    const q = this.today();
    return kinds.includes(q.kind) ? Math.max(0, Math.min(1, (this.clock - q.from) / 25, (q.to - this.clock) / 25)) : 0;
  },
  /** 그 자리에 내리는 비의 세기. 지붕 밑은 0이다. */
  rainAt(this: World, x: number, z?: number): number {
    return this.roofed(x) || (z !== undefined && this.pouring > 0 && this.housed(x, z)) ? 0 : this.pouring;
  },
  /** 하늘이 하는 일. 1초에 열 번. */
  skies(this: World, dt: number): void {
    if (!this.seasons) return;
    const rain = this.force("rain", "storm"), snow = this.force("snow", "blizzard");
    this.pouring = rain;
    // 비가 그친 뒤에도 풀과 나무와 울타리는 한동안 젖어 있다
    this.damp = rain > 0.25 ? 12 : Math.max(0, this.damp - dt);
    if (rain > 0.2) this.rainfall(rain, dt);
    if (snow > 0) this.snow = Math.min(1, this.snow + snow * dt * (this.force("blizzard") ? 0.006 : 0.0035));
    if (this.force("storm") > 0.5 && (this.thunder -= dt) <= 0) (this.thunder = 14 + this.dice() * 26), this.lightning();
    if (this.force("wind") > 0.5 && (this.gust -= dt) <= 0) (this.gust = 6 + this.dice() * 7), this.blowAway();
    if (this.n % 30 === 0) this.weatherAll(0.5);
    // 몹시 더우면 한낮이 지나 물 준 밭이 마른다
    if (this.clock >= 840 && this.clock < 1080 && this.air() >= SCORCH - 1 && this.parched !== this.day) {
      this.parched = this.day;
      if (this.plots.some((b) => b.moist && !fed(b.bed) && !this.mulchOf(b))) this.events.push({ type: "parched" });
      for (const b of this.plots) if (!fed(b.bed) && !this.mulchOf(b)) b.moist = false;
    }
  },
  rainfall(this: World, k: number, dt: number): void {
    for (const b of this.plots) (b.moist = true), (b.kept = false);
    this.catchRain(dt * k * 0.05);
    const out = (b: Body) => {
      // 가는 불은 금세, 집의 불은 한참 만에 꺼진다. 번개 맞은 나무는 절반쯤이 끝까지 타서 숯이 된다
      const last = b.mat === "tree" ? 90 : b.r > 1 ? 30 : b.kind === "grass" || b.mat === "leaf" ? 1.6 : b.fire ? 6 : 9;
      if (b.state.burn <= 0 || this.dice() > (dt / last) * k) return;
      const was = b.state.burn, c = soak(b.state, 8);
      if (b.fix || b.fire) b.fuel = was;
      if (c) this.events.push({ type: "change", what: "body", id: b.id, change: c });
    };
    for (const b of this.solid) if (b.gone <= 0 && !this.roofed(b.x) && !this.housed(b.x, b.z)) {
      // 들고 있는 횃불도 비를 맞으면 꺼진다
      out(b);
      // 비를 맞은 것은 젖어, 그친 뒤에도 한동안 불이 붙지 않는다
      if (b.state.burn <= 0 && b.state.wet < 9 && b.kind !== "bit") (b.state.wet = 12), (b.state.hot = 0);
      // 빈 그릇과 물그릇에는 빗물이 고인다
      if (b.cap && b.fill && !b.lying && !(b.state.ice! > 0) && b.fill.kg < b.cap && (b.fill.kg < 0.05 || b.fill.liquid === "water")) this.fillTo(b, Math.min(b.cap, b.fill.kg + dt * k * 0.06 * (b.r / 0.3)), "water");
    }
    for (const b of [...this.busy]) out(b);
    for (const p of this.players) if (!p.bed && !this.roofed(p.x) && !this.housed(p.x, p.z)) {
      if (p.state.burn > 0 || p.blade.hot > 0 || p.blade.burn > 0) {
        const c = soak(p.state, 5), h = p.blade.hot > 0 || p.blade.burn > 0 ? soak(p.blade, 3) : null;
        if (c) this.events.push({ type: "change", what: "player", id: p.id, change: c });
        if (h) this.events.push({ type: "change", what: "blade", id: p.id, change: h });
      }
      p.state.wet = Math.max(p.state.wet, 4);
      // 사람 둘레의 낮은 데에 물이 고인다
      if (this.dice() < dt * 0.35 * k && this.puddles.filter((q) => !q.spring).length < 16) {
        const a = this.dice() * 6.28, d = 2 + this.dice() * 9, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (x > 1 && z > 1 && x < this.span[0] - 1 && z < this.span[1] - 1 && !this.walls.land(x, z) && !this.walls.solid(x, z, 0.3) && !this.housed(x, z, 0.4) && !(this.pond && this.pond.edge(x, z) < 0.8) && !this.plotAt(x, z)) this.spill(x, z, 0.35 + this.dice() * 0.4, "water");
      }
    }
  },
  /** 번개가 나무에 떨어진다. 약하면 불이 붙고, 강하면 그 자리에서 쪼개진다. */
  lightning(this: World): void {
    const trees = this.bodies.filter((b) => b.mat === "tree" && b.fix && b.gone <= 0 && !b.stump), t = this.dice() < 0.75 ? trees[Math.floor(this.dice() * trees.length)] : undefined;
    if (!t) return void this.events.push({ type: "lightning", ...this.somewhere(), target: -1, strong: false });
    const strong = this.dice() < 0.35, { x, y, z } = t;
    this.events.push({ type: "lightning", x, z, target: t.id, strong });
    this.noise(x, z);
    if (!strong) {
      if (t.burnt) return;
      (t.state = { ...calm(), burn: lastOf(t) }), this.busy.add(t);
      return void this.events.push({ type: "change", what: "body", id: t.id, change: "ignite" });
    }
    this.cutdown(t);
    for (const k of [-1, 1]) this.layLog(x + k * 0.6, z + 0.5, y, woodOf(t.fix!.name), this.dice() * 6.28, k, 0.4);
    for (const k of ["coal", "coal"] as const) this.drop(k, x, z, y + 0.8);
  },
  /** 번개가 떨어질 아무 데: 농장이거나, 마을에 나가 있는 사람 둘레다. */
  somewhere(this: World): { x: number; z: number } {
    const p = this.players[Math.floor(this.dice() * this.players.length)], away = !!p && p.x > this.wide + 9 && !this.roofed(p.x);
    return away ? { x: p.x + (this.dice() - 0.5) * 30, z: p.z + (this.dice() - 0.5) * 30 } : { x: this.dice() * this.wide, z: this.dice() * this.deep };
  },
  /** 돌풍에 가벼운 것이 밀린다. */
  blowAway(this: World): void {
    this.events.push({ type: "gust" });
    // 떨어진 깃털과 섬유는 떠올라 날려 간다
    for (const l of this.loot) if (!this.roofed(l.x) && !this.housed(l.x, l.z) && l.t < 1e8 && l.t > 1 && flies(...substance(l.kind)) < 1) { const v = 1.6 + this.dice() * 1.4; (l.vx = BREEZE[0] * v), (l.vz = BREEZE[1] * v), (l.vy = 2.6); }
    for (const b of this.solid) if (b.gone <= 0 && !this.roofed(b.x) && !this.housed(b.x, b.z) && !b.by && !b.fixed && !b.life && b.mass < 4 && b.kind !== "torch") this.kick(b, BREEZE[0], BREEZE[1], 1.6 + this.dice() * 1.2, 0);
  },
  /** 밤사이 하늘이 한 일. 날짜가 바뀐 뒤에 부른다. */
  turn(this: World): void {
    if (!this.seasons) return;
    const s = seasonOf(this.day), was = this.sky?.w.kind ?? "sun", date = dateOf(this.day), cold = was === "snow" || was === "blizzard";
    this.holes = [];
    (this.thunder = 5), (this.gust = 3);
    if (s === WINTER) {
      this.ice = date === 1 ? 0.16 : Math.min(1, this.ice + (cold ? 0.1 : 0.07));
      this.snow = Math.max(0.45, this.snow - (cold ? 0 : 0.06));
    } else (this.ice = 0), (this.snow = 0);
    for (const b of this.plots) if (b.gone <= 0 && !b.dead && isCrop(nameOf(b)) && !this.grows(nameOf(b)) && b.bed !== "pot") {
      const c = CROPS[nameOf(b) as keyof typeof CROPS];
      // 해마다 나는 것은 열매만 지고 포기는 남는다
      if (c.year) b.grown = Math.min(b.grown ?? 1, 1 - (c.again ?? 1) / c.days);
      else {
        (b.dead = true), (b.giant = false), (b.h = c.h);
        if (b.fix!.thicket) Object.assign(b.fix!.thicket, { r: c.r, slow: c.slow, h: c.h });
      }
      b.state = calm();
    }
    // 바람이 불고 난 아침에는 치웠던 자리에 나뭇가지가 새로 떨어져 있다
    if (was === "wind") {
      const gone = this.bodies.filter((b) => b.gone > 0 && b.fix?.name === "branch" && !this.plotAt(b.x, b.z) && !this.built(b.x, b.z, b.r) && !this.solid.some((o) => o.gone <= 0 && Math.hypot(o.x - b.x, o.z - b.z) < o.r + b.r + 0.1));
      for (let i = 0; i < 4 && gone.length; i++) this.restore(gone.splice(Math.floor(this.dice() * gone.length), 1)[0]);
      for (const t of this.bodies.filter((b) => b.mat === "tree" && b.gone <= 0 && !b.stump && !b.burnt)) if (this.dice() < 0.2) this.drop("stick", t.x + 0.6, t.z + 0.6, 0.4);
    }
  },
  /** 그 작물이 이 철에 자라는가. */
  grows(this: World, crop: string): boolean {
    return !this.seasons || !isCrop(crop) || CROPS[crop].when.includes(seasonOf(this.day));
  },
  /** 철이 아닐 때 하는 말. */
  offSeason(this: World, crop: keyof typeof CROPS): string {
    return `지금은 자라지 않는다. ${CROPS[crop].when.map((s) => SEASONS[s]).join(", ")}에 심는다`;
  },
  /** 시험: 계절을 바로 옮긴다. 겨울이면 한겨울의 얼음과 눈으로 시작한다. */
  leap(this: World, s: number): void {
    this.day = (yearOf(this.day) - 1) * LONG * 4 + s * LONG + dateOf(this.day);
    this.sky = null;
    this.turn();
    if (s === WINTER) this.ice = Math.min(1, 0.16 + dateOf(this.day) * 0.075);
  },

  /** 시험: 심은 것을 모두 다 키운다. */
  ripen(this: World): void {
    for (const b of this.plots) if (b.gone <= 0 && !b.dead && (b.bed === "pot" || this.grows(nameOf(b)))) b.grown = 1;
  },
  /** 시험: 이 계절의 씨앗과 심는 자리를 가방에 넣는다. */
  gift(this: World): void {
    const p = this.players[0];
    for (const c of Object.values(CROPS)) if (this.grows(c.item)) p.bag[c.seed] += c.big ? 9 : 2;
    for (const k of ["paddy", "log", "pot"] as const) p.bag[k] += 12;
  },

  // ---- 언 연못
  /** 그 자리의 얼음 두께. 물가는 두껍고 가운데는 얇다. 구멍이 난 데는 0이다. */
  frozen(this: World, x: number, z: number): number {
    if (!this.pond || this.ice <= 0) return 0;
    if (this.holes.some((h) => h.k >= 1 && Math.hypot(h.x - x, h.z - z) < h.r)) return 0;
    return this.ice * (1.3 - 0.7 * Math.min(1, this.pond.bed(x, z) / DEEP));
  },
  /** 얼음이 그 무게(kg)를 받치는가. extra는 뛰거나 내려앉을 때의 몫이다. */
  bears(this: World, x: number, z: number, load: number, extra = 0): boolean {
    return this.frozen(x, z) >= BEAR * (0.3 + 0.7 * Math.min(1, load / 60)) + Math.max(0, load - 60) * 0.004 + extra;
  },
  /** 사람이 얼음 위에 서 있는가. */
  onIce(this: World, p: Player): boolean {
    return !!this.pond && this.ice > 0 && this.pond.edge(p.x, p.z) < -0.1 && this.bears(p.x, p.z, 60);
  },
  /** 얼음 위의 걸음: 얇으면 금 가는 소리가 나고, 더 얇으면 깨져 빠진다. */
  skate(this: World, p: Player, landed = 0): void {
    if (!this.pond || this.ice <= 0 || p.air || p.down) return;
    const e = -this.pond.edge(p.x, p.z);
    if (e < 0.25 || this.holes.some((h) => h.k >= 1 && Math.hypot(h.x - p.x, h.z - p.z) < h.r)) return;
    const load = 60 + (p.hold >= 0 ? this.bodies[p.hold].mass : 0) + (p.tow && p.tow.id >= 0 ? this.bodies[p.tow.id].mass * 0.5 : 0), extra = landed + (p.speed > 4 ? 0.05 : 0);
    if (!this.bears(p.x, p.z, load, extra)) {
      const deep = e > WADE - 0.1;
      this.holes.push({ x: p.x, z: p.z, r: deep ? 0.85 : 0.5, k: 1 });
      this.events.push({ type: "crack", x: p.x, z: p.z, who: p.id, deep });
      p.state = { ...p.state, burn: 0, wet: 12 };
      if (deep) (p.health = Math.max(1, p.health - 8)), (p.hurtT = 0), (p.act = "none"), (p.move = null), this.events.push({ type: "hurt", who: p.id, amount: 8 });
    } else if (p.speed > 0.5 && this.n % 45 === 0 && !this.bears(p.x, p.z, load, extra + 0.14)) this.events.push({ type: "creak", x: p.x, z: p.z, who: p.id });
  },
  /** 곡괭이로 얼음에 구멍을 낸다. 두꺼울수록 여러 번 친다. */
  chip(this: World, p: Player, x: number, z: number): void {
    if (!this.pond || this.pond.edge(x, z) > -0.2) return;
    const t = this.frozen(x, z);
    if (t <= 0) return;
    let h = this.holes.find((q) => q.k < 1 && Math.hypot(q.x - x, q.z - z) < 0.6);
    if (!h) this.holes.push((h = { x, z, r: 0.55, k: 0 }));
    h.k = Math.min(1, h.k + 0.36 / Math.max(0.2, t));
    this.events.push({ type: "chip", x: h.x, z: h.z, who: p.id, open: h.k >= 1 });
  },
  /** 손이 닿는 데에 드러난 물이 있는가. */
  open(this: World, x: number, z: number): boolean {
    if (!this.pond || this.ice <= 0) return true;
    return this.holes.some((h) => h.k >= 1 && Math.hypot(h.x - x, h.z - z) < h.r + 0.9);
  },
};
/** 한 사람이 못에 빠졌을 때 한 순간에 물가로 나아가는 거리. */
export const SWIM = 1.6 * TICK;
