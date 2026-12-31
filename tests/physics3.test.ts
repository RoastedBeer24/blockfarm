// 물리 점검 (71판): 긴 몸의 머리와 엉덩이, 떨어진 전리품, 쌓인 무게, 달려드는 무게.
import { describe, expect, it } from "vitest";
import type { Item } from "../src/sim/items";
import { weigh } from "../src/sim/liquid";
import { Pond } from "../src/sim/pond";
import { type Body, facingPoints, IDLE, type Input, type Kind, type Player, World } from "../src/sim/world";

const box = (x0: number, z0: number, x1: number, z1: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi: 3 });
const make = (blocks: ReturnType<typeof box>[] = []) => { const w = new World({ w: 40, h: 40, high: () => false, blocks, gaps: [{ x: 20, z: 38, dx: 0, dz: 1 }] } as never), p = w.join(1, 5, 5); (w.flowing = false), (w.forced = "sun"); return { w, p }; };
const run = (w: World, n: number) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE }]])), out.push(...w.events); return out; };
/** 북쪽(-Z)을 보고 가만히 선 동물. */
const still = (w: World, kind: Kind): Body => { const b = w.add(kind, 20, 20); b.life = { mood: "idle", t: 0, wait: 1e9, yaw: 0, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: -1, cool: 9, jolt: 0, soak: null, full: 0, alert: 0, path: [], raid: { t: 99, full: 1, scares: 0, gap: 0 } } as never; w.raiding = () => {}; return b; };
const loot = (w: World, kind: Item, x: number, y: number) => { const l = { id: ++w.drops, kind, x, y, z: 20, vx: 0, vy: 0, vz: 0, t: 9 }; w.loot.push(l); return l; };

describe("긴 몸", () => {
  it("곰과 멧돼지의 머리와 엉덩이에도 바위와 화살이 맞는다", () => {
    for (const [kind, far] of [["bear", 1.2], ["boar", 0.55]] as [Kind, number][]) for (const s of [1, -1]) {
      const a = make(), b = still(a.w, kind), r = a.w.build("boulder", 17, 20 - far * s); (r.vx = 9), (r.y = 0.5), (r.vy = 2);
      expect(run(a.w, 90).some((e) => e.type === "hit" && e.target === b.id), `${kind} 바위`).toBe(true);
      const c = make(), d = still(c.w, kind); c.w.arrows.push({ id: 1, who: 1, x: 18, y: 0.6, z: 20 - far * s, vx: 22, vy: 2, vz: 0, t: 0, power: 9, push: 1, pass: 0, hit: [] } as never);
      expect(run(c.w, 40).some((e) => e.type === "hit" && e.target === d.id), `${kind} 화살`).toBe(true);
    }
  });
  it("물건이 몸속에 들어가 있지 않는다", () => { for (const kind of ["bear", "boar", "gorani"] as Kind[]) for (const z of [18.8, 19.3, 20, 20.7]) { const { w } = make(), b = still(w, kind), s = w.build("crate", 20.05, z); run(w, 20); const [ax, az, bx, bz] = facingPoints(b, s); expect(Math.hypot(ax - bx, az - bz), `${kind} ${z}`).toBeGreaterThan(b.r + s.r - 0.02); } });
  it("벽 앞에서 머리가 벽에 박히지 않는다", () => { for (const kind of ["bear", "boar"] as Kind[]) { const { w } = make([box(15, 17, 25, 18)]), b = still(w, kind); b.z = 18 + b.r + 0.05; run(w, 60); expect(b.z - b.long! - b.r, kind).toBeGreaterThan(17.95); } });
});
describe("떨어진 것", () => {
  it("깃털과 섬유는 돌보다 천천히 떨어진다", () => { const fall = (k: Item) => { const { w } = make(), l = loot(w, k, 20, 3); let n = 0; while (l.y > 0.01 && n < 400) run(w, 1), n++; return n; }; expect(fall("feather")).toBeGreaterThan(fall("stone") * 1.6), expect(fall("fiber")).toBeGreaterThan(fall("stone") * 1.6), expect(fall("carrot")).toBe(fall("stone")); });
  it("돌풍에 깃털은 날려 가고 돌은 그대로다", () => { const { w } = make(), a = loot(w, "feather", 20, 0), b = loot(w, "stone", 22, 0); w.blowAway(), run(w, 90); expect(a.x - 20).toBeGreaterThan(0.4), expect(b.x).toBe(22), expect(a.y).toBeLessThan(0.05); });
  it("굴러온 상자에 묻히지 않고 밀려난다", () => { const { w } = make(), l = loot(w, "stone", 20.6, 0), c = w.build("crate", 20, 20); c.vx = 5; run(w, 90); expect(l.x - c.x).toBeGreaterThan(c.r); });
  it("상자가 위에서 떨어져도 묻히지 않는다", () => { const { w } = make(), l = loot(w, "stone", 20, 0), c = w.build("crate", 20.05, 20); c.y = 1; run(w, 90); expect(Math.hypot(l.x - c.x, l.z - c.z)).toBeGreaterThan(c.r); });
});
describe("무게", () => {
  it("항아리는 쌓인 상자의 무게를 모두 견뎌야 한다", () => { const pile = (n: number) => { const { w } = make(), j = w.build("jar", 20, 20); for (let i = 0; i < n; i++) w.build("crate", 20, 20).y = 0.57 + 0.72 * i; run(w, 200); return j.gone > 0; }; expect([pile(1), pile(2)]).toEqual([false, true]); });
  it("곰이 덮치면 상자가 부서지고, 멧돼지가 받으면 상한다. 바위는 멀쩡하다", () => {
    const ram = (kind: "bear" | "boar", what: Kind) => { const { w, p } = make(), all = w.arrive(kind, 0) as unknown; void all; run(w, 90); const b = w.solid.find((o) => o.kind === kind)!, f = b.life!; for (const o of w.solid) if (o.kind === kind && o !== b) o.gone = 1e9; (b.x = 20), (b.z = 20), (f.yaw = -Math.PI / 2), (f.path = []), (f.roars = 9), (p.x = 25), (p.z = 20); const q = w.build(what, 22.6, 20); w.enrage(f, p), w.threaten(b, f, kind === "bear" ? "pounce" : "charge", p), run(w, 120); return q.gone > 0 ? 0 : q.left / q.hp; };
    expect(ram("bear", "crate")).toBe(0), expect(ram("boar", "crate")).toBeLessThan(1), expect(ram("boar", "crate")).toBeGreaterThan(0), expect(ram("bear", "boulder")).toBeGreaterThan(0.8);
  });
});

describe("실린 무게", () => {
  /** 두 사람까지. 처음 것은 앞의 상자, 나머지는 그 위에 차례로 얹는다. */
  const pile = (kinds: Kind[], str = 10) => { const { w, p } = make(); (p.stats.str = str), (p.x = 20), (p.z = 20), (p.yaw = Math.PI); const all: Body[] = []; let y = 0; for (const k of kinds) { const b = w.build(k, 20, 21, y); (b.y = y), (y += b.h), all.push(b); } run(w, 5); return { w, p, all }; };
  const go = (w: World, n: number, inputs: (id: number) => Partial<Input>) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p: Player) => [p.id, { ...IDLE, ...inputs(p.id) } as Input]))); };
  it("위에 얹힌 것까지 들거나 끌 힘이 있어야 한다", () => {
    const a = pile(["crate"]), b = pile(["crate", "boulder"]), c = pile(["crate", "boulder", "boulder"]);
    expect([a.w.grasp(a.p, a.all[0]), b.w.grasp(b.p, b.all[0]), c.w.grasp(c.p, c.all[0])]).toEqual(["lift", "haul", ""]);
    const far = (q: ReturnType<typeof pile>) => { q.w.push(q.p); go(q.w, 120, () => ({})); return q.all[0].z - 21; };
    expect(far(pile(["crate", "boulder", "boulder"], 20))).toBeLessThan(far(pile(["crate"], 20)) * 0.45);
  });
  it("제가 딛고 선 것은 끌거나 들 수 없다. 친구가 선 상자는 그만큼 무겁다", () => {
    const { w, p, all } = pile(["rock"]); (p.z = 21), (p.y = all[0].h); expect(w.grasp(p, all[0])).toBe("");
    const q = pile(["crate"]); const o = q.w.join(2, 20, 21); o.y = q.all[0].h; expect(q.w.topload(q.all[0])).toBe(60), expect(q.w.grasp(q.p, q.all[0])).toBe("haul");
  });
  it("앞에 줄지은 바위까지 거저 밀지 못한다", () => {
    const far = (n: number) => { const { w, p, all } = pile(["rock"], 10); for (let i = 0; i < n; i++) w.build("rock", 20, 22.1 + i * 1.09); w.tow(p, all[0]), go(w, 180, () => ({ mz: 1 })); return all[0].z - 21; };
    expect(far(0)).toBeGreaterThan(1), expect(far(4)).toBeLessThan(0.3);
  });
  it("앞이 막힌 채 끌어도 위에 실은 것이 떨어지지 않는다", () => { const { w, p, all } = pile(["rock", "crate"], 14); w.build("campfire", 20, 22.3); w.tow(p, all[0]), go(w, 300, () => ({ mz: 1 })); expect(all[1].y).toBeGreaterThan(0.5), expect(Math.hypot(all[1].x - all[0].x, all[1].z - all[0].z)).toBeLessThan(0.15); });
  it("혼자 못 끄는 것을 둘이 힘을 더해 끈다", () => {
    const { w, p, all } = pile(["rock", "stone", "stone", "stone"], 8); expect(all[0].mass + w.topload(all[0])).toBeGreaterThan(80), expect(w.grasp(p, all[0])).toBe("");
    const o = w.join(2, 20.9, 20.4); o.stats.str = 8; expect(w.grasp(p, all[0])).toBe("haul");
    w.tow(p, all[0]), go(w, 60, () => ({ mz: -1 })), expect(Math.abs(all[0].z - 21)).toBeLessThan(0.05);
    (p.x = 20), (p.z = 20), w.tow(p, all[0]), w.tow(o, all[0]), go(w, 120, () => ({ mz: -1 })), expect(21 - all[0].z).toBeGreaterThan(0.3);
  });
  it("살며시 얹어도 항아리에 무게가 실린다", () => { const { w, p } = make(), j = w.build("jar", 20, 21), c = w.build("crate", 20, 21); (c.y = j.h), run(w, 5), expect(j.gone).toBe(0); const b = w.build("boulder", 20, 20); (p.x = 20), (p.z = 20), (p.hold = b.id), (b.by = p.id), w.put(p, b, [20, 21]); expect(b.y).toBeGreaterThan(1), expect(j.gone).toBeGreaterThan(0); });
  it("내려놓은 상자에 전리품이 묻히지 않는다", () => { const { w, p } = make(), l = loot(w, "stone", 20, 0), c = w.build("crate", 5, 5.9); (l.z = 21), (p.x = 20), (p.z = 20), (p.hold = c.id), (c.by = p.id), w.put(p, c, [20, 21]); expect(Math.hypot(c.x - 20, c.z - 21)).toBeLessThan(0.3), expect(Math.hypot(l.x - c.x, l.z - c.z)).toBeGreaterThan(c.r); });
});
describe("물과 불", () => {
  const oil = (w: World) => w.puddles.filter((q) => q.liquid === "oil").reduce((a, q) => a + weigh(q.r), 0);
  it("불타는 기름에 물을 부으면 흩어질 뿐 늘지 않는다", () => { const { w } = make(); w.spill(20, 20, 4, "oil"), run(w, 30); for (const q of w.puddles) w.flare(q); const was = oil(w), n = w.puddles.length; for (let i = 0; i < 4; i++) w.spill(20, 20, 3, "water"), run(w, 6); expect(oil(w)).toBeLessThanOrEqual(was + 0.01), expect(w.puddles.filter((q) => q.liquid === "oil").length).toBeGreaterThan(n); });
  it("금 간 그릇은 들고 있어도 샌다", () => { const { w, p } = make(), b = w.build("water", 5, 6); w.fillTo(b, 24, "water"), (b.left = b.hp * 0.4), (p.stats.str = 20), (p.hold = b.id), (b.by = p.id); run(w, 600); expect(b.fill!.kg).toBeLessThan(22), expect(p.state.wet).toBeGreaterThan(0); });
  it("든 항아리도 폭발에 부서진다", () => { const { w, p } = make(), j = w.build("jar", 5, 6); (p.hold = j.id), (j.by = p.id), run(w, 2); const o = w.build("oil", 6.3, 5); w.fillTo(o, 24, "oil"), w.blast(o); expect(j.gone).toBeGreaterThan(0), expect(p.hold).toBe(-1); });
  it("비를 맞은 상자는 그친 뒤 한동안 불이 붙지 않는다", () => { const { w } = make(), a = w.build("crate", 20, 20), b = w.build("crate", 24, 20); w.rainfall(1, 1 / 60); b.state.wet = 0; for (let i = 0; i < 90; i++) w.feed(a, 1 / 60), w.feed(b, 1 / 60); expect(b.state.burn).toBeGreaterThan(0), expect(a.state.burn).toBe(0); });
  it("못에 가라앉은 바위 위에서 상자가 공중에 뜨지 않는다", () => { const pond = new Pond([{ x: 20, z: 20, r: 6 }]), w = new World({ w: 40, h: 40, high: () => false, blocks: [], pond } as never); w.join(1, 5, 5), (w.flowing = false), (w.pond = pond); const b = w.build("boulder", 20, 20); run(w, 60); const c = w.build("crate", 20, 20); c.y = 1.5; run(w, 60); expect(b.gone).toBe(0), expect(c.y).toBeLessThan(0.05); });
  it("비가 막 그쳤으면 풀과 덤불도 잘 붙지 않고, 마르면 붙는다", () => { const { w } = make(), a = w.addFixture(20, 20, 0, 0.5, 0.8, "leaf", 1, { name: "bush", blocks: [] }), try0 = () => { for (let i = 0; i < 60; i++) w.feed(a, 1 / 60); return a.state.burn > 0; }; w.damp = 12; expect(try0()).toBe(false); w.damp = 0; expect(try0()).toBe(true); });
  it("물가에 가라앉은 바위에는 흔들리지 않고 올라선다", () => { const pond = new Pond([{ x: 20, z: 20, r: 5 }]), w = new World({ w: 40, h: 40, high: () => false, blocks: [], pond } as never), p = w.join(1, 15.8, 20); (w.flowing = false), (w.pond = pond); const b = w.build("rock", 15.8, 20); run(w, 30); const x = b.x; (p.x = 15.8), (p.z = 20), (p.y = 1.3), (p.air = true), run(w, 90); expect(Math.abs(b.x - x)).toBeLessThan(0.05), expect(p.y).toBeCloseTo(w.topOf(b), 1), expect(p.y).toBeGreaterThan(0.2); const y = p.y; run(w, 60), expect(p.y).toBe(y); });
  it("얼음은 쌓인 무게를 모두 받친다", () => { const pond = new Pond([{ x: 20, z: 20, r: 6 }]), w = new World({ w: 40, h: 40, high: () => false, blocks: [], pond } as never); w.join(1, 5, 5), (w.flowing = false), (w.pond = pond), (w.ice = 1); let y = 0; for (let i = 0; i < 5; i++) { const b = w.build("boulder", 20, 20); (b.y = y + 0.02), (y += b.h); run(w, 40); if (i === 0) expect(w.holes.length).toBe(0); } expect(w.holes.length).toBeGreaterThan(0); });
  it("높은 벽 너머로 물이 가지 않는다", () => { const { w, p } = make([box(18, 21, 22, 21.4)]), c = w.build("crate", 20, 21.95); (c.state.burn = 20), (p.x = 20), (p.z = 20), (p.yaw = Math.PI), (p.far = 2); const b = w.build("pail", 20, 19); w.fillTo(b, 8, "water"), w.tip(p, b), run(w, 60); expect(c.state.burn).toBeGreaterThan(0), expect(w.puddles.length).toBeGreaterThan(0), expect(w.puddles.every((q) => q.z < 21)).toBe(true); });
});
describe("저장", () => {
  it("누운 통나무의 방향, 상자 위의 전리품, 바위에 얹힌 물이 남는다", () => {
    const { w } = make(), g = w.build("log", 20, 20), c = w.build("crate", 24, 20), r = w.build("rock", 28, 20); (g.lying = true), (g.h = 0.72), (g.face = 1.2);
    const l = loot(w, "stone", 24, 0.72); run(w, 3), w.pourOn(r, 28, 20, 5, "water");
    const water = (q: World) => q.puddles.reduce((a, o) => a + weigh(o.r), 0) + q.films.reduce((a, o) => a + o.kg, 0), was = water(w), n = make().w; n.load(JSON.parse(JSON.stringify(w.save())));
    expect(n.solid.find((b) => b.kind === "log" && b.gone <= 0)!.face).toBeCloseTo(1.2, 2), expect(n.loot[0].y).toBeCloseTo(l.y, 2), expect(water(n)).toBeCloseTo(was, 1), void c;
  });
});
