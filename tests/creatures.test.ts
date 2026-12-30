// 생물의 틀: 분류, 길 찾기, 짐승류의 행동 (docs/creatures.md).
import { describe, expect, it } from "vitest";
import { born, CREATURES, type Creature, FAMILIES, familyOf } from "../src/sim/creatures";
import { Pond } from "../src/sim/pond";
import { IDLE, type Input, KINDS, World } from "../src/sim/world";

const box = (x0: number, z0: number, x1: number, z1: number, hi = 0.88) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi });
const make = (blocks: unknown[] = [], o: object = {}) => { const w = new World({ w: 40, h: 40, high: () => false, blocks, ...o } as never), p = w.join(1, 5, 5); w.flowing = false; return { w, p }; };
const goat = (w: World, x: number, z: number) => { const b = w.add("goat", x, z); b.life = born(x, z, -1, 1e9, 0); return b; };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) } as Input]])), out.push(...w.events), each(); return out; };
/** 네모난 우리. 남쪽에 문이 하나 있다. */
const PEN = (open: boolean) => [box(16, 16, 24, 16.1), box(16, 16, 16.1, 24), box(24, 16, 24.1, 24), box(16, 24, 19, 24.1), box(21, 24, 24.1, 24.1), ...(open ? [] : [box(19, 24, 21, 24.1)])];

describe("분류", () => {
  it("생물은 모두 분류에 들고, 크기와 무게가 물건의 표에 있다", () => { for (const k of Object.keys(CREATURES) as Creature[]) expect(FAMILIES[CREATURES[k].family], k).toBeTruthy(), expect(KINDS[k].mass, k).toBeGreaterThan(0); expect(CREATURES.slime.family).toBe("slime"); });
  it("갈래마다의 함수 이름이 겹치지 않는다", async () => {
    const seen = new Map<string, string>(), mods = import.meta.glob("../src/sim/*.ts", { eager: true }) as Record<string, Record<string, unknown>>, twice: string[] = [];
    const own = Object.getOwnPropertyNames(World.prototype);
    for (const [f, m] of Object.entries(mods)) for (const [name, v] of Object.entries(m)) if (v && typeof v === "object" && Object.values(v).length > 1 && Object.entries(v).every(([k, g]) => typeof g === "function" && own.includes(k))) for (const k of Object.keys(v)) seen.has(k) ? twice.push(`${k}: ${seen.get(k)}, ${f}`) : seen.set(k, `${f} ${name}`);
    expect(seen.size).toBeGreaterThan(100), expect(twice).toEqual([]);
  });
});
describe("길 찾기", () => {
  it("우리의 문으로 돌아 나가고, 문이 닫혀 있으면 길이 없다", () => {
    const { w } = make(PEN(true)), b = goat(w, 20, 18), way = w.route(b, 20, 12)!;
    expect(way.length).toBeGreaterThan(2), expect(way.some(([, z]) => z > 24)).toBe(true), expect(way.at(-1)).toEqual([20, 12]);
    const c = make(PEN(false)); expect(c.w.route(goat(c.w, 20, 18), 20, 12)).toBeNull();
  });
  it("연못과 무거운 물건을 돌아간다. 두꺼운 얼음은 건너간다", () => {
    const pond = new Pond([{ x: 20, z: 20, r: 4 }]), { w } = make([], { pond }); w.pond = pond; const b = goat(w, 13, 20);
    expect(w.route(b, 27, 20)!.length).toBeGreaterThan(1), (w.ice = 1), expect(w.route(b, 27, 20)).toEqual([[27, 20]]);
    const q = make(); q.w.build("boulder", 20, 20); const g = goat(q.w, 17, 20); expect(q.w.route(g, 23, 20)!.length).toBeGreaterThan(1);
  });
  it("한 번 찾는 데 오래 걸리지 않는다", () => { const { w } = make(PEN(false)), b = goat(w, 20, 18); for (let i = 0; i < 300; i++) w.build("crate", 1 + (i % 30) * 1.3, 26 + Math.floor(i / 30) * 1.2); w.route(b, 20, 12); const t = performance.now(); for (let i = 0; i < 20; i++) w.route(b, 20, 12); expect((performance.now() - t) / 20).toBeLessThan(12); });
});
describe("짐승류", () => {
  it("먹이를 든 사람을 우리의 문을 돌아 따라오고, 벽을 파고들지 않는다", () => {
    const { w, p } = make(PEN(true)), b = goat(w, 20, 18); Object.assign(p, { x: 20, z: 14 }); p.bag.carrot = 1; let deep = 0;
    run(w, 60 * 20, () => ({ item: "carrot" }), () => { const [x, z] = w.walls.settle(b.x, b.z, b.r, b.y, b.h); deep = Math.max(deep, Math.hypot(x - b.x, z - b.z)); });
    expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeLessThan(1.5), expect(deep).toBeLessThan(0.03);
    const far = make(), g = goat(far.w, 9, 5); run(far.w, 300, () => ({ item: "stone" })), expect(g.x).toBeCloseTo(9);
  });
  it("불을 보면 달아나고, 무기에는 다치지 않고 놀라기만 한다", () => {
    const { w } = make(), b = goat(w, 20, 20), f = w.build("campfire", 21, 20); f.state.burn = 300; run(w, 240); expect(Math.hypot(b.x - 21, b.z - 20)).toBeGreaterThan(2);
    const q = make(), g = goat(q.w, 6.1, 5); run(q.w, 120, (i) => ({ use: i === 0, aim: -Math.PI / 2 })); expect(g.left).toBe(g.hp), expect(g.x).toBeGreaterThan(7.5);
  });
  it("크게 다쳐도 죽지 않는다. 쓰러져 쉬다가 일어난다", () => { const { w } = make(), b = goat(w, 20, 20), e = (w.damage(b, 999), run(w, 60)); expect([b.gone, b.life!.mood]).toEqual([0, "down"]); expect(e.length).toBeGreaterThanOrEqual(0); run(w, 60 * 31), expect(b.life!.mood).not.toBe("down"), expect(b.left).toBeGreaterThan(10); });
  it("저절로 겨누는 공격과 몬스터에게만 거는 주문은 염소를 고르지 않는다", () => { const { w, p } = make(); goat(w, 6, 5); expect(w.foesNear(5, 5, 5)).toEqual([]), expect(w.lean(p, 0.3, 3)).toBe(0.3); });
  it("들고 던지면 땅에 내린 뒤 다시 걷는다", () => { const { w, p } = make(), b = goat(w, 6, 5); p.stats.str = 12; w.pickUp(p, b), expect(p.hold).toBe(b.id), run(w, 60 * 12), expect([p.hold, b.by, b.y]).toEqual([-1, 0, 0]); (b.life!.wait = 0), run(w, 600), expect(Math.hypot(b.x - 6, b.z - 5)).toBeGreaterThan(0.3); });
  it("모두 같은 계산이다: 옮겨 적은 세상에서도 똑같이 움직인다", () => { const { w } = make(PEN(true)), b = goat(w, 20, 18); b.life!.wait = 0; run(w, 300); const n = make(PEN(true)).w; n.restoreAll(JSON.parse(JSON.stringify(w.snapshot(), (_, v) => (v === Infinity ? 1e99 : v)))); run(w, 600), run(n, 600); const c = n.bodies.find((o) => o.kind === "goat")!; expect([c.x, c.z]).toEqual([b.x, b.z]), expect(familyOf(b).name).toBe("짐승류"); });
});
