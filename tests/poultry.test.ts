// 닭의 한살이: 사기, 하루의 흐름, 계란, 품기와 부화, 자라기, 저장과 함께하기 (docs/chickens.md).
import { describe, expect, it } from "vitest";
import { cooked, ITEM } from "../src/sim/items";
import { BUY, CLUTCH, CROWD, FEEDER, GROWN, HATCH, PRICE, YOUNG } from "../src/sim/poultry";
import { outOf, SHEDS } from "../src/sim/shed";
import { type Body, IDLE, type Input, World } from "../src/sim/world";

const make = (o: object = {}) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], ...o } as never), p = w.join(1, 5, 5); (w.flowing = false), (w.clock = 600); return { w, p }; };
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))), out.push(...w.events), each(); return out; };
/** 닭장 하나와 닭들. */
const farm = (hens = 1, cocks = 0, open = true, o: object = {}) => {
  const q = make(o), s = q.w.setTile("coop", 20.5, 20.5, undefined, 0); (s.open = open), q.w.link(s.x, s.z), (s.feed = 10);
  const all = Array.from({ length: hens + cocks }, (_, i) => { const [x, z] = outOf(s, -1.2 + i * 0.5, 0.2); return q.w.hatch0(x, z, q.w.day - 20, s.id, i % 3, i >= hens); }); (q.w.events = []);
  return { ...q, s, all, hen: all[0], cock: all[hens] };
};
const h = (b: Body) => b.life!.hen!, eggs = (s: Body) => s.nests!.reduce((a, n) => a + n.eggs.length, 0), inside = (w: World, b: Body, s: Body) => w.housed(b.x, b.z) === s;

describe("하루", () => {
  it("아침에 문이 열려 있으면 나가서 쪼아 먹고, 저녁에 들어와 횃대에서 잔다", () => {
    const { w, s, all } = farm(3, 1); w.clock = 400; T(w, 60 * 50); expect(all.filter((b) => !inside(w, b, s)).length).toBeGreaterThan(2), expect(all.every((b) => Math.hypot(b.x - 19.5, b.z - 25) < 10)).toBe(true), expect(all.some((b) => h(b).out > 10)).toBe(true);
    w.clock = 1150; T(w, 60 * 60); expect(all.map((b) => [inside(w, b, s), h(b).seat?.why])).toEqual(all.map(() => [true, "perch"])), expect(new Set(all.map((b) => h(b).seat!.i)).size).toBe(4), expect(all.every((b) => b.y > 0.4)).toBe(true);
    w.clock = 430; T(w, 60 * 8), expect(all.every((b) => !h(b).seat || h(b).seat!.why !== "perch")).toBe(true);
  });
  it("문이 닫혀 있으면 안에서 지내고 모이통에서 먹는다. 벽을 넘지 않는다", () => { const { w, s, all } = farm(3, 0, false); w.clock = 420; let out = 0; T(w, 60 * 60, () => ({}), () => all.forEach((b) => inside(w, b, s) || out++)); expect(out).toBe(0), expect(all.every((b) => h(b).fed)).toBe(true), expect(s.feed).toBe(7); });
  it("비가 오면 들어온다", () => { const { w, s, all } = farm(3, 0, true, { seasons: true }); (w.clock = 640), (w.forced = "sun"), (w.called = w.day), T(w, 60 * 40), expect(all.some((b) => !inside(w, b, s))).toBe(true), (w.forced = "rain"), T(w, 60 * 50), expect(all.every((b) => inside(w, b, s))).toBe(true); });
  it("밤에 문이 닫혀 있으면 문 앞에서 기다린다", () => { const { w, s, hen } = farm(1, 0, false); Object.assign(hen, { x: 24, z: 27 }), (w.clock = 1150), T(w, 60 * 40); const [x, z] = w.doorOf(s, 0.9); expect(Math.hypot(hen.x - x, hen.z - z)).toBeLessThan(1.6); });
  it("수탉은 아침에 한 번 운다", () => { const { w, cock } = farm(1, 1); w.clock = 420; const ev = T(w, 60 * 20).filter((e) => e.type === "crows"); expect(ev.length).toBe(1), expect((ev[0] as { target: number }).target).toBe(cock.id); });
  it("안아 들면 얌전히 있고, 내려놓으면 다시 다닌다. 때려도 다치지 않는다", () => {
    const { w, p, hen } = farm(1); Object.assign(hen, { x: 8, z: 8 }), Object.assign(p, { x: 8, z: 9, yaw: 0 }), w.pickUp(p, hen), T(w, 60 * 12), expect(p.hold).toBe(hen.id), w.put(p, hen), T(w, 60), expect(hen.by).toBe(0);
    Object.assign(p, { x: hen.x, z: hen.z + 0.9, yaw: 0 }), T(w, 40, (i) => ({ use: i === 0, aim: 0 })), expect(hen.left).toBe(hen.hp);
  });
});
describe("계란", () => {
  it("배를 채우고 집에서 잔 암탉은 다음 날 아침 둥지에 올라가 하나를 낳는다", () => {
    const { w, s, hen } = farm(1); h(hen).fed = true; w.dawn("sleep"); expect(eggs(s)).toBe(0), expect(h(hen).lay).toBeGreaterThan(390); w.clock = h(hen).lay + 1; let sat = false;
    const ev = T(w, 60 * 40, () => ({}), () => (sat ||= h(hen).seat?.why === "lay")); expect(sat).toBe(true), expect(ev.filter((e) => e.type === "laid0").length).toBe(1), expect(eggs(s)).toBe(1), expect(s.nests!.flatMap((n) => n.eggs)[0][1]).toBe(0);
  });
  it("하루를 건너뛰어도 낳는다. 굶었거나 밖에서 잤으면 낳지 않는다", () => {
    const { w, s, hen } = farm(1); h(hen).fed = true, w.dawn("sleep"), w.dawn("sleep"), expect(eggs(s)).toBe(1);
    const q = farm(1); q.w.dawn("sleep"), expect(h(q.hen).lay).toBe(0); const r = farm(1, 0, false); (h(r.hen).fed = true), Object.assign(r.hen, { x: 30, z: 30 }), r.w.dawn("sleep"), expect(h(r.hen).lay).toBe(0);
  });
  it("둥지에서 꺼내고, 굽는다", () => {
    const { w, p, s } = farm(0); s.nests![1].eggs.push([1, 0], [1, 1]); const [x, z] = outOf(s, 1.2, -0.3); Object.assign(p, { x, z, yaw: 0 }); const f = w.targets(p).find((q) => q.place?.kind === "nest")!; expect(f.list[0]).toMatchObject({ deed: "collect", ok: true });
    T(w, 60, (i) => ({ deed: i ? null : "collect" })), expect([p.bag.egg, eggs(s)]).toEqual([2, 0]), expect(cooked("egg")).toBe("friedEgg"), expect(ITEM.friedEgg.food).toBeGreaterThan(0);
  });
  it("모이통을 채운다. 가득 차면 더 들지 않는다", () => { const { w, p, s } = farm(0); (s.feed = 15), (p.bag.feed = 9); const [x, z] = outOf(s, 1.3, 0.2); Object.assign(p, { x, z, yaw: -Math.PI / 2 }), T(w, 60, (i) => ({ deed: i ? null : "feed" })), expect([s.feed, p.bag.feed]).toEqual([FEEDER, 4]), expect(w.targets(p).find((q) => q.place?.kind === "feeder")!.list[0].ok).toBe(false); });
});
describe("품기와 부화", () => {
  const brooding = (o: object = {}) => { const q = farm(1, 1, true, o); q.s.nests![0].eggs.push([q.w.day, 1], [q.w.day, 1], [q.w.day, 0]); for (let i = 0; i < 12 && q.s.nests![0].hen === undefined; i++) (h(q.hen).fed = true), q.w.dawn("sleep"); return q; };
  it("수탉이 있으면 유정란이 된다", () => { const { w, s, hen } = farm(1, 1); h(hen).fed = true, w.dawn("sleep"), w.dawn("sleep"), expect(s.nests!.flatMap((n) => n.eggs)[0][1]).toBe(1); });
  it("하룻밤 남겨 둔 유정란은 암탉이 품는다. 무정란만 있으면 품지 않는다", () => {
    const { w, s, hen } = brooding(); expect(s.nests![0].hen).toBe(hen.id); (h(hen).fed = true), (w.clock = 500), T(w, 60 * 30), expect(h(hen).seat).toMatchObject({ why: "brood", i: 0 });
    const q = farm(1); q.s.nests![0].eggs.push([q.w.day, 0]); for (let i = 0; i < 8; i++) (h(q.hen).fed = true), q.w.dawn("sleep"); expect(q.s.nests!.every((n) => n.hen === undefined)).toBe(true);
  });
  it("품는 동안에는 계란을 꺼낼 수 없고, 암탉을 안아 내면 꺼낼 수 있다", () => {
    const { w, p, s, hen } = brooding(); (h(hen).fed = true), (w.clock = 500), T(w, 60 * 30); const [x, z] = outOf(s, 0.55, -0.35), n = s.nests![0].eggs.length; Object.assign(p, { x, z, yaw: 0 }); const f = () => w.targets(p).find((q) => q.place?.id === "0")!.list[0]; expect(f().ok).toBe(false), expect(f().note).toContain("품고 있다");
    p.stats.str = 14, w.pickUp(p, hen), expect(p.hold).toBe(hen.id), T(w, 5), w.collect(p, ...outOf(s, 0.53, -0.93)), expect([p.bag.egg, s.nests![0].hen]).toEqual([n, undefined]);
  });
  it("며칠 뒤 병아리가 깨어 어미를 따라다니고, 자라면 어미를 떠난다", () => {
    const { w, s, hen } = brooding(); const ev: World["events"] = []; for (let i = 0; i < HATCH; i++) (h(hen).fed = true), w.dawn("sleep"), ev.push(...w.events); const e = ev.find((k) => k.type === "hatched") as { n: number }; expect(e).toBeTruthy();
    const kids = w.flock().filter((b) => w.ageOf(b) === 0); expect(kids.length).toBe(e.n), expect(kids.length).toBeLessThanOrEqual(2), expect(eggs(s)).toBe(0); if (!kids.length) return;
    expect(kids[0].r).toBeLessThan(hen.r), (w.clock = 500), T(w, 60 * 40); let far = 0; T(w, 60 * 20, () => ({}), () => (far = Math.max(far, ...kids.map((b) => Math.hypot(b.x - hen.x, b.z - hen.z))))), expect(far).toBeLessThan(4.5);
    (w.clock = 1150), T(w, 60 * 40), expect(kids.every((b) => inside(w, b, s))).toBe(true), expect(h(hen).seat).toBeUndefined();
    for (let i = 0; i < YOUNG; i++) w.dawn("sleep"); expect(h(kids[0]).mum).toBeUndefined(); for (let i = YOUNG; i < GROWN; i++) w.dawn("sleep"); expect(kids[0].size).toBe(1);
  });
  it("한 채에 정해진 수를 넘겨 깨지 않고, 둥지가 넘치지 않는다", () => {
    const { w, s } = farm(4, 1); for (let d = 0; d < 40; d++) { for (const b of w.flock()) h(b).fed = true; w.dawn("sleep"); expect(s.nests!.every((n) => n.eggs.length <= CLUTCH)).toBe(true); } expect(w.flock().length).toBeLessThanOrEqual(CROWD), expect(w.flock().length).toBeGreaterThan(5);
  });
});
describe("사기", () => {
  const ranch = () => { const q = make({ zones: [{ name: "", x0: 28, z0: 28, x1: 36, z1: 36, foe: "chicken", max: 6, every: 0.2, kept: true }] }); T(q.w, 3); return q; };
  it("닭장과 자리와 돈이 있어야 사고, 다음 날 아침 닭장에 온다", () => {
    const { w, p } = ranch(), all = w.solid.filter((b) => b.life?.kept), hen = all.find((b) => !b.life!.male)!; expect(all.filter((b) => b.life!.male).length).toBe(2); expect(w.adoptNote(hen)).toContain("닭장을 먼저");
    const s = w.setTile("coop", 20.5, 20.5); w.money = PRICE.hen - 1, expect(w.adoptNote(hen)).toContain("골드"), (w.money = PRICE.hen), Object.assign(p, { x: hen.x, z: hen.z + 0.7, yaw: 0 }); T(w, 60, (i) => ({ deed: i ? null : "adopt" })), expect([w.money, w.comers.length]).toEqual([0, 1]), expect(w.solid.filter((b) => b.life?.kept && b.gone <= 0).length).toBe(5);
    w.dawn("sleep"); const mine = w.flock(); expect(mine.length).toBe(1), expect(inside(w, mine[0], s)).toBe(true), expect(w.ageOf(mine[0])).toBeGreaterThanOrEqual(GROWN), T(w, 120), expect(w.solid.filter((b) => b.life?.zone === 0 && b.gone <= 0).length).toBe(6);
  });
  it("한 채에 여섯까지 산다", () => { const { w, p } = ranch(); w.setTile("coop", 20.5, 20.5), (w.money = 9999); for (const b of w.solid.filter((o) => o.life?.zone === 0)) w.adopt(p, b); expect(w.comers.length).toBe(6); w.dawn("sleep"), T(w, 120); const b = w.solid.find((o) => o.life?.zone === 0 && o.gone <= 0)!; expect(w.adoptNote(b)).toContain(`${BUY}마리`); });
});
describe("저장과 함께하기", () => {
  it("닭, 둥지, 품는 일, 올 닭이 그대로 이어진다", () => {
    const { w, s, hen } = farm(2, 1); (s.nests![2].eggs = [[1, 1], [1, 0]]), (s.nests![2].hen = hen.id), (s.nests![2].since = 1), (h(hen).love = 5); const kid = w.hatch0(20, 20.6, 1, s.id, 1, false, hen.id); w.comers.push({ coat: 2, male: true });
    const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))); const q = o.flock(), c = o.sheds.find((b) => b.gone <= 0)!; expect(q.map((b) => [h(b).name, b.life!.male, b.life!.coat, h(b).love])).toEqual(w.flock().map((b) => [h(b).name, b.life!.male, b.life!.coat, h(b).love]));
    expect(q.every((b) => h(b).home === c.id)).toBe(true), expect([c.feed, c.nests![2].eggs, c.nests![2].since]).toEqual([10, [[1, 1], [1, 0]], 1]), expect(o.bodies[c.nests![2].hen!].life!.hen!.name).toBe(h(hen).name), expect(o.bodies[h(q.find((b) => h(b).name === h(kid).name)!).mum!].life!.hen!.name).toBe(h(hen).name), expect(o.comers).toEqual([{ coat: 2, male: true }]);
    o.load(JSON.parse(JSON.stringify(o.save()))), expect(o.flock().length).toBe(4);
  });
  it("옮겨 적은 세상에서도 똑같이 산다", () => { const { w } = farm(3, 1); (w.clock = 380), T(w, 300); const o = make().w; o.restoreAll(JSON.parse(JSON.stringify(w.snapshot()), (_, v) => v)); T(w, 60 * 30), T(o, 60 * 30), expect(o.print()).toBe(w.print()); });
  it("닭장이 타거나 없어지면 집을 잃고, 새 닭장에 스스로 든다. 거두면 계란과 모이가 돌아온다", () => {
    const { w, p, s, hen } = farm(1); s.nests![0].eggs.push([1, 0]), Object.assign(hen, { x: 28, z: 28 }), w.foldShed(p, s), expect([p.bag.coop, p.bag.egg, p.bag.feed]).toEqual([1, 1, 10]); const n = w.setTile("coop", 30.5, 24.5); n.open = true, w.link(n.x, n.z), T(w, 60 * 10), expect(h(hen).home).toBe(n.id);
  });
  it("둥지와 횃대는 닭장 안에 있고 서로 겹치지 않는다", () => { const q = SHEDS.coop; for (const l of [q.nests!, q.perch!]) l.forEach(([x, z], i) => { expect(Math.abs(x) < q.w / 2 && Math.abs(z) < q.d / 2).toBe(true); l.slice(i + 1).forEach(([a, c]) => expect(Math.hypot(a - x, c - z)).toBeGreaterThan(0.2)); }); });
});
it("둥지 셋과 횃대 여덟 모두에 올라앉을 수 있다", () => {
  for (const [why, n] of [["brood", 3], ["perch", 8]] as const) for (let i = 0; i < n; i++) {
    const { w, s, hen } = farm(1, 0, false); (h(hen).fed = true), (w.clock = why === "perch" ? 1200 : 600);
    if (why === "brood") (s.nests![i] = { eggs: [[1, 1]], hen: hen.id, since: w.day });
    else for (let k = 0; k < 8; k++) if (k !== i) { const b = w.hatch0(19 + k * 0.35, 21, -9, s.id, 0, false); h(b).seat = { why, i: k, t: 0 }; }
    T(w, 60 * 25), expect([why, i, h(hen).seat?.why, h(hen).seat?.i]).toEqual([why, i, why, i]);
  }
});
