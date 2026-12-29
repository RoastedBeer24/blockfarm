import { describe, expect, it } from "vitest";
import { weigh } from "../src/sim/liquid";
import { Pond } from "../src/sim/pond";
import { IDLE, World } from "../src/sim/world";

const make = (pond: Pond | null = null) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], pond }); w.join(1, 5, 5); return w; };
const run = (w: World, s: number, f?: () => void) => { for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, IDLE]])), f?.(); };
const kg = (w: World) => w.puddles.reduce((a, q) => a + (q.spring ? 0 : weigh(q.r)), 0);
const life = (m: number) => { const w = make(); w.spill(20, 20, m, "water"); let t = 0; for (; t < 400 && kg(w) > 0; t++) run(w, 1); return t; };

describe("마르기", () => {
  it("많이 고인 물일수록 오래 간다", () => {
    const [a, b, c] = [life(1), life(8), life(24)];
    expect(a, "한 번 뿌린 물").toBeGreaterThan(25), expect(a).toBeLessThan(60);
    expect(b, "양동이").toBeGreaterThan(85), expect(b).toBeLessThan(170);
    expect(c, "큰 통").toBeGreaterThan(170), expect(c).toBeLessThan(330);
  });
  it("한꺼번에 사라지지 않고 조금씩 줄어든다", () => {
    const w = make();
    w.spill(20, 20, 8, "water");
    let was = kg(w), drop = 0;
    expect(was).toBeCloseTo(8, 1);
    for (let t = 0; t < 200; t++) run(w, 1), (drop = Math.max(drop, was - kg(w))), (was = kg(w));
    expect(drop).toBeLessThan(0.5);
  });
  it("기름은 물처럼 마르지 않는다", () => {
    const w = make();
    w.spill(20, 20, 4, "oil"), run(w, 60);
    expect(kg(w)).toBeGreaterThan(3.5);
  });
});
describe("연못", () => {
  const pond = () => new Pond([{ x: 20, z: 20, r: 3 }, { x: 23, z: 21, r: 2.4 }]);
  it("연못에 부은 물은 물결이 되고 웅덩이를 남기지 않는다", () => {
    const w = make(pond());
    w.spill(20, 20, 6, "water");
    expect(w.events.some((e) => e.type === "join")).toBe(true), expect(kg(w)).toBe(0);
  });
  it("물가에 쏟은 물은 흘러들고, 물 위에 남지 않는다", () => {
    const w = make(pond());
    w.spill(20, 16.7, 10, "water", 0, 1.5);
    let joined = 0, over = 0;
    run(w, 6, () => { joined += w.events.filter((e) => e.type === "join").length; for (const q of w.puddles) if (!q.spring && w.pond!.edge(q.x, q.z) < -0.9) over++; });
    expect(joined).toBeGreaterThan(3), expect(over).toBe(0), expect(kg(w)).toBeLessThan(6);
  });
  it("언 연못 위에서는 고인다", () => {
    const w = make(pond());
    w.ice = 0.6;
    w.spill(20, 20, 6, "water");
    expect(kg(w)).toBeGreaterThan(5);
  });
  it("기름은 연못에 떠 있고, 불이 붙는다", () => {
    const w = make(pond());
    w.spill(20, 20, 4, "oil"), run(w, 5);
    const q = w.puddles.filter((k) => k.liquid === "oil");
    expect(kg(w)).toBeGreaterThan(3.5);
    w.flare(q[0]), run(w, 1);
    expect(w.puddles.some((k) => k.liquid === "oil" && (k.burn ?? 0) > 0)).toBe(true);
  });
});
