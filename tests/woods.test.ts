import { describe, expect, it } from "vitest";
import { lastOf, toughOf } from "../src/sim/elements";
import { packOf, RECIPES } from "../src/sim/craft";
import { ALL, anyOf, CROPS, FUELS, type Item, ITEM, TAGS, WOODEN_KEYS } from "../src/sim/items";
import { inWood, WOOD_KEYS, woodOf, WOODS } from "../src/sim/woods";
import { IDLE, type Input, World } from "../src/sim/world";

const make = () => {
  const w = new World({ w: 40, h: 40, high: () => false, blocks: [] }), p = w.join(1, 20, 20);
  for (const k of ALL) p.bag[k] = 0;
  p.yaw = 0;
  return { w, p };
};
const run = (w: World, n: number, f: (i: number) => Partial<Input> = () => ({})) => { for (let i = 0; i < n; i++) w.tick(new Map([[1, { ...IDLE, ...f(i) }]])); };
const once = (q: Partial<Input>) => (i: number) => (i === 0 ? q : {});
const count = (w: World, k: Item) => w.me.bag[k] + w.loot.filter((l) => l.kind === k).reduce((a, l) => a + (l.n ?? 1), 0) + w.solid.filter((b) => b.kind === "log" && b.gone <= 0 && packOf(b) === k).length;
const tree = (w: World, name: string) => w.addFixture(20, 18.8, 0, 0.3, 3, "tree", 150, { name, blocks: [], stump: true });

describe("나무의 종류", () => {
  it("벤 나무에 맞는 통나무 셋과 나뭇가지가 나오고, 판자는 나오지 않는다", () => {
    for (const [name, wood] of [["tree-0", "pine"], ["tree-1", "oak"], ["tree-blossom", "cherry"]] as const) {
      const { w } = make(), t = tree(w, name);
      w.fell(t, 0, -1, 1), run(w, 200);
      expect(count(w, inWood("trunk", wood)), name).toBe(3);
      expect(count(w, "stick")).toBeGreaterThan(0);
      for (const k of TAGS["#plank"]) expect(count(w, k)).toBe(0);
      w.uproot(t);
      expect(count(w, inWood("trunk", wood)), name).toBe(4);
    }
  });
  it("타던 나무는 숯이 섞이고, 다 탄 나무는 숯만 남는다", () => {
    for (const [burnt, trunks, coal] of [[false, 1, 2], [true, 0, 4]] as const) {
      const { w } = make(), t = tree(w, "tree-0");
      burnt ? (t.burnt = true) : (t.state.burn = 20);
      w.fell(t, 0, -1, 1), run(w, 200);
      expect([count(w, "trunkPine"), count(w, "coal")]).toEqual([trunks, coal]);
    }
  });
  it("나뭇가지는 나뭇가지를, 덤불도 나뭇가지를 준다", () => {
    const { w } = make();
    w.lose(w.addFixture(10, 10, 0, 0.3, 0.3, "wood", 12, { name: "branch", blocks: [], once: true }), "broke");
    expect(w.loot.every((l) => l.kind === "stick") && w.loot.length > 0).toBe(true);
    w.loot = [];
    w.lose(w.addFixture(12, 10, 0, 0.6, 0.8, "leaf", 1, { name: "bush", blocks: [], once: true }), "cut");
    expect(w.loot.map((l) => l.kind)).toEqual(["stick"]);
  });
  it("통나무는 톱질대에서만 켜지고, 그 나무의 판자가 된다", () => {
    for (const wood of WOOD_KEYS) {
      const { w, p } = make(), trunk = inWood("trunk", wood), plank = inWood("plank", wood);
      p.bag[trunk] = 1;
      run(w, 150, once({ craft: { make: plank, count: 1 } }));
      expect([p.bag[trunk], p.bag[plank]]).toEqual([1, 0]);
      w.build("saw", 20, 18.9);
      run(w, 150, once({ craft: { make: plank, count: 1 } }));
      expect([p.bag[trunk], p.bag[plank]], wood).toEqual([0, 3]);
    }
  });
  it("그 나무의 판자로만 그 나무의 물건을 만들고, 통은 참나무로만 만든다", () => {
    const { w, p } = make();
    w.build("bench", 21.2, 20), (p.bag.plankPine = 20), (p.bag.rope = 9);
    run(w, 90, once({ craft: { make: "crate", count: 1 } })), run(w, 120, once({ craft: { make: "tub", count: 1 } }));
    expect([p.bag.crate, p.bag.tub, p.bag.plankPine]).toEqual([0, 0, 20]);
    run(w, 90, once({ craft: { make: "cratePine", count: 1 } }));
    expect([p.bag.cratePine, p.bag.plankPine]).toEqual([1, 16]);
  });
  it("아무 통나무나 되는 것은 싼 것부터 섞어 쓴다", () => {
    const { w, p } = make();
    for (const k of TAGS["#trunk"]) p.bag[k] = 1;
    p.bag.stone = 2;
    run(w, 130, once({ craft: { make: "saw", count: 1 } }));
    expect([p.bag.saw, TAGS["#trunk"].reduce((a, k) => a + p.bag[k], 0)]).toEqual([1, 1]);
  });
  it("소나무 물건은 가볍고 무르고 잘 타며, 챙겨도 저장해도 소나무다", () => {
    const { w, p } = make(), a = w.build("crate", 10, 10, 0, "oak"), b = w.build("crate", 13, 10, 0, "pine");
    expect(b.mass).toBeLessThan(a.mass), expect(b.hp).toBeLessThan(a.hp), expect(lastOf(b)).toBeLessThan(lastOf(a)), expect(toughOf(b)).toBeLessThan(toughOf(a));
    const v = make().w;
    v.load(JSON.parse(JSON.stringify(w.save())));
    expect(v.solid.filter((q) => q.made && q.gone <= 0).map((q) => [q.wood, q.mass, q.hp])).toEqual([["oak", a.mass, a.hp], ["pine", b.mass, b.hp]]);
    w.stow(p, b), expect([p.bag.cratePine, p.bag.crate]).toEqual([1, 0]);
    // 같은 자리의 몸을 다른 나무가 도로 쓰지 않는다
    expect(w.build("crate", 16, 10, 0, "cherry").id).not.toBe(b.id);
    w.lose(a, "broke"), expect(w.loot.every((l) => l.kind === "plank")).toBe(true);
    w.loot = [], w.lose(w.build("chest", 20, 10, 0, "pine"), "broke"), expect(w.loot.every((l) => l.kind === "plankPine")).toBe(true);
  });
  it("모든 나무 물건은 이름이 다르고, 놓으면 제 것으로 돌아온다", () => {
    const names = ALL.map((k) => ITEM[k].name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    for (const k of ALL) if (ITEM[k].place) expect(packOf({ kind: ITEM[k].place!, wood: ITEM[k].wood }), k).toBe(k);
    for (const k of WOODEN_KEYS) for (const w of WOOD_KEYS) expect(ITEM[inWood(k, w)].name).toContain(WOODS[w].name);
    for (const k of Object.keys(CROPS)) expect(WOODS[woodOf(k)]).toBeTruthy();
  });
  it("도끼로 통나무를 치면 장작이 되고, 장작이 판자보다 오래 탄다", () => {
    const { w, p } = make(), b = w.build("log", 20, 19, 0, "oak");
    expect(b.lying).toBe(true);
    run(w, 200, (i) => ({ wield: 1, deed: i === 3 ? "chop" : null, mark: `b${b.id}` }));
    expect(b.gone).toBeGreaterThan(0);
    expect(count(w, "firewood")).toBe(2);
    expect(ITEM.firewood.fuel!).toBeGreaterThan(ITEM.plank.fuel!);
    expect(FUELS.length).toBeGreaterThan(5), expect(p.act).toBeTruthy();
  });
  it("꼬치에 채소, 버섯, 과일을 꿰어 굽는다. 싼 재료부터 쓴다", () => {
    for (const [k, tag] of [["kebab", "#veg"], ["kebabMush", "#mush"], ["kebabFruit", "#fruit"]] as const) {
      const { w, p } = make(), all = anyOf(tag);
      w.build("campfire", 20, 18.8).state.burn = 100;
      (p.bag.skewer = 1), (p.bag[all[0]] = 2), (p.bag[all.at(-1)!] = 2);
      run(w, 130, once({ craft: { make: k, count: 1 } }));
      expect([p.bag[k], p.bag.skewer, p.bag[all[0]], p.bag[all.at(-1)!]], k).toEqual([1, 0, 0, 1]);
      expect(all.length).toBeGreaterThan(8);
    }
  });
  it("처음부터 주운 것만으로 판자까지 간다", () => {
    // 나무 둘과 돌이면 톱질대를 만들고, 판자를 켜고, 작업대를 놓을 수 있다
    const cost = (k: Item) => RECIPES.find((r) => r.make === k)!;
    expect(Object.keys(cost("saw").needs).every((k) => k === "#trunk" || k === "stone")).toBe(true);
    for (const k of ["torch", "campfire", "skewer", "saw", "pot", "log"] as Item[]) expect(Object.keys(cost(k).needs).some((q) => q.includes("plank")), k).toBe(false);
  });
});
