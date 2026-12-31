// 온도: 하늘의 온도(계절, 시각, 날씨)에 둘레의 것(불, 물, 얼음)을 더한다. 마르고 얼고 녹는 빠르기와 사람의 추위를 정한다 (docs/climate.md).
// 숫자는 모두 이 파일에 있다. 온도는 그때그때 셈하고 저장하지 않는다.
import { perk } from "./calling";
import { weigh } from "./liquid";
import { chill } from "./matter";
import { dateOf, seasonOf, type Sort, weatherOf, type Weather } from "./season";
import type { Player } from "./types";
import type { World } from "./world";

/** 계절마다 새벽 5시와 오후 2시의 온도. */
const SKY: [number, number][] = [[6, 17], [20, 30], [7, 18], [-8, 1]];
/** 계절 안에서 첫날과 마지막 날이 이만큼 다르다. */
const DRIFT = [8, 2, -8, 0];
/** 날씨가 바꾸는 온도. */
const WEIGH: Record<Sort, number> = { sun: 0, rain: -4, storm: -5, wind: -3, heat: 8, snow: -3, blizzard: -8 };
/** 불 곁의 따뜻함과 얼음 곁의 차가움. */
const HEARTH = 20, BLAZE = 25, TORCH = 6, FROST = -10, FLOE = -3, REACH = 3.2;
/** 이 온도부터 춥거나 덥다. scorch는 물 준 밭이 마르고 마른 것에 불이 쉽게 붙는 더위다. */
export const COLD = 0, HOT = 31, SCORCH = 34;
/** 시험장처럼 계절이 없는 땅의 온도. */
const MILD = 17;

/** 날마다 조금씩 다른 몫 (-3..3). 같은 농장의 같은 날은 언제나 같다. */
const whim = (luck: number, day: number): number => {
  const h = Math.imul((luck ^ 0x51ed27) + day * 7919, 0x2c1b3c6d);
  return ((((h ^ (h >>> 13)) >>> 0) % 601) - 300) / 100;
};
/** 날씨를 빼고 셈한 그날의 가장 낮은 온도와 높은 온도. */
const bare = (luck: number, day: number): [number, number] => {
  const s = seasonOf(day), add = DRIFT[s] * ((dateOf(day) - 1) / 27 - 0.5) + whim(luck, day) * (s === 1 ? 0.6 : 1);
  return [SKY[s][0] + add, SKY[s][1] + add];
};
/** 그날의 날씨. 봄가을에도 몹시 추운 날이면 비 대신 눈이 온다. */
export function skyOf(luck: number, day: number): Weather {
  const q = weatherOf(luck, day), [lo, hi] = bare(luck, day);
  return q.kind === "rain" && (lo + hi) / 2 + WEIGH.rain < 4 ? { ...q, kind: "snow" } : q;
}
/** 그날의 가장 낮은 온도와 높은 온도. 우편함과 달력에 적는다. */
export function rangeOf(luck: number, day: number, kind = skyOf(luck, day).kind): [number, number] {
  const [lo, hi] = bare(luck, day);
  return [Math.round(lo + WEIGH[kind] * 0.6), Math.round(hi + WEIGH[kind])];
}
/** 하루의 오르내림 (0..1). 새벽 5시에 가장 춥고 오후 2시에 가장 덥다. */
const swing = (clock: number): number => {
  const m = clock < 300 ? clock + 1440 : clock;
  return m <= 840 ? 0.5 - 0.5 * Math.cos((Math.PI * (m - 300)) / 540) : 0.5 + 0.5 * Math.cos((Math.PI * (m - 840)) / 900);
};
export const climate = {
  /** 하늘의 온도. */
  air(this: World): number {
    if (!this.seasons) return MILD;
    const [lo, hi] = bare(this.luck, this.day), k = this.today().kind;
    const f = this.force(k), t = lo + (hi - lo) * swing(this.clock) + WEIGH[k] * f, on = Math.min(1, f * 5);
    // 비가 오는 동안에는 얼지 않고, 눈이 오는 동안에는 녹을 만큼 따뜻하지 않다
    if ((k === "rain" || k === "storm") && t < 1) return t + (1 - t) * on;
    if ((k === "snow" || k === "blizzard") && t > 2) return t + (2 - t) * on;
    return t;
  },
  /** 그 자리의 온도: 가장 가까운 불 하나와, 물과 얼음의 몫을 더한다. */
  warmth(this: World, x: number, z: number, y = 0): number {
    // 집 안은 한겨울에도 한여름에도 지낼 만하다
    const sky = this.roofed(x) ? Math.max(18, Math.min(24, this.air())) : this.air();
    let hot = 0, cool = 0;
    const near = (d: number, much: number, ox: number, oz: number) => {
      if (d >= REACH) return 0;
      const k = Math.min(1, (REACH - d) / (REACH - 0.7));
      return much * k * (this.walls.between(x, z, ox, oz, y + 0.8) ? 0.3 : 1);
    };
    for (const b of this.solid) {
      if (b.gone > 0 || Math.abs(b.y - y) > 2.5 || Math.abs(b.x - x) > 5 || Math.abs(b.z - z) > 5) continue;
      if (b.state.burn > 0) hot = Math.max(hot, near(Math.hypot(b.x - x, b.z - z) - b.r, b.kind === "torch" ? TORCH : b.fire ? HEARTH : BLAZE, b.x, b.z));
      if (b.gem === "frost") cool = Math.min(cool, near(Math.hypot(b.x - x, b.z - z) - b.r, FROST, b.x, b.z));
    }
    if (hot < BLAZE) for (const f of this.flames) if (f.r > 0.35 && Math.abs(f.x - x) < 6 && Math.abs(f.z - z) < 6 && !this.solid.some((b) => b.state.burn > 0 && Math.abs(b.x - f.x) + Math.abs(b.z - f.z) < 0.01)) hot = Math.max(hot, near(Math.hypot(f.x - x, f.z - z) - f.r, BLAZE, f.x, f.z));
    for (const q of this.puddles) if (q.ice! > 0 && q.r > 0.5 && !q.pond && Math.hypot(q.x - x, q.z - z) < q.r + 0.8) cool = Math.min(cool, FLOE);
    // 물가는 한여름에 시원하고 겨울 밤에 덜 춥다
    if (this.pond && this.pond.edge(x, z) < 1.5) cool += sky > 24 ? -2 : sky < 0 && this.ice < 0.5 ? 1 : 0;
    return sky + hot + cool;
  },
  /** 온도가 하는 일. 1초에 두 번. */
  weatherAll(this: World, dt: number): void {
    const sky = this.air();
    // 웅덩이: 0도 아래에서는 얇은 것부터 얼고, 따뜻하면 녹는다
    for (const q of this.puddles) {
      if (q.spring || q.liquid === "oil") continue;
      if (sky >= 12 && !(q.ice! > 0)) continue;
      const t = this.warmth(q.x, q.z, q.y ?? 0);
      if (t < COLD) {
        if (q.ice! > 0) q.ice = Math.max(q.ice!, 14);
        else if ((q.cold = (q.cold ?? 0) + dt * (0.12 + (0.0075 * -t + 0.004) / Math.max(0.6, weigh(q.r)))) >= 1) (q.cold = 0), (q.ice = 14), (q.vx = q.vz = 0), this.events.push({ type: "freeze", x: q.x, y: q.y ?? 0, z: q.z });
      } else if (q.ice! > 0 && t > 5) q.ice = Math.max(0.01, q.ice! - dt * (t - 5) * 0.12);
    }
    // 그릇의 물도 언다. 따뜻한 데로 옮기면 녹는다
    for (const b of [...this.solid, ...this.pipes()]) {
      if (b.gone > 0 || !b.fill || b.fill.liquid === "oil" || b.fill.kg < 0.3 || (sky >= 12 && !(b.state.ice! > 0))) continue;
      const t = this.warmth(b.x, b.z, b.y);
      if (t < -1 && b.state.burn <= 0) {
        if (b.state.ice! > 0) b.state.ice = Math.max(b.state.ice!, 12);
        else if (this.dice() < (dt * 0.006 * -t) / Math.max(1, b.fill.kg / 4)) {
          const c = chill(b.state, 12);
          if (c) this.events.push({ type: "change", what: "body", id: b.id, change: c });
          if (b.fix) this.busy.add(b);
        }
      } else if (t > 5 && b.state.ice! > 0) b.fix && this.busy.add(b), b.state.ice = Math.max(0.01, b.state.ice! - dt * (t - 5) * 0.1);
    }
    // 쌓인 눈은 따뜻하면 줄고, 불 곁에서 녹아 고인다
    if (this.snow > 0) {
      if (sky > 2) this.snow = Math.max(seasonOf(this.day) === 3 ? 0.3 : 0, this.snow - dt * 0.0005 * (sky - 2));
      if (this.snow > 0.3) for (const b of this.solid) if (b.fire && b.kind === "campfire" && b.gone <= 0 && !b.by && b.state.burn > 0 && this.dice() < dt * 0.06 && this.puddles.filter((q) => !q.spring && Math.hypot(q.x - b.x, q.z - b.z) < 2.6).length < 4) {
        const a = this.dice() * 6.28;
        this.spill(b.x + Math.cos(a) * (b.r + 0.85), b.z + Math.sin(a) * (b.r + 0.85), 0.3, "water", 0, 0, 0);
      }
    }
    for (const p of this.players) this.shiver(p, this.warmth(p.x, p.z, p.y), dt);
  },
  /** 사람의 추위(0..1)와 더위. 체력은 줄지 않고, 스태미나가 차는 빠르기만 달라진다. */
  shiver(this: World, p: Player, t: number, dt: number): void {
    p.feels = t;
    p.snug = Math.max(0, p.snug - dt);
    // 추운 날 불 곁에서 쬐면 떠난 뒤에도 한동안 따뜻하다
    if (t > COLD && this.air() < COLD && p.feels - this.air() > 8) p.snug = Math.max(p.snug, Math.min(60, p.snug + dt * 7));
    // 추운 데서는 젖은 몸이 더디 마른다
    if (p.state.wet > 0 && t < 12) p.state.wet += dt * (t < COLD ? 0.6 : 0.35);
    if (t < COLD && p.snug <= 0) p.cold = Math.min(1, p.cold + dt * (0.006 + -t * 0.0016) * (p.state.wet > 0 ? 2.5 : 1) * perk(p, "chill"));
    else p.cold = Math.max(0, p.cold - dt * (0.01 + Math.max(0, t) * 0.008));
    if (p.cold >= 0.5 && !p.numb) (p.numb = true), this.events.push({ type: "feel", who: p.id, what: "cold" });
    if (p.cold < 0.25) p.numb = false;
    const hot = t >= HOT && p.state.wet <= 0;
    if (hot && !p.sweat) this.events.push({ type: "feel", who: p.id, what: "hot" });
    p.sweat = hot;
    // 달군 날은 추운 데서 빨리 식는다
    if (t < COLD && p.blade.hot > 0) p.blade.hot = Math.max(0.01, p.blade.hot - dt * 0.8);
  },
  /** 스태미나가 차는 빠르기. */
  pant(p: Player): number {
    return (1 - 0.4 * Math.max(0, p.cold - 0.2) / 0.8) * (p.sweat ? 0.75 : 1);
  },
  /** 고인 물이 앞으로 어떻게 되는가. 살피기에 보인다. */
  fate(this: World, q: { x: number; z: number; r: number; y?: number; ice?: number }): string {
    const t = this.warmth(q.x, q.z, q.y ?? 0);
    if (q.ice! > 0) return t < COLD ? "미끄럽다. 추워서 녹지 않는다" : "미끄럽다. 천천히 녹고 있다";
    return t < COLD ? "가장자리부터 얼고 있다" : this.drying(t, q.x) <= 0 ? (this.rainAt(q.x, q.z) > 0.1 ? "비가 와서 마르지 않는다" : "추워서 마르지 않는다") : this.drying(t, q.x) > 1.5 ? "더워서 빨리 마른다" : this.drying(t, q.x) < 0.7 ? "서늘해서 천천히 마른다" : "조금씩 마른다";
  },
};
