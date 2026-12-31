// 73판 뒤의 전체 점검에서 찾은 것들.
import { describe, expect, it } from "vitest";
import { born } from "../src/sim/creatures";
import { ARTS } from "../src/sim/arts";
import { merge } from "../src/play/net";
import { type Body, IDLE, type Input, KINDS, World } from "../src/sim/world";

const make = (gaps: object[] = []) => { const w = new World({ w: 40, h: 40, high: () => false, blocks: [], gaps, seasons: true } as never), p = w.join(1, 20, 24); (w.flowing = false), (w.forced = "sun"), (w.called = w.day), (p.yaw = 0); return { w, p }; };
const T = (w: World, n: number, i: Partial<Input> = {}) => { for (let k = 0; k < n; k++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...i } as Input]))); };
const crow = (w: World, x: number, z: number, y: number): Body => { w.arrive("crow", 0); const [b, ...rest] = w.solid.filter((o) => o.kind === "crow"); rest.forEach((o) => (o.gone = 1e9)); Object.assign(b, { x, z, y, vx: 0, vy: 0, vz: 0 }); if (y < 1) Object.assign(b.life!, { mood: "eat", t: 0, wait: 99 }), (b.life!.raid!.goal = { what: "rest", id: 0, x, z } as never); return b; };

describe("맞아야 할 것이 맞는다", () => {
  it("땅에 앉은 까마귀도 날아가는 주문에 맞는다", () => {
    for (const kind of ["frost", "volt", "fire", "dark", "knife"] as const) {
      const { w, p } = make(), b = crow(w, 20, 20, 0);
      (p.far = 4), (p.foe = b.id), w.hurl(p, kind, { power: 10, reach: 8 } as never), T(w, 40);
      expect([kind, b.left < b.hp || b.gone > 0]).toEqual([kind, true]);
    }
  });
  it("꿰뚫는 화살은 가리킨 높이로 난다. 가리킨 것이 없으면 곧게 난다", () => {
    const { w, p } = make(), b = crow(w, 20, 19, 2.9), m = Object.values(ARTS).map((a) => a.blow).find((q) => q.shot?.pass)! as never;
    p.bag.arrow = 5, p.foe = b.id, w.shoot(p, m, 0, 5, 1), expect(w.arrows[0].vy).toBeGreaterThan(2);
    p.foe = null, w.shoot(p, m, 0, 5, 1), expect(w.arrows[1].vy).toBe(0);
  });
  it("가리킨 염소는 저주와 흡수가 고른다. 가리키지 않으면 고르지 않는다", () => {
    const { w, p } = make(), g = w.add("goat", 20, 21.5); g.life = born(20, 21.5, -1, 1e9, 0);
    p.far = 2.5, p.foe = null, expect(w.chosen(p, 6)).toBeNull();
    p.foe = g.id, expect(w.chosen(p, 6)).toBe(g);
    w.pickRound(p, 4), expect(p.round?.id).toBe(g.id);
  });
});
describe("땅에서 난 일은 하늘에 닿지 않는다", () => {
  it("번개, 냉기, 폭발, 쓰러지는 나무", () => {
    for (const way of ["zap", "frost", "blast", "timber"] as const) {
      const { w } = make(), b = crow(w, 20, 18, 4), s = w.add("slime", 20.6, 18); s.life = born(20.6, 18, -1, 99, 0);
      if (way === "zap") w.zap(20, 18.4); else if (way === "frost") w.frost(20, 18.4, 2);
      else if (way === "blast") { const o = w.add("oil", 20, 18.6); o.fill = { liquid: "oil", kg: 20, leak: 0 }, w.blast(o); }
      else w.timber({ x: 20.3, z: 20.5, dx: 0, dz: -1, by: 1, coal: 0 });
      expect([way, b.left, !!b.state.ice]).toEqual([way, b.hp, false]);
      expect([way, s.left < s.hp || !!s.state.ice || s.gone > 0]).toEqual([way, true]);
    }
  });
});
describe("언 동물", () => {
  it("하던 공격이 끊긴다", () => {
    const { w } = make([{ x: 20, z: 38, dx: 0, dz: 1 }]); w.arrive("bear", 0);
    const b = w.solid.find((o) => o.kind === "bear")!; Object.assign(b, { x: 20, z: 21 }), Object.assign(b.life!, { mood: "charge", act: "swipe", t: 0, wait: 0.5 }), (b.state.ice = 2);
    T(w, 3), expect([b.life!.mood, b.life!.act]).toEqual(["stun", undefined]);
  });
  it("뛰어넘던 것은 공중에 멈추지 않는다", () => {
    const { w } = make([{ x: 20, z: 38, dx: 0, dz: 1 }]); w.arrive("gorani", 0);
    const b = w.solid.find((o) => o.kind === "gorani")!; Object.assign(b, { x: 10, z: 10 }), w.vault(b, b.life!, 10, 12, 0.55), T(w, 14), (b.state.ice = 4), T(w, 40);
    expect(b.y).toBeLessThan(0.05), expect(b.z).toBeCloseTo(12, 0);
  });
});
describe("그 밖에", () => {
  it("밀치기 미리보기는 진짜 얼음을 건드리지 않는다", () => {
    const { w, p } = make(), b = w.add("boulder", 20, 22.5); let n = 0;
    w.sinkHole = () => void n++, w.plop = () => void n++;
    w.foresee(p, b, 0), expect(n).toBe(0);
  });
  it("던져져 죽은 염소도 되살아나면 걷는다", () => {
    const { w } = make(), g = w.add("goat", 12, 12); g.life = born(12, 12, 0, 1e9, 0);
    w.zones = [{ name: "", x0: 5, z0: 5, x1: 17, z1: 17, foe: "goat", max: 1, every: 1, t: 0 } as never], Object.assign(g, { gone: 1e9, hurled: true });
    for (let i = 0; i < 300 && g.gone > 0; i++) T(w, 1);
    expect([g.gone, !!g.hurled]).toEqual([0, false]);
  });
  it("돌아가던 곰은 이어진 돌담 울타리에 갇히지 않는다", () => {
    for (const x0 of [16, 18, 20]) {
      const { w, p } = make([{ x: 20, z: 38, dx: 0, dz: 1 }]); (p.x = 3), (p.z = 3);
      for (let x = 0; x < 8; x++) for (const [a, c] of [[x, 0], [x, 7], [0, x], [7, x]]) if (!w.tileAt(x0 + a + 0.5, 20 + c + 0.5)) w.setTile("dike", x0 + a + 0.5, 20 + c + 0.5);
      for (const t of w.tiles) w.link(t.x, t.z);
      w.arrive("bear", 0); const b = w.solid.find((o) => o.kind === "bear")!;
      Object.assign(b, { x: x0 + 4, z: 24, y: 0 }), Object.assign(b.life!, { mood: "idle", t: 0, wait: 0.1 }), Object.assign(b.life!.raid!, { leave: true, t: 5 });
      expect(w.tiles.length, "담").toBeGreaterThan(20);
      let n = 0; for (; n < 60 * 60 && b.gone <= 0; n++) T(w, 1);
      expect(n, `${x0}`).toBeLessThan(60 * 45);
    }
  });
});
describe("저장과 함께하기", () => {
  const again = (w: World, to = make([{ x: 20, z: 38, dx: 0, dz: 1 }]).w) => (to.load(JSON.parse(JSON.stringify(w.save()))), to);
  it("거둔 것은 묶어 보내도 거둔 것이다", () => { expect(merge([{ ...IDLE, use: true }, { ...IDLE, halt: true }, { ...IDLE }]).halt).toBe(true); });
  it("활을 가진 손님이 나가도 농장에서 얻은 화살은 남는다", () => {
    const { w } = make(), g = w.join(2, 22, 24); Object.assign(g, { guest: true, tag: "x/ranger", outfitted: true, calling: "ranger" }), (g.bag.arrow = 22);
    for (let k = 0; k < 8; k++) w.arrows.push({ id: 900 + k, who: 2, x: 20 + k * 0.3, y: 0, z: 20, vx: 0, vy: 0, vz: 0, t: 0, power: 1, push: 0, pass: 0, hit: [], stuck: true } as never);
    const all = (o: World) => o.arrows.length + o.loot.filter((l) => l.kind === "arrow").reduce((a, l) => a + (l.n ?? 1), 0);
    expect(all(again(w))).toBe(10), w.leave(2), expect(all(w)).toBe(10), expect(w.arrows.every((a) => a.who === 0)).toBe(true);
  });
  it("나간 사람의 주문은 농장 주인이 받는다", () => {
    const { w, p } = make(); w.join(2, 22, 24), (w.ordered = { seedCarrot: 1 }), (w.orders = [[2, "seedCarrot"]]), w.leave(2), w.join(2, 22, 24);
    const was = p.bag.seedCarrot; w.dawn("sleep"), expect(p.bag.seedCarrot).toBe(was + 1);
  });
  it("소리가 난 뒤에 자거나 저장해도 그 동물은 온다", () => {
    const { w } = make([{ x: 20, z: 38, dx: 0, dz: 1 }]); (w.called = w.day), w.addPlot(20.5, 30.5), w.summon("boar");
    expect(again(w).called).toBe(w.day - 1), expect(w.nightly()?.kind).toBe("boar");
  });
  it("세워 둔 통나무는 불러와도 서 있다", () => {
    const { w } = make(), a = w.build("log", 10, 10), b = w.build("log", 14, 10); (a.lying = false), (a.h = KINDS.log.h);
    const got = again(w).solid.filter((o) => o.kind === "log" && o.gone <= 0).sort((c, d) => c.x - d.x);
    expect(got.map((o) => [!!o.lying, o.h])).toEqual([[false, KINDS.log.h], [true, b.h]]);
  });
});
