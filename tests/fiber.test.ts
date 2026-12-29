import { describe, expect, it } from "vitest";
import { RECIPES } from "../src/sim/craft";
import { CROPS } from "../src/sim/crops";
import { type Crop } from "../src/sim/items";
import { IDLE, World } from "../src/sim/world";

const make = () => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [] }); w.join(1, 30, 30); return w; };
const cut = (name: string, how: "cut" | "ash" | "broke" = "cut") => { const w = make(), got: string[] = []; for (let i = 0; i < 8; i++) { const b = w.addFixture(10, 10, 0, 0.3, 0.5, "leaf", 1, { name, blocks: [] }); w.lose(b, how); } for (const l of w.loot) got.push(l.kind); return got; };
const straws = (Object.keys(CROPS) as Crop[]).filter((k) => CROPS[k].straw);

describe("짚과 섬유", () => {
  it("짚이 나오는 곡식은 열넷이고 모두 밀처럼 벤다", () => {
    expect(straws.length).toBe(14);
    for (const k of straws) expect(CROPS[k].form, k).toBe("grain");
    for (const k of ["corn", "buckwheat", "amaranth", "quinoa", "sugarcane"] as Crop[]) if (CROPS[k]) expect(CROPS[k].straw, k).toBe(false);
  });
  it("잡초는 섬유 하나, 부들은 둘, 연잎은 없다. 태우면 재만 남고 짚은 나오지 않는다", () => {
    expect([cut("weed-0").length, cut("weed-1").length, cut("reed").length, cut("lily").length, cut("weed-0", "ash").length]).toEqual([8, 8, 16, 0, 8]);
    expect(new Set(cut("weed-0", "ash"))).toEqual(new Set(["ash"]));
    expect(new Set([...cut("weed-0"), ...cut("reed")])).toEqual(new Set(["fiber"]));
  });
  it("작은 풀에서는 아무것도 나오지 않는다", () => {
    const w = make();
    for (let i = 0; i < 60; i++) w.lose(w.add("grass", 10, 10), "cut");
    expect(w.loot.length).toBe(0);
  });
  it("다 자란 곡식을 거두면 짚이 함께, 시든 곡식을 베면 짚만 나온다. 다른 시든 작물에서는 섬유가 나온다", () => {
    for (const k of ["wheat", "corn", "carrot"] as Crop[]) {
      const w = make(), p = w.me, b = w.addPlot(10.5, 10.5), had = p.bag.straw;
      w.raise(b, k, 1), w.gather(p, b);
      expect(p.bag.straw - had, k).toBe(CROPS[k].straw ? 1 : 0);
      const c = w.addPlot(14.5, 10.5);
      w.raise(c, k, 0.5), (c.dead = true), w.lose(c, "cut");
      expect(w.loot.map((l) => l.kind), k).toEqual(CROPS[k].straw ? ["straw"] : ["fiber"]);
    }
  });
  it("끈, 횃불, 논둑은 섬유로도 짚으로도 만들고, 섞어도 된다", () => {
    for (const make1 of ["rope", "torch", "paddy"] as const) {
      const r = RECIPES.find((q) => q.make === make1)!, w = make(), p = w.me, need = r.needs["#fiber"]!;
      for (const k in p.bag) p.bag[k as "straw"] = 0;
      (p.bag.stick = 5), (p.bag.stone = 5), (p.bag.fiber = 1), (p.bag.straw = need - 1);
      for (let n = 0; n < 120; n++) w.tick(new Map([[1, { ...IDLE, craft: n === 1 ? { make: make1, count: 1 } : null }]]));
      expect([p.bag[make1], p.bag.fiber, p.bag.straw], make1).toEqual([r.n ?? 1, 0, 0]);
    }
  });
});
