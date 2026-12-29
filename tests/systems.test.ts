// World에 붙는 함수 묶음들의 이름이 겹치면 뒤의 것이 앞의 것을 소리 없이 덮는다.
import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
it("함수 묶음끼리 이름이 겹치지 않는다", () => {
  const seen = new Map<string, string>(), twice: string[] = [];
  for (const f of readdirSync("src/sim").filter((n) => n.endsWith(".ts") && n !== "world.ts")) {
    const s = readFileSync(`src/sim/${f}`, "utf8"), at = s.search(/^export const \w+ = \{$/m);
    if (at < 0) continue;
    for (const m of s.slice(at).matchAll(/^  (\w+)\((?:this: World|b: Body|p: Player)/gm)) seen.has(m[1]) ? twice.push(`${m[1]}: ${seen.get(m[1])}, ${f}`) : seen.set(m[1], f);
  }
  expect(seen.size).toBeGreaterThan(80);
  expect(twice).toEqual([]);
});
