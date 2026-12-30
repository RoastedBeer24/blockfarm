// 농장에 들어오는 야생동물 (docs/wildlife.md).
import { describe, expect, it } from "vitest";
import { aloft } from "../src/sim/fowl";
import { Pond } from "../src/sim/pond";
import type { Crop } from "../src/sim/items";
import { BREEDS, TOOLS } from "../src/sim/weapons";
import { type Body, IDLE, type Input, KINDS, World } from "../src/sim/world";
import { CHANCE, type Guest, GUESTS, guestOf } from "../src/sim/visits";

const box = (x0: number, z0: number, x1: number, z1: number) => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi: 99 });
const GAP = [{ x: 20, z: 38, dx: 0, dz: 1 }];
/** 남쪽 담에 틈이 하나 있는 농장. 밭은 (16..21, 18..20)에 있다. */
const farm = (crop: Crop = "carrot", grown = 0.6, n = 18) => {
  const w = new World({ w: 40, h: 44, high: () => false, blocks: [box(0, 39, 40, 39.6)], gaps: GAP, seasons: true, tillable: () => true } as never), p = w.join(1, 3, 3);
  (w.flowing = false), (w.forced = "sun"), (w.bed = { x: 2, z: 2 } as never), (w.called = 1);
  for (let i = 0; i < n; i++) { const b = w.addPlot(16.5 + (i % 6), 18.5 + Math.floor(i / 6)); w.raise(b, crop, grown); b.moist = true; }
  return { w, p };
};
const run = (w: World, s: number, f: (i: number) => Partial<Input> = () => ({}), each: () => void = () => {}) => { const out: World["events"] = []; for (let i = 0; i < s * 60; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) } as Input]])), out.push(...w.events), each(); return out; };
const of = (w: World, k: Guest) => w.solid.filter((b) => b.kind === k && b.gone <= 0), live = (w: World) => w.sown().length;
const come = (w: World, k: Guest) => (w.summon(k), (w.visit!.t = 0.4));
/** 그 네모의 둘레를 한 바퀴 두른다. */
const ring = (w: World, name: string, x0 = 14, z0 = 16, x1 = 24, z1 = 23) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) w.setTile(name, x + 0.5, z + 0.5); for (const t of w.tiles) w.link(t.x, t.z); };

describe("오는 날", () => {
  it("철마다의 확률대로 오고, 처음 한 주에는 까마귀만 온다", () => {
    const n = { crow: [0, 0, 0, 0], gorani: [0, 0, 0, 0], boar: [0, 0, 0, 0], bear: [0, 0, 0, 0] }, days = [0, 0, 0, 0];
    for (let luck = 1; luck < 120; luck++) for (let day = 8; day <= 336; day++) { const s = Math.floor((day - 1) / 28) % 4, g = guestOf(luck, day); days[s]++; if (g) n[g.kind][s]++; }
    for (const k of GUESTS) for (let s = 0; s < 4; s++) expect(Math.abs(n[k][s] / days[s] - CHANCE[k][s]), `${k} ${s}`).toBeLessThan(0.02);
    for (let luck = 1; luck < 300; luck++) for (let day = 1; day <= 7; day++) expect(["crow", undefined]).toContain(guestOf(luck, day)?.kind);
    expect(guestOf(77, 40)).toEqual(guestOf(77, 40));
  });
  it("어제 피해를 입었거나, 비가 오면 까마귀는 오지 않는다", () => { const { w } = farm(); expect(w.tempting("crow")).toBe(true); (w.spoiled = w.day - 1), expect(w.tempting("crow")).toBe(false); (w.spoiled = -9), (w.pouring = 1), expect(w.tempting("crow")).toBe(false); expect(farm("carrot", 0.6, 0).w.tempting("boar")).toBe(true); });
});
describe("까마귀", () => {
  it("한 마리가 한 포기씩 먹고 날아간다", () => { const { w } = farm("carrot", 1); come(w, "crow"); let low = 9, n = 0; run(w, 70, () => ({}), () => { for (const b of of(w, "crow")) (low = Math.min(low, b.y)), (n = Math.max(n, of(w, "crow").length)); }); expect(n).toBeGreaterThanOrEqual(2), expect(18 - live(w)).toBe(n), expect(low).toBe(0), expect(of(w, "crow").length).toBe(0), expect(w.tracks.some((t) => t.k === "crow")).toBe(true); });
  it("허수아비 둘레에는 내려앉지 않고, 허수아비가 타면 내려앉는다", () => { for (const burnt of [false, true]) { const { w } = farm("carrot", 1), s = w.setTile("scare", 19.5, 17.5); if (burnt) w.lose(s, "ash"); come(w, "crow"); const e = run(w, 70); expect(live(w) < 18, String(burnt)).toBe(burnt), expect(e.some((q) => q.type === "balk")).toBe(!burnt); } });
  it("다가가면 날아오른다", () => { const { w, p } = farm("carrot", 1); come(w, "crow"); run(w, 70, () => ({}), () => { const b = of(w, "crow").find((o) => o.life!.mood === "eat"); if (b) (p.x = b.x + 1), (p.z = b.z); }); expect(live(w)).toBe(18); });
});
describe("고라니", () => {
  it("나무 울타리를 뛰어넘어 잎을 뜯고 돌아간다. 작물은 없어지지 않고 덜 자란 데로 돌아간다", () => { const { w } = farm("cabbage"); ring(w, "rail"); come(w, "gorani"); const e = run(w, 120); expect(live(w)).toBe(18), expect(w.sown().filter((b) => b.grown! < 0.5).length).toBeGreaterThan(0), expect(e.some((q) => q.type === "vault")).toBe(true), expect(w.tiles.every((t) => t.gone <= 0)).toBe(true), expect(of(w, "gorani").length).toBe(0); });
  it("돌담 울타리는 넘지 못하고, 밤에는 등불 곁에 오지 않는다", () => {
    const a = farm("cabbage"); ring(a.w, "dike"); come(a.w, "gorani"); run(a.w, 120), expect(a.w.sown().every((b) => b.grown === 0.6)).toBe(true);
    const b = farm("cabbage"); b.w.clock = 1300; for (const x of [16.5, 20.5]) b.w.setTile("lamp", x, 17.5); come(b.w, "gorani"); run(b.w, 120), expect(b.w.sown().every((o) => o.grown === 0.6)).toBe(true);
  });
  it("사람을 보면 멈춰 서서 보다가 튀어 나간다. 부딪혀도 다치지 않는다", () => { const { w, p } = farm("cabbage"); come(w, "gorani"); const e = run(w, 60, () => ({}), () => { const b = of(w, "gorani")[0]; if (b && !aloft(b) && b.life!.mood === "walk") (p.x = b.x + 2.5), (p.z = b.z); }); expect(e.some((q) => q.type === "spook")).toBe(true), expect(p.health).toBe(100); });
});
describe("멧돼지와 곰", () => {
  it("멧돼지는 나무 울타리를 부수고 밭을 파헤친다. 돌담 울타리는 못 넘는다", () => {
    const a = farm(); ring(a.w, "rail"); come(a.w, "boar"); run(a.w, 140); expect(a.w.tiles.some((t) => t.gone > 0)).toBe(true), expect(18 - live(a.w)).toBeGreaterThan(0), expect(18 - live(a.w)).toBeLessThanOrEqual(3), expect(a.w.tracks.some((t) => t.k === "dirt")).toBe(true), expect(of(a.w, "boar").length).toBe(0);
    const b = farm(); ring(b.w, "dike"); come(b.w, "boar"); run(b.w, 120), expect(live(b.w)).toBe(18);
  });
  it("멀리 둔 먹이를 먼저 먹는다", () => { const { w } = farm(); for (let i = 0; i < 3; i++) w.loot.push({ id: ++w.drops, kind: "apple", x: 22 + i, y: 0, z: 34, vx: 0, vy: 0, vz: 0, t: 9 }); come(w, "boar"); run(w, 100), expect(live(w)).toBe(18), expect(w.loot.filter((l) => l.kind === "apple").length).toBe(0); });
  it("가까이 가면 예고하고 들이받는다. 크게 다치면 절뚝거리며 숲으로 달아난다", () => {
    const { w, p } = farm(); come(w, "boar"); run(w, 6); const b = of(w, "boar")[0]; Object.assign(p, { x: b.x + 1.8, z: b.z }); const e = run(w, 4); expect(e.some((q) => q.type === "warn")).toBe(true), expect(e.some((q) => q.type === "charge")).toBe(true), expect(p.health).toBeLessThan(100);
    Object.assign(p, { x: 3, z: 3 }), w.damage(b, b.left - 5), run(w, 1), expect(b.life!.raid!.leave).toBe(true), run(w, 60), expect(b.gone).toBeGreaterThan(0), expect(live(w)).toBe(18);
  });
  it("곰은 상자의 먹을 것을 뒤지고, 돌담 울타리도 넘고, 불 곁에는 오지 않는다", () => {
    const put = (w: World) => { const c = w.build("chest", 19.5, 25.5); c.store = { apple: 5, stone: 9 }; return c; };
    const a = farm(), c = put(a.w); ring(a.w, "dike", 14, 16, 24, 28); come(a.w, "bear"); run(a.w, 140); expect(c.store!.apple ?? 0).toBeLessThan(5), expect(c.store!.stone).toBe(9), expect(live(a.w)).toBe(18);
    const b = farm(), d = put(b.w), f = b.w.build("campfire", 21, 25.5); f.state.burn = 900; come(b.w, "bear"); run(b.w, 120), expect(d.store!.apple).toBe(5);
  });
  it("곰은 일어서서 겁을 주고, 물러서면 봐준다", () => { const { w, p } = farm(); come(w, "bear"); run(w, 6); const b = of(w, "bear")[0]; Object.assign(p, { x: b.x + 2.4, z: b.z }); const e = run(w, 5, () => ({ mx: 1, run: true })); expect(e.some((q) => q.type === "warn")).toBe(true), expect(p.health).toBe(100); });
});
describe("보지 못할 때", () => {
  const night = (setup: (w: World) => void, want: Guest) => { const { w } = farm(want === "gorani" ? "cabbage" : "carrot"); w.flowing = true; let day = 0, luck = 1; for (; luck < 9000 && !day; luck++) for (let d = 60; d < 84; d++) if (guestOf(luck, d)?.kind === want) { day = d; break; } (w.luck = luck - 1), (w.day = day), (w.called = 0), setup(w); w.dawn("sleep"); const e = w.events.find((q) => q.type === "dawn"); return { w, guest: e?.type === "dawn" ? e.guest : null }; };
  it("자는 동안 와서 많아야 세 포기를 잃고, 누가 왔는지 알린다. 흔적이 하루 남는다", () => { const { w, guest } = night(() => {}, "boar"); expect(guest?.kind).toBe("boar"); const n = guest!.lost.reduce((a, q) => a + q[1], 0); expect(n).toBeGreaterThan(0), expect(n).toBeLessThanOrEqual(3), expect(w.tracks.length).toBeGreaterThan(4); w.called = w.day; w.dawn("sleep"), expect(w.tracks.length).toBe(0); });
  it("막아 두었으면 잃지 않는다. 나무 울타리는 멧돼지를 막지 못한다", () => {
    expect(night((w) => ring(w, "dike"), "boar").guest!.lost).toEqual([]);
    const r = night((w) => ring(w, "rail"), "boar"); expect(r.guest!.lost.length).toBeGreaterThan(0), expect(r.guest!.broke).toBeGreaterThan(0), expect(r.w.tiles.filter((t) => t.gone > 0).length).toBe(r.guest!.broke);
    expect(night((w) => { for (const x of [16.5, 20.5]) w.setTile("lamp", x, 17.5); }, "gorani").guest!.lost).toEqual([]);
  });
  it("저장하고 불러와도 같은 날 두 번 오지 않고, 흔적이 남는다", () => { const { w } = farm(); (w.called = 5), w.mark(9, 9, 1, "boar"); const n = farm().w; n.load(JSON.parse(JSON.stringify(w.save()))); expect([n.called, n.tracks.length]).toEqual([5, 1]); });
  it("와 있는 동안 옮겨 적은 세상에서도 똑같이 움직인다", () => { const { w } = farm(); come(w, "boar"), run(w, 8); const n = farm().w; n.restoreAll(JSON.parse(JSON.stringify(w.snapshot(), (_, v) => (v === Infinity ? 1e99 : v)))); run(w, 20), run(n, 20); const at = (q: World) => of(q, "boar").map((b: Body) => [b.x, b.z, b.life!.mood]); expect(at(n)).toEqual(at(w)); });
});
describe("심은 것이 없는 농장", () => {
  it("바로 돌아가지 않고 두 시간 남짓 돌아다니다 나간다", () => {
    for (const kind of GUESTS) {
      const { w } = farm("carrot", 0.6, 0); come(w, kind);
      let far = 0, x = 0, z = 0, sat = 0;
      run(w, 90, () => ({}), () => { const b = of(w, kind)[0]; if (!b) return; if (x) far += Math.hypot(b.x - x, b.z - z); (x = b.x), (z = b.z); if (b.life!.mood === "eat") sat++; });
      expect(of(w, kind).length, `${kind} 90초`).toBeGreaterThan(0), expect(far, kind).toBeGreaterThan(12);
      if (kind === "crow") expect(sat).toBeGreaterThan(120);
      run(w, 100), expect(of(w, kind).length, `${kind} 끝`).toBe(0);
    }
  });
});
describe("곰과 맞서기", () => {
  /** 곰 앞 2.4칸에 서 있다가, 덮치기 시작하면 f대로 한다. 덮치기부터 다칠 때까지의 시간과 남은 체력. */
  const face = (f: (p: { x: number; z: number }) => void) => {
    const { w, p } = farm(); come(w, "bear"), run(w, 6);
    const b = of(w, "bear")[0]; Object.assign(p, { x: b.x + 2.4, z: b.z });
    let at = -1, hit = -1, close = 9;
    for (let i = 0; i < 60 * 4 && hit < 0; i++) { w.tick(new Map([[1, { ...IDLE }]])); if (at < 0 && b.life!.mood === "charge") (at = i), f(p); if (at >= 0 && p.health < 100) hit = i; close = Math.min(close, w.beside(b, p)); if (at >= 0 && i > at + 50) break; }
    return { at, wait: (hit - at) / 60, hit, health: p.health, close, r: b.r };
  };
  it("물러서지 않으면 앞발이 내려올 때 크게 다친다", () => { const q = face(() => {}); expect(q.hit).toBeGreaterThan(0), expect(q.wait).toBeGreaterThan(0.2), expect(q.health).toBeLessThan(75), expect(q.close).toBeGreaterThan(q.r + 0.25); });
  it("덮치기 시작한 뒤에도 옆으로 피하면 다치지 않는다", () => { const q = face((p) => { p.z += 3; }); expect(q.at).toBeGreaterThan(0), expect(q.health).toBe(100); });
});
describe("담의 틈", () => {
  it("돌아갈 때 빠르게 달려와도 틈 앞에서 오가지 않고 바로 나간다", () => {
    for (const kind of ["gorani", "boar", "bear"] as Guest[]) for (const [x, z] of [[20, 26], [10, 37.6], [31, 36], [20.2, 33]]) {
      const { w } = farm("carrot", 0.6, 0);
      w.arrive(kind, 0), run(w, 1);
      const list = of(w, kind);
      for (const b of list.slice(1)) b.gone = 1e9;
      const b = list[0], f = b.life!;
      (b.x = x), (b.z = z), (f.raid!.leave = true), (f.path = []), (f.mood = "idle"), (f.t = 9);
      run(w, 25), expect(b.gone, `${kind} ${x} ${z}`).toBeGreaterThan(0);
    }
  });
  it("틈 앞을 막아 두면 다른 틈으로 온다", () => {
    const { w } = farm("cabbage");
    w.gaps = [...GAP, { x: 36, z: 38, dx: 0, dz: 1 }];
    const b = w.build("chest", 20, 38, 0); (b.x = 20), (b.z = 38);
    for (const k of ["gorani", "boar"] as Guest[]) for (const first of [0, 1]) expect(w.way(k, first)).toBe(1);
  });
});

describe("검토에서 나온 것 (68판)", () => {
  it("틈을 넘거나 나는 동안 맞아도 공중에서 굳지 않는다", () => {
    for (const kind of GUESTS) {
      const { w } = farm("carrot", 0.6, 0); w.arrive(kind, 0), run(w, 0.3);
      const b = of(w, kind)[0]; expect(aloft(b), kind).toBe(true), (b.still = 0.2), run(w, 2);
      expect(b.still, kind).toBe(0), expect(kind === "crow" || b.life!.mood !== "vault", kind).toBe(true);
    }
  });
  it("못에 빠지면 스스로 나온다", () => {
    for (const kind of ["gorani", "boar", "bear"] as Guest[]) {
      const w = new World({ w: 40, h: 44, high: () => false, blocks: [box(0, 39, 40, 39.6)], gaps: GAP, seasons: true, pond: new Pond([{ x: 14, z: 16, r: 4 }]) } as never); w.join(1, 14, 23), (w.flowing = false), (w.forced = "sun"), (w.called = 1);
      w.arrive(kind, 0), run(w, 2); const b = of(w, kind)[0]; (b.x = 13), (b.z = 16), run(w, 15);
      expect(w.pond!.edge(b.x, b.z), kind).toBeGreaterThan(-0.1);
    }
  });
  it("누워 기다리는 사람은 덮치지 않는다", () => {
    for (const kind of ["boar", "bear"] as Guest[]) {
      const { w, p } = farm("carrot", 0.6, 0); w.join(2, 38, 3), come(w, kind), run(w, 4);
      const b = of(w, kind)[0]; Object.assign(p, { x: b.x + 1.8, z: b.z, bed: true }), run(w, 12), expect(p.health, kind).toBe(100);
    }
  });
  it("자는 동안의 곰도 상자의 먹을 것을 뒤진다", () => {
    let ate = 0;
    for (let luck = 1; luck < 4000 && !ate; luck++) {
      if (guestOf(luck, 60)?.kind !== "bear") continue;
      const { w } = farm("carrot", 0.6, 0), c = w.build("chest", 19.5, 25.5); (c.store = { apple: 5 }), (w.luck = luck), (w.day = 60), (w.called = 0);
      ate = w.nightly()?.food ?? 0;
    }
    expect(ate).toBeGreaterThan(0);
  });
  it("까마귀는 높은 건물 속이나 나무 밑에 내려앉지 않는다", () => {
    const w = new World({ w: 40, h: 40, high: () => false, blocks: [{ p: [[10, 10], [20, 10], [20, 20], [10, 20]], lo: 0, hi: 5 }] } as never); w.join(1, 3, 3);
    expect([w.lofty(15, 15), w.lofty(30, 30)]).toEqual([true, false]);
  });
});

describe("잡기와 전리품 (69판)", () => {
  const E = -Math.PI / 2;
  const near = (k: Guest, d: number, lock = true) => { const { w, p } = farm("carrot", 0.6, 0); w.arrive(k, 0); const [b, ...rest] = of(w, k); rest.forEach((o) => (o.gone = 1e9)); Object.assign(p, { x: 10, z: 10, yaw: E }), Object.assign(b, { x: 10 + d, z: 10, y: 0, vx: 0, vz: 0 }), Object.assign(b.life!, { mood: "idle", t: 0, wait: 99, cool: 9 }); if (lock) p.foe = b.id; return { w, p, b }; };
  const hurl = (w: World, item: "stone" | "fiber" | "carrot") => { const p = w.me; p.bag[item] = 1; const o = w.palm(p, item); (o.by = 1), (p.hold = o.id), w.fling(p, o); };
  it("쓰러뜨리면 저마다 알맞은 것이 나온다", () => {
    const want: Record<Guest, string[]> = { crow: ["feather"], gorani: ["fang", "hide", "meat"], boar: ["hide", "meat", "tusk"], bear: ["claw", "meat", "pelt"] };
    for (const k of GUESTS) { const { w, b } = near(k, 3); w.damage(b, 999); expect(b.gone).toBeGreaterThan(0), expect([...new Set(w.loot.map((l) => l.kind))].sort(), k).toEqual(want[k]); }
  });
  it("불에 타 쓰러진 것의 고기는 익어 있다", () => { const { w, b } = near("boar", 3); (b.state.burn = 9), w.damage(b, 999); expect(w.loot.some((l) => l.kind === "steak")).toBe(true), expect(w.loot.some((l) => l.kind === "meat")).toBe(false); });
  it("담 밖으로 넘다 쓰러져도 전리품은 안쪽에 떨어진다", () => { const { w, b } = near("boar", 3); (b.x = 20), (b.z = 41.2), (b.life!.mood = "vault"), w.damage(b, 999); expect(w.loot.every((l) => l.z <= 38)).toBe(true); });
  it("돌을 던지면 어느 거리에서나 몸에 맞고 다친다. 섬유와 당근은 아프지 않다", () => {
    for (const k of GUESTS) for (const d of k === "crow" ? [4, 6, 8] : [2.6, 4, 6, 8]) {
      const { w, p, b } = near(k, d), was = b.left; (p.far = d), hurl(w, "stone"), run(w, 1.2); expect(b.gone > 0 || was - b.left >= 3, `${k} ${d}`).toBe(true);
      const q = near(k, d), full = q.b.left; (q.p.far = d), hurl(q.w, "carrot"), run(q.w, 1.2); expect(q.b.left, `${k} ${d} 당근`).toBe(full);
    }
  });
  it("생물이 아니라 땅을 가리키면 그 땅에 떨어진다", () => {
    const { w, p, b } = near("bear", 6, false), was = b.left; (p.far = 4), hurl(w, "carrot"), run(w, 1.5);
    const l = w.loot.find((o) => o.kind === "carrot")!; expect(Math.abs(l.x - 14)).toBeLessThan(1.2), expect(b.left).toBe(was);
  });
  it("미리 보이는 길은 겨눈 생물에서 끝난다", () => {
    const { w, p, b } = near("bear", 6); p.bag.stone = 1; const o = w.palm(p, "stone"); (o.by = 1), (p.hold = o.id);
    const end = w.preview(p, E, 6, b.id).path.at(-1)!; expect(Math.hypot(end[0] - b.x, end[2] - b.z)).toBeLessThan(1.3);
  });
  it("새것을 던지면 앞서 던진 낡은 것의 흠이 옮지 않는다", () => {
    const { w, p } = near("bear", 14, false); p.bag.rail = 2; p.worn.rail = [[20, 0]];
    for (let k = 0; k < 2; k++) { const o = w.palm(p, "rail"); (o.by = 1), (p.hold = o.id), (p.far = 3), w.fling(p, o), run(w, 2); }
    expect(w.loot.filter((l) => l.kind === "rail").map((l) => l.old?.[0] ?? 0).sort()).toEqual([0, 20]);
  });
  it("모든 무기가 고라니와 멧돼지와 곰을 다치게 한다", () => {
    for (const k of ["gorani", "boar", "bear"] as Guest[]) TOOLS.forEach((_, wield) => {
      const { w, p, b } = near(k, 1.3 + KINDS[k].r), was = b.left; w.giveArms(), (p.bag.arrow = 9);
      run(w, 1.6, (i) => ({ wield, aim: E, use: i === 3, far: 2, ...(BREEDS[TOOLS[wield].breed!]?.name === "활" && { use: i > 2 && i < 60 }) }));
      expect(b.gone > 0 || b.left < was, `${k} ${TOOLS[wield].name}`).toBe(true);
    });
  });
});
