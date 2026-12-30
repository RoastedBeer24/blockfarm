import { describe, expect, it } from "vitest";
import { weigh } from "../src/sim/liquid";
import { Pond } from "../src/sim/pond";
import { sinks } from "../src/sim/soak";
import { type Body, IDLE, type Input, KINDS, type Kind, World } from "../src/sim/world";

const make = (pond?: Pond) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], ...(pond && { pond }) } as never), p = w.join(1, 4.5, 34.5); w.flowing = false; if (pond) w.pond = pond; return { w, p }; };
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { const ev: World["events"] = []; for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), ev.push(...w.events); return ev; };
const pour = (w: World, x: number, z: number, kg: number) => w.streams.push({ who: 1, x, z, x1: x, z1: z, fx: 0, fz: 0, kg, all: kg, liquid: "water", t: 0 });
const ground = (w: World) => w.puddles.filter((q) => !q.spring).reduce((a, q) => a + weigh(q.r), 0), above = (w: World) => w.films.reduce((a, f) => a + f.kg + f.drip, 0);
const rock = (w: World, x: number, z: number, hi = 0.66): Body => { const s = 0.5, q = { p: [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]] as [number, number][], lo: 0, hi }; w.walls.add(q); return w.addFixture(x, z, 0, 0.54, hi, "stone", 90, { name: "rock", blocks: [q] }); };

describe("물건 위의 물", () => {
  it("바위에 부으면 윗면에 먼저 얹히고, 옆으로 흘러내려 바닥에 고인다. 물은 새로 생기지 않는다", () => {
    const { w } = make(), b = rock(w, 20, 20);
    pour(w, 20, 20, 6);
    let most = 0;
    const ev: World["events"] = [];
    for (let i = 0; i < 40; i++) ev.push(...run(w, 0.05)), (most = Math.max(most, above(w)));
    expect(most).toBeGreaterThan(2.5);
    expect(ev.some((e) => e.type === "sheet" && e.target === b.id && e.y > 0.6)).toBe(true);
    expect(ev.filter((e) => e.type === "cascade").length).toBeGreaterThan(3);
    run(w, 3);
    expect(ground(w)).toBeGreaterThan(4.6), expect(ground(w) + above(w)).toBeLessThanOrEqual(6.01);
    expect(w.puddles.every((q) => Math.max(Math.abs(q.x - 20), Math.abs(q.z - 20)) > 0.5)).toBe(true);
    run(w, 14), expect(w.films.length).toBe(0);
  });
  it("상자와 통나무 위도 같고, 물뿌리개로도 된다. 물건을 치우면 얹힌 물이 쏟아진다", () => {
    const { w, p } = make(), c = w.build("crate", 12, 12);
    pour(w, 12, 12, 4), run(w, 0.75), expect(w.films.map((f) => f.id)).toEqual([c.id]);
    w.lose(c, "broke"), run(w, 0.1), expect([w.films.length, ground(w) > 3.4]).toEqual([0, true]);
    const d = w.build("crate", 20, 20);
    (p.can = 3), w.sprinkle(p, 20, 20), expect(w.films.find((f) => f.id === d.id)!.kg).toBeCloseTo(0.9);
  });
  it("그릇에는 담기고, 집처럼 높은 것은 벽을 타고 바닥으로 간다", () => {
    const { w } = make(), t = w.build("pail", 12, 12);
    pour(w, 12, 12, 3), run(w, 1), expect([w.films.length, t.fill!.kg > 2.5]).toEqual([0, true]);
    rock(w, 25, 25, 3), pour(w, 25, 25, 3), run(w, 1), expect([w.films.length, ground(w) > 2]).toEqual([0, true]);
  });
  it("위에서 부으면 상자에 붙은 불이 꺼진다", () => {
    const { w } = make(), c = w.build("crate", 12, 12);
    w.kindle(c), run(w, 0.5), expect(c.state.burn).toBeGreaterThan(0);
    pour(w, 12, 12, 4), run(w, 1), expect(c.state.burn).toBe(0);
  });
});
describe("비탈과 합쳐지기", () => {
  const pond = new Pond([{ x: 20, z: 20, r: 3 }]);
  it("못 둘레에 부은 물은 비탈을 따라 못으로 흘러든다. 먼 데서는 가만히 있다", () => {
    const { w } = make(pond);
    w.spill(24.6, 20, 5, "water");
    const x0 = Math.min(...w.puddles.filter((q) => !q.spring).map((q) => q.x));
    run(w, 1.5), expect(Math.min(...w.puddles.filter((q) => !q.spring).map((q) => q.x))).toBeLessThan(x0 - 0.35);
    run(w, 7), expect(ground(w)).toBeLessThan(1);
    const v = make(pond).w;
    v.spill(33, 33, 5, "water"), run(v, 6), expect(ground(v)).toBeGreaterThan(3.8);
  });
  it("두 웅덩이가 만나면 튕기지 않고 한 덩어리로 가라앉는다", () => {
    const { w } = make();
    w.spill(19, 20, 5, "water"), w.spill(20.1, 20, 5, "water"), run(w, 6);
    const l = w.puddles.filter((q) => !q.spring);
    expect(Math.max(...l.map((q) => Math.hypot(q.vx ?? 0, q.vz ?? 0)))).toBeLessThan(0.12);
    const seen = new Set([0]);
    for (let i = 0; i < l.length; i++) l.forEach((a, m) => seen.has(m) && l.forEach((b, n) => Math.hypot(a.x - b.x, a.z - b.z) < (a.r + b.r) * 0.95 && seen.add(n)));
    expect(seen.size).toBe(l.length);
  });
});
describe("뜨고 가라앉기", () => {
  const pond = new Pond([{ x: 20, z: 20, r: 5 }]);
  const toss = (kind: Kind, form?: string) => { const { w } = make(pond), b = w.build(kind, 20, 23.4, 1, undefined, { form }); Object.assign(b, { vz: -4, vy: 2, fly: 0.3 }); run(w, 12); return { w, b, e: pond.edge(b.x, b.z) }; };
  it("돌은 던진 자리에 가라앉아 남고, 나무로 된 것은 물가로 떠밀려 나온다", () => {
    for (const k of ["stone", "rock", "boulder"] as Kind[]) expect(toss(k, k === "stone" ? "stone-0" : undefined).e, k).toBeLessThan(-1.2);
    for (const k of ["crate", "barrel", "log", "branch", "sign"] as Kind[]) expect(toss(k).e, k).toBeGreaterThan(-0.6);
  });
  it("종류마다 뜨는지가 재질과 맞는다", () => {
    const at = (kind: Kind, more: Partial<Body> = {}) => sinks({ ...KINDS[kind], kind, ...more } as Body);
    expect([at("stone"), at("rock"), at("boulder"), at("spark")]).toEqual([true, true, true, true]);
    expect([at("crate"), at("log"), at("bush"), at("chest"), at("pail", { fill: { liquid: "water", kg: 8, leak: 0 } })]).toEqual([false, false, false, false, false]);
    expect([at("jar", { fill: { liquid: "water", kg: 0, leak: 0 } }), at("jar", { fill: { liquid: "water", kg: 3, leak: 0 } })]).toEqual([false, true]);
    expect([at("bit", { form: "stone" }), at("bit", { form: "carrot" }), at("bit", { form: "stick" })]).toEqual([true, false, false]);
  });
  it("못에 떨어진 전리품은 무거워도 결국 물가에서 주울 수 있다", () => {
    const { w } = make(pond);
    for (const k of ["stone", "carrot"] as const) w.drop(k, 20, 21);
    run(w, 20), expect(w.loot.map((l) => pond.edge(l.x, l.z) > -0.95)).toEqual([true, true]);
  });
});
describe("우편함", () => {
  it("치거나, 태우거나, 터뜨리거나, 던져도 없어지지 않는다", () => {
    const { w } = make(), b = w.build("mailbox", 12, 12), f = w.addFixture(16, 16, 0, 0.34, 1.27, "wood", Infinity, { name: "mailbox", blocks: [] });
    for (const q of [b, f]) w.damage(q, 9999), w.kindle(q), w.lose(q, "broke"), w.lose(q, "ash");
    const o = w.build("oil", 12.9, 12);
    w.blast(o), run(w, 3), Object.assign(b, { y: 3, vy: -8, vx: 5 }), run(w, 3);
    expect([b.gone, f.gone, b.state.burn, f.state.burn]).toEqual([0, 0, 0, 0]);
  });
});
describe("물뿌리개 (68판)", () => {
  it("불붙은 홈통은 물을 뿌리면 꺼진다", () => {
    const w = new World({ w: 24, h: 24, high: () => false, blocks: [], tillable: () => true } as never), p = w.join(1, 10, 10); p.can = 5;
    const t = w.setTile("trough", 12.5, 10.5); (t.state.burn = 30), w.sprinkle(p, 12.5, 10.5), expect(t.state.burn).toBe(0);
  });
  it("홈통에 뿌리면 담기고, 물건에서 흘러내린 물은 몇 덩이로 모인다", () => {
    const w = new World({ w: 24, h: 24, high: () => false, blocks: [], tillable: () => true } as never), p = w.join(1, 10, 10); p.can = 20;
    const t = w.setTile("trough", 12.5, 10.5); w.link(12.5, 10.5), w.sprinkle(p, 12.5, 10.5);
    expect(w.puddles.length).toBe(0), expect(t.gone).toBeLessThanOrEqual(0);
    w.build("crate", 16.5, 10.5, 0);
    for (let k = 0; k < 4; k++) { w.sprinkle(p, 16.5, 10.5); for (let i = 0; i < 120; i++) w.tick(new Map()); }
    expect(w.puddles.length).toBeGreaterThan(0), expect(w.puddles.length).toBeLessThan(9);
  });
});
