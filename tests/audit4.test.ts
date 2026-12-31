// 76판 뒤의 전체 점검에서 찾은 것 (77판).
import { describe, expect, it } from "vitest";
import { beside, merge } from "../src/play/net";
import { homeOf, LAST, originOf, outsideRoom, roofed, ROOMS, roomPlaces, wallsOf } from "../src/rooms";
import { born } from "../src/sim/creatures";
import { CAST } from "../src/sim/spells";
import { IDLE, type Input, World } from "../src/sim/world";

const [X, Z] = originOf(0);
const make = () => {
  const w = new World({ w: 60, h: 52, span: [LAST, 52], roofed, home: homeOf({}), seasons: true, high: (x: number, z: number) => roofed(x) && outsideRoom(x, z), blocks: [...wallsOf(0), { p: [[54, 0], [54.5, 0], [54.5, 52], [54, 52]], lo: 0, hi: 99 }], gaps: [], edge: { x1: 54, z1: 47 }, places: roomPlaces({ x: 13, z: 10.5 }) } as unknown as ConstructorParameters<typeof World>[0]), p = w.join(1, 13, 14);
  (w.flowing = false), (w.forced = "sun"), (w.called = w.day);
  return { w, p };
};
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))); };

it("손님은 방장이 벽에 붙어 있어도 벽 안쪽에 선다", () => {
  const { w, p } = make();
  for (const [x, z] of [[X + 4.6, Z + 6.5], [X + 0.4, Z + 3], [X + 8.6, Z + 0.4], [53.6, 20], [30, 46.4]]) for (const id of [2, 3, 4]) { Object.assign(p, { x, z }); const q = beside(w, id); expect([x, z, id, roofed(x) ? !outsideRoom(q[0], q[1]) : !w.beyond(q[0], q[1])]).toEqual([x, z, id, true]); }
});
describe("밀린 입력을 합칠 때", () => {
  it("던지기는 던진 순간에 겨눈 데를 쓴다", () => { expect(merge([{ ...IDLE, use: true, pour: true, aim: 1, far: 0.3, foe: 4 }, { ...IDLE, aim: null, far: 5, foe: null }])).toMatchObject({ use: true, pour: true, aim: 1, far: 0.3, foe: 4 }); });
  it("누르고 있는 동안에는 지금 겨눈 데를 쓴다", () => { expect(merge([{ ...IDLE, use: true, aim: 1 }, { ...IDLE, use: true, aim: 2 }]).aim).toBe(2); });
});
it("방 안의 물은 비가 오는 겨울에도 마른다", () => {
  for (const [s, sort] of [[0, "rain"], [3, "snow"]] as const) { const { w, p } = make(); w.leap(s), (w.forced = sort), (w.clock = 720), Object.assign(p, { x: X + 7, z: Z + 6 }), w.spill(X + 3, Z + 4, 1.5, "water"), T(w, 60 * 100); expect([sort, w.puddles.filter((q) => !q.spring && q.x > 280).length]).toEqual([sort, 0]); }
});
it("자장가를 들어도 담을 뛰어넘던 동물은 끝까지 넘는다", () => {
  const { w, p } = make(), b = w.add("slime", 14.5, 14); b.life = { ...born(14.5, 14, -1, 1, 0), mood: "vault" };
  const lull = CAST.lullaby!;
  lull(w, p, { reach: 5 } as never, 0); expect([b.life.mood, (b.life.nap ?? 0) > 0]).toEqual(["vault", true]);
  b.life.mood = "idle", lull(w, p, { reach: 5 } as never, 0), expect(b.life.mood).toBe("stun");
});
it("우리 집에는 보관 상자를 놓고, 불과 남의 집에는 놓지 못한다", () => {
  const { w, p } = make(); Object.assign(p, { x: X + 3, z: Z + 5, yaw: Math.PI / 2 }); expect(w.footing(p, "chest", null).ok).toBe(true), expect(w.footing(p, "campfire", null).note).toBe("집 안에서는 불을 피우지 않는다");
  const [a, b] = originOf(1); Object.assign(p, { x: a + 4, z: b + 5 }), expect(w.footing(p, "chest", null).note).toBe("농장 안에만 놓는다"), expect(ROOMS.length).toBe(11);
});
it("벽에 붙어 든 것도 불러오면 그 방에 있다", () => {
  const { w, p } = make(); Object.assign(p, { x: X + 0.3, z: Z + 5, yaw: Math.PI / 2 }); const b = w.build("jar", X + 1.5, Z + 5, 0); w.hoistUp(p, b), T(w, 5), (b.x = X - 0.1);
  const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))); expect(o.bodies.filter((q) => q.made && q.kind === "jar").map((q) => q.x > X)).toEqual([true]);
});
