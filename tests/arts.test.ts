// 무기 스킬: 배우기, 끼우기, 저장과, 스킬마다 하는 일 (docs/gear.md 3-2).
import { describe, expect, it } from "vitest";
import { ART_LIST, artAt, type ArtId, ARTS, blowOf, knows, readSets, setOf, suits } from "../src/sim/arts";
import { needs } from "../src/sim/growth";
import { TOOLS } from "../src/sim/weapons";
import { IDLE, type Input, type Kind, World } from "../src/sim/world";
import { village } from "./village";

const AIM = -Math.PI / 2; // +x 쪽
const field = () => { const w = new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 5, z0: 5, x1: 25, z1: 25, foe: "slime", max: 0, every: 1e9 }] } as never); w.flowing = false; const p = w.join(1, 12, 12); return { w, p }; };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, aim: AIM, ...f(i) } as Input]])), out.push(...w.events); return out; };
/** 그 장비에 그 스킬만 끼워 한 번 쓴다. */
const cast = (id: ArtId, tool = 0, set: (w: World) => void = () => {}, n = 110) => {
  const { w, p } = field();
  (p.taught = [id]), (p.tool = tool), (p.weapon = TOOLS[tool]), (p.blade = p.blades[tool]), w.fitArt(p, { arm: p.weapon.arm!, at: 0, art: id }), set(w);
  return { w, p, ev: run(w, n, (i) => ({ skill: i === 0 ? 0 : -1 })) };
};
const foe = (w: World, x: number, z = 12) => { const b = w.add("slime", x, z); b.life = { mood: "stun", t: 0, wait: 99, cool: 9, zone: 0, yaw: 0, prey: 0, tx: x, tz: z, cx: 0, cz: 0, jolt: 0, soak: null, full: 0, alert: 0 } as never; return b; };

describe("배우고 끼우기", () => {
  it("롱소드는 폼멜 타격 하나로, 도끼와 낫은 스킬 없이 시작한다", () => {
    const { p } = field();
    expect(p.sets).toMatchObject({ sword: ["pommel", "", ""], axe: ["", "", ""], sickle: ["", "", ""], greataxe: ["", "", ""], mace: ["", "", ""] });
    expect(ART_LIST.filter(([k]) => knows(p, k)).map(([k]) => k)).toEqual(["pommel"]);
    expect([setOf({ ...p, weapon: TOOLS[2] }), setOf({ ...p, weapon: TOOLS[4] })]).toEqual([[], []]);
  });
  it("전투 레벨로만 배우고, 오를 때 무엇을 배웠는지 알린다", () => {
    const { w, p } = field();
    (p.skills.farm = p.skills.gather = 1e5), expect(ART_LIST.filter(([k]) => knows(p, k)).length).toBe(1);
    w.gain(p, "fight", needs(2));
    const e = w.events.find((q) => q.type === "level" && q.skill === "fight");
    expect(e?.type === "level" && e.arts).toEqual(["spin", "dash", "sweep", "bash", "longshot"]);
    p.skills.fight = needs(7), expect(ART_LIST.every(([k, a]) => knows(p, k) === (a.level !== undefined))).toBe(true);
  });
  it("배운 것만, 맞는 장비에만 끼운다. 있던 칸과는 바뀐다", () => {
    const { w, p } = field();
    expect(w.fitArt(p, { arm: "sword", at: 1, art: "spin" })).toBe(false);
    p.skills.fight = needs(7);
    expect([w.fitArt(p, { arm: "axe", at: 0, art: "pommel" }), w.fitArt(p, { arm: "sickle", at: 0, art: "leap" }), w.fitArt(p, { arm: "sword", at: 3, art: "spin" })]).toEqual([false, false, false]);
    w.fitArt(p, { arm: "sword", at: 1, art: "spin" }), w.fitArt(p, { arm: "sword", at: 0, art: "spin" }), expect(p.sets.sword).toEqual(["spin", "pommel", ""]);
    w.fitArt(p, { arm: "sword", at: 0, art: "" }), w.fitArt(p, { arm: "axe", at: 2, art: "spin" }), expect([p.sets.sword, p.sets.axe]).toEqual([["", "pommel", ""], ["", "", "spin"]]);
  });
  it("끼우는 것은 입력으로 보내고, 저장과 함께하기에 남는다. 망가진 것은 비운다", () => {
    const { w, p } = field();
    (p.skills.fight = needs(1)), run(w, 2, (i) => ({ fit: i ? null : { arm: "sword", at: 2, art: "spin" } }));
    p.taught = ["parry"];
    const o = field();
    o.w.load(JSON.parse(JSON.stringify(w.save()))), expect([o.p.sets.sword, o.p.taught]).toEqual([["pommel", "", "spin"], ["parry"]]);
    const v = field(); v.w.restoreAll(w.snapshot()), expect(v.w.players[0].sets).toEqual(p.sets);
    expect(readSets({ sword: ["leap", "spin", "spin"], axe: 3, sickle: ["없는 것"] })).toMatchObject({ sword: ["", "spin", ""], axe: ["", "", ""], sickle: ["", "", ""] });
  });
  it("도구에는 스킬이 나가지 않고, 빈칸을 눌러도 아무 일이 없다", () => {
    const { w, p } = field();
    expect(run(w, 20, (i) => ({ skill: i === 0 ? 1 : -1 })).some((e) => e.type === "swing")).toBe(false);
    (p.tool = 2), (p.weapon = TOOLS[2]), expect(run(w, 20, (i) => ({ skill: i === 0 ? 0 : -1 })).some((e) => e.type === "swing")).toBe(false);
  });
  it("같은 스킬도 장비의 무게와 위력을 따른다", () => {
    const [s, a, k] = [0, 1, 3].map((t) => blowOf("spin", t));
    expect(a.time > s.time && s.time > k.time && a.power > s.power && s.power > k.power).toBe(true);
    for (const [id, q] of ART_LIST) for (const [t, w] of TOOLS.entries()) if (w.arm && suits(id, w.arm)) { const b = blowOf(id, t); expect(b.from < b.to && b.to < b.free && b.free <= b.time, `${w.name} ${id}`).toBe(true); }
  });
});
describe("스킬마다 하는 일", () => {
  it("도끼의 스킬에는 나무에 붙는 3배가 없다", () => {
    const { w, p } = field(), b = w.build("crate", 13.3, 12);
    b.hp = b.left = 1000;
    (p.tool = 1), (p.weapon = TOOLS[1]), (p.taught = ["crush"]), (p.sets.axe[0] = "crush"), run(w, 100, (i) => ({ skill: i === 0 ? 0 : -1 }));
    const by = 1000 - b.left;
    b.left = 1000, (p.combo = 0), (p.x = b.x - 1.3), run(w, 60, (i) => ({ use: i === 0 }));
    expect(by).toBeGreaterThan(20), expect(by / blowOf("crush", 1).power).toBeLessThan(1.3), expect((1000 - b.left) / TOOLS[1].blows[0].power).toBeGreaterThan(2.5);
  });
  it("휩쓸기는 여럿을 밀어내고, 올려 베기는 띄우고, 뛰어 찍기는 2칸을 나아가 둘레를 친다", () => {
    const s = cast("sweep", 1, (w) => { foe(w, 13.2, 11.2), foe(w, 13.2, 12.8); });
    expect(s.w.solid.filter((b) => b.life).every((b) => b.left < b.hp && Math.hypot(b.x - 12, b.z - 12) > 1.6)).toBe(true);
    let top = 0; const { w, p } = field(), b = w.build("crate", 13.1, 12); (p.taught = ["rise"]), (p.sets.sword[0] = "rise");
    for (let i = 0; i < 90; i++) run(w, 1, () => ({ skill: i === 0 ? 0 : -1 })), (top = Math.max(top, b.y));
    expect(top).toBeGreaterThan(0.4), expect(b.y).toBeLessThan(0.01);
    const l = cast("leap", 1, (q) => void foe(q, 15.2)); expect(l.p.x - 12).toBeGreaterThan(1.2), expect(l.ev.filter((e) => e.type === "slam").length).toBe(1), expect(l.w.solid[0].left).toBeLessThan(l.w.solid[0].hp);
  });
  it("힘껏 내려치기는 언 것을 깬다", () => {
    const { ev } = cast("crush", 0, (w) => { foe(w, 13.3).state.ice = 9; });
    expect(ev.some((e) => e.type === "shatter")).toBe(true);
  });
  it("걸어 당기기는 앞까지 끌어온다. 무거운 것은 덜 끌리고, 나를 다치게 하지 않는다", () => {
    const near = (kind: Kind | "slime") => { const o = cast("hook", 1, (w) => void (kind === "slime" ? foe(w, 14.4) : w.build(kind, 14.4, 12))), b = o.w.solid[0]; expect(o.p.health).toBe(o.w.players[0].health); return 14.4 - b.x; };
    const [s, c, r] = [near("slime"), near("crate"), near("rock")];
    expect(s).toBeGreaterThan(0.6), expect(c).toBeGreaterThan(0.6), expect(r).toBeLessThan(c), expect(cast("hook", 1, (w) => void w.build("crate", 14.4, 12)).p.health).toBeGreaterThanOrEqual(100);
  });
  it("받아치기는 막는 동안 맞아야 되받아친다. 폭발은 막지 못한다", () => {
    const go = (at: number, blow = true) => { const { w, p } = field(), b = foe(w, 13.4); (p.taught = ["parry"]), (p.sets.sword[0] = "parry"); const was = p.health, ev: World["events"] = []; for (let i = 0; i < 70; i++) { if (i === at) w.wound(p, 14, b.x, b.z, blow), ev.push(...w.events); ev.push(...run(w, 1, () => ({ skill: i === 0 ? 0 : -1 }))); } return [p.health < was, b.left < b.hp, ev.some((e) => e.type === "parry")]; };
    expect(go(12)).toEqual([false, true, true]), expect(go(-1)).toEqual([false, false, false]), expect(go(12, false)).toEqual([true, false, false]), expect(go(45)[0]).toBe(true);
  });
  it("몰아치기는 세 번 맞힌다", () => {
    const { ev } = cast("flurry", 0, (w) => { const b = foe(w, 13.4); (b.mass = 400); });
    expect(ev.filter((e) => e.type === "hit").length).toBe(3);
  });
  it("모든 스킬을 모든 장비로 써도 세상이 멀쩡하다", () => {
    for (const [id, a] of ART_LIST) for (const [t, q] of TOOLS.entries()) if (q.arm && suits(id, q.arm)) {
      const w = village(), p = w.me;
      Object.assign(p, { tool: t, weapon: q, blade: p.blades[t], taught: [id], shield: true }), (p.bag.arrow = 9), (p.sets[q.arm][0] = id);
      run(w, 120, (i) => ({ skill: i % 60 === 0 ? 0 : -1, aim: i / 20 }));
      expect([p.x, p.y, p.z, p.health, ...w.bodies.flatMap((b) => [b.x, b.y, b.z])].every(Number.isFinite), `${q.name} ${id}`).toBe(true), expect(artAt(p, 0)?.name).toBe(ARTS[id].name);
    }
  });
});
