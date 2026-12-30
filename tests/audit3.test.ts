// 64판 전체 점검에서 고친 것들. 벽과 높이, 능력치, 저주, 저장이 새 주문과 활에도 똑같이 듣는지 본다.
import { describe, expect, it } from "vitest";
import type { ArtId } from "../src/sim/arts";
import { TOOLS } from "../src/sim/weapons";
import { IDLE, type Input, World } from "../src/sim/world";

const EAST = -Math.PI / 2, at = (name: string) => TOOLS.findIndex((w) => w.arm === name);
type Land = { high?: (x: number, z: number) => boolean; blocks?: unknown[] };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, aim: EAST, far: 3, ...f(i) } as Input]])), out.push(...w.events); return out; };
const make = (arm: string, art: ArtId | "" = "", land: Land = {}) => {
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [], ...land, zones: [{ name: "", x0: 0, z0: 0, x1: 40, z1: 40, foe: "slime", max: 0, every: 1e9 }] } as never);
  w.flowing = false; const p = w.join(1, 12, 12); w.giveArms(), w.teachAll(), run(w, 2, () => ({ wield: at(arm) })), (p.sets[arm as "bow"][0] = art), (p.mana = 100); return { w, p };
};
const foe = (w: World, x: number, z = 12) => { const b = w.add("slime", x, z); b.life = { mood: "idle", t: 0, wait: 1e9, yaw: 1.5, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: 0, cool: 1e9, jolt: 0, soak: null, full: 0, alert: 0 } as never; b.hp = b.left = 1e4; return b; };
const cast = (w: World, n = 100, far = 3) => run(w, n, (i) => ({ skill: i === 0 ? 0 : -1, far }));
const wall = (x: number) => [{ p: [[x, 8], [x + 0.3, 8], [x + 0.3, 16], [x, 16]], lo: 0, hi: 3 }];

describe("벽과 높이", () => {
  it("화염구와 서리는 벽 너머에 미치지 않는다", () => {
    for (const art of ["fireball", "frostbolt"] as const) {
      const { w } = make("wand", art, { blocks: wall(15) }), b = foe(w, 15.8);
      cast(w, 90, 6), expect([b.left, b.state.ice || 0, b.state.burn], art).toEqual([1e4, 0, 0]);
    }
    const { w } = make("wand", "fireball"), b = foe(w, 15.8); cast(w, 90, 3.8), expect(b.left).toBeLessThan(1e4);
  });
  it("언덕 위에서 아래를 겨누면 화살과 주문이 맞는다", () => {
    const high = (x: number) => x < 13;
    for (const [arm, art] of [["wand", "firebolt"], ["orb", "darkbolt"], ["dagger", "knife"]] as const) { const { w, p } = make(arm, art, { high }); p.y = 1.5; const b = foe(w, 17); cast(w, 90, 5), expect(b.left, art).toBeLessThan(1e4); }
    const { w, p } = make("bow", "", { high }); p.y = 1.5; const b = foe(w, 17); run(w, 150, (i) => ({ use: i < 60, far: 5 })), expect(b.left).toBeLessThan(1e4);
  });
  it("서리 화살은 지나는 웅덩이를 얼린다", () => { const { w } = make("wand", "frostbolt"); w.spill(14, 12, 6, "water"); expect(w.puddles.length).toBeGreaterThan(0), cast(w, 60, 8), expect(w.puddles.some((q) => q.ice! > 0)).toBe(true); });
});
describe("세기", () => {
  const dealt = (arm: string, art: ArtId, f: (p: World["players"][0], b: ReturnType<typeof foe>) => void) => { const { w, p } = make(arm, art), b = foe(w, 13.5); f(p, b), cast(w, 60, 1.5); return 1e4 - b.left; };
  it("가시 채찍과 성스러운 일격은 주문의 능력치를 따른다", () => {
    for (const [arm, art] of [["oak", "thorn"], ["seal", "smite"]] as const) { const low = dealt(arm, art, (p) => (p.stats = { ...p.stats, wis: 10, cha: 10 })), top = dealt(arm, art, (p) => (p.stats = { ...p.stats, wis: 18, cha: 10 })); expect(low, art).toBeGreaterThan(0), expect(top, art).toBeGreaterThan(low); }
  });
  it("던진 단검의 치명타는 로그에게 더 아프다", () => {
    const hit = (calling: string) => dealt("dagger", "knife", (p, b) => { p.calling = calling as never; b.life!.mood = "stun"; });
    expect(hit("rogue")).toBeGreaterThan(hit("fighter"));
  });
  it("저주는 타는 피해에도 붙고, 숫자와 줄어든 체력이 같다", () => {
    const burnt = (hex: number) => { const { w } = make("sword"), b = foe(w, 20); b.state.burn = 5; b.life!.hex = hex; const e = run(w, 120), n = e.reduce((s, q) => s + (q.type === "scorch" && q.target === b.id ? q.amount : 0), 0); expect(n).toBe(1e4 - b.left); return n; };
    const plain = burnt(0); expect(plain).toBeGreaterThan(0), expect(burnt(1e9)).toBeGreaterThan(plain);
  });
  it("굳은 적을 다시 때려도 굳은 시간이 짧아지지 않는다", () => { const { w, p } = make("sword"), b = foe(w, 20); w.stagger(b, 2, p), w.stagger(b, 0.2, p), run(w, 60), expect(b.life!.mood).toBe("stun"); });
  it("팔라딘은 타는 피해도 덜 받는다", () => { const left = (c: string) => { const { w, p } = make("sword"); p.calling = c as never; p.state.burn = 3; run(w, 60); return p.health; }; expect(left("paladin")).toBeGreaterThan(left("fighter")); });
});
describe("저장", () => {
  it("롱소드가 없는 직업은 가진 무기를 들고 깨어난다", () => {
    const { w, p } = make("sword"); w.welcome(p, { calling: "wizard", origin: "", spread: 0, species: "", gift: "" }, p.stats);
    p.own = ["wand"], p.unarmed = true; const q = JSON.parse(JSON.stringify(w.save()));
    const n = make("sword").w; n.players[0].tool = 0; n.load(q); const r = n.players[0];
    if (r.unarmed) expect(TOOLS[r.tool].arm).toBe("wand"), expect(r.weapon).toBe(TOOLS[r.tool]);
    expect(r.unarmed).toBe(true);
  });
});
describe("조작", () => {
  it("활을 당기다 물건이나 다른 무기를 고르면 쏘지 않는다", () => {
    for (const pick of [{ item: "arrow" }, { wield: 1 }] as Partial<Input>[]) { const { w, p } = make("bow"); run(w, 50, () => ({ use: true })), expect(p.act).toBe("draw"), run(w, 5, () => pick), expect([p.act, w.arrows.length]).toEqual(["none", 0]); }
  });
  it("타격으로 멈춘 순간에도 스킬을 끼운다", () => { const { w, p } = make("sword"); p.still = 0.14; run(w, 1, () => ({ fit: { arm: "sword", at: 1, art: "spin" } })), expect(p.sets.sword[1]).toBe("spin"); });
  it("두 손 무기로 바꾸면 방패의 불이 꺼진다", () => { const { w, p } = make("sword"); (p.shield = true), (p.board = 100), (p.blaze = 6); run(w, 60, () => ({ wield: at("bow") })), expect(p.blaze).toBe(0); });
});
