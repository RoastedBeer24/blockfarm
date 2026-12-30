import { describe, expect, it } from "vitest";
import { bonus, CLASS_LIST, natural, ORIGIN_LIST, perk, selfOf, settleSelf } from "../src/sim/calling";
import { ARRAY, levelOf, maxHealth, might, plain } from "../src/sim/growth";
import { ITEM } from "../src/sim/items";
import { World } from "../src/sim/world";

const make = () => { const w = new World({ w: 30, h: 30, high: () => false, blocks: [] }); return { w, p: w.join(1, 10, 10) }; };
describe("직업과 출신", () => {
  it("직업마다 처음 점수 여섯을 나눠 갖고, 특기는 하나씩 실제로 다르다", () => {
    for (const [k, c] of CLASS_LIST) expect([...c.stats].sort((a, b) => b - a), k).toEqual(ARRAY), expect(Object.keys(c.perk).length, k).toBe(1);
    expect(new Set(CLASS_LIST.map(([, c]) => Object.keys(c.perk)[0])).size).toBe(CLASS_LIST.length);
  });
  it("출신은 능력치 둘을 더하고, 기술이나 버릇 하나와 있는 물건을 준다", () => {
    for (const [k, o] of ORIGIN_LIST) {
      const { p } = make(), had = { ...p.bag };
      settleSelf(p, { calling: "", origin: k }, plain());
      expect(Object.values(p.stats).reduce((a, b) => a + b, 0), k).toBe(63);
      expect("skill" in o !== "trait" in o, k).toBe(true);
      if ("skill" in o) expect(levelOf(p.skills[o.skill!])).toBe(1);
      for (const [i, n] of Object.entries(o.kit)) expect(i in ITEM, i).toBe(true), expect(p.bag[i as "stone"] - had[i as "stone"]).toBe(n);
    }
  });
  it("특기가 셈에 든다", () => {
    const { p } = make(), was = might(p);
    p.calling = "fighter", expect(might(p) / was).toBeCloseTo(1.1);
    p.calling = "wizard", p.origin = "smith", expect([perk(p, "fire"), perk(p, "craft"), perk(p, "crit"), perk(p, "heal")]).toEqual([1.4, 0.85, 0, 1]);
  });
  it("성직자는 두 배로 회복하고, 사냥꾼은 덤불에서 덜 느려진다", () => {
    const heal = (calling: "" | "cleric") => { const { w, p } = make(); (p.calling = calling), (p.health = 50), (p.hurtT = 9); for (let i = 0; i < 120; i++) w.tick(new Map()); return p.health - 50; };
    expect(heal("cleric") / heal("")).toBeCloseTo(2, 1);
    const slow = (calling: "" | "ranger") => { const { w, p } = make(); (p.calling = calling), w.build("bush", 10, 10), w.tick(new Map()); return p.brush; };
    expect([slow(""), slow("ranger")]).toEqual([0.4, 0.7]);
  });
  it("저장하고 불러와도 그대로고, 손님은 짐을 받지 않는다. 모르는 값은 정하지 않은 것이 된다", () => {
    const { w, p } = make(), r = make();
    settleSelf(p, { calling: "bard", origin: "drifter" }, natural("bard"));
    r.w.load(JSON.parse(JSON.stringify(w.save())));
    expect([r.p.calling, r.p.origin, r.p.stats]).toEqual(["bard", "drifter", p.stats]);
    const g = make(), had = g.p.bag.campfire;
    g.w.welcome(g.p, { calling: "bard", origin: "drifter" }, natural("bard"));
    expect([g.p.bag.campfire, g.p.stats.dex, g.p.health]).toEqual([had, 14 + bonus("drifter").dex!, maxHealth(g.p)]);
    expect(selfOf({ calling: "왕", origin: 3 })).toEqual({ calling: "", origin: "" });
  });
});
