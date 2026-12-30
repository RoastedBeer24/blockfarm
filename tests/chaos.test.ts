import { RECIPES } from "../src/sim/craft";
import { ALL, ITEM } from "../src/sim/items";
// 하나씩은 멀쩡해도 순서가 섞이면 앞의 일이 뒤로 샌다. 아무 순서로나 마구 하며 지켜야 할 것이 늘 지켜지는지 본다.
import { expect, it } from "vitest";
import { isCrop, type Item } from "../src/sim/items";
import { type Deed, IDLE, type Input, KINDS, RULES, TICK } from "../src/sim/world";

import { village } from "./village";

const PLACED = ALL.filter((k) => ITEM[k].place);
const DEEDS: Deed[] = ["lift", "harvest", "plant", "stoke", "wash", "draw", "cook", "coat", "chop", "mine", "clear", "shake", "water", "fill", "ship", "read", "till", "raze", "place", "stow", "light", "snuff", "craft", "sleep"];
it("아무 순서로 해도 사람이 순간이동하지 않고, 하던 일이 다음 일로 새지 않는다", () => {
  const bad = new Map<string, string>(), note = (k: string, v: string) => bad.has(k) || bad.set(k, v);
  for (let seed = 1; seed <= 24; seed++) {
    let r = seed * 7919;
    const dice = (n: number) => ((r = (r * 48271) % 2147483647), r % n), w = village(), p = w.players[0];
    for (const k in p.bag) p.bag[k as Item] = 5;
    w.giveArms(), w.teachAll(), (p.sets.dagger = ["behind", "dash", "bash"]), (p.sets.rapier = ["retreat", "parry", "bash"]), (p.sets.bow = ["longshot", "fan", "fireshot"]), (p.sets.staff = ["trip", "roar", "spin"]), (p.sets.wand = ["frostbolt", "lightning", "frostring"]), (p.sets.oak = ["thorn", "roots", "rainfall"]), (p.sets.seal = ["cure", "smite", "purify"]), (p.sets.harp = ["discord", "inspire", "lullaby"]), (p.sets.orb = ["firebolt", "fireball", "flamejet"]), (p.sets.tome = ["darkbolt", "curse", "drain"]);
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
      if (dice(300) === 0) i.wield = dice(17), (p.mana = 100);
      if (dice(250) === 0) i.skill = dice(3);
      if (n % 300 < 70 && seed % 2) i.use = true;
      i.guard = n % 200 < 40;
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
      busy = p.act === "none" || p.act === "heat" || p.act === "guard" || p.act === "draw" ? 0 : busy + 1;
      if (busy > 60 * 12) note(`빠져나오지 못함 ${p.act}`, last), (busy = 0);
      if ((p.act === "job") !== !!p.job) note("일과 동작이 어긋남", `${p.act}, ${p.job?.deed}`);
      if (p.job) {
        const j = p.job, b = w.bodies[j.target];
        if (j.deed === "harvest" && !isCrop(b?.fix?.name ?? "")) note("작물이 아닌 것을 거둠", last);
        if (Math.hypot(j.x - p.x, j.z - p.z) > (b?.r ?? 0.6) + 2) note(`먼 것에 손을 댐 (${j.deed})`, `${Math.hypot(j.x - p.x, j.z - p.z).toFixed(1)}칸`);
      }
      if (!p.job && !p.chore && p.act === "none" && i.wield === undefined && p.tool !== tool) note("연장이 저절로 바뀜", `${tool} → ${p.tool} (${last})`);
      if (!p.chore && !p.job) tool = p.tool;
      // 바꾼 바로 그 순간에 일을 시작했으면 바꾼 것을 적어 둔다
      else if (i.wield !== undefined && i.wield === p.tool && p.job && p.job.back === undefined) tool = p.tool;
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
