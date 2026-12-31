// 들기: 땅에 놓인 붙박이를 움직이는 물건으로 바꾸고, 무거운 것은 끌고, 든 것으로 내려친다. 막는 것은 무게뿐이다 (docs/lifting.md).
// 새로 들 수 있는 것은 LOOSE에 한 줄, KINDS에 무게 한 줄을 더한다.
import { isCrop, type Item, ITEM } from "./items";
import { substance } from "./heft";
import { canLift, dents, NATURE, soft } from "./matter";
import { away, type Body, dirOf, type Kind, KINDS, nameOf, type Player, RULES, TICK, turnTo, yawOf } from "./types";
import { isTile } from "./tiles";
import { isShed } from "./shed";
import { owned } from "./stock";
import { sinks } from "./soak";
import type { World } from "./world";

/** 붙박이의 이름마다 들었을 때의 물건. rooted는 박혀 있어 먼저 뽑아야 하는 것이다. */
export const LOOSE: Record<string, { kind: Kind; rooted?: boolean }> = {
  branch: { kind: "branch" }, "stone-0": { kind: "stone" }, "stone-1": { kind: "stone" }, rock: { kind: "rock" },
  bush: { kind: "bush", rooted: true }, sign: { kind: "sign", rooted: true }, mailbox: { kind: "mailbox", rooted: true }, bin: { kind: "bin" },
};
/** 놓으면 땅에 서서, 지나가는 몸에 밀리지 않는 것. */
export const STANDS = new Set<Kind>(["sign", "mailbox", "bin", "bush"]);
/** 잃으면 곤란한 것. 부서져도 다음 날 아침 마지막에 놓은 자리로 돌아온다. */
/** 부서지지도 타지도 않는 것: 우편함(옮길 수는 있다)과 집. */
export const KEPT = new Set<string>(["mailbox", "house"]);
export const LASTING = new Set<Kind>(["sign", "mailbox", "bin"]);
/** 챙기면 되는 재료. */
export const PICKED: Partial<Record<Kind, Item>> = { branch: "stick", stone: "stone" };
/** 뽑을 때 더 드는 힘과, 끌 수 있는 무게 (근력의 배수). */
export const ROOT = 1.6;
const HAUL = 10;
const heavier = (size = 1): number => size ** 3;
/** 가방에서 꺼내 쥔 작은 물건의 무게와 재질. */
export const bitMass = (k: Item): number => substance(k)[0];

export const hoist = {
  /** 들려고 할 때의 무게. 붙박이도 셈한다. */
  heft(b: Body): number {
    if (b.giant) return KINDS.giant.mass;
    if (isTile(b)) return b.mass;
    const q = b.fix && LOOSE[b.fix.name];
    return q ? KINDS[q.kind].mass * heavier(b.fix!.size) : b.mass;
  },
  /** 물건의 윗면 높이. 못에 가라앉은 것은 그 깊이만큼 낮다. */
  topOf(this: World, b: Body): number { return b.y + b.h - (this.pond && b.y < 0.05 && !b.fix && !b.life && b.kind !== "grass" && sinks(b) && this.pond.edge(b.x, b.z) < -0.2 && !this.bears(b.x, b.z, b.mass) ? this.pond.bed(b.x, b.z) : 0); },
  /** 이 사람이 딛고 선 물건인가. 제 발밑의 것은 끌거나 들 수 없다. */
  underfoot(this: World, p: Player, b: Body): boolean { return !p.air && p.y > 0.05 && Math.abs(this.topOf(b) - p.y) < 0.06 && away(b, p.x, p.z) < b.r + 0.06; },
  /** 위에 얹힌 물건과 사람의 무게 (kg). 여러 겹이면 모두 더한다. */
  topload(this: World, b: Body): number {
    const pile = [b], on = (o: { x: number; y: number; z: number }, low: Body) => Math.abs(o.y - this.topOf(low)) < 0.06 && away(low, o.x, o.z) < low.r + 0.06;
    let kg = 0;
    for (let i = 0; i < pile.length && i < 12; i++) for (const o of this.solid) if (o.gone <= 0 && !o.by && o.y > 0.05 && o.kind !== "bit" && !pile.includes(o) && on(o, pile[i])) pile.push(o), (kg += o.mass);
    for (const p of this.players) if (!p.air && p.y > 0.05 && pile.some((o) => on(p, o))) kg += RULES.mass;
    return kg;
  },
  /** 그쪽으로 밀 때 앞에 맞닿아 함께 밀리는 것들의 무게. */
  pushing(this: World, b: Body, ux: number, uz: number): number {
    const line = [b];
    let kg = 0;
    for (let i = 0; i < line.length && i < 10; i++) for (const o of this.solid) {
      const q = line[i], dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) || 1;
      if (o.gone > 0 || line.includes(o) || !this.blocks(o) || o.fixed || o.y > q.y + q.h - 0.02 || o.y + o.h < q.y + 0.02 || d > o.r + q.r + 0.03 || (dx * ux + dz * uz) / d < 0.5) continue;
      line.push(o), (kg += o.mass + this.topload(o));
    }
    return kg;
  },
  /** 손댈 수 있는 것인가: 움직이는 물건이거나, 들 수 있는 붙박이거나, 큰 작물이다. */
  graspable(this: World, b: Body): boolean {
    if (b.gone > 0 || b.by) return false;
    if (b.life?.kept && !owned(b.life)) return false;
    if (b.giant) return true;
    if (isShed(b)) return false;
    if (isTile(b)) return b.state.burn <= 0;
    if (b.fix) return !!LOOSE[b.fix.name] && b.state.burn <= 0;
    // 타고 있는 모닥불은 뜨거워 들지 못한다
    return (!b.fixed || (b.kind === "campfire" && b.state.burn <= 0)) && !b.slips;
  },
  /** 이 사람이 이것을 어떻게 다룰 수 있는가. */
  grasp(this: World, p: Player, b: Body): "lift" | "pull" | "haul" | "" {
    if (!this.graspable(b) || this.underfoot(p, b)) return "";
    const kg = this.heft(b) + this.topload(b), rooted = !!b.fix && (isTile(b) || !!LOOSE[b.fix.name]?.rooted);
    if (canLift(p.stats.str, kg * (rooted ? ROOT : 1))) return rooted ? "pull" : "lift";
    // 혼자서 벅찬 것도 이미 잡았거나 곁에 선 사람의 힘을 더하면 끌 수 있다
    const str = this.players.reduce((a, q) => a + (q === p || (!q.down && !q.bed && q.hold < 0 && (q.tow ? q.tow.id === b.id : Math.hypot(q.x - b.x, q.z - b.z) < b.r + 1.1 && !this.underfoot(q, b))) ? q.stats.str : 0), 0);
    return !rooted && !b.life && kg <= str * HAUL ? "haul" : "";
  },
  /** 붙박이를 뽑아 움직이는 물건으로 바꾼다. 옛 자리는 치운 것이 된다. */
  loosen(this: World, b: Body): Body {
    if (!b.fix) return b;
    const giant = b.giant, name = nameOf(b), q = LOOSE[name], { x, y, z } = b;
    const o = this.build(giant ? "giant" : q.kind, x, z, y, undefined, { form: giant || q.kind === "stone" ? name : undefined, size: giant ? undefined : b.fix.size });
    (o.turn = b.fix.turn ?? 0), (o.hp = Math.min(o.hp, b.hp > 1 && !giant ? b.hp : o.hp)), (o.left = giant ? o.hp : Math.min(o.hp, b.left));
    Object.assign(o.state, b.state);
    // 큰 작물을 들어내면 거둔 것과 같아서 밑의 거름과 짚도 없어진다
    if (giant) this.exhaust(b);
    this.lose(b, "harvest"), (b.until = 1e9);
    if (giant) b.giant = false;
    this.events.push({ type: "uproot", target: b.id, body: o.id, x, y, z });
    return o;
  },
  /** 끌기 시작한다. */
  tow(this: World, p: Player, b: Body): void {
    this.end(p);
    p.tow = { id: b.id, dx: b.x - p.x, dz: b.z - p.z };
    this.events.push({ type: "tow", who: p.id, target: b.id });
  },
  untow(this: World, p: Player): void {
    if (p.tow) (p.tow = null), this.events.push({ type: "put", who: p.id, target: -1 });
  },
  /** 끌고 있는 사람들. */
  haulers(this: World, b: Body): Player[] {
    return this.players.filter((p) => p.tow?.id === b.id);
  },
  /** 끄는 사람의 걸음이 느려지는 몫. 여럿이면 힘을 더하고, 넉넉하면 마주 들고 걷는다. */
  effort(this: World, p: Player): number {
    if (p.tow!.id < 0) return 0.55;
    const b = this.bodies[p.tow!.id], all = this.haulers(b).reduce((a, q) => a + q.stats.str, 0), k = ((b.mass + this.topload(b) + (b.heap ?? 0)) * (this.slippery(b.x, b.z, b.y, b.mass) ? 0.3 : 1)) / (all * 4);
    return k <= 1 ? 0.7 : Math.max(0.16, 0.5 - 0.22 * (k - 1));
  },
  /** 끌려 오는 물건: 잡은 사람들과의 사이를 지킨다. 힘이 넉넉하면 땅에서 뜬다. */
  hauled(this: World, b: Body, who: Player[]): void {
    let x = 0, z = 0, str = 0;
    for (const p of who) (x += (p.x + p.tow!.dx) / who.length), (z += (p.z + p.tow!.dz) / who.length), (str += p.stats.str);
    const kg = b.mass + this.topload(b), up = canLift(str, kg), dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), most = str * HAUL;
    b.heap = d > 0.02 ? this.pushing(b, dx / d, dz / d) : 0;
    // 힘이 모자라면 꿈쩍도 하지 않는다. 앞에 줄지은 것까지 밀 힘이 있어야 한다
    const v = kg > most ? 0 : Math.min(3.2, d * 12), strong = kg + b.heap <= most, x0 = b.x, z0 = b.z;
    const [sx, sz] = this.walls.settle(b.x + (d > 1e-4 ? (dx / d) * v * TICK : 0), b.z + (d > 1e-4 ? (dz / d) * v * TICK : 0), b.r, b.y, b.h);
    (b.vx = (sx - b.x) / TICK), (b.vz = (sz - b.z) / TICK), (b.x = sx), (b.z = sz), (b.vy = 0);
    // 길을 막은 것은 가벼우면 밀어내고, 무겁거나 박혀 있으면 그 앞에서 걸린다
    for (const o of this.solid) {
      if (o === b || o.gone > 0 || o.by || !this.blocks(o) || o.y > b.y + b.h - 0.02 || o.y + o.h < b.y + 0.02) continue;
      const ox = o.x - b.x, oz = o.z - b.z, l = Math.hypot(ox, oz) || 1e-6, gap = o.r + b.r - l;
      if (gap <= 0) continue;
      const give = o.fixed || !strong || o.mass > b.mass * 1.5 ? 0 : 1, [nx, nz] = this.walls.settle(o.x + (ox / l) * gap * give, o.z + (oz / l) * gap * give, o.r, o.y, o.h);
      (o.x = nx), (o.z = nz);
      const rest = o.r + b.r - Math.hypot(o.x - b.x, o.z - b.z);
      if (rest > 1e-4) [b.x, b.z] = this.walls.settle(b.x - (ox / l) * rest, b.z - (oz / l) * rest, b.r, b.y, b.h);
    }
    // 막혀서 도로 물렸으면 그만큼만 움직인 것이다. 위에 실린 것이 미끄러지지 않는다
    (b.vx = (b.x - x0) / TICK), (b.vz = (b.z - z0) / TICK);
    const floor = this.under(b.x, b.z, b.y, b) + (up ? 0.32 : 0);
    b.y += (floor - b.y) * Math.min(1, TICK * 9);
    // 땅에 끌리는 것은 풀과 작물을 눕힌다
    if (!up && Math.hypot(b.vx, b.vz) > 0.3) this.trample(b, true);
    // 걸려서 너무 벌어지면 놓친다
    for (const p of who) if (Math.hypot(p.x + p.tow!.dx - b.x, p.z + p.tow!.dz - b.z) > 0.7 || Math.abs(p.y - b.y) > 1) this.untow(p);
  },
  /** 끄는 동안 물건 쪽을 보고, 쓰러진 친구라면 곁으로 당긴다. */
  leading(this: World, p: Player): void {
    const t = p.tow!;
    if (t.id < 0) {
      const o = this.players.find((q) => q.id === -t.id);
      if (!o?.down) return this.untow(p);
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, gap = d - 0.95;
      if (d > 2.2) return this.untow(p);
      if (gap > 0) [o.x, o.z] = this.fit(o, o.x + (dx / d) * gap, o.z + (dz / d) * gap);
      p.yaw = yawOf(-dx, -dz);
      return;
    }
    const b = this.bodies[t.id];
    if (b.gone > 0 || b.by || this.underfoot(p, b)) return this.untow(p);
    p.yaw += turnTo(p.yaw, yawOf(b.x - p.x, b.z - p.z)) * Math.min(1, TICK * 12);
  },
  /** 든 것으로 앞을 내려친다. 무거울수록 세다. 든 것도 함께 상한다. */
  pound(this: World, p: Player, b: Body): void {
    const [fx, fz] = dirOf(p.yaw), x = p.x + fx * (0.5 + b.r), z = p.z + fz * (0.5 + b.r), hard = NATURE[b.mat].hard, force = (5 * Math.min(1, b.mass / 1.5) + 2.4 * b.mass ** 0.62) * soft(hard) * (1 + (p.stats.str - 10) * 0.03);
    this.events.push({ type: "pound", who: p.id, x, y: p.y, z, power: Math.min(14, 2 + b.mass ** 0.6) });
    this.noise(x, z);
    // 그릇의 것은 앞으로 절반쯤 쏟아진다
    if (b.fill && b.fill.kg > 0.3 && !(b.state.ice! > 0)) { const kg = Math.min(b.fill.kg, Math.max(1, b.fill.kg * 0.5)), was = b.fill.liquid; this.fillTo(b, b.fill.kg - kg), this.spill(x, z, kg, was, fx * 1.4, fz * 1.4, 0.8); }
    let hit = 0;
    for (const o of [...this.solid, ...this.around(x, z, 2)]) {
      if (o === b || o.gone > 0 || o.by || o.y > p.y + 1.4 || o.y + o.h < p.y - 0.2 || Math.hypot(o.x - x, o.z - z) > o.r + b.r + 0.28 || !this.within(p, o.x, o.z, o.r, o.y)) continue;
      if (o.fix?.safe && !o.dead) continue;
      if (b.state.burn > 0) this.feed(o, 1.3);
      // 타고 있는 것을 치면 든 것 끝에 불이 붙는다
      else if (o.state.burn > 0 && NATURE[b.mat].ignite) this.kindle(b);
      if (o.gone > 0) continue;
      if (o.kind === "grass" || o.mat === "leaf") { if (b.mass > 1) this.lose(o, "cut"); continue; }
      hit = Math.max(hit, NATURE[o.mat].hard);
      if (o.gem) { this.burst(o, p.id); continue; }
      if (this.spare(o, p.x, p.z, 2)) continue;
      // 무른 것이나 가벼운 것으로는 단단한 것에 흠도 내지 못한다. 손으로 휘두르는 빠르기는 1초에 9칸이다
      const n = o.life || !Number.isFinite(o.hp) || dents(9, b.mass, hard, o.mat, o.hp) ? Math.round(force * this.guardOf(o).blunt) : 0;
      if (n < 1) { if (!o.fixed && !o.life) this.kick(o, fx, fz, Math.min(5, (b.mass * 7) / (o.mass + 4)), p.id); continue; }
      if (o.state.ice) this.shatter(o);
      this.events.push({ type: "hit", who: p.id, target: o.id, kind: "blunt", precise: false, crit: false, weak: false, amount: n, fire: 0, x: o.x - fx * o.r, y: p.y, z: o.z - fz * o.r, dx: fx, dz: fz });
      if (o.life) this.stagger(o, 0.5, p);
      if (!o.fixed) this.kick(o, fx, fz, Math.min(5, (b.mass * 7) / (o.mass + 4)), p.id);
      this.damage(o, n);
    }
    // 땅을 치면 살살, 단단한 것을 치면 저도 상한다
    this.crash(b, 9, hit || this.footing0(b));
  },
  /** 가방의 작은 물건을 손에 쥔다. */
  palm(this: World, p: Player, k: Item): Body {
    const b = this.build("bit", p.x, p.z, p.y, undefined, { form: k });
    ([b.mass, b.mat] = substance(k)), p.bag[k]--;
    const old = p.worn[k]?.pop();
    // 같은 몸을 다시 쓰므로 앞서 던진 낡은 것의 흠을 지운다
    (b.left = old?.[0] ?? b.hp), (b.worn = old && { [k]: [old] });
    if (old) b.fuel = old[1];
    return b;
  },
  /** 던진 작은 물건은 멎으면 주울 수 있는 것이 된다. */
  settleBit(this: World, b: Body): void {
    const kind = b.form as Item, old = b.worn?.[kind]?.[0];
    this.lose(b, "harvest");
    if (kind in ITEM) this.loot.push({ id: ++this.drops, kind, x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, t: 0.3, shy: b.thrower || undefined, ...(old && { old }) });
  },
  /** 큰 작물이 쪼개지면 낱개로 쏟아진다. */
  splitGiant(this: World, b: Body): void {
    const crop = b.form ?? "";
    if (!isCrop(crop)) return;
    const n = 12 + Math.floor(this.dice() * 7);
    this.book[crop] = (this.book[crop] ?? 0) + n;
    for (let left = n, i = 0; left > 0; i++) {
      const k = Math.min(left, 4), a = i * 1.6;
      left -= k;
      this.loot.push({ id: ++this.drops, kind: crop, x: b.x, y: b.y + 0.5, z: b.z, vx: Math.cos(a) * 1.8, vy: 4.4, vz: Math.sin(a) * 1.8, t: 0, ...(k > 1 && { n: k }) });
    }
  },
  /** 토막 난 통나무를 땅에 눕힌다. 놓을 수가 다 찼으면 가방에 담을 수 있는 것으로 떨군다. */
  layLog(this: World, x: number, z: number, y: number, wood: Body["wood"], face: number, vx = 0, vz = 0): void {
    const [sx, sz] = this.walls.settle(x, z, 0.4, y, 0.5), b = this.build("log", sx, sz, y + 0.05, wood);
    (b.face = face), (b.vx = vx), (b.vz = vz), (b.vy = 1.4);
  },
  /** 무게가 힘에 얼마나 가까운가 (0..1). */
  strain(p: Player, b: Body): number {
    return Math.min(1, b.mass / (p.stats.str * 4));
  },
};
