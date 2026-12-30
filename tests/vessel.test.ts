// 그릇과 액체가 짐작대로 오가는지 본다: 붓고, 뜨고, 다시 채우고, 씻고, 바른다. 옮겨 담아도 무게의 합은 그대로다.
import { describe, expect, it } from "vitest";
import { weigh } from "../src/sim/liquid";
import { CAN, DASH } from "../src/sim/stuff";
import { type Body, IDLE, type Input, type Kind, KINDS, TICK, World, yawOf } from "../src/sim/world";
const E = yawOf(1, 0);
const make = (map: Partial<ConstructorParameters<typeof World>[0]> = {}) => {
  const w = new World({ w: 40, h: 30, high: () => false, blocks: [], ...map }), p = w.join(1, 10, 15);
  p.yaw = E;
  return { w, p };
};
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { for (let n = 0; n < s / TICK; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])); };
const put = (w: World, kind: Kind, kg: number, liquid: "water" | "oil" = "water", x = 10.9) => { const b = w.add(kind, x, 15); b.fill && w.fillTo(b, kg, liquid); return b; };
const hold = (w: World, kind: Kind, kg: number, liquid: "water" | "oil" = "water") => { const b = put(w, kind, 0, liquid); kg && w.fillTo(b, kg, liquid); (w.players[0].hold = b.id), (b.by = 1); return b; };
const deeds = (w: World) => w.targets(w.players[0]).flatMap((q) => q.list.map((k) => k.deed));
const pooled = (w: World) => w.puddles.reduce((n, q) => n + weigh(q.r), 0);

describe("물뿌리개와 그릇", () => {
  for (const kind of ["water", "pail", "jar"] as Kind[]) it(`${kind}에 부은 물을 물뿌리개로 다시 담는다`, () => {
    const { w, p } = make(), b = put(w, kind, 0);
    p.can = 2;
    run(w, 1, (n) => ({ item: "can", deed: n === 0 ? "water" : null, at: [b.x, b.z] }));
    run(w, 1, (n) => ({ item: "can", deed: n === 0 ? "water" : null, at: [b.x, b.z] }));
    expect(p.can).toBe(0);
    expect(b.fill!.kg).toBeCloseTo(DASH * 2);
    run(w, 0.1, () => ({ item: "can" }));
    expect(deeds(w)[0]).toBe("fill");
    run(w, 1.3, (n) => ({ item: "can", deed: n === 0 ? "fill" : null }));
    expect(p.can).toBe(2);
    expect(b.fill!.kg).toBeCloseTo(0);
    expect(deeds(w)).not.toContain("fill");
  });
  it("그릇의 물이 넉넉하면 가득 차고, 담은 만큼만 줄어든다", () => {
    const { w, p } = make(), b = put(w, "water", 24);
    p.can = CAN - 4;
    run(w, 1.3, (n) => ({ item: "can", deed: n === 0 ? "fill" : null }));
    expect(p.can).toBe(CAN);
    expect(b.fill!.kg).toBeCloseTo(24 - DASH * 4);
  });
  it("기름, 언 물, 넘어진 통에서는 담지 못한다", () => {
    for (const set of [(b: Body) => (b.fill!.liquid = "oil"), (b: Body) => (b.state.ice = 9), (b: Body) => (b.lying = true)]) {
      const { w, p } = make(), b = put(w, "water", 12);
      set(b), (p.can = 0);
      run(w, 0.05, () => ({ item: "can" }));
      expect(deeds(w)).not.toContain("fill");
    }
  });
});
describe("그릇에서 그릇으로", () => {
  it("양동이로 통의 물을 뜨면 통에서 그만큼 줄어든다", () => {
    const { w, p } = make(), tub = put(w, "water", 20), b = hold(w, "pail", 0);
    expect(w.canDraw(p)).toBe("water");
    run(w, 1.5, (n) => ({ deed: n === 0 ? "draw" : null }));
    expect(b.fill!.kg).toBeCloseTo(8);
    expect(tub.fill!.kg).toBeCloseTo(12);
  });
  it("물이 든 양동이로 기름통을 뜨지 않고, 작은 그릇에서 큰 그릇으로 뜨지 않는다", () => {
    const a = make();
    put(a.w, "oil", 20, "oil"), hold(a.w, "pail", 3);
    expect(a.w.canDraw(a.p)).toBe(null);
    const b = make();
    put(b.w, "jar", 3), hold(b.w, "pail", 0);
    expect(b.w.canDraw(b.p)).toBe(null);
  });
  it("들고 있는 그릇의 물을 다른 그릇에 부으면 담기고, 넘친 만큼만 바닥에 고인다", () => {
    const { w } = make(), tub = put(w, "water", 20, "water", 11.3), b = hold(w, "pail", 8);
    run(w, 1.4, (n) => ({ use: n === 0, pour: true, aim: E, far: 1.3 }));
    expect(b.fill!.kg).toBeCloseTo(0);
    expect(tub.fill!.kg).toBeGreaterThan(23);
    expect(tub.fill!.kg + pooled(w)).toBeCloseTo(28, 0);
  });
});
describe("씻기와 바르기", () => {
  it("땅바닥의 물로는 샘이라도 씻지 못하고, 우물과 물이 담긴 그릇에서만 씻는다", () => {
    const spring = make({ springs: [{ x: 10.8, z: 15, r: 1, liquid: "water" }] });
    expect(deeds(spring.w)).not.toContain("wash");
    const floor = make();
    floor.w.spill(10.6, 15, 12, "water"), run(floor.w, 0.5);
    expect(deeds(floor.w)).not.toContain("wash");
    expect(deeds(make({ places: [{ kind: "well", x: 11, z: 15, r: 0.6 }] }).w)).toContain("wash");
    const { w, p } = make(), b = put(w, "pail", 6);
    p.state.oil = 9;
    run(w, 1.4, (n) => ({ deed: n === 0 ? "wash" : null }));
    expect(p.state.oil).toBe(0);
    expect(b.fill!.kg).toBeCloseTo(5.4);
  });
  it("기름통에서 날에 기름을 바르고, 달군 날은 물통에서 식는다", () => {
    const { w, p } = make(), b = put(w, "oil", 10, "oil");
    run(w, 1.3, (n) => ({ deed: n === 0 ? "coat" : null }));
    expect(p.blade.oil).toBeGreaterThan(10);
    expect(b.fill!.kg).toBeCloseTo(9.7);
    const c = make();
    put(c.w, "water", 10), (c.p.blade.hot = 15);
    run(c.w, 1.4, (n) => ({ deed: n === 0 ? "wash" : null }));
    expect(c.p.blade.hot).toBe(0);
  });
  it("꺼진 횃불을 들고 불에 대면 붙는다", () => {
    const { w } = make(), f = w.add("campfire", 11.1, 15), t = hold(w, "torch", 0);
    t.state.burn = 0, void f;
    run(w, 3);
    expect(t.state.burn).toBeGreaterThan(0);
  });
});
describe("얼음과 물", () => {
  const frozen = () => { const { w, p } = make(); (p.x = 3), w.spill(15, 15, 10, "water"), run(w, 1.5), w.frost(15, 15, 3); return w; };
  const spreadOf = (w: World, f: (q: World["puddles"][0]) => boolean) => w.puddles.filter(f).reduce((n, q) => n + weigh(q.r), 0);
  it("얼음에 끼얹은 물은 빨려들거나 사라지지 않고 위로 퍼지며, 서서히 함께 얼어 그만큼 얼음이 넓어진다", () => {
    const w = frozen(), ice = (q: World["puddles"][0]) => q.ice! > 0, wide = () => { const l = w.puddles.filter(ice); return Math.max(...l.map((q) => q.x + q.r)) - Math.min(...l.map((q) => q.x - q.r)); };
    const was = wide();
    w.spill(15, 15, 6, "water"), run(w, 0.4);
    const wet = w.puddles.filter((q) => !ice(q));
    expect(wet.some((q) => Math.hypot(q.x - 15, q.z - 15) < 1)).toBe(true);
    expect(spreadOf(w, () => true)).toBeCloseTo(16, 0);
    run(w, 4);
    expect(spreadOf(w, ice)).toBeGreaterThan(12);
    expect(wide()).toBeGreaterThan(was + 0.1);
  });
  it("물이 훨씬 많으면 얼음이 먼저 녹는다", () => {
    const melt = (kg: number) => { const { w, p } = make(); (p.x = 3), w.spill(15, 15, 1.5, "water"), run(w, 0.5), w.frost(15, 15, 2), kg && w.spill(15, 15, kg, "water"); let n = 0; while (w.puddles.some((q) => q.ice! > 0) && n++ < 40) run(w, 0.5); return n; };
    expect(melt(24)).toBeLessThan(melt(0));
  });
});
describe("불탄 나무", () => {
  const tree = (w: World) => w.addFixture(11, 15, 0, 0.3, 3, "tree", 150, { name: "tree-0", stump: true, blocks: [{ p: [[10.7, 14.7], [11.3, 14.7], [11.3, 15.3], [10.7, 15.3]], lo: 0, hi: 3 }] });
  it("다 타면 숯이 된 채 서 있고, 다시 붙지 않으며, 도끼로 베면 숯이 나온다", () => {
    const { w, p } = make(), b = tree(w);
    p.x = 3, w.kindle(b), (b.state.burn = 0.2), run(w, 1);
    expect([b.burnt, b.gone]).toEqual([true, 0]);
    w.kindle(b);
    expect(b.state.burn).toBe(0);
    p.x = 10.1;
    run(w, 0.05, () => ({ wield: 1 }));
    expect(deeds(w)).toEqual(["chop"]);
    run(w, 12, (n) => ({ wield: 1, deed: n === 0 ? "chop" : null }));
    expect([b.stump, b.gone]).toEqual([true, 0]);
    expect(p.bag.plank).toBe(0);
    expect(p.bag.coal + w.loot.filter((l) => l.kind === "coal").length).toBe(4);
  });
  it("그대로 두면 며칠 뒤 새로 자라고, 저장해도 불탄 채로 남는다", () => {
    const { w } = make(), b = tree(w);
    w.lose(b, "ash");
    const other = make(), c = tree(other.w);
    other.w.load(structuredClone(w.save()));
    expect(c.burnt).toBe(true);
    for (let i = 0; i < 3; i++) w.dawn("sleep");
    expect([b.burnt, b.left]).toEqual([false, b.hp]);
  });
});
describe("물건의 움직임", () => {
  const put2 = (w: World, kind: Kind, x: number, z = 15, y = 0) => w.add(kind, x, z, y);
  it("부딪혀도 움직이는 힘이 저절로 늘지 않는다", () => {
    for (const [a, b] of [["barrel", "crate"], ["pail", "boulder"], ["crate", "crate"]] as [Kind, Kind][]) {
      const { w, p } = make(), A = put2(w, a, 15), B = put2(w, b, 15 + KINDS[a].r + KINDS[b].r + 0.02);
      (p.x = 3), (A.vx = 5);
      const was = A.mass * 25;
      let most = 0;
      for (let i = 0; i < 3; i++) run(w, 1 / 60), (most = Math.max(most, B.vx));
      expect(A.mass * A.vx ** 2 + B.mass * B.vx ** 2).toBeLessThanOrEqual(was + 1e-6);
      // 2kg 양동이로는 60kg 바위가 땅에 붙은 힘을 이기지 못한다
      b === "boulder" ? expect(most).toBeLessThan(0.1) : expect(most).toBeGreaterThan(0);
    }
  });
  it("얹힌 것은 밑의 것을 따라 움직인다", () => {
    const { w, p } = make(), a = put2(w, "crate", 15), b = put2(w, "jar", 15, 15, KINDS.crate.h);
    p.x = 3, run(w, 0.1), (a.vx = 1.6);
    run(w, 0.4);
    expect(b.x).toBeGreaterThan(15.03);
    expect(Math.abs(a.x - b.x)).toBeLessThan(0.1);
  });
  it("누운 통은 옆으로는 멀리 구르고, 길이로는 금세 멈춘다", () => {
    const go = (vx: number, vz: number) => { const { w, p } = make(), b = put2(w, "barrel", 20); p.x = 3; Object.assign(b, { lying: true, h: 0.72, face: E, vx, vz }); run(w, 0.5); return Math.hypot(b.x - 20, b.z - 15); };
    expect(go(3, 0)).toBeGreaterThan(go(0, 3) * 1.2);
  });
  it("걸어가면 항아리는 밀리고, 바위는 꿈쩍하지 않는다", () => {
    for (const [k, far] of [["jar", true], ["boulder", false]] as [Kind, boolean][]) { const { w } = make(), b = put2(w, k, 11.2); run(w, 1, () => ({ mx: 1 })); expect(b.x > 11.35, k).toBe(far); }
  });
  it("떨어진 전리품은 상자에 파묻히지 않는다", () => {
    const { w, p } = make(), b = put2(w, "crate", 20);
    p.x = 3;
    for (let i = 0; i < 12; i++) w.drop("apple", 20 + Math.cos(i) * 0.3, 15 + Math.sin(i) * 0.3);
    run(w, 2);
    for (const l of w.loot) expect(l.y >= b.h - 0.02 || Math.hypot(l.x - b.x, l.z - b.z) >= b.r - 0.01).toBe(true);
  });
});
