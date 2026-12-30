// 멧돼지와 곰의 싸움 (docs/wildlife.md 5절): 예고, 피하기, 막기, 부딪혀 어지러움, 비틀거림, 쫓기.
import { describe, expect, it } from "vitest";
import { type Attack, PATTERNS } from "../src/sim/brawl";
import { become } from "../src/sim/creatures";
import { type Body, IDLE, type Input, type Player, World } from "../src/sim/world";
import { Pond } from "../src/sim/pond";
import type { Guest } from "../src/sim/visits";

const box = (x0: number, z0: number, x1: number, z1: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi: 99 });
/** 빈 땅에 동물 하나와 사람 하나가 마주 선다. */
const pit = (kind: Guest, gap = 2, blocks: ReturnType<typeof box>[] = []) => {
  const w = new World({ w: 40, h: 44, high: () => false, blocks, gaps: [{ x: 20, z: 38, dx: 0, dz: 1 }], seasons: true, tillable: () => true } as never), p = w.join(1, 3, 3);
  (w.flowing = false), (w.forced = "sun"), (w.called = 1), w.arrive(kind, 0), w.giveArms();
  for (let i = 0; i < 90; i++) w.tick(new Map([[1, { ...IDLE }]]));
  const all = w.solid.filter((b) => b.kind === kind), b = all[0], f = b.life!;
  for (const o of all.slice(1)) o.gone = 1e9;
  (b.x = 20), (b.z = 20), (f.path = []), (f.raid!.t = 1e4), (f.yaw = 0), (f.cool = 0), become(f, "idle", 1);
  (p.x = 20), (p.z = 20 - b.r - 0.3 - gap), (p.yaw = Math.PI);
  return { w, p, b, f };
};
const step = (w: World, s: number, input: () => Partial<Input> = () => ({}), each: (i: number) => void | boolean = () => {}) => { const out: World["events"] = []; for (let i = 0; i < s * 60; i++) { w.tick(new Map([[1, { ...IDLE, ...input() } as Input]])), out.push(...w.events); if (each(i)) break; } return out; };
const angry = (w: World, b: Body, p: Player) => { w.enrage(b.life!, p), (b.life!.roars = 9); };
/** 그 공격을 시켜, 치기 시작할 때 f를 한다. 잃은 체력. */
const trial = (kind: Guest, act: Attack, f: (p: Player, b: Body) => void = () => {}, input: () => Partial<Input> = () => ({}), gap?: number) => {
  const q = PATTERNS[kind]![act]!, t = pit(kind, gap ?? Math.min(q.range[1] - 0.2, q.range[0] + 0.6));
  angry(t.w, t.b, t.p), t.w.threaten(t.b, t.f, act, t.p);
  let done = false, close = 9, wait = 0;
  const e = step(t.w, 6, input, (i) => { if (!done && t.f.mood === "charge") (done = true), (wait = i / 60), f(t.p, t.b); close = Math.min(close, t.w.beside(t.b, t.p) - t.b.r); return done && t.f.mood !== "charge"; });
  return { ...t, e, wait, lost: 100 - t.p.health, close };
};
const ALL = (Object.entries(PATTERNS) as [Guest, Record<Attack, unknown>][]).flatMap(([k, l]) => (Object.keys(l) as Attack[]).map((a) => [k, a] as const)), HURT = ALL.filter(([, a]) => a !== "roar");

describe("공격마다", () => {
  it.each(ALL)("%s의 %s: 치기 전에 피할 틈을 두고 예고한다", (kind, act) => { const q = PATTERNS[kind]![act]!; expect((q.warn + q.hits[0].from) * 0.88).toBeGreaterThan(0.38); expect(trial(kind, act).wait).toBeGreaterThan(q.warn * 0.8); });
  it.each(HURT)("%s의 %s: 서 있으면 맞고, 몸이 파고들지 않는다", (kind, act) => { const r = trial(kind, act); expect(r.lost).toBeGreaterThanOrEqual(10), expect(r.lost).toBeLessThan(60), expect(r.close).toBeGreaterThan(0.2); });
  it.each(HURT)("%s의 %s: 옆으로 비키거나(휘두르기는 뒤로 물러나면) 맞지 않는다", (kind, act) => { expect(trial(kind, act, (p) => { act === "swipe" ? (p.z -= 2.6) : (p.x += 2.6); }).lost).toBe(0); });
  it("포효는 밀어낼 뿐 다치게 하지 않는다", () => { const r = trial("bear", "roar"); expect(r.lost).toBe(0), expect(20 - r.p.z).toBeGreaterThan(0.82 + 0.3 + 0.6 + 0.5); });
});
describe("틈", () => {
  it("돌진하다 벽에 부딪히면 한참 어지럽다", () => {
    const t = pit("boar", 3, [box(16, 14, 24, 15)]); angry(t.w, t.b, t.p), t.w.threaten(t.b, t.f, "charge", t.p);
    const e = step(t.w, 4, () => ({}), () => { if (t.f.mood === "charge") t.p.x = 26; return t.f.mood === "stun"; });
    expect(e.some((q) => q.type === "reel")).toBe(true), expect(t.f.wait).toBeGreaterThan(1.5), step(t.w, 1), expect(t.f.mood).toBe("stun"), expect(t.p.health).toBe(100);
  });
  it("돌진을 방패로 막으면 멧돼지가 어지럽다. 막지 않으면 다친다", () => {
    const r = trial("boar", "charge", () => {}, () => ({ guard: true, aim: Math.PI, far: 2 }), 2);
    expect(r.p.act).toBe("guard"), expect(r.lost).toBeLessThanOrEqual(2), expect(r.f.mood).toBe("stun"), expect(r.e.some((q) => q.type === "reel")).toBe(true);
    expect(trial("boar", "charge", () => {}, () => ({}), 2).e.some((q) => q.type === "reel")).toBe(false);
  });
  it("곰의 내리찍기와 휘두르기도 방패로 막는다", () => { for (const act of ["maul", "swipe"] as Attack[]) expect(trial("bear", act, () => {}, () => ({ guard: true, aim: Math.PI, far: 2 })).lost, act).toBeLessThanOrEqual(act === "maul" ? 12 : 2); });
  it("작은 타격에는 굳지 않고, 쌓이면 비틀거린다", () => {
    const { w, b, f, p } = pit("bear", 1.5); angry(w, b, p), w.threaten(b, f, "maul", p);
    w.damage(b, 20), w.stagger(b, 0.5, p), expect(f.mood).toBe("warn");
    w.damage(b, 30), w.damage(b, 30), expect(f.mood).toBe("stun"), expect(f.wait).toBeGreaterThan(1.5);
  });
});
describe("검토에서 나온 것", () => {
  it("쫓아오다 크게 다치면 사람 쪽으로 더 오지 않고, 절뚝거리며 달아난다", () => {
    for (const kind of ["boar", "bear"] as Guest[]) {
      const { w, p, b, f } = pit(kind, 9); angry(w, b, p), step(w, 5, () => ({}), () => f.mood === "run" && w.gapTo(b, p) < 7);
      expect(f.mood).toBe("run"); const d = w.gapTo(b, p); w.damage(b, b.left - b.hp * 0.1), w.enrage(f, p); let low = 99, v = 0;
      step(w, 3, () => ({}), (i) => { low = Math.min(low, w.gapTo(b, p)); if (i > 60) v = Math.max(v, Math.hypot(b.vx, b.vz)); });
      expect(low, kind).toBeGreaterThan(d - 1), expect(v, kind).toBeLessThan(5);
    }
  });
  it("이어 하는 두 번째 돌진도 가만히 선 사람을 맞힌다", () => {
    const { w, p, b, f } = pit("boar", 2.5); angry(w, b, p), (f.yaw = Math.PI), w.threaten(b, f, "charge", p, 0.55), (f.chain = 1);
    expect(f.wait).toBeGreaterThan(0.8), step(w, 3), expect(p.health).toBeLessThan(100);
  });
  it("비틀거림이 끝난 바로 뒤에 조금 맞아도 다시 비틀거리지 않는다", () => { const { w, p, b, f } = pit("bear", 4); angry(w, b, p), w.damage(b, 70), expect(f.mood).toBe("stun"), w.damage(b, 70), step(w, 2.2), w.damage(b, 1), expect(f.mood).not.toBe("stun"); });
  it("돌담 울타리 너머의 사람을 치지 않고, 부딪혀도 돌담은 멀쩡하다", () => {
    const { w, p, b, f } = pit("boar", 2); for (let x = 0; x < 40; x++) w.setTile("dike", x + 0.5, 18.5); for (const t of w.tiles) w.link(t.x, t.z);
    const was = w.tiles.map((t) => t.left); expect(step(w, 6, () => ({}), () => { f.raid!.angry = 9; }).some((q) => q.type === "charge")).toBe(false);
    (b.x = 20), (b.z = 20), w.threaten(b, f, "charge", p), step(w, 4), expect(w.tiles.map((t) => t.left)).toEqual(was);
  });
  it("때려서 밀린 직후에도, 울타리를 넘는 동안에도 사람과 겹치지 않는다", () => {
    for (const kind of ["boar", "bear"] as Guest[]) {
      const { w, p, b, f } = pit(kind, 0.05); angry(w, b, p), (p.mercy = 99); let low = 9;
      step(w, 8, () => ({ mx: Math.sign(b.x - p.x), mz: Math.sign(b.z - p.z), run: true }), (i) => { if (i % 15 === 0) w.kick(b, b.x - p.x, b.z - p.z, 3, p.id); if (i === 300 && !b.gone) w.vault(b, f, b.x + 3, b.z); if (p.act !== "roll") low = Math.min(low, w.beside(b, p) - b.r); });
      expect(low, kind).toBeGreaterThan(0.15);
    }
  });
  it("돌진과 덮치기는 물가에서 멈춘다", () => {
    for (const [kind, act] of [["boar", "charge"], ["bear", "pounce"]] as [Guest, Attack][]) {
      const { w, p, b, f } = pit(kind, 3); w.pond = new Pond([{ x: 20, z: 14.5, r: 4 }]);
      angry(w, b, p), (p.mercy = 99), w.threaten(b, f, act, p), (p.x = 20); let z = 99;
      step(w, 2.2, () => ({}), () => { z = Math.min(z, b.z); }), expect(z, kind).toBeGreaterThan(18.3);
    }
  });
  it("성이 나도 연막 속의 사람은 놓친다", () => { const { w, p, b, f } = pit("bear", 1); angry(w, b, p), (w.veiled = () => true), expect(w.rival(b, f, { sight: [6, 9] } as never)).toBe(null); });
});
describe("고르기", () => {
  it("성나지 않은 곰은 휘두르거나 덮쳐 오지 않고, 물러서면 봐준다", () => { const { w, p, b } = pit("bear", 2.2); const e = step(w, 6, () => ({}), () => { if (b.life!.mood === "warn") p.z = 10; }); expect(e.some((q) => q.type === "warn")).toBe(true), expect(e.some((q) => q.type === "charge")).toBe(false), expect(p.health).toBe(100); });
  it("때리면 먼저 포효하고, 멀리 있으면 쫓아와 여러 공격을 섞는다", () => {
    const { w, p, b, f } = pit("bear", 9), acts: string[] = []; w.damage(b, 5), w.stagger(b, 0.3, p);
    // 다치지 않는 사람이 멀어졌다 가까워졌다 한다
    const e = step(w, 60, () => ({}), (i) => { (p.health = 100), (f.raid!.angry = 9); if (i % 400 === 0) (p.x = 20 + (i % 800 ? 7 : -7)), (p.z = 20); });
    for (const q of e) if (q.type === "warn") acts.push(q.act);
    expect(acts[0]).toBe("roar"), expect(acts.filter((a) => a === "roar").length).toBe(1), expect(new Set(acts).size).toBe(4), expect(acts.length).toBeGreaterThan(12);
  });
  it("절반쯤 다치면 한 번 더 포효한다", () => { const { w, p, b, f } = pit("bear", 2); angry(w, b, p), (f.roars = 1), (b.left = b.hp * 0.45); expect(w.plan(b, f, p)).toBe("roar"), (f.roars = 2), expect(w.plan(b, f, p)).not.toBe("roar"); });
  it("멧돼지는 붙어 있으면 엄니로 치고, 떨어져 있으면 돌진한다", () => { const { w, p, b, f } = pit("boar", 3); angry(w, b, p), expect(w.plan(b, f, p)).toBe("charge"), (p.z = 20 - b.r - 0.5), expect(w.plan(b, f, p)).toBe("gore"); });
  it("닿지 않는 데서 허공에 대고 치지 않는다", () => { for (const kind of ["boar", "bear"] as Guest[]) { const { w, p, b } = pit(kind, 11); w.enrage(b.life!, p), step(w, 14, () => ({}), () => { b.life!.raid!.angry = 9; if (b.life!.mood === "warn" && b.life!.t < 0.02 && b.life!.act !== "roar") expect(w.gapTo(b, p)).toBeLessThan(6.1); }); expect(p.health, kind).toBeLessThan(100); } });
  it("타는 횃불을 든 사람에게는 덤비지 않는다. 성난 것은 참지 않는다", () => {
    const { w, p, b, f } = pit("bear", 1.5), t = w.add("torch", p.x, p.z); (p.hold = t.id), (t.by = p.id as never), (t.state.burn = 99);
    expect(step(w, 3).some((q) => q.type === "warn")).toBe(false);
    (p.x = b.x), (p.z = b.z - b.r - 1.5), w.enrage(f, p), (f.cool = 0), become(f, "idle", 0), (f.t = 1), expect(step(w, 2).some((q) => q.type === "warn")).toBe(true);
  });
  it("누워 있는 사람은 치지 않는다", () => { const { w, p, b, f } = pit("bear", 1); angry(w, b, p), (p.down = true as never), expect(w.rival(b, f, {} as never)).toBe(null); });
});
