// 속성: 불, 물, 기름, 번개, 얼음, 폭발. World에 붙는 함수들이다 (world.ts가 모은다).
import { perk } from "./calling";
import { maxHealth, mod } from "./growth";
import { KEPT } from "./hoist";
import { calm, type Change, chill, NATURE, pass, smear, soak, warm } from "./matter";
import { isShed } from "./shed";
import { BREEZE, BURN, DAMP, GEM, LEAVE, type Liquid, LIQUIDS, POOL, POUR } from "./stuff";
import { type Item, isCrop } from "./items";
import { SCORCH } from "./climate";
import { spread, weigh } from "./liquid";
import { refreshed } from "./species";
import { WOODS } from "./woods";
import { away, type Body, nameOf, level, type Player, type Puddle, RULES, safe, type Spot, TICK } from "./types";
import type { World } from "./world";
/**
 * 불이 타는 자리: 그 가운데와, 밑에서 얼마나 위에서 타는가(low). 물은 이 높이까지 닿아야 끈다.
 * 횃불은 막대가 아니라 머리가 탄다. 상자나 통은 겉면이 타므로 바닥만 젖어서는 꺼지지 않고, 풀처럼 낮은 것은 발치의 물에도 꺼진다.
 */
export function flameOf(b: Body): { x: number; z: number; low: number } {
  if (b.kind === "torch") {
    const a = b.face ?? 0, k = b.lying ? 0.27 : 0;
    return { x: b.x - Math.cos(a) * k, z: b.z + Math.sin(a) * k, low: b.lying ? 0 : 0.5 };
  }
  const low = b.kind === "grass" || b.mat === "leaf" || b.life ? 0 : b.kind === "campfire" ? 0.12 : b.mat === "tree" && !b.stump ? 0.9 : b.fix?.wide ? 0.9 : 0.15;
  return { x: b.x, z: b.z, low };
}
/** 물이 닿는 높이: 얕게 고인 것, 발목까지 차는 샘, 튀어 오른 물보라, 위에서 쏟아지는 것. */
export const DEPTH = { film: 0.05, pool: 0.3, ring: 0.1, fall: 1.3 };
/** 붙은 뒤 다 탈 때까지의 시간과, 불이 붙기까지 걸리는 배수. */
export const lastOf = (b: Body): number => (BURN[b.kind === "giant" || b.giant ? "giant" : nameOf(b)]?.last ?? b.fix?.fuel ?? NATURE[b.mat].burn ?? 1) * WOODS[b.wood ?? "oak"].last;
export const toughOf = (b: Body): number => (BURN[b.kind === "giant" || b.giant ? "giant" : nameOf(b)]?.tough ?? b.fix?.tough ?? 1) * WOODS[b.wood ?? "oak"].tough * (b.fill?.liquid === "water" && b.fill.kg > b.cap! * 0.3 ? 2 : 1) * (b.moist && b.gone <= 0 ? DAMP : 1);
export const elements = {
  /** 수정이 터진다. */
  burst(this: World, b: Body, by = 0): void {
    if ((b.cool ?? 0) > this.n * TICK) return;
    b.cool = this.n * TICK + GEM[b.gem!].cool;
    b.gem === "spark" ? this.zap(b.x, b.z, by) : this.frost(b.x, b.z, GEM.frost.r, by);
  },
  /** 번개: 가까운 것을 치고, 젖은 것과 물을 타고 건너간다. 마른 몸으로 곁에서 친 사람은 괜찮다. */
  zap(this: World, x: number, z: number, by = 0): void {
    const seen = new Set<unknown>(), queue: Spot[] = [{ x, z, from: null }];
    const wetAt = (px: number, pz: number) => this.puddles.find((q) => q.liquid !== "oil" && !(q.ice! > 0) && level(q, this.walls.land(px, pz)) && Math.hypot(q.x - px, q.z - pz) < q.r);
    for (let n = 0; n < queue.length && n < 90; n++) {
      const a = queue[n], first = n === 0, reach = first ? GEM.spark.r : 1.5;
      const go = (what: unknown, tx: number, tz: number, r = 0) => {
        seen.add(what);
        const mid: Spot = { x: tx, z: tz, from: a, r };
        this.events.push({ type: "arc", path: [[a.x, a.z], [tx, tz]] });
        return mid;
      };
      for (const q of this.puddles) if (!seen.has(q) && !(q.ice! > 0) && level(q, this.walls.land(a.x, a.z)) && Math.hypot(q.x - a.x, q.z - a.z) < q.r + (a.r ?? 0) + (first ? 0.9 : 0.2)) {
        if (q.liquid === "oil") {
          if (!(q.burn! > 0)) seen.add(q), this.flare(q);
          continue;
        }
        // 물은 통째로 전기가 오른다
        queue.push(go(q, q.x, q.z, q.r));
        for (const o of [...this.solid, ...this.players]) if (!seen.has(o) && level(q, o.y) && Math.hypot(o.x - q.x, o.z - q.z) < q.r + 0.2 && !("gem" in o && o.gem)) this.jolt(o, queue, go(o, o.x, o.z), true);
      }
      for (const b of this.solid) if (first && b.mat === "leaf" && b.gone <= 0 && !b.by && b.state.wet <= 0 && Math.hypot(b.x - a.x, b.z - a.z) < 1.1 + b.r) this.kindle(b);
      for (const b of this.solid) if (!seen.has(b) && b.gone <= 0 && !b.by && !b.gem && b.y < this.walls.land(a.x, a.z) + 2 && (first || b.state.wet > 0) && away(b, a.x, a.z) < reach + b.r && !this.walls.between(a.x, a.z, b.x, b.z, this.walls.land(a.x, a.z) + 1, 0, b.r)) this.jolt(b, queue, go(b, b.x, b.z), b.state.wet > 0);
      for (const p of this.players) if (!seen.has(p) && Math.hypot(p.x - a.x, p.z - a.z) < reach && !this.walls.between(a.x, a.z, p.x, p.z, this.walls.land(a.x, a.z) + 1)) {
        const wet = p.state.wet > 0 || !!wetAt(p.x, p.z);
        if (wet || (first && p.id !== by)) this.jolt(p, queue, go(p, p.x, p.z), wet);
      }
      // 지은 것도 놓인 나무 물건처럼 불똥에 데워진다. 기름이 묻어 있으면 붙는다
      if (first) for (const b of this.around(a.x, a.z, 2)) if (b.fix && b.gone <= 0 && b.state.wet <= 0 && (b.mat === "wood" || b.mat === "straw") && Math.hypot(b.x - a.x, b.z - a.z) < 1.1 + b.r) this.feed(b, 0.8), (b.state.fed = 2);
      if (first) for (const b of this.around(a.x, a.z, 2)) if (b.gone <= 0 && b.state.wet <= 0 && (b.kind === "grass" || b.mat === "leaf") && Math.hypot(b.x - a.x, b.z - a.z) < 1.1 + b.r) this.kindle(b);
    }
    this.noise(x, z);
  },
  jolt(this: World, o: Body | Player, queue: Spot[], at: Spot, wet: boolean): void {
    if (wet) queue.push(at);
    if ("health" in o) return this.wound(o, wet ? 22 : 12, at.from!.x, at.from!.z);
    if (o.life) {
      this.events.push({ type: "scorch", target: o.id, amount: wet || o.life.soak === "water" ? 26 : 12 });
      this.damage(o, wet || o.life.soak === "water" ? 26 : 12);
      if (o.gone <= 0) this.stagger(o, wet || o.life.soak === "water" ? 2 : 1, null);
    } else if (!wet && (o.mat === "straw" || o.mat === "wood")) this.feed(o, 0.8), (o.state.fed = 2);
    if (o.fill?.liquid === "oil" && o.fill.kg > 1) this.blast(o);
  },
  /** 냉기: 둘레를 얼린다. 물은 얼음판이 된다. */
  frost(this: World, x: number, z: number, r: number, by = 0): void {
    this.events.push({ type: "frost", x, z, r });
    const tell = (what: "body" | "player" | "blade", id: number, c: Change) => c && this.events.push({ type: "change", what, id, change: c });
    for (const b of [...this.solid, ...this.around(x, z, 3)]) if (b.gone <= 0 && !b.by && !b.gem && b.y < this.walls.land(x, z) + 2 && away(b, x, z) < r + b.r * 0.5 && !this.walls.between(x, z, b.x, b.z, this.walls.land(x, z) + 0.9, 0, b.r)) {
      const was = b.state.burn;
      if (b.life?.soak === "oil") b.life.full *= 0.5;
      const c = chill(b.state, b.life?.soak === "water" ? 7 : 4);
      if (was > 0 && (b.fix || b.fire)) b.fuel = was;
      if (b.kind === "grass" || b.fix) this.busy.add(b);
      if (c !== "freeze" || b.life) tell("body", b.id, c);
    }
    for (const q of this.puddles) if (!q.pond && level(q, this.walls.land(x, z)) && Math.hypot(q.x - x, q.z - z) < r + q.r * 0.6) q.liquid === "oil" ? (q.burn = 0) : ((q.ice = 12), (q.t = Math.max(q.t, 14)));
    for (const p of this.players) if (Math.hypot(p.x - x, p.z - z) < r && (p.id === by || !this.walls.between(x, z, p.x, p.z, this.walls.land(x, z) + 0.9)) && (p.id !== by || p.state.wet > 0 || p.state.burn > 0)) tell("player", p.id, chill(p.state, 2)), tell("blade", p.id, p.blade.hot > 0 || p.blade.burn > 0 ? chill(p.blade, 0) : null);
    this.noise(x, z);
  },
  /** 언 것이 타격에 깨진다. */
  shatter(this: World, b: Body): void {
    b.state.ice = 0;
    this.events.push({ type: "shatter", target: b.id });
  },
  flare(this: World, q: Puddle): void {
    q.burn = q.spring ? 9 : 3 + q.r * 3;
    this.events.push({ type: "flare", x: q.x, z: q.z, r: q.r });
  },
  /** 기름이 든 통이 터진다. */
  blast(this: World, b: Body): void {
    const r = 1.2 + b.fill!.kg / 16, { x, z } = b, kg = b.fill!.kg;
    this.fillTo(b, 0);
    this.lose(b, "ash");
    this.events.push({ type: "boom", x, z, r });
    this.noise(x, z);
    this.spill(x, z, kg, "oil");
    const q = this.puddles.find((k) => k.liquid === "oil" && Math.hypot(k.x - x, k.z - z) < k.r + 0.2);
    if (q) this.flare(q);
    for (const o of [...this.solid, ...this.around(x, z, 3)]) {
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, near = away(o, x, z);
      if (o.gone > 0 || near > r + o.r || o.y > b.y + r + 0.4 || this.walls.between(x, z, o.x, o.z, b.y + 1, 0, o.r)) continue;
      if (o.by) {
        // 들고 있던 기름통에도 불이 옮는다
        if (o.fill?.liquid === "oil" && o.fill.kg > 1) o.state.burn = 8;
        else if (o.hp < 1e6) this.damage(o, 45), o.gone <= 0 && this.feed(o, 1);
        continue;
      }
      if (o.gem) this.burst(o);
      else if (o.kind === "grass" || o.mat === "leaf") this.kindle(o);
      else {
        if (!o.fixed && !(o.fill?.liquid === "oil" && o.fill.kg > 1)) this.kick(o, dx / d, dz / d, Math.min(8, 160 / o.mass), 0), (o.vy = 3);
        if (o.fill?.liquid === "oil" && o.fill.kg > 1) o.state.burn = 8;
        else if (o.hp < 1e6 && o.mat !== "tree") this.damage(o, 45);
        if (o.gone <= 0) this.feed(o, 1);
      }
    }
    // 떨어져 있던 것도 날려 간다
    for (const l of this.loot) {
      const dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz) || 1, k = 1 - d / (r + 1.2);
      if (k > 0) (l.vx = (dx / d) * 7 * k), (l.vz = (dz / d) * 7 * k), (l.vy = 3 + 3 * k), (l.t = Math.min(l.t, 0));
    }
    for (const p of this.players) if (Math.hypot(p.x - x, p.z - z) < r && !this.walls.between(x, z, p.x, p.z, b.y + 1)) this.wound(p, 30, x, z);
  },
  /** 기름이 고였거나 언 자리는 미끄럽다. */
  slippery(this: World, x: number, z: number, at?: number, mass = 60): boolean {
    const y = at ?? this.walls.land(x, z);
    return (!!this.pond && this.ice > 0 && y < 0.3 && this.pond.edge(x, z) < -0.1 && this.bears(x, z, mass)) || this.puddles.some((q) => (q.liquid === "oil" || q.ice! > 0) && level(q, y) && Math.hypot(q.x - x, q.z - z) < q.r);
  },
  /** 상태가 흐른다. 타는 것은 상하고, 다 타면 재가 된다. */
  age(this: World, b: Body): void {
    if (b.gone > 0) return this.back(b);
    // 불붙은 기름통은 잠깐 끓다가 터진다
    if (b.fill?.liquid === "oil" && b.fill.kg > 1 && b.state.burn > 0 && b.state.burn < 7.4) return this.blast(b);
    const n = NATURE[b.mat], was = b.state.burn > 0;
    if (was && n.hurt && !b.fire) {
      // 다 탈 때 꼭 무너지도록 튼튼함을 타는 시간으로 나눠 잃는다
      const hurt = !b.life && b.hp < 1e6 && BURN[nameOf(b)] ? b.hp / lastOf(b) : n.hurt;
      b.ache += hurt * TICK;
      if (b.ache >= Math.max(1, hurt / 2)) {
        const got = Math.round(b.ache);
        b.ache = 0;
        this.events.push({ type: "scorch", target: b.id, amount: got });
        // 불에 타 무너진 것은 판자가 아니라 재가 된다
        !b.life && b.left <= got ? this.lose(b, "ash") : this.damage(b, got);
        if (b.gone > 0) return;
      }
    }
    if (pass(b.state, TICK) === "out") n.ash || b.fix || (!b.fire && !b.life) || b.kind === "torch" ? this.lose(b, "ash") : (b.fuel = b.fire ? 0 : b.fuel), b.gone <= 0 && b.state.burn <= 0 && was && this.events.push({ type: "change", what: "body", id: b.id, change: "out" });
    if ((b.kind === "grass" || b.fix) && b.gone <= 0 && !b.state.burn && !b.state.wet && !b.state.heat && !b.state.oil && !b.state.ice) this.busy.delete(b);
  },
  feel(this: World, p: Player): void {
    if (p.down) {
      // 쓰러진 몸의 불도 다 타면 꺼진다
      if (pass(p.state, TICK) === "out") this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
      return;
    }
    const was = p.state.burn > 0;
    for (const b of p.blades) pass(b, b === p.blade && p.act === "heat" ? 0 : TICK);
    if (pass(p.state, TICK) === "out") this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
    p.hurtT += TICK;
    if (was) {
      const got = NATURE.flesh.hurt! * TICK * (1 - 0.08 * mod(p.stats.con)) * perk(p, "burn") * this.guarded(p);
      p.health -= got;
      p.hurtT = 0;
      if (this.n % 30 === 0) this.events.push({ type: "hurt", who: p.id, amount: Math.max(1, Math.round((got / TICK) / 2)) });
    } else if (p.hurtT > 5 * perk(p, "rest")) p.health = Math.min(maxHealth(p), p.health + 2 * this.blessed(p, "heal") * TICK);
    if (p.health <= 0 && !this.endure(p)) {
      this.events.push({ type: "fell", who: p.id });
      // 함께 할 때는 모두 쓰러져야 날이 넘어간다. 지금은 혼자다
      if (this.bed) this.fall(p);
      else (p.health = maxHealth(p)), (p.mercy = 3), (p.state = calm()), refreshed(p);
    }
  },
  feed(this: World, b: Body, t: number): boolean {
    // 비가 오면 새 불이 붙지 않고, 무더위에는 쉽게 붙는다
    if (this.rainAt(b.x, isShed(b) ? undefined : b.z) > 0.25 && b.state.burn <= 0) return false;
    // 막 비가 그쳤으면 땅에 박힌 것들은 젖어 있어 더디게 붙는다
    if (this.damp > 0 && b.state.burn <= 0 && (b.fix || b.kind === "grass")) t *= 0.12;
    if (this.seasons && this.air() >= SCORCH - 2) t *= 1.6;
    if (b.state.burn <= 0 && this.blazing() >= RULES.fires) return false;
    // 땔감이 다 된 것은 더 넣어야 붙는다
    if (b.fuel === 0) return false;
    if (b.gem || b.burnt || KEPT.has(nameOf(b))) return false;
    if (b.life?.soak === "water") b.life.full = Math.max(0, b.life.full - t * 0.25);
    // 물이 든 통은 속이 식혀 주어 더디게 붙는다
    const c = warm(b.state, b.mat, t / toughOf(b));
    if (c === "ignite") b.state.burn = b.fuel || (b.life ? b.state.burn : lastOf(b));
    // 기름이 든 통은 몇 초 끓다가 터진다. 물러설 틈은 있다
    if (c === "ignite" && b.fill?.liquid === "oil" && b.fill.kg > 1) b.state.burn = 11;
    if (b.kind === "grass" || b.fix) this.busy.add(b);
    if (c) this.events.push({ type: "change", what: "body", id: b.id, change: c });
    return b.gone > 0;
  },
  kindle(this: World, b: Body): void {
    this.feed(b, (NATURE[b.mat].ignite ?? 0) * Math.max(2, toughOf(b)) + 1e-6);
  },
  blazing(this: World): number {
    let n = 0;
    for (const b of this.busy) if (b.state.burn > 0) n++;
    return n;
  },
  spread(this: World, dt: number): void {
    // 센 바람은 불을 더 멀리 옮긴다
    const windy = this.seasons ? 1 + this.force("wind") * 0.8 : 1;
    const fires: { x: number; y: number; z: number; r: number; far: number; me: unknown; k: number; low?: boolean }[] = [];
    // 들고 있는 불은 손 높이에 떠 있다. 발밑의 풀에는 닿지 않는다
    const lit = (b: Body) => fires.push({ x: b.x, y: b.y + (b.by ? 0.5 : 0), z: b.z, r: b.r + (b.stump || b.burnt ? 0 : b.fix?.wide ?? 0), far: b.kind === "grass" || b.mat === "leaf" ? 0.5 : 0.45, me: b, k: b.fix ? 0.85 : b.kind === "grass" ? 0.6 : 1, low: !b.by });
    for (const b of this.solid) if (b.gone <= 0 && b.state.burn > 0) lit(b);
    for (const b of this.busy) if (b.state.burn > 0) lit(b);
    for (const p of this.players) if (p.state.burn > 0) fires.push({ x: p.x, y: p.y, z: p.z, r: 0.25, far: 0.2, me: p, k: 0.8, low: true });
    for (const q of this.puddles) if ((q.burn ?? 0) > 0) fires.push({ x: q.x, y: q.y ?? 0, z: q.z, r: q.r * 0.9, far: 0.4, me: q, k: 1.6, low: true });
    /** 불길은 벽을 지나지 못한다. 울타리는 넘는다. */
    const shut = (f: (typeof fires)[number], x: number, z: number, y: number, r: number) => this.walls.between(f.x, f.z, x, z, Math.max(f.y, y) + 0.95, "liquid" in (f.me as object) ? 0 : f.r, r);
    /** 가까울수록 빨리 데워진다. */
    const heat = (gap: number, reach: number) => (gap >= reach ? 0 : gap <= 0 ? 1 : 1 - (0.7 * gap) / reach);
    for (const f of fires) {
      const me = f.me as Body, t = dt * f.k;
      for (const b of this.solid) if (b !== me && b.gone <= 0 && f.y < b.y + b.h + (b.fire ? 1 : 0.75) && b.y < f.y + (f.r > 1 ? 2 : 1.1)) {
        const k = heat(away(b, f.x, f.z) - b.r - f.r, 0.36);
        if (k && !shut(f, b.x, b.z, b.y, b.r)) this.feed(b, t * k);
      }
      for (const b of this.around(f.x, f.z, f.r > 1 ? 3 : 2)) {
        if (b === me || b.gone > 0 || f.y > b.y + b.h + (b.kind === "grass" ? 0.35 : 0.75) || b.y > f.y + 1.6 || (b.kind === "grass" && !f.low)) continue;
        // 풀의 불은 바람을 타고 간다. 바람이 부는 쪽으로는 빨리, 거스르는 쪽으로는 더디게
        const dx = b.x - f.x, dz = b.z - f.z, d = isShed(b) ? this.shedGap(b, f.x, f.z) + b.r : Math.hypot(dx, dz), blow = b.kind === "grass" ? 1 + (0.4 * (dx * BREEZE[0] + dz * BREEZE[1])) / (d || 1) : 1;
        const k = heat(d - b.r - f.r, f.far * blow * windy) * blow;
        if (k && (isShed(b) || !shut(f, b.x, b.z, b.y, b.r))) this.feed(b, (b.kind === "grass" ? dt : t) * k);
      }
      for (const q of this.puddles) if (q.liquid === "oil" && !(q.burn! > 0) && q.r > 0.25 && f.low && f.y > (q.y ?? 0) - 0.3 && f.y < (q.y ?? 0) + 0.6 && Math.hypot(q.x - f.x, q.z - f.z) < q.r + f.r + 0.05 && !shut(f, q.x, q.z, q.y ?? 0, q.r)) this.flare(q);
      if (f.low) for (const q of this.puddles) if (q.liquid !== "oil" && !q.spring && !(q.ice! > 0) && level(q, f.y) && Math.hypot(q.x - f.x, q.z - f.z) < q.r * 0.6 + f.r + 0.35) q.r = spread(Math.max(0, weigh(q.r) - dt * 0.4));
      for (const q of this.puddles) if (q.ice! > 0 && f.low && level(q, f.y) && Math.hypot(q.x - f.x, q.z - f.z) < q.r + f.r + 0.2) q.ice! -= dt * 5;
      // 닿지 않아도 불 곁의 온기에 젖은 것이 빨리 마른다
      if (f.r > 0.1 && me.kind !== "grass") {
        const dry = (o: { x: number; y: number; z: number; r?: number; state: Body["state"] }) => {
          if (o.state.wet > 0 && Math.abs(o.y - f.y) < 1.5 && Math.hypot(o.x - f.x, o.z - f.z) - f.r - (o.r ?? 0) < 1.4) o.state.wet = Math.max(0.01, o.state.wet - dt * 1.5);
        };
        for (const b of this.solid) if (b.gone <= 0 && !b.life) dry(b);
        for (const p of this.players) dry(p);
      }
      for (const p of this.players) {
        // 횃불은 들고 다니라고 만든 것이다. 다른 불타는 것을 들고 있으면 옮는다
        if (me.by === p.id && me.kind !== "torch") {
          const c = warm(p.state, "flesh", dt * 0.35);
          if (c) this.events.push({ type: "change", what: "player", id: p.id, change: c });
          continue;
        }
        if (f.me === p || me.by === p.id || safe(p) || p.y > f.y + 0.6 || f.y > p.y + 1.2) continue;
        const home = !!me.fix && isShed(me), k = heat(home ? this.shedGap(me, p.x, p.z) : Math.hypot(p.x - f.x, p.z - f.z) - (me.fix ? me.r : f.r), 0.26), c = k && !shut(f, p.x, p.z, p.y, 0.1) ? warm(p.state, "flesh", dt * k) : null;
        if (c) this.events.push({ type: "change", what: "player", id: p.id, change: c });
      }
    }
    // 언 못 위의 불은 얼음을 녹여 구멍을 낸다. 구멍이 나면 물에 꺼진다
    if (this.pond && this.ice > 0) for (const f of fires) {
      const t = f.low && f.y < 0.3 && this.pond.edge(f.x, f.z) < -0.2 ? this.frozen(f.x, f.z) : 0, me = f.me as Body;
      if (t <= 0 || !("kind" in (f.me as object)) || me.kind === "grass") continue;
      let h = this.holes.find((q) => q.k < 1 && Math.hypot(q.x - f.x, q.z - f.z) < 0.5);
      if (!h) this.holes.push((h = { x: f.x, z: f.z, r: Math.max(0.45, f.r + 0.12), k: 0 }));
      if ((h.k = Math.min(1, h.k + dt / (14 * Math.max(0.2, t)))) < 1) continue;
      this.events.push({ type: "crack", x: f.x, z: f.z, who: 0, deep: false });
      (me.fuel = me.fire ? me.state.burn : me.fuel), this.events.push({ type: "change", what: "body", id: me.id, change: soak(me.state, 8) ?? "out" });
    }
    this.flames = fires.map(({ x, z, r, me }) => ({ x, z, r, ...("kind" in (me as object) && { id: (me as Body).id }) }));
    for (const q of this.puddles) {
      // 언 연못 위에서는 젖지 않는다. 물에 빠진 사람은 따로 젖는다
      if (q.pond && this.ice > 0) continue;
      if (q.ice! > 0) {
        q.ice! -= dt;
        continue;
      }
      if ((q.burn ?? 0) > 0) {
        if ((q.burn! -= dt) <= 0) q.spring ? (q.r = 0.3) : (q.t = 0);
      } else {
        this.drench(q.x, q.z, q.r, q.liquid, 0, q.spring ? DEPTH.pool : DEPTH.film, !!q.spring);
        if (q.spring && q.r < q.spring) q.r = Math.min(q.spring, q.r + dt * 0.12);
      }
    }
    this.puddles = this.puddles.filter((q) => q.t > 0 && (q.spring || q.r > 0.12));
  },
  /** 둘레를 적시거나 기름을 묻힌다. top은 땅에서 그 높이까지 닿는다는 뜻이다. 타는 자리에 닿지 않은 불은 꺼지지 않는다. */
  drench(this: World, x: number, z: number, r: number, liquid: Liquid = "water", but = 0, top: number = DEPTH.film, pool = false): void {
    const y = this.walls.land(x, z), same = (o: { y: number }) => o.y > y - 0.3 && o.y < y + Math.max(0.5, top);
    /** 이 물이 그 불에 (또는 불이 붙을 자리에) 닿는가. */
    const touches = (b: Body) => {
      if (liquid !== "water" || (b.state.burn <= 0 && !b.fire)) return true;
      const f = flameOf(b);
      return b.y + f.low <= y + top && Math.hypot(f.x - x, f.z - z) < r + (b.kind === "torch" ? 0.08 : b.r * (b.h > 1 && !b.fix ? 1.05 : 0.6));
    };
    const tell = (what: "body" | "player" | "blade", id: number, c: Change) => c && this.events.push({ type: "change", what, id, change: c });
    /** 물은 높은 벽을 지나 튀지 않는다. 못에 든 것은 가운데에 기둥이 있어도 젖는다. */
    const open = (o: { x: number; z: number; r?: number }) => pool || !this.walls.between(x, z, o.x, o.z, y + 1, 0, o.r ?? 0);
    const wet = (b: Body) => {
      if (liquid === "oil") return b.state.burn > 0 ? void 0 : smear(b.state, 15);
      // 꺼지면 남은 땔감은 그대로다
      const was = b.state.burn, c = soak(b.state, 8);
      if (was > 0 && (b.fix || b.fire)) b.fuel = was;
      tell("body", b.id, c);
    };
    // 물이 닿은 밭은 그날 젖어 있다
    if (liquid === "water") for (const b of this.around(x, z, 2)) if ((b.fix && isCrop(b.fix.name)) && Math.hypot(b.x - x, b.z - z) < r + 0.3 && open(b)) (b.moist = true), (b.kept = false);
    for (const b of this.solid) if (b.gone <= 0 && !b.by && same(b) && Math.hypot(b.x - x, b.z - z) < r + (b.kind === "torch" ? 0.4 : b.r * (b.h > 1 ? 1.05 : 0.5)) && touches(b) && open(b)) wet(b);
    for (const b of this.around(x, z, 2)) if (b.gone <= 0 && same(b) && Math.hypot(b.x - x, b.z - z) < r + (b.fix ? b.r * 0.7 : 0) && touches(b) && open(b)) wet(b), this.busy.add(b);
    for (const p of this.players) if (p.id !== but && same(p) && Math.hypot(p.x - x, p.z - z) < r && open(p)) {
      if (liquid === "oil") p.state.burn > 0 || smear(p.state, 10);
      else if (top < 0.25) {
        // 얕은 웅덩이에서는 발만 젖는다. 몸에 붙은 불도, 달군 날도 그대로다
        if (p.state.burn <= 0) p.state.wet = Math.max(p.state.wet, 6), (p.state.oil = 0);
      } else tell("player", p.id, soak(p.state, 6)), tell("blade", p.id, soak(p.blade, 3));
    }
  },
};
