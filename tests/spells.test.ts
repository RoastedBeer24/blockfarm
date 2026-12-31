// 촉매와 주문, 마나, 직업의 시작 장비, 방패의 튼튼함 (docs/gear.md 2~5장).
import { describe, expect, it } from "vitest";
import { ART_LIST, type ArtId, ARTS, artAt, isSpell, knows, suits } from "../src/sim/arts";
import { CLASS_LIST, type ClassId, settleSelf } from "../src/sim/calling";
import { natural } from "../src/sim/calling";
import { BREEDS, owns, TOOLS } from "../src/sim/weapons";
import { maxMana } from "../src/sim/spells";
import { IDLE, type Input, World } from "../src/sim/world";

const field = (blocks: unknown[] = []) => { const w = new World({ w: 40, h: 40, high: () => false, blocks, zones: [] } as never); w.flowing = false; const p = w.join(1, 12, 12); return { w, p }; };
const EAST = -Math.PI / 2;
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, aim: EAST, far: 3, ...f(i) } as Input]])), out.push(...w.events); return out; };
const at = (name: string) => TOOLS.findIndex((w) => w.arm === name);
const mage = (arm: string, art: ArtId, blocks?: unknown[]) => { const q = field(blocks); q.w.giveArms(), q.w.teachAll(), run(q.w, 2, () => ({ wield: at(arm) })), (q.p.sets[arm as "wand"][0] = art), (q.p.mana = 100); return q; };
const cast = (w: World, n = 90, more: Partial<Input> = {}) => run(w, n, (i) => ({ skill: i === 0 ? 0 : -1, ...more }));
const foe = (w: World, x: number, z = 12, mood = "idle") => { w.zones = [{ name: "", x0: 0, z0: 0, x1: 40, z1: 40, foe: "slime", max: 0, every: 1e9, t: 1e9 }] as never; const b = w.add("slime", x, z); b.life = { mood, t: 0, wait: 1e9, yaw: Math.PI / 2, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: 0, cool: 1e9, jolt: 0, soak: null, full: 0, alert: 0 } as never; b.hp = b.left = 1e4; return b; };

describe("주문", () => {
  it("주문은 촉매에만 끼우고, 레벨로는 배우지 않는다", () => {
    const { p } = field(); p.skills.fight = 1e5;
    for (const [id, a] of ART_LIST) if (isSpell(id)) expect([a.fits.every((b) => BREEDS[b].focus), a.level, knows(p, id)], id).toEqual([true, undefined, false]);
    for (const w of TOOLS) if (w.arm && BREEDS[w.breed!].focus) expect(ART_LIST.filter(([k]) => suits(k, w.arm!)).every(([k]) => isSpell(k) || k === "bash"), w.name).toBe(true);
  });
  it("촉매마다 마나가 아주 적게 드는 주문이 하나씩 있다", () => {
    for (const w of TOOLS) if (w.arm && BREEDS[w.breed!].focus) expect(ART_LIST.some(([k, a]) => suits(k, w.arm!) && (a.blow.mana ?? 99) <= 9), w.name).toBe(true);
  });
  it("마나를 쓰고, 모자라면 나가지 않고 알린다. 때리면 조금 찬다", () => {
    const { w, p } = mage("wand", "lightning"); cast(w, 60); expect(p.mana!).toBeLessThan(62), expect(p.mana!).toBeGreaterThan(59);
    p.mana = 5; const ev = cast(w, 20); expect([ev.some((e) => e.type === "lack"), ev.some((e) => e.type === "cast")]).toEqual([true, false]);
    p.mana = 0; foe(w, 13.3), run(w, 40, (i) => ({ use: i === 0 })), expect(p.mana!).toBeGreaterThan(3.9);
    p.mana = 10; run(w, 600), expect(p.mana!).toBeGreaterThan(23), expect(p.mana!).toBeLessThan(27), expect(p.mana!).toBeLessThanOrEqual(maxMana(p));
  });
  it("서리 화살은 얼리고, 번개창은 물을 타고 번지고, 불꽃 화살은 불을 붙인다", () => {
    const a = mage("wand", "frostbolt"), b = foe(a.w, 15); cast(a.w, 60); expect([b.state.ice! > 0, b.left < 1e4]).toEqual([true, true]);
    const c = mage("wand", "lightning"); c.w.spill(16, 12, 14, "water"); run(c.w, 40); const d = foe(c.w, 15), e = foe(c.w, 17); cast(c.w, 70); expect([d.left < 1e4, e.left < 1e4]).toEqual([true, true]);
    const f = mage("orb", "firebolt"), g = f.w.build("crate", 15, 12); cast(f.w, 70); expect(g.state.heat > 0 || g.state.burn > 0).toBe(true);
  });
  it("화염구는 가리킨 자리에서 터지고, 벽 너머까지 가지 않는다", () => {
    const a = mage("orb", "fireball"), b = foe(a.w, 17.2), c = foe(a.w, 12, 17); cast(a.w, 90, { far: 5 }); expect([b.left < 1e4, c.left]).toEqual([true, 1e4]);
    const q = mage("orb", "fireball", [{ p: [[14, 9], [14.3, 9], [14.3, 15], [14, 15]], lo: 0, hi: 3 }]), d = foe(q.w, 17.2); cast(q.w, 90, { far: 5 }); expect(d.left).toBe(1e4);
  });
  it("뿌리는 붙들고, 불에 탄다", () => {
    const a = mage("oak", "roots"), b = foe(a.w, 15); cast(a.w, 45), (b.life!.cool = 0), run(a.w, 90, () => ((b.life!.wait = Math.min(b.life!.wait, 0.4)), {})); expect([a.w.fields.length, b.life!.mood, Math.abs(b.x - 15) < 0.3]).toEqual([1, "stun", true]);
    a.w.flames.push({ x: 15, z: 12, r: 0.3 }); a.w.lingering(); expect(a.w.fields.length).toBe(0);
  });
  it("치유의 비는 낫게 하고 불을 끈다", () => {
    const { w, p } = mage("oak", "rainfall"), g = w.add("grass", 13, 12); (p.health = 40), w.kindle(g), cast(w, 300, { far: 1 }); expect(p.health).toBeGreaterThan(60), expect(g.state.burn).toBe(0);
  });
  it("치유의 빛은 쓰러진 동료를 일으키고, 수호는 받는 피해를 줄인다", () => {
    const { w, p } = mage("seal", "cure"), o = w.join(2, 13, 12); (o.down = true), (o.health = 0), cast(w, 60); expect([o.down, o.health > 30]).toEqual([false, true]);
    (p.sets.seal[0] = "ward"), (p.mana = 100), cast(w, 60), (p.health = o.health = 100), (p.mercy = o.mercy = 0), w.wound(o, 20, 14, 12), expect(Math.round(100 - o.health)).toBe(12);
  });
  it("자장가는 재우고, 맞으면 깬다. 잠든 적은 단검에 치명타를 맞는다", () => {
    const { w, p } = mage("harp", "lullaby"), b = foe(w, 13.6), c = foe(w, 12, 14); cast(w, 90); expect(b.life!.nap! > 0 && b.life!.mood === "stun").toBe(true);
    const keep = c.life!.nap; run(w, 2, () => ({ wield: at("dagger") })), (p.x = 12.4); expect(run(w, 25, (i) => ({ use: i === 0 })).some((e) => e.type === "hit" && e.crit)).toBe(true), expect([b.life!.nap, c.life!.nap]).toEqual([0, keep]);
  });
  it("불협화음은 항아리를 깨고, 저주는 피해를 늘리고, 생명 흡수는 회복시킨다", () => {
    const a = mage("harp", "discord"), j = a.w.build("jar", 14, 12); cast(a.w, 60); expect(j.gone).toBeGreaterThan(0);
    const c = mage("tome", "curse"), b = foe(c.w, 15); cast(c.w, 60), (b.left = 1000), c.w.smite(c.p, b, 100), expect(b.left).toBe(870);
    (c.p.sets.tome[0] = "drain"), (c.p.mana = 100), (c.p.health = 40), cast(c.w, 60), expect(c.p.health).toBeGreaterThan(48);
  });
  it("정화는 몸의 불과 얼음을 걷는다", () => { const { w, p } = mage("seal", "purify"); (p.state.burn = 9), cast(w, 60), expect(p.state.burn).toBe(0); });
  it("연막 속의 사람은 알아채지 못한다", () => { const { w, p } = mage("dagger", "smoke"); cast(w, 60); expect([w.veiled(p), w.fields.length]).toEqual([true, 1]); });
  it("날아가는 주문은 함께하는 화면에도 옮겨진다", () => { const { w } = mage("tome", "darkbolt"); cast(w, 26); const v = field(); v.w.restoreAll(w.snapshot()); expect(v.w.bolts.length).toBe(1), run(w, 30), run(v.w, 30), expect(v.w.print()).toBe(w.print()); });
});
describe("직업의 시작 장비", () => {
  const born = (k: ClassId) => { const { w, p } = field(); settleSelf(p, { calling: k, origin: "farmer", spread: 0, species: "", gift: "" }, natural(k)), w.outfit(p, false); return { w, p }; };
  it("직업마다 맞는 장비를 들고 시작하고, 처음 아는 것 하나가 끼워져 있다", () => {
    for (const [k, c] of CLASS_LIST) {
      const { p } = born(k), first = TOOLS.findIndex((t) => t.arm === c.gear[0]);
      expect([p.tool, owns(p, 0), !!p.shield], k).toEqual([first, (c.gear as string[]).includes("sword"), (c.gear as string[]).includes("shield")]);
      expect(Object.values(p.sets).flat().includes(c.art) && knows(p, c.art), k).toBe(true), expect(c.gear.some((g) => g !== "shield" && suits(c.art, g)), ARTS[c.art].name).toBe(true);
    }
  });
  it("예전 저장은 롱소드를 그대로 두고 시작 장비를 한 번만 받는다", () => {
    const { w, p } = field(); p.calling = "wizard"; const take = () => run(w, 1, () => ({ fit: { arm: "sword", at: 0, art: "", outfit: true } }));
    take(), expect([p.own, owns(p, 0), p.tool]).toEqual([["wand"], true, 0]), take(), expect(p.own).toEqual(["wand"]);
    const o = field(); o.w.load(JSON.parse(JSON.stringify(w.save()))), expect([o.p.outfitted, o.p.own, o.p.sets.wand[0]]).toEqual([true, ["wand"], "frostbolt"]);
  });
  it("롱소드 없이 시작한 사람은 저장한 뒤에도 롱소드가 없다", () => { const { w } = born("rogue"), o = field(); o.w.load(JSON.parse(JSON.stringify(w.save()))), expect(owns(o.p, 0)).toBe(false); });
});
describe("방패의 튼튼함", () => {
  const guard = (w: World, n = 10) => run(w, n, () => ({ guard: true }));
  it("막을수록 상해 부서지고, 판자와 끈으로 고친다", () => {
    const { w, p } = field(); w.giveArms(), (p.board = 3), guard(w), w.wound(p, 14, 13, 12, true); expect([p.board, p.shield, artAt(p, 0)?.name]).toEqual([0, false, "폼멜 타격"]);
    const lift = () => run(w, 1, () => ({ fit: { arm: "sword", at: 0, art: "", shield: true } })); lift(), expect(p.shield).toBe(false), (p.bag.plank = 3), (p.bag.rope = 1), lift(), expect([p.shield, p.board, p.bag.plank]).toEqual([true, 100, 0]);
  });
  it("불타는 것을 막으면 불이 붙고, 젖으면 꺼진다", () => {
    const { w, p } = field(); w.giveArms(), guard(w); const b = w.build("crate", 13.4, 12); b.state.burn = 50; w.wound(p, 5, 13.4, 12, true); expect(p.blaze!).toBeGreaterThan(0), guard(w, 30), expect(p.board!).toBeLessThan(97), (p.state.wet = 5), guard(w, 2), expect(p.blaze).toBe(0);
  });
});
