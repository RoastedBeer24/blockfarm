import { describe, expect, it } from "vitest";
import { IDLE, type Input, RULES, safe, TICK, World, yawOf } from "../src/sim/world";

const make = (blocks: ConstructorParameters<typeof World>[0]["blocks"] = []) => new World({ w: 30, h: 30, high: () => false, blocks });
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => {
  const seen: World["events"] = [];
  for (let n = 0; n < Math.round(s / TICK); n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), seen.push(...w.events);
  return seen;
};
describe("움직임", () => {
  it("걷기보다 달리기가 빠르고 비스듬히 가도 같은 빠르기다", () => {
    const far = (i: Partial<Input>) => { const w = make(), p = w.join(1, 15, 15); run(w, 1, () => i); return Math.hypot(p.x - 15, p.z - 15); };
    expect(far({ mx: 1 })).toBeCloseTo(RULES.walk, 1);
    expect(far({ mx: 1, mz: 1 })).toBeCloseTo(RULES.walk, 1);
    expect(far({ mx: 1, run: true })).toBeCloseTo(RULES.run, 1);
  });
  it("구르기는 정한 거리만큼 가고 가운데에만 무적이다", () => {
    const w = make(), p = w.join(1, 15, 15), marks: boolean[] = [];
    for (let n = 0; n < 40; n++) w.tick(new Map([[1, { ...IDLE, mx: n < 2 ? 1 : 0, roll: n === 1 }]])), marks.push(safe(p));
    expect(p.x - 15).toBeGreaterThan(RULES.roll.far * 0.93);
    expect(p.x - 15).toBeLessThan(RULES.roll.far * 1.1);
    expect(marks.filter(Boolean).length * TICK).toBeCloseTo(0.25, 1);
  });
  it("벽을 뚫지 않는다", () => {
    const w = make([{ p: [[16, 0], [17, 0], [17, 30], [16, 30]], lo: 0, hi: 2 }]), p = w.join(1, 15, 15);
    let worst = 0;
    for (let n = 0; n < 600; n++) w.tick(new Map([[1, { ...IDLE, mx: 1, mz: Math.sin(n / 40), run: true, roll: n % 50 === 0 }]])), (worst = Math.max(worst, p.x));
    expect(worst).toBeLessThanOrEqual(16 - RULES.radius + 1e-3);
  });
});
describe("롱소드", () => {
  it("참격, 참격, 관통으로 이어지고 저항대로 들어간다", () => {
    const w = make();
    w.join(1, 15, 15);
    w.addDummy(16.2, 15);
    const hits = run(w, 2, (n) => ({ use: n % 20 === 0 && n < 60, aim: yawOf(1, 0) })).filter((e) => e.type === "hit");
    expect(hits.map((h) => h.type === "hit" && [h.kind, h.amount, h.precise])).toEqual([["slash", 10, false], ["slash", 10, false], ["pierce", 11, true]]);
  });
  it("등 뒤는 맞지 않고, 한 번 휘둘러 한 번만 맞는다", () => {
    const w = make();
    w.join(1, 15, 15);
    w.addDummy(13.8, 15);
    expect(run(w, 1, (n) => ({ use: n === 0, aim: yawOf(1, 0) })).filter((e) => e.type === "hit")).toHaveLength(0);
    expect(run(w, 1, (n) => ({ use: n === 0, aim: yawOf(-1, 0) })).filter((e) => e.type === "hit")).toHaveLength(1);
  });
  it("쉬면 첫 공격으로 돌아간다", () => {
    const w = make();
    w.join(1, 15, 15);
    const s = run(w, 3, (n) => ({ use: n === 0 || n === 120 })).filter((e) => e.type === "swing");
    expect(s.map((e) => e.type === "swing" && e.blow)).toEqual([0, 0]);
  });
  it("겨누지 않으면 가까운 허수아비에게 붙는다", () => {
    const w = make(), p = w.join(1, 15, 15);
    p.yaw = yawOf(1, 0);
    w.addDummy(16, 16);
    expect(run(w, 0.5, (n) => ({ use: n === 0 })).some((e) => e.type === "hit")).toBe(true);
  });
});
describe("스태미나", () => {
  it("바닥나면 지쳐서 구르지 못하고, 쉬면 찬다", () => {
    const w = make(), p = w.join(1, 15, 15);
    const e = run(w, 6, (n) => ({ roll: n % 8 === 0 }));
    expect(e.some((q) => q.type === "spent")).toBe(true);
    run(w, 4);
    expect(p.stamina).toBe(RULES.stamina);
  });
});
it("같은 입력이면 같은 결과다", () => {
  const go = () => { const w = make(), p = w.join(1, 15, 15); w.addDummy(16, 15); run(w, 5, (n) => ({ mx: Math.sin(n / 9), mz: Math.cos(n / 13), use: n % 23 === 0, roll: n % 71 === 0 })); return JSON.stringify(p) + JSON.stringify(w.targets); };
  expect(go()).toBe(go());
});
