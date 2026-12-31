// 72판의 전체 점검에서 나온 것: 주문과 긴 몸, 온순한 동물, 손님의 화살, 물레방아, 큰 작물, 문, 저장.
import { describe, expect, it } from "vitest";
import { ARTS, blowOf } from "../src/sim/arts";
import { TOOLS } from "../src/sim/weapons";
import { TROUGH } from "../src/sim/channel";
import { type Body, IDLE, type Input, type Kind, World } from "../src/sim/world";

const box = (x0: number, z0: number, x1: number, z1: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi: 3 });
const make = (blocks: ReturnType<typeof box>[] = []) => { const w = new World({ w: 40, h: 40, high: () => false, blocks, seasons: true, tillable: () => true, gaps: [{ x: 20, z: 38, dx: 0, dz: 1 }] } as never), p = w.join(1, 20, 20); (w.flowing = false), (w.forced = "sun"); return { w, p }; };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...(p.id === 1 && f(i)) } as Input]))); };
const beast = (w: World, kind: Kind, x: number, z: number, yaw = 0): Body => { const b = w.add(kind, x, z); b.life = { mood: "idle", t: 0, wait: 1e9, yaw, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: -1, cool: 9, jolt: 0, soak: null, full: 0, alert: 0, path: [], ...(kind !== "goat" && { raid: { t: 99, full: 1, scares: 0, gap: 0 } }) } as never; w.raiding = () => {}; return b; };

describe("주문과 몸", () => {
  it("날아가는 주문이 곰과 멧돼지의 머리와 엉덩이에도 맞는다", () => { for (const [kind, off] of [["bear", 1.1], ["boar", 0.62]] as [Kind, number][]) for (const s of [1, -1]) for (const shot of ["fire", "dark", "frost", "volt", "knife"] as const) { const { w, p } = make(), b = beast(w, kind, 20 + off * s, 23.5, Math.PI / 2); (p.yaw = Math.PI), (p.far = 5); w.hurl(p, shot, { power: 12, reach: 7 } as never), run(w, 60); expect(b.left, `${kind} ${shot} ${s}`).toBeLessThan(b.hp); } });
  it("온순한 염소는 숨결과 불씨에 다치지 않는다", () => { const { w, p } = make(), b = beast(w, "goat", 20, 21.2); (p.yaw = Math.PI), (p.dx = 0), (p.dz = 1), (p.far = 3); w.puff(p, 1, 0.6, 0, 13), w.ember(p); expect(b.left).toBe(b.hp); });
  it("뿌리는 높은 벽을 지나지 못한다", () => { const { w } = make([box(18, 21, 22, 21.4)]), near = beast(w, "boar", 20, 20.2), far = beast(w, "boar", 20, 22.2); expect([w.rooted0(20, 20.5, near), w.rooted0(20, 20.5, far)]).toEqual([true, false]); });
});
describe("함께하기", () => {
  const SELF = { calling: "ranger", origin: "", spread: 0, species: "", gift: "" } as never;
  it("손님이 화살을 두고 드나들어도 늘지 않고, 가지고 나갔으면 그대로 돌아온다", () => {
    const { w, p } = make(), come = () => { const g = w.join(2, 24, 20); w.welcome(g, SELF, p.stats, "손님"); return g; };
    let g = come(); expect(g.bag.arrow).toBe(20); g.bag.arrow = 5; w.leave(2); g = come(); expect(g.bag.arrow).toBe(5); w.leave(2); g = come(); expect(g.bag.arrow).toBe(5);
    const n = make().w; n.load(JSON.parse(JSON.stringify(w.save()))); expect(n.quiver).toEqual(w.quiver);
  });
  it("나간 손님의 쓰던 횃불은 쓰던 채로 남는다", () => { const { w, p } = make(), g = w.join(2, 24, 20); w.welcome(g, SELF, p.stats, "손님"); (g.bag.torch = 2), (g.worn.torch = [[40, 5]]); w.leave(2); const l = w.loot.filter((q) => q.kind === "torch"); expect(l.reduce((a, q) => a + (q.n ?? 1), 0)).toBe(2), expect(l.filter((q) => q.old).map((q) => q.old)).toEqual([[40, 5]]); });
  it("쓰러진 채 아침을 맞은 사람을 알린다", () => { const { w } = make(), g = w.join(2, 24, 20); g.down = true; w.players[0].bed = true; w.dawn("sleep"); const e = w.events.find((q) => q.type === "dawn"); expect(e?.type === "dawn" && e.fallen).toEqual([2]); });
});
describe("농장", () => {
  it("물레방아는 한 줄이 가득 차면 다음 줄로 물을 넘긴다", () => { const { w } = make(); w.setTile("wheel", 20.5, 25.5); const a = w.setTile("trough", 20.5, 24.5), b = w.setTile("trough", 20.5, 26.5); w.turning = () => true; (a.fill!.kg = b.fill!.kg = 0); for (let i = 0; i < 60 * 60; i++) w.channels(); expect(Math.min(a.fill!.kg, b.fill!.kg)).toBeGreaterThan(TROUGH * 0.9); });
  it("큰 작물이 차지한 자리에는 놓거나 메우지 못한다", () => { const { w, p } = make(), b = w.addPlot(20.5, 22.5); for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (x || z) w.addPlot(20.5 + x, 22.5 + z); w.raise(b, "pumpkin", 1), (b.giant = true); expect(w.canTill(21.5, 22.5)).toBe(false), expect(w.canLay("dike", 21.5, 21.5)).not.toBe(""), expect(w.spotFor(p, { r: 0.24, h: 0.5 }, [20.5, 21.6]).ok).toBe(false); });
  it("곰의 머리가 문 사이에 있으면 닫히지 않는다", () => { const { w, p } = make(), g = w.setTile("gate", 20.5, 22.5); (g.open = true), w.link(20.5, 22.5), beast(w, "bear", 20.5, 22.5 + 0.95, 0); w.swing(p, g); expect(g.open).toBe(true); });
  it("일찍 자도 그날 오후의 비가 밭을 적신다", () => { const grown = (rain: boolean) => { const { w } = make(), b = w.addPlot(20.5, 22.5); w.raise(b, "carrot", 0), (b.moist = false), (w.clock = 600); w.today = () => ({ kind: rain ? "rain" : "sun", from: 800, to: 1200 }) as never; w.dawn("sleep"); return b.grown!; }; expect(grown(false)).toBe(0), expect(grown(true)).toBeGreaterThan(0); });
  it("다친 사람이 없으면 치유의 빛이 마나를 쓰지 않는다", () => { const spent = (hurt: number) => { const { w, p } = make(); w.giveArms(), w.teachAll(); (p.health = p.health - hurt), (p.mana = 50); const m = blowOf("cure", TOOLS.findIndex((t) => t.arm && ARTS.cure.fits.includes(t.breed!))); (p.act = "blow"), (p.move = m), (p.t = m.from), (p.mana = 50 - (m.mana ?? 0)); w.conjure(p, m); return 50 - p.mana!; }; expect(spent(0)).toBe(0), expect(spent(40)).toBeGreaterThan(0); });
});
