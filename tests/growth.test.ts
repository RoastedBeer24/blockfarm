import { describe, expect, it } from "vitest";
import { ARRAY, levelOf, maxHealth, maxStamina, mod, needs, statsOf, TOP } from "../src/sim/growth";
import type { Item } from "../src/sim/items";
import { IDLE, type Input, TICK, World } from "../src/sim/world";

const make = () => new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [{ name: "들", x0: 5, z0: 5, x1: 25, z1: 25, foe: "slime", max: 0, every: 1e9 }] });
const run = (w: World, sec: number, input: (n: number) => Partial<Input> = () => ({})) => {
  const out: World["events"] = [];
  for (let n = 0; n < Math.round(sec / TICK); n++) w.tick(new Map([[1, { ...IDLE, ...input(n) }]])), out.push(...w.events);
  return out;
};
const hero = (w: World, over: Partial<Record<string, number>> = {}) => w.join(1, 15, 15, { ...statsOf([10, 10, 10, 10, 10, 10]), ...over });

describe("능력치와 기술", () => {
  it("보정치는 D&D와 같다", () => {
    expect([8, 9, 10, 11, 12, 15, 20].map(mod)).toEqual([-1, -1, 0, 0, 1, 2, 5]);
    expect([...ARRAY].sort()).toEqual([10, 12, 13, 14, 15, 8]);
  });
  it("건강이 체력과 스태미나를, 근력이 드는 무게를 정한다", () => {
    const w = make(), p = hero(w, { con: 14, str: 15 });
    expect([maxHealth(p), p.health, maxStamina(p)]).toEqual([120, 120, 116]);
    w.add("crate", 15, 14.2).mass = 58;
    run(w, 0.3, (n) => ({ grab: n === 2 }));
    expect(p.hold).toBeGreaterThanOrEqual(0);
  });
  it("힘이 세면 같은 한 번에 더 다친다", () => {
    const hit = (str: number) => {
      const w = make();
      hero(w, { str });
      const d = w.add("crate", 15, 13.9);
      return run(w, 0.8, (n) => ({ use: n === 1, aim: 0 })).flatMap((e) => (e.type === "hit" ? [e.amount] : []))[0] ?? d.left;
    };
    expect(hit(18)).toBeGreaterThan(hit(10));
    expect(hit(8)).toBeLessThan(hit(10));
  });
  it("기술은 한 만큼 늘고 끝이 있다. 전투 레벨만 능력치 점수를 준다", () => {
    const w = make(), p = hero(w);
    expect(levelOf(needs(3) - 1)).toBe(2);
    w.gain(p, "farm", needs(2));
    expect([levelOf(p.skills.farm), p.points]).toEqual([2, 0]);
    w.gain(p, "fight", needs(2));
    expect([p.points, maxHealth(p), p.health]).toEqual([2, 110, 110]);
    run(w, TICK * 2, (n) => ({ raise: n === 0 ? "str" : null }));
    expect([p.points, p.stats.str]).toEqual([1, 11]);
    w.gain(p, "fight", 1e9);
    expect(levelOf(p.skills.fight)).toBe(TOP);
  });
  it("저장하고 불러와도 그대로다. 옛 저장에는 기본 능력치를 준다", () => {
    const w = make(), p = hero(w, { con: 13 });
    w.gain(p, "gather", 60);
    const s = w.save(), v = make();
    v.join(1, 3, 3), v.load(s);
    expect([v.me.stats, v.me.skills]).toEqual([p.stats, p.skills]);
    const { stats, skills, points, ...old } = s, u = make();
    u.join(1, 3, 3), u.load(old as typeof s);
    expect([u.me.stats.str, u.me.skills.farm, u.me.stats.con]).toEqual([15, 0, 14]);
  });
});

describe("가방의 그릇", () => {
  const start = (item: Item) => {
    const w = make(), p = hero(w);
    p.bag[item] = 1;
    return { w, p };
  };
  it("양동이를 골라 두고 상호작용하면 꺼내 들고 물을 뜬다", () => {
    const { w, p } = start("pail" as Item);
    w.puddles.push({ id: 9, x: 15, z: 14.2, r: 1, t: 1e9, liquid: "water", spring: true } as never);
    run(w, 0.1, () => ({ item: "pail" as Item }));
    expect(w.offers(p).list[0]?.deed).toBe("draw");
    run(w, 2, (n) => ({ item: "pail" as Item, deed: n === 0 ? "draw" : null }));
    expect(p.bag["pail" as Item]).toBe(0);
    expect(w.bodies[p.hold]?.fill!.kg).toBeGreaterThan(3);
  });
  it("들기로 꺼내 들고, 비어 있으면 도로 챙긴다", () => {
    const { w, p } = start("pail" as Item);
    run(w, 0.3, (n) => ({ item: "pail" as Item, grab: n === 1 }));
    expect([p.hold >= 0, p.bag["pail" as Item]]).toEqual([true, 0]);
    run(w, 0.5, (n) => ({ item: "pail" as Item, deed: n === 0 ? "stow" : null }));
    expect([p.hold, p.bag["pail" as Item]]).toEqual([-1, 1]);
  });
  it("떨군 것은 물러났다 와야 도로 줍는다", () => {
    const { w, p } = start("plank" as Item);
    run(w, 3, (n) => ({ trade: n === 0 ? { toss: "plank" as Item } : null }));
    expect([p.bag["plank" as Item], w.loot.length]).toEqual([0, 1]);
    run(w, 1.2, () => ({ mz: 1 }));
    run(w, 3, () => (Math.abs(p.z - w.loot[0]?.z) > 0.1 ? { mz: -1, mx: Math.sign((w.loot[0]?.x ?? p.x) - p.x) * 0.2 } : {}));
    expect(p.bag["plank" as Item]).toBe(1);
  });
});

/** 어지러워 가만히 있는 몬스터 한 마리. */
const foe = (w: World, slips: boolean) => {
  const b = w.add("slime", 15, 14.2);
  (b.life = { mood: "stun", t: 0, wait: 9, cool: 0, zone: 0, tx: 15, tz: 14.2, cx: 0, cz: 0, jolt: 0, prey: 0, full: 0, soak: null, yaw: 0, alert: 0 } as never), (b.slips = slips);
  return b;
};
describe("몬스터 들기", () => {
  it("슬라임은 미끄러워 잡히지 않는다", () => {
    const w = make(), p = hero(w, { str: 20 }), b = foe(w, true);
    run(w, 0.3, (n) => ({ grab: n === 2 }));
    expect(p.hold).toBe(-1);
  });
  it("미끄럽지 않은 것은 힘이 닿으면 들고, 던지면 부딪혀 다친다", () => {
    const w = make(), p = hero(w, { str: 14 }), b = foe(w, false);
    b.mat = "flesh";
    run(w, 0.4, (n) => ({ grab: n === 2 }));
    expect(p.hold).toBe(b.id);
    run(w, 1.5, (n) => ({ use: n === 0, aim: 0, far: 3 }));
    expect(p.hold).toBe(-1);
    expect(b.left).toBeLessThan(b.hp);
    expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(1.2);
  });
  it("오래 들고 있으면 버둥거려 빠져나간다", () => {
    const w = make(), p = hero(w, { str: 12 }), b = foe(w, false);
    run(w, 0.4, (n) => ({ grab: n === 2 }));
    expect(p.hold).toBe(b.id);
    const e = run(w, 6);
    expect(e.some((q) => q.type === "wriggle")).toBe(true);
    expect(p.hold).toBe(-1);
  });
  it("너무 무거우면 들지 못한다", () => {
    const w = make(), p = hero(w, { str: 7 }), b = foe(w, false);
    const e = run(w, 0.4, (n) => ({ grab: n === 2 }));
    expect(p.hold).toBe(-1);
    expect(e.some((q) => q.type === "heavy")).toBe(true);
  });
});

describe("받치던 것", () => {
  it("상자 위의 모닥불은 상자를 빼면 떨어진다", () => {
    const w = make();
    hero(w);
    const c = w.add("crate", 10, 10), f = w.build("campfire", 10, 10, c.h);
    run(w, 0.5);
    expect(f.y).toBeCloseTo(c.h, 2);
    c.gone = 1e9;
    run(w, 1);
    expect(f.y).toBe(0);
  });
});

describe("점검에서 찾은 것", () => {
  const T = "torch" as Item;
  it("쓰던 횃불을 떨구면 쓰던 정도도 함께 떨어진다", () => {
    const w = make(), p = hero(w);
    (p.bag[T] = 1), (p.worn[T] = [[40, 30]]);
    run(w, 0.3, (n) => ({ trade: n === 0 ? { toss: T } : null }));
    expect([p.worn[T]!.length, w.loot[0].old]).toEqual([0, [40, 30]]);
    const v = make();
    v.join(1, 3, 3), v.load(JSON.parse(JSON.stringify(w.save())));
    expect(v.loot[0].old).toEqual([40, 30]);
    p.bag[T] = 1;
    expect(w.unpack(p, T)!.fuel).toBe(480);
  });
  it("얇은 담 앞에서 떨군 것이 담을 넘어가지 않는다", () => {
    const wall = { p: [[15.45, 0], [15.6, 0], [15.6, 30], [15.45, 30]] as [number, number][], lo: 0, hi: 1.2 };
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [wall] }), p = w.join(1, 15, 15);
    (p.yaw = -Math.PI / 2), (p.bag["plank" as Item] = 6);
    run(w, 5, (n) => ({ trade: n % 40 === 0 ? { toss: "plank" as Item } : null }));
    expect(w.loot.length).toBe(6);
    expect(w.loot.every((l) => l.x < 15.5)).toBe(true);
  });
  it("살며시 놓은 몬스터는 곧 정신을 차린다", () => {
    const w = make(), p = hero(w, { str: 14 }), b = foe(w, false);
    run(w, 0.3, (n) => ({ grab: n === 1 }));
    expect(p.hold).toBe(b.id);
    run(w, 0.3, (n) => ({ grab: n === 1 }));
    run(w, 0.6);
    expect(b.life!.mood).not.toBe("stun");
  });
  it("젖은 몸은 불 곁에서 빨리 마른다", () => {
    const dry = (fire: boolean) => {
      const w = make(), p = hero(w);
      p.state.wet = 8;
      if (fire) w.add("campfire", 16, 15).state.burn = 100;
      run(w, 2);
      return p.state.wet;
    };
    expect(dry(true)).toBeLessThan(dry(false) - 2);
  });
  it("든 횃불을 가까이 대면 꺼진 모닥불에 불이 붙는다", () => {
    const w = make(), p = hero(w), t = w.add("torch", 3, 3), f = w.add("campfire", 15, 14.1);
    (p.yaw = 0), (t.state.burn = 300), (p.hold = t.id), (t.by = 1);
    run(w, 4);
    expect(f.state.burn).toBeGreaterThan(0);
  });
  it("기름통은 불이 옮으면 몇 초 만에 터진다", () => {
    const w = make();
    w.join(1, 3, 3);
    const b = w.add("oil", 15, 15);
    w.fillTo(b, 8, "oil"), w.kindle(b);
    expect(b.state.burn).toBeGreaterThan(0);
    expect(run(w, 5).some((e) => e.type === "boom")).toBe(true);
  });
});

describe("몸과 물건의 상호작용", () => {
  it("구르며 들이받은 것은 밀려나고, 몸이 뚫고 지나가지 않는다", () => {
    for (const k of ["pail", "jar", "crate", "barrel"] as const) {
      const w = make(), p = hero(w), b = w.add(k, 16.8, 15);
      let worst = 0;
      run(w, 1.5, (n) => (b.gone <= 0 && (worst = Math.max(worst, b.r + 0.3 - Math.hypot(b.x - p.x, b.z - p.z))), { mx: n < 3 ? 1 : 0, roll: n === 1 }));
      expect(b.x, k).toBeGreaterThan(16.95);
      expect(p.x, k).toBeLessThan(b.x);
      expect(worst, k).toBeLessThan(0.12);
    }
  });
  it("쌓인 것은 위의 것부터 든다", () => {
    const w = make(), p = hero(w), c = w.add("crate", 15, 14.1), b = w.add("pail", 15, 14.1, c.h);
    p.yaw = 0;
    run(w, 0.4, (n) => ({ grab: n === 3 }));
    expect(p.hold).toBe(b.id);
  });
  it("발밑에 물을 부으면 몸의 불이 꺼진다", () => {
    const w = make(), p = hero(w), b = w.add("pail", 3, 3);
    w.fillTo(b, 8, "water"), (p.hold = b.id), (b.by = 1), (p.state.burn = 4);
    run(w, 1.2, (n) => ({ use: n === 0, aim: 0, far: 0.3, pour: true }));
    expect(p.state.burn).toBe(0);
  });
  it("횃불을 고르고 타는 불에 대면 불이 옮아 손에 들린다", () => {
    const w = make(), p = hero(w), f = w.add("campfire", 15, 14), T = "torch" as Item;
    (f.state.burn = 300), (p.bag[T] = 1), (p.yaw = 0);
    run(w, 0.1, () => ({ item: T }));
    expect(w.offers(p).list[0].deed).toBe("light");
    run(w, 0.5, (n) => ({ item: T, deed: n === 0 ? "light" : null }));
    expect([w.bodies[p.hold]?.kind, w.bodies[p.hold]?.state.burn > 0, p.bag[T]]).toEqual(["torch", true, 0]);
  });
  it("친구를 밀치면 다치지 않고 밀려난다", () => {
    const w = make(), p = hero(w), q = w.join(2, 15.9, 15);
    for (let n = 0; n < 60; n++) w.tick(new Map([[1, { ...IDLE, shove: n === 0, aim: -Math.PI / 2 }], [2, IDLE]]));
    expect(q.x).toBeGreaterThan(16.3);
    expect([q.health, p.health]).toEqual([100, 100]);
  });
});

describe("모닥불", () => {
  it("위로 뛰어내려도 불 속에 파묻히지 않고 옆으로 비켜 내린다", () => {
    for (const [dx, dz] of [[0.05, 0], [0.2, 0.1], [-0.3, 0.25]]) for (const mx of [0, 1]) {
      const w = make(), p = hero(w), f = w.add("campfire", 15 + dx, 15 + dz);
      (p.y = 1.1), (p.air = true), (p.vy = 0);
      let worst = 0;
      run(w, 1, () => (p.y < 0.08 && (worst = Math.max(worst, f.r + 0.3 - Math.hypot(f.x - p.x, f.z - p.z))), { mx }));
      expect(worst).toBeLessThan(0.08);
    }
  });
});

describe("거두기", () => {
  it("베는 작물은 낫을 들고 있을 때만, 뽑고 따는 작물은 무엇을 들고 있든 거둔다", () => {
    const go = (crop: "carrot" | "tomato" | "cabbage" | "sunflower", wield: number, item: Item | null = null) => {
      const w = make(), p = hero(w), b = w.addPlot(15.5, 14.5);
      w.raise(b, crop, 1), (p.x = 15.5), (p.yaw = 0);
      const e = run(w, 2.5, (n) => ({ wield, item, deed: n === 2 ? "harvest" : null }));
      return p.bag[crop] > 0 ? "거둠" : e.some((q) => q.type === "lack" && q.need.includes("낫")) ? "낫" : "";
    };
    for (const c of ["cabbage", "sunflower"] as const) expect([go(c, 3), go(c, 0), go(c, 1), go(c, 3, "plank" as Item)], c).toEqual(["거둠", "낫", "낫", "낫"]);
    for (const c of ["carrot", "tomato"] as const) expect([go(c, 3), go(c, 0), go(c, 3, "plank" as Item)], c).toEqual(["거둠", "거둠", "거둠"]);
  });
});

describe("현실성", () => {
  const carry = (kg: number) => {
    const w = make(), p = hero(w), b = w.add("pail", 3, 3);
    w.fillTo(b, kg, "water"), (p.hold = b.id), (b.by = 1);
    return { w, p, b };
  };
  it("가득 든 물은 뛰어내리거나 갑자기 돌면 넘치고, 천천히 걸으면 넘치지 않는다", () => {
    const jump = carry(8), turn = carry(8), walk = carry(8), low = carry(2);
    run(jump.w, 1.5, (n) => ({ jump: n === 2, high: true }));
    run(turn.w, 3, (n) => ({ mx: n % 40 < 20 ? 1 : -1 }));
    run(walk.w, 2, () => ({ mx: 1 }));
    run(low.w, 1.5, (n) => ({ jump: n === 2, high: true }));
    expect(jump.b.fill!.kg).toBeLessThan(7.5);
    expect(turn.b.fill!.kg).toBeLessThan(7.5);
    expect(walk.b.fill!.kg).toBe(8);
    expect(low.b.fill!.kg).toBe(2);
  });
  it("타는 모닥불에 떨군 땔감은 땔감이 된다. 돌은 옆에 남는다", () => {
    const w = make();
    w.join(1, 3, 3);
    const f = w.add("campfire", 15, 15);
    f.state.burn = 100;
    for (const kind of ["firewood", "stone"] as Item[]) w.loot.push({ id: ++w.drops, kind, x: 15, y: 1.4, z: 15, vx: 0, vy: 0, vz: 0, t: 0 });
    run(w, 3);
    expect(f.state.burn).toBeGreaterThan(200);
    expect(w.loot.map((l) => l.kind)).toEqual(["stone"]);
  });
  it("폭발은 떨어져 있던 것을 날린다", () => {
    const w = make();
    w.join(1, 3, 3);
    w.loot.push({ id: ++w.drops, kind: "stone" as Item, x: 15.8, y: 0, z: 15, vx: 0, vy: 0, vz: 0, t: 5 });
    const b = w.add("oil", 15, 15);
    w.fillTo(b, 10, "oil"), (b.state.burn = 7.5);
    run(w, 2);
    expect(w.loot.find((l) => l.kind === ("stone" as Item))!.x).toBeGreaterThan(16.3);
  });
});

describe("벽 너머", () => {
  const WALL = { p: [[15.7, 5], [15.85, 5], [15.85, 25], [15.7, 25]] as [number, number][], lo: 0, hi: 3 };
  const E = -Math.PI / 2;
  const at = (hi = 3) => {
    const w = new World({ w: 30, h: 30, high: () => false, blocks: [{ ...WALL, hi }] }), p = w.join(1, 15.3, 15);
    return (p.yaw = E), { w, p };
  };
  it("담 너머의 것은 들지도, 밀치지도, 베지도 못한다", () => {
    const lift = at(), a = lift.w.add("pail", 16.1, 15), shove = at(), b = shove.w.add("pail", 16.1, 15), cut = at(), c = cut.w.add("crate", 16.35, 15);
    run(lift.w, 0.4, (n) => ({ grab: n === 1 }));
    run(shove.w, 0.6, (n) => ({ shove: n === 1, aim: E }));
    run(cut.w, 1, (n) => ({ use: n === 1, aim: E }));
    expect([lift.p.hold, b.x, c.left === c.hp, a.by]).toEqual([-1, 16.1, true, 0]);
  });
  it("폭발과 번개와 불길이 담을 지나지 못한다", () => {
    for (const hi of [3, 0.2]) {
      const { w, p } = at(hi), g = w.add("grass", 15.62, 18);
      w.zap(16.6, 15);
      const o = w.add("oil", 16.6, 15);
      w.fillTo(o, 10, "oil"), (o.state.burn = 7.5);
      const c = w.add("crate", 16.32, 18);
      c.state.burn = 20;
      run(w, 8);
      expect(p.health === 100, `높이 ${hi}`).toBe(hi === 3);
      expect(g.gone > 0 || g.state.burn > 0, `풀 ${hi}`).toBe(hi !== 3);
    }
  });
  it("울타리만 한 것은 넘겨 뻗는다", () => {
    const { w, p } = at(0.88), a = w.add("pail", 16.1, 15);
    run(w, 0.4, (n) => ({ grab: n === 1 }));
    expect(p.hold).toBe(a.id);
  });
});
