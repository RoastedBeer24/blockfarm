// 일: 앞의 것을 알아보고, 도구로 일하고, 거두고 심고, 먹고 판다. World에 붙는 함수들이다 (world.ts가 모은다).
import { FUELS, isCrop, type Item, ITEM, MEALS, RAW, SEEDS } from "./items";
import { type Job, JOBS, supply } from "./jobs";
import { canLift } from "./matter";
import { CAN, type Liquid, POOL, POUR } from "./stuff";
import { type Body, type Deed, dirOf, KINDS, nameOf, type Offer, type Place, type Player, type Puddle, yawOf } from "./types";
import { TOOLS } from "./weapons";
import type { World } from "./world";
export const work = {
  equip(this: World, p: Player, i: number): void {
    if (p.tool === i) return;
    (p.tool = i), (p.weapon = TOOLS[i]), (p.combo = 0), (p.blade = p.blades[i]);
    this.events.push({ type: "swap", who: p.id });
  },
  eat(this: World, p: Player, what: Item | true): boolean {
    const k = what === true ? MEALS.find((q) => p.bag[q] > 0) : ITEM[what].food && p.bag[what] > 0 ? what : undefined;
    if (!k || p.health >= 100) return false;
    return this.start(p, { deed: "eat", target: -1, x: p.x, z: p.z, done: false, item: k });
  },
  /** 기억해 둔 일을 할 수 있으면 시작한다. */
  tryDeed(this: World, p: Player): boolean {
    const deed = p.later.deed!, item = p.later.item, d = JOBS[deed], held = p.hold >= 0;
    p.later.deed = null;
    if (held !== !!d.held) return false;
    const found = this.offers(p, deed), o = found.list.find((q) => q.deed === deed);
    if (!o) return false;
    if (!o.ok) return this.events.push({ type: "lack", who: p.id, need: o.note }), false;
    const b = o.target, x = found.place?.x ?? b?.x ?? p.x, z = found.place?.z ?? b?.z ?? p.z;
    if (d.chore !== undefined) {
      // 알맞은 연장을 꺼내 끝날 때까지 휘두른다
      p.chore = { target: b!.id, back: p.tool };
      this.equip(p, d.chore);
      return true;
    }
    if (!d.run && !d.clip) return false;
    return this.start(p, { deed, target: b?.id ?? -1, x, z, done: false, item: supply(p, deed, item) });
  },
  start(this: World, p: Player, job: Job): boolean {
    const back = p.tool, tool = JOBS[job.deed].tool;
    this.begin(p, "job");
    p.job = job;
    if (tool !== undefined && tool !== back) (job.back = back), this.equip(p, tool);
    if (Math.hypot(job.x - p.x, job.z - p.z) > 0.05) p.yaw = yawOf(job.x - p.x, job.z - p.z);
    this.events.push({ type: "job", who: p.id, deed: job.deed, target: job.target });
    return true;
  },
  /** 동작 가운데 결과가 나는 순간. */
  finish(this: World, p: Player, job: Job): void {
    job.done = true;
    const b = this.bodies[job.target] ?? null;
    this.events.push({ type: "work", who: p.id, deed: job.deed, target: job.target });
    JOBS[job.deed].run?.(this, p, b, job);
  },
  /** 하던 일을 비운다. 끝났든 끊겼든 여기를 지난다. */
  dropJob(this: World, p: Player): void {
    const back = p.job?.back;
    p.job = null;
    if (back !== undefined) this.equip(p, back);
  },
  endChore(this: World, p: Player): void {
    const c = p.chore;
    p.chore = null;
    if (c) this.equip(p, c.back);
  },
  /** 들고 있는 그릇으로 뜬다. 들 수 있는 만큼, 웅덩이에서는 고인 만큼만. */
  scoopUp(this: World, p: Player): void {
    const from = this.canDraw(p);
    if (!from) return;
    const b = this.bodies[p.hold], full = KINDS[b.kind].mass + b.cap!, want = Math.min(b.cap!, b.cap! - Math.max(0, full - p.strength * 4)) - b.fill!.kg;
    const q = this.springs.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r + 1) ? undefined : this.pool(p), got = q && !q.spring ? Math.min(want, (q.r / POOL) ** 2 * POUR) : want;
    // 샘은 떠도 줄지 않는다
    if (q && !q.spring) q.r = POOL * Math.sqrt(Math.max(0, (q.r / POOL) ** 2 - got / POUR));
    this.fillTo(b, b.fill!.kg + got, from);
  },
  /** 출하 상자에 넣거나 씨앗을 주문한다. 값은 다음 날 아침에 셈한다. */
  trade(this: World, p: Player, t: { sell?: Item; buy?: Item }): void {
    if (t.sell && p.bag[t.sell] > 0) (this.shipped[t.sell] = (this.shipped[t.sell] ?? 0) + p.bag[t.sell]), (p.bag[t.sell] = 0);
    const cost = t.buy && ITEM[t.buy].cost;
    if (cost && this.money >= cost) (this.money -= cost), (this.ordered[t.buy!] = (this.ordered[t.buy!] ?? 0) + 1);
  },
  /** 바로 앞의 칸. 괭이로 일굴 자리다. */
  ahead(p: Player): [number, number] {
    const [fx, fz] = dirOf(p.yaw);
    return [Math.floor(p.x + fx * 0.85) + 0.5, Math.floor(p.z + fz * 0.85) + 0.5];
  },
  /**
   * 앞에 있는 것과, 그것으로 할 수 있는 일. 첫째가 톡 눌렀을 때 하는 일이다.
   * want를 주면 그 일을 할 수 있는 가장 가까운 것을 고른다.
   */
  offers(this: World, p: Player, want?: Deed): { target: Body | null; place: Place | null; list: Offer[] } {
    const [fx, fz] = dirOf(p.yaw), found: { v: number; target: Body | null; place: Place | null; list: Offer[] }[] = [];
    const near = (x: number, z: number, r: number, reach: number): number => {
      const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), d = l - r;
      return d > reach ? Infinity : Math.max(0, d) + (l > 0.05 ? 1 - (dx * fx + dz * fz) / l : 0) * 0.45;
    };
    const put = (v: number, target: Body | null, list: (Offer | false | null | undefined)[], place: Place | null = null) => {
      const l = list.filter(Boolean) as Offer[];
      if (v < Infinity && l.length) found.push({ v, target, place, list: l });
    };
    const o = (deed: Deed, target: Body | null, ok = true, note = ""): Offer => ({ deed, ok, target, note });
    const wood = FUELS.filter((k) => p.bag[k] > 0), food = RAW.find((k) => p.bag[k] > 0), seed = SEEDS.find((k) => p.bag[k] > 0);
    if (want === "draw") {
      // 뜨기는 그릇을 든 채로 하는 하나뿐인 일이다
      const well = this.springs.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 1), q = well ?? this.pool(p);
      return { target: null, place: q ? { kind: "pool", x: q.x, z: q.z, r: q.r } : null, list: this.canDraw(p) ? [o("draw", null)] : [] };
    }
    if (want === "till") {
      const [x, z] = this.ahead(p);
      return { target: null, place: { kind: "soil", x, z, r: 0.5 }, list: [o("till", null, this.canTill(x, z), "여기는 일굴 수 없다")] };
    }
    for (const b of [...this.solid, ...this.around(p.x, p.z, 2)]) {
      if (b.by || b.kind === "grass" || b.foe || Math.abs(b.y - p.y) > 1.1) continue;
      const name = nameOf(b);
      if (b.fix && isCrop(name) && (b.gone <= 0 || this.plots.includes(b) || !this.plots.length)) {
        const v = near(b.x, b.z, 0.25, 1.15), dry = !b.moist && o("water", b, p.can > 0, p.can > 0 ? "" : "물뿌리개가 비었다");
        if (b.gone > 0) put(v + 0.12, b, [o("plant", b, !!seed, "씨앗"), dry]);
        else if ((b.grown ?? 1) >= 1) put(v, b, [o("harvest", b), o("look", b)]);
        // 물까지 준 것은 볼일이 없으니 뒤로 물린다
        else put(v + (dry ? 0.05 : 1.5), b, [dry, o("look", b)]);
        continue;
      }
      if (b.gone > 0) continue;
      const look = o("look", b);
      if (b.kind === "campfire" || b.kind === "torch") {
        const lit = b.state.burn > 0, v = near(b.x, b.z, b.r, b.kind === "torch" ? 0.9 : 1.4);
        if (b.kind === "torch") put(v, b, [o("lift", b), lit && o("heat", b), look]);
        else put(v, b, [lit && food && o("cook", b, true, ITEM[food].name), lit && o("heat", b), wood.length > 0 && o("stoke", b, true, ITEM[wood[0]].name), look]);
      } else if (b.mat === "tree") put(near(b.x, b.z, b.r, 1.15), b, [o("chop", b), o("shake", b), look]);
      else if (name === "rock") put(near(b.x, b.z, b.r, 1), b, [o("mine", b), look]);
      else if (name === "bush") put(near(b.x, b.z, b.r, 0.8) + 0.2, b, [o("clear", b), look]);
      else if (name === "bin") put(near(b.x, b.z, b.r, 1.1), b, [o("ship", b), look]);
      else if (name === "sign") put(near(b.x, b.z, b.r, 1.1), b, [o("read", b), o("chop", b)]);
      else if (b.fix && b.r < 1) put(near(b.x, b.z, b.r, 0.8) + 0.35, b, [o("shove", b), o("chop", b), look]);
      else if (b.gem || b.kind === "dummy") put(near(b.x, b.z, b.r, 0.9) + 0.2, b, [o("shove", b), look]);
      else if (!b.fixed) {
        const heavy = !canLift(p.strength, b.mass);
        put(near(b.x, b.z, b.r, 0.8), b, [!heavy && o("lift", b, true, `${Math.round(b.mass * 10) / 10}kg`), o("shove", b), b.mat === "stone" && o("mine", b), look]);
      }
    }
    for (const q of this.places) {
      const v = near(q.x, q.z, q.r, q.kind === "door" ? 0.8 : 1);
      if (q.kind === "well") put(v, null, [p.can < CAN && o("fill", null), o("wash", null)], q);
      else {
        const house = this.big.find((b) => nameOf(b) === "house"), gone = !!house && house.gone > 0;
        put(v, house ?? null, [o("sleep", null, !gone, gone ? "집이 타 버렸다" : ""), house && o("look", house)], q);
      }
    }
    if (!this.places.length) for (const q of this.springs) put(near(q.x, q.z, q.r, 1), null, [p.can < CAN && o("fill", null), o("wash", null)]);
    const pool = this.pool(p);
    if (pool) put(0.7, null, pool.liquid === "oil" ? [o("coat", null)] : [p.can < CAN && o("fill", null), o("wash", null)]);
    found.sort((a, b) => a.v - b.v);
    const best = want ? found.find((q) => q.list.some((k) => k.deed === want && k.ok)) ?? found.find((q) => q.list.some((k) => k.deed === want)) : found[0];
    return best ?? { target: null, place: null, list: [o("shove", null)] };
  },
  /** 우물이나 고인 물, 기름에서 그릇을 채울 수 있는가. 채울 액체를 준다. */
  canDraw(this: World, p: Player): Liquid | null {
    const b = p.hold >= 0 ? this.bodies[p.hold] : null;
    if (!b?.fill || b.fill.kg > b.cap! - 0.5) return null;
    if (this.springs.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 1)) return "water";
    const q = this.pool(p), l = q && (q.liquid ?? "water");
    return l && (b.fill.kg < 0.5 || b.fill.liquid === l) ? l : null;
  },
  pool(this: World, p: Player): Puddle | undefined {
    return this.puddles.find((q) => !(q.burn! > 0) && !(q.ice! > 0) && q.r > 0.4 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.3);
  },
};
