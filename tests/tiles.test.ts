import { describe, expect, it } from "vitest";
import { ALL, type Item } from "../src/sim/items";
import { tileItem } from "../src/sim/tiles";
import { IDLE, type Input, World, yawOf } from "../src/sim/world";
import { weigh } from "../src/sim/liquid";

const E = yawOf(1, 0);
const make = () => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [] }), p = w.join(1, 15.5, 15.5); (p.yaw = E), (w.flowing = false); for (const k of ALL) p.bag[k] = 0; return { w, p }; };
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { const ev: World["events"] = []; for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), ev.push(...w.events); return ev; };
const once = (q: Partial<Input>) => (n: number) => (n === 1 ? q : {});
const lay = (w: World, k: Item, at: [number, number], to: [number, number] | null = null) => run(w, 0.8, (n) => ({ item: k, ...(n === 1 && { deed: "lay" as const, at, to }) }));
const alive = (w: World) => w.tiles.filter((b) => b.gone <= 0);
/** 그쪽으로 걸어 몇 칸 갔는가. */
const walk = (w: World, mx: number, mz: number, s = 2) => { const p = w.me, x = p.x, z = p.z; run(w, s, () => ({ mx, mz })); return [p.x - x, p.z - z]; };

describe("짓기", () => {
  it("끌면 한 줄로 놓이고, 가진 만큼만 놓이며, 이웃끼리 이어진다", () => {
    const { w, p } = make();
    p.bag.rail = 5;
    lay(w, "rail", [18.2, 12.4], [18.9, 25]);
    expect([alive(w).length, p.bag.rail]).toEqual([5, 0]);
    expect(alive(w).map((b) => [b.x, b.z])).toEqual([12, 13, 14, 15, 16].map((z) => [18.5, z + 0.5]));
    expect(w.tileAt(18.5, 13.5)!.fix!.blocks.map((q) => !q.off)).toEqual([true, true, false, true, false]);
    expect(w.tileAt(18.5, 12.5)!.fix!.blocks.map((q) => !q.off)).toEqual([true, false, false, true, false]);
  });
  it("사람도 물건도 울타리를 지나지 못한다. 가운데를 뽑으면 지나간다", () => {
    const { w, p } = make();
    p.bag.rail = 12;
    lay(w, "rail", [18.5, 10.5], [18.5, 21.5]);
    walk(w, 1, 0), expect(p.x).toBeLessThan(18.2);
    const c = w.build("barrel", 16.6, 14.5);
    c.vx = 6, run(w, 2), expect(c.x).toBeLessThan(18.3);
    (p.x = 17.7), (p.z = 15.5), (p.yaw = E), run(w, 1.6, once({ grab: true }));
    expect([p.bag.rail, p.hold, w.tileAt(18.5, 15.5)]).toEqual([1, -1, undefined]);
    expect(w.tileAt(18.5, 14.5)!.fix!.blocks[3].off).toBe(true);
    walk(w, 1, 0, 2.5), expect(p.x).toBeGreaterThan(19.5);
  });
  it("문은 울타리의 방향을 따르고, 열면 지나가고, 사람이 있으면 닫히지 않는다", () => {
    const { w, p } = make();
    (p.bag.rail = 4), (p.bag.gate = 1);
    lay(w, "rail", [18.5, 13.5], [18.5, 14.5]), lay(w, "rail", [18.5, 16.5], [18.5, 17.5]), lay(w, "gate", [18.5, 15.5]);
    const g = w.tileAt(18.5, 15.5)!;
    expect(g.turn).toBe(1);
    walk(w, 1, 0), expect(p.x).toBeLessThan(18.3);
    run(w, 1, once({ deed: "swing" })), expect(g.open).toBe(true);
    (p.z = 15.5), walk(w, 1, 0, 0.35), (p.x = 18.5), (p.z = 15.5), (p.yaw = E);
    const ev = run(w, 1, once({ deed: "swing" }));
    expect([g.open, ev.some((e) => e.type === "lack")]).toEqual([true, true]);
    walk(w, 1, 0, 1), expect(p.x).toBeGreaterThan(19);
  });
  it("밭, 사람, 물건, 이미 놓인 칸은 건너뛰고 놓는다", () => {
    const { w, p } = make();
    p.bag.dike = 16;
    w.addPlot(18.5, 12.5), w.build("crate", 18.5, 14.5);
    lay(w, "dike", [18.5, 11.5], [18.5, 16.5]);
    expect(alive(w).map((b) => b.z)).toEqual([11.5, 13.5, 15.5, 16.5]);
    lay(w, "dike", [15.5, 15.5]), expect(alive(w).length).toBe(4), expect(p.bag.dike).toBe(12);
    expect(w.canTill(18.5, 13.5)).toBe(false);
  });
  it("길은 네모로 깔리고, 풀이 없어지고 다시 나지 않으며, 밭을 갈지 못하고, 걷어 내면 돌아온다", () => {
    const { w, p } = make(), g = w.add("grass", 17.4, 15.3);
    p.bag.pave = 20;
    lay(w, "pave", [17.5, 14.5], [20.5, 17.5]);
    expect([Object.keys(w.floors).length, p.bag.pave, g.gone > 0]).toEqual([16, 4, true]);
    g.gone = 0.1, run(w, 1), expect(g.gone).toBeGreaterThan(0);
    expect([w.canTill(18.5, 15.5), w.canTill(16.5, 15.5)]).toEqual([false, true]);
    p.x = 17, run(w, 1.2, (n) => ({ wield: 2, ...(n === 3 && { deed: "raze" as const, at: [17.5, 15.5] as [number, number] }) }));
    expect([Object.keys(w.floors).length, p.bag.pave]).toEqual([15, 5]);
  });
  it("길 위에서는 조금 빨리 걷고, 풀을 타고 오던 불이 끊긴다", () => {
    const pace = (road: boolean) => { const { w } = make(); if (road) for (let x = 10; x < 30; x++) w.floors[`${x},15`] = "gravel"; return walk(w, 1, 0, 2)[0]; };
    expect(pace(true) / pace(false)).toBeGreaterThan(1.07);
    const burnt = (road: boolean) => {
      const { w, p } = make();
      p.z = 30, (p.bag.gravel = 36);
      const far = [];
      for (let x = 10; x < 22; x += 0.45) for (let z = 10; z < 14; z += 0.45) { const g = w.add("grass", x, z); if (x > 17.2) far.push(g); }
      if (road) for (let z = 8; z < 16; z++) for (const x of [15, 16]) w.floors[`${x},${z}`] = "gravel";
      if (road) for (const g of w.bodies) if (g.kind === "grass" && w.covered(g.x, g.z)) w.lose(g, "harvest");
      w.kindle(w.bodies.find((b) => b.kind === "grass")!), run(w, 40);
      return far.filter((g) => g.gone > 0).length / far.length;
    };
    expect(burnt(false)).toBeGreaterThan(0.6), expect(burnt(true)).toBe(0);
  });
  it("나무 울타리는 타고 부서지며, 돌담은 타지 않고 물을 막는다", () => {
    const { w, p } = make();
    p.bag.railPine = 3, (p.bag.dike = 12);
    lay(w, "railPine", [18.5, 14.5], [18.5, 16.5]);
    w.kindle(w.tileAt(18.5, 15.5)!), run(w, 60);
    expect(alive(w).length).toBe(0);
    lay(w, "dike", [18.5, 10.5], [18.5, 21.5]);
    const d = w.tileAt(18.5, 15.5)!;
    w.kindle(d), expect(d.state.burn).toBe(0);
    for (let i = 0; i < 6; i++) w.spill(17, 15.5, 3, "water", 2, 0), run(w, 0.5);
    run(w, 2), expect(w.puddles.filter((q) => q.x > 18.8).reduce((a, q) => a + weigh(q.r), 0)).toBeLessThan(0.3);
  });
  it("저장하고 불러와도, 통째로 옮겨 적어도 같다. 상한 것과 열린 문도 그대로다", () => {
    const { w, p } = make();
    (p.bag.railCherry = 3), (p.bag.gate = 1), (p.bag.lamp = 1), (p.bag.pave = 4);
    lay(w, "railCherry", [18.5, 13.5], [18.5, 15.5]), lay(w, "gate", [18.5, 16.5]), lay(w, "lamp", [13.5, 13.5]), lay(w, "pave", [16.5, 18.5], [17.5, 19.5]);
    (w.tileAt(18.5, 14.5)!.left = 11), (w.tileAt(18.5, 16.5)!.open = true), w.link(18.5, 16.5);
    w.pullTile(p, w.tileAt(18.5, 13.5)!);
    const look = (v: World) => [v.tiles.filter((b) => b.gone <= 0).map((b) => [tileItem(b), b.x, b.z, b.left, b.turn, !!b.open, b.fix!.blocks.map((q) => !!q.off)]).sort(), v.floors];
    const v = make().w;
    v.load(JSON.parse(JSON.stringify(w.save()))), expect(look(v)).toEqual(look(w));
    const u = make().w;
    u.restoreAll(w.snapshot()), expect(look(u)).toEqual(look(w)), expect(u.print()).toBe(w.print());
    for (const q of [w, u]) q.tick(new Map([[1, { ...IDLE, mx: 1 }]]));
    expect(u.print()).toBe(w.print());
    expect(v.rooted().length).toBe(0);
  });
  it("아침이 되어도 뽑은 것은 돌아오지 않고, 세운 것은 남는다", () => {
    const { w, p } = make();
    p.bag.rail = 3, lay(w, "rail", [18.5, 13.5], [18.5, 15.5]), w.pullTile(p, w.tileAt(18.5, 14.5)!);
    for (let i = 0; i < 4; i++) w.dawn("sleep");
    expect(alive(w).length).toBe(2);
  });
});
