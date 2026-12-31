// 목장: 오가는 길, 매대, 울타리 문, 주인이 있는 가축. 자리는 ranch.ts의 것을 그대로 쓴다.
import { describe, expect, it } from "vitest";
import { landAt, LANDS } from "../src/lands";
import { PENS, RANCH, RANCH_AT, RANCH_FOLKS, RANCH_HOUSES, RANCH_IN, RANCH_ZONES, ranchPlaces, swingsOf } from "../src/ranch";
import { LAST, outsideRoom, ROOM0, roofed, roomPlaces } from "../src/rooms";
import { become, born, CREATURES } from "../src/sim/creatures";
import { ALL } from "../src/sim/items";
import { SHOPS } from "../src/sim/market";
import { IDLE, type Input, World } from "../src/sim/world";
import { AT, LANE_IN, placesOf, VILLAGE } from "../src/village";

const box = (x0: number, z0: number, x1: number, z1: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][], lo: 0, hi: 0.9, off: false });
/** 울타리를 두른 진짜 목장. 건물과 소품은 없다. */
const make = () => {
  const swings = swingsOf(), rails = PENS.flatMap((q) => { const [a, b, c, d] = [q.x0 + 90, q.z0, q.x1 + 90, q.z1], g = q.gate + 90, cut = (z: number) => [box(a, z - 0.1, g, z + 0.1), box(g + 2, z - 0.1, c, z + 0.1)]; return [box(a - 0.1, b, a + 0.1, d), box(c - 0.1, b, c + 0.1, d), ...(q.side === "s" ? [box(a, b - 0.1, c, b + 0.1), ...cut(d)] : [...cut(b), box(a, d - 0.1, c, d + 0.1)])]; });
  const w = new World({ w: 60, h: 52, span: [LAST, 52], roofed, high: (x: number, z: number) => { const l = landAt(x); return roofed(x) ? outsideRoom(x, z) : l ? l.map.high(x - l.at[0], z) : false; }, blocks: [...rails, ...swings.map((s) => s.block)], swings, zones: RANCH_ZONES, gaps: [], edge: { x1: 54, z1: 47 }, places: [{ kind: "door", x: 13, z: 10.5, r: 0.55 }, ...placesOf({ x: 54, z: 20.5 }, RANCH_IN), ...ranchPlaces(LANE_IN), ...roomPlaces(null)] } as never), p = w.join(1, 118, 24);
  (w.flowing = false), (w.forced = "sun"), (w.called = w.day);
  return { w, p };
};
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))), out.push(...w.events), each(); return out; };
const herd = (w: World, kind = "") => w.solid.filter((b) => b.life?.kept && b.gone <= 0 && (!kind || b.kind === kind));

describe("지역", () => {
  it("지역과 방의 자리가 서로 겹치지 않고, 벽의 칸 번호(천 미만)에 든다", () => {
    const l = [...LANDS.map((q) => [q.at[0] - 16, q.at[0] + q.map.w + 16]), [ROOM0 - 24, LAST]].sort((a, b) => a[0] - b[0]);
    expect(l[0][0]).toBeGreaterThan(60 + 9), l.slice(1).forEach((q, i) => expect(q[0]).toBeGreaterThanOrEqual(l[i][1] - 32)), expect(LAST).toBeLessThan(1000);
    for (const q of LANDS) for (const x of [0, q.map.w / 2, q.map.w]) expect(landAt(q.at[0] + x)?.id).toBe(q.id);
    expect(landAt(30)).toBeUndefined(), expect(landAt(ROOM0)).toBeUndefined();
  });
  it("마을의 북쪽 문으로 목장에 가고, 돌아오면 그 문 앞이다", () => {
    const { w, p } = make(); Object.assign(p, { x: LANE_IN.x, z: LANE_IN.z, yaw: 0 });
    expect(T(w, 60, (i) => ({ deed: i ? null : "travel" })).some((e) => e.type === "travel" && e.name === "목장")).toBe(true), expect(landAt(p.x)?.name).toBe("목장"), expect(w.walls.land(p.x, p.z)).toBe(0);
    Object.assign(p, { x: RANCH_IN[0], z: RANCH_IN[1] + 0.8, yaw: Math.PI }), T(w, 60, (i) => ({ deed: i ? null : "travel" })), expect(landAt(p.x)?.name).toBe("마을"), expect([p.x, p.z]).toEqual([LANE_IN.x, LANE_IN.z]);
  });
  it("문 앞과 사람의 자리는 낮은 땅이다", () => { for (const [x, z] of [...RANCH_HOUSES.map((h) => h.door), ...RANCH_FOLKS.map((f) => [f.x, f.z] as [number, number])]) expect(RANCH.high(x, z)).toBe(false); expect(VILLAGE.high(LANE_IN.x - AT[0], LANE_IN.z)).toBe(false); });
  it("매대에서 건초와 모이를 산다", () => {
    const { w, p } = make(), f = RANCH_FOLKS.find((q) => q.shop === "ranch")!; Object.assign(p, { x: RANCH_AT[0] + f.x, z: f.z + 1.3 }), (w.money = 100);
    T(w, 2, (i) => ({ trade: i ? null : { shop: "ranch", buy: "hay", n: 5 } })), expect([p.bag.hay, w.money]).toEqual([5, 100 - 5 * SHOPS.ranch.stock[0][1]]);
    for (const [k] of SHOPS.ranch.stock) expect(ALL).toContain(k);
  });
});
describe("울타리 문", () => {
  it("다가가면 열리고, 지나가면 닫힌다. 사람이 온 반대쪽으로 열린다", () => {
    const { w, p } = make(), s = w.swings[0]; T(w, 1), expect([s.open, s.block.off]).toEqual([false, false]);
    Object.assign(p, { x: s.x, z: s.z + 3 }), T(w, 120, () => ({ mz: -1 })), expect(p.z).toBeLessThan(s.z - 2), expect(s.open).toBe(false), expect(s.out).toBe(-1);
    T(w, 30, () => ({ mz: 1 })), T(w, 100, () => ({ mz: 1 })), expect(p.z).toBeGreaterThan(s.z), expect(s.out).toBe(1);
  });
});
describe("목장의 가축", () => {
  it("풀밭마다 정해진 수가 처음부터 있고, 털빛이 섞여 있다", () => { const { w } = make(); T(w, 30); for (const q of PENS) { const l = herd(w, q.foe); expect([q.foe, l.length]).toEqual([q.foe, q.max]), expect(new Set(l.map((b) => b.life!.coat)).size).toBe(CREATURES[q.foe].coats); } });
  it("걸어 다니되 제 풀밭을 떠나지 않는다", () => {
    const { w } = make(); T(w, 5); const at = herd(w).map((b) => [b.x, b.z]); let out = 0;
    T(w, 60 * 40, () => ({}), () => { for (const b of herd(w)) if (!w.roams(b.life!, b.x, b.z, 0.5)) out++; }), expect(out).toBe(0), expect(herd(w).filter((b, i) => Math.hypot(b.x - at[i][0], b.z - at[i][1]) > 0.5).length).toBeGreaterThan(8);
  });
  it("먹이를 들면 따라오지만, 풀밭을 나가면 그만둔다", () => {
    const { w, p } = make(), pen = PENS[0]; Object.assign(p, { x: 90 + pen.gate + 1, z: pen.z1 - 3 }), T(w, 5); p.bag.hay = 1;
    T(w, 60 * 14, () => ({ item: "hay" })); const near = () => herd(w, "sheep").filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < 3).length; expect(near()).toBeGreaterThan(1);
    T(w, 60 * 3, () => ({ item: "hay", mz: 1 })), T(w, 60 * 8, () => ({ item: "hay" })), expect(herd(w, "sheep").every((b) => b.z < pen.z1)).toBe(true), expect(near()).toBe(0);
  });
  it("때려도 다치지 않고, 들고 갈 수 없다. 불에 크게 다쳐도 죽지 않는다", () => {
    const { w, p } = make(); T(w, 5); const b = herd(w, "goat")[0]; Object.assign(p, { x: b.x, z: b.z + 1, yaw: 0 }); p.stats.str = 20;
    T(w, 40, (i) => ({ use: i === 0, aim: 0 })), expect(b.left).toBe(b.hp), expect(w.grasp(p, b)).toBe(""), w.damage(b, 999), expect([b.gone, b.life!.mood]).toEqual([0, "down"]);
  });
  it("울타리 밖에 떨어지면 보는 사람이 없을 때 돌아온다", () => { const { w, p } = make(); T(w, 5); const b = herd(w, "chicken")[0]; Object.assign(b, { x: 120, z: 36 }), Object.assign(p, { x: 20, z: 20 }), T(w, 130), expect(w.roams(b.life!, b.x, b.z)).toBe(true); });
  it("저장을 불러와도 수가 늘거나 줄지 않는다", () => { const { w } = make(); T(w, 30); const o = make().w; T(o, 10), o.load(JSON.parse(JSON.stringify(w.save()))), T(o, 30), expect(herd(o).length).toBe(PENS.reduce((a, q) => a + q.max, 0)); });
  it("옮겨 적은 세상에서도 똑같이 움직인다", () => {
    const { w } = make(); T(w, 200); const n = make().w; T(n, 1), n.restoreAll(JSON.parse(JSON.stringify(w.snapshot()), (_, v) => v)), expect(n.print()).toBe(w.print()), T(w, 600), T(n, 600), expect(n.print()).toBe(w.print());
  });
  it("농장의 울타리에 사는 가축은 그대로 다치고 잡힌다", () => { const { w } = make(), b = w.add("goat", 20, 20); (b.life = born(20, 20, -1, 1e9, 0)), become(b.life, "idle", 9), w.damage(b, 999), expect(b.gone).toBeGreaterThan(0); });
});
