import { RECIPES } from "../src/sim/craft";
import { ALL, ITEM } from "../src/sim/items";
// 하나씩은 멀쩡해도 순서가 섞이면 앞의 일이 뒤로 샌다. 아무 순서로나 마구 하며 지켜야 할 것이 늘 지켜지는지 본다.
import { expect, it } from "vitest";
import type { Block } from "../src/sim/shape";
import { isCrop, type Item } from "../src/sim/items";
import { type Deed, IDLE, type Input, type Kind, KINDS, RULES, TICK, World } from "../src/sim/world";

const PLACED = ALL.filter((k) => ITEM[k].place);
const DEEDS: Deed[] = ["lift", "harvest", "plant", "stoke", "wash", "draw", "cook", "coat", "chop", "mine", "clear", "shake", "water", "fill", "ship", "read", "till", "raze", "place", "stow", "light", "snuff", "craft", "sleep"];
function village(): World {
  const box = (x: number, z: number, r: number, hi: number): Block => ({ p: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], lo: 0, hi });
  const tree = box(12, 14, 0.25, 3), rock = box(17.5, 16, 0.35, 0.7), bin = box(13.5, 11.5, 0.4, 0.6);
  const w = new World({ w: 30, h: 30, high: () => false, blocks: [tree, rock, bin], places: [{ kind: "well", x: 10, z: 12, r: 0.6 }, { kind: "door", x: 15, z: 10, r: 0.5 }], springs: [{ x: 20, z: 19, r: 1.1, liquid: "water" }, { x: 9, z: 19, r: 1, liquid: "oil" }], zones: [{ name: "들", x0: 20, z0: 20, x1: 28, z1: 28, foe: "slime", max: 2, every: 3 }] });
  w.join(1, 14, 13);
  (["pail", "jar", "barrel", "water", "oil", "crate", "torch", "boulder", "campfire", "spark", "frost"] as Kind[]).forEach((k, i) => w.add(k, 11 + (i % 6) * 1.5, 17.5 + Math.floor(i / 6) * 1.6));
  for (let i = 0; i < 60; i++) w.add("grass", 10 + (i % 12) * 0.9, 20 + Math.floor(i / 12) * 0.7);
  w.addFixture(12, 14, 0, 0.25, 3, "tree", 150, { name: "tree-0", blocks: [tree], stump: true });
  w.addFixture(17.5, 16, 0, 0.35, 0.7, "stone", 90, { name: "rock", blocks: [rock] });
  w.addFixture(13.5, 11.5, 0, 0.4, 0.6, "wood", 80, { name: "bin", blocks: [bin] });
  ["carrot", "tomato", "cabbage", "sunflower"].forEach((name, i) => (w.addFixture(14.5 + i, 14.5, 0, 0.3, 0.7, "leaf", 1, { name, blocks: [], safe: true }).grown = 1));
  return w;
}
it("아무 순서로 해도 사람이 순간이동하지 않고, 하던 일이 다음 일로 새지 않는다", () => {
  const bad = new Map<string, string>(), note = (k: string, v: string) => bad.has(k) || bad.set(k, v);
  for (let seed = 1; seed <= 24; seed++) {
    let r = seed * 7919;
    const dice = (n: number) => ((r = (r * 48271) % 2147483647), r % n), w = village(), p = w.players[0];
    for (const k in p.bag) p.bag[k as Item] = 5;
    let busy = 0, tool = 0, last = "", mx = 0, mz = 0;
    for (let n = 0; n < 60 * 60; n++) {
      if (n % 40 === 0) (mx = dice(3) - 1), (mz = dice(3) - 1);
      const i: Partial<Input> = { mx, mz, run: dice(4) === 0 };
      if (dice(45) === 0) i.deed = DEEDS[dice(DEEDS.length)];
      if (i.deed === "place") i.item = PLACED[dice(PLACED.length)];
      if (i.deed === "raze") i.wield = 2;
      if (dice(160) === 0) i.craft = { make: RECIPES[dice(RECIPES.length)].make, count: 1 + dice(3) };
      i.item = (["can", "seedCarrot", "seedTomato", null, null, "bare"] as const)[dice(6)];
      if (dice(2) === 0) i.at = [p.x + (dice(40) - 20) / 10, p.z + (dice(40) - 20) / 10];
      if (dice(3) === 0) i.mark = w.targets(p).at(-1)?.key ?? null;
      if (i.deed && i.deed !== "sleep") mx = mz = i.mx = i.mz = 0;
      if (dice(90) === 0) i.use = true;
      if (dice(160) === 0) i.grab = true;
      if (dice(200) === 0) i.roll = true;
      if (dice(200) === 0) i.jump = true;
      if (dice(200) === 0) i.shove = true;
      if (dice(300) === 0) i.wield = dice(5);
      if (dice(300) === 0) i.eat = (["carrot", "apple", "gel", "roast"] as Item[])[dice(4)];
      i.pour = dice(2) === 0;
      // 할 만한 것 곁으로 가끔 데려다 놓는다
      if (dice(500) === 0) {
        const b = w.bodies[dice(20)];
        if (p.hold < 0 && p.act === "none") (p.x = b.x + 0.9), (p.z = b.z);
      }
      const x = p.x, z = p.z, act = p.act;
      if (i.deed) last = i.deed;
      w.tick(new Map([[1, { ...IDLE, ...i }]]));
      const step = Math.hypot(p.x - x, p.z - z), slept = w.events.some((e) => e.type === "dawn");
      // 가장 빠른 것은 돌진 찌르기다. 물건에 밀려나는 몫을 조금 더 준다
      if (!slept && step > 0.42) note(`순간이동 (${last}, ${act})`, `${step.toFixed(2)}칸, 씨 ${seed} 틱 ${n}`);
      if ([p.x, p.y, p.z, p.health, p.stamina, w.money].some(Number.isNaN)) note("숫자가 깨짐", last);
      for (const [k, v] of Object.entries(p.bag)) if (v < 0) note(`${k} 개수가 음수`, last);
      busy = p.act === "none" || p.act === "heat" ? 0 : busy + 1;
      if (busy > 60 * 12) note(`빠져나오지 못함 ${p.act}`, last), (busy = 0);
      if ((p.act === "job") !== !!p.job) note("일과 동작이 어긋남", `${p.act}, ${p.job?.deed}`);
      if (p.job) {
        const j = p.job, b = w.bodies[j.target];
        if (j.deed === "harvest" && !isCrop(b?.fix?.name ?? "")) note("작물이 아닌 것을 거둠", last);
        if (Math.hypot(j.x - p.x, j.z - p.z) > (b?.r ?? 0.6) + 2) note(`먼 것에 손을 댐 (${j.deed})`, `${Math.hypot(j.x - p.x, j.z - p.z).toFixed(1)}칸`);
      }
      if (!p.job && !p.chore && p.act === "none" && i.wield === undefined && p.tool !== tool) note("연장이 저절로 바뀜", `${tool} → ${p.tool} (${last})`);
      if (!p.chore && !p.job) tool = p.tool;
      for (const b of w.bodies) {
        if (b.by && w.bodies[p.hold] !== b) note(`손에 없는데 들려 있음 ${b.kind}`, last);
        if (b.gone <= 0 && (Number.isNaN(b.x) || b.y < -0.2 || b.x < 0 || b.x > 30 || b.z < 0 || b.z > 30)) note(`${b.kind}이 밖으로`, `${b.x}, ${b.y}`);
        if (b.fill && (b.fill.kg < -0.01 || b.fill.kg > KINDS[b.kind].cap! + 0.01 || Math.abs(b.mass - KINDS[b.kind].mass - b.fill.kg) > 0.01)) note(`${b.kind} 무게가 어긋남`, `${b.mass}, ${b.fill.kg}`);
      }
      if (p.health < 30) p.health = 100;
      if (n % 600 === 0) p.stamina = RULES.stamina;
    }
  }
  void TICK;
  expect([...bad].map(([k, v]) => `${k}: ${v}`).join("\n")).toBe("");
});
