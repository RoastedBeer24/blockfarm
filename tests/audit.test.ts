// 전체 점검(58판)에서 찾아 고친 것들. 저장, 함께하기, 얼음, 끌기처럼 규칙 둘이 만나는 자리다.
import { describe, expect, it } from "vitest";
import { settleSelf, NOBODY } from "../src/sim/calling";
import { plain } from "../src/sim/growth";
import { calm } from "../src/sim/matter";
import { IDLE, type Input, type Kind, World } from "../src/sim/world";
import { village } from "./village";

const field = (): World => { const w = new World({ w: 30, h: 30, high: () => false, blocks: [] } as never); w.flowing = false; w.join(1, 5, 25); return w; };
const run = (w: World, s: number, i: Partial<Input> = {}) => { const out: World["events"] = []; for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, { ...IDLE, ...i } as Input]])), out.push(...w.events); return out; };
const again = (w: World, make: () => World): World => { const o = make(); o.load(JSON.parse(JSON.stringify(w.save()))); return o; };

describe("저장하고 이어 하기", () => {
  it("넘어가던 나무는 이어 해도 통나무를 남긴다", () => {
    const w = village(), t = w.bodies.find((b) => b.mat === "tree")!;
    w.fell(t, 1, 0, 1), run(w, 0.2);
    const o = again(w, village);
    expect(o.falls.length).toBe(1), run(o, 4), expect(o.solid.filter((b) => b.kind === "log" && b.gone <= 0).length).toBe(3);
  });
  it("부서진 팻말은 이어 해도 부서진 채이고, 돌아올 날도 그대로다", () => {
    const w = field(), s = w.build("sign", 15, 15);
    w.lose(s, "broke");
    const o = again(w, field), b = o.solid.find((q) => q.kind === "sign")!;
    expect([b.gone > 0, b.until]).toEqual([true, s.until]);
    o.dawn("sleep"), run(o, 0.5), expect([b.gone <= 0, b.left]).toEqual([true, b.hp]);
  });
  it("문의 방향과 무더위에 마른 날, 추위와 얼음 구멍도 남는다", () => {
    const w = field(), g = w.setTile("gate", 10.5, 10.5);
    w.setTile("rail", 10.5, 11.5), w.setTile("rail", 11.5, 10.5), (g.turn = 0), w.link(10.5, 10.5);
    (w.parched = 3), (w.holes = [{ x: 4, z: 4, r: 0.5, k: 1 }]), (w.players[0].cold = 0.7);
    const o = again(w, field);
    expect([o.tileAt(10.5, 10.5)!.turn, o.parched, o.holes.length, o.players[0].cold]).toEqual([0, 3, 1, 0.7]);
  });
});
describe("함께하기", () => {
  it("뽑은 울타리의 이웃은 손님의 세상에서도 팔을 거둔다", () => {
    const w = field();
    w.setTile("rail", 10.5, 10.5);
    const b = w.setTile("rail", 11.5, 10.5);
    w.lose(b, "harvest");
    const o = field(); o.restoreAll(w.snapshot());
    const arms = (q: World) => q.tileAt(10.5, 10.5)!.fix!.blocks.map((k) => !!k.off);
    expect(arms(o)).toEqual(arms(w));
  });
  it("쓰러진 사람의 불은 다 타면 꺼지고, 공중이면 떨어지고, 떨어진 것을 줍지 않는다", () => {
    const w = field(), p = w.join(2, 15, 15);
    w.bed = { x: 3, z: 3 } as never, (p.y = 1.5), (p.air = true), (p.state.burn = 4), w.fall(p);
    w.loot.push({ id: 999, kind: "stone", x: 15.2, y: 0, z: 15, vx: 0, vy: 0, vz: 0, t: 1 });
    run(w, 6), expect([p.down, p.state.burn, p.y, p.bag.stone]).toEqual([true, 0, 0, 0]);
  });
  it("나가는 사람은 모은 것을 두고 가고, 받은 짐은 도로 가져간다", () => {
    const w = field(), p = w.join(2, 15, 15);
    (p.bag.stone = 7), w.leave(2);
    expect(w.loot.map((l) => [l.kind, l.n])).toEqual([["stone", 7]]);
  });
});
describe("상태가 만나는 자리", () => {
  it("끌고 가는 동안에도 타고, 새고, 터진다", () => {
    const end = (kind: Kind, set: (w: World, b: World["bodies"][number]) => void) => {
      const w = field(), p = w.players[0], b = w.build(kind, 6.2, 25);
      p.stats.str = 20;
      set(w, b), (p.tow = { id: b.id, dx: 1.2, dz: 0 });
      return [b, run(w, 8)] as const;
    };
    const [crate] = end("crate", (_, b) => (b.state.burn = 20)); expect(crate.left).toBeLessThan(crate.hp);
    const [, ev] = end("oil", (w, b) => (w.fillTo(b, 20), (b.state.burn = 11))); expect(ev.some((e) => e.type === "boom")).toBe(true);
    const [tub] = end("water", (w, b) => (w.fillTo(b, 20), (b.lying = true))); expect(tub.fill!.kg).toBeLessThan(6);
  });
  it("언 물은 달려도, 떨어뜨려도 쏟아지지 않고, 깨지면 얼음으로 나온다", () => {
    const w = field(), p = w.players[0], b = w.build("pail", 5.5, 25);
    w.fillTo(b, 8), (b.state.ice = 60), (p.hold = b.id), (b.by = 1);
    run(w, 3, { mx: 1, run: true }), expect(b.fill!.kg).toBe(8);
    w.free(p, b), (b.y = 1.8), run(w, 1), expect(b.fill!.kg).toBe(8);
    w.lose(b, "broke"), expect(w.puddles.length > 0 && w.puddles.every((q) => q.ice! > 0)).toBe(true);
  });
  it("든 채 아침이 되어도 항아리가 깨지지 않는다", () => {
    const w = field(), p = w.players[0], b = w.build("jar", 5.5, 25);
    w.fillTo(b, 3), (p.hold = b.id), (b.by = 1), run(w, 0.1), w.dawn("late"), run(w, 1);
    expect([b.gone, b.by, b.fill!.kg]).toEqual([0, 0, 3]);
  });
  it("지은 것이 있는 자리에는 나무가 다시 나지 않는다", () => {
    const w = village(), t = w.bodies.find((b) => b.mat === "tree")!;
    w.lose(t, "harvest"), (t.until = 2);
    const wall = w.setTile("dike", 12.5, 14.5);
    w.dawn("sleep"), expect(t.gone > 0).toBe(true);
    w.lose(wall, "harvest"), w.dawn("sleep"), expect(t.gone).toBe(0);
  });
  it("다 탄 큰 작물은 남는 것이 없고, 부수면 낱개가 나온다", () => {
    const loot = (how: "ash" | "broke") => { const w = field(); w.lose(w.build("giant", 15, 15, 0, undefined, { form: "pumpkin" }), how); return w.loot.length > 0; };
    expect([loot("ash"), loot("broke")]).toEqual([false, true]);
  });
  it("쓰던 것은 손에 쥐었다 떨구거나 출하 상자에서 도로 꺼내도 쓰던 것이다", () => {
    const w = field(), p = w.players[0];
    (p.bag.rail = 1), (p.worn.rail = [[9, 0]]);
    w.trade(p, { sell: "rail" }), expect(p.worn.rail!.length).toBe(0), w.trade(p, { back: "rail" }), expect(p.worn.rail).toEqual([[9, 0]]);
    const b = w.palm(p, "rail"); w.settleBit(b), expect(w.loot.at(-1)!.old).toEqual([9, 0]);
  });
  it("배가 불러도 추우면 따뜻한 것을 먹는다", () => {
    const w = field(), p = w.players[0];
    (p.bag.roast = 1), expect(w.eat(p, "roast")).toBe(false);
    (p.cold = 0.6), expect(w.eat(p, "roast")).toBe(true);
  });
  it("작은 경험치에도 다재다능이 붙는다", () => {
    const w = field(), p = w.players[0];
    settleSelf(p, { ...NOBODY, species: "human", gift: "skilled" }, plain());
    const was = p.skills.farm;
    for (let i = 0; i < 10; i++) w.gain(p, "farm", 1);
    expect(p.skills.farm - was).toBeCloseTo(12);
  });
  it("비가 오는 동안은 영하가 아니고, 눈이 오는 동안은 따뜻하지 않다", () => {
    for (const [kind, ok] of [["rain", (t: number) => t >= 0.9], ["storm", (t: number) => t >= 0.9], ["snow", (t: number) => t <= 2.1]] as const) for (let day = 1; day <= 112; day += 3) {
      const w = field(); (w.seasons = true), (w.day = day), (w.forced = kind);
      for (let c = 360; c < 1560; c += 60) if (((w.clock = c), w.force(kind) > 0.5)) expect(ok(w.air()), `${kind} ${day}일 ${c}분 ${w.air()}`).toBe(true);
    }
  });
  it("부서진 횃불은 나뭇가지를 남긴다", () => {
    const w = field(), t = w.build("torch", 15, 15); (t.state = calm()), w.lose(t, "broke");
    expect(w.loot.map((l) => l.kind)).toEqual(["stick"]);
  });
});
