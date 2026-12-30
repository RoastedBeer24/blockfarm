// 연장의 무게와 나무 밑동.
import { ART_LIST, blowOf, suits } from "../src/sim/arts";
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
    expect(by.map((w) => w.name)).toEqual(["단검", "낫", "성인", "짧은 활", "레이피어", "괭이", "작은 하프", "계약의 책", "롱소드", "수정구", "지팡이", "긴 봉", "떡갈나무 지팡이", "도끼", "철퇴", "곡괭이", "큰 도끼"]);
    const pace = (w: typeof AXE) => (w.work ?? w.blows[0]).time;
    expect(pace(SICKLE)).toBeLessThan(LONGSWORD.blows[0].time);
    expect(pace(LONGSWORD)).toBeLessThan(pace(PICK));
    expect(AXE.blows[0].time).toBeGreaterThan(LONGSWORD.blows[0].time);
    expect(SICKLE.blows[0].cost).toBeLessThan(HOE_TOOL.blows[0].cost);
    expect(HOE_TOOL.blows[0].cost).toBeLessThan(PICK.blows[0].cost);
    for (const [t, w] of TOOLS.entries()) for (const b of [...w.blows, ...w.air, ...ART_LIST.filter(([k]) => w.arm && suits(k, w.arm)).map(([k]) => blowOf(k, t))]) expect(b.from < b.to && b.to < b.free && b.free <= b.time, `${w.name} ${b.clip}`).toBe(true);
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
    // 흔들 것이 없다
    expect(w.targets(p)[0].list.map((k) => k.deed)).toEqual(["chop"]);
    const was = w.solid.filter((l) => l.kind === "log" && l.gone <= 0).length;
    chop(w, 5);
    expect(t.gone).toBeGreaterThan(0);
    expect(block.off).toBe(true);
    expect(w.solid.filter((l) => l.kind === "log" && l.gone <= 0).length).toBe(was + 1);
    // 누운 통나무를 치우면 갈 수 있다
    for (const l of w.solid) l.gone = 1e9;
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
describe("들고, 밟고, 부딪히고", () => {
  const field = (map: Partial<ConstructorParameters<typeof World>[0]> = {}) => { const w = new World({ w: 40, h: 30, high: () => false, blocks: [], ...map }), p = w.join(1, 10, 15); p.yaw = E; return { w, p }; };
  const grab = (w: World, kind: "crate" | "oil") => { const b = w.add(kind, 0, 0); (w.players[0].hold = b.id), (b.by = 1); return b; };
  it("불타는 것은 들고 있어도 타 없어지고, 불붙은 기름통은 손에서 터진다", () => {
    const a = field(), b = grab(a.w, "crate");
    b.state.burn = 5, run(a.w, 6);
    expect([b.gone > 0, a.p.hold, b.by]).toEqual([true, -1, 0]);
    const c = field(), d = grab(c.w, "oil");
    d.state.burn = 8;
    expect(run(c.w, 2).some((e) => e.type === "boom")).toBe(true);
    expect(c.p.hold).toBe(-1);
  });
  it("상자 위에 있으면 바닥의 기름에 미끄러지지 않고, 상자가 밀리면 함께 실려 간다", () => {
    const { w, p } = field(), c = w.add("crate", 10, 15);
    p.y = 0.72, w.spill(10, 15, 8, "oil"), run(w, 0.5);
    expect([w.slippery(p.x, p.z, p.y), w.slippery(p.x, p.z)]).toEqual([false, true]);
    w.puddles = [], (c.vz = 2.4), run(w, 0.4);
    expect(c.z).toBeGreaterThan(15.1);
    expect(Math.abs(p.z - c.z)).toBeLessThan(0.1);
    expect(p.speed).toBeLessThan(0.1);
  });
  it("구르는 통에 받힌 통은 넘어지고, 세게 찬 양동이는 쏟아지고, 언 통은 새지 않는다", () => {
    const { w, p } = field();
    p.x = 3;
    const a = w.add("barrel", 20, 15), b = w.add("barrel", 21.2, 15);
    Object.assign(a, { lying: true, h: 0.72, face: E, vx: 5 }), run(w, 1);
    expect(b.lying).toBe(true);
    const c = w.add("pail", 25, 15), d = w.add("water", 30, 15);
    w.fillTo(c, 8, "water"), w.kick(c, 1, 0, 5, 1), Object.assign(d, { lying: true, h: 0.72 }), (d.state.ice = 9), run(w, 2);
    expect(c.fill!.kg).toBeLessThan(0.5);
    expect(d.fill!.kg).toBe(24);
  });
  it("높은 땅에서 저장하면 높은 땅에서 깨어난다", () => {
    const high = { high: (x: number) => x > 12 }, a = field(high), b = field(high);
    (a.p.x = 14), (a.p.y = 1.5), run(a.w, 0.1);
    const q = structuredClone(a.w.save());
    for (const old of [false, true]) {
      if (old) delete q.who!.y;
      b.w.load(q), run(b.w, 0.1);
      expect([b.p.x, b.p.y]).toEqual([14, 1.5]);
    }
  });
  it("풀불은 바람을 타고 간다", () => {
    const { w, p } = field();
    p.x = 3;
    const l = Array.from({ length: 400 }, (_, i) => w.add("grass", 15 + (i % 20) * 0.5, 10 + Math.floor(i / 20) * 0.5));
    w.kindle(l[210]), run(w, 3);
    const lit = l.filter((b) => b.gone > 0 || b.state.burn > 0).map((b) => b.x - 20);
    expect(Math.max(...lit)).toBeGreaterThan(-Math.min(...lit) + 0.5);
  });
});
