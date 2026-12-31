// 75판 뒤의 전체 점검에서 찾은 것 (76판).
import { RANCH_IN } from "../src/ranch";
import { describe, expect, it } from "vitest";
import { IDLE, type Input, World } from "../src/sim/world";
import { merge, pull } from "../src/play/net";
import { AT, FOUNTAIN, placesOf, VILLAGE } from "../src/village";

const X = AT[0] + FOUNTAIN.x, Z = AT[1] + FOUNTAIN.z, box = (x0: number, z0: number, x1: number, z1: number, hi: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][], lo: 0, hi });
// 가운데에 기둥이 선 분수. 진짜 모델처럼 못의 한가운데가 막혀 있다
const make = () => {
  const w = new World({ w: 60, h: 52, span: [AT[0] + 60, 52], high: (x: number, z: number) => x > 80 && VILLAGE.high(x - AT[0], z), blocks: [box(X - 0.3, Z - 0.3, X + 0.3, Z + 0.3, 1.3)], gaps: [], edge: { x1: 54, z1: 47 }, places: [{ kind: "door", x: 8, z: 9, r: 0.55 }, ...placesOf({ x: 54, z: 20.5 }, RANCH_IN)], springs: [{ x: X, z: Z, r: FOUNTAIN.r - 0.15, y: 0.45, liquid: "water" }], seasons: true } as unknown as ConstructorParameters<typeof World>[0]), p = w.join(1, X, Z + 4);
  (w.flowing = false), (w.forced = "sun"), (w.called = w.day);
  return { w, p };
};
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))); };
const sit = () => { const q = make(), s = q.w.places.find((k) => k.kind === "seat")!; Object.assign(q.p, { x: s.to![0], z: s.to![1] }), q.w.sitDown(q.p, s.x, s.z), expect(q.p.sit).toBeTruthy(); return q; };

describe("분수", () => {
  it("가운데에 기둥이 있어도 못에 든 것이 젖고 불이 꺼진다", () => {
    const { w, p } = make(), b = w.add("crate", X + 1.1, Z, 0); (b.state.burn = 20), Object.assign(p, { x: X - 1.1, z: Z }), (p.state.burn = 4), T(w, 60);
    expect(b.state.burn).toBe(0), expect(b.state.wet).toBeGreaterThan(0), expect(p.state.burn).toBe(0);
  });
  it("얼면 그릇으로도 뜨지 못한다", () => {
    const { w, p } = make(); (p.bag.pail = 1), (p.grip = "pail"), Object.assign(p, { x: X, z: Z + 2.4, yaw: 0 }), expect(w.canDraw(p)).toBe("water");
    (w.ice = 1), w.puddles.forEach((q) => (q.ice = 14)), expect(w.canDraw(p) && w.offers(p, "draw").place).toBeFalsy();
  });
  it("못에 떨어진 것은 테두리 밖으로 나온다", () => {
    const { w } = make(); w.drop("stone", X + 0.9, Z + 0.5, 0.2), T(w, 200);
    expect(Math.hypot(w.loot[0].x - X, w.loot[0].z - Z)).toBeGreaterThan(2.05);
  });
});
describe("앉아 있는 동안", () => {
  it("창에서 시킨 일이 되고, 마나가 차고, 맞은 뒤의 틈이 끝난다", () => {
    const { w, p } = sit(); (p.points = 1), (p.mana = 5), (p.mercy = 1); const str = p.stats.str;
    T(w, 1, () => ({ raise: "str" })), T(w, 120), expect(p.sit).toBeTruthy(), expect(p.stats.str).toBe(str + 1), expect(p.mana).toBeGreaterThan(7), expect(p.mercy).toBe(0);
  });
  it("먹거나 만들면 일어나서 한다", () => {
    const { w, p } = sit(); (p.health = 40), (p.bag.potion = 1), T(w, 70, (i) => ({ eat: i ? false : "potion" })), expect(p.sit).toBeFalsy(), expect(p.health).toBeGreaterThan(80);
  });
  it("일어날 때 쌓인 힘에 튕기지 않는다", () => {
    const { w, p } = sit(); (p.gx = 18), T(w, 5), T(w, 1, () => ({ mx: 0, mz: 1 })); const x = p.x; T(w, 30), expect(Math.abs(p.x - x)).toBeLessThan(0.1);
  });
});
it("마을에서도 비가 오면 물이 고이고, 새로 짓지는 못한다", () => {
  const { w, p } = make(); (w.forced = "rain"), (w.clock = 720), T(w, 1500), expect(w.puddles.filter((q) => !q.spring && q.x > 200).length).toBeGreaterThan(1);
  (p.bag.torch = 1), expect(w.footing(p, "torch", null)).toMatchObject({ ok: false, note: "농장 안에만 놓는다" });
});
it("문을 나설 때 도착한 데의 물이 튀지 않는다", () => {
  const { w, p } = make(), r = w.places.find((q) => q.kind === "road")!; Object.assign(p, { x: r.x, z: r.z }), T(w, 1), w.spill(r.to![0] + 0.3, r.to![1], 1, "water"), T(w, 60), w.travel(p, r.x, r.z), T(w, 2);
  expect(Math.max(...w.puddles.filter((q) => !q.spring).map((q) => Math.hypot(q.vx ?? 0, q.vz ?? 0)))).toBeLessThan(1);
});
it("한꺼번에 온 능력치 올리기 둘이 하나로 줄지 않는다", () => {
  const late: Input[] = [{ ...IDLE, raise: "str" }, { ...IDLE }, { ...IDLE, raise: "dex" }], got = [merge(pull(late)).raise, merge(pull(late)).raise];
  expect(got).toEqual(["str", "dex"]);
});
