import { expect, it } from "vitest";
import { GEAR, PRESETS, TABS, upgrade } from "../src/looks";
it("머리에 쓰는 것은 꾸미기에 없고, 옛 저장의 모자는 벗겨진다", () => {
  expect(TABS.flatMap((t) => t.slots).some((s) => GEAR.has(s))).toBe(false);
  expect(PRESETS.filter((p) => p.look.parts.hat)).toHaveLength(0);
  const old = upgrade({ parts: { hair: "hair-bald", hat: "hat-witch" } });
  expect([old.parts.hat, old.parts.hair]).toEqual(["", "hair-bald"]);
});
it("차림마다 서로 다른 기본 이름이 있다", () => {
  const who = PRESETS.map((p) => p.name);
  expect(new Set(who).size).toBe(who.length);
  expect(who.every((n) => n.length > 0 && n.length <= 10)).toBe(true);
});
