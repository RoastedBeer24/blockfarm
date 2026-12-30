import { describe, expect, it } from "vitest";
import { becomeKin, fitKin, itemsOf, KIN, OWN, partsOf, PRESETS, SLOTS, undoKin, upgrade } from "../src/looks";
import { giftsOf, NOBODY, perk, selfOf, settleSelf } from "../src/sim/calling";
import { levelOf, maxHealth, plain } from "../src/sim/growth";
import { isLit, left, POWERS, refreshed, SPECIES, SPECIES_LIST, type SpeciesId } from "../src/sim/species";
import { IDLE, type Input, World } from "../src/sim/world";

const make = (species: SpeciesId | "" = "", gift = "") => {
  const w = new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 5, z0: 5, x1: 25, z1: 25, foe: "slime", max: 0, every: 1e9 }] }), p = w.join(1, 10, 10);
  Object.assign(p, selfOf({ species, gift }));
  return { w, p };
};
const AIM = -Math.PI / 2; // +x 쪽
const cast = (w: World, n = 60, i: Partial<Input> = {}) => { const out: World["events"] = []; for (let k = 0; k < n; k++) w.tick(new Map([[1, { ...IDLE, power: k === 0, aim: AIM, ...i }]])), out.push(...w.events); return out; };
const foe = (w: World, x: number, z: number) => { const b = w.add("slime", x, z); b.life = { mood: "stun", t: 0, wait: 99, cool: 0, zone: 0, tx: x, tz: z, cx: 0, cz: 0, jolt: 0, prey: 0, full: 0, soak: null, yaw: 0, alert: 0 } as never; return b; };

describe("종족", () => {
  it("열하나이고, 힘과 고를 것이 표에 있다. 능력치는 건드리지 않는다", () => {
    expect(SPECIES_LIST.length).toBe(11);
    for (const [k, s] of SPECIES_LIST) {
      expect(s.traits.length, k).toBeGreaterThan(0), expect(!s.power || s.power in POWERS, k).toBe(true), expect(giftsOf(k).length > 0, k).toBe(!!s.gift);
      const { p } = make(), was = { ...p.stats };
      settleSelf(p, { ...NOBODY, species: k, gift: giftsOf(k)[0]?.[0] ?? "" }, p.stats);
      expect(p.stats, k).toEqual(was);
    }
  });
  it("특성이 셈에 든다", () => {
    expect(maxHealth(make("dwarf").p) - maxHealth(make().p)).toBe(10);
    expect([perk(make("dwarf").p, "mine"), perk(make("elf").p, "hush"), perk(make("drow").p, "night"), perk(make("tiefling").p, "burn")]).toEqual([1.2, 1, 2, 0.5]);
    expect([perk(make("dragonkin", "fire").p, "burn"), perk(make("dragonkin", "ice").p, "burn"), perk(make("dragonkin", "ice").p, "chill")]).toEqual([0.5, 1, 0.5]);
    // 인간의 재주는 출신의 재주와 겹치지 않는다
    const { p } = make("human", "tough");
    expect(perk(p, "tough")).toBe(15), (p.origin = "farmer"), expect(perk(p, "tough")).toBe(15);
  });
  it("하프엘프는 고른 기술을 1레벨 더 높게 시작한다. 나중에 종족만 고르면 능력치와 짐은 다시 받지 않는다", () => {
    const { p } = make(), self = { ...NOBODY, origin: "farmer" as const, species: "halfelf" as const, gift: "farm" };
    settleSelf(p, self, plain()), expect(levelOf(p.skills.farm)).toBe(2);
    const o = make().p;
    settleSelf(o, { ...NOBODY, origin: "farmer" }, plain());
    const stats = { ...o.stats }, bag = { ...o.bag };
    settleSelf(o, self, o.stats), expect([o.stats, o.bag, o.species, levelOf(o.skills.farm)]).toEqual([stats, bag, "halfelf", 2]);
    settleSelf(o, self, o.stats), expect(levelOf(o.skills.farm)).toBe(2);
  });
  it("하프오크는 하루에 한 번 버틴다", () => {
    const { w, p } = make("halforc"), told: string[] = [];
    const hurt = () => { (p.health = 5), (p.mercy = 0), w.wound(p, 30, 9, 10), told.push(...w.events.map((e) => e.type)), w.tick(new Map()), told.push(...w.events.map((e) => e.type)); };
    hurt(), expect([p.health, told.includes("endure"), told.includes("fell")]).toEqual([1, true, false]);
    hurt(), expect(told.includes("fell")).toBe(true);
  });
  it("힘은 하루에 정한 수만큼 쓰고, 저장해도 그대로고, 자고 나면 찬다", () => {
    const { w, p } = make("tiefling");
    for (let i = 0; i < 7; i++) cast(w);
    expect([left(p), p.used]).toEqual([0, 5]);
    const r = make();
    r.w.load(JSON.parse(JSON.stringify(w.save()))), expect([r.p.species, left(r.p)]).toEqual(["tiefling", 0]);
    refreshed(p), expect(left(p)).toBe(5);
    expect(cast(make("elf").w).some((e) => e.type === "power")).toBe(false);
  });
  it("불꽃은 가리킨 곳의 풀에 불을 붙이고, 벽 너머로는 가지 않는다", () => {
    const { w } = make("tiefling"), g = w.add("grass", 13, 10);
    cast(w, 30, { far: 3 }), expect(g.state.burn).toBeGreaterThan(0);
    const v = new World({ w: 30, h: 30, high: () => false, blocks: [{ p: [[11.4, 8], [11.6, 8], [11.6, 12], [11.4, 12]], lo: 0, hi: 3 }] }), q = v.join(1, 10, 10), h = v.add("grass", 13, 10);
    Object.assign(q, selfOf({ species: "tiefling" })), cast(v, 30, { far: 3 }), expect(h.state.burn).toBe(0);
  });
  it("숨결: 불은 태우고, 냉기는 얼린다. 자신은 다치지 않는다", () => {
    const a = make("dragonkin", "fire"), s = foe(a.w, 12, 10), g = a.w.add("grass", 11.9, 10.3), far = a.w.add("grass", 10, 13);
    cast(a.w, 45), expect([s.left < s.hp, g.state.burn > 0 || g.gone > 0, far.state.burn, a.p.health]).toEqual([true, true, 0, maxHealth(a.p)]);
    const b = make("dragonkin", "ice"), t = foe(b.w, 12, 10);
    b.w.spill(12, 10.4, 3, "water"), cast(b.w, 45);
    expect([t.left < t.hp, t.state.ice! > 0, b.w.puddles.some((q) => q.ice! > 0), b.p.state.ice ?? 0]).toEqual([true, true, true, 0]);
  });
  it("요정 불은 보이는 몬스터에만 붙고, 없으면 힘이 줄지 않는다", () => {
    const { w, p } = make("drow"), s = foe(w, 13, 10), behind = foe(w, 7, 10);
    cast(w, 40), expect([isLit(w, s), isLit(w, behind), left(p)]).toEqual([true, false, 2]);
    s.gone = behind.gone = 1e9;
    expect(cast(w).some((e) => e.type === "lack")).toBe(true), expect(left(p)).toBe(2);
  });
  it("치유의 손은 가장 급한 사람부터 돌보고, 쓰러진 동료를 일으킨다", () => {
    const { w, p } = make("aasimar"), q = w.join(2, 11.2, 10);
    expect(cast(w).some((e) => e.type === "lack")).toBe(true);
    (p.health = 60), (q.health = 0), (q.down = true), (p.hurtT = q.hurtT = -99);
    cast(w, 50), expect([!!q.down, Math.round(q.health), Math.round(p.health), left(p)]).toEqual([false, 40, 60, 2]);
  });
  it("같은 입력이면 두 세상이 같다", () => {
    const run = () => { const { w } = make("dragonkin", "fire"); foe(w, 12.5, 10); for (let i = 0; i < 20; i++) w.add("grass", 11 + (i % 5) * 0.5, 9 + Math.floor(i / 5) * 0.5); cast(w, 200); return w.print(); };
    expect(run()).toBe(run());
  });
  it("표의 이름과 설명이 비어 있지 않다", () => { for (const s of Object.values(SPECIES)) expect(s.name && s.about).toBeTruthy(); });
});

describe("종족의 겉모습", () => {
  const copy = <T>(v: T): T => structuredClone(v), ids = Object.keys(KIN) as SpeciesId[];
  it("종족을 이것저것 눌러 보아도 처음 모습으로 돌아온다", () => {
    for (const { look } of PRESETS.slice(0, 20)) {
      const l = copy(look);
      let lent: [typeof l, typeof l] | null = null;
      for (const s of ids) { if (lent) undoKin(l, ...lent); const was = copy(l); becomeKin(l, s), (lent = [was, copy(l)]); }
      expect(undoKin(l, ...lent!)).toEqual(look);
    }
  });
  it("그 뒤로 손댄 것은 그대로 둔다", () => {
    const was = copy(PRESETS[0].look), l = becomeKin(copy(was), "drow"), after = copy(l);
    l.colors.hair = "#c94f56";
    undoKin(l, was, after), expect([l.colors.hair, l.colors.skin]).toEqual(["#c94f56", was.colors.skin]);
  });
  it("어떤 차림을 입어도 종족에 없는 부품과 크기가 남지 않고, 저장해도 그대로다", () => {
    for (const s of ids) for (const { look } of PRESETS) {
      const mine = becomeKin(copy(PRESETS[0].look), s), l = fitKin(copy(look), s, mine);
      for (const slot of OWN) { const items = itemsOf(SLOTS.find((q) => q.slot === slot)!, s).map(([k]) => k); expect(l.parts[slot] === "" || items.includes(l.parts[slot]), `${s} ${slot} ${l.parts[slot]}`).toBe(true); }
      expect(l.size).toBeGreaterThanOrEqual(KIN[s].size[0]), expect(l.size).toBeLessThanOrEqual(KIN[s].size[1]);
      expect(upgrade(JSON.parse(JSON.stringify(l)))).toEqual(l);
    }
  });
  it("발의 털은 신을 신으면 그리지 않는다", () => {
    const l = becomeKin(copy(PRESETS[0].look), "halfling");
    expect(partsOf(l)).toContain("sign-feet"), (l.parts.shoes = "shoes-boots"), expect(partsOf(l)).not.toContain("sign-feet");
  });
});
