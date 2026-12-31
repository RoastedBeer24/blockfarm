// 농장에 짓는 건물(닭장): 놓기, 문, 비와 불, 거두기, 저장과 함께하기 (docs/animals.md).
import { describe, expect, it } from "vitest";
import { ITEM } from "../src/sim/items";
import { SHOPS } from "../src/sim/market";
import { faceOf, intoOf, outOf, SHEDS } from "../src/sim/shed";
import { TILES } from "../src/sim/tiles";
import { type Body, IDLE, type Input, RULES, World } from "../src/sim/world";

const make = (o: object = {}) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], ...o } as never), p = w.join(1, 20, 27); w.flowing = false; return { w, p }; };
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))), out.push(...w.events), each(); return out; };
const coop = (w: World, x = 20.5, z = 20.5, turn = 0): Body => w.setTile("coop", x, z, undefined, turn);
const lack = (ev: World["events"]) => ev.flatMap((e) => (e.type === "lack" ? [e.need] : []));

describe("놓기", () => {
  it("가방의 닭장을 돌려 놓는다. 열다섯 칸을 차지하고 그 밑의 풀은 없어진다", () => {
    for (const turn of [0, 1, 2, 3]) {
      const { w, p } = make(), g = w.add("grass", 19.6, 20.2); p.bag.coop = 1; (p.x = 20), (p.z = 25);
      T(w, 60, (i) => ({ item: "coop", ...(i === 0 && { deed: "lay", at: [20.4, 20.6], to: [24, 20.6], turn: (turn * Math.PI) / 2 }) })); const b = w.sheds[0];
      expect([p.bag.coop, b?.x, b?.z, b?.turn, w.sheds.length]).toEqual([0, 20.5, 20.5, turn, 1]), expect(g.gone).toBeGreaterThan(0);
      expect(w.footOf("coop", 20.5, 20.5, turn).every(([x, z]) => w.housed(x, z) === b)).toBe(true), expect(w.footOf("coop", 20.5, 20.5, turn).length).toBe(15);
      expect(w.housed(20.5, turn % 2 ? 23.2 : 22.2)).toBeUndefined();
    }
  });
  it("밭, 울타리, 물건, 사람, 다른 건물이 있으면 놓지 못하고 까닭을 말한다", () => {
    const { w, p } = make(); (p.x = 5), (p.z = 5); expect(w.canLay("coop", 20.5, 20.5)).toBe("");
    w.setTile("rail", 22.5, 21.5); expect(w.canLay("coop", 20.5, 20.5)).toBe("먼저 치워야 한다"), expect(w.canLay("coop", 20.5, 20.5, 1)).toBe("");
    w.addPlot(20.5, 18.5), expect(w.canLay("coop", 20.5, 20.5, 1)).toBe("밭 위에는 놓지 않는다");
    const q = make(); (q.p.x = 5), q.w.build("crate", 19, 20), expect(q.w.canLay("coop", 20.5, 20.5)).toBe("다른 물건이 있다");
    const r = make(); (r.p.x = 21), (r.p.z = 20.4), expect(r.w.canLay("coop", 20.5, 20.5)).toBe("사람이 서 있다"), (r.p.x = 5), coop(r.w), expect(r.w.canLay("coop", 24.5, 20.5)).toBe("건물이 서 있다"), expect(r.w.canLay("rail", 20.5, 20.5)).toBe("건물이 서 있다"), expect(r.w.canLay("rail", 23.5, 20.5)).toBe(""), expect(r.w.canTill(20.5, 20.5)).toBe(false), expect(r.w.canLay("coop", 38.5, 20.5)).toBe("농장 안에만 놓는다");
  });
  it("안과 밖의 좌표가 서로 맞고, 짜임새가 모두 네모 안에 든다", () => {
    for (const turn of [0, 1, 2, 3]) { const b = { x: 3, z: 7, turn }, [x, z] = outOf(b, 1.3, -0.4), [u, v] = intoOf(b, x, z); expect(u).toBeCloseTo(1.3), expect(v).toBeCloseTo(-0.4); const [fx, fz] = outOf({ x: 0, z: 0, turn }, 0, 1); expect(fx).toBeCloseTo(Math.sin(faceOf(turn))), expect(fz).toBeCloseTo(Math.cos(faceOf(turn))); }
    for (const [k, q] of Object.entries(SHEDS)) { expect(TILES[k], k).toBeTruthy(), expect(ITEM[k as "coop"].tile).toBe(k), expect(q.w % 2 && q.d % 2).toBe(1); for (const [a, b, c, d] of q.inside) expect(Math.max(Math.abs(a), Math.abs(c)) <= q.w / 2 && Math.max(Math.abs(b), Math.abs(d)) <= q.d / 2, k).toBe(true); }
  });
  it("설계도는 목장에서 사고, 작업대에서 재료와 함께 닭장이 된다", () => {
    const { w, p } = make(); expect(SHOPS.ranch.stock.some(([k]) => k === "coopPlan")).toBe(true); w.build("bench", 20, 25.8), Object.assign(p.bag, { plank: 30, straw: 10, stone: 8 });
    expect(lack(T(w, 5, (i) => ({ craft: i ? null : { make: "coop", count: 1 } })))).toEqual(["재료가 부족하다"]), (p.bag.coopPlan = 1);
    T(w, 60 * 5, (i) => ({ craft: i ? null : { make: "coop", count: 1 } })), expect([p.bag.coop, p.bag.coopPlan, p.bag.plank]).toEqual([1, 0, 6]);
  });
});
describe("드나들기", () => {
  it("닫힌 문과 벽은 막고, 열면 걸어 들어간다. 네 방향 모두 같다", () => {
    for (const turn of [0, 1, 2, 3]) {
      const { w, p } = make(), b = coop(w, 20.5, 20.5, turn), [x, z] = w.doorOf(b, 1.3), [ix, iz] = w.doorOf(b, -1), d = { mx: Math.sign(Math.round(ix - x)), mz: Math.sign(Math.round(iz - z)) };
      Object.assign(p, { x, z, yaw: Math.atan2(-(ix - x), -(iz - z)) }), T(w, 60, () => d), expect(w.housed(p.x, p.z)).toBeUndefined();
      T(w, 60, (i) => ({ deed: i ? null : "swing" })), expect([turn, b.open]).toEqual([turn, true]), T(w, 40, () => d), expect(w.housed(p.x, p.z)?.id).toBe(b.id);
      // 안에서 닫으면 나가지 못한다
      T(w, 60, (i) => ({ deed: i ? null : "swing" })), expect(b.open).toBe(false); let out = 0; T(w, 60 * 8, (i) => ({ mx: Math.cos(i / 40), mz: Math.sin(i / 23), run: true, jump: i % 50 === 0 }), () => w.housed(p.x, p.z) || out++), expect(out).toBe(0);
    }
  });
  it("안의 둥지와 횃대와 먹이통을 파고들지 않고, 사람이 문에 서 있으면 닫히지 않는다", () => {
    const { w, p } = make(), b = coop(w); b.open = true, w.link(b.x, b.z); const [x, z] = w.doorOf(b, -0.07); Object.assign(p, { x, z }); w.swing(p, b), expect(b.open).toBe(true), expect(lack(w.events)).toEqual(["문 사이가 막혀 있다"]);
    const free = Array.from({ length: 200 }, (_, i) => { const [a, c] = outOf(b, ((i % 20) / 20 - 0.5) * 4.8, (Math.floor(i / 20) / 10 - 0.5) * 2.8), s = w.walls.settle(a, c, RULES.radius, 0, RULES.tall, RULES.head); return Math.hypot(s[0] - a, s[1] - c) < 0.01; }).filter(Boolean).length; expect(free).toBeGreaterThan(60);
  });
  it("무기와 화살에 부서지지 않는다", () => { const { w, p } = make(), b = coop(w); w.giveArms(), Object.assign(p, { x: 21.5, z: 22.4, yaw: 0 }), T(w, 200, (i) => ({ use: i % 40 === 0, aim: 0 })), expect([b.gone, b.left]).toEqual([0, b.hp]), expect(w.grasp(p, b)).toBe(""); });
});
describe("비와 불", () => {
  it("비가 와도 안은 젖지 않고, 놓인 모닥불도 꺼지지 않는다", () => {
    const { w, p } = make({ seasons: true }), b = coop(w); (w.forced = "rain"), (w.clock = 700), (w.called = w.day); Object.assign(p, { x: 20.5, z: 20.6 }); const q = w.join(2, 30, 30), pail = w.build("pail", 19.3, 21); T(w, 60 * 6);
    expect(p.state.wet).toBeLessThan(0.1), expect(q.state.wet).toBeGreaterThan(1), expect(pail.fill!.kg).toBe(0), expect(w.rainAt(20.5, 20.5)).toBe(0), expect(w.puddles.every((k) => !w.housed(k.x, k.z))).toBe(true), expect(b.gone).toBe(0);
  });
  it("불이 옮겨붙어 다 타면 재료의 절반이 남고 벽이 없어진다. 안에 있으면 덴다", () => {
    const { w, p } = make(), b = coop(w); Object.assign(p, { x: 20.5, z: 20.6 }); w.kindle(b); expect(b.state.burn).toBeGreaterThan(10); let hot = 0; T(w, 60 * 4, () => ({}), () => (hot = Math.max(hot, p.state.burn))), expect(hot).toBeGreaterThan(0);
    Object.assign(p, { x: 5, z: 5 }), T(w, 60 * 60), expect(b.gone).toBeGreaterThan(0), expect(w.housed(20.5, 20.5)).toBeUndefined(), expect(w.canLay("coop", 20.5, 20.5)).toBe("");
    const left = (k: string) => w.loot.filter((l) => l.kind === k).reduce((a, l) => a + (l.n ?? 1), 0); expect([left("plank"), left("stone")]).toEqual([12, 4]);
  });
  it("곁의 큰불은 어느 쪽 벽에서든 옮겨붙는다", () => { for (const [x, z] of [[23.4, 20.5], [20.5, 22.5], [17.6, 20.5]]) { const { w, p } = make(), b = coop(w), f = w.build("campfire", x, z); (p.x = 5), (f.state.burn = 300), T(w, 60 * 40), expect([x, z, b.state.burn > 0 || b.gone > 0]).toEqual([x, z, true]); } });
});
describe("거두기와 저장", () => {
  it("비어 있으면 거두어 가방에 넣고 다시 놓는다. 안에 무엇이 있으면 두고 본다", () => {
    const { w, p } = make(), b = coop(w); const [x, z] = w.doorOf(b, 0.8); Object.assign(p, { x, z, yaw: 0 }); const c = w.build("crate", 21, 20.6);
    expect(lack(T(w, 60, (i) => ({ deed: i ? null : "unset" }))).length).toBeGreaterThan(0), expect(b.gone).toBe(0), (c.gone = 1e9);
    T(w, 60, (i) => ({ deed: i ? null : "unset" })), expect([b.gone > 0, p.bag.coop, w.loot.length]).toEqual([true, 1, 0]), expect(w.walls.settle(20.5, 22, 0.3)).toEqual([20.5, 22]);
    coop(w, 20.5, 20.5, 1), expect(w.sheds.filter((q) => q.gone <= 0).length).toBe(1), expect(w.housed(20.5, 22.6)).toBeTruthy(), expect(w.housed(22.6, 20.5)).toBeUndefined();
  });
  it("저장을 불러와도 방향과 열린 문이 그대로다", () => {
    const { w } = make(), b = coop(w, 20.5, 20.5, 3); (b.open = true), (b.left = 77), w.link(b.x, b.z); const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))); const q = o.sheds.find((k) => k.gone <= 0)!;
    expect([q.x, q.z, q.turn, q.open, q.left, q.fix!.blocks[0].off, q.fix!.blocks[1].off]).toEqual([20.5, 20.5, 3, true, 77, true, false]);
  });
  it("나중에 들어온 사람의 세상에서도 똑같다", () => { const { w } = make(); coop(w, 20.5, 20.5, 1), w.setTile("rail", 24.5, 20.5), T(w, 60); const o = make().w; o.restoreAll(JSON.parse(JSON.stringify(w.snapshot()), (_, v) => v)); expect(o.sheds.length).toBe(1), expect(o.housed(20.5, 22)?.id).toBe(w.sheds[0].id), expect(o.print()).toBe(w.print()), T(w, 200, () => ({ mz: -1 })), T(o, 200, () => ({ mz: -1 })), expect(o.print()).toBe(w.print()); });
});
