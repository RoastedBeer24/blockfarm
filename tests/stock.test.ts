// 외양간의 염소와 양: 하루의 흐름, 물과 먹이, 젖과 털, 새끼, 사기, 저장과 함께하기 (docs/barn.md).
import { describe, expect, it } from "vitest";
import { outOf, SHEDS } from "../src/sim/shed";
import { ADULT, BARE, CARRY, COST, DRINK, FULL, type Herd, RACK, RIPE, ROOM, TANK, WEAN } from "../src/sim/stock";
import { type Body, IDLE, type Input, World } from "../src/sim/world";

const make = (o: object = {}) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], ...o } as never), p = w.join(1, 5, 5); (w.flowing = false), (w.clock = 600); return { w, p }; };
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))), out.push(...w.events), each(); return out; };
/** 외양간 하나와 [종, 수컷] 목록. */
const farm = (list: [Herd, boolean?][] = [["goat"]], open = true, o: object = {}) => {
  const q = make(o), s = q.w.setTile("barn", 20.5, 20.5, undefined, 0); (s.open = open), q.w.link(s.x, s.z), (s.feed = 20), (s.water = TANK);
  const all = list.map(([k, m], i) => { const [x, z] = outOf(s, ...SHEDS.barn.beds![i]); return q.w.raise0(k, x, z, q.w.day - 20, s.id, 0, !!m); }); (q.w.events = []);
  return { ...q, s, all };
};
const h = (b: Body) => b.life!.stock!, inside = (w: World, b: Body, s: Body) => w.housed(b.x, b.z) === s;
const care = (w: World) => { for (const b of w.herds()) Object.assign(h(b), { fed: true, drunk: true }); };

describe("하루", () => {
  it("아침에 나가 풀을 뜯고, 저녁에 들어와 물을 마시고 저마다 다른 자리에서 잔다", () => {
    const { w, s, all } = farm([["goat"], ["goat"], ["sheep"], ["sheep"]]); w.clock = 480; T(w, 60 * 40); expect(all.filter((b) => !inside(w, b, s)).length).toBeGreaterThan(2), expect(all.some((b) => h(b).out > 8)).toBe(true);
    w.clock = 1000; T(w, 60 * 50); w.clock = 1150; T(w, 60 * 60); expect(all.map((b) => [inside(w, b, s), h(b).goal, h(b).drunk])).toEqual(all.map(() => [true, "sleep", true]));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6)));
  });
  it("문이 닫혀 있으면 안에서 건초와 물을 먹고, 벽을 넘지 않는다", () => { const { w, s, all } = farm([["goat"], ["sheep"], ["sheep", true]], false); w.clock = 400; let out = 0; T(w, 60 * 70, () => ({}), () => all.forEach((b) => inside(w, b, s) || out++)); expect(out).toBe(0), expect(all.every((b) => h(b).fed && h(b).drunk)).toBe(true), expect([s.feed, s.water]).toEqual([17, TANK - DRINK * 3]); });
  it("비가 오면 염소는 들어오고 양은 밖에 남는다", () => {
    const { w, s, all } = farm([["goat"], ["goat"], ["sheep"], ["sheep"]], true, { seasons: true }); (w.clock = 560), (w.forced = "sun"), (w.called = w.day), all.forEach((b, i) => Object.assign(b, { x: 17 + i * 2, z: 28 })), care(w), T(w, 60 * 5), (w.forced = "rain"), T(w, 60 * 50);
    expect(all.slice(0, 2).every((b) => inside(w, b, s))).toBe(true), expect(all.slice(2).some((b) => !inside(w, b, s))).toBe(true);
  });
  it("때려도 다치지 않고, 젖먹이는 안아 들어도 얌전하다", () => {
    const { w, p, s, all } = farm([["goat"]]); Object.assign(all[0], { x: 8, z: 8 }), Object.assign(p, { x: 8, z: 9, yaw: 0 }), T(w, 40, (i) => ({ use: i === 0, aim: 0 })), expect(all[0].left).toBe(all[0].hp);
    const kid = w.raise0("goat", 12, 12, w.day, s.id, 0, false, all[0].id); Object.assign(p, { x: 12, z: 12.8, yaw: 0 }), (p.stats.str = 14), w.pickUp(p, kid), expect(p.hold).toBe(kid.id), T(w, 60 * 12), expect(p.hold).toBe(kid.id);
  });
});
describe("먹이와 물", () => {
  it("건초통과 물통을 채운다. 가득 차면 더 들지 않는다", () => {
    const { w, p, s } = farm([]); (s.feed = 25), (s.water = 0), (p.bag.hay = 9), (p.can = 12); let [x, z] = outOf(s, -1.5, -1.2); Object.assign(p, { x, z, yaw: 0 }), T(w, 60, (i) => ({ deed: i ? null : "feed" })), expect([s.feed, p.bag.hay]).toEqual([RACK, 4]);
    [x, z] = outOf(s, 1.78, -1.2); Object.assign(p, { x, z }), T(w, 80, (i) => ({ deed: i ? null : "tank" })), expect(s.water).toBeGreaterThan(0), expect(p.can).toBeLessThan(12);
  });
  it("맞닿은 홈통의 물이 물통에 든다. 떨어져 있으면 들지 않는다", () => {
    for (const [z, wet] of [[17.5, true], [16.5, false]] as const) { const { w, s } = farm([]); s.water = 0; const o = w.setTile("trough", 21.5, z); w.charge(o, 6, "water"); const kg = o.fill!.kg; T(w, 120); expect(s.water! > 0).toBe(wet); if (wet) expect(s.water! + o.fill!.kg).toBeCloseTo(kg, 1); }
  });
  it("헌 짚은 밤마다 쌓이고, 걷어 내면 가방에 든다", () => { const { w, p, s } = farm([["goat"], ["sheep"]]); w.dawn("sleep"), w.dawn("sleep"), expect(s.dung).toBe(4); const [x, z] = outOf(s, 0, 1.2); Object.assign(p, { x, z, yaw: 0 }); w.muckOut(p, x, z), expect([s.dung, p.bag.litter]).toEqual([0, 4]); });
});
describe("젖과 털", () => {
  it("먹고 마신 날만 센다. 암염소는 젖, 양은 털", () => {
    const { w, all } = farm([["goat"], ["goat", true], ["sheep"]]); w.dawn("sleep"), expect(h(all[0]).grown).toBe(0); for (let i = 0; i < RIPE.goat; i++) care(w), w.dawn("sleep"); expect(all.map((b) => w.ripe(b))).toEqual([true, false, false]); for (let i = RIPE.goat; i < RIPE.sheep; i++) expect(w.ripe(all[2])).toBe(false), care(w), w.dawn("sleep"); expect(w.ripe(all[2])).toBe(true);
  });
  it("양동이와 가위가 있어야 얻고, 털을 깎으면 며칠 홀쭉하다", () => {
    const { w, p, all: [g, s] } = farm([["goat"], ["sheep"]]); h(g).grown = h(s).grown = 9;
    for (const [b, deed, tool, item] of [[g, "milk", "pail", "milk"], [s, "shear", "shears", "wool"]] as const) {
      Object.assign(b, { x: 8, z: 8 }), Object.assign(p, { x: 8, z: 9, yaw: 0 }), T(w, 2); const f = () => w.targets(p).find((q) => q.target === b)!.list.find((o) => o.deed === deed)!; expect(f()).toMatchObject({ ok: false }); p.bag[tool] = 1; expect(f().ok).toBe(true);
      T(w, 110, (i) => ({ deed: i ? null : deed })), expect(p.bag[item]).toBeGreaterThan(0), expect(w.ripe(b)).toBe(false), Object.assign(b, { x: 30, z: 30 });
    }
    expect(w.shorn(s)).toBe(true); for (let i = 0; i < BARE; i++) care(w), w.dawn("sleep"); expect(w.shorn(s)).toBe(false);
  });
});
describe("새끼", () => {
  const born = () => { const q = farm([["goat"], ["goat", true]]); const ev: World["events"] = []; let n = 0; while (!ev.some((e) => e.type === "birth") && n++ < 60) care(q.w), q.w.dawn("sleep"), ev.push(...q.w.events), (q.w.events = []); return { ...q, ev, n }; };
  it("암수가 함께 살면 배고, 며칠 뒤 낳는다. 새끼는 어미를 따라다니고 자란다", () => {
    const { w, s, all, n } = born(); expect(n).toBeGreaterThan(CARRY), expect(n).toBeLessThan(60); const kids = w.lambsOf(all[0]); expect(kids.length).toBeGreaterThan(0), expect(kids[0].size).toBeLessThan(0.6); (w.clock = 600), T(w, 60 * 40); let far = 0; T(w, 60 * 20, () => ({}), () => (far = Math.max(far, Math.hypot(kids[0].x - all[0].x, kids[0].z - all[0].z)))), expect(far).toBeLessThan(5);
    for (let i = 0; i < WEAN; i++) w.dawn("sleep"); expect(h(kids[0]).mum).toBeUndefined(); for (let i = WEAN; i < ADULT; i++) w.dawn("sleep"); expect([kids[0].size, h(kids[0]).home]).toEqual([1, s.id]);
  });
  it("수컷이 없거나 종이 다르면 배지 않는다. 한 채에 정해진 수를 넘지 않는다", () => {
    const { w } = farm([["goat"], ["sheep", true]]); for (let i = 0; i < 40; i++) care(w), w.dawn("sleep"); expect(w.herds().length).toBe(2);
    const q = farm([["sheep"], ["sheep"], ["sheep"], ["sheep", true]]); for (let i = 0; i < 90; i++) care(q.w), q.w.dawn("sleep"); expect(q.w.herds().length).toBeGreaterThan(5), expect(q.w.herds().length).toBeLessThanOrEqual(FULL);
  });
});
describe("사기", () => {
  const ranch = (max = 3) => { const q = make({ zones: [{ name: "", x0: 28, z0: 28, x1: 36, z1: 36, foe: "goat", max, every: 0.2, kept: true }] }); T(q.w, 60); return q; };
  it("외양간과 자리와 돈이 있어야 사고, 다음 날 아침 외양간에 온다", () => {
    const { w, p } = ranch(), all = w.solid.filter((b) => b.life?.kept); expect(all.map((b) => !!b.life!.male)).toEqual([false, false, true]), w.setTile("coop", 12.5, 30.5), expect(w.adoptNote(all[0])).toContain("외양간을 먼저");
    const s = w.setTile("barn", 20.5, 20.5); (w.money = COST.goat[0] - 1), expect(w.adoptNote(all[0])).toContain("골드"), (w.money = COST.goat[0]), w.adopt(p, all[0]), expect([w.money, w.comers.length]).toEqual([0, 1]);
    w.dawn("sleep"); expect(w.herds().length).toBe(1), expect(w.flock().length).toBe(0), expect(inside(w, w.herds()[0], s)).toBe(true), expect(w.ripe(w.herds()[0])).toBe(true);
  });
  it("한 채에 여섯까지 산다", () => { const { w, p } = ranch(9); w.setTile("barn", 20.5, 20.5), (w.money = 9999); for (const b of w.solid.filter((o) => o.life?.zone === 0)) w.adopt(p, b); expect(w.comers.length).toBe(ROOM); });
});
describe("저장과 함께하기", () => {
  const some = () => { const q = farm([["goat"], ["goat", true], ["sheep"]]); Object.assign(h(q.all[0]), { love: 5, grown: 1, due: q.w.day + 2 }), (q.s.dung = 3), (q.s.water = 11); q.w.raise0("goat", 20, 21, q.w.day, q.s.id, 1, false, q.all[0].id), q.w.comers.push({ coat: 1, male: true, kind: "sheep" }); return q; };
  it("동물, 통, 새끼, 올 동물이 그대로 이어진다", () => {
    const { w } = some(), o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))); const pick = (v: World) => v.herds().map((b) => [b.kind, b.life!.male, b.life!.coat, b.size, h(b).name, h(b).love, h(b).grown, h(b).due]); expect(pick(o)).toEqual(pick(w));
    const c = o.sheds.find((b) => b.gone <= 0)!; expect([c.feed, c.water, c.dung]).toEqual([20, 11, 3]), expect(o.herds().every((b) => h(b).home === c.id)).toBe(true), expect(h(o.herds()[3]).mum).toBe(o.herds()[0].id), expect(o.comers).toEqual(w.comers); o.load(JSON.parse(JSON.stringify(o.save()))), expect(o.herds().length).toBe(4);
  });
  it("옮겨 적은 세상에서도 똑같이 산다", () => { const { w } = some(); (w.clock = 440), T(w, 300); const o = make().w; o.restoreAll(JSON.parse(JSON.stringify(w.snapshot()))); T(w, 60 * 30), T(o, 60 * 30), expect(o.print()).toBe(w.print()); });
  it("외양간을 거두면 건초와 헌 짚이 돌아오고, 새 외양간에 스스로 든다", () => { const { w, p, s, all } = farm([["goat"]]); Object.assign(all[0], { x: 28, z: 28 }), (s.dung = 2), w.foldShed(p, s), expect([p.bag.barn, p.bag.hay, p.bag.litter]).toEqual([1, 20, 2]); const n = w.setTile("barn", 30.5, 20.5); n.open = true, w.link(n.x, n.z), T(w, 60 * 10), expect(h(all[0]).home).toBe(n.id); });
});

describe("82판 점검에서 고친 것", () => {
  it("앉은 채 저장한 닭도 다음 날 걸어 나온다", () => {
    const { w } = make(), s = w.setTile("coop", 20.5, 20.5); (s.open = true), w.link(s.x, s.z); for (let i = 0; i < 6; i++) w.hatch0(...outOf(s, -1.5 + i * 0.4, 0.3), w.day - 20, s.id, 0, false); w.clock = 1150; T(w, 60 * 50); expect(w.flock().every((b) => b.life!.hen!.seat)).toBe(true);
    const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))); for (const b of o.flock()) { const [x, z] = o.walls.settle(b.x, b.z, b.r, 0, b.h); expect(Math.hypot(x - b.x, z - b.z)).toBeLessThan(0.02); } o.dawn("sleep"), (o.clock = 480), T(o, 60 * 40), expect(o.flock().filter((b) => o.housed(b.x, b.z)).length).toBeLessThan(4);
  });
  it("앉은 닭도 얼음이 녹는다", () => { const { w } = make(), s = w.setTile("coop", 20.5, 20.5), b = w.hatch0(...outOf(s, -1, 0.3), w.day - 20, s.id, 0, false); w.clock = 1150; T(w, 60 * 20); expect(b.life!.hen!.seat).toBeTruthy(); b.state.ice = 4; T(w, 60 * 15); expect(b.state.ice ?? 0).toBeLessThanOrEqual(0); });
  it("사 가도 무리의 암수가 그대로다", () => { for (const male of [false, true]) { const q = make({ zones: [{ name: "", x0: 28, z0: 28, x1: 36, z1: 36, foe: "goat", max: 3, every: 0.1, kept: true }] }); T(q.w, 60); q.w.setTile("barn", 20.5, 20.5), (q.w.money = 9999); const all = () => q.w.solid.filter((b) => b.life?.zone === 0 && b.gone <= 0); for (let i = 0; i < 4; i++) q.w.adopt(q.p, all().find((b) => !!b.life!.male === male)!), q.w.dawn("sleep"), T(q.w, 600), expect([all().length, all().filter((b) => b.life!.male).length]).toEqual([3, 1]); } });
  it("언 물통은 가득해도 부어 녹이고, 한동안 다시 얼지 않는다", () => { const { w, p, s } = farm([], true, { seasons: true }); w.air = () => -9; T(w, 30); expect(s.frozen).toBe(true); p.can = 5; const [x, z] = outOf(s, 1.78, -1.2); Object.assign(p, { x, z, yaw: 0 }), expect(w.targets(p).find((q) => q.place?.kind === "tank")!.list[0].ok).toBe(true), w.fillTank(p, x, z), T(w, 60 * 30), expect(s.frozen).toBe(false), T(w, 60 * 40), expect(s.frozen).toBe(true); });
  it("부서지면 든 것이 쏟아지고, 던진 것에는 상하지 않는다", () => { const { w, s } = farm([]); s.dung = 3; const b = w.add("stone", 15, 20.5); for (let i = 0; i < 20; i++) w.slamInto(b, 16.9, 20.5, 1, 0, 14); expect(s.left).toBe(s.hp); w.lose(s, "broke"); expect(w.loot.filter((l) => l.kind === "hay").reduce((a, l) => a + (l.n ?? 1), 0)).toBe(20), expect(w.loot.some((l) => l.kind === "litter")).toBe(true); });
  it("멀리 간 동물에게서는 젖을 얻지 못하고, 쓰러진 동물은 쓰다듬어도 쉰다", () => { const { w, p, all: [g] } = farm(); h(g).grown = 9; Object.assign(p, { x: g.x + 4, z: g.z }), w.takeYield(p, g), expect(p.bag.milk).toBe(0); g.life!.mood = "down"; w.petHen(p, g), expect(g.life!.mood).toBe("down"); });
  it("열린 울타리 문은 옮겨 적은 세상에서도 열려 있다", () => { const sw = () => ({ x: 10, z: 10, out: 1, open: false, block: { p: [[9, 9.9], [11, 9.9], [11, 10.1], [9, 10.1]] as [number, number][], lo: 0, hi: 1, off: false } }), { w } = make({ swings: [sw()] }); w.swings[0].open = w.swings[0].block.off = true; const o = make({ swings: [sw()] }).w; o.restoreAll(JSON.parse(JSON.stringify(w.snapshot()))); expect([o.swings[0].open, o.swings[0].block.off]).toEqual([true, true]); });
});
it("산 동물은 새끼가 태어나 여섯을 넘어도 들어오고, 꽉 차면 기다린다고 알린다", () => {
  const { w } = farm([["goat"], ["goat"], ["goat"], ["sheep"], ["sheep"], ["sheep"], ["sheep"]]); w.comers = [{ coat: 0, male: false, kind: "goat" }, { coat: 0, male: true, kind: "sheep" }]; w.dawn("sleep"); expect([w.herds().length, w.comers.length]).toEqual([8, 1]); const e = w.events.find((q) => q.type === "dawn") as { hens?: { waits: number } }; expect(e.hens?.waits).toBe(1);
});
