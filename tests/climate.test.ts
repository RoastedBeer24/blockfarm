import { describe, expect, it } from "vitest";
import { COLD, HOT, rangeOf, SCORCH, skyOf } from "../src/sim/climate";
import { weigh } from "../src/sim/liquid";
import { LONG, seasonOf, weatherOf } from "../src/sim/season";
import { calm } from "../src/sim/matter";
import { maxStamina } from "../src/sim/growth";
import { IDLE, World } from "../src/sim/world";

const make = (season = 0, clock = 600, date = 14) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], seasons: true }); w.join(1, 20, 20), (w.luck = 7), (w.day = season * LONG + date), (w.forced = "sun"), (w.clock = clock), (w.flowing = false); return w; };
const run = (w: World, s: number, f?: (n: number) => void) => { for (let n = 0; n < s * 60; n++) f?.(n), w.tick(new Map([[1, IDLE]])); };
const loose = (w: World) => w.puddles.filter((q) => !q.spring);
const kg = (w: World) => loose(w).reduce((a, q) => a + weigh(q.r), 0);

describe("하늘의 온도", () => {
  it("계절답고, 새벽이 가장 춥고 한낮이 가장 덥다", () => {
    const at = (s: number, c: number) => { let sum = 0; for (let d = 1; d <= 28; d++) sum += make(s, c, d).air(); return sum / 28; };
    for (const [s, lo, hi] of [[0, 6, 17], [1, 20, 30], [2, 7, 18], [3, -8, 1]]) {
      expect(Math.abs(at(s, 360) - lo), `${s} 새벽`).toBeLessThan(2.5), expect(Math.abs(at(s, 840) - hi), `${s} 한낮`).toBeLessThan(1.5);
      expect(at(s, 1500)).toBeLessThan(at(s, 1080));
    }
  });
  it("한순간에 뛰지 않는다", () => {
    const w = make(1);
    w.forced = "storm";
    w.clock = 360;
    let was = w.air();
    for (w.clock = 361; w.clock < 1560; w.clock++) expect(Math.abs(w.air() - was)).toBeLessThan(0.4), (was = w.air());
  });
  it("무더위에만 밭이 마르고, 보통 여름날은 마르지 않는다", () => {
    for (let luck = 1; luck < 30; luck++) for (let d = 29; d <= 56; d++) {
      expect(rangeOf(luck, d, "sun")[1]).toBeLessThan(SCORCH);
      expect(rangeOf(luck, d, "heat")[1]).toBeGreaterThanOrEqual(SCORCH - 1);
    }
  });
  it("늦가을이나 이른 봄의 추운 날에는 비 대신 눈이 오고, 여름에는 오지 않는다", () => {
    let snow = 0;
    for (let luck = 1; luck < 200; luck++) for (let d = 1; d <= 84; d++) if (weatherOf(luck, d).kind === "rain" && skyOf(luck, d).kind === "snow") snow++, expect(seasonOf(d)).not.toBe(1);
    expect(snow).toBeGreaterThan(10);
  });
});
describe("자리의 온도", () => {
  it("불에 가까울수록 따뜻하고, 벽 너머로는 덜 간다", () => {
    const w = make(3), f = w.build("campfire", 20, 20);
    f.state.burn = 500;
    const t = [0.9, 1.8, 2.8, 5].map((d) => w.warmth(20 + d, 20));
    expect(t[0]).toBeGreaterThan(t[1]), expect(t[1]).toBeGreaterThan(t[2]), expect(t[2]).toBeGreaterThan(t[3]);
    expect(t[0] - w.air()).toBeGreaterThan(15), expect(t[3]).toBeCloseTo(w.air(), 5);
  });
});
describe("얼고 녹기", () => {
  it("겨울 아침의 웅덩이는 얼고, 얇은 것이 먼저 언다. 불 곁은 얼지 않는다", () => {
    const w = make(3, 400);
    w.build("campfire", 30, 30).state.burn = 9999;
    w.spill(10, 10, 0.5, "water"), w.spill(20, 10, 10, "water"), w.spill(31.2, 30, 0.5, "water");
    const first: Record<string, number> = {};
    run(w, 60, (n) => { for (const q of loose(w)) if (q.ice! > 0) first[q.x < 15 ? "thin" : q.x < 27 ? "deep" : "fire"] ??= n; });
    expect(first.thin).toBeLessThan(first.deep), expect(first.fire).toBeUndefined();
  });
  it("언 웅덩이는 추운 동안 그대로 있고, 봄이면 녹아 물이 된다", () => {
    const w = make(3, 400);
    w.spill(10, 10, 2, "water"), run(w, 60);
    const m = kg(w);
    run(w, 60), expect(loose(w).every((q) => q.ice! > 0)).toBe(true), expect(kg(w)).toBeCloseTo(m, 3);
    (w.day = 14), (w.clock = 840), run(w, 25);
    expect(loose(w).some((q) => !(q.ice! > 0))).toBe(true);
  });
  it("그릇의 물은 겨울 밤에 얼고, 불 곁에 두면 녹는다. 기름은 얼지 않는다", () => {
    const w = make(3, 1500), a = w.build("pail", 10, 10), b = w.build("pail", 14, 10);
    w.fillTo(a, 6, "water"), w.fillTo(b, 6, "oil"), run(w, 90);
    expect([a.state.ice! > 0, b.state.ice! > 0]).toEqual([true, false]);
    w.build("campfire", 11, 10).state.burn = 9999;
    run(w, 40), expect(a.state.ice ?? 0).toBeLessThanOrEqual(0);
  });
  it("더울수록 빨리 마르고, 비가 오면 마르지 않는다", () => {
    const left = (s: number, forced: "sun" | "heat" | "rain") => { const w = make(s, 840); w.forced = forced; w.spill(5, 5, 6, "water"); const q = new Set(loose(w)); run(w, 40); return loose(w).filter((k) => q.has(k)).reduce((a, k) => a + weigh(k.r), 0); };
    expect(left(1, "heat")).toBeLessThan(left(0, "sun")), expect(left(0, "sun")).toBeLessThan(5.5), expect(left(0, "rain")).toBeGreaterThan(5.8);
  });
});
describe("사람", () => {
  it("추위는 스태미나만 더디게 하고 체력은 줄지 않는다. 불 곁에서 녹는다", () => {
    const w = make(3, 400), p = w.me;
    run(w, 120), expect(p.cold).toBeGreaterThan(0.5), expect(p.health).toBe(100);
    const gain = (cold: number) => { (p.stamina = 10), (p.rest = 0), (p.cold = cold); run(w, 1); return p.stamina - 10; };
    expect(gain(1)).toBeLessThan(gain(0) * 0.75);
    p.cold = 1, (w.build("campfire", 21, 20).state.burn = 9999), run(w, 20), expect(p.cold).toBeLessThan(0.2);
  });
  it("젖어 있으면 빨리 언다. 구운 음식을 먹으면 한동안 추위를 타지 않는다", () => {
    const chilled = (f: (w: World) => void) => { const w = make(3, 400); f(w), run(w, 20); return w.me.cold; };
    expect(chilled((w) => (w.me.state = { ...calm(), wet: 60 }))).toBeGreaterThan(chilled(() => {}) * 1.8);
    expect(chilled((w) => (w.me.snug = 100))).toBe(0);
  });
  it("무더위에는 땀이 나고, 젖으면 식는다", () => {
    const w = make(1, 840), p = w.me;
    w.forced = "heat", run(w, 1), expect(p.feels).toBeGreaterThan(HOT), expect(p.sweat).toBe(true);
    p.state.wet = 20, run(w, 1), expect(p.sweat).toBe(false);
  });
  it("계절이 없는 땅에서는 아무 일도 없다", () => {
    const w = new World({ w: 40, h: 40, high: () => false, blocks: [] }), p = w.join(1, 20, 20);
    run(w, 5), expect([p.cold, p.sweat, w.air() > COLD]).toEqual([0, false, true]), expect(p.stamina).toBe(maxStamina(p));
  });
});
