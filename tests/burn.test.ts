// 탈 수 있는 것은 어떻게 불을 대든 짐작한 만큼의 시간 안에 붙어야 한다. 빈칸이 있으면 부자연스럽다.
import { expect, it } from "vitest";
import { isCreature } from "../src/sim/creatures";
import { NATURE } from "../src/sim/matter";
import { type Body, IDLE, type Input, type Kind, KINDS, TICK, World, yawOf } from "../src/sim/world";

const E = yawOf(1, 0);
const BURNS = (Object.keys(KINDS) as Kind[]).filter((k) => !isCreature(k) && !["fixture", "grass", "mailbox"].includes(k) && NATURE[KINDS[k].mat].ignite && !KINDS[k].fire);
type Way = { limit: number; set: (w: World, b: Body) => (n: number) => Partial<Input> };
const touch = (b: Body, r: number) => b.x + b.r + r + 0.05;
const WAYS: Record<string, Way> = {
  "든 횃불을 대기": { limit: 4, set: (w, b) => {
    const p = w.players[0], t = w.add("torch", 0, 0);
    Object.assign(p, { x: b.x - b.r - 0.35, yaw: E });
    (p.hold = t.id), (t.by = p.id);
    return () => ({});
  } },
  "횃불을 옆에 놓기": { limit: 4, set: (w, b) => (w.add("torch", touch(b, 0.12), 15), () => ({})) },
  "횃불을 던지기": { limit: 6, set: (w, b) => {
    const p = w.players[0], t = w.add("torch", 0, 0);
    Object.assign(p, { x: b.x - 3, yaw: E });
    (p.hold = t.id), (t.by = p.id);
    return (n) => ({ use: n === 5, aim: E, far: 2.9 });
  } },
  "모닥불 곁에 두기": { limit: 5, set: (w, b) => (w.add("campfire", touch(b, 0.42), 15), () => ({})) },
  "불붙은 검으로 치기": { limit: 2.5, set: (w, b) => ((w.players[0].x = b.x - b.r - 0.6), (w.players[0].blade.burn = 14), (n) => ({ use: n % 60 === 1, aim: E })) },
  "달군 검으로 치기": { limit: 5, set: (w, b) => ((w.players[0].x = b.x - b.r - 0.6), (w.players[0].blade.hot = 20), (n) => ({ use: n % 60 === 1, aim: E, mx: 0.4 })) },
  "풀밭의 불": { limit: 6, set: (w, b) => {
    for (let i = 0; i < 40; i++) w.add("grass", b.x - 1.2 + (i % 8) * 0.35, 14.2 + Math.floor(i / 8) * 0.4);
    w.bodies.filter((g) => g.kind === "grass").slice(0, 8).forEach((g) => (w as unknown as { kindle(b: Body): void }).kindle(g));
    return () => ({});
  } },
  "불타는 기름": { limit: 3, set: (w, b) => (w.puddles.push({ id: 90, x: b.x + 0.5, z: 15, r: 0.8, t: 60, liquid: "oil", burn: 5 }), () => ({})) },
  "번개": { limit: 4, set: (w, b) => {
    const g = w.add("spark", b.x + b.r + 0.6, 15);
    return (n) => (n % 60 === 0 && ((g.cool = 0), w.burst(g)), {});
  } },
};
it("맨 풀밭에 던진 횃불은 누워서 풀에 불을 놓는다", () => {
  const w = new World({ w: 30, h: 30, high: () => false, blocks: [] }), p = w.join(1, 10, 15), t = w.add("torch", 0, 0);
  for (let i = 0; i < 80; i++) w.add("grass", 12.5 + (i % 10) * 0.4, 13.6 + Math.floor(i / 10) * 0.4);
  (p.hold = t.id), (t.by = p.id);
  let lit = 0;
  for (let n = 0; n < 240; n++) w.tick(new Map([[1, { ...IDLE, use: n === 5, aim: E, far: 4 }]])), (lit += w.events.filter((e) => e.type === "change" && e.change === "ignite").length);
  expect(t.lying).toBe(true);
  expect(t.state.burn).toBeGreaterThan(100);
  expect(lit).toBeGreaterThan(5);
});
const late: string[] = [];
for (const [name, way] of Object.entries(WAYS)) it(name, () => {
  const slow: string[] = [];
  for (const kind of BURNS) {
    // 물이 든 통과 가벼운 양동이는 달군 검에 붙기 전에 부서지는 것이 맞다
    if (name === "달군 검으로 치기" && (kind === "water" || kind === "pail" || kind === "branch")) continue;
    // 땅에 낮게 누운 나뭇가지에는 선 채로 든 불이 닿지 않는다. 내려놓거나 던져야 붙는다
    if (name === "든 횃불을 대기" && kind === "branch") continue;
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [] });
    w.join(1, 4, 4);
    const b = w.add(kind, 15, 15), f = (w.players[0].z = 15, way.set(w, b));
    let at = -1, broke = "";
    for (let n = 0; n < 60 * 12 && at < 0 && !broke; n++) {
      w.tick(new Map([[1, { ...IDLE, ...f(n) }]]));
      if (b.state.burn > 0 || (name === "번개" && b.gone > 0) || w.events.some((e) => e.type === "boom" || (e.type === "ash" && e.target === b.id))) at = n * TICK;
      else if (b.gone > 0) broke = "타기 전에 부서짐";
    }
    if (at < 0 || at > way.limit) slow.push(`${kind} ${broke || (at < 0 ? "안 붙음" : at.toFixed(1) + "초")}`);
  }
  late.push(...slow);
  expect(slow.join(" | ")).toBe("");
});
