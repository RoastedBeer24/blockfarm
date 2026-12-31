// 마을: 오가기, 가게, 진료소, 의자, 분수. 자리는 village.ts의 것을 그대로 쓴다.
import { RANCH_IN } from "../src/ranch";
import { describe, expect, it } from "vitest";
import { ITEM } from "../src/sim/items";
import { SHOPS } from "../src/sim/market";
import { maxHealth } from "../src/sim/growth";
import { CROPS } from "../src/sim/crops";
import { IDLE, type Input, World } from "../src/sim/world";
import { AT, FOLKS, FOUNTAIN, HOUSES, paved, placesOf, VILLAGE } from "../src/village";
import { EVERYONE, LAST, outsideRoom, roofed, roomPlaces } from "../src/rooms";

const GATE = { x: 54, z: 20.5 };
const make = () => {
  const w = new World({ w: 60, h: 52, span: [LAST, 52], roofed, tillable: (x: number) => x < 53, high: (x: number, z: number) => roofed(x) ? outsideRoom(x, z) : x > 80 && VILLAGE.high(x - AT[0], z), blocks: [], gaps: [], edge: { x1: 54, z1: 47 }, places: [{ kind: "door", x: 13, z: 10.5, r: 0.55 }, ...placesOf(GATE, RANCH_IN), ...roomPlaces(null)], springs: [{ x: AT[0] + FOUNTAIN.x, z: FOUNTAIN.z, r: 1.6, y: 0.45, liquid: "water" }], seasons: true } as never), p = w.join(1, 20, 24);
  (w.flowing = false), (w.forced = "sun"), (w.called = w.day);
  return { w, p };
};
const T = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 ? f(i) : {}) } as Input]))), out.push(...w.events), (w.events = []); return out; };
const at = (id: string) => { const [x, z] = EVERYONE.find((k) => k.q.id === id)!.at; return { x, z }; };

describe("오가기", () => {
  it("문을 열면 마을로, 서쪽 문을 열면 농장으로 간다", () => {
    const { w, p } = make(); Object.assign(p, { x: 52.4, z: 20.5, yaw: -Math.PI / 2 });
    const ev = T(w, 60, (i) => ({ deed: i ? null : "travel" }));
    expect(ev.some((e) => e.type === "travel" && e.name === "마을")).toBe(true), expect(p.x).toBeGreaterThan(AT[0]), expect(w.walls.land(p.x, p.z)).toBe(0);
    Object.assign(p, { x: AT[0] + 8.4, z: 23.5, yaw: Math.PI / 2 }), T(w, 60, (i) => ({ deed: i ? null : "travel" })), expect(p.x).toBeLessThan(54);
  });
  it("마을에서도 걷고, 저장하면 그 자리에서 이어지고, 쓰러지거나 자면 집에서 깬다", () => {
    const { w, p } = make(); Object.assign(p, { x: AT[0] + 20, z: 20 }), T(w, 30, () => ({ mx: 1 })), expect(p.x).toBeGreaterThan(AT[0] + 21);
    const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))), expect(o.me.x).toBeCloseTo(p.x, 1);
    w.dawn("fell"), expect(p.x).toBeLessThan(20);
  });
  it("둘이 다른 지역에 있어도 된다. 마을에는 짓거나 갈지 못한다", () => {
    const { w, p } = make(), q = w.join(2, AT[0] + 30, 30); T(w, 30, () => ({ mx: 1 })), expect(p.x).toBeGreaterThan(20.5), expect(q.x).toBeCloseTo(AT[0] + 30, 1);
    expect(w.beyond(AT[0] + 20, 30)).toBe(true), expect(w.canTill(AT[0] + 20, 30)).toBe(false);
  });
  it("예전 저장을 불러와도 분수의 물이 있다", () => {
    const { w } = make(), s = JSON.parse(JSON.stringify(w.save())); s.puddles = s.puddles.filter((q: { spring?: number }) => !q.spring);
    const o = make().w; o.load(s), expect(o.puddles.filter((q) => q.spring).length).toBe(1), o.load(JSON.parse(JSON.stringify(o.save()))), expect(o.puddles.filter((q) => q.spring).length).toBe(1);
  });
});
describe("가게", () => {
  const front = (id: string) => { const q = make(), k = at(id); Object.assign(q.p, { x: k.x, z: k.z + 1.2 }); return q; };
  it("제철 씨앗을 바로 산다. 돈이 모자라면 살 수 있는 만큼만 산다", () => {
    const { w, p } = front("helen"), g = w.goods(p, "store"), seeds = g.filter((q) => ITEM[q.item].seed); expect(seeds.length).toBeGreaterThan(3), expect(seeds.every((q) => w.grows(ITEM[q.item].seed!))).toBe(true);
    const k = seeds.find((q) => !q.far)!, had = p.bag[k.item]; w.money = k.cost * 3 + 1;
    T(w, 2, (i) => ({ trade: i ? null : { shop: "store", buy: k.item, n: 5 } })), expect([p.bag[k.item] - had, w.money]).toEqual([3, 1]);
    T(w, 2, (i) => ({ trade: i ? null : { shop: "store", buy: k.item, n: 1 } })), expect(w.money).toBe(1);
  });
  it("레벨이 모자란 씨앗, 팔지 않는 것, 멀리서는 사지 못한다", () => {
    const { w, p } = front("helen"); w.money = 9999; const hard = w.goods(p, "store").find((q) => q.far); if (hard) T(w, 1, () => ({ trade: { shop: "store", buy: hard.item } })), expect(p.bag[hard.item]).toBe(0), expect(CROPS[ITEM[hard.item].seed!].level).toBeGreaterThan(0);
    T(w, 1, () => ({ trade: { shop: "store", buy: "potion" } })), expect(p.bag.potion).toBe(0);
    p.x -= 9; T(w, 1, () => ({ trade: { shop: "store", buy: "rope" } })), expect(p.bag.rope).toBe(0), expect(w.money).toBe(9999);
  });
  it("진료소는 다친 만큼 받고 고친다. 멀쩡하면 받지 않는다", () => {
    const { w, p } = front("oscar"); w.money = 200; T(w, 1, () => ({ trade: { shop: "clinic", cure: true } })), expect(w.money).toBe(200);
    (p.health = 40), (p.cold = 0.6), T(w, 1, () => ({ trade: { shop: "clinic", cure: true } })), expect(p.health).toBe(maxHealth(p)), expect(p.cold).toBeLessThan(0.05), expect(w.money).toBe(140);
  });
  it("물약은 체력과 마나를 채우고, 배고플 때 저절로 먹지 않는다", () => {
    const { w, p } = make(); p.bag = { ...p.bag, potion: 1, manaPotion: 1 }; (p.health = 30), (p.mana = 10);
    expect(w.eat(p, true)).toBe(false), T(w, 70, (i) => ({ eat: i ? false : "potion" })), expect(p.health).toBeGreaterThanOrEqual(90);
    T(w, 70, (i) => ({ eat: i ? false : "manaPotion" })), expect(p.mana!).toBeGreaterThan(59), expect([p.bag.potion, p.bag.manaPotion]).toEqual([0, 0]);
  });
  it("파는 것은 모두 산 값보다 비싸게 되팔 수 없다", () => { for (const s of Object.values(SHOPS)) for (const [k, cost] of s.stock) expect([k, cost > ITEM[k].price]).toEqual([k, true]); });
});
describe("의자와 분수", () => {
  const seat = placesOf(GATE, RANCH_IN).filter((q) => q.kind === "seat");
  it("앉고, 움직이면 일어난다. 한 자리에 둘이 앉지 못한다", () => {
    const { w, p } = make(), s = seat[0], q = w.join(2, 1, 1); Object.assign(p, { x: s.to![0], z: s.to![1], yaw: s.to![2] + Math.PI });
    T(w, 60, (i) => ({ deed: i ? null : "sit" })), expect([!!p.sit, p.x, p.y > 0.4]).toEqual([true, s.x, true]);
    w.sitDown(q, s.x, s.z), expect(q.sit).toBeFalsy();
    const o = make().w; o.load(JSON.parse(JSON.stringify(w.save()))), expect(o.me.sit).toBeFalsy();
    T(w, 20, () => ({ mx: 1 })), expect([p.sit, p.y]).toEqual([null, 0]);
  });
  it("앉아 있다가 맞으면 일어난다", () => { const { w, p } = make(), s = seat[1]; w.sitDown(p, s.x, s.z), T(w, 5), expect(p.sit).toBeTruthy(), w.wound(p, 10, s.x, s.z - 2), T(w, 3), expect(p.sit).toBeFalsy(); });
  it("분수에서 물뿌리개를 채운다. 얼면 못 한다", () => {
    const { w, p } = make(); Object.assign(p, { x: AT[0] + FOUNTAIN.x, z: FOUNTAIN.z + 2.4, yaw: 0, can: 0, grip: "can" });
    const f = () => w.targets(p).find((q) => q.place?.name === "분수")!.list.find((q) => q.deed === "fill")!; expect(f().ok).toBe(true), (w.ice = 0.6), expect(f().ok).toBe(false);
  });
});
it("문 앞과 마을 사람의 자리는 낮은 땅이고, 가게 앞은 돌길이다", () => {
  for (const q of [...HOUSES.map((h) => h.door), ...FOLKS.map((f) => [f.x, f.z] as [number, number])]) expect([q, VILLAGE.high(q[0], q[1])]).toEqual([q, false]);
  for (const id of ["town-store", "town-clinic"]) { const [x, z] = HOUSES.find((h) => h.model === id)!.door; expect([id, paved(x, z + 1)]).toEqual([id, true]); }
});
