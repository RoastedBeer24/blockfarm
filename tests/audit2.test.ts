// 63판 전체 점검에서 고친 것들. 60~62판의 무기, 활, 주문이 있던 규칙과 부딪히던 곳이다.
import { describe, expect, it } from "vitest";
import type { ArtId } from "../src/sim/arts";
import { FUELS } from "../src/sim/items";
import { fits } from "../src/sim/jobs";
import { TOOLS } from "../src/sim/weapons";
import { IDLE, type Input, World } from "../src/sim/world";

const EAST = -Math.PI / 2, at = (name: string) => TOOLS.findIndex((w) => w.arm === name);
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, aim: EAST, far: 3, ...f(i) } as Input]])), out.push(...w.events); return out; };
const make = (arm: string, art: ArtId | "" = "") => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], zones: [{ name: "", x0: 0, z0: 0, x1: 40, z1: 40, foe: "slime", max: 0, every: 1e9 }] } as never); w.flowing = false; const p = w.join(1, 12, 12); w.giveArms(), w.teachAll(), run(w, 2, () => ({ wield: at(arm) })), (p.sets[arm as "bow"][0] = art), (p.mana = 100); return { w, p }; };
const foe = (w: World, x: number) => { const b = w.add("slime", x, 12); b.life = { mood: "idle", t: 0, wait: 1e9, yaw: 1.5, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: 0, cool: 1e9, jolt: 0, soak: null, full: 0, alert: 0 } as never; b.hp = b.left = 1e4; return b; };
const cast = (w: World, n = 100) => run(w, n, (i) => ({ skill: i === 0 ? 0 : -1 }));

describe("불과 재질", () => {
  it("불꽃 화살과 불화살은 지나는 덤불에 불을 옮긴다", () => {
    for (const [arm, art] of [["orb", "firebolt"], ["bow", "fireshot"]] as const) { const { w } = make(arm, art), b = w.build("bush", 14, 12); cast(w, 80); expect(b.state.burn > 0 || b.gone > 0, art).toBe(true); }
  });
  it("쇠가 아닌 것은 달구거나 기름을 바르지 못한다. 활에는 화살촉에 불이 붙는다", () => {
    for (const k of ["staff", "wand", "oak", "seal", "harp", "orb", "tome"]) { const { w, p } = make(k); w.build("campfire", 13, 12).state.burn = 300; run(w, 100, () => ({ heat: true })); expect([p.blade.hot, p.blade.burn, fits(p, "coat"), fits(p, "heat")], k).toEqual([0, 0, false, false]); }
    const { w, p } = make("bow"); w.build("campfire", 13, 12).state.burn = 300; run(w, 100, () => ({ heat: true })), expect(p.blade.burn).toBeGreaterThan(0);
    const s = make("sword"); s.w.build("campfire", 13, 12).state.burn = 300; run(s.w, 200, () => ({ heat: true })), expect(s.p.blade.hot).toBeGreaterThan(0);
  });
  it("화살은 땔감으로 쓰지 않는다", () => expect(FUELS).not.toContain("arrow"));
});
describe("활과 방패의 조작", () => {
  it("당기다가 창을 열면 쏘지 않는다", () => { const { w, p } = make("bow"); run(w, 40, () => ({ use: true })), expect(p.act).toBe("draw"), run(w, 5, () => ({ halt: true, aim: null })), expect([p.act, p.bag.arrow, w.arrows.length]).toEqual(["none", 20, 0]); });
  it("물건을 고른 채로는 막지 못한다", () => { const { w, p } = make("sword"); run(w, 5, () => ({ guard: true, item: "apple" })), expect(p.act).toBe("none"), run(w, 5, () => ({ guard: true })), expect(p.act).toBe("guard"); });
  it("꿰뚫는 화살은 보관 상자를 넘어가지 않는다", () => { const { w } = make("bow", "longshot"), b = w.build("chest", 14, 12); cast(w); expect(b.left).toBeLessThan(b.hp); });
});
describe("힘과 대상", () => {
  it("제가 걸어 당긴 통에는 다치지 않고, 남이 굴린 통에는 다친다", () => {
    const { w, p } = make("axe", "hook"); w.build("barrel", 13.6, 12), cast(w, 120), expect(p.health).toBe(100);
    const o = make("sword"), b = o.w.build("barrel", 14, 12); o.w.kick(b, -1, 0, 5, 9), run(o.w, 60), expect(o.p.health).toBeLessThan(100);
  });
  it("포효는 몬스터를 한 칸 넘게 물린다", () => { const { w } = make("axe", "roar"), b = foe(w, 13.6); cast(w, 60); expect(b.x).toBeGreaterThan(14.5); });
  it("대상이 없으면 저주와 생명 흡수의 마나를 돌려준다", () => { for (const art of ["curse", "drain"] as const) { const { w, p } = make("tome", art); const ev = cast(w, 60); expect([Math.round(p.mana!), ev.some((e) => e.type === "lack")], art).toEqual([100, true]); } });
  it("저주에 걸린 몬스터는 보이는 숫자만큼 다친다", () => { const { w } = make("sword"), b = foe(w, 13.3); b.life!.hex = 1e9; const e = run(w, 30, (i) => ({ use: i === 0 })).find((q) => q.type === "hit"); expect(e?.type === "hit" && e.amount).toBe(1e4 - b.left); });
  it("레인저가 드나들어도 화살이 늘지 않는다", () => { const { w } = make("sword"); for (let i = 0; i < 3; i++) { const p = w.join(2, 20, 20); w.welcome(p, { calling: "ranger", origin: "", spread: 0, species: "", gift: "" }, p.stats), expect(p.bag.arrow).toBe(20), w.leave(2); } expect(w.loot.filter((l) => l.kind === "arrow").length).toBe(0); });
});
