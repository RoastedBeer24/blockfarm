import { describe, expect, it } from "vitest";
import { ROOM, STORE } from "../src/sim/chest";
import { ALL, CROPS, type Crop, isCrop, type Item, ITEM } from "../src/sim/items";
import { type Body, IDLE, type Input, World } from "../src/sim/world";

const yard = () => {
  const w = new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [] });
  w.join(1, 15, 15);
  for (const k of ALL) w.me.bag[k] = 0;
  return w;
};
const trade = (w: World, t: NonNullable<Input["trade"]>) => w.tick(new Map([[1, { ...IDLE, trade: t }]]));
const wait = (w: World, s: number) => { for (let i = 0; i < s * 60; i++) w.tick(new Map([[1, { ...IDLE }]])); };
const kept = (b: Body) => b.store!;

describe("보관 상자", () => {
  it("작업대에서 만들어 놓고, 열고, 넣고, 꺼낸다", () => {
    const w = yard(), p = w.me;
    w.build("bench", 16.2, 15), (p.bag.plank = 10), (p.bag.stone = 1);
    w.tick(new Map([[1, { ...IDLE, craft: { make: "chest" as Item, count: 1 } }]])), wait(w, 3);
    expect([p.bag.chest, p.bag.plank, p.bag.stone]).toEqual([1, 0, 0]);
    w.tick(new Map([[1, { ...IDLE, item: "chest", deed: "place", at: [15, 16.2], turn: 0 }]])), wait(w, 1);
    const b = w.bodies.find((q) => q.kind === "chest" && q.gone <= 0)!;
    expect(b).toBeTruthy();
    w.events = [];
    let opened = false;
    w.tick(new Map([[1, { ...IDLE, deed: "open", mark: `b${b.id}` }]]));
    for (let i = 0; i < 60; i++) (opened ||= w.events.some((e) => e.type === "work" && e.deed === "open" && e.target === b.id)), w.tick(new Map([[1, { ...IDLE }]]));
    expect(opened).toBe(true);
    p.bag.carrot = 7;
    trade(w, { box: b.id, put: "carrot" });
    expect([p.bag.carrot, kept(b).carrot]).toEqual([6, 1]);
    trade(w, { box: b.id, put: "carrot", all: true });
    expect([p.bag.carrot, kept(b).carrot]).toEqual([0, 7]);
    trade(w, { box: b.id, take: "carrot" });
    expect([p.bag.carrot, kept(b).carrot]).toEqual([1, 6]);
    trade(w, { box: b.id, same: true });
    expect([p.bag.carrot, kept(b).carrot]).toEqual([0, 7]);
    trade(w, { box: b.id, empty: true });
    expect([p.bag.carrot, kept(b)]).toEqual([7, {}]);
  });
  it("멀리 있거나, 타거나, 들려 있거나, 상자가 아니면 열리지 않는다", () => {
    const w = yard(), p = w.me, b = w.build("chest", 16, 15), box = b.id, no = () => { p.bag.carrot = 1, trade(w, { box, put: "carrot" }); const ok = p.bag.carrot === 0; b.store = {}; return ok; };
    expect(no()).toBe(true);
    p.x = 5; expect(no()).toBe(false); p.x = 15;
    b.state.burn = 9; expect(no()).toBe(false); b.state.burn = 0;
    b.by = 1; expect(no()).toBe(false); b.by = 0;
    for (const odd of [w.build("crate", 15, 16.2).id, 9999, -1]) p.bag.carrot = 1, trade(w, { box: odd, put: "carrot" }), expect(p.bag.carrot).toBe(1);
  });
  it("칸 수를 넘지 않고, 무엇도 늘거나 줄지 않는다", () => {
    const w = yard(), p = w.me, b = w.build("chest", 16, 15), sum = () => ALL.reduce((a, k) => a + p.bag[k] + (kept(b)[k] ?? 0), 0);
    ALL.slice(0, STORE + 5).forEach((k) => (p.bag[k] = 2));
    const all = sum();
    for (const k of ALL.slice(0, STORE + 5)) trade(w, { box: b.id, put: k, all: true });
    expect(Object.keys(kept(b)).length).toBe(STORE);
    expect(sum()).toBe(all);
    ALL.slice(STORE + 5, STORE + ROOM).forEach((k) => (p.bag[k] = 1));
    trade(w, { box: b.id, empty: true });
    expect(ALL.filter((k) => p.bag[k] > 0).length).toBe(ROOM);
    expect(Object.keys(kept(b)).length).toBeGreaterThan(0);
  });
  it("든 것이 있으면 가방에 넣을 수 없고, 비면 넣을 수 있다", () => {
    const w = yard(), p = w.me, b = w.build("chest", 16, 15);
    b.store = { carrot: 3 };
    w.stow(p, b);
    expect([p.bag.chest, b.gone]).toEqual([0, 0]);
    b.store = {};
    w.stow(p, b);
    expect(p.bag.chest).toBe(1);
    // 없어진 몸을 도로 쓸 때 예전에 든 것이 남지 않는다
    expect(w.build("chest", 17, 15).store).toEqual({});
  });
  it("부서지거나 타면 든 것이 묶음으로 쏟아져 모두 줍는다. 오래 떨어져 있던 것이 많아도 잃지 않는다", () => {
    for (const how of ["broke", "ash"] as const) {
      const w = yard(), p = w.me, b = w.build("chest", 16, 15), list = ALL.filter((k) => !ITEM[k].place && k !== "plank" && k !== "coal").slice(0, STORE);
      p.x = 4;
      for (let i = 0; i < 119; i++) w.drop("straw", 25, 25);
      b.store = Object.fromEntries(list.map((k, i) => [k, i + 1]));
      w.lose(b, how), wait(w, 1.5);
      expect(w.loot.length).toBeLessThanOrEqual(120);
      for (let i = 0; i < 40; i++) (p.x = 13 + (i % 7)), (p.z = 12.5 + Math.floor(i / 7)), wait(w, 0.6);
      list.forEach((k, i) => expect(p.bag[k], `${how} ${k}`).toBe(i + 1));
    }
  });
  it("쓰던 물건은 남은 튼튼함까지 그대로 오간다", () => {
    const w = yard(), p = w.me, b = w.build("chest", 16, 15);
    (p.bag.pail = 2), (p.worn.pail = [[5, 0]]);
    trade(w, { box: b.id, put: "pail", all: true });
    expect([b.worn!.pail, p.worn.pail]).toEqual([[[5, 0]], []]);
    trade(w, { box: b.id, take: "pail" });
    expect([p.worn.pail, p.bag.pail, kept(b).pail]).toEqual([[[5, 0]], 1, 1]);
  });
  it("저장했다가 불러오고, 통째로 옮겨 적어도 같다", () => {
    const w = yard(), b = w.build("chest", 16, 15);
    (b.store = { carrot: 4, plank: 9 }), (b.worn = {}), (w.book = { carrot: 11 }), w.loot.push({ id: 9, kind: "stone", x: 9, y: 0, z: 9, vx: 0, vy: 0, vz: 0, t: 1, n: 6 });
    const q = JSON.parse(JSON.stringify(w.save())), v = yard();
    v.load(q);
    const c = v.bodies.find((o) => o.kind === "chest" && o.gone <= 0)!;
    expect([c.store, v.book, v.loot[0].n]).toEqual([{ carrot: 4, plank: 9 }, { carrot: 11 }, 6]);
    const u = yard();
    u.restoreAll(w.snapshot());
    expect([u.bodies[b.id].store, u.book, u.print()]).toEqual([b.store, w.book, w.print()]);
    u.bodies[b.id].store!.carrot = 5;
    expect(u.print()).not.toBe(w.print());
  });
});
describe("작물 도감", () => {
  it("모든 작물은 거두면 도감에 적히고, 처음 한 번만 알린다", () => {
    const w = yard(), p = w.me;
    for (const k of Object.keys(CROPS) as Crop[]) for (const first of [true, false]) {
      const b = w.addPlot(15.5, 16.5, CROPS[k].bed);
      w.raise(b, k, 1), (w.events = []);
      const was = w.book[k] ?? 0;
      w.reapOne(p, b);
      expect(w.events.some((e) => e.type === "first" && e.crop === k), k).toBe(first);
      expect(w.book[k]!, k).toBeGreaterThan(was);
      if (b.gone <= 0) w.lose(b, "harvest");
      w.clearPlot(b), (w.loot = []);
    }
    expect(Object.keys(w.book).length).toBe(Object.keys(CROPS).length);
  });
  it("도감이 없던 저장은 가방에 있는 작물부터 적는다", () => {
    const w = yard(), v = yard();
    (w.me.bag.tomato = 3), (w.me.bag.plank = 2);
    const q = JSON.parse(JSON.stringify(w.save()));
    delete q.book;
    v.load(q);
    expect(v.book).toEqual({ tomato: 3 });
    expect(isCrop("tomato")).toBe(true);
  });
});
describe("쓰레기통", () => {
  it("버린 것은 가방에서 없어지고, 마지막에 버린 것만 되찾는다. 날이 바뀌면 아주 없어진다", () => {
    const w = new World({ w: 20, h: 20, high: () => false, blocks: [] } as never), p = w.join(1, 10, 10), go = (trade: unknown) => w.tick(new Map([[1, { ...IDLE, trade } as never]]));
    (p.bag.fiber = 12), (p.bag.carrot = 3), (p.bag.torch = 2), (p.worn.torch = [[5, 9]]);
    go({ trash: "fiber", all: true }), expect([p.bag.fiber, p.trash?.n]).toEqual([0, 12]);
    go({ restore: true }), expect([p.bag.fiber, p.trash]).toEqual([12, null]);
    go({ trash: "carrot" }), go({ trash: "carrot" }), expect([p.bag.carrot, p.trash?.n]).toEqual([1, 2]);
    // 쓰던 것은 남은 만큼도 함께 돌아온다
    go({ trash: "torch", all: true }), expect(p.trash?.k).toBe("torch"), go({ restore: true }), expect(p.worn.torch).toEqual([[5, 9]]), expect(p.bag.carrot).toBe(1);
    go({ trash: "torch", all: true }), w.dawn("sleep"), go({ restore: true }), expect(p.bag.torch).toBe(0);
  });
});
