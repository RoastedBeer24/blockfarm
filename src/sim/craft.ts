// 제작: 재료로 만들고, 만든 것을 놓고, 도로 챙긴다. 불을 붙이고 끄는 것도 여기 있다. World에 붙는 함수들이다.
import { held } from "./chest";
import { mod } from "./growth";
import { type Item, ITEM } from "./items";
import type { Job } from "./jobs";
import { calm, canLift, NATURE } from "./matter";
import { type Bench, type Body, dirOf, type Kind, KINDS, type Player, RULES } from "./types";
import type { World } from "./world";

export interface Recipe {
  make: Item;
  /** 한 번에 나오는 수. */
  n?: number;
  needs: Partial<Record<Item, number>>;
  /** 어디서 만드는가: 맨손, 작업대, 불가. */
  at: Bench;
  /** 하나를 만드는 데 걸리는 시간 (초). */
  time: number;
}
/** 제작표. 새 것은 여기에 한 줄, 새 물건이면 ITEM에도 한 줄. 놓는 물건이면 ITEM에 place를 적는다. */
export const RECIPES: Recipe[] = [
  { make: "rope", needs: { straw: 3 }, at: "hand", time: 0.9 },
  { make: "flint", needs: { stone: 2 }, at: "hand", time: 0.9 },
  { make: "torch", n: 2, needs: { plank: 1, straw: 2 }, at: "hand", time: 0.9 },
  { make: "campfire", needs: { stone: 4, plank: 3 }, at: "hand", time: 1.4 },
  { make: "bench", needs: { plank: 8, stone: 2 }, at: "hand", time: 1.6 },
  { make: "crate", needs: { plank: 4 }, at: "bench", time: 1.2 },
  { make: "chest", needs: { plank: 10, stone: 1 }, at: "bench", time: 1.8 },
  { make: "pail", needs: { plank: 2, rope: 1 }, at: "bench", time: 1.2 },
  { make: "tub", needs: { plank: 6, rope: 2 }, at: "bench", time: 1.6 },
  { make: "paddy", n: 4, needs: { stone: 2, straw: 1 }, at: "hand", time: 0.9 },
  { make: "log", needs: { plank: 3 }, at: "hand", time: 1.1 },
  { make: "pot", needs: { stone: 3, plank: 1 }, at: "hand", time: 1.1 },
  { make: "coal", needs: { plank: 2 }, at: "fire", time: 1.6 },
  { make: "jar", needs: { shard: 3 }, at: "fire", time: 1.8 },
];
/** 놓을 수 있는 물건의 수. */
export const MOST = 60;
/** 밤사이에 타 없어지는 시간(초): 새벽 2시부터 6시까지. */
export const NIGHT = 168;
/** 물건의 종류마다 챙기면 되는 것. */
const PACK = Object.fromEntries((Object.keys(ITEM) as Item[]).filter((k) => ITEM[k].place).map((k) => [ITEM[k].place, k])) as Partial<Record<Kind, Item>>;

export const craft = {
  /** 지금 곁에서 쓸 수 있는 자리. */
  benches(this: World, p: Player): Set<Bench> {
    const out = new Set<Bench>(["hand"]);
    for (const b of this.solid) if (b.gone <= 0 && !b.by && !b.lying && Math.abs(b.y - p.y) < 1 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 1.6) {
      if (b.kind === "bench") out.add("bench");
      if (b.kind === "campfire" && b.state.burn > 0) out.add("fire");
    }
    return out;
  },
  /** 가진 재료로 몇 번 만들 수 있는가. */
  canMake(this: World, p: Player, r: Recipe): number {
    return Math.min(...(Object.entries(r.needs) as [Item, number][]).map(([k, n]) => Math.floor(p.bag[k] / n)));
  },
  /** 만들기 시작한다. count번 이어서 만든다. */
  craft(this: World, p: Player, make: Item, count: number): boolean {
    const i = RECIPES.findIndex((r) => r.make === make), r = RECIPES[i];
    if (!r) return false;
    const lack = !this.benches(p).has(r.at) ? (r.at === "bench" ? "작업대 근처에서 만든다" : "타고 있는 모닥불 근처에서 만든다") : this.canMake(p, r) < 1 ? "재료가 부족하다" : "";
    if (lack) return this.events.push({ type: "lack", who: p.id, need: lack }), false;
    const kind = r.at === "bench" ? "bench" : "campfire", site = r.at === "hand" ? null : this.solid.filter((b) => b.kind === kind && b.gone <= 0 && !b.by && (r.at === "bench" || b.state.burn > 0)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const [fx, fz] = dirOf(p.yaw);
    return this.start(p, { deed: "craft", target: site?.id ?? -1, x: site?.x ?? p.x + fx * 0.6, z: site?.z ?? p.z + fz * 0.6, done: false, still: true, item: make, recipe: i, pace: 1 - 0.05 * mod(p.stats.int), more: Math.max(0, Math.min(count, this.canMake(p, r)) - 1) });
  },
  /** 하나가 다 되었다. 재료는 이때 줄어든다. 그래서 하다 말아도 잃는 것이 없다. */
  made(this: World, p: Player, j: Job): void {
    const r = RECIPES[j.recipe!];
    if (this.canMake(p, r) < 1 || !this.benches(p).has(r.at)) return void (j.more = 0);
    for (const [k, n] of Object.entries(r.needs) as [Item, number][]) p.bag[k] -= n;
    p.bag[r.make] += r.n ?? 1;
    this.events.push({ type: "made", who: p.id, item: r.make, amount: r.n ?? 1 });
  },

  // ------------------------------------------------------------------ 놓기와 챙기기
  /** 윗면이 판판해 다른 것을 올려놓을 수 있는가. */
  shelf(b: Body): boolean {
    return b.gone <= 0 && !b.by && !b.lying && (b.kind === "crate" || b.kind === "bench" || b.kind === "barrel");
  },
  /** 놓을 자리. ok가 아니면 note에 까닭이 있다. */
  footing(this: World, p: Player, item: Item, at: [number, number] | null): { x: number; y: number; z: number; r: number; ok: boolean; note: string } {
    const q = KINDS[ITEM[item].place!], near = RULES.radius + q.r + 0.12, [fx, fz] = dirOf(p.yaw);
    let dx = at ? at[0] - p.x : fx, dz = at ? at[1] - p.z : fz;
    const l = Math.hypot(dx, dz) || 1, far = Math.min(1.9, Math.max(near, at ? l : near + 0.1));
    if (l < 0.05) (dx = fx), (dz = fz);
    else (dx /= l), (dz /= l);
    let x = p.x + dx * far, z = p.z + dz * far, y = this.walls.floor(x, z, p.y);
    // 판판한 물건 위를 가리켰으면 그 위에 올린다. 여러 겹이면 맨 위다. 손이 닿는 높이까지만
    const base = this.solid.filter((o) => this.shelf(o) && Math.hypot(o.x - (at?.[0] ?? x), o.z - (at?.[1] ?? z)) < o.r * 0.9 && Math.hypot(o.x - p.x, o.z - p.z) < 2.4).sort((a, b) => b.y - a.y)[0];
    if (base) (x = base.x), (z = base.z), (y = base.y + base.h);
    const out = (note: string) => ({ x, y, z, r: q.r, ok: !note, note });
    const [sx, sz] = this.walls.settle(x, z, q.r, y, q.h);
    if (Math.hypot(sx - x, sz - z) > 0.02 || (!base && Math.abs(y - p.y) > 0.6)) return out("벽이나 구조물에 막힌다");
    if (base && (q.r > base.r + 0.02 || y + q.h > p.y + 2.3)) return out(q.r > base.r + 0.02 ? "올려놓기에는 너무 크다" : "손이 닿지 않는다");
    if (this.solid.some((o) => o !== base && o.gone <= 0 && !o.by && o.y < y + q.h && o.y + o.h > y - 0.05 && Math.hypot(o.x - x, o.z - z) < o.r + q.r)) return out("다른 물건이 있다");
    if (!base && this.plots.some((o) => Math.abs(o.x - x) < 0.5 + q.r * 0.7 && Math.abs(o.z - z) < 0.5 + q.r * 0.7)) return out("밭 위에는 놓지 않는다");
    if (!base) for (const o of this.around(x, z, 2)) if (o.fix && Math.hypot(o.x - x, o.z - z) < o.r * (o.mat === "tree" ? 0.6 : 0.9) + q.r && (o.gone <= 0 || (o.gone > 1e8 && o.mat !== "tree"))) return out(o.gone > 0 ? "곧 다시 자랄 자리다" : "구조물에 막힌다");
    if (this.puddles.some((o) => o.spring && Math.hypot(o.x - x, o.z - z) < o.spring + q.r)) return out("물 위에는 놓을 수 없다");
    if (this.places.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + q.r)) return out("여기는 비워 둔다");
    if (this.bodies.filter((b) => b.made && b.gone <= 0).length >= MOST) return out("놓은 것이 너무 많다");
    return out("");
  },
  /** 만든 물건을 세상에 세운다. 없어진 것의 몸을 도로 쓴다. */
  build(this: World, kind: Kind, x: number, z: number, y = 0): Body {
    const used = this.bodies.find((b) => b.made && b.kind === kind && b.gone > 0), b = used ?? this.add(kind, x, z, y);
    b.made = true;
    Object.assign(b, { x, y, z, homeX: x, homeY: y, homeZ: z, vx: 0, vy: 0, vz: 0, gone: 0, until: undefined, by: 0, left: b.hp, lying: false, h: KINDS[kind].h, state: calm(), ache: 0, still: 0, fuel: b.fire });
    if (kind === "chest") (b.store = {}), (b.worn = {});
    if (b.fill) this.fillTo(b, 0);
    return b;
  },
  place(this: World, p: Player, j: Job): void {
    const item = j.item!, kind = ITEM[item].place!, q = this.footing(p, item, [j.x, j.z]);
    j.turn ??= 0;
    if (!(p.bag[item] > 0)) return;
    if (!q.ok) return void this.events.push({ type: "lack", who: p.id, need: q.note });
    // 밑의 풀은 눕고, 불가의 풀은 걷어 낸다
    for (const g of this.around(q.x, q.z, 1)) if (g.kind === "grass" && g.gone <= 0 && Math.abs(g.y - q.y) < 0.3 && Math.hypot(g.x - q.x, g.z - q.z) < q.r + (kind === "campfire" ? 0.75 : kind === "torch" ? 0.45 : 0.1)) this.lose(g, "cut");
    p.bag[item]--;
    const b = this.build(kind, q.x, q.z, q.y), old = p.worn[item]?.pop();
    b.turn = j.turn;
    // 쓰던 것부터 꺼낸다
    if (old) (b.left = old[0]), b.fire && (b.fuel = old[1]);
    this.events.push({ type: "built", target: b.id });
  },
  /** 손에 들 만한 세간인가: 한자리에 두는 것(모닥불)이 아니고, 힘이 닿는다. */
  handy(this: World, p: Player, item: Item): boolean {
    const q = ITEM[item].place && KINDS[ITEM[item].place!];
    return !!q && !q.fixed && canLift(p.stats.str, q.mass);
  },
  /** 가방의 물건을 꺼내 두 손에 든다. */
  unpack(this: World, p: Player, item: Item): Body | null {
    if (!this.handy(p, item) || !(p.bag[item] > 0) || p.hold >= 0) return null;
    if (this.bodies.filter((b) => b.made && b.gone <= 0).length >= MOST) return this.events.push({ type: "lack", who: p.id, need: "놓은 것이 너무 많다" }), null;
    const b = this.build(ITEM[item].place!, p.x, p.z, p.y), old = p.worn[item]?.pop();
    p.bag[item]--;
    if (old) (b.left = old[0]), b.fire && (b.fuel = old[1]);
    this.pickUp(p, b);
    return b;
  },
  /** 챙길 수 있는 물건인가. 빈 글이면 된다. */
  packable(b: Body): string | null {
    if (!PACK[b.kind]) return null;
    if (b.state.burn > 0) return b.fire ? "불을 꺼야 가방에 넣을 수 있다" : "타고 있다";
    return (b.fill?.kg ?? 0) > 0.5 || (b.store && held(b)) ? "비워야 가방에 넣을 수 있다" : "";
  },
  stow(this: World, p: Player, b: Body): void {
    if (b.gone > 0 || b.by || this.packable(b) !== "") return;
    const item = PACK[b.kind]!, worn = b.left < b.hp || (b.fire && (b.fuel ?? 0) < b.fire);
    if (worn) (p.worn[item] ??= []).push([b.hp > 1e6 ? 1e9 : b.left, b.fuel ?? 0]);
    p.bag[item]++;
    if (b.fill) this.fillTo(b, 0);
    this.lose(b, "harvest");
    // 농장에 있던 것도 챙기면 내 것이다. 아침에 다시 생기지 않는다
    b.until = 1e9;
    this.events.push({ type: "stowed", who: p.id, target: b.id });
  },

  // ------------------------------------------------------------------ 불 붙이기와 끄기
  /** 부싯돌로 바로 붙는 것인가. 굵은 나무에는 불똥만으로 붙지 않는다. */
  tinder(this: World, b: Body): boolean {
    return this.pouring <= 0.25 && b.gone <= 0 && !b.by && b.state.burn <= 0 && b.state.wet <= 0 && b.fuel !== 0 && NATURE[b.mat].ignite !== undefined && (!!b.fire || b.mat === "straw" || b.mat === "leaf" || (b.state.oil ?? 0) > 0);
  },
  /** 불똥을 튀긴다. 그 자리의 불쏘시개와 기름에 붙는다. */
  strikeFire(this: World, x: number, z: number, only: Body | null): boolean {
    const near = (o: { x: number; z: number }, r: number) => Math.hypot(o.x - x, o.z - z) < r;
    if (only) {
      if (this.tinder(only)) this.kindle(only);
      return only.state.burn > 0;
    }
    let hit = false;
    for (const q of this.puddles) if (q.liquid === "oil" && !(q.burn! > 0) && near(q, q.r + 0.15)) this.flare(q), (hit = true);
    for (const b of this.around(x, z, 1)) if ((b.kind === "grass" ? b.gone <= 0 && b.state.wet <= 0 && b.state.burn <= 0 : this.tinder(b)) && near(b, b.r + 0.25)) this.kindle(b), (hit ||= b.state.burn > 0);
    return hit;
  },
  /** 모닥불이나 횃불을 끈다. 남은 땔감은 그대로 둔다. */
  snuff(this: World, b: Body): void {
    if (!(b.state.burn > 0)) return;
    (b.fuel = b.state.burn), (b.state.burn = 0), (b.state.heat = 0);
    this.events.push({ type: "change", what: "body", id: b.id, change: "out" });
  },
  /** 밤이 지난 불: 네 시간만큼 더 타고, 모자라면 꺼진다. */
  overnight(this: World, b: Body): void {
    const lit = b.state.burn > 0, rest = lit ? Math.max(0, b.state.burn - NIGHT) : b.fuel ?? 0;
    b.state = calm();
    b.fuel = rest;
    if (lit) b.state.burn = rest;
    if (lit && !rest && b.kind === "torch") this.lose(b, "ash");
  },

  // ------------------------------------------------------------------ 갈아엎기
  /** 곡괭이로 밭 한 칸을 갈아엎는다. 심은 것도 함께 없어지고 맨땅으로 돌아간다. */
  raze(this: World, x: number, z: number): void {
    const b = this.plotAt(x, z);
    if (!b) return;
    if (b.gone <= 0) this.lose(b, "cut");
    b.moist = false;
    this.clearPlot(b);
  },
};
