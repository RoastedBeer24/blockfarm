// 함께하기: 같은 입력이면 같은 세상이고, 도중에 옮겨 적어도 이어서 같다. 여럿일 때의 규칙.
import { ART_LIST } from "../src/sim/arts";
import { TOOLS } from "../src/sim/weapons";
import { describe, expect, it } from "vitest";
import { RECIPES } from "../src/sim/craft";
import { ALL, ITEM } from "../src/sim/items";
import { type Deed, IDLE, type Input, RULES, type World } from "../src/sim/world";
import { village } from "./village";

const DEEDS: Deed[] = ["lift", "harvest", "plant", "stoke", "wash", "draw", "cook", "coat", "chop", "mine", "clear", "shake", "water", "fill", "till", "raze", "place", "stow", "light", "snuff", "sleep"], PLACED = ALL.filter((k) => ITEM[k].place);
/** 사람마다 아무 입력이나. 세상을 보지 않으므로 어느 쪽에서 돌려도 같다. */
function* noise(seed: number): Generator<(id: number) => Input> {
  let r = seed * 7919;
  const dice = (n: number) => ((r = (r * 48271) % 2147483647), r % n), way = new Map<number, [number, number]>();
  for (let n = 0; ; n++) yield (id) => {
    if (n % 40 === 0 || !way.has(id)) way.set(id, [dice(3) - 1, dice(3) - 1]);
    const [mx, mz] = way.get(id)!, deed = dice(40) === 0 ? DEEDS[dice(DEEDS.length)] : null;
    return { ...IDLE, mx: deed ? 0 : mx, mz: deed ? 0 : mz, run: dice(3) === 0, use: dice(70) === 0 || n % 200 < 60 * +(id % 2 === seed % 2), guard: n % 150 < 50, grab: dice(120) === 0, roll: dice(150) === 0, jump: dice(150) === 0, shove: dice(150) === 0, skill: dice(200) === 0 ? dice(3) : -1, deed, pour: dice(2) === 0, wield: dice(250) === 0 ? dice(17) : null, item: deed === "place" ? PLACED[dice(PLACED.length)] : (["can", "seedCarrot", null, "flint"] as const)[dice(4)], craft: dice(200) === 0 ? { make: RECIPES[dice(RECIPES.length)].make, count: 2 } : null, aim: dice(3) === 0 ? dice(628) / 100 : null };
  };
}
const crowd = () => {
  const w = village();
  w.join(2, 15.5, 13), w.join(3, 16.8, 13.4), w.join(4, 14.6, 15.4);
  for (const p of w.players) for (const k of ALL) p.bag[k] = 6;
  w.players.forEach((p, i) => (p.calling = (["wizard", "bard", "paladin", "druid"] as const)[i]));
  // 새 무기와 스킬도 섞어 쓴다
  for (const p of w.players) (p.own = TOOLS.flatMap((q) => (q.arm ? [q.arm] : []))), p.own.push("shield"), (p.shield = p.id % 2 === 0), (p.taught = ART_LIST.map(([k]) => k)), TOOLS.forEach((q) => q.arm && (p.sets[q.arm] = [...ART_LIST.filter(([, a]) => a.fits.includes(q.breed!)).map(([k]) => k).slice(-3)]));
  return w;
};
const step = (w: World, f: (id: number) => Input) => w.tick(new Map(w.players.map((p) => [p.id, f(p.id)])));

describe("같은 입력, 같은 세상", () => {
  it("넷이 마구 놀아도 두 곳의 계산이 끝까지 같고, 도중에 들어온 곳도 이어서 같다", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const a = crowd(), b = crowd(), rows = noise(seed);
      let late: World | null = null;
      for (let n = 0; n < 60 * 40; n++) {
        const f0 = rows.next().value as (id: number) => Input, said = new Map([1, 2, 3, 4].map((id) => [id, f0(id)])), f = (id: number) => said.get(id)!;
        step(a, f), step(b, f), late && step(late, f);
        if (n % 700 === 650) (late = village()), late.restoreAll(a.snapshot());
        if (n % 60 === 0) {
          expect(b.print(), `씨 ${seed} 틱 ${n}`).toBe(a.print());
          if (late) expect(late.print(), `도중에 들어온 곳, 씨 ${seed} 틱 ${n}`).toBe(a.print());
        }
      }
    }
  });
});
describe("여럿일 때", () => {
  const quiet = (n: number, w: World, f: (id: number, i: number) => Partial<Input> = () => ({})) => {
    const seen: string[] = [];
    for (let i = 0; i < n; i++) w.tick(new Map(w.players.map((p) => [p.id, { ...IDLE, ...f(p.id, i) }]))), seen.push(...w.events.map((e) => e.type));
    return seen;
  };
  it("사람끼리 파고들지 않는다", () => {
    const w = village();
    w.join(2, 17, 13);
    let near = 9;
    for (let i = 0; i < 240; i++) quiet(1, w, (id) => ({ mx: id === 1 ? 1 : -1, run: true })), (near = Math.min(near, Math.hypot(w.players[0].x - w.players[1].x, w.players[0].z - w.players[1].z)));
    expect(near).toBeGreaterThan(RULES.head * 2 - 0.02);
  });
  it("모두 누워야 날이 넘어간다. 일어나면 기다림이 풀린다", () => {
    const w = village();
    w.flowing = false;
    w.join(2, 17, 13);
    const [a, b] = w.players;
    w.rest(a);
    expect([w.day, a.bed]).toEqual([1, true]);
    quiet(5, w, (id) => ({ mx: id === 1 ? 1 : 0 }));
    expect(a.bed).toBe(false);
    w.rest(a), w.rest(b);
    expect([w.day, a.bed, b.bed]).toEqual([2, false, false]);
  });
  it("한 사람이 쓰러져도 남은 사람은 이어 하고, 자면 아침에 일어난다", () => {
    const w = village();
    w.flowing = false;
    w.join(2, 17, 13);
    const [a, b] = w.players;
    a.health = 0;
    quiet(30, w, () => ({ mx: 1 }));
    expect([w.day, a.down, b.speed > 0]).toEqual([1, true, true]);
    w.rest(b);
    expect([w.day, a.down, a.health, b.health]).toEqual([2, false, 60, 100]);
  });
  it("나가면 들고 있던 것을 놓고, 기다리던 사람만 남으면 날이 넘어간다", () => {
    const w = village();
    w.join(2, 17, 13);
    const jar = w.bodies.find((q) => q.kind === "jar")!;
    w.pickUp(w.players[1], jar);
    w.rest(w.players[0]);
    // 날은 다음 순간에 넘어간다. 그래야 화면과 저장도 안다
    w.leave(2), w.tick(new Map());
    expect([jar.by, w.players.length, w.day]).toEqual([0, 1, 2]);
  });
});
describe("함께하는 살림", () => {
  it("주문한 씨앗은 주문한 사람에게만, 산 만큼만 온다", () => {
    const w = crowd(), order = (id: number, trade: Input["trade"]) => w.tick(new Map([[id, { ...IDLE, trade }]]));
    w.money = 1000;
    const had = w.players.map((p) => p.bag.seedCarrot);
    order(2, { buy: "seedCarrot" }), order(2, { buy: "seedCarrot" }), order(3, { buy: "seedCarrot" }), order(4, { buy: "seedCarrot" });
    order(2, { undo: "seedCarrot" });
    expect(w.money).toBe(1000 - 3 * ITEM.seedCarrot.cost!);
    // 넷째는 아침이 오기 전에 나간다. 그 몫은 농장 주인이 받는다
    w.leave(4), w.dawn("late");
    expect(w.players.map((p, i) => p.bag.seedCarrot - had[i])).toEqual([1, 1, 1]);
    w.dawn("late"), expect(w.players[0].bag.seedCarrot - had[0]).toBe(1);
  });
});
