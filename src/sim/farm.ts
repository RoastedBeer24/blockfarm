// 밭과 하루: 일구고, 심고, 거두고, 밤이 지나면 자란다. World에 붙는 함수들이다.
import { type Herd, owned, petName } from "./stock";
import { isPipe } from "./channel";
import { maxMana } from "./spells";
import { isGain, owns, TOOLS } from "./weapons";
import { isArt, readSets } from "./arts";
import { perk, selfOf } from "./calling";
import { DEPTH } from "./elements";
import { refreshed } from "./species";
import { DEFAULT, levelOf, maxHealth, maxStamina, mod, statsOf } from "./growth";
import { calm } from "./matter";
import { type Bed, fed } from "./crops";
import { type Bag, type Crop, type CropDef, CROPS, isCrop, type Item, ITEM } from "./items";
import { seasonOf, WINTER } from "./season";
import type { Block } from "./shape";
import { KEPT, LASTING } from "./hoist";
import { spread } from "./liquid";
import { CAN, DASH, SHOWER, DAY, LIQUIDS, type Liquid } from "./stuff";
import { lowOf, type Body, fold, KINDS, nameOf, type Night, type Player, RULES, type Save, TICK } from "./types";
import { isTile, TILES } from "./tiles";
import { ASHY, stepOf } from "./manure";
import { become, born, isCreature, wild } from "./creatures";
import type { World } from "./world";

export const MAX_PLOTS = 400;
/** 놓아서 만든 자리를 없애면 돌려주는 것. */
const BACK: Partial<Record<Bed, Item>> = { paddy: "paddy", log: "log", pot: "pot" };
/** 큰 작물 아홉 포기가 하룻밤 사이에 뭉칠 몫. */
const MERGE = 0.12;
/** 쓰던 물건의 목록을 옮겨 적는다. */
const agedOf = (w: Player["worn"] | null | undefined): Player["worn"] => Object.fromEntries(Object.entries(w ?? {}).map(([k, l]) => [k, l!.map((v) => [...v] as [number, number])]));
export const farm = {
  /** 그 칸의 밭. */
  plotAt(this: World, x: number, z: number): Body | undefined {
    return this.plots.find((b) => Math.floor(b.x) === Math.floor(x) && Math.floor(b.z) === Math.floor(z));
  },
  /** 큰 작물이 차지한 아홉 칸 안인가. */
  shaded(this: World, x: number, z: number, r = 0): boolean { return this.plots.some((b) => b.giant && b.gone <= 0 && Math.max(Math.abs(b.x - x), Math.abs(b.z - z)) < 1.5 + r); },
  /** 일굴 수 있는 칸인가. 이미 일군 빈 밭이면 도로 메울 수 있다. */
  canTill(this: World, x: number, z: number): boolean {
    const old = this.plotAt(x, z), cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
    if (this.shaded(cx, cz) || this.housed(cx, cz, 0.1)) return false;
    if (old) return old.gone > 0;
    if (!this.tillable(cx, cz) || this.floorAt(cx, cz) || this.plots.length >= MAX_PLOTS) return false;
    for (const b of [...this.solid, ...this.around(cx, cz, 2)]) if ((b.gone <= 0 || (b.fix && !b.fix.once && (b.until ?? 0) < 1e8 && !isCrop(b.fix.name) && b.mat !== "tree")) && !b.by && !b.life && b.kind !== "grass" && Math.abs(b.x - cx) < b.r + 0.45 && Math.abs(b.z - cz) < b.r + 0.45) return false;
    return !this.puddles.some((q) => q.spring && Math.hypot(q.x - cx, q.z - cz) < q.spring + 0.6);
  },
  till(this: World, x: number, z: number): void {
    if (!this.canTill(x, z)) return;
    const old = this.plotAt(x, z);
    if (old) {
      return this.clearPlot(old);
    }
    const cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
    for (const g of this.around(cx, cz, 1)) if (g.kind === "grass" && g.gone <= 0 && Math.abs(g.x - cx) < 0.6 && Math.abs(g.z - cz) < 0.6) this.lose(g, "cut");
    const b = this.addPlot(cx, cz);
    this.events.push({ type: "till", target: b.id, x: cx, z: cz, on: true });
  },
  /** 심는 자리를 없앤다. 놓아서 만든 것이면 도로 떨어진다. */
  clearPlot(this: World, b: Body): void {
    const back = BACK[b.bed ?? "soil"], m = this.mulchOf(b);
    if (m) this.lose(m, "harvest"), this.drop("straw", b.x, b.z);
    this.plots.splice(this.plots.indexOf(b), 1);
    if (back) this.drop(back, b.x, b.z);
    this.events.push({ type: "till", target: b.id, x: b.x, z: b.z, on: false });
  },
  /**
   * 씨앗이나 심는 자리를 만드는 것(논둑, 통나무, 화분)을 그 칸에 쓸 수 있는가.
   * 나무와 물가의 작물은 자리를 따로 만들지 않고 바로 심는다.
   */
  canSet(this: World, k: Item, x: number, z: number): { ok: boolean; note: string; plot: Body | null } {
    const cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5, plot = this.plotAt(cx, cz) ?? null, def = ITEM[k], no = (note: string) => ({ ok: false, note, plot }), yes = { ok: true, note: "", plot };
    const bare = () => !plot && this.canTill(cx, cz);
    if (this.shaded(cx, cz)) return no("큰 작물이 자리를 차지하고 있다");
    if (plot && this.crowd(plot, cx, cz, 0)) return no("다른 물건이 있다");
    if (def.bed === "paddy") return plot && plot.gone > 0 && !plot.bed ? yes : no("갈아 둔 빈 밭에 놓는다");
    if (def.bed) return bare() ? yes : no("빈 땅에 놓는다");
    const c = def.seed && CROPS[def.seed];
    if (!c) return no("");
    if (!this.grows(c.item)) return no(this.offSeason(c.item));
    if (c.bed === "tree") {
      if (plot ? plot.bed !== "tree" || plot.gone <= 0 : !bare()) return no("빈 땅에 심는다");
      const wide = c.form === "tree", close = (b: Body) => Math.hypot(b.x - cx, b.z - cz);
      if (this.plots.some((b) => b !== plot && b.bed === "tree" && b.gone <= 0 && close(b) < (wide || CROPS[nameOf(b) as Crop].form === "tree" ? 1.9 : 0.9))) return no("나무끼리는 한 칸 넘게 띄워 심는다");
      return this.bodies.some((b) => b.mat === "tree" && b.fix && b.gone <= 0 && !b.stump && close(b) < 1.9) || this.big.some((b) => b.gone <= 0 && close(b) < b.r + 1) ? no("다른 나무나 집에 너무 가깝다") : yes;
    }
    if (c.bed === "shore") {
      if (plot?.bed === "shore") return plot.gone > 0 ? yes : no("이미 심은 자리다");
      const e = this.pond ? -this.pond.edge(cx, cz) : -1;
      return this.ice > 0 ? no("연못이 얼어 있다") : !plot && e > 0.15 && e < 1.45 && !this.weedy(cx, cz) && this.plots.length < MAX_PLOTS ? yes : no(!plot && e > 0.15 && e < 1.45 && this.weedy(cx, cz) ? "부들이나 연잎을 먼저 치운다" : "연못의 얕은 가장자리에 심는다");
    }
    if (!plot || (plot.bed ?? "soil") !== c.bed) return no({ soil: "갈아 둔 빈 밭에 심는다", paddy: "논에 심는다. 논둑을 밭에 놓으면 논이 된다", log: "버섯 재배목에 심는다", pot: "화분에 심는다" }[c.bed]);
    return plot.gone > 0 ? yes : no("이미 심은 자리다");
  },
  /** 둘레의 바깥인가. */
  beyond(this: World, x: number, z: number): boolean {
    return !!this.edge && (x > this.edge.x1 - 0.2 || z > this.edge.z1 - 0.2 || this.walls.land(x, z) > 0);
  },
  /** 둘레가 있는 농장의 담 밖인가 (다른 지역은 빼고). */
  beyond2(this: World, x: number, z: number): boolean {
    return x <= this.wide + 9 && this.beyond(x, z);
  },
  /** 부들이나 연잎이 차지한 물가인가. 치우면 심을 수 있다. */
  weedy(this: World, x: number, z: number): boolean {
    for (const b of this.around(x, z, 2)) if (b.gone <= 0 && (nameOf(b) === "reed" || nameOf(b) === "lily") && Math.hypot(b.x - x, b.z - z) < 0.75) return true;
    return false;
  },
  /** 겨울이라 물 위에서 사라진 연잎인가. 봄에 다시 뜬다. */
  asleep(this: World, b: Body): boolean {
    return this.seasons && b.fix?.name === "lily" && seasonOf(this.day) === WINTER;
  },
  /** 빈 밭 한 칸. 밭마다 몸이 하나씩 있어 심은 것이 불과 물의 규칙을 그대로 따른다. */
  addPlot(this: World, cx: number, cz: number, bed: Bed = "soil"): Body {
    const kind = bed === "soil" ? undefined : bed, trunk = bed === "tree";
    // 메웠다 다시 일군 자리는 전에 쓰던 몸을 도로 쓴다
    const used = this.bodies.find((b) => b.x === cx && b.z === cz && b.gone > 0 && !!b.fix && isCrop(b.fix.name) && !this.plots.includes(b) && !!b.fix.blocks.length === trunk);
    if (used) {
      (used.gone = 1e9), (used.grown = 0), (used.moist = false), (used.giant = false);
      delete used.rich, delete used.kept;
      kind ? (used.bed = kind) : delete used.bed;
      this.plots.push(used);
      return used;
    }
    const soft = { x: cx, z: cz, r: 0.3, h: 0.5, slow: 0.7, off: true };
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = fold(cx + i, cz + j);
      this.thick.set(k, [...(this.thick.get(k) ?? []), soft]);
    }
    const b = this.addFixture(cx, cz, 0, 0.3, 0.5, "leaf", 1, { name: "carrot", blocks: [], safe: true, thicket: soft });
    if (kind) b.bed = kind;
    if (trunk) {
      // 심은 나무의 줄기는 지나갈 수 없다
      const post: Block = { p: [[cx - 0.16, cz - 0.16], [cx + 0.16, cz - 0.16], [cx + 0.16, cz + 0.16], [cx - 0.16, cz + 0.16]], lo: 0, hi: 1.6, off: true };
      this.walls.add(post), b.fix!.blocks.push(post);
    }
    b.gone = 1e9;
    b.grown = 0;
    this.plots.push(b);
    return b;
  },
  /** 그 밭에 작물이 선다. */
  raise(this: World, b: Body, crop: Crop, grown: number): void {
    const c = CROPS[crop];
    (b.fix!.name = crop), (b.r = Math.min(0.32, c.r)), (b.h = c.h), (b.grown = grown), (b.giant = false);
    if (b.fix!.thicket) Object.assign(b.fix!.thicket, { r: c.r, slow: c.slow, h: c.h });
    this.restore(b);
  },
  /** 하루만큼 자란다. 해마다 나는 것은 제철이 아니면 열리지 않고, 겨울에는 쉰다. */
  grow(this: World, b: Body, c: CropDef): void {
    const on = b.bed === "pot" || this.grows(c.item);
    if (!on && (!c.year || (this.seasons && seasonOf(this.day) === WINTER))) return;
    b.grown = Math.min(on ? 1 : 1 - (c.again ?? 1) / c.days, (b.grown ?? 1) + stepOf(c, b.grown ?? 1, b.rich));
    if (b.grown > 0.995) b.grown = 1; // 예전 저장은 셋째 자리에서 잘려 있다
  },
  sow(this: World, p: Player, x: number, z: number, seed: Item): void {
    const { seed: crop, bed } = ITEM[seed], cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
    if ((!crop && !bed) || !(p.bag[seed] > 0)) return;
    const q = this.canSet(seed, cx, cz);
    if (!q.ok) return void this.events.push({ type: "lack", who: p.id, need: q.note });
    if (!q.plot) for (const g of this.around(cx, cz, 1)) if (g.kind === "grass" && g.gone <= 0 && Math.abs(g.x - cx) < 0.6 && Math.abs(g.z - cz) < 0.6) this.lose(g, "cut");
    p.bag[seed]--;
    if (bed) {
      if (q.plot) (q.plot.bed = bed), (q.plot.moist = true);
      else this.addPlot(cx, cz, bed);
      return void this.events.push({ type: "bed", x: cx, z: cz, bed });
    }
    const b = q.plot ?? this.addPlot(cx, cz, CROPS[crop!].bed);
    this.gain(p, "farm", 3);
    this.raise(b, crop!, 0);
  },
  /** 물뿌리개로 뿌린다: 그릇이면 담기고, 밭이면 젖고, 맨땅이면 작은 웅덩이가 생긴다. */
  sprinkle(this: World, p: Player, x: number, z: number): void {
    if (p.can <= 0) return;
    p.can--;
    // 높은 벽 너머로는 가지 않고 그 앞에 뿌려진다
    const l = Math.hypot(x - p.x, z - p.z), far = l > 0.3 ? this.clip(p, (x - p.x) / l, (z - p.z) / l, l) : l;
    if (far < l) (x = p.x + ((x - p.x) / l) * far), (z = p.z + ((z - p.z) / l) * far);
    const b = this.vesselAt(x, z);
    if (b) return this.fillTo(b, Math.min(b.cap!, b.fill!.kg + DASH), "water");
    // 몸에 불이 붙었으면 제게도 뿌려 끈다
    const soak = () => this.drench(x, z, 0.35, "water", p.state.burn > 0 ? 0 : p.id, DEPTH.fall);
    // 홈통에 뿌리면 이어진 데까지 차오르고 넘친 것만 땅으로 간다
    const pipe = this.tileAt(x, z);
    if (isPipe(pipe)) { soak(); const over = this.charge(pipe, SHOWER, "water"); return void (over > 0.05 && this.spill(x, z, over, "water", 0, 0, DEPTH.fall)); }
    const plot = this.plotAt(x, z), dry = !!plot && !plot.moist && !fed(plot.bed) && plot.gone <= 0;
    soak();
    if (plot) dry && this.gain(p, "farm", 1), (plot.moist = true);
    else this.spill(x, z, SHOWER, "water", 0, 0, DEPTH.fall);
  },
  /** 물뿌리개를 채운다. 우물과 샘에서는 가득, 그릇에서는 담긴 만큼만 옮겨 담는다. */
  refill(this: World, p: Player, b: Body | null): void {
    const n = b?.fill ? Math.min(CAN - p.can, Math.floor(b.fill.kg / DASH + 1e-6)) : CAN - p.can;
    if (b?.fill) this.fillTo(b, Math.max(0, b.fill.kg - n * DASH));
    p.can += n;
  },
  /** 그 자리에 있는, 그 액체를 더 담을 수 있는 그릇. */
  vesselAt(this: World, x: number, z: number, liquid: Liquid = "water"): Body | undefined {
    return this.solid.find((b) => b.fill && b.gone <= 0 && !b.by && !b.lying && b.fill.kg < b.cap! - 0.2 && (b.fill.kg < 0.3 || b.fill.liquid === liquid) && !(b.state.ice! > 0) && Math.hypot(b.x - x, b.z - z) < b.r + 0.15);
  },
  /** 작물이 손에 들어온다. */
  gather(this: World, p: Player, b: Body): void {
    if (b.gone > 0 || b.dead || (b.grown ?? 1) < 1) return;
    const c = CROPS[nameOf(b) as Crop];
    // 곡식은 낫질 한 번에 옆의 두 칸까지 벤다
    if (c.form === "grain" && !b.giant) for (const o of this.plots) if (o !== b && o.gone <= 0 && !o.dead && (o.grown ?? 1) >= 1 && nameOf(o) === c.item && Math.hypot(o.x - b.x, o.z - b.z) < 1.2 && Math.abs((o.x - p.x) * (b.x - p.x) + (o.z - p.z) * (b.z - p.z)) < 1.2) this.reapOne(p, o);
    this.reapOne(p, b);
  },
  /** 한 포기를 거둔다. 나무의 열매는 떨어지고, 나머지는 바로 가방에 든다. */
  reapOne(this: World, p: Player, b: Body): void {
    const c = CROPS[nameOf(b) as Crop], n = b.giant ? 12 + Math.floor(this.dice() * 7) : c.many ? 2 + Math.floor(this.dice() * 3) : c.form === "tree" ? 2 + Math.floor(this.dice() * 2) : 1;
    if (c.form === "tree") for (let i = 0; i < n; i++) this.drop(c.item, b.x + (this.dice() - 0.5) * 1.6, b.z + 0.5 + this.dice() * 0.6, 1.2);
    else {
      p.bag[c.item] += n;
      if (n > 1) this.events.push({ type: "many", who: p.id, loot: c.item, n, x: b.x, z: b.z });
    }
    if (c.straw) p.bag.straw++, this.events.push({ type: "got", who: p.id, loot: "straw" });
    this.gain(p, "farm", b.giant ? 30 : 8);
    const name = nameOf(b) as Crop;
    if (!this.book[name]) this.events.push({ type: "first", who: p.id, crop: name });
    this.book[name] = (this.book[name] ?? 0) + n;
    // 덤: 지혜로운 눈과 익은 솜씨가 하나 더 찾아낸다
    const more = 0.05 * Math.max(0, mod(p.stats.wis)) + 0.02 * levelOf(p.skills.farm) + (b.rich === "ash" ? ASHY : 0) + perk(p, "luck");
    if (this.dice() < more || (perk(p, "again") && this.dice() < more)) p.bag[c.item]++, this.events.push({ type: "got", who: p.id, loot: c.item });
    if (c.form !== "tree" && c.form !== "shrub" && this.dice() < (c.again ? 0.12 : 0.4)) p.bag[c.seed]++;
    this.exhaust(b);
    if (c.again && !b.giant) b.grown = 1 - c.again / c.days;
    else this.lose(b, "harvest");
  },
  /** 셋씩 세 줄로 다 자란 큰 작물이 하나로 뭉친다. */
  merge(this: World): void {
    const ripe = this.plots.filter((b) => b.gone <= 0 && !b.dead && !b.giant && (b.grown ?? 0) >= 1 && CROPS[nameOf(b) as Crop]?.big);
    for (const b of ripe) {
      const near = ripe.filter((o) => o.gone <= 0 && !o.giant && nameOf(o) === nameOf(b) && Math.max(Math.abs(o.x - b.x), Math.abs(o.z - b.z)) < 1.5);
      if (b.gone > 0 || b.giant || near.length < 9 || this.dice() > MERGE) continue;
      for (const o of near) if (o !== b) this.lose(o, "harvest");
      (b.giant = true), (b.h = 1.3);
      if (b.fix!.thicket) Object.assign(b.fix!.thicket, { r: 1.1, slow: 0.3, h: 1.3 });
      this.events.push({ type: "giant", x: b.x, z: b.z, crop: nameOf(b) });
    }
  },
  stoke(this: World, p: Player, b: Body, k: Item): void {
    if (!(p.bag[k] > 0)) return;
    // 거의 가득이면 땔감을 버리지 않게 막는다
    if ((b.state.burn > 0 ? b.state.burn : b.fuel ?? 0) > 1200 - ITEM[k].fuel! * 0.5) return void this.events.push({ type: "lack", who: p.id, need: "땔감이 가득하다" });
    p.bag[k]--;
    const l = p.worn[k];
    if (l) l.length = Math.min(l.length, p.bag[k]);
    if (b.state.burn > 0) b.state.burn = Math.min(1200, b.state.burn + ITEM[k].fuel!);
    else b.fuel = Math.min(1200, (b.fuel ?? 0) + ITEM[k].fuel!);
  },
  /** 밤이 지나 아침이 된다: 판 것은 돈이 되고, 물 준 작물은 자라고, 부서진 것은 돌아온다. */
  dawn(this: World, why: Night): void {
    const sold: [Item, number, number][] = (Object.entries(this.shipped) as [Item, number][]).filter((q) => q[1] > 0).map(([k, n]) => [k, n, n * this.worth(k)]);
    const fallen = this.players.filter((p) => p.down).map((p) => p.id);
    const lost = why === "sleep" ? 0 : Math.min(500, Math.floor(this.money * 0.1)), due = (Object.entries(this.ordered) as [Item, number][]).filter((q) => q[1] > 0);
    this.money += sold.reduce((a, q) => a + q[2], 0) - lost;
    (this.shipped = {}), (this.ordered = {}), (this.shelved = {});
    // 날이 바뀌기 전에, 자는 동안 다녀간 것을 셈한다
    const guest = this.nightly();
    // 자는 동안 내렸을 비도 밭을 적신다
    const sky = this.today();
    if (sky.to > this.clock && (sky.kind === "rain" || sky.kind === "storm")) for (const b of this.plots) (b.moist = true), (b.kept = false);
    this.day++;
    (this.tracks = this.tracks.filter((q) => q.day === this.day - 1)), (this.visit = null);
    this.clock = DAY.from;
    for (const p of this.players) p.trash = null;
    for (const b of this.bodies) {
      if (b.life) {
        // 몬스터는 밤사이 바뀌고, 온순한 생물은 푹 쉬어 낫는다
        if (wild(b) || b.life.raid) b.gone = 1e9;
        else if (b.gone <= 0) (b.left = b.hp), (b.state = calm()), become(b.life, "idle", 2), (b.life.path = []);
        continue;
      }
      const name = nameOf(b);
      if (b.fix && isCrop(name)) {
        if (b.gone <= 0 && (b.moist || fed(b.bed)) && !b.dead) this.grow(b, CROPS[name]);
        // 짚을 깐 밭은 물이 하루 더 간다
        b.kept = !!b.moist && !b.kept && !fed(b.bed) && !!this.mulchOf(b);
        b.moist = b.bed === "paddy" || b.kept;
        if (b.gone <= 0) b.state = calm();
        continue;
      }
      if (b.made && b.gone > 0 && (b.until ?? 1e9) > 1e8) continue;
      if (b.gone > 1e8 && (b.until ?? 0) <= this.day) {
        // 나무 자리에 무엇을 놓거나 밭을 일궜으면 자라지 않고 기다린다
        if (b.mat === "tree" && (this.solid.some((o) => o.gone <= 0 && Math.hypot(o.x - b.x, o.z - b.z) < o.r + 0.8) || this.built(b.x, b.z, 0.35) || this.plots.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 1.1))) continue;
        // 다른 붙박이도 그 자리에 지은 것이 있으면 기다린다. 팻말과 상자는 그 곁으로 비켜 돌아온다
        if (b.mat !== "tree" && b.fix && this.built(b.x, b.z, b.r * 0.7)) continue;
        if (!b.fix) [b.x, b.z] = this.walls.settle(b.homeX, b.homeZ, b.r, b.homeY, b.h), (b.y = b.homeY);
        this.restore(b);
      }
      else if ((b.burnt || b.stump) && b.gone <= 0) (b.until ?? 0) <= this.day && this.restore(b);
      else if (b.gone <= 0 && b.fire) this.overnight(b);
      else if (b.gone <= 0) b.state = calm();
    }
    this.turn();
    this.merge();
    for (const q of this.zones) q.t = 1;
    const n0 = this.events.length;
    this.henDawn(), this.stockDawn();
    const henNews = this.events.slice(n0), called = (t: string) => henNews.flatMap((e) => (e.type === t && "target" in e ? [petName(this.bodies[e.target])] : [])), hens = { came: called("arrived"), hatched: henNews.reduce((a, e) => a + (e.type === "hatched" ? e.n : 0), 0), broods: called("broods"), expects: called("expects"), births: henNews.flatMap((e) => (e.type === "birth" ? [[petName(this.bodies[e.target]), e.n] as [string, number]] : [])), waits: this.comers.length };
    (this.streams = []), (this.films = []);
    this.puddles = this.puddles.filter((q) => q.spring);
    for (const q of this.puddles) (q.burn = q.ice = 0), (q.r = q.spring!);
    for (const f of this.falls) this.logs(f);
    (this.falls = []), (this.bolts = []), (this.fields = []);
    const beds = this.home ? this.wakes(this.players.length) : null;
    for (const p of this.players) {
      this.setdown(p);
      p.tow = null;
      refreshed(p);
      this.endChore(p);
      this.end(p);
      Object.assign(p, { sit: null, cold: 0, numb: false, sweat: false, snug: 0, health: why === "sleep" && !p.down ? maxHealth(p) : Math.round(maxHealth(p) * 0.6), down: false, bed: false, stamina: maxStamina(p), mana: maxMana(p), ward: 0, blaze: 0, tired: 0, mercy: 2, y: 0, vy: 0, air: false, gx: 0, gz: 0, yaw: Math.PI, state: calm() });
      if (beds) ([p.x, p.z] = beds[this.players.indexOf(p)]), this.clear(p);
      else if (this.bed) (p.x = this.bed.x + (this.players.indexOf(p) % 2) * 0.95), (p.z = this.bed.z + Math.floor(this.players.indexOf(p) / 2) * 0.95), this.clear(p);
    }
    // 주문한 것은 주문한 사람에게. 그 사람이 나갔으면 농장 주인이 받는다
    const came: [Item, number, number][] = [];
    for (const [k, n] of due) {
      const who = this.orders.filter((q) => q[1] === k).map((q) => q[0]);
      for (let i = 0; i < n; i++) {
        const p = this.players.find((q) => q.id === who[i]) ?? this.players[0], had = came.find((q) => q[0] === k && q[2] === p.id);
        p.bag[k]++, had ? had[1]++ : came.push([k, 1, p.id]);
      }
    }
    this.orders = [];
    this.events.push({ type: "dawn", day: this.day, why, fallen, sold, lost, came, guest, ...((hens.came.length || hens.hatched || hens.broods.length || hens.expects.length || hens.births.length || hens.waits) && { hens }) });
  },
  /** 저장할 것만 뽑는다. */
  save(this: World): Save {
    const p = this.players[0], n3 = (v: number) => Math.round(v * 1000) / 1000;
    const now = this.n * TICK, still = (s: Body["state"]) => !Object.values(s).some((v) => v > 0);
    // 들고 있던 것은 든 사람의 발밑에 내려놓은 셈으로 적는다. 든 것의 자리는 벽을 조금 넘을 수 있다
    const spot = (b: Body) => { const h = b.by ? this.players.find((q) => q.id === b.by) ?? b : b; return { x: n3(h.x), y: n3(b.by ? this.walls.land(h.x, h.z) : b.y), z: n3(h.z) }; };
    const states: Save["states"] = [];
    for (const [key, list] of [["r", this.rooted()], ["p", this.plots], ["l", this.loose()], ["t", this.tiles.filter((b) => b.gone <= 0)]] as const) list.forEach((b, i) => {
      const cool = Math.max(0, (b.cool ?? 0) - now);
      if (b.gone <= 0 && (cool > 0 || !still(b.state))) states.push([key, i, still(b.state) ? null : { ...b.state }, n3(cool)]);
    });
    return {
      rest: { falls: this.falls.map((f) => ({ ...f })), streams: this.streams.map((f) => ({ ...f })), holes: this.holes.map((h) => ({ ...h })), parched: this.parched, cold: n3(p.cold), snug: n3(p.snug), shelved: agedOf(this.shelved) },
      body: { ...p.state }, blades: p.blades.map((s) => ({ ...s })), states,
      // 함께하던 사람이 모은 것은 그 사람이 서 있던 자리에 두고 간 셈으로 적는다
      loot: [...this.players.slice(1).flatMap((q) => this.spares(q).flatMap(([k, n]) => { const old = (q.worn[k] ?? []).slice(0, n); return [...old.map((v) => [k, n3(q.x), n3(q.z), [...v], 1]), ...(n > old.length ? [[k, n3(q.x), n3(q.z), null, n - old.length]] : [])] as NonNullable<Save["loot"]>; })), ...this.loot.filter((l) => l.t < 1e8).map((l) => (l.old || l.n || l.y > this.walls.land(l.x, l.z) + 0.05 ? [l.kind, n3(l.x), n3(l.z), l.old ?? null, l.n ?? 1, n3(l.y)] : [l.kind, n3(l.x), n3(l.z)]) as NonNullable<Save["loot"]>[number]), ...this.arrows.filter((a) => !a.burn && !this.players.some((q) => q.id === a.who && this.takes(q).includes(a))).map((a) => ["arrow", n3(a.x), n3(a.z)] as NonNullable<Save["loot"]>[number])],
      // 물건 위에 얹혀 있던 물은 그 발치에 고인 셈으로 적는다
      puddles: [...this.puddles.map(({ id: _id, ...q }) => q), ...this.films.filter((f) => f.kg > 0.05 && this.bodies[f.id]).map((f) => ({ x: n3(this.bodies[f.id].x), z: n3(this.bodies[f.id].z), y: this.walls.land(this.bodies[f.id].x, this.bodies[f.id].z), r: spread(f.kg), t: LIQUIDS[f.liquid].keep, liquid: f.liquid, vx: 0, vz: 0 }))],
      self: selfOf(p), used: [p.used ?? 0, p.gritted ? 1 : 0], stats: { ...p.stats }, skills: { ...p.skills }, points: p.points, sets: structuredClone(p.sets), taught: [...(p.taught ?? [])], own: [...(p.own ?? [])], shield: !!p.shield, board: p.board, unarmed: p.unarmed, outfitted: p.outfitted,
      luck: this.luck, ice: n3(this.ice), snow: n3(this.snow),
      v: 3, lay: 1, map: this.map, day: this.day, money: this.money, can: p.can, bag: Object.fromEntries(Object.entries(p.bag).filter(([, n]) => n > 0)) as Bag, clock: n3(this.clock), who: { x: n3(p.x), y: n3(p.y), z: n3(p.z), yaw: n3(p.yaw), health: Math.max(1, Math.round(p.health)) }, shipped: { ...this.shipped }, ordered: { ...this.ordered },
      fixed: this.rooted().map((b) => [b.gone > 1e8 ? 1 : 0, b.until ?? 0, b.left, (b.burnt && b.gone <= 0 ? 1 : 0) + (b.stump && b.gone <= 0 ? 2 : 0) + 4]),
      plots: this.plots.map((b) => [Math.floor(b.x), Math.floor(b.z), b.gone > 0 ? "" : b.fix!.name, Math.round((b.grown ?? 0) * 1e6) / 1e6, (b.moist ? 1 : 0) + (b.dead ? 2 : 0) + (b.giant ? 4 : 0) + (b.kept ? 8 : 0), b.bed, b.rich]),
      made: this.bodies.filter((b) => b.made && (b.gone <= 0 || (LASTING.has(b.kind) && (b.until ?? 1e9) < 1e8))).map((b) => ({ kind: b.kind, ...(b.gone > 0 ? { gone: b.until, x: n3(b.homeX), y: n3(b.homeY), z: n3(b.homeZ), left: 0 } : { ...spot(b), left: b.hp > 1e6 ? 0 : b.left }), fuel: b.fuel, fill: b.fill && [b.fill.liquid, n3(b.fill.kg)], lying: b.lying, ...(b.lying && b.face !== undefined && { face: n3(b.face) }), turn: b.turn, state: { ...b.state }, ...(b.wood && { wood: b.wood }), ...(b.form && { form: b.form }), ...(b.size && b.size !== 1 && { size: b.size }), ...(b.store && { store: { ...b.store }, worn: agedOf(b.worn) }), ...(b.kind === "bit" && b.worn && { worn: agedOf(b.worn) }) })),
      tiles: this.tiles.filter((b) => b.gone <= 0).map((b) => [b.fix!.name, Math.floor(b.x), Math.floor(b.z), b.left, b.wood ?? 0, b.turn ?? 0, b.open ? 1 : 0, n3(b.fill?.kg ?? 0), b.fill?.liquid === "oil" ? 1 : 0, b.brew?.map((q) => [...q])]), floors: { ...this.floors },
      herd: this.solid.filter((b) => b.life && !wild(b) && !b.life.raid && !b.life.kept && b.gone <= 0).map((b) => [b.kind, n3(b.x), n3(b.z), Math.max(1, Math.round(b.left)), b.life!.zone]),
      flock: (() => {
        const all = this.flock(), at = (id?: number) => (id === undefined ? undefined : all.findIndex((b) => b.id === id)), coops = this.sheds.filter((s) => s.gone <= 0 && s.nests);
        return { hens: all.map((b) => ({ ...spot(b), y: undefined, coat: b.life!.coat ?? 0, male: !!b.life!.male, left: b.left, hen: { ...b.life!.hen!, seat: undefined, goal: undefined, mum: at(b.life!.hen!.mum), home: coops.findIndex((s) => s.id === b.life!.hen!.home) } })), coops: coops.map((s) => ({ x: s.x, z: s.z, feed: s.feed ?? 0, nests: s.nests!.map((n) => ({ eggs: n.eggs.map((e) => [...e] as [number, 0 | 1]), hen: at(n.hen), since: n.since })) })), comers: this.comers.map((c) => ({ ...c })) };
      })(),
      barns: (() => {
        const all = this.herds(), at = (id?: number) => (id === undefined ? undefined : all.findIndex((b) => b.id === id)), l = this.sheds.filter((s) => s.gone <= 0 && s.water !== undefined);
        return { herds: all.map((b) => ({ ...spot(b), y: undefined, kind: b.kind as Herd, coat: b.life!.coat ?? 0, male: !!b.life!.male, left: b.left, stock: { ...b.life!.stock!, goal: undefined, mum: at(b.life!.stock!.mum), home: l.findIndex((s) => s.id === b.life!.stock!.home) } })), sheds: l.map((s) => ({ x: s.x, z: s.z, feed: s.feed ?? 0, water: n3(s.water!), dung: s.dung ?? 0 })) };
      })(),
      decor: this.pieces.map((q) => [q.k, n3(q.x), n3(q.z), n3(q.turn)]),
      mended: [...this.mended],
      // 아직 있는 손님의 화살도 지금 나간 셈으로 적는다
      quiver: { ...this.quiver, ...Object.fromEntries(this.players.map((q) => [q.tag, this.quivered(q)]).filter(([, n]) => n !== null)) }, 
      // 오는 중이거나 와 있던 동물은 불러온 뒤에 다시 온다
      called: this.visit || this.solid.some((b) => b.life?.raid && b.gone <= 0 && !b.life.raid.leave) ? this.day - 1 : this.called, spoiled: this.spoiled, tracks: this.tracks.map((q) => ({ ...q })),
      worn: agedOf(p.worn), book: { ...this.book },
      // 들고 있던 것은 발밑에 내려놓은 셈으로 적는다
      props: this.loose().map((b) => ({ gone: b.gone > 0 ? 1 : 0, until: b.until ?? 0, ...spot(b), left: b.left, fuel: b.fuel, burn: n3(b.state.burn), fill: b.fill && [b.fill.liquid, n3(b.fill.kg)], lying: b.lying, ...(b.lying && b.face !== undefined && { face: n3(b.face) }) })),
    };
  },
  rooted(this: World): Body[] {
    const plots = new Set(this.plots);
    return this.bodies.filter((b) => b.fix && !plots.has(b) && !isCrop(b.fix.name) && !isTile(b));
  },
  loose(this: World): Body[] {
    return this.bodies.filter((b) => !b.fix && !b.life && b.kind !== "grass" && !b.made);
  },
  load(this: World, q: Save): void {
    const p = this.players[0], bag = q.bag as Partial<Bag>;
    Object.assign(p, selfOf(q.self)), (p.used = q.used?.[0] ?? 0), (p.gritted = !!q.used?.[1]);
    (p.stats = { ...(q.stats ?? statsOf(DEFAULT)) }), (p.skills = { farm: 0, gather: 0, fight: 0, ...q.skills }), (p.points = q.points ?? 0), (p.sets = readSets(q.sets)), (p.taught = (q.taught ?? []).filter(isArt)), (p.own = (q.own ?? []).filter(isGain)), (p.shield = !!q.shield && p.own.includes("shield")), (p.board = q.board ?? 100), (p.unarmed = !!q.unarmed), (p.outfitted = !!q.outfitted), (p.mana = maxMana(p)), (p.health = maxHealth(p)), (p.stamina = maxStamina(p));
    (this.day = q.day), (this.money = q.money), (p.can = q.can), (this.clock = q.clock ?? DAY.from);
    (this.shipped = { ...q.shipped }), (this.ordered = { ...q.ordered }), (this.orders = []);
    for (const k of Object.keys(p.bag) as Item[]) p.bag[k] = bag[k] ?? 0;
    p.worn = agedOf(q.worn);
    // 도감이 없던 저장은 가방에 있는 작물부터 적는다
    this.book = q.book ? { ...q.book } : Object.fromEntries((Object.keys(CROPS) as Crop[]).filter((k) => p.bag[CROPS[k].item] > 0).map((k) => [k, p.bag[CROPS[k].item]]));
    (this.luck = q.luck ?? 1 + Math.floor(Math.abs(q.money * 7 + q.day * 31)) % 9973), (this.ice = q.ice ?? 0), (this.snow = q.snow ?? 0);
    // 롱소드가 없는 직업이면 가진 무기를 들고 깨어난다
    if (!owns(p, p.tool)) { const i = TOOLS.findIndex((t) => !!t.arm && !!p.own?.includes(t.arm)); if (i >= 0) this.equip(p, i); }
    // 다른 땅에서 하던 저장이면 가진 것과 날짜만 이어 오고, 땅은 처음부터 시작한다
    if ((q.map ?? "yard") !== this.map) return void (this.events = []);
    // 나무 울타리가 있던 때의 저장이면 붙박이의 차례를 지금에 맞춘다
    let fixed = q.fixed, states = q.states ?? [];
    if (!q.lay && this.moved.length) {
      (fixed = []), q.fixed.forEach((f, i) => this.moved[i] >= 0 && (fixed[this.moved[i]] = f));
      states = states.filter((s) => s[0] !== "r" || this.moved[s[1]] >= 0).map((s) => (s[0] === "r" ? [s[0], this.moved[s[1]], s[2], s[3]] : s));
    }
    if (this.home) (this.pieces = (q.decor ?? this.home.start.map((o) => [o.k, o.x, o.z, o.turn])).filter(([k]) => ITEM[k as Item]?.furn).map(([k, x, z, turn]) => ({ k: k as Item, x, z, turn }))), this.refurnish();
    // 이제는 갈 수 없는 바깥에 두고 온 것은 집 앞으로 옮긴다. 다른 지역(마을)에 둔 것은 그대로 둔다
    const home = <T extends { x: number; z: number }>(o: T, n = 0): T => ((o.x > this.wide + 9 ? this.walls.land(o.x, o.z) > 0 : this.beyond(o.x, o.z)) && this.yard ? { ...o, y: 0, x: this.yard.x - 1.5 + (n % 5) * 1.05, z: this.yard.z + 2 + (Math.floor(n / 5) % 4) * 1.05 } : o);
    let strays = 0;
    const back = <T extends { x: number; z: number }>(o: T): T => { const at = home(o, strays); return at !== o && strays++, at; };
    this.rooted().forEach((b, i) => {
      const [gone, until, left, flags = 0] = fixed[i] ?? [0, 0];
      // 예전 저장(4가 없는 것)에서 없어진 나무는 밑동이 남은 것이다
      if ((flags & 2 || (gone && !(flags & 4))) && b.mat === "tree") this.cutdown(b), (b.until = until), left && flags & 2 && (b.left = left);
      else if (gone) this.lose(b, "harvest"), (b.until = until);
      else if (left) b.left = left;
      if (!gone && flags & 1) (b.burnt = true), (b.until = until);
    });
    for (const b of this.plots) this.lose(b, "harvest");
    this.plots = [];
    for (const [x, z, crop, grown, moist, bed, rich] of q.plots) {
      if (this.beyond(x + 0.5, z + 0.5)) continue;
      const b = this.addPlot(x + 0.5, z + 0.5, bed ?? undefined);
      if (crop && isCrop(crop)) this.raise(b, crop, grown);
      if (rich) b.rich = rich;
      (b.moist = !!(moist! & 1)), (b.kept = !!(moist! & 8)), (b.dead = !!(moist! & 2) && b.gone <= 0), (b.giant = !!(moist! & 4) && b.gone <= 0);
      if (b.giant && b.fix!.thicket) (b.h = 1.3), Object.assign(b.fix!.thicket, { r: 1.1, slow: 0.3, h: 1.3 });
    }
    for (const [name, x, z, left, wood, turn, open, kg, oil, brew] of q.tiles ?? []) if (name in TILES) {
      const b = this.setTile(name, x + 0.5, z + 0.5, wood || undefined, turn);
      (b.left = left || b.hp), (b.open = !!open), this.link(b.x, b.z);
      if (b.brew && brew) b.brew = brew.map((v) => [...v]);
      if (b.fill && kg) (b.fill.kg = kg), (b.fill.liquid = oil ? "oil" : "water");
    }
    // 문은 울타리를 모두 세운 다음에 저장한 쪽으로 돌려 놓는다
    for (const [name, x, z, , , turn] of q.tiles ?? []) if (name === "gate") { const b = this.tileAt(x + 0.5, z + 0.5); if (b) (b.turn = turn ?? 0), this.link(b.x, b.z); }
    (this.floors = { ...q.floors }), this.floorsN++;
    for (const g of this.bodies) if (g.kind === "grass" && this.covered(g.x, g.z)) this.lose(g, "harvest");
    const loose = this.loose();
    if (q.props?.length === loose.length) loose.forEach((b, i) => {
      const o = q.props![i];
      if (b.fill) this.fillTo(b, 0);
      if (o.gone) return this.lose(b, "harvest"), void (b.until = o.until);
      Object.assign(b, { x: o.x, y: o.y, z: o.z, left: o.left ?? b.hp, fuel: o.fuel });
      b.state.burn = o.burn;
      if (o.lying) (b.lying = true), (b.face = o.face ?? b.face), (b.h = lowOf(b));
      if (b.fill && o.fill) this.fillTo(b, o.fill[1], o.fill[0]);
    });
    // 집은 상하지 않는다. 예전에 타거나 상한 저장이면 새것으로 되돌린다
    for (const b of this.rooted()) if (nameOf(b) === "house" && (b.gone > 0 || b.burnt || b.left < b.hp || b.state.burn > 0)) this.restore(b);
    // 우편함은 없어지지 않는다. 예전에 부서진 저장이면 도로 세운다
    if (!(q.made ?? []).some((o) => o.kind === "mailbox")) for (const b of this.rooted()) if (nameOf(b) === "mailbox" && b.gone > 0) this.restore(b);
    for (const o0 of q.made ?? []) {
      const o = back(o0);
      const b = this.build(o.kind, o.x, o.z, o.y, o.wood, { form: o.form, size: o.size });
      // 짓기는 통나무를 눕혀 놓으므로 세워 둔 것은 도로 세운다
      if (b.kind === "log" && !o.lying) (b.lying = false), (b.h = KINDS.log.h);
      if (o.kind === "bit") (b.thrower = 0), o.worn && (b.worn = agedOf(o.worn));
      Object.assign(b, { left: o.left || b.hp, fuel: o.fuel, turn: o.turn });
      Object.assign(b.state, o.state);
      if (b.kind === "chest") (b.store = Object.fromEntries(Object.entries(o.store ?? {}).filter(([k, n]) => k in ITEM && n! > 0))), (b.worn = agedOf(o.worn)), this.weighChest(b);
      if (o.lying) (b.lying = true), (b.face = o.face ?? b.face), (b.h = lowOf(b));
      if (b.fill && o.fill) this.fillTo(b, o.fill[1], o.fill[0]);
      // 부서져서 돌아올 날을 기다리는 팻말과 상자
      if (o.gone) this.lose(b, "harvest"), (b.until = o.gone);
    }
    (this.mended = this.gaps.map((_, k) => q.mended?.[k] ?? 0)), (this.quiver = { ...q.quiver }), (this.called = q.called ?? 0), (this.spoiled = q.spoiled ?? -9), (this.tracks = (q.tracks ?? []).map((o) => ({ ...o })));
    if (q.herd) {
      for (const b of this.solid) if (b.life && !wild(b)) b.gone = 1e9;
      // 목장의 가축은 적지 않는다. 다음 순간에 제 풀밭에 다시 있다
      for (const z of this.zones) if (z.kept) z.t = 0;
      for (const [kind, x, z, left, zone] of q.herd) if (isCreature(kind)) { const b = this.add(kind, x, z, this.walls.land(x, z)); (b.life = born(x, z, zone, 1, 0)), (b.left = Math.min(b.hp, left)); }
    }
    for (const b of this.solid) if (owned(b.life)) b.gone = 1e9;
    this.comers = (q.flock?.comers ?? []).map((c) => ({ ...c }));
    if (q.flock) {
      const coops = q.flock.coops.map((c) => { const s = this.housed(c.x, c.z); if (s?.nests) (s.feed = c.feed), (s.nests = c.nests.map((n) => ({ ...n, eggs: n.eggs.map((e) => [...e] as [number, 0 | 1]) }))); return s; });
      const hens = q.flock.hens.map((c) => { const b = this.hatch0(c.x, c.z, c.hen.day, -1, c.coat, c.male); (b.life!.hen = { ...c.hen, home: coops[c.hen.home]?.id ?? -1 }), (b.left = Math.min(b.hp, c.left)); return b; });
      hens.forEach((b, i) => { const m = q.flock!.hens[i].hen.mum; b.life!.hen!.mum = m === undefined || m < 0 ? undefined : hens[m]?.id; });
      for (const b of hens) this.unstick(b);
      for (const s of coops) for (const n of s?.nests ?? []) (n.hen = n.hen === undefined || n.hen === null || n.hen < 0 ? undefined : hens[n.hen]?.id), n.hen === undefined && (n.since = undefined);
    }
    if (q.barns) {
      const l = q.barns.sheds.map((c) => { const s = this.housed(c.x, c.z); if (s?.water !== undefined) Object.assign(s, { feed: c.feed, water: c.water, dung: c.dung }); return s; });
      const herds = q.barns.herds.map((c) => { const b = this.raise0(c.kind, c.x, c.z, c.stock.day, -1, c.coat, c.male); (b.life!.stock = { ...c.stock, home: l[c.stock.home]?.id ?? -1 }), (b.left = Math.min(b.hp, c.left)); return b; });
      herds.forEach((b, i) => { const m = q.barns!.herds[i].stock.mum; b.life!.stock!.mum = m === undefined || m === null || m < 0 ? undefined : herds[m]?.id; });
    }
    // 높은 땅에서 저장했으면 높은 땅에서 깨어난다 (높이를 적지 않던 저장도)
    if (q.who) Object.assign(p, back(q.who)), (p.y = this.walls.floor(p.x, p.z, Math.max(q.who.y ?? 0, this.walls.land(p.x, p.z)))), this.clear(p);
    if (q.body) Object.assign(p.state, q.body);
    if (q.rest) {
      const r = q.rest;
      (this.falls = r.falls.map((f) => ({ ...f }))), (this.streams = r.streams.map((f) => ({ ...f }))), (this.holes = r.holes.map((h) => ({ ...h }))), (this.parched = r.parched), (p.cold = r.cold), (p.snug = r.snug), (this.shelved = agedOf(r.shelved));
    }
    q.blades?.forEach((s, i) => p.blades[i] && Object.assign(p.blades[i], s));
    const lists = { r: this.rooted(), p: this.plots, l: q.props?.length === loose.length ? loose : [], t: this.tiles.filter((b) => b.gone <= 0) };
    for (const [key, i, state, cool] of states) {
      const b = lists[key][i];
      if (!b || b.gone > 0) continue;
      if (state) Object.assign(b.state, state, KEPT.has(nameOf(b)) && { burn: 0, heat: 0 });
      if (cool) b.cool = this.n * TICK + cool;
      if (b.fix) this.busy.add(b);
    }
    if (q.puddles) {
      // 나중에 생긴 지역의 못(마을의 분수)은 예전 저장에 없으므로 남긴다
      const born = this.puddles.filter((o) => o.spring && !q.puddles!.some((k) => k.spring && Math.hypot(k.x - o.x, k.z - o.z) < 0.5));
      this.puddles = [...q.puddles, ...born].map((o) => ({ ...o, id: ++this.wells }));
    }
    this.loot = (q.loot ?? []).filter(([k]) => k in ITEM).map(([kind, x, z, old, n, high]) => ({ ...(old && { old }), ...(n! > 1 && { n }), id: ++this.drops, kind, ...(({ x, z }) => ({ x, z, y: Math.max(high ?? 0, this.walls.land(x, z)) }))(back({ x, z })), vx: 0, vy: 0, vz: 0, t: 1 }));
    this.events = [];
  },
};
