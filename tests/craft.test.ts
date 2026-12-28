// 제작, 놓기, 챙기기, 불 관리, 갈아엎기.
import { describe, expect, it } from "vitest";
import { RECIPES } from "../src/sim/craft";
import { ITEM, type Item } from "../src/sim/items";
import { IDLE, type Input, World } from "../src/sim/world";

const make = () => {
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [] });
  w.flowing = false;
  const p = w.join(1, 20, 20);
  p.yaw = 0;
  return { w, p };
};
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => {
  const seen: string[] = [];
  for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) }]])), seen.push(...w.events.map((e) => e.type));
  return seen;
};
const once = (q: Partial<Input>) => (i: number) => (i === 0 ? q : {});
const put = (w: World, item: Item, at: [number, number]) => run(w, 60, once({ deed: "place", item, at }));

describe("제작", () => {
  it("재료를 쓰고 만든다", () => {
    const { w, p } = make();
    p.bag.straw = 7;
    run(w, 200, once({ craft: { make: "rope", count: 9 } }));
    expect([p.bag.rope, p.bag.straw]).toEqual([2, 1]);
  });
  it("움직이면 그만 만들고, 만들다 만 것은 재료를 잃지 않는다", () => {
    const { w, p } = make();
    p.bag.stone = 10;
    run(w, 200, (i) => (i === 0 ? { craft: { make: "flint", count: 5 } } : i > 30 ? { mx: 1 } : {}));
    expect(p.bag.stone).toBe(8);
    expect(p.bag.flint).toBe(2);
  });
  it("작업대와 불이 있어야 하는 것은 곁에서만 만든다", () => {
    const { w, p } = make();
    p.bag.plank = 20;
    run(w, 90, once({ craft: { make: "crate", count: 1 } }));
    expect(p.bag.crate).toBe(0);
    w.build("bench", 21.2, 20);
    run(w, 90, once({ craft: { make: "crate", count: 1 } }));
    expect(p.bag.crate).toBe(1);
    const f = w.build("campfire", 20, 21.4);
    run(w, 120, once({ craft: { make: "coal", count: 1 } }));
    expect(p.bag.coal).toBe(0);
    f.state.burn = 100;
    run(w, 120, once({ craft: { make: "coal", count: 1 } }));
    expect(p.bag.coal).toBe(1);
  });
  it("제작표의 것은 모두 만들어지고, 놓는 것은 모두 놓이고 챙겨진다", () => {
    for (const r of RECIPES) {
      const { w, p } = make();
      w.build("bench", 21.2, 20), (w.build("campfire", 18.8, 20).state.burn = 100);
      for (const [k, n] of Object.entries(r.needs)) p.bag[k as Item] = n;
      const had = p.bag[r.make];
      run(w, 130, once({ craft: { make: r.make, count: 1 } }));
      expect(p.bag[r.make], r.make).toBe(had + (r.n ?? 1));
      if (!ITEM[r.make].place) continue;
      p.x = 20, p.z = 20;
      put(w, r.make, [20, 19.1]);
      const b = w.bodies.at(-1)!;
      expect(b.kind, r.make).toBe(ITEM[r.make].place);
      expect(b.state.burn).toBe(0);
      expect(p.bag[r.make]).toBe(had + (r.n ?? 1) - 1);
      run(w, 60, once({ deed: "stow", mark: `b${b.id}` }));
      expect(p.bag[r.make], r.make).toBe(had + (r.n ?? 1));
      expect(b.gone).toBeGreaterThan(0);
    }
  });
});
describe("놓기", () => {
  it("겹치거나 밭이거나 벽이면 놓지 않는다", () => {
    const { w, p } = make();
    p.bag.crate = 3;
    w.add("boulder", 20, 18.6);
    put(w, "crate", [20, 18.6]);
    w.addPlot(21.5, 20.5);
    put(w, "crate", [21.5, 20.5]);
    expect(p.bag.crate).toBe(3);
    put(w, "crate", [18.6, 20]);
    expect(p.bag.crate).toBe(2);
  });
  it("저장하고 불러오면 놓은 것과 쓰던 것이 그대로다", () => {
    const { w, p } = make();
    p.bag.torch = 2;
    put(w, "torch", [20, 19]);
    const t = w.bodies.at(-1)!;
    t.fuel = 77;
    run(w, 60, once({ deed: "stow", mark: `b${t.id}` }));
    expect(p.worn.torch).toEqual([[40, 77]]);
    const c = w.build("crate", 24, 24);
    c.left = 9;
    const b = make();
    b.w.load(JSON.parse(JSON.stringify(w.save())));
    const got = b.w.bodies.find((q) => q.made)!;
    expect([got.kind, got.x, got.left]).toEqual(["crate", 24, 9]);
    put(b.w, "torch", [20, 19]);
    expect(b.w.bodies.at(-1)!.fuel).toBe(77);
  });
  it("부서진 것은 아침에 돌아오지 않는다", () => {
    const { w } = make();
    const b = w.build("crate", 24, 24);
    w.lose(b, "broke");
    w.dawn("sleep"), w.dawn("sleep");
    expect(b.gone).toBeGreaterThan(0);
  });
});
describe("불 관리", () => {
  it("부싯돌로 붙이고, 끄면 남은 땔감이 그대로다", () => {
    const { w } = make();
    const f = w.build("campfire", 20, 18.8);
    f.fuel = 200;
    run(w, 60, once({ deed: "light", item: "flint", at: [20, 18.8] }));
    expect(f.state.burn).toBeGreaterThan(190);
    run(w, 60, once({ deed: "snuff", mark: `b${f.id}` }));
    expect(f.state.burn).toBe(0);
    expect(f.fuel).toBeGreaterThan(190);
    const left = f.fuel;
    run(w, 300);
    expect(f.fuel).toBe(left);
  });
  it("부싯돌은 나무 상자에는 바로 붙지 않고, 기름에는 붙는다", () => {
    const { w } = make();
    const c = w.build("crate", 20, 18.8);
    run(w, 60, once({ deed: "light", item: "flint", at: [20, 18.8] }));
    expect(c.state.burn).toBe(0);
    w.spill(21.5, 20, 6, "oil");
    run(w, 60);
    run(w, 60, once({ deed: "light", item: "flint", at: [21.5, 20] }));
    expect(w.puddles.some((q) => (q.burn ?? 0) > 0)).toBe(true);
  });
  it("켜 둔 불은 밤사이 줄고, 모자라면 꺼진다", () => {
    const { w } = make();
    const a = w.build("campfire", 10, 10), b = w.build("campfire", 13, 10);
    (a.state.burn = 500), (b.state.burn = 60);
    w.dawn("sleep");
    expect([a.state.burn, b.state.burn, b.gone]).toEqual([332, 0, 0]);
  });
});
describe("갈아엎기", () => {
  it("곡괭이로 작물까지 걷어 내고 맨땅으로 돌린다", () => {
    const { w, p } = make();
    w.raise(w.addPlot(20.5, 18.5), "carrot", 0.5);
    run(w, 70, once({ deed: "raze", at: [20.5, 18.5] }));
    expect(w.plots.length).toBe(1);
    p.tool = 2;
    run(w, 70, once({ deed: "raze", at: [20.5, 18.5] }));
    expect(w.plots.length).toBe(0);
    expect(w.canTill(20.5, 18.5)).toBe(true);
  });
});
