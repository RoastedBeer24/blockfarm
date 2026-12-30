// 생물의 틀: 분류, 길 찾기, 짐승류의 행동 (docs/creatures.md).
import { describe, expect, it } from "vitest";
import { born, CREATURES, type Creature, FAMILIES, familyOf } from "../src/sim/creatures";
import { Pond } from "../src/sim/pond";
import { TOOLS } from "../src/sim/weapons";
import { IDLE, type Input, KINDS, RULES, World } from "../src/sim/world";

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
  it("진짜 울타리의 열린 문을 지나가고, 닫힌 문은 지나지 못한다", () => {
    const { w, p } = make(); w.bed = { x: 2, z: 2 } as never;
    const set = (name: string, x: number, z: number, turn = 0) => w.setTile(name, x + 0.5, z + 0.5, "oak" as never, turn);
    for (let i = 16; i <= 23; i++) for (const [x, z] of [[i, 16], [i, 23], [16, i], [23, i]]) if (!w.tileAt(x + 0.5, z + 0.5)) set(x === 20 && z === 23 ? "gate" : "rail", x, z);
    for (const t of w.tiles) w.link(t.x, t.z);
    const gate = w.tileAt(20.5, 23.5)!, b = goat(w, 19.5, 19.5); expect(w.route(b, 20, 27)).toBeNull();
    w.swing(p, gate), expect(gate.open).toBe(true), expect(w.route(b, 20, 27)).not.toBeNull();
    Object.assign(p, { x: 20.5, z: 25 }), (p.bag.carrot = 1), run(w, 60 * 12, () => ({ item: "carrot" })), expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeLessThan(1.5), expect(b.z).toBeGreaterThan(23.6);
  });
  it("한 번 찾는 데 오래 걸리지 않는다", () => { const { w } = make(PEN(false)), b = goat(w, 20, 18); for (let i = 0; i < 300; i++) w.build("crate", 1 + (i % 30) * 1.3, 26 + Math.floor(i / 30) * 1.2); w.route(b, 20, 12); const t = performance.now(); for (let i = 0; i < 20; i++) w.route(b, 20, 12); expect((performance.now() - t) / 20).toBeLessThan(12); });
});
it("나올 자리에 물건이 있으면 몸만 남기지 않는다", () => {
  const { w } = make([], { zones: [{ name: "", x0: 10, z0: 10, x1: 14, z1: 14, foe: "slime", max: 2, every: 0.1 }] });
  for (let i = 0; i < 16; i++) w.build("crate", 10.5 + (i % 4), 10.5 + Math.floor(i / 4)); run(w, 600), expect(w.solid.filter((b) => b.kind === "slime" && !b.life).length).toBe(0);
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
  it("불에 바짝 붙어 있어도, 몸에 불이 붙어도 달아난다", () => {
    for (const at of [0.8, 0.9, 1]) { const { w } = make(), b = goat(w, 20, 20), f = w.build("campfire", 20 + at, 20); f.state.burn = 300; run(w, 240), expect(Math.hypot(b.x - f.x, b.z - f.z), String(at)).toBeGreaterThan(2); }
    const { w } = make(), b = goat(w, 20, 20); b.state.burn = 4; let still = 0; run(w, 200, () => ({}), () => Math.hypot(b.vx, b.vz) < 0.3 && still++); expect(still).toBeLessThan(60);
  });
  it("갈 데가 없으면 움츠릴 뿐 떨지 않고, 여럿이 놀라도 느려지지 않는다", () => {
    const { w } = make([box(18, 18, 21, 18.1), box(18, 18, 18.1, 21), box(21, 18, 21.1, 21.1), box(18, 21, 21.1, 21.1)]), b = goat(w, 19.5, 19.5); let turns = 0, was = ""; w.startle(b, 19.6, 19.5);
    run(w, 120, () => ({}), () => (b.life!.mood !== was && turns++, (was = b.life!.mood))), expect(turns).toBeLessThan(8);
    const q = make(PEN(false)), l = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => goat(q.w, 17 + (i % 4) * 1.6, 18 + Math.floor(i / 4) * 2)); run(q.w, 60); let calls = 0; const real = q.w.search; q.w.search = function (this: World, ...a: never[]) { calls++; return (real as (...a: never[]) => never).apply(this, a); } as never; let most = 0;
    for (const o of l) q.w.startle(o, 20, 24); run(q.w, 60, () => ({}), () => ((most = Math.max(most, calls)), (calls = 0))); expect(most).toBeLessThanOrEqual(2), expect(l.filter((o) => o.life!.mood === "run" || o.z < 17.9).length).toBeGreaterThan(0);
  });
  it("지역 밖에 나와 있으면 스스로 돌아간다", () => { const { w } = make([], { zones: [{ name: "", x0: 5, z0: 5, x1: 15, z1: 15, foe: "goat", max: 0, every: 1e9 }] }), b = goat(w, 27, 27); (b.life!.zone = 0), (b.life!.wait = 0), run(w, 60 * 60), expect(b.x).toBeLessThan(15.5); });
  it("화살과 단검, 주문에도 다치지 않는다. 밤이 지나도, 저장해도 그대로 있다", () => {
    const { w, p } = make(), b = goat(w, 7, 5); w.giveArms(), w.teachAll(); const at = (n: string) => TOOLS.findIndex((t) => t.arm === n); p.mana = 100;
    for (const [arm, art] of [["bow", "longshot"], ["dagger", "knife"], ["harp", "discord"], ["tome", "darkbolt"]] as const) { Object.assign(b, { x: 7, z: 5, vx: 0, vz: 0 }), run(w, 3, () => ({ wield: at(arm) })), (p.sets[arm][0] = art), run(w, 80, (i) => ({ skill: i ? -1 : 0, aim: -Math.PI / 2, far: 3 })), expect(b.left, art).toBe(b.hp), expect(b.x, art).toBeGreaterThan(7.2); }
    (b.left = 12); const n = make().w; n.load(JSON.parse(JSON.stringify(w.save()))); const c = n.bodies.filter((o) => o.kind === "goat" && o.gone <= 0); expect(c.map((o) => [o.left, Math.abs(o.x - b.x) < 0.01])).toEqual([[12, true]]);
    w.dawn("sleep"), expect([b.gone, b.left]).toEqual([0, b.hp]);
  });
  it("쓰러진 것은 들었다 놓아도 마저 쉬고, 못에 빠졌으면 떠밀려 나온다", () => {
    const { w, p } = make(), b = goat(w, 6, 5); p.stats.str = 14; w.damage(b, 99), run(w, 60), w.pickUp(p, b), run(w, 60 * 5), w.put(p, b), run(w, 60), expect([b.life!.mood, b.left]).toEqual(["down", 1]), run(w, 60 * 26), expect(b.life!.mood).not.toBe("down");
    const pond = new Pond([{ x: 20, z: 20, r: 4 }]), q = make([], { pond }); q.w.pond = pond; const g = goat(q.w, 20.5, 20); q.w.damage(g, 99), run(q.w, 60 * 15), expect(pond.edge(g.x, g.z)).toBeGreaterThan(-0.3);
  });
  it("좁은 틈에서 마주친 둘도 결국 지나간다", () => { const { w } = make([box(10, 19, 19.4, 21, 2), box(20.6, 19, 30, 21, 2)]), a = goat(w, 20, 17), b = goat(w, 20, 23); const send = () => { for (const [o, z] of [[a, 24], [b, 16]] as const) if (o.life!.mood === "idle") { const way = w.route(o, 20 + (z === 24 ? 1.5 : -1.5), z); if (way) Object.assign(o.life!, { path: way, mood: "walk", t: 0, stuck: 0 }); } }; run(w, 60 * 40, () => ({}), send); expect(a.z).toBeGreaterThan(21), expect(b.z).toBeLessThan(19); });
  it("크게 다쳐도 죽지 않는다. 쓰러져 쉬다가 일어난다", () => { const { w } = make(), b = goat(w, 20, 20), e = (w.damage(b, 999), run(w, 60)); expect([b.gone, b.life!.mood]).toEqual([0, "down"]); expect(e.length).toBeGreaterThanOrEqual(0); run(w, 60 * 31), expect(b.life!.mood).not.toBe("down"), expect(b.left).toBeGreaterThan(10); });
  it("저절로 겨누는 공격과 몬스터에게만 거는 주문은 염소를 고르지 않는다", () => { const { w, p } = make(); goat(w, 6, 5); expect(w.foesNear(5, 5, 5)).toEqual([]), expect(w.lean(p, 0.3, 3)).toBe(0.3); });
  it("들고 던지면 땅에 내린 뒤 다시 걷는다", () => { const { w, p } = make(), b = goat(w, 6, 5); p.stats.str = 12; w.pickUp(p, b), expect(p.hold).toBe(b.id), run(w, 60 * 12), expect([p.hold, b.by, b.y]).toEqual([-1, 0, 0]); (b.life!.wait = 0), run(w, 600), expect(Math.hypot(b.x - 6, b.z - 5)).toBeGreaterThan(0.3); });
  it("모두 같은 계산이다: 옮겨 적은 세상에서도 똑같이 움직인다", () => { const { w } = make(PEN(true)), b = goat(w, 20, 18); b.life!.wait = 0; run(w, 300); const n = make(PEN(true)).w; n.restoreAll(JSON.parse(JSON.stringify(w.snapshot(), (_, v) => (v === Infinity ? 1e99 : v)))); run(w, 600), run(n, 600); const c = n.bodies.find((o) => o.kind === "goat")!; expect([c.x, c.z]).toEqual([b.x, b.z]), expect(familyOf(b).name).toBe("짐승류"); });
});

describe("네발짐승의 몸 길이", () => {
  it("머리와 엉덩이 쪽에서 걸어 들어가도 몸에 파고들지 않는다", () => {
    for (const kind of ["goat", "gorani", "boar", "bear"] as const) for (const yaw of [0, 0.8, 1.57, 3.14]) for (const from of [0, 1.57, 3.14, 4.71]) {
      const w = new World({ w: 30, h: 30, high: () => false, blocks: [] } as never), b = w.add(kind, 15, 15);
      b.life = born(15, 15, -1, 9, yaw);
      const p = w.join(1, 15 + Math.sin(from) * 3, 15 + Math.cos(from) * 3);
      let close = 9;
      for (let i = 0; i < 120; i++) { (b.still = 9), (b.life!.yaw = yaw), w.tick(new Map([[1, { ...IDLE, mx: -Math.sin(from), mz: -Math.cos(from) }]])); close = Math.min(close, w.beside(b, p)); }
      expect(close, `${kind} ${yaw} ${from}`).toBeGreaterThan(b.r + RULES.radius - 0.03);
    }
  });
});
