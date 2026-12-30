// 무기 분류: 동작과 규격은 분류가, 이름과 숫자는 무기가 정한다 (docs/gear.md 6장).
import { describe, expect, it } from "vitest";
import { ART_LIST, ARTS, suits } from "../src/sim/arts";
import { BREEDS, breedOf, isArm, owns, TOOLS } from "../src/sim/weapons";
import { anims } from "../src/art/model/human/rig";
import { IDLE, type Input, World } from "../src/sim/world";

const field = () => { const w = new World({ w: 30, h: 30, high: () => false, blocks: [] } as never); w.flowing = false; return { w, p: w.join(1, 12, 12) }; };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, aim: -Math.PI / 2, ...f(i) } as Input]])), out.push(...w.events); return out; };
const at = (name: string) => TOOLS.findIndex((w) => w.arm === name);

describe("무기 분류", () => {
  it("무기마다 분류가 있고, 무게와 길이는 그 범위 안이고, 연격은 분류의 것이다", () => {
    for (const w of TOOLS) if (w.arm) {
      const b = BREEDS[w.breed!], long = w.blows[0].reach / b.blows[0].reach;
      expect(w.mass >= b.mass[0] && w.mass <= b.mass[1] && long >= b.long[0] && long <= b.long[1], w.name).toBe(true);
      expect([w.blows.map((q) => q.clip), breedOf(w.arm), isArm(w.arm)]).toEqual([b.blows.map((q) => q.clip), w.breed, true]);
    }
  });
  it("모든 공격과 스킬에 동작이 있다", () => {
    const names = new Set(anims.map((a) => a.name));
    for (const w of TOOLS) for (const b of [...w.blows, ...w.air, ...(w.work ? [w.work] : [])]) expect(names.has(b.clip), `${w.name} ${b.clip}`).toBe(true);
    for (const [k] of ART_LIST) expect(names.has(ARTS[k].clip ?? k), k).toBe(true);
  });
  it("모든 분류에 끼울 스킬이 셋은 있고, 폼멜 타격은 직검에만 끼운다", () => {
    for (const w of TOOLS) if (w.arm) expect(ART_LIST.filter(([k]) => suits(k, w.arm!)).length, w.name).toBeGreaterThanOrEqual(3);
    expect(TOOLS.filter((w) => w.arm && suits("pommel", w.arm)).map((w) => w.name)).toEqual(["롱소드"]);
  });
  it("얻지 않은 무기는 들지 못한다. 얻은 것은 저장과 함께하기에 남는다", () => {
    const { w, p } = field();
    run(w, 3, () => ({ wield: at("mace") })), expect([p.tool, owns(p, at("mace"))]).toEqual([0, false]);
    for (let i = 0; i < 6; i++) run(w, 2, (k) => ({ swap: k ? 0 : 1 })), expect(p.tool).toBeLessThan(5);
    p.own = ["mace"], run(w, 3, () => ({ wield: at("mace") })), expect(p.weapon.name).toBe("철퇴");
    const o = field(); o.w.load(JSON.parse(JSON.stringify(w.save()))), expect(o.p.own).toEqual(["mace"]);
    const v = field(); v.w.restoreAll(w.snapshot()), expect(v.w.players[0].weapon).toBe(TOOLS[at("mace")]);
  });
  it("큰 도끼는 맞아도 끝까지 휘두르고, 롱소드는 끊긴다", () => {
    const go = (tool: number) => { const { w, p } = field(), b = w.build("crate", 13.4, 12); (p.own = ["greataxe"]), (b.hp = b.left = 1e3), run(w, 2, () => ({ wield: tool })); const ev: World["events"] = []; for (let i = 0; i < 60; i++) { if (i === 10) w.wound(p, 10, 14, 12, true); ev.push(...run(w, 1, () => ({ use: i === 0 }))); } return [ev.some((e) => e.type === "hit"), p.health < 100]; };
    expect([go(at("greataxe")), go(0)]).toEqual([[true, true], [false, true]]);
  });
  it("철퇴는 돌과 언 것에 강하다", () => {
    const hurt = (tool: number, kind: "rock" | "crate") => { const { w, p } = field(), b = w.build(kind, 13.4, 12); (p.own = ["mace"]), (b.hp = b.left = 1e3), run(w, 2, () => ({ wield: tool })), run(w, 50, (i) => ({ use: i === 0 })); return 1e3 - b.left; };
    expect(hurt(at("mace"), "rock")).toBeGreaterThan(hurt(0, "rock") * 5), expect(hurt(2, "rock")).toBeGreaterThan(hurt(at("mace"), "rock"));
  });
});
