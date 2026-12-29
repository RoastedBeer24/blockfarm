import { describe, expect, it } from "vitest";
import { keep, peek } from "../src/play/saves";
import { PRESETS } from "../src/looks";
import { World } from "../src/sim/world";

const yard = () => new World({ w: 30, h: 30, high: () => false, blocks: [], zones: [] });
/** 저장 하나를 망가뜨려 적고 다시 읽는다. */
const broken = (hurt: (q: any) => void) => {
  const w = yard();
  w.join(1, 15, 15), (w.money = 77);
  const q = JSON.parse(JSON.stringify({ w: w.save(), slots: ["sword", "carrot"], look: PRESETS[0].look, name: "시험", at: 5 }));
  hurt(q), keep(0, q);
  return peek(0);
};
describe("망가진 저장", () => {
  it("멀쩡한 저장은 그대로 읽는다", () => {
    const q = broken(() => {})!;
    expect([q.w.money, q.slots, q.name]).toEqual([77, ["sword", "carrot"], "시험"]);
  });
  it("어느 값이 없거나 비어 있어도 불러올 수 있다", () => {
    const names = Object.keys(broken(() => {})!.w).filter((k) => k !== "v");
    for (const k of names) for (const v of [undefined, null]) {
      const q = broken((o) => (o.w[k] = v))!, w = yard();
      w.join(1, 15, 15);
      expect(() => w.load(q.w), k).not.toThrow();
      expect([w.money, w.day, w.me.can, w.clock, w.me.x].every(Number.isFinite), k).toBe(true);
    }
  });
  it("없는 물건이 적힌 칸은 비우고, 모습이 없으면 처음 모습으로 한다", () => {
    const q = broken((o) => ((o.slots = ["없는것", 5, "axe"]), delete o.look))!;
    expect(q.slots).toEqual([null, null, "axe"]);
    expect(q.look.parts).toEqual(PRESETS[0].look.parts);
  });
});
