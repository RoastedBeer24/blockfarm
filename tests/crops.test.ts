// 작물 208종: 표가 온전하고, 모두 심고 기르고 거둘 수 있다 (docs/crops.md).
import { describe, expect, it } from "vitest";
import { type Crop, CROPS, fed } from "../src/sim/crops";
import { ITEM, type Item } from "../src/sim/items";
import { Pond } from "../src/sim/pond";
import { IDLE, World } from "../src/sim/world";
import { nameOf } from "../src/sim/types";

const ALL = Object.keys(CROPS) as Crop[];
const land = (day = 1) => {
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [], seasons: true, pond: new Pond([{ x: 30, z: 30, r: 5 }]) });
  w.join(1, 20, 20), (w.day = day), (w.forced = "sun"), (w.clock = 600), (w.me.tool = 0);
  return w;
};
const spotOf = (w: World, c: Crop): [number, number] => (CROPS[c].bed === "shore" ? [30.5, 25.5] : [21.5, 20.5]);
/** 씨앗을 손에 들고 심는 데까지. */
const plant = (w: World, c: Crop) => {
  const [x, z] = spotOf(w, c), bed = CROPS[c].bed;
  if (bed === "soil" || bed === "paddy") w.till(x, z);
  if (bed !== "soil" && bed !== "tree" && bed !== "shore") (w.me.bag[bed] = 1), w.sow(w.me, x, z, bed);
  (w.me.bag[CROPS[c].seed] = 1), w.sow(w.me, x, z, CROPS[c].seed);
  return w.plotAt(x, z)!;
};
describe("작물의 표", () => {
  it("계절마다 넉넉하고, 채소와 곡식이 많고, 대부분 처음부터 심는다", () => {
    expect(ALL.length).toBe(208);
    const when = [0, 1, 2].map((s) => ALL.filter((k) => CROPS[k].bed !== "pot" && CROPS[k].when.includes(s)).length);
    when.forEach((n) => expect(n).toBeGreaterThanOrEqual(50));
    expect(ALL.filter((k) => ["root", "leaf", "fruit", "bean", "grain"].includes(CROPS[k].sort)).length / ALL.length).toBeGreaterThan(0.55);
    expect(ALL.filter((k) => CROPS[k].level).length).toBeLessThan(25);
  });
  it("이름이 겹치지 않고, 씨앗은 남는 장사다", () => {
    expect(new Set(Object.values(ITEM).map((q) => q.name)).size).toBe(Object.keys(ITEM).length);
    for (const k of ALL) {
      const c = CROPS[k], cost = ITEM[c.seed].cost!, times = c.again ? 1 + Math.floor((26 - (c.form === "tree" || c.form === "shrub" ? 0 : c.days)) / c.again) : 1;
      expect(cost, k).toBeGreaterThan(0);
      expect(ITEM[k].price * times * (c.many ? 2 : 1), `${k} ${ITEM[k].price}골드 ${times}번, 씨앗 ${cost}`).toBeGreaterThan(cost);
    }
  });
});
describe("심고 기르고 거둔다", () => {
  it("208종 모두 제자리에 심기고, 정한 날에 자라고, 손에 들어온다", () => {
    for (const c of ALL) {
      const d = CROPS[c], w = land(1 + d.when[0] * 28), b = plant(w, c), p = w.me;
      expect(b, c).toBeTruthy();
      expect([nameOf(b), b.gone, p.bag[d.seed]], c).toEqual([c, 0, 0]);
      for (let i = 0; i < d.days; i++) (b.moist = b.moist || !fed(b.bed)), (w.day = 1 + d.when[0] * 28), w.grow(b, d);
      expect(b.grown, c).toBe(1);
      const n = () => p.bag[d.item] + w.loot.filter((l) => l.kind === d.item).length;
      // 실제 동작으로 거둔다
      const [x, z] = [b.x, b.z];
      (p.x = x), (p.z = z - 0.75), (p.yaw = Math.PI), (p.tool = 0);
      w.equip(p, d.sickle ? 3 : 0);
      for (let i = 0; i < 100; i++) w.tick(new Map([[1, { ...IDLE, deed: i === 0 ? "harvest" : null, mark: `b${b.id}` }]]));
      expect(n(), c).toBeGreaterThan(0);
      expect(d.again ? b.gone <= 0 && b.grown! < 1 : b.gone > 0, c).toBe(true);
      expect(p.tool, `${c} 연장`).toBe(d.sickle ? 3 : 0);
    }
  });
  it("엉뚱한 자리에는 심기지 않고 까닭을 말한다", () => {
    for (const [seed, x, z] of [["seedRice", 21.5, 20.5], ["seedButton", 21.5, 20.5], ["seedWasabi", 21.5, 20.5], ["seedCarrot", 23.5, 23.5], ["seedCoffee", 21.5, 20.5]] as [Item, number, number][]) {
      const w = land(seed === "seedRice" ? 30 : 1);
      w.till(21.5, 20.5), (w.me.bag[seed] = 1), w.sow(w.me, x, z, seed);
      expect(w.me.bag[seed], seed).toBe(1);
      expect(w.events.some((e) => e.type === "lack" && e.need.length > 3), seed).toBe(true);
    }
  });
  it("논과 물가는 물을 주지 않아도 자라고, 밭은 물 준 날만 자란다", () => {
    for (const [c, day, on] of [["rice", 30, true], ["wasabi", 1, true], ["button", 1, true], ["cherry", 1, true], ["wheat", 1, false], ["coffee", 1, false]] as [Crop, number, boolean][]) {
      const w = land(day), b = plant(w, c);
      w.dawn("sleep"), w.dawn("sleep");
      expect(b.grown! > 0, c).toBe(on);
    }
    // 무더위에도 논은 마르지 않는다
    const w = land(30), b = plant(w, "rice");
    (w.forced = "heat"), (w.clock = 900);
    for (let i = 0; i < 60; i++) w.tick(new Map());
    const g = b.grown!;
    w.dawn("sleep"), expect(b.grown!).toBeGreaterThan(g);
  });
  it("나무는 겨울을 넘기고 제철에만 열리며, 줄기는 지나갈 수 없다", () => {
    const w = land(57), b = plant(w, "apple");
    b.grown = 1;
    for (let i = 0; i < 30; i++) w.dawn("sleep");
    expect([b.dead, b.gone, b.grown! < 1]).toEqual([false, 0, true]);
    w.day = 112 + 57 - 1, w.dawn("sleep");
    for (let i = 0; i < 4; i++) w.dawn("sleep");
    expect(b.grown).toBe(1);
    const p = w.me;
    (p.x = b.x), (p.z = b.z - 1);
    for (let i = 0; i < 90; i++) w.tick(new Map([[1, { ...IDLE, mz: 1 }]]));
    expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeGreaterThan(0.3);
    // 곡괭이로 없애면 자리가 다시 빈다
    w.raze(b.x, b.z);
    expect(w.canTill(b.x, b.z)).toBe(true);
  });
  it("큰 작물 아홉이 모이면 하나로 뭉치고, 많이 나온다", () => {
    let done = false;
    for (let k = 1; k < 60 && !done; k++) {
      const w = land(57);
      w.seed = k * 7919;
      for (let i = 0; i < 9; i++) w.till(20.5 + (i % 3), 22.5 + Math.floor(i / 3));
      for (const b of w.plots) w.raise(b, "pumpkin", 1);
      w.merge();
      const g = w.plots.find((b) => b.giant);
      if (!g) continue;
      done = true;
      expect(w.plots.filter((b) => b.gone <= 0)).toEqual([g]);
      expect(w.canSet("seedCarrot", g.x + 1, g.z).ok).toBe(false);
      w.gather(w.me, g);
      expect(w.me.bag.pumpkin).toBeGreaterThanOrEqual(12);
      expect(w.canSet("seedCarrot", 20.5, 22.5).ok).toBe(true);
    }
    expect(done).toBe(true);
  });
  it("부들과 연잎이 있는 물가에는 심지 못하고, 치우면 심는다. 겨울에는 연잎이 없는 셈이다", () => {
    for (const name of ["reed", "lily"]) {
      const w = land(), b = w.addFixture(30.5, 25.5, 0, 0.4, 0.5, "leaf", 1, { name, blocks: [], once: true });
      (w.me.x = 30.5), (w.me.z = 24.6), (w.me.yaw = Math.PI);
      const deeds = () => w.targets(w.me).filter((q) => q.target === b).flatMap((q) => q.list.map((o) => o.deed));
      (w.me.tool = 3), (w.me.grip = null);
      expect(w.canSet("seedWasabi", 30.5, 25.5).ok).toBe(false);
      expect(deeds()).toEqual(["clear"]);
      w.day = 28 * 3 + 1;
      expect(deeds()).toEqual(name === "lily" ? [] : ["clear"]);
      (w.day = 1), w.lose(b, "cut");
      expect(w.canSet("seedWasabi", 30.5, 25.5).ok).toBe(true);
      w.dawn("sleep"), w.dawn("sleep");
      expect(b.gone).toBeGreaterThan(0);
    }
  });
  it("저장하고 불러와도, 함께하는 창에서도 심는 자리와 작물이 같다", () => {
    const w = land(30), all: Crop[] = ["rice", "woodear", "peach", "waterlily", "corn"];
    all.forEach((c, i) => {
      const bed = CROPS[c].bed, x = bed === "shore" ? 30.5 : 10.5 + i * 3, z = bed === "shore" ? 25.5 : 10.5, b = w.addPlot(x, z, bed);
      w.raise(b, c, 0.5);
    });
    const look = (q: World) => q.plots.map((b) => [b.x, b.z, b.bed ?? "soil", nameOf(b), b.grown, b.fix!.blocks.length]);
    const o = land();
    o.load(JSON.parse(JSON.stringify(w.save())));
    expect(look(o)).toEqual(look(w));
    const f = land();
    f.restoreAll(JSON.parse(JSON.stringify(w.snapshot())));
    expect(look(f)).toEqual(look(w));
    for (let i = 0; i < 300; i++) w.tick(new Map([[1, { ...IDLE, mx: 1 }]])), f.tick(new Map([[1, { ...IDLE, mx: 1 }]]));
    expect(f.print()).toBe(w.print());
  });
  it("레벨이 모자라거나 철이 아닌 씨앗은 살 수 없다", () => {
    const w = land(1), buy = (k: Item) => { const m = w.money; w.trade(w.me, { buy: k }); return w.money < m; };
    w.money = 5000;
    expect([buy("seedCarrot"), buy("seedTomato"), buy("seedWasabi")]).toEqual([true, false, false]);
    w.me.skills.farm = 1e6;
    expect(buy("seedWasabi")).toBe(true);
  });
});

describe("자라는 중의 저장 (69판)", () => {
  it("저장하고 불러와도 익는 날이 같다", () => {
    const late: string[] = [];
    for (const k of ALL.filter((q) => CROPS[q].bed === "soil")) {
      const days = (load: boolean): number => {
        let w = new World({ w: 20, h: 20, high: () => false, blocks: [], tillable: () => true } as never); w.join(1, 3, 3); w.raise(w.addPlot(10.5, 10.5), k, 0);
        for (let d = 1; d < 60; d++) {
          const b = w.plotAt(10.5, 10.5)!; (b.moist = true), w.grow(b, CROPS[k]);
          if ((b.grown ?? 0) >= 1) return d;
          if (load) { const q = new World({ w: 20, h: 20, high: () => false, blocks: [], tillable: () => true } as never); q.join(1, 3, 3), q.load(JSON.parse(JSON.stringify(w.save()))), (w = q); }
        }
        return 99;
      };
      if (days(true) !== days(false)) late.push(k);
    }
    expect(late).toEqual([]);
  });
});
