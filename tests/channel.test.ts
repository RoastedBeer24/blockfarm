import { describe, expect, it } from "vitest";
import { STROKES, TROUGH } from "../src/sim/channel";
import { ALL, type Item } from "../src/sim/items";
import { Pond } from "../src/sim/pond";
import { IDLE, type Input, World, yawOf } from "../src/sim/world";
import { weigh } from "../src/sim/liquid";

const make = (o: { seasons?: boolean; clock?: number; day?: number } = {}) => {
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [], pond: new Pond([{ x: 30, z: 15.5, r: 4 }]), seasons: o.seasons }), p = w.join(1, 5, 5);
  (w.flowing = false), (w.clock = o.clock ?? 720), (w.day = o.day ?? 14), (w.luck = 7), (w.forced = "sun");
  for (const k of ALL) p.bag[k] = 50;
  return { w, p };
};
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { const ev: Record<string, number> = {}; for (let n = 0; n < s * 60; n++) { w.tick(new Map([[1, { ...IDLE, ...f(n) }]])); for (const e of w.events) ev[e.type] = (ev[e.type] ?? 0) + 1; } return ev; };
const lay = (w: World, k: Item, a: [number, number], b: [number, number] | null = null) => w.layTiles(w.me, k, a, b, 0);
const held = (w: World) => w.pipes().reduce((a, b) => a + b.fill!.kg, 0), at = (w: World, x: number, z = 15.5) => w.tileAt(x, z)!.fill!.kg, ground = (w: World) => w.puddles.reduce((a, q) => a + (q.spring ? 0 : weigh(q.r)), 0);

describe("물길", () => {
  it("한쪽에 부으면 끝까지 고르게 퍼지고, 양이 그대로다", () => {
    const { w } = make();
    lay(w, "trough", [10.5, 15.5], [24.5, 15.5]);
    w.tileAt(10.5, 15.5)!.fill!.kg = TROUGH, w.tileAt(11.5, 15.5)!.fill!.kg = TROUGH, w.tileAt(12.5, 15.5)!.fill!.kg = TROUGH;
    run(w, 25);
    expect(held(w)).toBeGreaterThan(5.85), expect(at(w, 24.5)).toBeGreaterThan(0.25), expect(at(w, 10.5)).toBeLessThan(0.6);
  });
  it("옆에 붙은 밭만 적시고, 한 칸에 0.5kg을 마신다", () => {
    const { w } = make();
    lay(w, "trough", [10.5, 15.5], [19.5, 15.5]);
    for (let x = 10; x < 20; x++) w.addPlot(x + 0.5, 14.5), w.addPlot(x + 0.5, 16.5), w.addPlot(x + 0.5, 18.5);
    expect(w.charge(w.tileAt(10.5, 15.5)!, 12, "water")).toBe(0);
    const ev = run(w, 40), wet = w.plots.filter((b) => b.moist);
    expect(wet.length).toBe(20), expect(wet.every((b) => b.z < 17)).toBe(true), expect(ev.soaked).toBe(20);
    expect(held(w)).toBeGreaterThan(1.85);
  });
  it("양동이로 부으면 담기고, 넘친 것만 흘러나온다", () => {
    const { w, p } = make();
    lay(w, "trough", [16.5, 15.5], [18.5, 15.5]);
    const b = w.build("pail", 15, 15.5);
    w.fillTo(b, 8, "water"), Object.assign(p, { x: 15.3, z: 15.5, yaw: yawOf(1, 0), hold: b.id }), (b.by = 1);
    run(w, 1.6, (n) => (n === 1 ? { use: true, pour: true, aim: yawOf(1, 0), far: 1.4 } : {}));
    expect(held(w)).toBeGreaterThan(5), expect(held(w) + ground(w)).toBeCloseTo(8, 0);
  });
  it("닫힌 마개는 막고, 열면 흐른다. 끝에서 열면 땅으로 쏟아진다", () => {
    const { w, p } = make();
    lay(w, "trough", [10.5, 15.5], [12.5, 15.5]), lay(w, "sluice", [13.5, 15.5]), lay(w, "trough", [14.5, 15.5], [16.5, 15.5]), lay(w, "sluice", [17.5, 15.5]);
    w.charge(w.tileAt(10.5, 15.5)!, 6, "water"), run(w, 5);
    expect([at(w, 14.5), at(w, 16.5)]).toEqual([0, 0]);
    w.swing(p, w.tileAt(13.5, 15.5)!), run(w, 15), expect(at(w, 16.5)).toBeGreaterThan(0.6), expect(ground(w)).toBe(0);
    w.swing(p, w.tileAt(17.5, 15.5)!), run(w, 15), expect(held(w)).toBeLessThan(1.6), expect(w.puddles.some((q) => !q.spring && q.x > 17.8)).toBe(true);
  });
  it("손펌프와 물레방아는 물가에만 선다", () => {
    const { w } = make();
    for (const k of ["pump", "wheel"] as Item[]) expect([w.canLay(k, 15.5, 15.5), w.canLay(k, 25.5, 15.5)], k).toEqual(["물가에 세운다", ""]);
  });
  it("펌프질을 이어서 하면 이어진 홈통이 차고, 곁의 그릇이 먼저 찬다", () => {
    const { w, p } = make();
    lay(w, "pump", [25.5, 15.5]), lay(w, "trough", [24.5, 15.5], [15.5, 15.5]);
    Object.assign(p, { x: 25.5, z: 16.5, yaw: yawOf(0, -1) });
    const ev = run(w, 7, (n) => (n === 1 ? { deed: "pump" } : {}));
    expect(ev.pumped).toBe(STROKES), expect(held(w)).toBeCloseTo(STROKES * 2, 0);
    const b = w.build("pail", 25.5, 14.6);
    run(w, 7, (n) => (n === 1 ? { deed: "pump" } : {})), expect(b.fill!.kg).toBeGreaterThan(b.cap! - 0.2);
  });
  it("물레방아는 아침에만 돌며 밭을 다 적신다. 아침마다 저절로 된다", () => {
    const { w } = make({ clock: 360 });
    lay(w, "wheel", [25.5, 15.5]), lay(w, "trough", [24.5, 15.5], [9.5, 15.5]);
    for (let x = 9; x < 25; x++) w.addPlot(x + 0.5, 14.5), w.addPlot(x + 0.5, 16.5);
    w.flowing = true;
    run(w, 60), expect(w.plots.every((b) => b.moist)).toBe(true), expect(held(w)).toBeLessThanOrEqual(16 * TROUGH + 0.01);
    w.dawn("sleep"), expect(w.plots.some((b) => b.moist)).toBe(false), run(w, 40), expect(w.plots.every((b) => b.moist)).toBe(true);
    for (const b of w.pipes()) b.fill!.kg = 0;
    w.clock = 720, run(w, 5), expect(held(w)).toBe(0);
  });
  it("겨울에는 얼어 멈추고, 비가 오면 고인다", () => {
    const { w } = make({ seasons: true, day: 90, clock: 400 });
    lay(w, "trough", [10.5, 15.5], [12.5, 15.5]), w.charge(w.tileAt(10.5, 15.5)!, 5, "water"), run(w, 90);
    expect(w.pipes().some((b) => b.state.ice! > 0)).toBe(true);
    const r = make({ seasons: true, day: 14 }).w;
    lay(r, "trough", [10.5, 15.5], [12.5, 15.5]), (r.forced = "rain"), run(r, 20), expect(held(r)).toBeGreaterThan(1);
  });
  it("기름을 흘리고 불을 붙이면 홈통을 따라 달린다. 부수면 쏟아진다", () => {
    const { w } = make();
    lay(w, "trough", [10.5, 15.5], [19.5, 15.5]), w.charge(w.tileAt(10.5, 15.5)!, 10, "oil"), run(w, 5);
    w.kindle(w.tileAt(10.5, 15.5)!), run(w, 6), expect(w.pipes().filter((b) => b.state.burn > 0).length).toBeGreaterThan(8);
    const v = make().w;
    lay(v, "trough", [10.5, 15.5]), (v.tileAt(10.5, 15.5)!.fill!.kg = 2), v.lose(v.tileAt(10.5, 15.5)!, "broke"), expect(ground(v)).toBeCloseTo(2, 1);
  });
  it("홈통은 밟고 넘어가고, 저장해도 담긴 물이 그대로다", () => {
    const { w, p } = make();
    lay(w, "trough", [16.5, 10.5], [16.5, 20.5]), w.charge(w.tileAt(16.5, 15.5)!, 7, "water");
    Object.assign(p, { x: 15, z: 15.5 }), run(w, 1.5, () => ({ mx: 1 })), expect(p.x).toBeGreaterThan(17.5);
    const v = make().w;
    v.load(JSON.parse(JSON.stringify(w.save()))), expect(held(v)).toBeCloseTo(held(w), 1);
    const u = make().w;
    u.restoreAll(w.snapshot());
    for (const q of [w, u]) for (let n = 0; n < 120; n++) q.tick(new Map([[1, IDLE]]));
    expect(u.print()).toBe(w.print()), expect(held(u)).toBe(held(w));
  });
});
