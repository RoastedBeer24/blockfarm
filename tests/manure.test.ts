import { describe, expect, it } from "vitest";
import { CROPS } from "../src/sim/crops";
import { ALL, type Item } from "../src/sim/items";
import { BIN, stepOf } from "../src/sim/manure";
import { ripeOn } from "../src/play/calendar";
import { type Body, IDLE, type Input, World, yawOf } from "../src/sim/world";

const make = () => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [] }), p = w.join(1, 15.5, 15.5); (p.yaw = yawOf(1, 0)), (w.flowing = false); for (const k of ALL) p.bag[k] = 0; return { w, p }; };
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { const ev: World["events"] = []; for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), ev.push(...w.events); return ev; };
const lay = (w: World, k: Item, at: [number, number], to: [number, number] | null = null) => run(w, 0.8, (n) => ({ item: k, ...(n === 1 && { deed: "lay" as const, at, to }) }));
const row = (w: World, x: number, z: number, n = 1, crop?: "carrot" | "wheat" | "tomato" | "cabbage"): Body[] => Array.from({ length: n }, (_, i) => { const b = w.addPlot(x + i, z); if (crop) w.raise(b, crop, 0); return b; });

describe("거름", () => {
  it("끌면 밭에만 네모로 퍼지고, 한 칸에 하나만 쓴다", () => {
    const { w, p } = make(), a = row(w, 17.5, 15.5, 3), b = row(w, 17.5, 16.5, 3);
    p.bag.compost = 9, p.bag.ash = 9, p.bag.straw = 9;
    lay(w, "compost", [16.5, 15.5], [18.5, 16.5]);
    expect([a[0].rich, a[1].rich, a[2].rich, b[0].rich, p.bag.compost]).toEqual(["compost", "compost", undefined, "compost", 5]);
    lay(w, "ash", [17.5, 15.5], [19.5, 15.5]), expect([a[0].rich, a[2].rich, p.bag.ash]).toEqual(["compost", "ash", 8]);
    lay(w, "straw", [17.5, 15.5], [19.5, 16.5]), expect([p.bag.straw, !!w.mulchOf(b[2]), !!w.mulchOf(a[0])]).toEqual([8, true, false]);
  });
  it("퇴비를 주면 어느 작물이나 4분의 1, 적어도 하루 빨리 자란다", () => {
    for (const c of Object.values(CROPS)) {
      const days = (rich?: "compost") => { let g = 0, n = 0; while (g < 1 - 1e-6) (g += stepOf(c, g, rich)), n++; return n; }, d = days("compost");
      expect(days(), c.name).toBe(c.days);
      expect(d < c.days && d >= Math.floor(c.days * 0.6), `${c.name} ${c.days} → ${d}`).toBe(true);
    }
    const { w } = make(), [b, o] = row(w, 17.5, 15.5, 2, "carrot");
    b.rich = "compost";
    const due = ripeOn(w, b);
    let n = 0;
    while (b.grown! < 1) (b.moist = o.moist = true), w.dawn("sleep"), n++;
    expect([n, w.day, o.grown! < 1]).toEqual([2, due, true]);
  });
  it("거두면 사라진다", () => {
    const { w, p } = make(), [a, b] = row(w, 17.5, 15.5, 2, "tomato");
    (a.grown = b.grown = 1), (a.rich = "compost"), w.setTile("mulch", b.x, b.z);
    w.gather(p, a), w.gather(p, b);
    expect([a.rich, w.mulchOf(b), a.gone]).toEqual([undefined, undefined, 0]);
  });
  it("재를 섞으면 추가 수확이 자주 나온다", () => {
    const { w, p } = make(), [b] = row(w, 17.5, 15.5);
    const got = (ash: boolean) => { p.bag.carrot = 0; for (let i = 0; i < 300; i++) { w.raise(b, "carrot", 1); if (ash) b.rich = "ash"; w.gather(p, b); } return p.bag.carrot; }, plain = got(false);
    expect(got(true) - plain).toBeGreaterThan(70);
  });
  it("짚을 깐 밭은 물이 이틀 간다. 다시 젖으면 다시 이틀이다", () => {
    const { w } = make(), [a, b] = row(w, 17.5, 15.5, 2, "cabbage");
    w.setTile("mulch", a.x, a.z), (a.moist = b.moist = true);
    w.dawn("sleep"), expect([a.moist, b.moist]).toEqual([true, false]);
    w.drench(a.x, a.z, 0.3, "water", 0), w.dawn("sleep"), expect(a.moist).toBe(true);
    w.dawn("sleep"), expect(a.moist).toBe(false);
    expect(a.grown).toBeCloseTo(3 / 4), expect(b.grown).toBeCloseTo(1 / 4);
  });
  it("짚은 불이 옆으로 번지고, 탄 자리에 재가 섞인다. 길로 끊으면 멈춘다", () => {
    const { w } = make(), l = row(w, 17.5, 15.5, 5), far = row(w, 24.5, 15.5, 1);
    for (const b of [...l, ...far]) w.setTile("mulch", b.x, b.z);
    w.kindle(w.mulchOf(l[0])!), run(w, 40);
    expect(l.map((b) => [b.rich, !!w.mulchOf(b)])).toEqual(l.map(() => ["ash", false]));
    expect(!!w.mulchOf(far[0])).toBe(true);
  });
  it("시든 작물을 태우면 밭에 재가 남고, 들풀을 태우면 재가 떨어진다", () => {
    const { w } = make(), [b] = row(w, 17.5, 15.5, 1, "wheat");
    (b.dead = true), w.kindle(b), run(w, 25), expect([b.gone > 0, b.rich]).toEqual([true, "ash"]);
    w.lose(w.addFixture(20.5, 20.5, 0, 0.4, 0.5, "leaf", 1, { name: "weed-0", blocks: [] }), "ash");
    expect(w.loot.map((q) => q.kind)).toEqual(["ash"]);
  });
  it("시든 작물을 베면 섬유가 나온다. 곡식이면 짚이다", () => {
    const { w } = make(), [a] = row(w, 17.5, 15.5, 1, "carrot"), [b] = row(w, 19.5, 15.5, 1, "wheat");
    for (const q of [a, b]) (q.dead = true), w.lose(q, "cut");
    expect(w.loot.map((q) => q.kind)).toEqual(["fiber", "straw"]);
  });
  it("퇴비통: 넣은 만큼 3일 뒤에 나오고, 가득 차면 더 들어가지 않는다", () => {
    const { w, p } = make();
    (p.bag.composter = 1), (p.bag.fiber = 40), (p.bag.carrot = 3), lay(w, "composter", [16.5, 15.5]);
    const b = w.tileAt(16.5, 15.5)!, act = (deed: "rot" | "dig", item: Item | null = null) => run(w, 1.5, (n) => (n === 1 ? { deed, item } : {}));
    act("rot", "carrot"), act("rot", "fiber"), expect([p.bag.carrot, p.bag.fiber, w.binOf(b).all]).toEqual([0, 35, 8]);
    act("dig"), expect(p.bag.compost).toBe(0);
    w.dawn("sleep"), Object.assign(p, { x: 15.5, z: 15.5, yaw: yawOf(1, 0) }), act("rot", "fiber");
    w.dawn("sleep"), w.dawn("sleep"), Object.assign(p, { x: 15.5, z: 15.5, yaw: yawOf(1, 0) });
    act("dig"), expect([p.bag.compost, w.binOf(b).all, w.binOf(b).next]).toEqual([8, 5, 1]);
    for (let i = 0; i < 9; i++) w.rotIn(p, b, "fiber");
    expect([w.binOf(b).all, p.bag.fiber]).toEqual([BIN, 5]);
    w.pullTile(p, b), expect([p.bag.composter, p.bag.fiber]).toEqual([1, 35]);
  });
  it("밭을 없애면 깐 짚이 돌아오고, 다시 일궈도 거름은 남지 않는다", () => {
    const { w } = make(), [a, b] = row(w, 17.5, 15.5, 2);
    w.setTile("mulch", a.x, a.z), (b.rich = "compost"), w.raze(a.x, a.z), w.raze(b.x, b.z);
    expect([w.loot.map((q) => q.kind), w.mulchOf(a), w.addPlot(b.x, b.z).rich]).toEqual([["straw"], undefined, undefined]);
  });
  it("저장하고 불러와도, 함께 할 때 옮겨 적어도 그대로다", () => {
    const { w, p } = make(), [a, b] = row(w, 17.5, 15.5, 2, "carrot");
    (a.rich = "compost"), w.setTile("mulch", b.x, b.z), (b.moist = true), w.dawn("sleep");
    p.bag.fiber = 5, w.rotIn(p, w.setTile("composter", 20.5, 20.5), "fiber");
    const look = (o: World) => JSON.stringify([o.save().plots, o.save().tiles]), r = make().w, s = make().w;
    r.load(JSON.parse(JSON.stringify(w.save()))), expect(look(r)).toBe(look(w));
    s.restoreAll(w.snapshot()), expect(look(s)).toBe(look(w));
    expect(r.plots[1].kept).toBe(true);
  });
});
