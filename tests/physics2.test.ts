// 65판 물리 점검에서 고친 것들: 위에서 떨어진 것, 얇은 벽, 밀리는 힘, 얼음과 물, 공중에서 남는 힘.
import { describe, expect, it } from "vitest";
import { Pond } from "../src/sim/pond";
import { IDLE, type Input, type Kind, World } from "../src/sim/world";

const EAST = -Math.PI / 2;
const box = (x0: number, z0: number, x1: number, z1: number, hi: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi });
const make = (o: { pond?: Pond; ice?: number; high?: (x: number) => boolean; blocks?: unknown[] } = {}) => {
  const w = new World({ w: 40, h: 40, high: o.high ?? (() => false), blocks: o.blocks ?? [], zones: [{ name: "", x0: 0, z0: 0, x1: 40, z1: 40, foe: "slime", max: 0, every: 1e9 }], ...(o.pond && { pond: o.pond }) } as never), p = w.join(1, 20, 20);
  if (o.pond) (w.pond = o.pond), (w.ice = o.ice ?? 0);
  w.flowing = false;
  return { w, p };
};
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) } as Input]])), each(); };

describe("위에서 떨어진 것", () => {
  it("밑의 물건이 상한다. 항아리는 깨지고, 무거울수록 더 상한다", () => {
    const lost = (top: Kind, low: Kind) => { const { w } = make(), a = w.build(low, 10, 10); w.build(top, 10.05, 10, 2.3), run(w, 120); return a.gone > 0 ? 1 : 1 - a.left / a.hp; };
    expect(lost("boulder", "jar")).toBe(1), expect(lost("boulder", "crate")).toBeGreaterThan(lost("stone", "crate")), expect(lost("stone", "crate")).toBeGreaterThan(0), expect(lost("boulder", "log")).toBe(0);
  });
  it("몬스터도 다친다", () => {
    const { w } = make(), b = w.add("slime", 10, 10);
    b.life = { mood: "idle", t: 0, wait: 1e9, yaw: 1.5, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: 0, cool: 1e9, jolt: 0, soak: null, full: 0, alert: 0 } as never;
    w.build("boulder", 10.05, 10, 2.4), run(w, 60), expect(b.left).toBeLessThan(b.hp);
  });
  it("팻말 끝에는 얹히지 않고, 얇은 벽 위에서는 굴러떨어진다", () => {
    const { w } = make({ blocks: [box(14, 8, 14.1, 12, 0.95)] }); w.build("sign", 10, 10);
    const a = w.build("rock", 10.05, 10, 2.4), b = w.build("boulder", 14.05, 10, 2.4); run(w, 240), expect([a.y, b.y]).toEqual([0, 0]);
  });
  it("사람이 뛰어내려 항아리를 밟으면 깨지고, 상자는 멀쩡하다", () => { for (const [k, broke] of [["jar", true], ["crate", false]] as const) { const { w, p } = make(), b = w.build(k, 10, 10); Object.assign(p, { x: 10, z: 10, y: 2, air: true }), run(w, 60), expect(b.gone > 0, k).toBe(broke); } });
  it("가장자리에 걸쳐도 한 번에 튀지 않는다", () => { const { w } = make(); w.build("boulder", 10, 10); const b = w.build("crate", 10.5, 10, 2); let x = b.x, most = 0; run(w, 120, () => ({}), () => ((most = Math.max(most, Math.abs(b.x - x))), (x = b.x))); expect(most).toBeLessThan(0.2), expect(b.y).toBe(0); });
});
describe("날아가고 부딪히기", () => {
  it("빨리 던진 작은 것도 얇은 벽을 뚫지 못한다", () => { for (let i = 0; i < 20; i++) { const { w } = make({ blocks: [box(14, 5, 14.1, 15, 3)] }), b = w.build("bit", 11 + i * 0.021, 10, 1, undefined, { form: "carrot" }); (b.vx = 18), (b.vy = 3), (b.fly = 0.3); let far = 0; run(w, 60, () => ({}), () => (far = Math.max(far, b.x))); expect(far).toBeLessThan(14); } });
  it("작은 힘은 구르는 바위를 세우지 못하고, 옆으로 가던 힘은 남는다", () => { const { w } = make(), b = w.build("boulder", 10, 10); b.vx = 8; w.kick(b, -1, 0, 1, 1), expect(b.vx).toBe(7), w.kick(b, 0, 1, 1, 1), expect([b.vx, b.vz]).toEqual([7, 1]); });
  it("무거운 것에 맞을수록 멀리 밀린다", () => { const far = (k: Kind) => { const { w, p } = make(), b = w.build(k, 18.7, 20); (b.vx = 8), (b.thrower = 9), run(w, 60); return p.x - 20; }; expect(far("crate")).toBeGreaterThan(far("stone")), expect(far("boulder")).toBeGreaterThan(far("crate") * 1.5); });
  it("무거운 통일수록 덜 구르고, 누운 통나무는 걸어서 민다", () => {
    const far = (kg: number) => { const { w, p } = make(); p.x = 10; const b = w.build("oil", 10.9, 20); w.fillTo(b, kg), (b.fill!.leak = -1e9), run(w, 500, (i) => ({ shove: i === 0, aim: EAST })); return b.x; };
    expect(far(0)).toBeGreaterThan(far(24) + 1);
    const { w } = make(), l = w.build("log", 21, 20); Object.assign(l, { lying: true, h: 0.72, face: EAST }), run(w, 90, () => ({ mx: 1, run: true })), expect(l.x).toBeGreaterThan(21.5);
  });
  it("달려 뛰며 던져도 공중에서 멈추지 않는다", () => { const { w, p } = make(), b = w.build("pail", 20, 21); (p.hold = b.id), (b.by = 1); run(w, 30, (i) => ({ mx: 1, run: true, jump: i === 15, use: i === 20, aim: EAST, far: 3 })); const x = p.x; expect(p.air).toBe(true), run(w, 6, () => ({ mx: 1, run: true })), expect(p.x - x).toBeGreaterThan(0.2); });
});
describe("얼음과 물", () => {
  const pond = () => new Pond([{ x: 20, z: 20, r: 10 }]);
  it("얇은 얼음으로 밀려온 바위는 얼음을 깬다", () => { const { w, p } = make({ pond: pond(), ice: 0.22 }); p.x = 5; const b = w.build("boulder", 11.5, 20); (b.vx = 9), run(w, 240), expect(w.holes.length).toBeGreaterThan(0); });
  it("얼음 위의 친구를 밀쳐도 두 걸음 안에 선다", () => { const { w } = make({ pond: pond(), ice: 1 }), o = w.join(2, 20.95, 20); run(w, 240, (i) => ({ shove: i === 0, aim: EAST })), expect(o.x - 20.95).toBeGreaterThan(0.3), expect(o.x - 20.95).toBeLessThan(2.5); });
  it("물에 던진 것은 조금 나아간 다음 떠밀려 나온다", () => { const { w, p } = make({ pond: pond() }); p.x = 5; const b = w.build("crate", 14, 20); b.vx = 9; run(w, 20), expect(b.x).toBeGreaterThan(14.8), run(w, 900), expect(w.pond!.edge(b.x, b.z)).toBeGreaterThan(-0.5); });
});
it("언덕에서 든 채 저장해도 땅속에 묻히지 않는다", () => { const high = () => true, { w, p } = make({ high }); p.y = 1.5; const b = w.build("crate", 20, 21, 1.5); (p.hold = b.id), (b.by = 1), run(w, 5); const q = JSON.parse(JSON.stringify(w.save())), n = make({ high }).w; n.load(q); expect(n.bodies.find((o) => o.kind === "crate")!.y).toBe(1.5); });
