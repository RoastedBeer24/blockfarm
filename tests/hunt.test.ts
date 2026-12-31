// 73판: 모든 동물의 사냥과 전리품, 통나무의 크기, 돌담 고치기, 마나, 물건의 분류.
import { describe, expect, it } from "vitest";
import { tagsOf } from "../src/play/hint";
import { TOOLS as HELD } from "../src/play/bag";
import { born, CREATURES } from "../src/sim/creatures";
import { ALL } from "../src/sim/items";
import { STONES, WALL } from "../src/sim/mason";
import { MANA } from "../src/sim/spells";
import { type Body, IDLE, type Input, KINDS, type Kind, World } from "../src/sim/world";
import type { Guest } from "../src/sim/visits";

const box = (x0: number, z0: number, x1: number, z1: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi: 99 });
const make = () => { const w = new World({ w: 40, h: 44, high: () => false, blocks: [box(0, 39, 40, 39.6)], gaps: [{ x: 20, z: 38, dx: 0, dz: 1 }, { x: 8, z: 38, dx: 0, dz: 1 }], seasons: true, tillable: () => true } as never), p = w.join(1, 20, 20); (w.flowing = false), (w.forced = "sun"), (w.called = 1), w.giveArms(); return { w, p }; };
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { const out: World["events"] = []; for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) } as Input]])), out.push(...w.events); return out; };
const beast = (w: World, kind: Kind, x: number, z: number, y = 0): Body => { const b = w.add(kind, x, z, y); b.life = { mood: y ? "fly" : "idle", t: 0, wait: 1e9, yaw: 0, prey: 0, tx: 0, tz: 0, cx: 0, cz: 0, zone: -1, cool: 9, jolt: 0, soak: null, full: 0, alert: 0, path: [], raid: { t: 99, full: 1, scares: 0, gap: 0, phase: "circle", hx: x, hz: z } } as never; w.raiding = () => {}; w.flying = () => {}; return b; };

describe("사냥", () => {
  const FAR = ["fire", "dark", "frost", "volt", "knife", "ball"] as const;
  it.each(FAR)("하늘의 까마귀를 겨누면 %s 주문이 맞는다", (shot) => { const { w, p } = make(), b = beast(w, "crow", 20.5, 25, 4.4); (p.yaw = Math.PI), (p.far = 5), (p.foe = b.id); w.hurl(p, shot, { power: 12, reach: 8 } as never, shot === "ball"), run(w, 60); expect(b.gone).toBeGreaterThan(0), expect(w.loot.filter((l) => l.kind === "feather").length).toBe(2); });
  it("하늘의 까마귀를 화살과 던진 돌로도 잡는다", () => {
    const a = make(), b = beast(a.w, "crow", 20.5, 25, 4.4); a.w.arrows.push({ id: 1, who: 1, ...a.w.launch(a.p, Math.PI, 5, 1, b.id), t: 0, power: 16, push: 0.5, pass: 0, hit: [] } as never); run(a.w, 60); expect(b.gone).toBeGreaterThan(0);
    const c = make(), d = beast(c.w, "crow", 20.5, 24, 3.6), s = c.w.palm(c.p, "stone"); (c.p.hold = s.id), (s.by = 1), (c.p.yaw = Math.PI), (c.p.far = 4), (c.p.foe = d.id); c.w.fling(c.p, s), run(c.w, 60); expect(d.gone).toBeGreaterThan(0);
  });
  it("모든 동물이 잡히고 알맞은 전리품이 나온다", () => { for (const kind of ["goat", "crow", "gorani", "boar", "bear"] as const) { const { w } = make(), b = beast(w, kind, 25, 25); expect(CREATURES[kind].drops.length, kind).toBeGreaterThan(0); w.damage(b, 9999); expect(b.gone, kind).toBeGreaterThan(0), expect(w.loot.map((l) => l.kind).sort(), kind).toEqual([...CREATURES[kind].drops].sort()); } });
});
describe("통나무", () => {
  it("나무줄기(0.375칸)보다 굵지 않고, 누우면 길이대로 부딪힌다", () => {
    expect(KINDS.log.r * 2).toBeLessThan(0.46);
    const { w } = make(), a = w.build("log", 20, 25), at = (dx: number, dz: number) => { const c = w.build("stone", 20 + dx, 25 + dz); run(w, 5); const d = Math.hypot(c.x - 20 - dx, c.z - 25 - dz); c.gone = 1e9, (a.x = 20), (a.z = 25), (a.vx = a.vz = 0); return d; };
    // 앞(구르는 쪽)으로는 얇고, 옆으로는 길다
    (a.lying = true), (a.h = 0.4), (a.face = 0); expect(at(0, 0.6)).toBeLessThan(0.02), expect(at(0.6, 0)).toBeGreaterThan(0.02);
  });
});
describe("돌담 고치기", () => {
  const near = () => { const q = make(); (q.p.x = 20), (q.p.z = 37.9), (q.p.yaw = Math.PI); return q; };
  it("돌 18개로 틈을 막고, 모자라면 까닭을 말한다", () => {
    const { w, p } = near(); p.bag.stone = 5; const no = w.offers(p, "rebuild").list.find((o) => o.deed === "rebuild")!; expect([no.ok, no.note]).toEqual([false, "돌 18개가 필요하다. 지금 5개"]);
    p.bag.stone = 20; run(w, 120, (i) => ({ deed: i === 0 ? "rebuild" : null })); expect(p.bag.stone).toBe(20 - WALL * STONES), expect(w.openGaps()).toEqual([1]), expect(w.offers(p, "rebuild").list.some((o) => o.deed === "rebuild")).toBe(false);
    const n = make().w; n.load(JSON.parse(JSON.stringify(w.save()))); expect(n.openGaps()).toEqual([1]);
  });
  it("고친 틈으로는 오지 않는다. 모두 막히면 고라니는 오지 않고, 멧돼지는 들이받다 돌아가며, 세 번째에 무너진다", () => {
    const { w } = make(); w.mended = [WALL, 0]; for (let i = 0; i < 6; i++) expect(w.way("boar", i % 2)).toBe(1);
    w.mended = [WALL, WALL]; expect([w.tempting("gorani"), w.tempting("boar")]).toEqual([false, true]);
    const in0 = (k: Guest) => w.solid.filter((b) => b.kind === k && b.gone <= 0).length; w.arrive("boar", 0), expect([in0("boar"), w.wallLeft(0)]).toEqual([0, 2]); w.arrive("boar", 0), w.arrive("boar", 0); expect([in0("boar"), w.wallLeft(0)]).toEqual([1, 0]);
    w.mended = [WALL, WALL]; w.arrive("gorani", 0), expect(in0("gorani")).toBe(0);
  });
  it("안에 갇힌 동물은 열린 데로 나가거나 부수고 나간다", () => { for (const open of [true, false]) { const { w } = make(); w.arrive("boar", 0), run(w, 60); w.mended = [WALL, open ? 0 : WALL]; const b = w.solid.find((o) => o.kind === "boar")!; b.life!.raid!.leave = true; run(w, 60 * 30); expect(b.gone, String(open)).toBeGreaterThan(0), expect(w.wallLeft(0), String(open)).toBe(open ? WALL : 0); } });
});
describe("마나와 분류", () => {
  it("마나가 다 차는 데 1분쯤 걸린다", () => { expect(100 / MANA.flow).toBeGreaterThan(45), expect(100 / MANA.flow).toBeLessThan(90); });
  it("모든 물건과 연장에 분류가 있다", () => {
    for (const t of [...ALL, ...(Object.keys(HELD) as (keyof typeof HELD)[])]) { const l = tagsOf(t); expect(l.length, t).toBeGreaterThan(0), expect(l.length, t).toBeLessThan(5), expect(l.every((k) => k && k !== "undefined"), t).toBe(true); }
    expect(tagsOf("carrot")).toEqual(["작물", "뿌리채소", "구울 수 있음", "재료"].filter((k) => tagsOf("carrot").includes(k))), expect(tagsOf("seedCarrot")[0]).toBe("씨앗"), expect(tagsOf("feather")[0]).toBe("전리품"), expect(tagsOf("rail")[0]).toBe("설치물"), expect(tagsOf("sword")).toEqual(["무기", "직검", "한 손"]), expect(tagsOf("wand")[0]).toBe("촉매");
  });
});

describe("맴도는 까마귀", () => {
  for (const [way, least] of [["화살", 0.8], ["돌", 0.5], ["frost", 0.7], ["volt", 0.8]] as const) it(`${way}: 가리키면 대부분 맞는다`, () => {
    let hit = 0, n = 0;
    for (let s = 0; s < 40; s++) {
      const w = new World({ w: 50, h: 50, high: () => false, blocks: [], gaps: [], seasons: true } as never), p = w.join(1, 24, 31), T = () => w.tick(new Map([[1, { ...IDLE }]]));
      (w.flowing = false), (w.forced = "sun"), (w.seed = 1000 + s * 77), w.arrive("crow", 0), T();
      const all = w.solid.filter((o) => o.kind === "crow"), b = all[0];
      all.slice(1).forEach((o) => (o.gone = 1e9));
      Object.assign(b, { x: 24, z: 24, y: 2.9 }), Object.assign(b.life!.raid!, { hx: 24, hz: 26 });
      for (let i = 0; i < 40 + s * 7; i++) T();
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (b.life!.mood !== "fly" || b.gone > 0 || d > 7.5) continue;
      n++, (p.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z))), (p.far = d), (p.foe = b.id);
      if (way === "화살") w.arrows.push({ id: ++w.drops, who: 1, ...w.launch(p, p.yaw, d, 1, b.id), t: 0, power: 16, push: 0.5, pass: 0, hit: [] } as never);
      else if (way === "돌") { const q = w.palm(p, "stone"); (p.hold = q.id), (q.by = 1), w.fling(p, q); }
      else w.hurl(p, way, { power: 12, reach: 8.5 } as never);
      for (let i = 0; i < 80; i++) T();
      if (b.left < b.hp) hit++;
    }
    expect(n).toBeGreaterThan(10);
    expect(hit / n, `${hit}/${n}`).toBeGreaterThan(least);
  });
});

describe("73판 재검토에서 고친 것", () => {
  const field = (high = (_x: number, _z: number) => false) => { const w = new World({ w: 40, h: 40, high, blocks: [], gaps: [], seasons: true } as never); (w.flowing = false), (w.forced = "sun"); return w; };
  const T = (w: World, n: number) => { for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE }]))); };
  const crow = (w: World, x: number, z: number, y: number) => { w.arrive("crow", 0); const [b, ...rest] = w.solid.filter((o) => o.kind === "crow"); rest.forEach((o) => (o.gone = 1e9)); Object.assign(b, { x, z, y }); return b; };
  it("언덕에서 쏜 주문도 새를 향해 오른다", () => {
    const w = field((_x, z) => z > 20), p = w.join(1, 20, 22), b = crow(w, 20, 16.5, 3.6);
    (p.y = 1.5), (p.yaw = 0), (p.far = 5.5), (p.foe = b.id), w.hurl(p, "frost", { power: 12, reach: 8.5 } as never);
    expect(w.bolts[0].vy).toBeGreaterThan(0), expect(w.bolts[0].dip).toBeFalsy();
  });
  it("하늘에서 맞힌 번개와 서리는 아래 사람에게 내려오지 않는다", () => {
    for (const kind of ["volt", "frost"] as const) {
      const w = field(), p = w.join(1, 20, 24), q = w.join(2, 20, 20), b = crow(w, 20, 20, 3.2), hp = q.health;
      w.strikeAt({ id: 1, who: 1, kind, x: 20, y: 3.3, z: 20, vx: 0, vz: -9, vy: 2, left: 1, power: 10 } as never, b, false), T(w, 30);
      expect([kind, q.health >= hp, b.left < b.hp]).toEqual([kind, true, true]), expect(p.health).toBeGreaterThan(0);
    }
  });
  it("염소는 바로 맞은 화염구에 다치고, 저절로 고르는 기술에는 잡히지 않는다", () => {
    const w = field(), p = w.join(1, 20, 24), g = w.add("goat", 20, 20); g.life = born(20, 20, -1, 1e9, 0);
    T(w, 2), (p.yaw = 0), (p.foe = null), w.pickRound(p, 6), expect(p.round).toBeUndefined();
    const was = g.left; w.strikeAt({ id: 1, who: 1, kind: "ball", x: 20, y: 0.7, z: 20.3, vx: 0, vz: -9, left: 1, power: 20 } as never, g, false), expect(was - g.left).toBeGreaterThan(10);
  });
  it("오는 사이에 고친 틈은 두고 열린 틈으로 온다", () => {
    const { w } = make(); w.mended = [WALL, 0], w.arrive("boar", 0);
    const b = w.solid.find((o) => o.kind === "boar" && o.gone <= 0)!;
    expect(w.mended).toEqual([WALL, 0]), expect(b.life!.raid!.gap).toBe(1);
  });
  it("통나무는 옆으로 뻗은 만큼 떨어져 놓인다", () => {
    const w = field(), p = w.join(1, 20, 24); w.add("crate", 20.7, 22.8);
    expect(w.spotFor(p, KINDS.log, [20, 22.8]).ok).toBe(false);
  });
});
