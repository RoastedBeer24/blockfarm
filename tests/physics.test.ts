import { describe, expect, it } from "vitest";
import { Pond } from "../src/sim/pond";
import { type Body, IDLE, type Input, type Kind, World } from "../src/sim/world";

const box = (x0: number, z0: number, x1: number, z1: number, hi: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][], lo: 0, hi });
type Where = "땅" | "물" | "언 못" | "벽" | "덤불";
const make = (at: Where) => {
  const pond = at === "물" || at === "언 못" ? new Pond([{ x: 26, z: 20, r: 5 }]) : undefined;
  const w = new World({ w: 40, h: 40, high: () => false, blocks: at === "벽" ? [box(23, 17, 24, 23, 3)] : [], ...(pond && { pond }) } as never), p = w.join(1, 20, 20);
  if (pond) w.pond = pond;
  if (at === "언 못") w.ice = 1;
  (w.flowing = false), (p.stats.str = 20);
  return { w, p };
};
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { const ev: World["events"] = []; for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), ev.push(...w.events); return ev; };
/** 같은 것을 여러 번 던진다. */
const toss = (at: Where, kind: Kind, times: number, form?: string) => {
  const { w, p } = make(at), b = w.build(kind, 20, 21, 0, undefined, { form }), ev: World["events"] = [];
  if (at === "덤불") w.addFixture(23, 20, 0, 0.5, 0.8, "leaf", 1, { name: "bush", blocks: [] });
  for (let i = 0; i < times && b.gone <= 0; i++) Object.assign(p, { x: 20, z: 20, act: "none", stamina: 100, health: 100, hold: b.id }), (b.by = 1), ev.push(...run(w, 3, (n) => ({ use: n === 0, aim: -Math.PI / 2, far: at === "물" || at === "언 못" ? 5 : 3 })));
  return { w, b, ev };
};
const WOODEN: Kind[] = ["crate", "barrel", "chest", "bench", "saw", "sign", "bin", "pail", "branch", "log"];

describe("떨어지고 부딪힐 때", () => {
  it("나무로 된 것은 흙에 던져서는 부서지지 않는다. 항아리는 깨진다", () => {
    for (const k of WOODEN) expect(toss("땅", k, 5).b.gone, k).toBe(0);
    expect(toss("땅", "jar", 1).b.gone).toBeGreaterThan(0);
  });
  it("물에는 무엇을 던져도 부서지지 않는다", () => {
    for (const k of [...WOODEN, "jar", "stone", "rock", "bush"] as Kind[]) { const { b, ev } = toss("물", k, 5, k === "stone" ? "stone-0" : undefined); expect(b.gone, k).toBe(0), expect(b.left, k).toBe(b.hp), expect(ev.some((e) => e.type === "plop"), k).toBe(true); }
  });
  it("돌벽에 거듭 던지면 상자는 부서지지만 한 번에는 아니다. 통나무는 몇 번이든 멀쩡하다", () => {
    expect(toss("벽", "crate", 1).b.gone).toBe(0), expect(toss("벽", "crate", 12).b.gone).toBeGreaterThan(0);
    const { w, b } = toss("벽", "log", 12);
    expect([b.gone, b.left, w.loot.length]).toEqual([0, b.hp, 0]);
  });
  it("통나무는 내려치거나 바위에 맞아도 쪼개지지 않고, 도끼로 쳐야 장작이 된다", () => {
    const { w, p } = make("땅"), b = w.build("log", 21, 20), r = w.build("rock", 25, 20);
    for (let i = 0; i < 6; i++) Object.assign(r, { x: 24, z: 20, vx: -8, fly: 0.3 }), Object.assign(b, { x: 22, z: 20, vx: 0 }), run(w, 1);
    expect(b.left).toBe(b.hp);
    (p.hold = b.id), (b.by = 1);
    for (let i = 0; i < 4; i++) (p.stamina = 100), run(w, 1.5, (n) => ({ shove: n === 0, aim: 0 }));
    expect(b.left).toBe(b.hp);
    w.free(p, b), Object.assign(b, { x: p.x + 0.9, z: p.z, y: 0, vx: 0, vz: 0, vy: 0 });
    for (let i = 0; i < 20 && b.gone <= 0; i++) (p.stamina = 100), Object.assign(b, { x: p.x + 0.9, z: p.z, vx: 0, vz: 0 }), run(w, 1.2, (n) => ({ wield: n === 0 ? 1 : null, use: n === 3, aim: -Math.PI / 2 }));
    expect(b.gone).toBeGreaterThan(0), expect([...w.loot.map((l) => l.kind), ...Array(p.bag.firewood).fill("firewood")]).toContain("firewood");
  });
  it("덤불에 떨어지면 항아리도 멀쩡하다", () => {
    const { w } = make("땅"), jar = w.build("jar", 23, 20, 1.5);
    w.addFixture(23, 20, 0, 0.5, 0.8, "leaf", 1, { name: "bush", blocks: [] }), run(w, 2);
    expect(jar.gone).toBe(0);
  });
  it("던진 돌에 맞은 항아리와 상자는 상한다", () => {
    const hit = (k: Kind) => { const { w } = make("땅"), o = w.build(k, 24, 20), s = w.build("stone", 22, 20, 0.2, undefined, { form: "stone-0" }); Object.assign(s, { vx: 14, vy: 1, fly: 0.3 }), run(w, 1); return o; };
    expect(hit("jar").gone).toBeGreaterThan(0), expect(hit("crate").left).toBeLessThan(hit("crate").hp);
  });
});
describe("물과 얼음", () => {
  it("두꺼운 얼음에서는 물이 튀지 않고 미끄러지며, 얇은 얼음은 무거운 것이 떨어지면 깨진다", () => {
    const { ev, w } = toss("언 못", "crate", 1);
    expect([ev.some((e) => e.type === "plop"), w.holes.length]).toEqual([false, 0]);
    const drop = (k: Kind, form?: string) => { const { w: v } = make("언 못"); v.ice = 0.22; const b = v.build(k, 26, 20, 1.4, undefined, { form }); const e = run(v, 2); return { v, b, e }; };
    const heavy = drop("boulder"), light = drop("branch");
    expect([heavy.v.holes.length, heavy.e.some((e) => e.type === "crack")]).toEqual([1, true]), expect(light.v.holes.length).toBe(0);
  });
  it("불붙은 상자를 못에 던지면 불이 꺼지고, 젖은 채 떠 있다", () => {
    const { w } = make("물"), b = w.build("crate", 25, 20, 1.2);
    w.kindle(b), expect(b.state.burn).toBeGreaterThan(0), run(w, 1.5);
    expect([b.state.burn, b.state.wet > 0, b.gone]).toEqual([0, true, 0]);
  });
});
describe("불과 얼음, 둥근 것", () => {
  it("언 못 위에 피운 불은 얼음을 녹여 구멍을 내고 꺼진다", () => {
    const { w } = make("언 못"), f = w.build("campfire", 26, 20);
    (f.state.burn = 300), run(w, 5), expect(f.state.burn).toBeGreaterThan(0);
    run(w, 14), expect([w.holes.filter((h) => h.k >= 1).length, f.state.burn, f.fuel! > 200]).toEqual([1, 0, true]);
  });
  it("통나무 하나 위에는 통나무가 얹히지 않지만, 둘에 걸치면 쌓인다", () => {
    const { w } = make("땅"), log = (x: number, y: number) => Object.assign(w.build("log", x, 24, y), { face: Math.PI / 2 });
    log(12, 0);
    const lone = log(12.05, 0.72);
    log(20, 0), log(20.74, 0);
    const pile = log(20.37, 0.72);
    run(w, 3), expect(lone.y).toBeLessThan(0.05), expect(pile.y).toBeGreaterThan(0.6);
  });
});
describe("무게", () => {
  it("보관 상자는 든 만큼 무거워지고, 비우면 돌아온다. 저장해도 그대로다", () => {
    const { w, p } = make("땅"), b = w.build("chest", 20, 21), empty = b.mass;
    p.bag.stone = 60, run(w, 0.05, () => ({ trade: { box: b.id, put: "stone", all: true } }));
    const full = b.mass;
    expect(full).toBeGreaterThan(empty + 15);
    const v = make("땅").w;
    v.load(JSON.parse(JSON.stringify(w.save()))), expect(v.bodies.find((o) => o.kind === "chest")!.mass).toBeCloseTo(full);
    run(w, 0.05, () => ({ trade: { box: b.id, empty: true } })), expect(b.mass).toBeCloseTo(empty);
  });
  it("밑의 것을 치우면 얹힌 것이 떨어진다", () => {
    const { w } = make("땅"), a = w.build("crate", 24, 20), b: Body = w.build("crate", 24, 20, a.h);
    run(w, 0.3), expect(b.y).toBeGreaterThan(0.6), w.lose(a, "broke"), run(w, 1), expect(b.y).toBeLessThan(0.01), expect(b.gone).toBe(0);
  });
});
