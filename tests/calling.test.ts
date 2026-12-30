import { describe, expect, it } from "vitest";
import { AURA, bonus, CLASS_LIST, type ClassId, FEATS, natural, ORIGIN_LIST, ORIGINS, perk, selfOf, settleSelf, SPREADS } from "../src/sim/calling";
import { ARRAY, levelOf, maxHealth, might, plain } from "../src/sim/growth";
import { ITEM } from "../src/sim/items";
import { IDLE, World } from "../src/sim/world";

const make = () => { const w = new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 5, z0: 5, x1: 25, z1: 25, foe: "slime", max: 0, every: 1e9 }] }); return { w, p: w.join(1, 10, 10) }; };
const self = (calling: ClassId | "", origin: keyof typeof ORIGINS | "" = "", spread = 0) => ({ calling, origin, spread, species: "" as const, gift: "" });
describe("직업과 출신", () => {
  it("직업 열둘은 처음 점수 여섯을 나눠 갖고, 생명 주사위가 체력을 바꾼다", () => {
    expect(CLASS_LIST.length).toBe(12);
    for (const [k, c] of CLASS_LIST) expect([...c.stats].sort((a, b) => b - a), k).toEqual(ARRAY), expect(Object.keys(c.perk).length, k).toBeGreaterThan(0);
    const hp = (c: ClassId) => { const { p } = make(); settleSelf(p, self(c), plain()); return maxHealth(p); };
    expect([hp("wizard"), hp("rogue"), hp("fighter"), hp("barbarian")]).toEqual([90, 100, 110, 120]);
  });
  it("출신 열여섯은 능력치 셋 가운데 모두 3점, 기술 1레벨, 재주, 있는 물건을 준다", () => {
    expect(ORIGIN_LIST.length).toBe(16);
    for (const [k, o] of ORIGIN_LIST) for (let i = 0; i < SPREADS.length; i++) {
      const { p } = make(), had = { ...p.bag }, q = self("", k, i);
      settleSelf(p, q, plain());
      expect(Object.values(p.stats).reduce((a, b) => a + b, 0), k).toBe(63);
      expect(Object.keys(bonus(q)).every((s) => o.up.includes(s as "str")), k).toBe(true);
      expect(new Set(o.up).size).toBe(3), expect(o.feat in FEATS).toBe(true), expect(levelOf(p.skills[o.skill])).toBe(1);
      for (const [n, c] of Object.entries(o.kit)) expect(n in ITEM, n).toBe(true), expect(p.bag[n as "stone"] - had[n as "stone"]).toBe(c);
    }
  });
  it("특기와 재주가 셈에 든다", () => {
    const { p } = make(), was = might(p);
    Object.assign(p, self("barbarian")), expect(might(p)).toBe(was), (p.health = 20), expect(might(p) / was).toBeCloseTo(1.25);
    Object.assign(p, self("wizard", "sage")), expect(perk(p, "mana")).toBeCloseTo(1.25 * 1.2);
    Object.assign(p, self("rogue", "wayfarer")), expect([perk(p, "crit"), perk(p, "luck"), perk(p, "heal")]).toEqual([0.25, 0.05, 1]);
  });
  it("회복: 클레릭은 두 배, 곁의 동료는 절반 더. 파이터는 다친 뒤 먼저 회복한다", () => {
    const heal = (mine: ClassId | "", mate: ClassId | "" = "", far = 2, hurtT = 9) => { const { w, p } = make(), q = w.join(2, 10 + far, 10); Object.assign(p, self(mine)), Object.assign(q, self(mate)), (p.health = 50), (p.hurtT = hurtT); for (let i = 0; i < 120; i++) w.tick(new Map()); return p.health - 50; }, base = heal("");
    expect(heal("cleric") / base).toBeCloseTo(2, 1), expect(heal("", "cleric") / base).toBeCloseTo(1.5, 1), expect(heal("", "cleric", AURA + 2) / base).toBeCloseTo(1, 1);
    expect([heal("", "", 2, 0), heal("fighter", "", 2, 1) > 0]).toEqual([0, true]);
  });
  it("팔라딘과 곁의 동료는 덜 다치고, 워락은 쓰러뜨리면 회복하고, 몽크는 빠르고, 드루이드는 덤불에서 덜 느려진다", () => {
    const { w, p } = make(), q = w.join(2, 11, 10);
    Object.assign(q, self("paladin")), w.wound(p, 20, 9, 10), expect(maxHealth(p) - p.health).toBe(18);
    const s = w.add("slime", 13, 10);
    s.life = { mood: "stun", t: 0, wait: 9, cool: 0, zone: 0, tx: 13, tz: 10, cx: 0, cz: 0, jolt: 0, prey: 0, full: 0, soak: null, yaw: 0, alert: 0 } as never;
    Object.assign(p, self("warlock")), (p.health = 50), w.slay(s), expect(p.health).toBe(62);
    const run = (c: ClassId | "") => { const { w: v, p: r } = make(); Object.assign(r, self(c)); for (let i = 0; i < 90; i++) v.tick(new Map([[1, { ...IDLE, mx: 1, run: true }]])); return r.x - 10; };
    expect(run("monk") / run("")).toBeCloseTo(1.1, 1);
    const slow = (c: ClassId | "") => { const { w: v, p: r } = make(); Object.assign(r, self(c)), v.build("bush", 10, 10), v.tick(new Map()); return r.brush; };
    expect([slow(""), slow("druid")]).toEqual([0.4, expect.closeTo(0.82)]);
  });
  it("저장하고 불러와도 그대로고, 손님은 짐을 받지 않는다. 53판의 출신은 가까운 것으로 옮긴다", () => {
    const { w, p } = make(), r = make(), q = self("bard", "guide", 3);
    settleSelf(p, q, natural("bard")), r.w.load(JSON.parse(JSON.stringify(w.save())));
    expect([r.p.calling, r.p.origin, r.p.spread, r.p.stats]).toEqual(["bard", "guide", 3, p.stats]);
    const g = make(), had = g.p.bag.campfire;
    g.w.welcome(g.p, q, natural("bard")), expect([g.p.bag.campfire, g.p.health]).toEqual([had, maxHealth(g.p)]);
    expect(selfOf({ calling: "왕", origin: 3 })).toEqual(self("")), expect(selfOf({ calling: "wizard", origin: "smith" })).toEqual(self("wizard", "artisan"));
  });
});
