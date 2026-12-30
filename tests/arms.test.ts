// 60판 다음의 무기: 단검, 레이피어, 긴 봉, 방패, 활 (docs/gear.md 6장).
import { describe, expect, it } from "vitest";
import { artAt, blowOf } from "../src/sim/arts";
import { BOW } from "../src/sim/archery";
import { TOOLS } from "../src/sim/weapons";
import { IDLE, type Input, World } from "../src/sim/world";

const field = (blocks: unknown[] = []) => { const w = new World({ w: 40, h: 40, high: () => false, blocks, zones: [] } as never); w.flowing = false; const p = w.join(1, 12, 12); w.giveArms(), (p.bag.arrow = 20); return { w, p }; };
/** -Z가 아니라 +X를 겨눈다. */
const EAST = -Math.PI / 2;
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, aim: EAST, far: 6, ...f(i) } as Input]])), out.push(...w.events); return out; };
const at = (name: string) => TOOLS.findIndex((w) => w.arm === name);
const wield = (w: World, name: string) => run(w, 2, () => ({ wield: at(name) }));
/** 가만히 서 있는 몬스터. */
const foe = (w: World, x: number, z = 12, mood = "idle") => { w.zones = [{ name: "", x0: 0, z0: 0, x1: 40, z1: 40, foe: "slime", max: 0, every: 1e9, t: 1e9 }] as never; const b = w.add("slime", x, z); b.life = { mood, t: 0, wait: 1e9, yaw: Math.PI / 2, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: 0, cool: 1e9, jolt: 0, soak: null, full: 0, alert: 0 } as never; b.hp = b.left = 1e4; return b; };

describe("단검과 자검", () => {
  it("단검은 굳은 적에게 치명타가 나고, 멀쩡한 적의 가장자리를 베면 나지 않는다", () => {
    const crit = (mood: string) => { const { w } = field(); wield(w, "dagger"), foe(w, 13.1, 12, mood); return run(w, 25, (i) => ({ use: i === 0 })).filter((e) => e.type === "hit").map((e) => (e as { crit: boolean }).crit); };
    expect([crit("stun"), crit("idle")]).toEqual([[true], [false]]);
  });
  it("단검의 셋째는 두 번 찌른다", () => {
    const { w, p } = field(); wield(w, "dagger"), foe(w, 13.1); (p.combo = 2), (p.comboT = 1);
    expect(run(w, 60, (i) => ({ use: i === 0 })).filter((e) => e.type === "hit").length).toBe(2);
  });
  it("뒤로 돌아 찌르기는 몬스터 뒤에서 치명타로 끝나고, 한 순간에 멀리 뛰지 않는다", () => {
    const { w, p } = field(); wield(w, "dagger"), w.teachAll(), (p.sets.dagger[0] = "behind");
    const b = foe(w, 13.4); let far = 0, x = p.x, z = p.z;
    const ev: World["events"] = []; for (let i = 0; i < 60; i++) ev.push(...run(w, 1, () => ({ skill: i === 0 ? 0 : -1 }))), (far = Math.max(far, Math.hypot(p.x - x, p.z - z))), (x = p.x), (z = p.z);
    expect(p.x).toBeGreaterThan(b.x), expect(far).toBeLessThan(0.34), expect(ev.some((e) => e.type === "hit" && e.crit)).toBe(true);
  });
  it("찌르고 물러나기는 제자리보다 뒤에서 끝난다", () => {
    const { w, p } = field(); wield(w, "rapier"), w.teachAll(), (p.sets.rapier[0] = "retreat"), run(w, 60, (i) => ({ skill: i === 0 ? 0 : -1 }));
    expect(p.x).toBeLessThan(11.5);
  });
  it("레이피어의 공격은 모두 약점을 노리고, 가벼운 무기는 민첩으로도 휘두른다", () => {
    expect(TOOLS[at("rapier")].blows.every((b) => b.precise)).toBe(true);
    for (const k of ["dagger", "rapier", "staff", "bow"]) expect(TOOLS[at(k)].fine, k).toBe(true);
  });
});
describe("긴 봉과 방패", () => {
  it("봉은 근접 무기 가운데 가장 멀리 닿는다", () => {
    const far = (k: number) => Math.max(...TOOLS[k].blows.map((b) => b.reach));
    for (const [k, w] of TOOLS.entries()) if (w.arm && !w.blows[0].shot && k !== at("staff")) expect(far(at("staff")), w.name).toBeGreaterThan(far(k));
  });
  it("앞에서 온 타격은 스태미나로 받아 내고, 뒤에서 오면 맞는다", () => {
    const hit = (x: number) => { const { w, p } = field(); run(w, 10, () => ({ guard: true })), expect(p.act).toBe("guard"); w.wound(p, 14, x, 12, true); return [p.health < 100, p.stamina < 100]; };
    expect([hit(13), hit(11)]).toEqual([[false, true], [true, false]]);
  });
  it("스태미나가 바닥나면 자세가 무너지고 절반을 맞는다. 불이나 폭발은 막지 못한다", () => {
    const { w, p } = field(); run(w, 10, () => ({ guard: true })), (p.stamina = 5), w.wound(p, 20, 13, 12, true);
    expect([p.act, Math.round(100 - p.health)]).toEqual(["hurt", 10]);
    const o = field(); run(o.w, 10, () => ({ guard: true })), o.w.wound(o.p, 14, 13, 12), expect(o.p.health).toBeLessThan(100);
  });
  it("두 손 무기를 들면 막지 못하고, 방패 치기는 방패를 들어야 나간다", () => {
    const { w, p } = field(); wield(w, "greataxe"), run(w, 10, () => ({ guard: true })), expect(p.act).toBe("none");
    wield(w, "mace"), w.teachAll(), (p.sets.mace[0] = "bash"), expect(artAt(p, 0)).toBe(blowOf("bash", at("mace"))), (p.shield = false), expect(artAt(p, 0)).toBe(null);
  });
  it("막는 동안 휘두르고, 휘두른 뒤 다시 막는다", () => {
    const { w, p } = field(), ev = run(w, 80, (i) => ({ guard: true, use: i === 10 }));
    expect([ev.some((e) => e.type === "swing"), p.act]).toEqual([true, "guard"]);
  });
});
describe("활과 화살", () => {
  const shoot = (w: World, hold: number, more: Partial<Input> = {}, rest = 90) => run(w, hold + rest, (i) => ({ use: i < hold, ...more }));
  it("오래 당길수록 세다. 톡 눌러도 한 대는 나간다", () => {
    const hurt = (hold: number) => { const { w, p } = field(); wield(w, "bow"); const b = w.build("crate", 14.5, 12); (b.hp = b.left = 1e3), shoot(w, hold, { far: 2.5 }); return [1e3 - b.left, 20 - p.bag.arrow]; };
    const [a, b] = [hurt(1), hurt(70)]; expect(a[0]).toBeGreaterThan(0), expect(b[0]).toBeGreaterThan(a[0] * 1.5), expect(b[1]).toBeLessThanOrEqual(1);
  });
  it("가리킨 곳에 떨어지고, 가까이 가면 도로 줍는다", () => {
    const { w, p } = field(); wield(w, "bow"), shoot(w, 70, { far: 7 });
    expect(w.arrows.length).toBe(1), expect(Math.abs(w.arrows[0].x - 19)).toBeLessThan(1), expect(p.bag.arrow).toBe(19);
    p.x = w.arrows[0].x - 0.3, run(w, 5), expect([w.arrows.length, p.bag.arrow]).toEqual([0, 20]);
  });
  it("화살이 없으면 당기지 않고 한 번만 알린다", () => {
    const { w, p } = field(); wield(w, "bow"), (p.bag.arrow = 0); const ev = shoot(w, 40);
    expect(ev.filter((e) => e.type === "lack").length).toBe(1), expect(ev.some((e) => e.type === "shot")).toBe(false);
  });
  it("벽에 박히고 넘어가지 않는다", () => {
    const { w } = field([{ p: [[15, 10], [15.2, 10], [15.2, 14], [15, 14]], lo: 0, hi: 2 }]); wield(w, "bow"), shoot(w, 70, { far: 8 });
    expect(w.arrows.map((a) => [!!a.stuck, a.x < 15.05])).toEqual([[true, true]]);
  });
  it("불길을 지나면 불이 붙어 나무로 된 것에 옮고, 물에 떨어지면 꺼져 떠오른다", () => {
    const { w } = field(); wield(w, "bow"); const f = w.build("campfire", 14, 12), b = w.build("crate", 16, 12); (f.state.burn = 300), run(w, 12), shoot(w, 70, { far: 4 }, 40);
    expect(b.state.burn > 0 || b.gone > 0 || b.state.heat > 0).toBe(true);
    const o = field(); wield(o.w, "bow"), (o.p.blade.burn = 10), o.w.spill(18, 12, 12, "water"), run(o.w, 30), shoot(o.w, 70, { far: 6 });
    expect([o.w.arrows.length, o.w.loot.filter((l) => l.kind === "arrow").length + o.p.bag.arrow]).toEqual([0, 20]);
  });
  it("꿰뚫는 화살은 줄지어 선 것을 모두 맞히고, 세 갈래 화살은 셋을 쓴다", () => {
    const { w, p } = field(); wield(w, "bow"), w.teachAll(), (p.sets.bow = ["longshot", "fan", "fireshot"]); const l = [15, 16.5, 18].map((x) => foe(w, x));
    run(w, 100, (i) => ({ skill: i === 0 ? 0 : -1, far: 9 })), expect(l.map((b) => b.left < 1e4)).toEqual([true, true, true]);
    p.bag.arrow = 20, (p.stamina = 100), (p.tired = 0); const ev = run(w, 50, (i) => ({ skill: i === 0 ? 1 : -1, aim: Math.PI / 2 })); expect(ev.some((e) => e.type === "shot")).toBe(true), expect(p.bag.arrow).toBe(17);
  });
  it("박힌 화살은 저장하면 떨어진 화살로 남고, 함께하는 화면에는 그대로 옮겨진다", () => {
    const { w } = field(); wield(w, "bow"), shoot(w, 70, { far: 7 });
    const v = field(); v.w.restoreAll(w.snapshot()), expect([v.w.arrows.length, v.w.print()]).toEqual([1, w.print()]);
    const o = field(); o.w.load(JSON.parse(JSON.stringify(w.save()))), expect(o.w.loot.filter((l) => l.kind === "arrow").length).toBe(1), expect(o.p.shield).toBe(true);
  });
  it("활을 당기다 맞으면 화살은 남는다", () => {
    const { w, p } = field(); wield(w, "bow"), run(w, 30, () => ({ use: true })), expect(p.act).toBe("draw"), w.wound(p, 5, 13, 12, true), run(w, 5), expect([p.act, p.bag.arrow]).toEqual(["hurt", 20]);
  });
  it("쓰는 활은 최대로 당겼을 때 가장 멀리 간다", () => expect(BOW.far[1]).toBeGreaterThan(BOW.far[0]));
});
