// 집과 가게 안: 드나들기, 지붕, 침대, 자리.
import { RANCH_IN } from "../src/ranch";
import { describe, expect, it } from "vitest";
import { EVERYONE, homeOf, LAST, originOf, outsideRoom, roofed, roomAt, ROOMS, roomPlaces, ROOM_NOTES, wallsOf } from "../src/rooms";
import { ALL, ITEM } from "../src/sim/items";
import { RECIPES } from "../src/sim/craft";
import { IDLE, type Input, RULES, World } from "../src/sim/world";
import { HOUSES, placesOf, VILLAGE, AT } from "../src/village";

const PORCH = { x: 13, z: 10.5 };
const make = () => {
  const w = new World({ w: 60, h: 52, span: [LAST, 52], roofed, home: homeOf({}), seasons: true, high: (x: number, z: number) => (roofed(x) ? outsideRoom(x, z) : x > 80 && VILLAGE.high(x - AT[0], z)), blocks: ROOMS.flatMap((_, i) => wallsOf(i)), gaps: [], edge: { x1: 54, z1: 47 }, places: [...placesOf({ x: 54, z: 20.5 }, RANCH_IN), ...roomPlaces(PORCH)] } as unknown as ConstructorParameters<typeof World>[0]), p = w.join(1, 13, 11.4);
  (w.flowing = false), (w.forced = "sun"), (w.called = w.day), (p.yaw = 0);
  return { w, p };
};
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))); };
const go = (w: World) => T(w, 60, (i) => ({ deed: i ? null : "travel" }));

describe("드나들기", () => {
  it("집 앞에서 문을 열면 안으로, 안에서 열면 집 앞으로 나온다", () => {
    const { w, p } = make(); go(w), expect(roomAt(p.x)).toBe(0), expect(w.walls.land(p.x, p.z)).toBe(0);
    Object.assign(p, { yaw: Math.PI }), go(w), expect(Math.hypot(p.x - PORCH.x, p.z - PORCH.z)).toBeLessThan(1.5);
  });
  it("마을의 건물마다 들어가는 문과 나오는 문이 있다", () => {
    const l = roomPlaces(PORCH); expect(l.filter((q) => q.way === "in").length).toBe(ROOMS.length), expect(l.filter((q) => q.way === "out").length).toBe(ROOMS.length);
    for (const h of HOUSES) expect([h.model, ROOMS.some((r) => r.id === h.model && r.name === h.name)]).toEqual([h.model, true]);
    // 나온 자리는 마을의 낮은 땅이다
    for (const q of l) if (q.way === "out" && q.name === "마을") expect([q.x, VILLAGE.high(q.to![0] - AT[0], q.to![1])]).toEqual([q.x, false]);
  });
  it("벽을 뚫거나 넘지 못한다", () => {
    const { w, p } = make(), [x, z] = originOf(0); Object.assign(p, { x: x + 1, z: z + 5 }), T(w, 240, (i) => ({ mx: -1, mz: 0.3, run: true, jump: i % 40 === 0 })), expect(p.x).toBeGreaterThan(x), expect(p.z).toBeLessThan(z + ROOMS[0].d);
  });
});
describe("지붕", () => {
  it("폭풍에도 젖지 않고, 횃불이 꺼지지 않고, 돌풍에 물건이 밀리지 않는다", () => {
    const { w, p } = make(), [x, z] = originOf(0), t = w.add("torch", x + 4, z + 4), c = w.add("crate", x + 6, z + 5); (w.forced = "storm"), Object.assign(p, { x: x + 3, z: z + 5 }), T(w, 600);
    expect([p.state.wet, t.state.burn > 0, c.state.wet]).toEqual([0, true, 0]), w.blowAway(), T(w, 30), expect(c.x).toBeCloseTo(x + 6, 1);
    Object.assign(p, { x: 20, z: 20 }), T(w, 30), expect(p.state.wet).toBeGreaterThan(0);
  });
  it("한겨울에도 춥지 않고, 비 오는 날에도 불을 붙인다", () => {
    const { w } = make(), [x, z] = originOf(0); w.leap(3), (w.forced = "blizzard"), (w.clock = 400), expect(w.warmth(20, 20)).toBeLessThan(0), expect(w.warmth(x + 3, z + 3)).toBeGreaterThanOrEqual(18);
    (w.forced = "rain"), (w.clock = 720), T(w, 60), expect(w.pouring).toBeGreaterThan(0.5), expect([w.rainAt(20) > 0.5, w.rainAt(x + 3)]).toEqual([true, 0]);
  });
});
describe("집", () => {
  it("침대에서 자고, 쓰러져도 침대 곁에서 깬다. 넷이 겹치지 않는다", () => {
    const { w } = make(), [x, z] = originOf(0); for (const id of [2, 3, 4]) w.join(id, 20 + id, 20);
    w.dawn("fell"); for (const p of w.players) expect(roomAt(p.x)).toBe(0), expect([p.x > x, p.x < x + 9, p.z > z, p.z < z + 7]).toEqual([true, true, true, true]);
    for (const a of w.players) for (const b of w.players) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.8);
  });
  it("갈 수 없는 데 두고 온 것은 방이 아니라 집 앞마당으로 온다", () => {
    const { w } = make(), s = JSON.parse(JSON.stringify(w.save())); s.loot = [["stone", 57, 50, null, 1]];
    const o = make().w; o.load(s), expect(o.loot[0].x).toBeLessThan(20), expect(o.loot[0].z).toBeGreaterThan(PORCH.z);
  });
  it("방 안에서 저장하면 그 방에서 이어진다", () => { const { w, p } = make(); go(w), T(w, 5); const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))), expect(o.me.x).toBeCloseTo(p.x, 1); });
});
it("사람과 글이 모두 이어져 있다", () => {
  for (const q of roomPlaces(PORCH)) { if (q.kind === "folk") expect([q.id, EVERYONE.some((k) => k.q.id === q.id)]).toEqual([q.id, true]); if (q.kind === "board") expect([q.id, ROOM_NOTES[q.id!]?.length]).toEqual([q.id, 2]); }
  expect(new Set(EVERYONE.map((k) => k.q.id)).size).toBe(EVERYONE.length), expect(LAST).toBeLessThan(990);
});

describe("가구", () => {
  const [X, Z] = originOf(0), inn = () => { const q = make(); Object.assign(q.p, { x: X + 4, z: Z + 4, yaw: 0 }); return q; }, names = (w: World) => w.pieces.map((q) => q.k).sort();
  it("처음에는 침대와 꼭 있어야 할 것만 있다", () => { const { w } = make(); expect(names(w)).toEqual(["bed", "chair", "hearth", "sconce", "table"]), expect(w.places.filter((q) => q.piece).length).toBe(5); });
  it("집어서 돌려 놓으면 그 자리가 막히고, 있던 자리는 비고, 잠자는 자리도 따라간다", () => {
    const { w, p } = inn(), b = w.pieces.find((q) => q.k === "bed")!, old = [b.x, b.z]; Object.assign(p, { x: b.x + 1, z: b.z + 0.6, yaw: Math.PI / 2 });
    T(w, 60, (i) => ({ deed: i ? null : "unset", mark: `p${b.x},${b.z}` })), expect([p.bag.bed, names(w).includes("bed")]).toEqual([1, false]), expect(w.places.some((q) => q.kind === "door")).toBe(false);
    expect(w.walls.settle(old[0], old[1], 0.26, 0, 1.8)).toEqual(old);
    T(w, 70, (i) => ({ deed: i ? null : "place", item: "bed", at: [X + 3, Z + 2.2], turn: Math.PI / 4 }));
    const q = w.pieces.find((k) => k.k === "bed")!; expect([p.bag.bed, q.turn]).toEqual([0, Math.PI / 4]), expect(w.walls.settle(q.x, q.z, 0.26, 0, 1.8)).not.toEqual([q.x, q.z]);
    w.dawn("sleep"), expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(2.2);
  });
  it("벽을 넘으면 안으로 붙고, 다른 가구와 문 앞과 사람 위에는 놓지 못한다", () => {
    const { w, p } = inn(); expect(w.furnSpot(p, "table", [X + 1, Z + 5], 0).ok).toBe(true);
    const q = w.furnSpot(p, "table", [X - 3, Z + 5], 0); expect([q.ok, q.x > X + 0.39]).toEqual([true, true]);
    const h = w.pieces.find((k) => k.k === "hearth")!; expect(w.furnSpot(p, "table", [h.x, h.z], 0).note).toBe("다른 가구가 있다");
    expect(w.furnSpot(p, "table", [w.home!.door, w.home!.z1 - 0.5], 0).note).toBe("문 앞은 비워 둔다"), expect(w.furnSpot(p, "table", [p.x, p.z], 0).note).toBe("사람이 서 있다");
    Object.assign(p, { x: 13, z: 12 }), expect(w.furnSpot(p, "table", [13, 13], 0).note).toBe("집 안에 놓는다");
  });
  it("벽에 거는 것은 가까운 벽에 붙고, 창과 문과 다른 액자를 피한다", () => {
    const { w, p } = inn(), q = w.furnSpot(p, "picture", [X + 4.6, Z + 1], 0); expect([q.ok, q.z, q.turn, q.y > 1]).toEqual([true, Z, 0, true]);
    expect(w.furnSpot(p, "picture", [X + 2.7, Z + 0.5], 0).note).toBe("창이 있다"), expect(w.furnSpot(p, "picture", [w.home!.door, Z + 6.8], 0).note).toBe("문이 있다");
    (p.bag.picture = 2), w.setPiece(p, "picture", [q.x, q.z], 0), expect(w.furnSpot(p, "picture", [q.x + 0.2, q.z], 0).note).toBe("다른 것이 걸려 있다");
  });
  it("깔개 위에는 가구를 놓고, 깔개끼리는 겹치지 않는다", () => {
    const { w, p } = inn(); (p.bag.rug = 1), w.setPiece(p, "rug", [X + 2, Z + 5], 0), expect(w.furnSpot(p, "table", [X + 2, Z + 5], 0).ok).toBe(true), expect(w.furnSpot(p, "rugBlue", [X + 2.2, Z + 5], 0).note).toBe("깔개끼리는 겹치지 않는다");
  });
  it("저장하고 불러와도, 옮겨 적어도 그대로다. 가구를 적지 않던 저장은 처음 가구로 시작한다", () => {
    const { w, p } = inn(), c = w.pieces.find((q) => q.k === "chair")!; w.takePiece(p, c.x, c.z), (p.bag.stool = 1), w.setPiece(p, "stool", [X + 2, Z + 5], 1);
    const s = JSON.parse(JSON.stringify(w.save())), o = make().w; o.load(s), expect(names(o)).toEqual(names(w)), expect(o.me.bag.chair).toBe(1), expect(o.places.length).toBe(w.places.length);
    const t = make().w; t.restoreAll(w.snapshot()), expect(t.print()).toBe(w.print()), expect(t.walls.settle(X + 2, Z + 5, 0.26, 0, 1.8)).toEqual(w.walls.settle(X + 2, Z + 5, 0.26, 0, 1.8));
    delete s.decor; const u = make().w; u.load(s), expect(names(u)).toContain("chair");
  });
  it("누가 앉아 있으면 집지 못하고, 침대가 없어도 깨어날 자리가 있다", () => {
    const { w, p } = inn(), c = w.places.find((q) => q.kind === "seat" && q.piece)!, f = w.join(2, X + 5, Z + 5); w.sitDown(f, c.x, c.z), w.takePiece(p, c.x, c.z), expect(p.bag.chair).toBe(0);
    const b = w.pieces.find((q) => q.k === "bed")!; w.takePiece(p, b.x, b.z), w.dawn("late"); for (const q of w.players) expect([q.x > X, q.z > Z, q.z < Z + 7]).toEqual([true, true, true]);
  });
  it("식탁에 바짝 붙은 의자에서도 빈 데로 일어난다", () => {
    const { w, p } = inn(), c = w.pieces.find((q) => q.k === "chair")!, s = w.places.find((q) => q.kind === "seat" && q.piece)!, [a, b] = w.walls.settle(s.to![0], s.to![1], RULES.radius, 0, RULES.tall, RULES.head);
    expect(Math.hypot(a - s.to![0], b - s.to![1])).toBeLessThan(0.05), w.sitDown(p, c.x, c.z), T(w, 3), T(w, 2, () => ({ mx: 1 })), expect([p.sit, Math.hypot(p.x - c.x, p.z - c.z) < 1.5]).toEqual([null, true]);
  });
  it("모든 가구에 만드는 법이 있다", () => { for (const k of ALL) if (ITEM[k].furn) expect([k, RECIPES.some((r) => r.make === k)]).toEqual([k, true]); });
});
