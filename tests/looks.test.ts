import { describe, expect, it } from "vitest";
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

import { existsSync } from "node:fs";
import { BASE, bandOf, type Channel } from "../src/art/dye";
import { BUILD, COLORS, partsOf, POSES, SIZE, SLOTS } from "../src/looks";
import { anims } from "../src/art/model/human/rig";
import { copyLook, keepOutfits, outfits } from "../src/play/saves";
it("고를 수 있는 부품과 자세는 모두 모델과 동작이 있다", () => {
  for (const s of SLOTS) for (const [k] of s.items) if (k) expect(existsSync(`src/art/model/out/${k}.gltf`), k).toBe(true);
  for (const [k] of POSES) expect(anims.some((a) => a.name === k), k).toBe(true);
  for (const s of SLOTS) expect(new Set(s.items.map(([, n]) => n)).size, s.name).toBe(s.items.length);
});
it("칠하는 채널의 기본 색은 서로 겹치지 않는다", () => {
  const seen = new Map<string, string>();
  for (const c of Object.keys(BASE) as Channel[]) for (const q of bandOf(c, BASE[c])) {
    expect(seen.get(q.join()) ?? c, `${c} ${q}`).toBe(c);
    seen.set(q.join(), c);
  }
  expect(new Set(COLORS.map((q) => q.channel)).size).toBe(Object.keys(BASE).length);
});
it("목과 등이 한 칸이던 저장: 망토는 등으로, 목도리는 목으로 간다", () => {
  const cape = upgrade({ parts: { extra: "extra-cape" } }), scarf = upgrade({ parts: { extra: "extra-scarf" } });
  expect([cape.parts.extra, cape.parts.back, scarf.parts.extra, scarf.parts.back]).toEqual(["", "extra-cape", "extra-scarf", ""]);
  expect(partsOf(cape).filter((k) => k === "extra-cape")).toHaveLength(1);
});
it("새로 생긴 색과 몸은 옛 저장에서 눈에 띄지 않는 값이 되고, 이상한 값은 바로잡힌다", () => {
  const q = upgrade({ colors: { hair: "#123456" } });
  expect([q.colors.tip, q.colors.streak, q.build, q.pose]).toEqual(["#123456", "#123456", 1, "idle"]);
  const odd = upgrade({ size: 9, build: -4, pose: "없는 자세" });
  expect([odd.size, odd.build, odd.pose]).toEqual([SIZE[1], BUILD[0], "idle"]);
});
it("내 차림은 담은 그대로 돌아오고, 담은 뒤에 바꿔도 섞이지 않는다", () => {
  const l = copyLook(PRESETS[13].look);
  keepOutfits([l]);
  l.parts.hand = "", l.colors.hair = "#000000";
  expect(outfits()).toEqual([PRESETS[13].look].map((q) => ({ ...q, parts: q.parts })));
});
describe("망가진 모습", () => {
  it("색이 아닌 색, 수가 아닌 키, 글자가 아닌 부품은 처음 값으로 한다", () => {
    const l = upgrade({ parts: { hair: 5, top: null, bang: "bang-short" }, colors: { hair: "red;x", top: 7, skin: "#ffe6d4" }, size: "크게", build: null, pose: 3 } as never);
    expect([l.size, l.build, l.pose, l.colors.skin]).toEqual([1, 1, "idle", "#ffe6d4"]);
    for (const c of Object.values(l.colors)) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    for (const k of Object.values(l.parts)) expect(typeof k).toBe("string");
  });
});
