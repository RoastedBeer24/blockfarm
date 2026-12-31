// 일: 앞의 것을 알아보고, 도구로 일하고, 거두고 심고, 먹고 판다. World에 붙는 함수들이다 (world.ts가 모은다).
import { levelOf, maxHealth } from "./growth";
import { maxMana } from "./spells";
import { type Bag, CROPS, FUELS, isCrop, type Item, ITEM, MEALS, RAW } from "./items";
import { fed } from "./crops";
import { warming } from "./items";
import { fits, HOE, isItem, type Job, JOBS, supply } from "./jobs";
import { isShed, outOf, SHEDS } from "./shed";
import { FEEDER, HATCH } from "./poultry";
import { owned, RACK, TANK } from "./stock";
import { inWood, WOOD_KEYS } from "./woods";
import { CAN, DASH, type Liquid, POOL, POUR } from "./stuff";
import { type Body, type Deed, dirOf, type Found, type Input, isBrush, KINDS, nameOf, type Offer, type Place, type Player, type Puddle, yawOf } from "./types";
import { TOOLS } from "./weapons";
import { BIN, ROTS } from "./manure";
import { STROKES } from "./channel";
import { HAND, isTile } from "./tiles";
import type { World } from "./world";
/** 젖을 받을 양동이. 무슨 나무든 된다. */
const TAGS_PAIL = WOOD_KEYS.map((w) => inWood("pail", w));
export const work = {
  equip(this: World, p: Player, i: number): void {
    if (p.tool === i) return;
    if (p.act === "draw" || p.act === "guard") this.end(p);
    (p.tool = i), (p.weapon = TOOLS[i]), (p.combo = 0), (p.blade = p.blades[i]);
    this.events.push({ type: "swap", who: p.id });
  },
  eat(this: World, p: Player, what: Item | true): boolean {
    // 추울 때는 배가 불러도 따뜻한 것을 먹어 몸을 데울 수 있다
    const full = p.health >= maxHealth(p), chilly = p.cold > 0.02 && p.snug <= 0, may = (q: Item) => p.bag[q] > 0 && ((!!ITEM[q].food && !full) || (chilly && warming(q)) || (!!ITEM[q].mana && (p.mana ?? 0) < maxMana(p) - 0.5));
    const k = what === true ? MEALS.find(may) ?? MEALS.find((q) => p.bag[q] > 0) : (ITEM[what].food || ITEM[what].mana) && p.bag[what] > 0 ? what : undefined;
    if (!k || !may(k)) {
      this.events.push({ type: "lack", who: p.id, need: k ? (ITEM[k].mana ? "마나가 이미 가득하다" : "체력이 이미 가득하다") : "먹을 것이 없다" });
      return false;
    }
    return this.start(p, { deed: "eat", target: -1, x: p.x, z: p.z, done: false, item: k });
  },
  /** 기억해 둔 일을 할 수 있으면 시작한다. */
  tryDeed(this: World, p: Player): boolean {
    const { item, at } = p.later, deed = p.later.deed!, d = JOBS[deed];
    let held = p.hold >= 0;
    let mark = p.later.mark;
    p.later.deed = null;
    if (deed === "stow" && held) {
      // 빈 것을 들고 있으면 그대로 가방에 넣는다
      const b = this.bodies[p.hold];
      if (this.packable(b) !== "") return false;
      return this.free(p, b), this.stow(p, b), true;
    }
    if (deed === "draw" && !held) {
      // 가방의 그릇을 고른 채로도 뜬다. 꺼내 들고 담근다
      if (!this.canDraw(p) || !isItem(p.grip) || !this.unpack(p, p.grip)) return false;
      held = true;
    }
    if (deed === "light" && !held && p.grip === "torch" && p.bag.torch > 0) {
      // 타는 불에 횃불을 대어 옮긴다. 꺼내 들고 있게 된다
      const from = this.offers(p, "light", mark).target, t = from && from.state.burn > 0 ? this.unpack(p, "torch") : null;
      if (!t) return false;
      return (p.yaw = yawOf(from!.x - p.x, from!.z - p.z)), this.kindle(t), true;
    }
    if (held !== !!d.held || deed === "craft") return false;
    if (!fits(p, deed)) return false;
    if (at && !mark && deed === "water") {
      // 물뿌리개는 어디에나 뿌린다
      const [x, z] = this.reachable(p, at), q = this.vesselAt(x, z);
      if (p.can <= 0) return this.events.push({ type: "lack", who: p.id, need: "물뿌리개가 비었다" }), false;
      return this.start(p, { deed, target: -1, x: q?.x ?? x, z: q?.z ?? z, done: false, still: true });
    }
    if (deed === "place") {
      if (!isItem(item) || !(ITEM[item].place || ITEM[item].furn) || !(p.bag[item] > 0)) return false;
      const q = this.footing(p, item, at, p.later.turn);
      if (!q.ok) return this.events.push({ type: "lack", who: p.id, need: q.note }), false;
      return this.start(p, { deed, target: -1, x: q.x, z: q.z, done: false, still: true, item, turn: q.turn ?? p.later.turn });
    }
    if (deed === "lay") {
      const k = this.layable(p);
      if (!k || !at) return false;
      if (Math.hypot(at[0] - p.x, at[1] - p.z) > HAND) return this.events.push({ type: "lack", who: p.id, need: "너무 멀다" }), false;
      return this.start(p, { deed, target: -1, x: at[0], z: at[1], to: p.later.to ?? null, done: false, still: true, item: k, turn: p.later.turn });
    }
    if (deed === "raze") {
      const [x, z] = this.ahead(p, at);
      if (!this.plotAt(x, z) && !this.floorAt(x, z)) return false;
      return this.start(p, { deed, target: -1, x, z, done: false, still: true });
    }
    if (deed === "light" && !mark) {
      // 가리킨 데의 불쏘시개에 붙인다. 모닥불이나 횃불을 가리켰으면 그것에
      const [x, z] = this.reachable(p, at), b = this.solid.find((o) => this.tinder(o) && Math.hypot(o.x - x, o.z - z) < o.r + 0.25);
      return this.start(p, { deed, target: b?.id ?? -1, x: b?.x ?? x, z: b?.z ?? z, done: false, still: true });
    }
    // 씨앗은 가리킨 밭에 심는다
    if (at && !mark && deed === "plant") {
      const [x, z] = this.ahead(p, at), use = supply(p, deed, item);
      if (!use) return false;
      const q = this.canSet(use, x, z);
      if (!q.ok) return this.events.push({ type: "lack", who: p.id, need: q.note }), false;
      return this.start(p, { deed, target: q.plot?.id ?? -1, x, z, done: false, item: use });
    }
    const found = this.offers(p, deed, mark, at), o = found.list.find((q) => q.deed === deed);
    if (!o) return false;
    if (!o.ok) return this.events.push({ type: "lack", who: p.id, need: o.note }), false;
    const b = o.target, x = found.place?.x ?? b?.x ?? p.x, z = found.place?.z ?? b?.z ?? p.z;
    if (d.chore !== undefined) {
      // 알맞은 연장을 꺼내 끝날 때까지 휘두른다
      p.chore = { target: b!.id, back: p.tool, stump: !!b!.stump };
      this.equip(p, d.chore);
      return true;
    }
    if (!d.run && !d.clip) return false;
    const use = supply(p, deed, item);
    if ((d.uses || deed === "plant") && !use) return false;
    return this.start(p, { deed, target: b?.id ?? -1, x, z, done: false, item: use });
  },
  start(this: World, p: Player, job: Job): boolean {
    const back = p.tool, tool = job.deed === "harvest" && CROPS[nameOf(this.bodies[job.target]) as keyof typeof CROPS]?.hoe ? HOE : JOBS[job.deed].tool;
    this.begin(p, "job");
    p.job = job;
    if (job.deed === "pump") job.more = STROKES - 1;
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
    const b = this.bodies[p.hold], full = b.mass - b.fill!.kg + b.cap!, want = Math.min(b.cap!, b.cap! - Math.max(0, full - p.stats.str * 4)) - b.fill!.kg;
    const tub = this.tub(p, b);
    if (tub) {
      // 큰 그릇에서 떠내면 그만큼 줄어든다
      const n = Math.min(want, tub.fill!.kg);
      this.fillTo(tub, tub.fill!.kg - n);
      return this.fillTo(b, b.fill!.kg + n, from);
    }
    const got = this.springs.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r + 1) ? want : this.ladle(p.x, p.z, p.y, 0.8, from, want);
    this.fillTo(b, b.fill!.kg + got, from);
  },
  /** 출하 상자에 넣고 꺼내기, 버리기, 떨구기. 출하한 값은 다음 날 아침에 셈한다. 사는 것은 마을 가게(market.ts)에서만 한다. */
  trade(this: World, p: Player, t: NonNullable<Input["trade"]>): void {
    if (t.box !== undefined) return this.chestTrade(p, t);
    if (t.shop) return this.shopTrade(p, t);
    const move = (from: Partial<Bag>, to: Partial<Bag>, k: Item) => {
      const n = t.all ? from[k] ?? 0 : Math.min(1, from[k] ?? 0);
      (from[k] = (from[k] ?? 0) - n), (to[k] = (to[k] ?? 0) + n);
    };
    if (t.toss && p.bag[t.toss] > 0) {
      // 발 앞으로 던져 떨군다. 도로 끌려오지 않게 떨군 사람을 적어 둔다
      const [fx, fz] = dirOf(p.yaw), a = (this.dice() - 0.5) * 0.7, dx = fx * Math.cos(a) - fz * Math.sin(a), dz = fx * Math.sin(a) + fz * Math.cos(a);
      p.bag[t.toss]--;
      const old = p.worn[t.toss]?.pop();
      this.loot.push({ id: ++this.drops, kind: t.toss, x: p.x, y: p.y + 0.6, z: p.z, vx: dx * 4.2, vy: 3, vz: dz * 4.2, t: 0, shy: p.id, ...(old && { old }) });
    }
    if (t.trash && p.bag[t.trash] > 0) {
      const k = t.trash, n = t.all ? p.bag[k] : 1, old = p.worn[k]?.splice(-n) ?? [];
      // 같은 것을 이어서 버리면 함께 되찾을 수 있다
      const same = p.trash?.k === k ? p.trash : null;
      (p.bag[k] -= n), (p.trash = { k, n: n + (same?.n ?? 0), old: [...(same?.old ?? []), ...old] });
      this.events.push({ type: "trashed", who: p.id, item: k, n });
    }
    if (t.restore && p.trash) {
      const { k, n, old } = p.trash;
      (p.bag[k] += n), old.length && (p.worn[k] ??= []).push(...old), (p.trash = null);
    }
    if (t.sell) {
      move(p.bag, this.shipped, t.sell);
      // 쓰던 것은 나중에 팔린다. 도로 꺼낼 때를 위해 따로 적어 둔다
      const l = p.worn[t.sell];
      if (l && l.length > p.bag[t.sell]) (this.shelved[t.sell] ??= []).push(...l.splice(p.bag[t.sell]));
    }
    if (t.back) {
      move(this.shipped, p.bag, t.back);
      const l = this.shelved[t.back], n = this.shipped[t.back] ?? 0;
      if (l && l.length > n) (p.worn[t.back] ??= []).push(...l.splice(n));
    }
  },
  /** 손이 닿는 만큼 당긴 자리. 가리킨 곳이 없으면 바로 앞이다. */
  reachable(p: Player, at: [number, number] | null): [number, number] {
    const [fx, fz] = dirOf(p.yaw);
    if (!at) return [p.x + fx * 0.85, p.z + fz * 0.85];
    const dx = at[0] - p.x, dz = at[1] - p.z, k = Math.min(1, 1.6 / (Math.hypot(dx, dz) || 1));
    return [p.x + dx * k, p.z + dz * k];
  },
  /** 일구거나 심을 칸의 가운데. */
  ahead(this: World, p: Player, at: [number, number] | null = null): [number, number] {
    const [x, z] = this.reachable(p, at);
    return [Math.floor(x) + 0.5, Math.floor(z) + 0.5];
  },
  /** 앞에 있는 것 하나와 할 수 있는 일. want를 주면 그 일을 할 수 있는 것을, mark를 주면 골라 둔 것을 준다. */
  offers(this: World, p: Player, want?: Deed, mark: string | null = null, at: [number, number] | null = null): Found {
    if (want === "draw") {
      // 뜨기는 그릇을 든 채로 하는 하나뿐인 일이다
      const mine = p.hold >= 0 ? this.bodies[p.hold] : this.inBag(p), tub = mine?.fill && this.tub(p, mine);
      if (tub) return { key: "draw", v: 0, spot: tub, target: null, place: { kind: "pool", x: tub.x, z: tub.z, r: tub.r }, list: this.canDraw(p) ? [{ deed: "draw", ok: true, target: null, note: "" }] : [] };
      const well = this.springs.find((q) => this.runs(q) && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 1), q = well ?? this.pool(p);
      return { key: "draw", v: 0, spot: q ?? null, target: null, place: q ? { kind: "pool", x: q.x, z: q.z, r: q.r } : null, list: this.canDraw(p) ? [{ deed: "draw", ok: true, target: null, note: "" }] : [] };
    }
    if (want === "till") {
      const [x, z] = this.ahead(p, at);
      return { key: "till", v: 0, spot: { x, z, r: 0.5 }, target: null, place: { kind: "soil", x, z, r: 0.5 }, list: [{ deed: "till", ok: this.canTill(x, z), target: null, note: "여기는 밭으로 만들 수 없다" }] };
    }
    const all = this.targets(p), found = mark && all.some((q) => q.key === mark) ? all.filter((q) => q.key === mark) : all;
    const best = want ? found.find((q) => q.list.some((k) => k.deed === want && k.ok)) ?? found.find((q) => q.list.some((k) => k.deed === want)) : found[0];
    return best ?? { key: "", v: 0, target: null, place: null, spot: null, list: [] };
  },
  /**
   * 손이 닿는 것 모두와, 그것으로 할 수 있는 일. 가깝고 앞에 있는 것부터다.
   * 일의 첫째가 톡 눌렀을 때 하는 일이다.
   */
  targets(this: World, p: Player): Found[] {
    if (p.sit) return [];
    const [fx, fz] = dirOf(p.yaw), found: Found[] = [];
    const near = (x: number, z: number, r: number, reach: number): number => {
      const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), d = l - r;
      return d > reach || !this.within(p, x, z, r) ? Infinity : Math.max(0, d) + (l > 0.05 ? 1 - (dx * fx + dz * fz) / l : 0) * 0.45;
    };
    const put = (v: number, target: Body | null, list: (Offer | false | null | undefined)[], place: Place | null = null, pool: Puddle | null = null) => {
      const l = (list.filter(Boolean) as Offer[]).filter((q) => fits(p, q.deed)), spot = place ?? pool ?? target;
      if (v < Infinity && l.length) found.push({ key: place ? `p${place.x},${place.z}` : target ? `b${target.id}` : "pool", v, target, place, spot: spot && { x: spot.x, z: spot.z, r: spot.r }, list: l });
    };
    const o = (deed: Deed, target: Body | null, ok = true, note = ""): Offer => ({ deed, ok, target, note });
    const wood = FUELS.filter((k) => p.bag[k] > 0), food = RAW.find((k) => p.bag[k] > 0), grip = p.grip, seed = isItem(grip) && (!!ITEM[grip].seed || !!ITEM[grip].bed) && p.bag[grip] > 0, can = grip === "can", reap = grip === null && TOOLS[p.tool].tool === "sickle";
    // 빈 그릇을 고르고 있으면 뜰 수 있는 곳에서 뜨기가 먼저다
    const cup = p.hold < 0 ? this.inBag(p) : null, dip = !!cup && !!this.canDraw(p), tub = cup && this.tub(p, cup);
    for (const b of this.solid) if (b.life?.kept && b.gone <= 0 && !b.by) {
      // 도구가 없으면 쓰다듬은 뒤에 까닭을 알려 준다
      const mine = owned(b.life), no = mine ? "" : this.adoptNote(b), done = (b.life.hen ?? b.life.stock)?.pet, ripe = this.ripe(b), pail = TAGS_PAIL.some((k) => p.bag[k] > 0);
      put(near(b.x, b.z, b.r, 0.95) + (done && !ripe ? 0.7 : 0.12), b, mine ? [ripe && (b.kind === "goat" ? o("milk", b, pail, "양동이가 있어야 한다") : o("shear", b, p.bag.shears > 0, "양털 가위가 있어야 한다. 목장에서 판다")), !(ripe && done && !(b.kind === "goat" ? pail : p.bag.shears > 0)) && o("pet", b)] : [o("adopt", b, !no, no)]);
    }
    // 건물 안의 둥지, 먹이통, 물통, 헌 짚
    const den = this.sheds.length ? this.housed(p.x, p.z) : undefined, plan = den && SHEDS[den.fix!.name];
    if (den && plan) {
      den.nests?.forEach((n, i) => {
        if (!n.eggs.length) return;
        const [x, z] = outOf(den, plan.nests![i][0], plan.nests![i][1]), sat = n.hen !== undefined && this.bodies[n.hen].life?.hen?.seat?.why === "brood", left = n.hen !== undefined ? Math.max(1, HATCH - (this.day - n.since!)) : 0;
        put(near(x, z, 0.3, 1), null, [o("collect", null, !sat, `품고 있다. ${left}일 뒤 아침에 깬다`)], { kind: "nest", x, z, r: 0.3, name: "둥지", id: String(i) });
      });
      const [x, z] = outOf(den, ...plan.feeder!), food = den.nests ? "feed" as const : "hay" as const, full = (den.feed ?? 0) >= (den.nests ? FEEDER : RACK), wide = den.nests ? 0.3 : 0.9;
      put(near(x, z, wide, 0.8), null, [o("feed", null, !full && p.bag[food] > 0, full ? "가득하다" : `${den.nests ? "모이가" : "건초가"} 없다. 목장에서 판다`)], { kind: "feeder", x, z, r: wide, name: den.nests ? "모이통" : "건초통" });
      if (plan.tank) {
        const [x, z] = outOf(den, ...plan.tank), full = den.water! >= TANK - 0.5 && !den.frozen;
        put(near(x, z, 0.8, 0.8), null, [o("tank", null, !full && p.can > 0, full ? "가득하다" : "물뿌리개가 비었다")], { kind: "tank", x, z, r: 0.8, name: "물통" });
        if (den.dung) { const [u, v] = outOf(den, 0, 0.5); put(near(u, v, 0.5, 1.2) + 0.6, null, [o("muck", null)], { kind: "muck", x: u, z: v, r: 0.5, name: "헌 짚" }); }
      }
    }
    for (const b of [...this.solid, ...this.around(p.x, p.z, 2)]) {
      if (b.by || b.kind === "grass" || b.life || Math.abs(b.y - p.y) > 1.1 || this.asleep(b)) continue;
      const name = nameOf(b);
      if (b.fix && isCrop(name) && (b.gone <= 0 || this.plots.includes(b) || !this.plots.length)) {
        const v = near(b.x, b.z, 0.25, 1.15), dry = !b.moist && !fed(b.bed) && o("water", b, p.can > 0, p.can > 0 ? "" : "물뿌리개가 비었다");
        const set = seed && b.gone > 0 && v < Infinity && this.canSet(grip as Item, b.x, b.z);
        if (b.gone > 0) put(v + (seed ? 0 : 0.4), b, [set && o("plant", b, set.ok, set.note), dry]);
        else if (b.dead) put(v, b, [o("clear", b)]);
        else if ((b.grown ?? 1) >= 1) {
          // 베어 거두는 작물(양배추, 해바라기)은 낫을 들어야 한다. 뽑거나 따는 것은 무엇을 들고 있든 된다
          const ok = reap || !CROPS[name].sickle;
          put(v + (ok ? 0 : 0.5), b, [o("harvest", b, ok, ok ? "" : "낫을 들어야 수확할 수 있다")]);
        }
        // 물까지 준 것은 볼일이 없으니 뒤로 물린다
        else put(v + (dry ? 0.05 : 1.5), b, [dry]);
        continue;
      }
      if (b.gone > 0) continue;
      if (isShed(b)) {
        // 문은 안에서도 밖에서도 연다. 거두기는 밖에서만 한다
        const [x, z] = this.doorOf(b, -0.07), hot = b.state.burn > 0, inside = this.housed(p.x, p.z) === b, clear = this.vacant(b), v = near(x, z, 0.3, inside ? 1.6 : 1.05);
        put(v, b, [o("swing", b, !hot, "타고 있다"), !inside && o("unset", b, !hot && clear, hot ? "타고 있다" : "안에 있는 것을 먼저 내보낸다")]);
        if (v < Infinity) { const f = found.at(-1); if (f?.target === b) f.spot = { x, z, r: 0.45 }; }
        continue;
      }
      if (isTile(b)) {
        if (name === "pump") put(near(b.x, b.z, 0.25, 1), b, [o("pump", b, b.state.burn <= 0 && (!this.pond || this.ice <= 0.3), b.state.burn > 0 ? "타고 있다" : "연못이 얼어 있다")]);
        if (name === "composter") {
          const q = this.binOf(b), hot = b.state.burn > 0, some = ROTS.some((k) => p.bag[k] > 0);
          put(near(b.x, b.z, 0.36, 0.95), b, [q.done > 0 && o("dig", b, !hot, "타고 있다"), o("rot", b, !hot && some && q.all < BIN, hot ? "타고 있다" : q.all >= BIN ? "가득 찼다" : "넣을 섬유나 짚, 작물이 없다")]);
        }
        if (name === "gate" || name === "sluice") put(near(b.x, b.z, 0.2, 0.95), b, [o("swing", b, b.state.burn <= 0, "타고 있다")]);
        continue;
      }
      // 물뿌리개를 들고 있으면 그릇에 붓고 불을 끈다
      const wet = can && (this.vesselAt(b.x, b.z) === b || (b.state.burn > 0 && b.r < 1)) && o("water", b, p.can > 0, p.can > 0 ? "" : "물뿌리개가 비었다");
      if (b.kind === "campfire" || b.kind === "torch") {
        const lit = b.state.burn > 0, v = near(b.x, b.z, b.r, b.kind === "torch" ? 0.9 : 1.4);
        const strike = !lit && grip === "flint" && o("light", b, this.tinder(b), this.rainAt(b.x, b.z) > 0.25 ? "비가 와서 붙지 않는다" : b.state.wet > 0 ? "젖어 있다" : "땔감이 없다"), take = lit && grip === "torch" && p.bag.torch > 0 && o("light", b, this.handy(p, "torch")), out = lit && o("snuff", b), pack = !lit && o("stow", b);
        if (b.kind === "torch") put(v, b, [strike, take, lit && o("heat", b), out, pack, wet]);
        else put(v, b, [strike, take, lit && food && o("cook", b, true, ITEM[food].name), lit && o("heat", b), wood.length > 0 && o("stoke", b, true, ITEM[wood[0]].name), lit && o("craft", b), out, pack, wet]);
      } else if (b.mat === "tree") put(near(b.x, b.z, b.r, 1.15), b, [o("chop", b), !b.burnt && !b.stump && o("shake", b)]);
      else if (b.fix && b.mat === "stone") put(near(b.x, b.z, b.r, 1), b, [o("mine", b)]);
      else if (isBrush(name)) put(near(b.x, b.z, b.r, 0.8) + 0.2, b, [o("clear", b)]);
      else if (name === "bin") put(near(b.x, b.z, b.r, 1.1), b, [o("ship", b)]);
      else if (name === "sign" || name === "mailbox") put(near(b.x, b.z, b.r, 1.1), b, [o("read", b), name === "sign" && o("chop", b)]);
      else if (b.fix && b.r < 1) put(near(b.x, b.z, b.r, 0.8) + 0.35, b, [o("chop", b)]);
      else if (b.gem || b.kind === "dummy") continue;
      else if (!b.fixed) {
        // 똑바로 서 있고 얼지도 타지도 않는 그릇이라야 담긴 것을 쓴다
        const pack = this.packable(b), full = !!b.fill && !b.lying && !(b.state.ice! > 0) && b.state.burn <= 0;
        put(near(b.x, b.z, b.r, 0.8), b, [tub === b && dip && o("draw", b), (b.kind === "bench" || b.kind === "saw") && o("craft", b), (b.kind === "log" || b.kind === "branch") && o("chop", b), b.kind === "giant" && o("clear", b), b.kind === "chest" && o("open", b, b.state.burn <= 0, "타고 있다"), full && b.fill!.kg >= DASH && b.fill!.liquid === "water" && p.can < CAN && o("fill", b, true, `${Math.round(b.fill!.kg)}kg`), grip === "flint" && b.state.burn <= 0 && this.tinder(b) && o("light", b), wet, b.mat === "stone" && o("mine", b), full && b.fill!.liquid === "water" && b.fill!.kg >= 1 && o("wash", b), full && b.fill!.liquid === "oil" && b.fill!.kg >= 0.3 && o("coat", b), pack !== null && b.state.burn <= 0 && o("stow", b, !pack, pack)]);
      }
    }
    for (const q of this.places) {
      const v = near(q.x, q.z, q.r, q.kind === "door" ? 0.8 : 1);
      if (q.kind === "well") {
        // 마을의 분수는 추우면 언다
        const hard = !this.runs(q), no = "얼어 있다";
        put(v, null, [dip && o("draw", null, !hard, no), p.can < CAN && o("fill", null, !hard, no), o("wash", null, !hard, no)], q);
      }
      else if (q.kind === "road") put(v, null, [o("travel", null)], q);
      else if (q.kind === "seat") put(v + 0.2, null, [!this.players.some((o) => o.sit && Math.hypot(o.sit.x - q.x, o.sit.z - q.z) < 0.1) && o("sit", null), !!q.piece && o("unset", null)], q);
      else if (q.kind === "folk") put(v, null, [q.shop && o("shop", null), o("talk", null)], q);
      // 깔개는 위에 선 다른 가구보다 뒤로 물린다
      else if (q.kind === "furn") put(v + 0.25 + (ITEM[this.pieces[this.pieceAt(q.x, q.z)].k].furn!.kind === "rug" ? 0.8 : 0), null, [o("unset", null)], q);
      else if (q.kind === "house" || q.kind === "board") put(v, null, [o("look", null)], q);
      else {
        const house = this.big.find((b) => nameOf(b) === "house"), gone = !!house && house.gone > 0;
        put(v, house ?? null, [o("sleep", null, !gone, gone ? "집이 타 버렸다" : ""), !!q.piece && o("unset", null)], q);
      }
    }
    // 농장을 두른 돌담이 무너진 데: 돌을 쌓아 고친다
    this.gaps.forEach((g, k) => {
      const n = this.mendCost(k), q: Place = { kind: "gap", x: g.x + g.dx * 0.85, z: g.z + g.dz * 0.85, r: 0.5 }, d = Math.hypot(q.x - p.x, q.z - p.z) - q.r;
      if (n && d < 1.1 && p.y < 1) put(Math.max(0, d) + 0.1, null, [o("rebuild", null, p.bag.stone >= n, `돌 ${n}개가 필요하다. 지금 ${p.bag.stone}개`)], q);
    });
    if (!this.places.length) for (const q of this.springs) put(near(q.x, q.z, q.r, 1), null, [dip && o("draw", null), p.can < CAN && o("fill", null)]);
    // 땅바닥의 물로는 (샘이라도) 씻지 못한다. 씻는 것은 우물과 물이 담긴 그릇이다. 샘에서는 물뿌리개만 채운다
    const pool = this.pool(p);
    if (pool) put(0.7, null, [dip && !tub && o("draw", null), pool.liquid === "oil" ? o("coat", null) : !!pool.spring && p.can < CAN && o("fill", null), !!pool.pond && o("wash", null)], null, pool);
    return found.sort((a, b) => a.v - b.v);
  },
  /** 손에 고른 가방 속의 빈 그릇. 아직 꺼내지 않았으므로 셈에만 쓴다. */
  inBag(this: World, p: Player): Body | null {
    const kind = isItem(p.grip) && p.bag[p.grip] > 0 ? ITEM[p.grip].place : undefined, q = kind && KINDS[kind];
    return q?.cap ? ({ ...q, id: -1, kind, fill: { liquid: "water", kg: 0, leak: 0 } } as unknown as Body) : null;
  },
  /** 얼지 않은 물인가. 이름이 있는 것(마을의 분수)은 추우면 언다. */
  runs(this: World, q: { name?: string }): boolean {
    return !q.name || this.ice <= 0.3;
  },
  /** 우물이나 고인 물, 기름에서 그릇을 채울 수 있는가. 채울 액체를 준다. */
  canDraw(this: World, p: Player): Liquid | null {
    const b = p.hold >= 0 ? this.bodies[p.hold] : this.inBag(p);
    if (!b?.fill || b.fill.kg > b.cap! - 0.5) return null;
    const tub = this.tub(p, b);
    if (tub) return tub.fill!.liquid;
    if (this.springs.some((q) => this.runs(q) && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 1 && this.within(p, q.x, q.z, q.r))) return "water";
    const q = this.pool(p), l = q && (q.liquid ?? "water");
    return l && (b.fill.kg < 0.5 || b.fill.liquid === l) ? l : null;
  },
};
