// 계절과 날씨 (docs/seasons.md).
import { describe, expect, it } from "vitest";
import { Pond } from "../src/sim/pond";
import { dateName, dateOf, ODDS, seasonOf, type Sort, weatherOf } from "../src/sim/season";
import { IDLE, World } from "../src/sim/world";

const land = (day = 1, forced: Sort | null = null) => {
  const tree = { p: [[9.7, 9.7], [10.3, 9.7], [10.3, 10.3], [9.7, 10.3]] as [number, number][], lo: 0, hi: 3 };
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [tree], seasons: true, pond: new Pond([{ x: 28, z: 28, r: 4 }]) });
  w.join(1, 20, 20), w.addFixture(10, 10, 0, 0.3, 3, "tree", 150, { name: "tree-0", blocks: [tree], stump: true });
  (w.day = day), (w.forced = forced), (w.clock = 600);
  return w;
};
const run = (w: World, sec: number, f = {}) => { const seen: string[] = []; for (let i = 0; i < sec * 60; i++) w.tick(new Map([[1, { ...IDLE, ...f }]])), seen.push(...w.events.map((e) => e.type)); return seen; };
describe("달력과 날씨", () => {
  it("계절은 28일씩이고 네 계절이 1년이다", () => {
    expect([1, 28, 29, 56, 57, 85, 112, 113].map(seasonOf)).toEqual([0, 0, 1, 1, 2, 3, 3, 0]);
    expect([dateOf(28), dateOf(29), dateName(33), dateName(117)]).toEqual([28, 1, "여름 5일", "2년째 봄 5일"]);
  });
  it("날씨는 계절의 몫을 따르고, 치우치지 않고, 몇 번을 물어도 같다", () => {
    const n: Record<string, number>[] = [{}, {}, {}, {}], N = 400;
    for (let luck = 1; luck <= N; luck++) {
      let rough = 0, dry = 0;
      for (let d = 1; d <= 112; d++) {
        const k = weatherOf(luck, d).kind, s = seasonOf(d);
        n[s][k] = (n[s][k] ?? 0) + 1;
        if (dateOf(d) === 1) expect(k).toBe("sun"), (rough = dry = 0);
        rough = k === "sun" ? 0 : rough + 1;
        expect(rough).toBeLessThanOrEqual(3);
        dry = k === "rain" || k === "storm" ? 0 : dry + 1;
        if (s !== 3) expect(dry, `씨 ${luck} ${d}일`).toBeLessThanOrEqual(9);
      }
    }
    n.forEach((q, s) => {
      expect(Object.keys(q).sort()).toEqual(["sun", ...Object.keys(ODDS[s])].sort());
      for (const [k, odds] of Object.entries(ODDS[s])) expect(Math.abs((q[k] / (N * 28)) * 100 - odds!), `${s} ${k} ${((q[k] / (N * 28)) * 100).toFixed(1)}`).toBeLessThan(5);
    });
    expect(weatherOf(77, 40)).toEqual(weatherOf(77, 40));
    expect(new Set(Array.from({ length: 40 }, (_, i) => weatherOf(i + 1, 12).kind)).size).toBeGreaterThan(1);
  });
});
describe("날씨가 하는 일", () => {
  it("비는 밭을 적시고, 빈 그릇을 채우고, 불을 끄고, 새 불을 막는다", () => {
    const w = land(3, "rain"), plot = w.addPlot(20.5, 22.5), pail = w.add("pail", 22, 20), fire = w.add("campfire", 18, 20);
    expect(fire.state.burn).toBeGreaterThan(0);
    run(w, 40);
    expect([plot.moist, fire.state.burn]).toEqual([true, 0]);
    expect(pail.fill!.kg).toBeGreaterThan(0.5);
    expect(fire.fuel).toBeGreaterThan(0);
    const crate = w.add("crate", 24, 20);
    w.feed(crate, 99), expect(crate.state.burn).toBe(0);
    expect(w.strikeFire(18, 20, fire)).toBe(false);
  });
  it("뇌우의 번개는 나무를 태우거나 쪼갠다", () => {
    let burnt = 0, split = 0;
    for (let k = 1; k <= 24; k++) {
      const w = land(33, "storm"), t = w.bodies.find((b) => b.mat === "tree")!;
      (w.seed = k * 104729 + 7919), run(w, 1);
      for (let i = 0; i < 6 && t.state.burn <= 0 && !t.stump; i++) w.lightning();
      t.stump ? split++ : t.state.burn > 0 && burnt++;
      if (t.stump) expect(w.loot.length + w.solid.filter((b) => b.kind === "log" && b.gone <= 0).length).toBe(4);
    }
    expect(burnt).toBeGreaterThan(4), expect(split).toBeGreaterThan(3);
  });
  it("무더위에는 한낮에 밭이 한 번 마르고, 다시 주면 그날은 젖어 있다", () => {
    const w = land(33, "heat"), plot = w.addPlot(20.5, 22.5);
    (plot.moist = true), (w.clock = 838);
    expect(run(w, 3)).toContain("parched");
    expect(plot.moist).toBe(false);
    (plot.moist = true), run(w, 5), expect(plot.moist).toBe(true);
  });
  it("철이 지난 작물은 시들고, 시든 것은 자라지도 거두지도 못한다", () => {
    const w = land(28), a = w.addPlot(20.5, 22.5), b = w.addPlot(22.5, 22.5);
    w.raise(a, "carrot", 1), w.raise(b, "sunflower", 0.5);
    expect(w.grows("sunflower")).toBe(false);
    w.dawn("sleep");
    expect([a.dead, !!b.dead]).toEqual([true, false]);
    const n = w.me.bag.carrot;
    w.gather(w.me, a), expect(w.me.bag.carrot).toBe(n);
    w.me.bag.seedCarrot = 1;
    const c = w.addPlot(24.5, 22.5);
    w.sow(w.me, c.x, c.z, "seedCarrot");
    expect([c.gone > 0, w.me.bag.seedCarrot]).toEqual([true, 1]);
    expect(w.events.some((e) => e.type === "lack" && e.need.includes("봄"))).toBe(true);
  });
  it("저장하고 불러와도 날씨와 얼음과 시든 것이 같다", () => {
    const w = land(90), a = w.addPlot(20.5, 22.5);
    w.raise(a, "carrot", 0.5), (a.dead = true), (w.luck = 4321), (w.ice = 0.6), (w.snow = 0.7);
    const o = land();
    o.load(JSON.parse(JSON.stringify(w.save())));
    expect([o.luck, o.ice, o.snow, o.plots[0].dead, o.day]).toEqual([4321, 0.6, 0.7, true, 90]);
    expect(weatherOf(o.luck, 91)).toEqual(weatherOf(4321, 91));
  });
});
describe("함께하기", () => {
  it("뇌우와 바람과 눈 속에서 도중에 들어온 곳도 끝까지 같은 세상이다", () => {
    for (const [day, sort] of [[40, "storm"], [70, "wind"], [100, "blizzard"]] as [number, Sort][]) {
      const a = land(day, sort), move = (n: number) => new Map([[1, { ...IDLE, mx: Math.sin(n / 50), mz: Math.cos(n / 70), run: n % 200 < 90, use: n % 60 === 0 }]]);
      a.add("pail", 22, 22), a.raise(a.addPlot(24.5, 20.5), "carrot", 0.4), a.turn(), (a.ice = sort === "blizzard" ? 0.5 : 0);
      for (let n = 0; n < 1500; n++) a.tick(move(n));
      const b = land();
      b.restoreAll(JSON.parse(JSON.stringify(a.snapshot())));
      for (let n = 1500; n < 5000; n++) a.tick(move(n)), b.tick(move(n));
      expect(JSON.stringify(b.snapshot()), sort).toEqual(JSON.stringify(a.snapshot()));
    }
  });
});
describe("언 연못", () => {
  const walk = (ice: number, sec = 6, run_ = false, hold = 0) => {
    const w = land(100, "sun"), p = w.me;
    (w.ice = ice), (w.holes = []), (p.x = 28), (p.z = 33.4);
    if (hold) { const b = w.add("boulder", 28, 33.4); (b.mass = hold), (p.hold = b.id), (b.by = 1); }
    let far = 0;
    const seen: string[] = [];
    for (let i = 0; i < sec * 60; i++) w.tick(new Map([[1, { ...IDLE, mz: -1, run: run_ }]])), (far = Math.max(far, -w.pond!.edge(p.x, p.z))), seen.push(...w.events.map((e) => e.type));
    return { far, seen, w };
  };
  it("두꺼우면 가운데까지 걸어가고, 얇으면 물가를 벗어나지 못한다", () => {
    const thick = walk(1), thin = walk(0.12);
    expect(thick.far).toBeGreaterThan(3.5), expect(thick.seen).not.toContain("crack");
    expect(thin.far).toBeLessThan(1.3);
  });
  it("어중간하면 가운데로 갈수록 금이 가다 깨지고, 빠지면 물가로 나온다", () => {
    const { far, seen, w } = walk(0.42, 5);
    expect(seen).toContain("creak"), expect(seen).toContain("crack");
    expect(far).toBeGreaterThan(1);
    expect(w.me.state.wet).toBeGreaterThan(0);
    run(w, 8), expect(-w.pond!.edge(w.me.x, w.me.z)).toBeLessThan(1.05);
  });
  it("무거운 것을 들면 같은 얼음도 깨진다", () => {
    expect(walk(0.62).seen).not.toContain("crack"), expect(walk(0.62, 14, false, 38).seen).toContain("crack");
  });
  it("곡괭이로 구멍을 내야 물을 길을 수 있다", () => {
    const w = land(100, "sun"), p = w.me;
    (w.ice = 1), (p.x = 28), (p.z = 32.2), (p.yaw = 0);
    expect(w.pool(p)).toBeUndefined();
    let n = 0;
    while (!w.holes.some((h) => h.k >= 1) && n < 9) w.chip(p, 28, 31.4), n++;
    expect(n).toBeGreaterThan(1), expect(n).toBeLessThan(6);
    expect(w.pool(p)?.pond).toBe(true);
  });
  it("겨울이 깊을수록 얼음이 두꺼워지고 봄이면 녹는다", () => {
    const w = land(84);
    w.dawn("sleep"), expect(w.ice).toBeCloseTo(0.16);
    for (let i = 0; i < 13; i++) w.dawn("sleep");
    expect(w.ice).toBeGreaterThan(0.95), expect(w.snow).toBeGreaterThan(0.4);
    for (let i = 0; i < 15; i++) w.dawn("sleep");
    expect([seasonOf(w.day), w.ice, w.snow]).toEqual([3 - 3, 0, 0]);
  });
});
