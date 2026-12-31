// 마을 사람: 할 일 사이를 걷고, 앞에 서면 기다리고, 손님이 오면 계산대로 돌아온다 (docs/village.md).
import { describe, expect, it } from "vitest";
import { EVERYONE } from "../src/rooms";
import { ROUTINES, type Task } from "../src/routine";
import { resident } from "../src/sim/folk";
import type { Place } from "../src/sim/types";
import { IDLE, type Input, World } from "../src/sim/world";

const TASKS: Task[] = [[10, 10, 0, "wipe", 2], [16, 10, 0, "tidy", 2], [16, 15, 0, "", 2]];
const make = (shop = false) => {
  const place: Place = { kind: "folk", x: 10, z: 10, r: 0.5, id: "a", name: "가", ...(shop && { shop: "store" as const }) };
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [{ p: [[12.5, 8], [13.5, 8], [13.5, 12], [12.5, 12]], lo: 0, hi: 2 }], places: [place], folks: [resident("a", [0, 0], { tasks: TASKS })] } as never), p = w.join(1, 30, 30);
  return (w.flowing = false), { w, p, f: w.folks[0], place };
};
const T = (w: World, n: number, each: () => void = () => {}) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE } as Input]))), each(); };

describe("마을 사람", () => {
  it("모든 사람에게 할 일이 있고, 첫 자리가 서 있던 자리다", () => { for (const k of EVERYONE) { const r = ROUTINES[k.q.id]; expect(r?.tasks.length, k.q.id).toBeGreaterThan(1), expect(r.tasks[0].slice(0, 2)).toEqual([k.q.x, k.q.z]); } });
  it("벽을 돌아 차례로 모든 자리에 간다. 말을 거는 자리도 따라간다", () => {
    const { w, f, place } = make(), seen = new Set<number>(); let deep = 0; T(w, 60 * 60, () => { if (!f.path.length && f.left > 0) seen.add(f.at); if (f.x > 12.25 && f.x < 13.75 && f.z > 7.75 && f.z < 12.25) deep++; });
    expect([...seen].sort()).toEqual([0, 1, 2]), expect(deep).toBe(0), expect([place.x, place.z]).toEqual([f.x, f.z]);
  });
  it("걸어간 자리는 비고 선 자리는 막힌다", () => { const { w, f } = make(); T(w, 60 * 4); expect(Math.hypot(f.x - 10, f.z - 10)).toBeGreaterThan(0.6), expect(w.walls.settle(10, 10, 0.2)).toEqual([10, 10]); const [x, z] = w.walls.settle(f.x + 0.1, f.z, 0.3); expect(Math.hypot(x - f.x, z - f.z)).toBeGreaterThan(0.5); });
  it("앞에 서서 보면 멈추고, 오래 서 있기만 하면 하던 일을 한다", () => {
    const { w, p, f } = make(); T(w, 60 * 3); const at = [f.x, f.z]; Object.assign(p, { x: f.x, z: f.z + 1.3, yaw: 0 }), T(w, 60 * 5), expect(Math.hypot(f.x - at[0], f.z - at[1])).toBeLessThan(0.1), T(w, 60 * 14), expect(Math.hypot(f.x - at[0], f.z - at[1])).toBeGreaterThan(0.5);
  });
  it("가게 주인은 손님이 오면 계산대로 돌아와 기다린다", () => { const { w, p, f, place } = make(true); T(w, 60 * 9); expect(f.x).toBeGreaterThan(11), expect([place.x, place.z]).toEqual([10, 10]); Object.assign(p, { x: 9, z: 12.5, yaw: 0 }), T(w, 60 * 14), expect([f.at, f.x, f.z]).toEqual([0, 10, 10]), T(w, 60 * 10), expect(f.at).toBe(0); });
  it("아무도 없으면 쉬고, 옮겨 적은 세상에서도 똑같이 다닌다", () => {
    const { w } = make(); T(w, 200); const o = make().w; o.restoreAll(JSON.parse(JSON.stringify(w.snapshot()))); T(w, 1500), T(o, 1500), expect(o.print()).toBe(w.print()), expect(o.walls.settle(o.folks[0].x + 0.1, o.folks[0].z, 0.3)).toEqual(w.walls.settle(w.folks[0].x + 0.1, w.folks[0].z, 0.3));
  });
});
