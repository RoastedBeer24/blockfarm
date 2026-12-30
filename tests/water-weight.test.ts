// 물과 무게와 부딪힘의 빈칸을 찾는다. 물건마다 방법마다 짐작대로 되는지 전부 잰다.
import { describe, expect, it } from "vitest";
import { DEPTH, flameOf } from "../src/sim/elements";
import { canLift, NATURE, throwFar } from "../src/sim/matter";
import type { Block } from "../src/sim/shape";
import { type Body, IDLE, type Input, type Kind, KINDS, TICK, World, yawOf } from "../src/sim/world";

const E = yawOf(1, 0);
const make = (blocks: Block[] = []) => {
  const w = new World({ w: 40, h: 30, high: () => false, blocks });
  w.join(1, 10, 15).yaw = E;
  return w;
};
type Seen = World["events"];
const run = (w: World, s: number, f: (n: number) => Partial<Input> = () => ({})): Seen => {
  const seen: Seen = [];
  for (let n = 0; n < s / TICK; n++) w.tick(new Map([[1, { ...IDLE, ...f(n) }]])), seen.push(...w.events);
  return seen;
};
const hold = (w: World, kind: Kind, kg = 0) => {
  const p = w.players[0], b = w.add(kind, 0, 0);
  (p.hold = b.id), (b.by = p.id);
  if (b.fill) (b.mass += kg - b.fill.kg), (b.fill.kg = kg), (b.fill.liquid = "water");
  return b;
};
const box = (x: number, z: number, r: number, hi: number): Block => ({ p: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], lo: 0, hi });
const FIX: [string, "wood" | "tree" | "leaf" | "straw", number][] = [["fence", "wood", 30], ["sign", "wood", 34], ["tree-0", "tree", 150], ["bush", "leaf", 1], ["carrot", "leaf", 1], ["scarecrow", "straw", 24]];
const fixture = (w: World, name: string, x = 12, h = 0.9) => {
  const [, mat, hp] = FIX.find((q) => q[0] === name)!;
  return w.addFixture(x, 15, 0, 0.3, h, mat, hp, { name, blocks: [], safe: name === "carrot" });
};
const LOOSE = (Object.keys(KINDS) as Kind[]).filter((k) => !KINDS[k].fixed && k !== "slime");
const WOODEN = (Object.keys(KINDS) as Kind[]).filter((k) => !["fixture", "grass", "slime"].includes(k) && NATURE[KINDS[k].mat].ignite);
const table = (name: string, f: () => string[]) => it(name, () => expect(f().join(" | ")).toBe(""));

describe("물", () => {
  const targets = (): [string, (w: World) => Body][] => [...WOODEN.map((k) => [k, (w: World) => w.add(k, 12, 15)] as [string, (w: World) => Body]), ...FIX.map(([n]) => [n, (w: World) => fixture(w, n)] as [string, (w: World) => Body])];
  const burning = (b: Body) => (b.state.burn = 20);
  const douse = (name: string, f: (w: World, b: Body) => (n: number) => Partial<Input>) => table(`${name}: 타던 것이 꺼지고 젖는다`, () => targets().flatMap(([n, add]) => {
    const w = make(), b = add(w);
    if (n === "oil") return [];
    b.kind === "fixture" ? (w as unknown as { kindle(b: Body): void }).kindle(b) : burning(b);
    run(w, 1.2, f(w, b));
    return b.gone > 0 ? [] : b.state.burn > 0 ? [`${n} 안 꺼짐`] : b.state.wet <= 0 ? [`${n} 안 젖음`] : [];
  }));
  douse("양동이로 끼얹기", (w) => (hold(w, "pail", 8), (n) => ({ use: n === 0, pour: true, aim: E, far: 2 })));
  douse("물 항아리 던지기", (w) => (hold(w, "jar", 3), (n) => ({ use: n === 0, aim: E, far: 2 })));
  table("물은 타는 자리에 닿아야 끈다: 얕은 웅덩이는 낮은 것만, 샘은 발목 높이까지 끈다", () => (["film", "pool"] as const).flatMap((deep) => targets().flatMap(([n, add]) => {
    const w = make(), b = add(w);
    if (n === "oil") return [];
    b.kind === "fixture" ? (w as unknown as { kindle(b: Body): void }).kindle(b) : burning(b);
    w.puddles.push({ id: 9, x: b.x, z: b.z, r: 1, t: 30, ...(deep === "pool" && { spring: 1 }) });
    run(w, 0.5);
    const out = flameOf(b).low <= DEPTH[deep];
    return b.gone > 0 || b.state.burn > 0 !== out ? [] : [`${deep} ${n} ${out ? "안 꺼짐" : "꺼짐"}`];
  })));
  it("양동이 물은 불에 맞아야 끈다. 곁에 부으면 꺼지지 않는다", () => {
    for (const [far, lit] of [[2, false], [1, true]] as const) {
      const w = make(), t = w.add("torch", 12, 15);
      t.state.burn = 300, hold(w, "pail", 8);
      run(w, 1.6, (n) => ({ use: n === 0, pour: true, aim: E, far }));
      expect(t.state.burn > 0).toBe(lit);
    }
  });
  it("누운 횃불은 막대가 젖어서는 꺼지지 않고, 머리가 물에 닿으면 꺼진다", () => {
    for (const [side, lit] of [[1, true], [-1, false]] as const) {
      const w = make(), t = w.add("torch", 15, 15);
      (t.lying = true), (t.face = 0), (t.state.burn = 300);
      w.puddles.push({ id: 9, x: 15 + side * 0.42, z: 15, r: 0.4, t: 30, ice: 0 });
      w.flowing = false;
      run(w, 0.1);
      expect(t.state.burn > 0, String(side)).toBe(lit);
    }
  });
  table("젖은 것에는 횃불을 대도 한동안 불이 붙지 않는다", () => targets().flatMap(([n, add]) => {
    const w = make(), b = add(w);
    b.state.burn = 0;
    b.state.wet = 8;
    if (b.kind === "fixture") (w as unknown as { busy: Set<Body> }).busy.add(b);
    w.add("torch", b.x - b.r - 0.2, 15);
    run(w, 1);
    return b.state.burn > 0 ? [n] : [];
  }));
  it("횃불을 물에 던지면 꺼진다", () => {
    const w = make(), t = hold(w, "torch");
    w.puddles.push({ id: 9, x: 13, z: 15, r: 1.2, t: 30 });
    run(w, 2, (n) => ({ use: n === 0, aim: E, far: 3 }));
    expect(t.state.burn).toBe(0);
  });
  it("불붙은 사람이 물에 들어가면 꺼지고, 물을 머리 위로 붓지 않아도 된다", () => {
    const w = make(), p = w.players[0];
    p.state.burn = 4;
    w.puddles.push({ id: 9, x: 11.5, z: 15, r: 1, t: 30, spring: 1 });
    run(w, 0.5, () => ({ mx: 1, run: true }));
    expect(p.state.burn).toBe(0);
  });
  it("불타는 것을 들고 물에 들어가면 꺼진다", () => {
    const w = make(), b = hold(w, "crate");
    b.state.burn = 8;
    w.puddles.push({ id: 9, x: 10, z: 15, r: 1, t: 30, spring: 1 });
    run(w, 0.5, (n) => ({ grab: n === 5 }));
    expect(b.state.burn).toBe(0);
  });
});
describe("무게", () => {
  table("들 수 있는 것은 던지면 그 거리쯤 가고, 바닥에 내려앉는다", () => LOOSE.filter((k) => canLift(10, KINDS[k].mass)).flatMap((k) => {
    const w = make(), b = hold(w, k), far = throwFar(10, b.mass);
    let first = 0;
    run(w, 3, (n) => (!first && !b.by && n > 12 && b.y < 0.15 && (first = b.x), { use: n === 0, aim: E, far: 99 }));
    const went = (first || b.x) - 10;
    return Math.abs(went - far) > 1 ? [`${k} ${went.toFixed(1)}칸 (짐작 ${far.toFixed(1)})`] : b.gone <= 0 && b.y > 0.01 ? [`${k} 떠 있음`] : [];
  }));
  table("밀치면 무거울수록 덜 간다", () => {
    const go = LOOSE.map((k) => {
      const w = make(), b = w.add(k, 10.9, 15);
      run(w, 4, (n) => ({ shove: n === 0, aim: E }));
      // 200kg이 넘는 것(곰)은 혼자 밀어서 밀리지 않는다. 땅에 끌리는 정도는 재질마다 다르므로 나무끼리만 견준다
      return [k, b.gone > 0 ? 99 : b.x - 10.9, b.rolls || b.mat !== "wood" ? 0 : KINDS[k].mass] as const;
    });
    const slide = go.filter((q) => q[2] && q[1] < 99).sort((a, b) => a[2] - b[2]);
    return [...go.filter((q) => q[1] < 0.3 && KINDS[q[0]].mass < 200).map((q) => `${q[0]} 꿈쩍 않음`), ...slide.slice(1).flatMap((q, i) => (q[1] > slide[i][1] + 0.3 ? [`${q[0]}이 ${slide[i][0]}보다 멀리`] : []))];
  });
  it("받치던 것이 없어지면 위의 것이 떨어진다", () => {
    const w = make(), a = w.add("crate", 12, 15), b = w.add("barrel", 12, 15, 0.72);
    run(w, 0.5);
    expect(b.y).toBeGreaterThan(0.6);
    a.left = 0.1;
    a.state.burn = 9;
    run(w, 1.5);
    expect(b.y).toBeLessThan(0.05);
  });
  it("얹힌 것은 밑의 것을 밀면 함께 가거나 떨어진다", () => {
    const w = make(), a = w.add("crate", 11, 15), b = w.add("jar", 11, 15, 0.72);
    run(w, 3, (n) => ({ shove: n === 0, aim: E }));
    expect(b.gone > 0 || b.y < 0.05 || Math.hypot(a.x - b.x, a.z - b.z) < 0.6).toBe(true);
  });
  it("든 것이 무거우면 느리고, 뛰는 높이도 낮다", () => {
    const top = (kind?: Kind) => {
      const w = make(), p = w.players[0];
      if (kind) hold(w, kind);
      let y = 0;
      run(w, 1, (n) => ((y = Math.max(y, p.y)), { jump: n === 0 }));
      return y;
    };
    expect(top("barrel")).toBeLessThan(top() - 0.15);
    expect(top("barrel")).toBeGreaterThan(0.3);
  });
});
describe("부딪힘", () => {
  const wall = (name: string) => {
    const b = box(13, 15, 0.3, name === "tree-0" ? 3 : 0.95), w = make([b]), f = w.addFixture(13, 15, 0, 0.3, b.hi, FIX.find((q) => q[0] === name)![1], FIX.find((q) => q[0] === name)![2], { name, blocks: [b] });
    return { w, f };
  };
  for (const kind of ["barrel", "crate"] as const) it(`${kind}을 던져 울타리와 팻말을 부순다`, () => {
    const out: string[] = [];
    for (const n of ["fence", "sign", "scarecrow"]) {
      const { w, f } = wall(n), b = hold(w, kind);
      w.players[0].x = 11.6;
      // 울타리를 넘기지 않게 바로 그 위를 겨눈다
      const e = run(w, 2, (k) => ({ use: k === 0, aim: E, far: 1.4 }));
      if (f.left >= f.hp && f.gone <= 0) out.push(`${n} 멀쩡함`);
      if (!e.some((q) => (q.type === "hit" || q.type === "broke") && q.target === f.id)) out.push(`${n} 반응 없음`);
      void b;
    }
    expect(out.join(" | ")).toBe("");
  });
  it("던진 것에 맞은 나무가 흔들리고 나뭇가지를 떨군다", () => {
    const { w } = wall("tree-0");
    hold(w, "crate");
    w.players[0].x = 11.4;
    expect(run(w, 2, (k) => ({ use: k === 0, aim: E, far: 9 })).some((q) => q.type === "knock")).toBe(true);
    expect(w.loot.some((l) => l.kind === "stick") || w.players[0].bag.stick > 0).toBe(true);
  });
  it("불타는 것을 던지면 울타리와 나무에도 옮는다", () => {
    for (const n of ["fence", "tree-0"]) {
      const { w, f } = wall(n), b = hold(w, "torch");
      expect(b.state.burn).toBeGreaterThan(0);
      run(w, 7, (k) => ({ use: k === 0, aim: E, far: 3 }));
      expect(f.state.burn > 0 || f.gone > 0, n).toBe(true);
    }
  });
  it("구르는 통은 덤불과 작물을 짓밟고, 풀은 눕힌다", () => {
    const w = make(), b = w.add("barrel", 10.9, 15), f = fixture(w, "bush", 13), c = fixture(w, "carrot", 14.2);
    run(w, 4, (n) => ({ shove: n === 0, aim: E }));
    expect(b.x).toBeGreaterThan(13);
    expect(f.gone).toBeGreaterThan(0);
    expect(c.gone).toBeGreaterThan(0);
  });
  it("높은 데서 떨어진 물건에 맞으면 다친다", () => {
    const w = make(), p = w.players[0], b = w.add("boulder", 10, 15, 5);
    void b;
    run(w, 1.5);
    expect(p.health).toBeLessThan(95);
  });
});
