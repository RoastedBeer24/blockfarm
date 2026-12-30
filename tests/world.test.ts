import type { Block } from "../src/sim/shape";
import { describe, expect, it } from "vitest";
import { shoveFar, throwFar } from "../src/sim/matter";
import { weigh } from "../src/sim/liquid";
import { type Body, IDLE, type Input, type Kind, KINDS, RULES, safe, TICK, World, yawOf } from "../src/sim/world";

const make = (blocks: ConstructorParameters<typeof World>[0]["blocks"] = [], high = (_x: number, _z: number) => false) => new World({ w: 30, h: 30, high, blocks });
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})) => {
  const seen: World["events"] = [];
  for (let n = 0; n < Math.round(s / TICK); n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), seen.push(...w.events);
  return seen;
};
const E = yawOf(1, 0);
const hits = (e: World["events"]) => e.flatMap((q) => (q.type === "hit" ? [[q.kind, q.amount, q.fire]] : []));
const box = (x: number, z: number, w: number, d: number, hi: number) => ({ p: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]] as [number, number][], lo: 0, hi });

describe("움직임", () => {
  it("달리기는 스태미나를 쓰지 않는다", () => {
    const w = make(), p = w.join(1, 3, 15);
    run(w, 3, () => ({ mx: 1, run: true }));
    expect(p.x - 3).toBeGreaterThan(RULES.run * 3 - 0.6);
    expect(p.stamina).toBe(RULES.stamina);
  });
  it("비스듬히 가도 같은 빠르기다", () => {
    const w = make(), p = w.join(1, 15, 15);
    run(w, 1, () => ({ mx: 1, mz: 1 }));
    expect(p.speed).toBeCloseTo(RULES.walk, 1);
  });
  it("구르기는 정한 거리만큼 가고 가운데에만 무적이다", () => {
    const w = make(), p = w.join(1, 15, 15), marks: boolean[] = [];
    for (let n = 0; n < 45; n++) w.tick(new Map([[1, { ...IDLE, mx: n < 2 ? 1 : 0, roll: n === 1 }]])), marks.push(safe(p));
    expect(p.x - 15).toBeCloseTo(RULES.roll.far, 0);
    expect(marks.filter(Boolean).length * TICK).toBeCloseTo(0.25, 1);
  });
  it("벽을 뚫지 않는다. 뛰어도 구르며 부딪혀도", () => {
    const w = make([box(16, 0, 1, 30, 2)]), p = w.join(1, 15, 15);
    let worst = 0;
    run(w, 12, (n) => ((worst = Math.max(worst, p.x)), { mx: 1, mz: Math.sin(n / 40), run: true, roll: n % 50 === 0, jump: n % 73 === 0, use: n % 31 === 0 }));
    expect(worst).toBeLessThanOrEqual(16 - RULES.head + 1e-3);
  });
});
describe("점프", () => {
  it("한 칸 남짓 뛰고 제자리에 내린다", () => {
    const w = make(), p = w.join(1, 15, 15);
    let top = 0, air = 0;
    run(w, 1.2, (n) => ((top = Math.max(top, p.y)), p.air && air++, { jump: n === 0 }));
    expect(top).toBeGreaterThan(1);
    expect(top).toBeLessThan(1.3);
    expect(air * TICK).toBeCloseTo(0.62, 1);
    expect(p.y).toBe(0);
  });
  it("울타리를 넘고 상자 위에 선다", () => {
    const w = make([box(16.5, 0, 0.2, 30, 0.88)]), p = w.join(1, 15, 15);
    run(w, 1, () => ({ mx: 1 }));
    expect(p.x).toBeLessThan(16.5);
    run(w, 1, (n) => ({ mx: 1, jump: n === 0 }));
    expect(p.x).toBeGreaterThan(17);
    const q = make([box(16, 14, 2, 2, 0.8)]), r = q.join(1, 15, 15);
    run(q, 0.62, (n) => ({ mx: 1, jump: n === 0 }));
    run(q, 0.5);
    expect(r.y).toBeCloseTo(0.8);
  });
  it("낮은 데서 곧바로 높은 땅에 오르지는 못한다", () => {
    const w = make([], (x) => x >= 17), p = w.join(1, 15, 15);
    run(w, 4, (n) => ({ mx: 1, run: true, jump: n % 60 === 0 }));
    expect(p.x).toBeLessThan(17);
  });
  it("공중에서 베고, 이어서 내리꽂는다", () => {
    const w = make(), p = w.join(1, 15, 15);
    w.add("dummy", 15.9, 15);
    const e = run(w, 2, (n) => ({ jump: n === 0, use: n === 8 || n === 28, aim: E }));
    expect(e.flatMap((q) => (q.type === "swing" ? [q.move.clip] : []))).toEqual(["air", "plunge"]);
    expect(e.some((q) => q.type === "slam")).toBe(true);
    expect(hits(e).map((q) => q[0])).toEqual(["slash", "pierce"]);
    expect(p.y).toBe(0);
  });
});
describe("롱소드", () => {
  it("참격, 참격, 관통으로 이어지고 저항대로 들어간다", () => {
    const w = make();
    w.join(1, 15, 15);
    w.add("dummy", 16.2, 15);
    expect(hits(run(w, 3, (n) => ({ use: n < 100, aim: E }))).slice(0, 3)).toEqual([["slash", 10, 0], ["slash", 10, 0], ["pierce", 11, 0]]);
  });
  it("등 뒤는 맞지 않고, 한 번 휘둘러 한 번만 맞는다", () => {
    const w = make();
    w.join(1, 15, 15);
    w.add("dummy", 13.8, 15);
    expect(hits(run(w, 1.4, (n) => ({ use: n === 0, aim: E })))).toHaveLength(0);
    expect(hits(run(w, 1.4, (n) => ({ use: n === 0, aim: yawOf(-1, 0) })))).toHaveLength(1);
  });
});
describe("무게와 힘", () => {
  const shoved = (kind: Kind) => {
    const w = make(), p = w.join(1, 15, 15), b = w.add(kind, 15.9, 15), x = b.x;
    p.yaw = E;
    run(w, 3, (n) => ({ shove: n === 0, aim: E }));
    return b.x - x;
  };
  it("밀치는 거리는 근력과 무게를 따른다", () => {
    expect(shoved("jar")).toBeCloseTo(4, 0);
    // 세워 둔 통은 넘어져 구르므로 미끄러지는 거리보다 멀리 간다
    expect(shoved("barrel")).toBeGreaterThan(shoveFar(10, 20) + 1);
    expect(shoved("boulder")).toBeCloseTo(1, 0);
  });
  it("들 수 없는 것은 들지 못한다", () => {
    const w = make(), p = w.join(1, 15, 15);
    p.yaw = E;
    w.add("boulder", 15.8, 15).mass = 130;
    expect(run(w, 0.5, (n) => ({ grab: n === 0 })).some((e) => e.type === "heavy")).toBe(true);
    expect(p.hold).toBe(-1);
  });
  it("던진 것은 무게만큼 덜 날아가고, 맞으면 타격을 준다", () => {
    const w = make(), p = w.join(1, 15, 15), b = w.add("barrel", 15.7, 15);
    p.yaw = E;
    let land = 0;
    run(w, 2, (n) => (b.y > 0.05 && !b.by && (land = b.x), { grab: n === 0, use: n === 30, aim: E }));
    expect(land - 15).toBeGreaterThan(throwFar(10, 20) - 0.4);
    expect(land - 15).toBeLessThan(throwFar(10, 20) + 0.9);
    const q = make(), r = q.join(1, 15, 15);
    r.yaw = E;
    q.add("jar", 15.6, 15);
    q.add("dummy", 19, 15);
    const e = run(q, 2, (n) => ({ grab: n === 0, use: n === 30, aim: E }));
    expect(hits(e)[0][0]).toBe("blunt");
    expect(e.some((x) => x.type === "broke")).toBe(true);
  });
});
describe("불과 물", () => {
  const heated = () => {
    const w = make(), p = w.join(1, 15, 15);
    w.add("campfire", 13.6, 15);
    run(w, 1.8, () => ({ heat: true }));
    return { w, p };
  };
  it("검을 불에 대면 달궈지고 화염 피해가 붙는다", () => {
    const { w, p } = heated();
    expect(p.blade.hot).toBeGreaterThan(19);
    w.add("dummy", 16.2, 15);
    expect(hits(run(w, 1, (n) => ({ use: n === 0, aim: E })))[0]).toEqual(["slash", 10, 3]);
    run(w, 21);
    expect(p.blade.hot).toBe(0);
  });
  it("달궈진 검은 짚에 불을 붙이고, 물은 불을 끄고 검을 식힌다", () => {
    const { w, p } = heated(), d = w.add("dummy", 16.2, 15);
    run(w, 2.2, (n) => ({ use: n < 90, aim: E }));
    expect(d.state.burn).toBeGreaterThan(0);
    const t = w.add("water", 15.8, 16.1);
    t.left = 1;
    const e = run(w, 1.2, (n) => ({ use: n === 0, aim: yawOf(0.6, 1) }));
    expect(e.some((q) => q.type === "splash")).toBe(true);
    expect(e.some((q) => q.type === "change" && q.what === "blade" && q.change === "hiss")).toBe(true);
    expect(d.state.burn).toBe(0);
    expect(p.blade.hot).toBe(0);
  });
  it("풀의 불은 이웃으로 번지고, 떨어져 있으면 번지지 않는다", () => {
    const w = make();
    w.join(1, 3, 3);
    const row = [0, 1, 2, 3, 4].map((i) => w.add("grass", 15 + i * 0.6, 15)), far = w.add("grass", 24, 15);
    w.add("torch", 14.8, 15);
    const e = run(w, 14);
    expect(e.filter((q) => q.type === "ash").map((q) => q.type === "ash" && q.target)).toEqual(row.map((b) => b.id));
    expect(far.gone).toBe(0);
  });
  it("젖은 풀에는 불이 붙지 않는다", () => {
    const w = make(), g: Body[] = [w.add("grass", 15, 15)];
    w.join(1, 3, 3);
    w.puddles.push({ id: 1, x: 15, z: 15, r: 1.5, t: 60 });
    w.add("torch", 14.8, 15);
    run(w, 5);
    expect(g[0].gone).toBe(0);
    expect(g[0].state.burn).toBe(0);
  });
  it("몸에 붙은 불은 굴러서 끈다", () => {
    const w = make(), p = w.join(1, 15, 15);
    p.state.burn = 4;
    run(w, 0.5);
    expect(p.health).toBeLessThan(99);
    run(w, 0.3, (n) => ({ roll: n === 0 }));
    expect(p.state.burn).toBe(0);
  });
});
describe("겹치지 않는다", () => {
  it("높은 것은 머리 굵기로, 낮은 것은 몸 굵기로 막는다", () => {
    const stop = (hi: number) => { const w = make([box(16, 0, 1, 30, hi)]), p = w.join(1, 15, 15); run(w, 2, () => ({ mx: 1 })); return 16 - p.x; };
    expect(stop(0.8)).toBeCloseTo(RULES.radius, 2);
    expect(stop(2)).toBeCloseTo(RULES.head, 2);
  });
  it("머리에 걸리는 가로대는 막고, 키보다 높은 것은 밑으로 지나간다", () => {
    const pass = (lo: number) => { const w = make([{ ...box(16, 0, 0.3, 30, 3), lo }]), p = w.join(1, 15, 15); run(w, 2, () => ({ mx: 1 })); return p.x > 17; };
    expect(pass(1.4)).toBe(false);
    expect(pass(2)).toBe(true);
  });
  it("뛰어오르다 천장에 닿으면 멈춘다", () => {
    const w = make([{ ...box(10, 10, 10, 10, 3), lo: 2.2 }]), p = w.join(1, 15, 15);
    let top = 0;
    run(w, 1, (n) => ((top = Math.max(top, p.y)), { jump: n === 0 }));
    expect(top).toBeLessThanOrEqual(2.2 - RULES.tall + 0.01);
  });
  it("덤불 속에서는 느려진다", () => {
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [], thickets: [{ x: 15, z: 15, r: 0.6, h: 0.8, slow: 0.4 }] }), p = w.join(1, 15, 15);
    run(w, 0.2, () => ({ mx: 1 }));
    expect(p.speed).toBeCloseTo(RULES.walk * 0.4, 1);
    run(w, 2, () => ({ mx: 1 }));
    expect(p.speed).toBeCloseTo(RULES.walk, 1);
  });
  it("밀고 던지고 부딪혀도 물건과 사람과 벽이 서로 파고들지 않는다", () => {
    const wall = box(20, 5, 1, 20, 2), w = make([wall]), p = w.join(1, 15, 15);
    (["barrel", "barrel", "jar", "boulder", "torch", "water", "barrel"] as Kind[]).forEach((k, i) => w.add(k, 16.4 + (i % 4) * 0.9, 14 + Math.floor(i / 4) * 1.4));
    let worst = 0;
    for (let n = 0; n < 60 * 60; n++) {
      const a = Math.floor(n / 37) * 2.4;
      w.tick(new Map([[1, { ...IDLE, mx: Math.cos(a) + (18 - p.x) * 0.2, mz: Math.sin(a) + (15 - p.z) * 0.2, run: n % 200 < 100, shove: n % 53 === 0, grab: n % 91 === 0, use: n % 67 === 0, roll: n % 149 === 0, jump: n % 211 === 0 }]]));
      const live = w.bodies.filter((b) => b.gone <= 0 && !b.by);
      for (const b of live) {
        if (b.y < 1.7 && b.fly <= 0) worst = Math.max(worst, b.x + b.r - 20 > 0 && b.x < 20.5 ? b.x + b.r - 20 : 0);
        if (b.fly <= 0 && b.y + b.h > p.y + 0.3 && b.y < p.y + 1.8) worst = Math.max(worst, RULES.radius + b.r - Math.hypot(b.x - p.x, b.z - p.z));
        for (const o of live) if (o.id > b.id && o.y + o.h > b.y + 0.1 && b.y + b.h > o.y + 0.1) worst = Math.max(worst, o.r + b.r - Math.hypot(b.x - o.x, b.z - o.z));
      }
    }
    expect(worst).toBeLessThan(0.12);
  });
});
describe("붙박이와 불", () => {
  const plant = (w: World, x: number, z: number, mat: "wood" | "tree" | "leaf", hp = 40, stump = false) => {
    const block: Block = { ...box(x - 0.3, z - 0.3, 0.6, 0.6, 1) };
    return { b: w.addFixture(x, z, 0, 0.35, 1, mat, hp, { name: "시험", blocks: [block], stump }), block };
  };
  it("울타리에서 울타리로, 덤불에서 나무로 옮겨붙고, 탄 울타리는 막지 않는다", () => {
    const w = make(), p = w.join(1, 3, 3), a = plant(w, 15, 15, "wood"), c = plant(w, 16, 15, "wood"), d = plant(w, 17, 15, "leaf"), e = plant(w, 17.9, 15, "tree", 40, true);
    w.add("torch", 14.4, 15);
    const seen = run(w, 60).flatMap((q) => (q.type === "change" && q.change === "ignite" ? [q.id] : []));
    expect(seen).toEqual(expect.arrayContaining([a.b.id, c.b.id, d.b.id, e.b.id]));
    expect(a.block.off || a.b.gone === 0).toBeTruthy();
    // 나무는 다 타도 밑동이 남는다
    expect(e.block.off).toBeFalsy();
    expect(p.x).toBeGreaterThan(0);
  });
  it("작물은 검에 상하지 않고, 나무는 무엇으로든 상하되 도끼가 몇 배로 잘 듣는다", () => {
    const w = make();
    w.join(1, 15, 15);
    const crop = w.addFixture(16, 15, 0, 0.3, 1, "leaf", 1, { name: "작물", blocks: [], safe: true }), tree = w.addFixture(16.2, 15.4, 0, 0.3, 3, "tree", 200, { name: "나무", blocks: [] });
    const e = run(w, 1, (n) => ({ use: n === 0, aim: E }));
    expect(crop.gone).toBe(0);
    expect(tree.gone).toBe(0);
    const sword = tree.hp - tree.left;
    expect(e.some((q) => q.type === "hit")).toBe(true);
    expect(sword).toBeGreaterThan(0);
    tree.left = tree.hp;
    run(w, 1.4, (n) => ({ wield: 1, use: n === 20, aim: yawOf(1.2, 0.4) }));
    expect(tree.hp - tree.left).toBeGreaterThan(sword * 5);
  });
});
describe("슬라임", () => {
  const field = (max = 1) => new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 10, z0: 10, x1: 20, z1: 20, foe: "slime", max, every: 1 }] });
  /** 가만히 선 슬라임 하나. */
  const still = () => {
    const w = field(), p = w.join(1, 3, 3);
    run(w, 1);
    const b = w.bodies.find((q) => q.life)!;
    Object.assign(b, { x: 15, z: 15 });
    Object.assign(b.life!, { mood: "stun", t: 0, wait: 99 });
    Object.assign(p, { x: 13.7, z: 15, taught: ["dash", "spin"], sets: { ...p.sets, sword: ["dash", "spin", "pommel"] } });
    return { w, p, b };
  };
  it("저항: 참격이 가장 안 듣고 타격이 그나마 듣는다", () => {
    const { w } = still();
    const e = run(w, 3, (n) => ({ use: n === 0, skill: n === 80 ? 2 : -1, aim: yawOf(1, 0.3) }));
    const h = e.flatMap((q) => (q.type === "hit" ? [[q.kind, q.amount]] : []));
    expect(h).toEqual([["slash", 2], ["blunt", 10]]);
  });
  it("정밀 공격이 코어를 지나면 저항을 무시한 치명타다", () => {
    const { w } = still();
    const e = run(w, 1, (n) => ({ skill: n === 0 ? 0 : -1, aim: E })).find((q) => q.type === "hit");
    expect(e).toMatchObject({ crit: true, amount: 36 });
    const o = still();
    o.p.z = 15.34;
    const f = run(o.w, 1, (n) => ({ skill: n === 0 ? 0 : -1, aim: E })).find((q) => q.type === "hit");
    expect(f).toMatchObject({ crit: false, amount: 7 });
  });
  it("쫓아와 덮치고, 구르면 피하고, 쓰러지면 떨어뜨린다", () => {
    const w = field(), p = w.join(1, 3, 3);
    run(w, 1);
    Object.assign(p, { x: 15, z: 15 });
    const e = run(w, 14);
    expect(e.some((q) => q.type === "crouch")).toBe(true);
    expect(e.some((q) => q.type === "splat")).toBe(true);
    expect(e.some((q) => q.type === "hurt")).toBe(true);
    const b = w.bodies.find((q) => q.life)!;
    b.left = 1;
    Object.assign(b.life!, { mood: "stun", t: 0, wait: 2 });
    Object.assign(p, { x: b.x - 1, z: b.z, health: 100, yaw: E });
    const last = run(w, 3, (n) => ({ use: n % 30 === 0 }));
    expect(last.some((q) => q.type === "slain")).toBe(true);
    run(w, 2, () => ({ mx: b.x - p.x, mz: b.z - p.z }));
    expect(p.bag.core + p.bag.gel + w.loot.length).toBeGreaterThan(0);
  });
  it("지역 밖으로 나오지 않는다", () => {
    const w = field(3), p = w.join(1, 9.4, 15);
    let out = 0;
    run(w, 60, () => {
      p.health = 100;
      for (const b of w.bodies) if (b.life && b.gone <= 0) out = Math.max(out, 10 - b.x, b.x - 20, 10 - b.z, b.z - 20);
      return {};
    });
    expect(out).toBeLessThan(1.2);
  });
});
it("던지기의 미리 보기가 실제로 떨어지는 자리와 같다", () => {
  const w = make(), p = w.join(1, 15, 15), b = w.add("jar", 15.7, 15);
  p.yaw = E;
  run(w, 0.5, (n) => ({ grab: n === 0 }));
  expect(p.hold).toBe(b.id);
  const [x] = w.preview(p, E, 4).path.at(-1)!;
  let y = 9, at = 0;
  run(w, 2, (n) => {
    if (p.hold < 0 && !at && b.gone > 0) at = b.x;
    y = b.y;
    return { use: n === 0, aim: E, far: 4 };
  });
  expect(y).toBeLessThan(0.5);
  expect(Math.abs((at || b.x) - x)).toBeLessThan(0.4);
});
describe("현실성", () => {
  it("횃불을 들고 풀밭을 걸어도 타지 않는다", () => {
    const w = make(), p = w.join(1, 15, 15);
    p.yaw = Math.PI;
    w.add("torch", 15, 15.7);
    for (let i = 0; i < 60; i++) w.add("grass", 14 + (i % 10) * 0.5, 16 + Math.floor(i / 10) * 0.5);
    const e = run(w, 6, (n) => ({ grab: n === 2, mx: n > 40 ? Math.sin(n / 40) : 0, mz: n > 40 ? 0.5 : 0 }));
    expect(p.hold).toBeGreaterThanOrEqual(0);
    expect(e.filter((q) => q.type === "change")).toEqual([]);
    expect(p.health).toBe(100);
  });
  it("모닥불을 물로 끄고, 횃불로 다시 붙인다", () => {
    const w = make(), p = w.join(1, 15, 15), c = w.add("campfire", 16.6, 15), b = w.add("water", 15, 15.7);
    p.yaw = Math.PI;
    const e = run(w, 2, (n) => ({ grab: n === 0, use: n === 40, pour: n === 40, aim: n >= 40 ? E : null, far: 1.6 }));
    expect(e.some((q) => q.type === "pour")).toBe(true);
    expect(c.state.burn).toBe(0);
    expect(b.fill!.kg).toBeCloseTo(14);
    run(w, 30);
    expect(c.state.burn).toBe(0);
    w.add("torch", 17.2, 15);
    run(w, 20);
    expect(c.state.burn).toBeGreaterThan(100);
  });
  it("우물에서 길으면 들 수 있는 만큼 무거워진다", () => {
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [], wells: [{ x: 15, z: 16.4, r: 0.6 }] }), p = w.join(1, 15, 15), b = w.add("pail", 15.6, 15);
    p.yaw = E;
    run(w, 2, (n) => ({ grab: n === 0, deed: n === 30 ? "draw" : null }));
    expect(b.fill).toMatchObject({ liquid: "water", kg: 8 });
    expect(b.mass).toBe(10);
  });
  it("밀친 통은 굴러가 슬라임을 치고, 뚜껑 없는 통은 쏟아진다", () => {
    const w = make(), p = w.join(1, 15, 15), b = w.add("water", 15.8, 15);
    p.yaw = E;
    const e = run(w, 2, (n) => ({ shove: n === 0, aim: E }));
    expect(b.lying).toBe(true);
    // 한꺼번에 사라지지 않고, 주둥이로 콸콸 쏟아진다
    expect(b.fill!.kg).toBeGreaterThan(0);
    expect(w.puddles.length).toBeGreaterThan(2);
    run(w, 4);
    expect(b.fill!.kg).toBe(0);
    expect(e.some((q) => q.type === "drip")).toBe(true);
  });
  it("부순 상자는 판자를, 탄 상자는 숯을 남긴다", () => {
    const left = (hot: boolean) => {
      const w = make(), p = w.join(1, 3, 3), b = w.add("crate", 15, 15);
      hot ? (b.state.burn = 9) : (b.left = 1);
      if (!hot) Object.assign(p, { x: 14, z: 15, yaw: E });
      run(w, 11, (n) => ({ use: !hot && n === 0, aim: E }));
      return [...w.loot.map((l) => l.kind), ...Object.entries(p.bag).flatMap(([k, n]) => (k.startsWith("seed") ? [] : Array(n).fill(k)))];
    };
    expect(left(false)).toContain("plank");
    expect(left(true)).toContain("coal");
    expect(left(true)).not.toContain("plank");
  });
  it("나무는 도끼로만 쓰러지고, 통나무를 남기고, 쓰러지며 깔아뭉갠다", () => {
    const w = make(), p = w.join(1, 15, 15), t = w.addFixture(16, 15, 0, 0.3, 3, "tree", 150, { name: "tree-0", blocks: [], stump: true }), c = w.addFixture(18, 15, 0, 0.35, 0.6, "wood", 30, { name: "crate", blocks: [] });
    run(w, 6, (n) => ({ use: n % 60 === 0, aim: E }));
    expect(t.gone).toBe(0);
    p.x = 15;
    const e = run(w, 8, (n) => ({ swap: n === 50 ? 1 : 0, use: n > 60 && n % 60 === 0, aim: E }));
    expect(e.some((q) => q.type === "felled")).toBe(true);
    expect(c.gone).toBeGreaterThan(0);
    expect(w.solid.filter((l) => l.kind === "log" && l.wood === "pine" && l.gone <= 0).length + (w.loot.filter((l) => l.kind === "firewood").length + p.bag.firewood) / 2).toBe(3);
  });
  it("작물은 거두고 다시 심고, 물 준 날만 자란다", () => {
    const w = make(), p = w.join(1, 14.7, 15.5), c = w.addPlot(15.5, 15.5);
    w.raise(c, "carrot", 1);
    p.yaw = E;
    run(w, 0.5, (n) => ({ wield: 3, deed: n === 1 ? "harvest" : null }));
    // 뽑아 올리기 전에는 아직 손에 없다
    expect(p.bag.carrot).toBe(0);
    expect(p.job?.deed).toBe("harvest");
    run(w, 0.8);
    expect(p.bag.carrot).toBe(1);
    run(w, 1, (n) => ({ deed: n === 0 ? "plant" : null, item: "seedCarrot" }));
    expect(c.gone).toBe(0);
    expect(c.grown).toBeLessThan(0.3);
    // 물 준 날만 자란다
    w.dawn("sleep");
    expect(c.grown).toBe(0);
    Object.assign(p, { x: 14.7, z: 15.5, yaw: E });
    run(w, 1, (n) => ({ deed: n === 0 ? "water" : null, item: "can" }));
    expect(c.moist).toBe(true);
    w.dawn("sleep");
    expect(c.grown).toBeCloseTo(1 / 3);
  });
  it("토마토는 포기가 남아 다시 열리고, 거두다 구르면 거두지 못한다", () => {
    const w = make(), p = w.join(1, 15, 15), c = w.addFixture(15.8, 15, 0, 0.3, 0.9, "leaf", 1, { name: "tomato", blocks: [], safe: true });
    p.yaw = E;
    run(w, 1, (n) => ({ wield: 3, deed: n === 1 ? "harvest" : null, roll: n === 20, mx: n === 20 ? -1 : 0 }));
    expect(p.bag.tomato).toBe(0);
    Object.assign(p, { x: 15, z: 15, yaw: E });
    run(w, 1.5, (n) => ({ wield: 3, deed: n === 1 ? "harvest" : null }));
    expect(p.bag.tomato).toBe(1);
    expect(c.gone).toBe(0);
    expect(c.grown).toBeCloseTo(0.6);
  });
  it("집은 타지 않는다", () => {
    const w = make();
    w.join(1, 5, 5);
    const h = w.addFixture(18, 15, 0, 2, 3, "wood", 600, { name: "house", blocks: [], stump: true, tough: 3, fuel: 30 });
    w.add("torch", 15.9, 15);
    run(w, 60);
    expect([h.gone > 0, h.left, h.state.burn]).toEqual([false, 600, 0]);
  });
  it("던진 것에 맞으면 사람도 다친다", () => {
    const w = make(), p = w.join(1, 15, 15), b = w.add("boulder", 13.4, 15);
    Object.assign(b, { vx: 8, thrower: 2 });
    run(w, 1);
    expect(p.health).toBeLessThan(95);
  });
});
describe("하루", () => {
  const farm = () => new World({ w: 30, h: 30, high: () => false, blocks: [], places: [{ kind: "door", x: 5, z: 5, r: 0.5 }, { kind: "well", x: 25, z: 25, r: 0.6 }] });
  it("하루는 14분쯤이고, 새벽 2시가 되면 쓰러져 다음 날이 된다", () => {
    const w = farm(), p = w.join(1, 15, 15);
    let n = 0;
    while (w.day === 1 && n < 60 * 60 * 20) w.tick(new Map()), n++;
    expect(n * TICK / 60).toBeCloseTo(14, 0);
    expect(w.day).toBe(2);
    expect(w.clock).toBe(360);
    expect(w.money).toBe(270);
    expect(Math.hypot(p.x - 5, p.z - 5)).toBeLessThan(1.2);
  });
  it("자면 출하한 것이 돈이 되고, 주문한 씨앗이 오고, 부서진 것이 돌아온다", () => {
    const w = farm(), p = w.join(1, 5, 5.6), b = w.add("crate", 15, 15);
    b.left = 0.1;
    b.state.burn = 5;
    run(w, 1.5);
    expect(b.gone).toBeGreaterThan(0);
    p.bag.carrot = 3;
    p.yaw = 0;
    const seed = p.bag.seedCarrot, e = run(w, 1, (n) => ({ trade: n === 0 ? { sell: "carrot", all: true } : n === 1 ? { buy: "seedCarrot" } : null, deed: n === 5 ? "sleep" : null }));
    expect(e.some((q) => q.type === "dawn" && q.why === "sleep")).toBe(true);
    expect(w.money).toBe(300 - 20 + 105);
    expect(p.bag.seedCarrot).toBe(seed + 1);
    expect(b.gone).toBe(0);
  });
  it("괭이로 일궈 심고, 저장하면 밭째로 되살아난다", () => {
    const a = farm(), p = a.join(1, 15.5, 15.5);
    p.yaw = E;
    const g = a.add("grass", 16.4, 15.5);
    run(a, 1, (n) => ({ deed: n === 0 ? "till" : null }));
    expect(a.plots).toHaveLength(1);
    expect(g.gone).toBeGreaterThan(0);
    expect(p.tool).toBe(0);
    run(a, 1.2, (n) => ({ deed: n === 0 ? "plant" : null, item: "seedTomato" }));
    expect(a.plots[0].fix!.name).toBe("tomato");
    expect(p.bag.seedTomato).toBe(0);
    run(a, 1, (n) => ({ deed: n === 0 ? "water" : null, item: "can" }));
    a.dawn("sleep");
    expect(a.plots[0].grown).toBeCloseTo(0.2);
    const b = farm(), q = b.join(1, 15, 15);
    b.load(JSON.parse(JSON.stringify(a.save())));
    expect(b.day).toBe(2);
    expect(q.bag).toEqual(p.bag);
    expect(b.plots[0]).toMatchObject({ x: 16.5, z: 15.5, gone: 0 });
    expect(b.plots[0].grown).toBeCloseTo(0.2);
    // 심은 것이 있는 칸은 메울 수 없고, 빈 칸은 메울 수 있다
    expect(b.canTill(16.5, 15.5)).toBe(false);
    b.lose(b.plots[0], "harvest");
    b.till(16.5, 15.5);
    expect(b.plots).toHaveLength(0);
  });
  it("씨앗은 손에 든 것만 심는다", () => {
    const w = farm(), p = w.join(1, 15.5, 15.5);
    p.yaw = E;
    const b = w.addPlot(16.5, 15.5);
    run(w, 1.2, (n) => ({ deed: n === 0 ? "plant" : null }));
    expect(b.gone).toBeGreaterThan(0);
    expect(w.offers(p).list.some((q) => q.deed === "plant")).toBe(false);
    run(w, 1.2, (n) => ({ deed: n === 0 ? "plant" : null, item: "seedCabbage" }));
    expect(b.fix!.name).toBe("cabbage");
  });
  it("괭이는 보는 쪽이 아니라 가리킨 칸을 일군다", () => {
    const w = farm(), p = w.join(1, 15.5, 15.5);
    p.yaw = E;
    run(w, 1, (n) => ({ deed: n === 0 ? "till" : null, at: [15.5, 14.4] }));
    expect(w.plots.map((b) => [b.x, b.z])).toEqual([[15.5, 14.5]]);
    // 먼 곳을 가리켜도 손이 닿는 데까지만
    run(w, 1, (n) => ({ deed: n === 0 ? "till" : null, at: [25, 15.5] }));
    expect(w.plots[1].x).toBe(17.5);
  });
  it("물뿌리개는 어디에나 뿌리고, 빈 그릇을 채우고, 바닥에 쏟은 물로는 씻지 못한다", () => {
    const w = farm(), p = w.join(1, 15.5, 15.5), b = w.add("pail", 16.6, 15.5);
    const pour = (x: number, z: number) => run(w, 1, (n) => ({ deed: n === 0 ? "water" : null, item: "can", at: [x, z] }));
    pour(16.6, 15.5);
    expect(b.fill!.kg).toBeGreaterThan(1);
    pour(15.5, 16.6);
    expect(w.puddles).toHaveLength(1);
    expect(p.can).toBe(18);
    w.puddles[0].r = 1.5;
    expect(w.targets(p).some((q) => q.list.some((k) => k.deed === "wash" || k.deed === "fill"))).toBe(false);
  });
  it("불붙은 검은 작물에 불을 옮기고, 식은 검은 그러지 않는다", () => {
    const w = farm(), p = w.join(1, 15.5, 15.5), b = w.addPlot(16.5, 15.5);
    w.raise(b, "carrot", 1);
    run(w, 1, (n) => ({ use: n === 0, aim: E }));
    expect(b.state.burn).toBe(0);
    p.blade.burn = 10;
    run(w, 1, (n) => ({ use: n === 0, aim: E }));
    expect(b.state.burn).toBeGreaterThan(0);
  });
  it("숨이 차도 캐던 것을 끝까지 캔다", () => {
    for (const kind of ["rock", "boulder"]) {
      const w = farm(), p = w.join(1, 15.5, 15.5), b = kind === "rock" ? w.addFixture(16.6, 15.5, 0, 0.4, 0.7, "stone", 90, { name: "rock", blocks: [] }) : w.add("boulder", 16.6, 15.5);
      p.stamina = 8;
      run(w, 25, (n) => ({ wield: 2, deed: n === 1 ? "mine" : null }));
      expect(b.gone).toBeGreaterThan(0);
    }
  });
  it("겹쳐 있을 때 고른 것에 한다", () => {
    const w = farm(), p = w.join(1, 15.5, 15.5), a = w.add("jar", 16.4, 15.5), b = w.add("pail", 16.2, 16.2);
    p.yaw = E;
    expect(w.targets(p).map((q) => q.key)).toEqual([`b${a.id}`, `b${b.id}`]);
    run(w, 0.2, (n) => ({ grab: n === 0, mark: `b${b.id}` }));
    expect(p.hold).toBe(b.id);
  });
  it("밀려날 자리를 미리 보인 대로 밀린다", () => {
    for (const kind of ["barrel", "boulder", "crate"] as const) {
      const w = farm(), p = w.join(1, 15.5, 15.5), b = w.add(kind, 16.4, 15.5);
      w.add("dummy", 18.6, 15.6);
      const end = w.foresee(p, b, E).at(-1)!, x0 = b.x;
      expect(b.x).toBe(x0);
      run(w, 5, (n) => ({ shove: n === 0, aim: E }));
      expect(Math.hypot(b.x - end[0], b.z - end[2])).toBeLessThan(0.35);
    }
  });
  it("낮에 저장해도 시각과 물건의 자리까지 이어진다", () => {
    const set = () => {
      const w = farm();
      return { w, p: w.join(1, 15, 15), b: w.add("water", 18, 18), j: w.add("jar", 12, 12) };
    };
    const a = set();
    run(a.w, 6);
    Object.assign(a.b, { x: 20, z: 21 }), a.w.fillTo(a.b, 5), a.w.lose(a.j, "broke");
    (a.p.x = 13), (a.p.health = 60), (a.w.shipped.carrot = 2);
    const c = set();
    c.w.load(JSON.parse(JSON.stringify(a.w.save())));
    expect(c.w.clock).toBeCloseTo(a.w.clock, 2);
    expect(c.b).toMatchObject({ x: 20, z: 21 });
    expect(c.b.mass).toBeCloseTo(15);
    expect(c.j.gone).toBeGreaterThan(0);
    expect(c.p).toMatchObject({ x: 13, health: 60 });
    expect(c.w.shipped).toEqual({ carrot: 2 });
  });
  it("굽는 가운데 불이 꺼지면 구워지지 않는다", () => {
    const w = farm(), p = w.join(1, 15, 15), f = w.add("campfire", 16.2, 15);
    (p.yaw = E), (p.bag.apple = 2);
    run(w, 0.6, (n) => ({ deed: n === 0 ? "cook" : null, item: "apple" }));
    expect(p.job?.deed).toBe("cook");
    f.state.burn = 0;
    run(w, 2);
    expect([p.bag.apple, p.bag.roast]).toEqual([2, 0]);
  });
  it("저장하면 떨어진 것, 날의 불, 열매가 열릴 때, 웅덩이까지 이어진다", () => {
    const set = () => {
      const w = farm(), p = w.join(1, 15, 15), tree = w.addFixture(20, 20, 0, 0.3, 3, "tree", 150, { name: "tree-0", blocks: [] });
      return { w, p, tree, f: w.addFixture(22, 20, 0, 0.3, 1, "wood", 30, { name: "fence", blocks: [] }) };
    };
    const a = set(), c = set();
    run(a.w, 1);
    a.w.shake(a.tree, 1, 0, 0), a.w.kindle(a.f), (a.p.blades[0].burn = 9), a.w.spill(8, 8, 10, "oil");
    run(a.w, 1);
    c.w.load(JSON.parse(JSON.stringify(a.w.save())));
    expect(c.w.loot.map((l) => l.kind)).toEqual(["stick"]);
    expect(c.p.blade.burn).toBeCloseTo(a.p.blade.burn, 2);
    expect(c.f.state.burn).toBeGreaterThan(5);
    expect(new Set(c.w.puddles.map((q) => q.liquid))).toEqual(new Set(["oil"]));
    c.w.shake(c.tree, 1, 0, 0);
    expect(c.w.loot).toHaveLength(1);
  });
  it("떨어진 것은 주울 때까지 남고, 출하와 주문은 무를 수 있다", () => {
    const w = farm(), p = w.join(1, 15, 15);
    w.drop("stone", 25, 25);
    run(w, 100);
    expect(w.loot).toHaveLength(1);
    p.bag.carrot = 3;
    run(w, 0.1, (n) => ({ trade: n === 0 ? { sell: "carrot" } : null }));
    expect([p.bag.carrot, w.shipped.carrot]).toEqual([2, 1]);
    run(w, 0.1, (n) => ({ trade: n === 0 ? { back: "carrot" } : n === 1 ? { buy: "seedCarrot" } : n === 2 ? { undo: "seedCarrot" } : null }));
    expect([p.bag.carrot, w.shipped.carrot, w.money, w.ordered.seedCarrot]).toEqual([3, 0, 300, 0]);
  });
  it("물건마다 타는 빠르기가 다르고, 물 준 밭은 불이 잘 번지지 않는다", () => {
    const time = (kind: Kind) => {
      const w = make(), b = w.add(kind, 15, 15);
      w.join(1, 3, 3), w.kindle(b);
      let t = 0;
      while (b.gone <= 0 && t < 200) run(w, 0.5), (t += 0.5);
      return t;
    };
    const pail = time("pail"), crate = time("crate"), barrel = time("barrel");
    expect(pail).toBeLessThan(crate);
    expect(crate).toBeLessThan(barrel);
    const field = (wet: boolean) => {
      const w = farm();
      w.join(1, 3, 3);
      for (let x = 0; x < 6; x++) for (let z = 0; z < 3; z++) w.raise(w.addPlot(10.5 + x, 10.5 + z), "carrot", 1);
      if (wet) for (const b of w.plots) b.moist = true;
      w.kindle(w.plots[0]);
      const e = run(w, 60);
      return { lost: w.plots.filter((b) => b.gone > 0).length, at: e.length };
    };
    expect(field(false).lost).toBeGreaterThan(10);
    expect(field(true).lost).toBeLessThan(4);
  });
  it("수확한 뒤 우물에서 물을 떠도 밭으로 끌려가지 않는다", () => {
    const w = farm(), p = w.join(1, 22, 25), c = w.addFixture(22.7, 25, 0, 0.3, 0.6, "leaf", 1, { name: "carrot", blocks: [], safe: true }), b = w.add("pail", 24, 23.6);
    p.yaw = E;
    run(w, 1.5, (n) => ({ wield: 3, deed: n === 1 ? "harvest" : null }));
    expect(c.gone).toBeGreaterThan(0);
    Object.assign(p, { x: 24, z: 24.2, yaw: 0 });
    run(w, 0.4, (n) => ({ grab: n === 0 }));
    expect(p.hold).toBe(b.id);
    run(w, 1.5, (n) => ({ deed: n === 0 ? "draw" : null }));
    expect(b.fill!.kg).toBe(8);
    expect(Math.hypot(p.x - 25, p.z - 25)).toBeLessThan(1.6);
  });
  it("베기와 캐기와 물 주기는 알맞은 연장을 들고 있을 때만 나온다", () => {
    const w = farm(), p = w.join(1, 15, 15), block = { ...box(15.7, 14.7, 0.6, 0.6, 3) }, t = w.addFixture(16, 15, 0, 0.3, 3, "tree", 150, { name: "tree-0", blocks: [block], stump: true });
    p.yaw = E;
    const can = () => w.offers(p).list.map((o) => o.deed);
    expect(can()).toEqual(["shake"]);
    run(w, 1, (n) => ({ deed: n === 0 ? "chop" : null }));
    expect(p.chore).toBe(null);
    run(w, 0.1, () => ({ wield: 1 }));
    expect(can()).toEqual(["chop", "shake"]);
    run(w, 0.1, () => ({ item: "bare" }));
    expect(can()).toEqual(["shake"]);
    const e = run(w, 9, (n) => ({ wield: 1, deed: n === 0 ? "chop" : null })), at = (k: string) => e.findIndex((q) => q.type === k);
    // 밑동이 남으면 멈춘다. 밑동까지 저절로 캐지는 않는다
    expect([t.stump, t.gone, p.chore]).toEqual([true, 0, null]);
    // 넘어가고, 땅에 닿고, 널빤지로 나뉘는 차례. 밑동은 남아 막는다
    expect(at("felled")).toBeLessThan(at("timber"));
    expect(at("timber")).toBeLessThan(at("logs"));
    expect(block.hi).toBe(0.6);
    expect((block as Block).off).toBeFalsy();
    w.restore(t);
    expect(block.hi).toBe(3);
    const r = w.addFixture(16, 15.6, 0, 0.35, 0.6, "stone", 90, { name: "rock", blocks: [] });
    run(w, 1, (n) => ({ wield: 2, deed: n === 1 ? "mine" : null }));
    // 움직이면 그만둔다
    run(w, 0.8, () => ({ mx: -1, wield: 2 }));
    expect(p.chore).toBe(null);
    expect(r.gone).toBe(0);
  });
});
describe("슬라임과 액체", () => {
  const field = (liquid?: "water" | "oil") => {
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 10, z0: 10, x1: 20, z1: 20, foe: "slime", max: 1, every: 99 }] });
    w.join(1, 3, 3);
    run(w, 1);
    const b = w.bodies.find((q) => q.life)!;
    Object.assign(b, { x: 15, z: 15 });
    if (liquid) w.puddles.push({ id: 99, x: 15.6, z: 15, r: 1.5, t: 60, liquid });
    return { w, b };
  };
  it("물을 마시면 튼튼해지고 불이 붙지 않는다", () => {
    const { w, b } = field("water");
    const e = run(w, 6);
    expect(e.some((q) => q.type === "drink")).toBe(true);
    expect(b.life!.soak).toBe("water");
    expect(b.hp).toBeGreaterThan(50);
    expect(w.guardOf(b).fire).toBeLessThan(0.7);
  });
  it("기름을 마시면 타격이 헛돌고 불에 약해진다", () => {
    const { w, b } = field("oil");
    run(w, 6);
    const g = w.guardOf(b);
    expect(b.life!.soak).toBe("oil");
    expect(g.blunt).toBeLessThan(0.45);
    expect(g.fire).toBeGreaterThan(1.8);
  });
  it("불이 붙으면 허둥댈 뿐, 물을 찾아가지 않는다", () => {
    // 물웅덩이를 어느 쪽에 두든 달아나는 길이 같다
    const go = (x: number) => {
      const w = make();
      w.join(1, 3, 3);
      const b = w.add("slime", 15, 15);
      w.puddles.push({ id: 7, x, z: 15, r: 1, t: 1e9, liquid: "water", spring: true } as never);
      b.state.burn = 4;
      const path: number[] = [];
      run(w, 1.5, () => (path.push(b.x), {}));
      return path;
    };
    expect(go(19.5)).toEqual(go(10.5));
  });
  it("기름 웅덩이는 불이 닿으면 확 타오른다", () => {
    const w = make();
    w.join(1, 3, 3);
    w.puddles.push({ id: 5, x: 15, z: 15, r: 1.2, t: 60, liquid: "oil" });
    const g = w.add("grass", 16.1, 15);
    w.add("torch", 14, 15);
    const e = run(w, 12);
    expect(e.some((q) => q.type === "flare")).toBe(true);
    expect(g.gone).toBeGreaterThan(0);
    expect(w.puddles).toHaveLength(0);
  });
});
describe("번개와 얼음과 폭발", () => {
  it("번개는 물을 타고 건너가고, 마른 사람은 괜찮다", () => {
    const w = make(), p = w.join(1, 14.2, 15);
    w.add("spark", 15, 15);
    w.puddles.push({ id: 5, x: 16.8, z: 15, r: 1.2, t: 60 });
    const far = w.add("dummy", 17.6, 15), e = run(w, 1, (n) => ({ use: n === 0, aim: E }));
    expect(e.filter((q) => q.type === "arc").length).toBeGreaterThan(1);
    expect(far.gone).toBe(0);
    expect(p.health).toBe(100);
    Object.assign(p, { x: 16.4, z: 15, health: 100, mercy: 0 });
    run(w, 6);
    const o = w.bodies[0];
    w.burst(o);
    expect(p.health).toBeLessThan(85);
  });
  it("얼음은 불을 끄고 물을 얼리고, 언 슬라임은 타격에 약하다", () => {
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 10, z0: 10, x1: 20, z1: 20, foe: "slime", max: 1, every: 99 }] });
    w.join(1, 3, 3);
    run(w, 1);
    const b = w.bodies.find((q) => q.life)!, c = w.add("campfire", 16, 16);
    Object.assign(b, { x: 15, z: 15 });
    w.puddles.push({ id: 9, x: 15.5, z: 14, r: 1, t: 30 });
    w.frost(15, 15, 2);
    expect(c.state.burn).toBe(0);
    expect(w.puddles[0].ice).toBeGreaterThan(5);
    expect(w.guardOf(b).blunt).toBeGreaterThan(1.5);
    const x = b.x;
    run(w, 2);
    expect(b.x).toBeCloseTo(x, 1);
  });
  it("불붙은 기름통은 터지고, 잇달아 터진다", () => {
    const w = make(), p = w.join(1, 15, 17.2), a = w.add("oil", 15, 15), c = w.add("oil", 16.4, 15);
    a.state.burn = 9;
    const e = run(w, 5);
    expect(e.filter((q) => q.type === "boom")).toHaveLength(2);
    expect(Math.min(a.gone, c.gone)).toBeGreaterThan(0);
    expect(p.health).toBeLessThan(80);
  });
  it("기름을 바른 검은 불가에서 타오른다", () => {
    const w = make(), p = w.join(1, 15, 15);
    w.puddles.push({ id: 5, x: 15, z: 15, r: 1, t: 60, liquid: "oil" });
    run(w, 1, (n) => ({ deed: n === 0 ? "coat" : null }));
    expect(p.blade.oil).toBeGreaterThan(30);
    w.puddles = [];
    w.add("campfire", 13.6, 15);
    p.state.oil = 0;
    run(w, 1, () => ({ heat: true }));
    expect(p.blade.burn).toBeGreaterThan(10);
    w.add("dummy", 16.2, 15);
    expect(hits(run(w, 1, (n) => ({ use: n === 0, aim: E })))[0]).toEqual(["slash", 10, 9]);
  });
  it("달군 것은 그 연장뿐이고, 도끼도 달궈진다", () => {
    const w = make(), p = w.join(1, 15, 15);
    p.blade.hot = 20;
    run(w, 0.5, (n) => ({ swap: n === 0 ? 1 : 0 }));
    expect(p.weapon.tool).toBe("axe");
    expect(p.blade.hot).toBe(0);
    w.add("campfire", 13.6, 15);
    run(w, 2, () => ({ heat: true }));
    expect(p.blade.hot).toBeGreaterThan(15);
    run(w, 0.5, (n) => ({ swap: n === 0 ? -1 : 0 }));
    expect(p.blade.hot).toBeGreaterThan(15);
  });
  it("항아리에 기름을 떠서 던지면 깨지며 쏟아진다", () => {
    const w = make(), p = w.join(1, 15, 15), b = w.add("jar", 15.6, 15);
    p.yaw = E;
    w.puddles.push({ id: 5, x: 15, z: 15.6, r: 1, t: 60, liquid: "oil" });
    run(w, 2, (n) => ({ grab: n === 0, deed: n === 30 ? "draw" : null }));
    expect(b.fill).toMatchObject({ liquid: "oil", kg: 3 });
    w.puddles = [];
    w.add("dummy", 18, 15);
    run(w, 2, (n) => ({ use: n === 0, aim: E, far: 4 }));
    expect(w.puddles.some((q) => q.liquid === "oil")).toBe(true);
  });
  it("나무를 흔들면 나뭇가지가 떨어지고, 사과를 구워 먹는다", () => {
    const w = make(), p = w.join(1, 15, 15), t = w.addFixture(16, 15, 0, 0.3, 3, "tree", 150, { name: "tree-0", blocks: [] });
    run(w, 3, (n) => ({ shove: n === 0, aim: E, mx: n > 40 ? 0.4 : 0 }));
    for (const l of w.loot) (l.x = p.x), (l.z = p.z);
    run(w, 1);
    expect(p.bag.stick).toBeGreaterThan(0);
    p.bag.apple = 1;
    expect(t.gone).toBe(0);
    w.add("campfire", p.x - 1, p.z);
    run(w, 2, (n) => ({ deed: n === 0 ? "cook" : null }));
    expect(p.bag.roast).toBe(1);
    p.health = 40;
    run(w, 1, (n) => ({ eat: n === 0 }));
    expect(p.health).toBeGreaterThan(80);
  });
});
it("모든 물건이 모든 작용을 견딘다 (숫자가 깨지지 않는다)", () => {
  for (const kind of Object.keys(KINDS) as Kind[]) for (const liquid of ["water", "oil"] as const) {
    if (kind === "fixture" || kind === "slime") continue;
    const w = make(), p = w.join(1, 15, 15), b = w.add(kind, 15.8, 15);
    p.yaw = E;
    w.puddles.push({ id: 7, x: 16.6, z: 15, r: 0.9, t: 20, liquid });
    w.add("torch", 17.4, 15.6);
    run(w, 14, (n) => ({ shove: n === 5, use: n % 50 === 49, grab: n % 120 === 60, pour: n % 100 === 49, aim: E, far: 2 }));
    for (const v of [b.x, b.y, b.z, b.mass, b.left, p.x, p.z, p.health]) expect(Number.isNaN(v), `${kind} ${liquid}`).toBe(false);
    expect(b.mass).toBeGreaterThan(0);
  }
});
describe("흐르는 액체", () => {
  const kg = (w: World, liquid: "water" | "oil") => w.puddles.filter((q) => (q.liquid ?? "water") === liquid).reduce((n, q) => n + weigh(q.r), 0);
  /** 이어진 덩이의 수. */
  const lumps = (w: World, liquid: "water" | "oil") => {
    const left = w.puddles.filter((q) => (q.liquid ?? "water") === liquid);
    let n = 0;
    while (left.length) {
      n++;
      const queue = [left.pop()!];
      for (const a of queue) for (let i = left.length - 1; i >= 0; i--) if (Math.hypot(a.x - left[i].x, a.z - left[i].z) < a.r + left[i].r) queue.push(...left.splice(i, 1));
    }
    return n;
  };
  it("곁에 부은 물은 하나로 합쳐지고, 무게는 그대로다", () => {
    const w = make();
    w.join(1, 3, 3);
    w.spill(15, 15, 10, "water"), w.spill(16.4, 15, 10, "water");
    run(w, 3);
    expect(lumps(w, "water")).toBe(1);
    expect(kg(w, "water")).toBeCloseTo(20, 0);
    // 같은 자리에 포개져 있지 않다
    for (const a of w.puddles) for (const b of w.puddles) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.2);
  });
  it("물과 기름은 섞이지 않고 서로 밀어낸다", () => {
    const w = make();
    w.join(1, 3, 3);
    w.spill(15, 15, 8, "water"), w.spill(15.1, 15, 8, "oil");
    run(w, 5);
    for (const a of w.puddles) for (const b of w.puddles) if (a.liquid !== b.liquid) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan((a.r + b.r) * 0.55);
  });
  it("뛰어 지나가면 쓸려 가고, 가만히 두면 멈춘다", () => {
    const w = make(), p = w.join(1, 12, 15);
    w.spill(15, 15, 6, "water");
    run(w, 3);
    const x0 = w.puddles.reduce((n, q) => n + q.x, 0) / w.puddles.length, still = w.puddles.map((q) => [q.x, q.z]);
    run(w, 1);
    w.puddles.forEach((q, i) => expect(Math.hypot(q.x - still[i][0], q.z - still[i][1])).toBeLessThan(0.05));
    run(w, 1.4, () => ({ mx: 1, run: true }));
    expect(p.x).toBeGreaterThan(17);
    expect(w.puddles.reduce((n, q) => n + q.x, 0) / w.puddles.length).toBeGreaterThan(x0 + 0.1);
  });
  it("벽을 넘지 않고 돌아 흐르며, 놓인 물건을 비켜 간다", () => {
    const w = make([box(16, 10, 0.4, 10, 2)]);
    w.join(1, 3, 3);
    const b = w.add("crate", 14.2, 15);
    w.spill(15.2, 15, 24, "water");
    run(w, 4);
    for (const q of w.puddles) expect(q.x).toBeLessThan(16);
    expect(w.puddles.every((q) => Math.hypot(q.x - b.x, q.z - b.z) > b.r * 0.6)).toBe(true);
  });
  it("그릇으로 뜨면 이어진 웅덩이에서 그만큼 줄어든다", () => {
    const w = make(), p = w.join(1, 15, 15), b = w.add("pail", 15.5, 15);
    w.spill(15, 15, 12, "water");
    run(w, 2);
    const was = kg(w, "water");
    run(w, 0.4, (n) => ({ grab: n === 0 }));
    expect(p.hold).toBe(b.id);
    run(w, 2, (n) => ({ deed: n === 0 ? "draw" : null }));
    expect(b.fill!.kg).toBeGreaterThan(5);
    expect(was - kg(w, "water")).toBeGreaterThan(b.fill!.kg - 1);
  });
});
it("들판에 불을 크게 놓아도 한도 안에서 돈다", () => {
  const w = make();
  w.join(1, 3, 3);
  for (let i = 0; i < 900; i++) w.add("grass", 8 + (i % 30) * 0.5, 8 + Math.floor(i / 30) * 0.5);
  for (let i = 0; i < 6; i++) w.add("torch", 9 + i * 2.4, 14);
  let most = 0;
  const t = performance.now();
  run(w, 20, () => ((most = Math.max(most, w.bodies.filter((b) => b.kind === "grass" && b.state.burn > 0).length)), {}));
  expect(most).toBeLessThanOrEqual(RULES.fires);
  // 한 틱에 16.7밀리초가 주어진다. 이 계산은 그 일부만 써야 한다
  expect((performance.now() - t) / 1200).toBeLessThan(4);
});
it("같은 입력이면 같은 결과다", () => {
  const go = () => {
    const w = make(), p = w.join(1, 15, 15);
    (["dummy", "barrel", "jar", "torch", "boulder", "water"] as Kind[]).forEach((k, i) => w.add(k, 16 + i * 0.9, 15 + (i % 2)));
    for (let i = 0; i < 60; i++) w.add("grass", 14 + (i % 10) * 0.6, 13 + Math.floor(i / 10) * 0.6);
    run(w, 12, (n) => ({ mx: Math.sin(n / 9), mz: Math.cos(n / 13), use: n % 23 === 0, roll: n % 71 === 0, jump: n % 57 === 0, grab: n % 41 === 0, shove: n % 37 === 0 }));
    return JSON.stringify([p, w.bodies]);
  };
  expect(go()).toBe(go());
});
