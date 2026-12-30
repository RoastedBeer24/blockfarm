// 65판 전체 점검에서 고친 농장과 함께하기.
import { describe, expect, it } from "vitest";
import { ripeOn } from "../src/play/calendar";
import { type Crop, CROPS } from "../src/sim/items";
import { IDLE, type Input, World } from "../src/sim/world";

const make = () => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [] } as never), p = w.join(1, 20, 20); w.flowing = false; return { w, p }; };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) } as Input]])), out.push(...w.events); return out; };
const SELF = { calling: "", origin: "", spread: 0, species: "", gift: "" } as const;

describe("함께하기", () => {
  it("손님은 빈 가방으로 들어오고, 모은 것은 저장에도 나갈 때도 남는다", () => {
    const { w, p } = make(), g = w.join(2, 25, 25); w.welcome(g, SELF, p.stats);
    expect(Object.values(g.bag).reduce((a, n) => a + n, 0)).toBe(0);
    (g.bag.stone = 40), (g.bag.pumpkin = 1);
    const n = make().w; n.load(JSON.parse(JSON.stringify(w.save()))); const sum = (v: World, k: string) => v.loot.filter((l) => l.kind === k).reduce((a, l) => a + (l.n ?? 1), 0);
    expect([sum(n, "stone"), sum(n, "pumpkin")]).toEqual([40, 1]);
    w.leave(2), expect([sum(w, "stone"), sum(w, "pumpkin")]).toEqual([40, 1]);
    // 바닥에 떨어진 것이 많아도 두고 간 것은 사라지지 않는다
    for (let i = 0; i < 140; i++) w.drop("stick", 5, 5); run(w, 2), expect(sum(w, "pumpkin")).toBe(1);
  });
  it("남은 사람이 누워 있는데 누가 나가면, 다음 순간에 아침이 오고 화면도 안다", () => {
    const { w, p } = make(); w.join(2, 25, 25); w.rest(p); const day = w.day; w.leave(2), expect(w.day).toBe(day);
    const e = run(w, 1); expect(w.day).toBe(day + 1), expect(e.some((q) => q.type === "dawn")).toBe(true);
  });
});
describe("만들기와 불", () => {
  it("휘두르는 중에 누른 만들기도 이어서 하고, 들고 있으면 까닭을 말한다", () => {
    const { w, p } = make(); (p.bag.stick = 9), (p.bag.stone = 9), (p.bag.fiber = 9), (p.bag.plank = 9), (p.bag.straw = 9), (p.bag.flint = 0);
    run(w, 8, (i) => ({ use: i === 0 })), expect(p.act).toBe("blow");
    const had = p.bag.arrow; run(w, 200, (i) => ({ craft: i === 0 ? { make: "arrow", count: 1 } : null })), expect(p.bag.arrow).toBeGreaterThan(had);
    const b = w.build("crate", 20, 21); (p.hold = b.id), (b.by = 1); expect(run(w, 3, (i) => ({ craft: i === 0 ? { make: "arrow", count: 1 } : null })).filter((e) => e.type === "lack").length).toBe(1);
  });
  it("재료가 없으면 까닭을 한 번만 말한다", () => { const { w, p } = make(); (p.bag.stick = 0), (p.bag.stone = 0); expect(run(w, 90, (i) => ({ craft: i === 0 ? { make: "arrow", count: 1 } : null })).filter((e) => e.type === "lack").length).toBe(1); });
  it("가득한 모닥불은 땔감을 받지 않는다", () => { const { w, p } = make(), f = w.build("campfire", 21, 20); (f.state.burn = 1200), (p.bag.coal = 3), w.stoke(p, f, "coal"), expect(p.bag.coal).toBe(3), (f.state.burn = 100), w.stoke(p, f, "coal"), expect(p.bag.coal).toBe(2); });
});
it("한 해보다 오래 걸리는 나무도 열리는 날이 달력에 나온다", () => {
  for (const k of Object.keys(CROPS) as Crop[]) if (CROPS[k].year) for (const day of [1, 29, 57, 85]) expect(ripeOn({ day, seasons: true } as unknown as World, { fix: { name: k }, kind: "fixture", grown: 0 } as never), `${k} ${day}`).toBeGreaterThan(day);
});
