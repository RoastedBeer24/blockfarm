import { describe, expect, it } from "vitest";
import { LOOSE } from "../src/sim/hoist";
import { ALL, type Item, ITEM } from "../src/sim/items";
import { type Body, IDLE, type Input, KINDS, nameOf, World, yawOf } from "../src/sim/world";

const E = yawOf(1, 0);
const make = (str = 10) => {
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [] }), p = w.join(1, 15, 15);
  (p.yaw = E), (p.stats = { ...p.stats, str }), (w.flowing = false);
  for (const k of ALL) p.bag[k] = 0;
  return { w, p };
};
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => { for (let n = 0; n < s * 60; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])); };
const once = (q: Partial<Input>) => (n: number) => (n === 1 ? q : {});
const SIZE: Record<string, [Body["mat"], number, number]> = { branch: ["wood", 12, 0.24], "stone-0": ["stone", 26, 0.35], "stone-1": ["stone", 26, 0.35], rock: ["stone", 90, 0.66], bush: ["leaf", 1, 0.8], sign: ["wood", 34, 1.5], mailbox: ["wood", 34, 1.27], bin: ["wood", 80, 0.66] };
const plant = (w: World, name: string, x = 15.85, size = 1) => w.addFixture(x, 15, 0, 0.35, SIZE[name][2], SIZE[name][0], SIZE[name][1], { name, size, turn: 0.7, blocks: [], once: true });

describe("들기", () => {
  it("땅에 놓인 것은 힘만 닿으면 모두 들린다. 옛 자리는 비고, 같은 것이 하나만 있다", () => {
    for (const name of Object.keys(LOOSE)) {
      const { w, p } = make(20), b = plant(w, name);
      run(w, 1.6, once({ grab: true }));
      const o = w.bodies[p.hold];
      expect(o && nameOf(o), name).toBe(name);
      expect(b.gone, name).toBeGreaterThan(1e8);
      expect(o.turn).toBe(0.7);
      run(w, 0.5, once({ grab: true }));
      expect([p.hold, o.gone, o.by], name).toEqual([-1, 0, 0]);
      expect(w.solid.filter((q) => q.gone <= 0).length).toBe(1);
      for (let i = 0; i < 9; i++) w.dawn("sleep");
      expect(b.gone, name).toBeGreaterThan(1e8);
    }
  });
  it("근력 10이면 나뭇가지와 돌을 들고, 바위는 크기와 근력이 정한다. 모자라면 끈다", () => {
    const how = (name: string, size: number, str: number) => { const { w, p } = make(str), b = plant(w, name, 15.85, size); return w.grasp(p, b); };
    expect([how("branch", 1, 8), how("stone-0", 1.2, 8)]).toEqual(["lift", "lift"]);
    expect([how("rock", 0.85, 10), how("rock", 0.85, 12), how("rock", 1.15, 12), how("rock", 1.15, 20)]).toEqual(["haul", "lift", "haul", "haul"]);
    expect([how("rock", 1, 17), how("bush", 1, 10), how("sign", 1, 8), how("sign", 1, 10)]).toEqual(["lift", "pull", "", "pull"]);
    const { w, p } = make(10);
    p.stats.str = 3;
    plant(w, "rock");
    let heavy = false;
    run(w, 0.3, (n) => ((heavy ||= w.events.some((e) => e.type === "heavy")), once({ grab: true })(n)));
    expect([heavy, p.hold, !!p.tow]).toEqual([true, -1, false]);
  });
  it("집이나 나무, 타고 있는 것은 손댈 수 없다", () => {
    const { w, p } = make(20);
    for (const name of ["house", "tree-0", "reed", "weed-0"]) expect(w.grasp(p, w.addFixture(15.8, 15, 0, 0.4, 1, "wood", 40, { name, blocks: [] })), name).toBe("");
    const b = plant(w, "branch");
    b.state.burn = 5;
    expect(w.grasp(p, b)).toBe("");
    const f = w.build("campfire", 14, 15);
    expect(w.grasp(p, f)).toBe("lift"), (f.state.burn = 60), expect(w.grasp(p, f)).toBe("");
  });
  it("끌면 따라오고, 놓으면 멈추고, 구르거나 뛰면 놓친다", () => {
    const { w, p } = make(10), b = plant(w, "rock");
    run(w, 0.3, once({ grab: true }));
    const o = w.bodies[p.tow!.id], x0 = o.x;
    expect(b.gone).toBeGreaterThan(1e8);
    run(w, 3, () => ({ mx: -1 }));
    expect(x0 - o.x).toBeGreaterThan(0.8);
    expect(Math.hypot(o.x - p.x, o.z - p.z)).toBeLessThan(1.4);
    run(w, 0.3, once({ grab: true }));
    const at = o.x;
    expect(p.tow).toBeNull();
    run(w, 1, () => ({ mx: -1 }));
    expect(Math.abs(o.x - at)).toBeLessThan(0.1);
    (p.x = o.x - 1), (p.yaw = E), run(w, 0.3, once({ grab: true })), expect(p.tow).toBeTruthy();
    run(w, 0.4, once({ jump: true })), expect(p.tow).toBeNull();
  });
  it("끌고 다녀도 다른 물건과 벽을 파고들지 않는다", () => {
    const wall = { p: [[12, 5], [13, 5], [13, 25], [12, 25]] as [number, number][], lo: 0, hi: 2 }, w = new World({ w: 40, h: 40, high: () => false, blocks: [wall] }), p = w.join(1, 20, 15);
    p.stats = { ...p.stats, str: 10 };
    const rock = w.build("rock", 21, 15, 0, undefined, { size: 1.1 });
    for (const [x, z] of [[17, 14], [16, 16], [18, 13], [22, 17]]) w.build("crate", x, z);
    w.build("campfire", 19, 18);
    let worst = 0;
    for (let n = 0; n < 60 * 30; n++) {
      if (!p.tow && n % 40 === 0) (p.x = rock.x + (n % 80 ? 1.1 : -1.1)), (p.z = rock.z), (p.yaw = yawOf(rock.x - p.x, 0)), w.clear(p);
      const a = Math.floor(n / 90) * 2.1;
      w.tick(new Map([[1, { ...IDLE, grab: !p.tow && n % 40 === 0, mx: Math.cos(a) + (17 - p.x) * 0.1, mz: Math.sin(a) + (15 - p.z) * 0.1 }]]));
      const live = w.solid.filter((q) => q.gone <= 0 && !q.by);
      for (const q of live) for (const o of live) if (o.id > q.id && o.y < q.y + q.h - 0.1 && q.y < o.y + o.h - 0.1) worst = Math.max(worst, o.r + q.r - Math.hypot(o.x - q.x, o.z - q.z));
      if (rock.x < 13) worst = 9;
    }
    expect(worst).toBeLessThan(0.12);
  });
  it("둘이 잡으면 힘을 더해 들려 간다", () => {
    const { w, p } = make(12), q = w.join(2, 17, 15), o = w.build("rock", 16, 15, 0, undefined, { size: 1.05 });
    (q.yaw = yawOf(-1, 0)), (q.stats = { ...q.stats, str: 12 });
    const both = (n: number, f: (i: number) => Partial<Input>) => { for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) }], [2, { ...IDLE, ...f(i) }]])); };
    both(20, (i) => ({ grab: i === 1 }));
    expect([p.tow?.id, q.tow?.id]).toEqual([o.id, o.id]);
    both(120, () => ({ mz: 1 }));
    expect(o.y).toBeGreaterThan(0.2), expect(o.z).toBeGreaterThan(17);
    both(30, (i) => ({ grab: i === 1 })), both(30, () => ({}));
    expect(o.y).toBeLessThan(0.02);
  });
  it("쓰러진 친구를 끌고 간다", () => {
    const { w, p } = make(), q = w.join(2, 16, 15);
    (q.down = true), (q.health = 0);
    const step = (n: number, f: (i: number) => Partial<Input>) => { for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) }], [2, { ...IDLE }]])); };
    step(10, (i) => ({ grab: i === 1 })), step(180, () => ({ mx: -1 }));
    expect(q.x).toBeLessThan(13), expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(1.3);
  });
  it("힘에 부치는 것은 숨이 차면 내려놓는다", () => {
    const { w, p } = make(10), o = w.build("bench", 15.95, 15);
    run(w, 0.4, once({ grab: true })), expect(p.hold).toBe(o.id);
    run(w, 20), expect(p.hold).toBe(-1), expect(o.y).toBeLessThan(0.1);
  });
  it("내려치면 무거울수록 세고, 손에 든 것은 그대로다", () => {
    const hurt = (kind: "stone" | "rock") => {
      const { w, p } = make(20), b = w.build(kind, 15.9, 15), t = w.build("bench", 16.6, 15);
      run(w, 0.4, once({ grab: true })), expect(p.hold).toBe(b.id);
      run(w, 1, once({ shove: true, aim: E }));
      expect(p.hold).toBe(b.id);
      return t.hp - t.left;
    };
    expect(hurt("stone")).toBeGreaterThan(5), expect(hurt("rock")).toBeGreaterThan(hurt("stone") * 1.5);
  });
  it("나뭇가지로 불을 치면 끝에 불이 붙고, 그것으로 다른 것에 불을 옮긴다", () => {
    const { w, p } = make(), f = w.build("campfire", 16.1, 15), b = w.build("branch", 15, 15, 0, undefined, { form: "branch" });
    (f.state.burn = 200), (p.hold = b.id), (b.by = 1);
    run(w, 1, once({ shove: true, aim: E }));
    expect(b.state.burn).toBeGreaterThan(3);
  });
  it("물이 든 그릇으로 내려치면 쏟아지고, 언 그릇은 쏟아지지도 부어지지도 않는다", () => {
    for (const ice of [0, 30]) {
      const { w, p } = make(), b = w.build("pail", 15.8, 15);
      w.fillTo(b, 6, "water"), (b.state.ice = ice), run(w, 0.4, once({ grab: true })), expect(p.hold).toBe(b.id);
      run(w, 1.2, once({ use: true, pour: true, aim: E, far: 1.5 })), expect(b.fill!.kg > 5.9, `붓기 ${ice}`).toBe(ice > 0), expect(p.hold).toBe(b.id);
      w.fillTo(b, 6, "water"), run(w, 1, once({ shove: true, aim: E })), expect(b.fill!.kg > 5.9, `내려치기 ${ice}`).toBe(ice > 0);
    }
  });
  it("가리킨 자리에 놓고, 돌 위에 돌을 쌓는다", () => {
    const { w, p } = make(12), a = w.build("stone", 15.8, 15);
    run(w, 0.4, once({ grab: true })), run(w, 0.5, once({ grab: true, at: [15, 16.2] }));
    expect([+a.x.toFixed(1), +a.z.toFixed(1)]).toEqual([15, 16.2]);
    const b = w.build("stone", 15.8, 15);
    (p.yaw = E), run(w, 0.4, once({ grab: true })), run(w, 0.8, once({ grab: true, at: [15, 16.2] }));
    expect(b.y).toBeCloseTo(a.h, 1);
  });
  it("가방의 작은 물건을 쥐고 던지면 떨어진 자리에서 주울 수 있고, 수가 그대로다", () => {
    for (const k of ["stone", "carrot", "stick", "seedCarrot"] as Item[]) {
      const { w, p } = make();
      p.bag[k] = 3;
      run(w, 0.4, (n) => ({ item: k, grab: n === 1 }));
      expect([p.bag[k], w.bodies[p.hold]?.form], k).toEqual([2, k]);
      run(w, 3, once({ use: true, aim: E, far: 6 }));
      expect(p.hold).toBe(-1);
      expect(w.loot.map((l) => l.kind), k).toEqual([k]);
      expect(w.loot[0].x - 15).toBeGreaterThan(3);
      (p.x = w.loot[0].x + 3), run(w, 0.3), (p.x = w.loot[0].x), run(w, 1);
      expect(p.bag[k], k).toBe(3);
      expect(w.solid.filter((q) => q.kind === "bit" && q.gone <= 0).length).toBe(0);
    }
  });
  it("쥔 것을 도로 가방에 넣고, 나뭇가지와 돌도 가방에 넣는다", () => {
    const { w, p } = make();
    p.bag.carrot = 1;
    run(w, 0.4, (n) => ({ item: "carrot", grab: n === 1 })), run(w, 0.6, once({ deed: "stow" }));
    expect([p.hold, p.bag.carrot]).toEqual([-1, 1]);
    for (const [name, k] of [["branch", "stick"], ["stone-1", "stone"]] as const) {
      (p.yaw = E), plant(w, name), run(w, 0.4, once({ grab: true })), expect(p.hold).toBeGreaterThanOrEqual(0);
      run(w, 0.6, once({ deed: "stow" })), expect(p.bag[k], name).toBe(1);
    }
  });
  it("저장하고 불러와도, 통째로 옮겨 적어도 옮긴 것이 그 자리에 그대로다", () => {
    const set = () => { const { w } = make(20); plant(w, "rock", 25, 0.9), plant(w, "sign", 28), plant(w, "stone-1", 31); return w; };
    const w = set(), p = w.me;
    for (const x of [25, 28, 31]) (p.x = x - 0.95), (p.z = 15), (p.yaw = E), run(w, 1.5, once({ grab: true })), run(w, 0.5, once({ grab: true, at: [p.x, 16.3] })), expect(p.hold).toBe(-1);
    const look = (v: World) => v.solid.filter((q) => q.gone <= 0).map((q) => [q.kind, q.form ?? "", +q.x.toFixed(2), +q.z.toFixed(2), +q.r.toFixed(3), +q.mass.toFixed(2), q.turn]);
    expect(look(w).length).toBe(3);
    const v = set();
    v.load(JSON.parse(JSON.stringify(w.save())));
    expect(look(v)).toEqual(look(w)), expect(v.rooted().every((q) => q.gone > 1e8)).toBe(true);
    const u = set();
    u.restoreAll(w.snapshot()), expect(u.print()).toBe(w.print());
  });
  it("팻말이나 우편함은 부서져도 다음 날 놓았던 자리로 돌아온다", () => {
    const { w, p } = make(20);
    plant(w, "mailbox"), run(w, 1.6, once({ grab: true })), run(w, 0.5, once({ grab: true, at: [15, 16.3] }));
    const o = w.solid.find((q) => q.kind === "mailbox")!, at = [o.x, o.z];
    expect(w.targets(p).some((q) => q.target === o && q.list.some((k) => k.deed === "read"))).toBe(true);
    w.lose(o, "broke");
    const v = make().w;
    v.load(JSON.parse(JSON.stringify(w.save()))), expect(v.solid.some((q) => q.kind === "mailbox" && q.gone <= 0)).toBe(true);
    w.dawn("sleep"), expect(o.gone).toBe(0), expect([o.x, o.z]).toEqual(at);
  });
  it("큰 작물은 덩어리째 들고, 쪼개면 낱개로 나온다", () => {
    const { w, p } = make(20), b = w.addPlot(16.5, 15.5);
    w.raise(b, "pumpkin", 1), (b.giant = true), (p.z = 15.5), (p.x = 15.5);
    run(w, 0.5, once({ grab: true }));
    const o = w.bodies[p.hold];
    expect([o?.kind, o?.form, b.gone > 0]).toEqual(["giant", "pumpkin", true]);
    run(w, 0.5, once({ grab: true })), (p.x = 5), w.lose(o, "cut");
    expect(w.loot.reduce((a, l) => a + (l.kind === "pumpkin" ? l.n ?? 1 : 0), 0)).toBeGreaterThanOrEqual(12);
    expect(KINDS.giant.mass).toBeGreaterThan(40), expect(ITEM.pumpkin).toBeTruthy();
  });
});
