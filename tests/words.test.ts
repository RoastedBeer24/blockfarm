// 게임 속 글이 실제 계산과 맞는가. 값을 바꾸면 글도 함께 바꾸게 한다.
import { describe, expect, it } from "vitest";
import { tell } from "../src/play/hint";
import { maxHealth, SKILLS, statsOf } from "../src/sim/growth";
import { ALL, CROPS, ITEM, type Item } from "../src/sim/items";
import { IDLE, KINDS } from "../src/sim/world";
import { TOOLS as WEAPONS } from "../src/sim/weapons";
import { TOOLS } from "../src/play/bag";
import { village } from "./village";

const fact = (t: Item, w = village()) => Object.fromEntries(tell(t, w).facts);
describe("글과 계산", () => {
  it("씨앗의 글에 적힌 날수가 맞다", () => {
    for (const k of ALL) if (ITEM[k].seed) {
      const c = CROPS[ITEM[k].seed!], n = [...ITEM[k].about.matchAll(/(\d+)일/g)].map((m) => +m[1]);
      expect(n, k).toEqual(c.again && c.again !== c.days ? [c.days, c.again] : [c.days]);
    }
  });
  it("도구와 그릇의 글에 적힌 수가 맞다", () => {
    const times = (t: "axe" | "pick", i: number) => expect([...new Set(Object.values(WEAPONS[i].bite!))]).toEqual([+TOOLS[t][1].match(/(\d+)배/)![1]]);
    times("axe", 1), times("pick", 2);
    expect(KINDS.water.cap).toBe(+ITEM.tub.about.match(/(\d+)kg/)![1]);
  });
  it("툴팁의 가격은 매력까지 셈한, 실제로 받는 돈이다", () => {
    const w = village();
    w.me.stats = statsOf([10, 10, 10, 10, 10, 18]);
    const money = w.money;
    w.me.bag.carrot = 1, w.tick(new Map([[1, { ...IDLE, trade: { sell: "carrot" } }]])), w.dawn("sleep");
    expect(fact("carrot", w)["가격"]).toBe(`${w.money - money}골드`);
    expect(w.money - money).toBeGreaterThan(ITEM.carrot.price);
  });
  it("전투 레벨의 글에 적힌 체력이 맞다", () => {
    const w = village(), was = maxHealth(w.me);
    w.gain(w.me, "fight", 50);
    expect(maxHealth(w.me) - was).toBe(+SKILLS[2][2].match(/체력 \+(\d+)/)![1]);
    expect(w.me.points).toBe(1);
  });
  it("음식은 최대 체력까지 먹을 수 있고, 가득하면 줄지 않는다", () => {
    for (const con of [8, 10, 14, 20]) {
      const w = village(), p = w.me, most = 100 + Math.floor((con - 10) / 2) * 10;
      p.stats = statsOf([10, 10, con, 10, 10, 10]), (p.bag.apple = 2);
      const bite = () => { for (let i = 0; i < 90; i++) w.tick(new Map([[1, { ...IDLE, eat: i === 0 ? ("apple" as const) : false }]])); };
      p.health = most - 5, bite();
      expect([p.health, p.bag.apple], `건강 ${con}`).toEqual([most, 1]);
      bite(), expect(p.bag.apple, `건강 ${con}, 가득할 때`).toBe(1);
    }
  });
});
