// 가방의 물건의 무게와 재질: 가볍고 무른 것은 단단한 것을 상하게 하지 못한다 (docs/world-rules.md).
import { describe, expect, it } from "vitest";
import { flies, substance } from "../src/sim/heft";
import { ALL, ITEM, type Item } from "../src/sim/items";
import { dents, NATURE } from "../src/sim/matter";
import { type Body, IDLE, type Input, World } from "../src/sim/world";

const box = (x0: number, z0: number, x1: number, z1: number, hi: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][], lo: 0, hi });
const make = () => {
  const wall = box(13, 8, 15, 12, 3), w = new World({ w: 24, h: 24, high: () => false, blocks: [wall] } as never), p = w.join(1, 10, 10);
  return { w, p, house: w.addFixture(14, 10, 0, 1.4, 3, "wood", 600, { name: "house", blocks: [wall], safe: false }) };
};
const run = (w: World, s: number, f: Partial<Input> = {}) => { for (let i = 0; i < s * 60; i++) w.tick(new Map([[1, { ...IDLE, ...f } as Input]])); };
const hurl = (w: World, k: Item): Body => { const p = w.me; p.bag[k] = 1; const b = w.palm(p, k); (b.by = p.id), (p.hold = b.id), (p.yaw = -Math.PI / 2), (p.far = 10), w.fling(p, b), (b.y = 0.9); return b; };

describe("던지기", () => {
  it("가방의 물건은 무엇을 던져도 집에 흠이 나지 않는다", () => {
    for (const k of ALL.filter((q) => !ITEM[q].place)) { const { w, house } = make(); hurl(w, k); for (let i = 0; i < 50; i++) for (const b of w.solid) if (b.kind === "bit" && b.gone <= 0) w.drift(b); expect(house.left, k).toBe(600); }
  });
  it("집은 도끼로만 상한다", () => {
    const hit = (wield: number) => { const { w, p, house } = make(); (p.x = 12.4), w.giveArms(); for (let i = 0; i < 60; i++) w.tick(new Map([[1, { ...IDLE, use: i === 2, aim: -Math.PI / 2, wield } as Input]])); return 600 - house.left; };
    expect([hit(0), hit(3), hit(7)]).toEqual([0, 0, 0]), expect(hit(1)).toBeGreaterThan(20);
  });
  it("모든 물건에 말이 되는 무게와 재질이 있다", () => {
    for (const k of ALL) { const [kg, m] = substance(k); expect(kg, k).toBeGreaterThan(0), expect(kg, k).toBeLessThan(15), expect(NATURE[m], k).toBeTruthy(); }
    expect(substance("fiber")[0]).toBeLessThan(0.2), expect(substance("stone")[1]).toBe("stone"), expect(substance("carrot")[1]).toBe("pulp");
  });
  it("돌은 팻말을 상하게 하고, 섬유와 당근은 아니다", () => {
    const hit = (k: Item) => { const [kg, m] = substance(k); return dents(16, kg, NATURE[m].hard, "wood", 34); };
    expect([hit("stone"), hit("plank"), hit("fiber"), hit("carrot"), hit("seedCarrot")]).toEqual([true, true, false, false, false]);
  });
  it("성긴 것은 가까이에만 떨어진다", () => {
    expect(flies(...substance("fiber"))).toBeLessThan(0.6), expect(flies(...substance("stone"))).toBe(1);
    const far = (k: Item) => { const w = new World({ w: 40, h: 24, high: () => false, blocks: [] } as never); w.join(1, 5, 10); hurl(w, k); run(w, 3); return w.loot[0].x - 5; };
    expect(far("fiber")).toBeLessThan(far("stone") * 0.6);
  });
  it("무른 것에 맞은 슬라임은 다치지도 굳지도 않는다", () => {
    const w = new World({ w: 24, h: 24, high: () => false, blocks: [] } as never); w.join(1, 10, 10);
    const s = w.add("slime", 12, 10), was = s.left; hurl(w, "fiber"); run(w, 1); expect(s.left).toBe(was);
  });
});
describe("불 곁에 떨어진 것", () => {
  it("섬유가 먼저 타고, 나뭇가지가 다음이고, 돌은 남는다. 떨어진 데가 멀면 타지 않는다", () => {
    const w = new World({ w: 24, h: 24, high: () => false, blocks: [] } as never); w.join(1, 3, 3);
    const f = w.build("campfire", 12, 12, 0); f.state.burn = 900;
    const lay = (k: Item, x: number, z: number) => w.loot.push({ id: 900 + w.loot.length, kind: k, x, y: 0, z, vx: 0, vy: 0, vz: 0, t: 1 });
    lay("skewer", 12.6, 12), lay("rope", 12, 12.6), lay("stone", 11.4, 12), lay("rope", 12, 15);
    const has = (k: Item) => w.loot.filter((l) => l.kind === k).length;
    run(w, 5.5), expect([has("rope"), has("skewer")]).toEqual([1, 1]), run(w, 8), expect([has("rope"), has("skewer"), has("stone")]).toEqual([1, 0, 1]);
  });
});
