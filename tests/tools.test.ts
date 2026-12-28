// 연장의 무게와 나무 밑동.
import { describe, expect, it } from "vitest";
import { AXE, HOE_TOOL, LONGSWORD, PICK, SICKLE, TOOLS } from "../src/sim/weapons";
import type { Block } from "../src/sim/shape";
import { IDLE, type Input, TICK, World, yawOf } from "../src/sim/world";
const E = yawOf(1, 0);
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { const seen: World["events"] = []; for (let n = 0; n < s / TICK; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), seen.push(...w.events); return seen; };
const grove = () => {
  const block: Block = { p: [[10.7, 14.7], [11.3, 14.7], [11.3, 15.3], [10.7, 15.3]], lo: 0, hi: 3 }, w = new World({ w: 40, h: 30, high: () => false, blocks: [block] }), p = w.join(1, 10, 15);
  p.yaw = E;
  return { w, p, block, t: w.addFixture(11, 15, 0, 0.3, 3, "tree", 150, { name: "tree-0", stump: true, blocks: [block] }) };
};
describe("무게", () => {
  it("무거운 것일수록 느리고 스태미나를 더 쓴다", () => {
    const by = [...TOOLS].sort((a, b) => a.mass - b.mass);
    expect(by.map((w) => w.name)).toEqual(["낫", "괭이", "롱소드", "도끼", "곡괭이"]);
    const pace = (w: typeof AXE) => (w.work ?? w.blows[0]).time;
    expect(pace(SICKLE)).toBeLessThan(LONGSWORD.blows[0].time);
    expect(pace(LONGSWORD)).toBeLessThan(pace(PICK));
    expect(AXE.blows[0].time).toBeGreaterThan(LONGSWORD.blows[0].time);
    expect(SICKLE.blows[0].cost).toBeLessThan(HOE_TOOL.blows[0].cost);
    expect(HOE_TOOL.blows[0].cost).toBeLessThan(PICK.blows[0].cost);
    for (const w of TOOLS) for (const b of [...w.blows, ...w.air, ...w.skills]) expect(b.from < b.to && b.to < b.free && b.free <= b.time, `${w.name} ${b.clip}`).toBe(true);
  });
  it("도끼는 제 연격이 있고, 벌목은 따로 휘두른다", () => {
    const { w, p } = grove();
    p.x = 3;
    const clips = run(w, 6, () => ({ wield: 1, use: true, aim: E })).flatMap((e) => (e.type === "swing" ? [e.move.clip] : []));
    expect(clips.slice(0, 4)).toEqual(["hew1", "hew2", "cleave", "hew1"]);
    const g = grove();
    const chop = run(g.w, 1.5, (n) => ({ wield: 1, deed: n === 3 ? "chop" : null })).flatMap((e) => (e.type === "swing" ? [e.move.clip] : []));
    expect(new Set(chop)).toEqual(new Set(["swing"]));
  });
});
describe("밑동", () => {
  const chop = (w: World, s: number) => run(w, s, (n) => ({ wield: 1, deed: n === 3 ? "chop" : null }));
  it("베면 밑동이 남고, 한 번 더 베면 뽑혀 길이 열린다", () => {
    const { w, p, t, block } = grove();
    chop(w, 9);
    expect([t.stump, t.gone, block.hi, !!block.off]).toEqual([true, 0, 0.6, false]);
    // 흔들 것도 사과도 없다
    expect(w.targets(p)[0].list.map((k) => k.deed)).toEqual(["chop"]);
    const was = p.bag.plank + w.loot.filter((l) => l.kind === "plank").length;
    chop(w, 5);
    expect(t.gone).toBeGreaterThan(0);
    expect(block.off).toBe(true);
    expect(p.bag.plank + w.loot.filter((l) => l.kind === "plank").length).toBe(was + 2);
    expect(w.canTill(11, 15)).toBe(true);
  });
  it("밑동은 사흘 뒤, 뽑은 자리는 이레 뒤에 다시 자라고, 그 자리를 쓰고 있으면 기다린다", () => {
    const a = grove();
    a.w.cutdown(a.t);
    for (let i = 0; i < 3; i++) a.w.dawn("sleep");
    expect([a.t.stump, a.t.h, a.block.hi]).toEqual([false, 3, 3]);
    a.w.cutdown(a.t), a.w.uproot(a.t);
    for (let i = 0; i < 6; i++) a.w.dawn("sleep");
    expect(a.t.gone).toBeGreaterThan(0);
    const c = a.w.add("crate", 11, 15);
    a.w.dawn("sleep"), a.w.dawn("sleep");
    expect(a.t.gone).toBeGreaterThan(0);
    c.x = 20, a.w.dawn("sleep");
    expect([a.t.gone, a.t.h]).toEqual([0, 3]);
  });
  it("저장하면 밑동과 뽑은 자리가 그대로 남고, 예전 저장의 벤 나무는 밑동이 된다", () => {
    const again = (f: (g: ReturnType<typeof grove>) => void, old = false) => { const a = grove(), b = grove(); f(a); const q = structuredClone(a.w.save()); if (old) q.fixed = [[1, 9, 0]]; b.w.load(q); return b; };
    const s = again((g) => g.w.cutdown(g.t));
    expect([s.t.stump, s.t.gone, s.block.hi]).toEqual([true, 0, 0.6]);
    const u = again((g) => (g.w.cutdown(g.t), g.w.uproot(g.t)));
    expect([u.t.gone > 0, u.block.off]).toEqual([true, true]);
    expect(again(() => {}, true).t.stump).toBe(true);
  });
});
