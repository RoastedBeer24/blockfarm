// 물건: 들고 던지기, 구르고 부딪히기, 부서지고 돌아오기. World에 붙는 함수들이다 (world.ts가 모은다).
import { perk } from "./calling";
import { flies, FLOAT, substance } from "./heft";
import { ache, calm, canLift, dents, flightTime, ICE, impact, jar, NATURE, PAVED, SOIL, THROW, throwFar, WATER } from "./matter";
import { pushOut } from "./shape";
import { KEPT, LASTING, LOOSE, ROOT } from "./hoist";
import { isShed } from "./shed";
import { LEAVE } from "./stuff";
import { inWood, WOODS } from "./woods";
import { type Crop, CROPS, type Item, ITEM, isCrop } from "./items";
import { isItem } from "./jobs";
import type { Liquid } from "./stuff";
import { away, axisOf, lowOf, facingPoints, flung, type Body, dirOf, type Kind, KINDS, type Loot, nameOf, type Player, RULES, spine, TICK, turnTo, yawOf } from "./types";
import { isTile } from "./tiles";
import { heavyItem, sinks } from "./soak";
import { aloft } from "./fowl";
import type { World } from "./world";
/** 통째로 된 것. 부딪히거나 맞아서는 쪼개지지 않고, 날과 불에만 상한다. */
const WHOLE = new Set<Kind>(["log"]);
/** 재질보다 약한 것이 견디는 충격. 속이 빈 큰 작물은 떨어지면 터진다. */
const FRAIL: Partial<Record<Kind, number>> = { giant: 3.4 };
/** 겹침을 볼 때 나누는 칸의 크기. 가장 큰 두 물건이 맞닿는 거리(1.2)에, 한 순간에 비켜나는 몫을 더한 것보다 넓다. */
const CELL = 2.5;
const frail = (b: Body): number => FRAIL[b.kind] ?? NATURE[b.mat].tough;
export const objects = {
  /** 날거나 구르던 것이 붙박이에 부딪힌다. 막는 벽마다 그 주인을 찾아 상하게 한다. */
  slamInto(this: World, b: Body, x: number, z: number, ux: number, uz: number, into: number): number {
    for (const f of this.around(x, z, 1)) {
      if (f.gone > 0 || !f.fix || !f.fix.blocks.some((q) => !q.off && q.hi > b.y - 0.05 && q.lo < b.y + b.h && pushOut(x, z, b.r + 0.02, q.p))) continue;
      if (b.state.burn > 0) this.feed(f, 1.6), (f.state.fed = 2);
      // 건물은 무기에도 던진 것에도 상하지 않는다
      if (isShed(f)) return NATURE[f.mat].hard;
      if (f.mat === "tree") b.mass * into * NATURE[b.mat].hard > 6 && this.shake(f, -ux, -uz, b.y);
      else if (f.mat !== "stone") {
        const n = Math.round(ache(Math.hypot(into, b.vy * 0.5), b.mass, NATURE[b.mat].hard) * NATURE[f.mat].guard.blunt);
        if (n <= 0 || into * NATURE[b.mat].hard <= Math.min(5.5, NATURE[f.mat].tough) * 0.6 || !dents(into, b.mass, NATURE[b.mat].hard, f.mat, f.hp)) return NATURE[f.mat].hard;
        this.events.push({ type: "hit", who: b.thrower, target: f.id, kind: "blunt", precise: false, crit: false, weak: false, amount: n, fire: 0, x: x - ux * b.r, y: Math.max(0, b.y - 0.4), z: z - uz * b.r, dx: -ux, dz: -uz });
        this.damage(f, n);
      }
      return NATURE[f.mat].hard;
    }
    return PAVED;
  },
  /** 떨어진 자리가 얼마나 단단한가: 밑의 물건, 물, 얼음, 깐 길, 흙. */
  footing0(this: World, b: Body): number {
    const on = this.restsOn(b);
    if (on) return NATURE[on.mat].hard;
    if (this.pond && b.y < 0.05 && this.pond.edge(b.x, b.z) < -0.2) return this.bears(b.x, b.z, b.mass) ? ICE : this.pond.edge(b.x, b.z) < -0.7 ? WATER : SOIL * 0.6;
    for (const f of this.around(b.x, b.z, 1)) if (f.gone <= 0 && f.mat === "leaf" && Math.hypot(f.x - b.x, f.z - b.z) < f.r + b.r * 0.4) return NATURE.leaf.hard;
    return this.floorAt(b.x, b.z) ? PAVED : SOIL;
  },
  /** 무거운 것이 밀리거나 굴러가며 풀과 덤불과 작물을 짓밟는다. */
  trample(this: World, b: Body, fell = false): void {
    if (b.life || b.mass < 9 || b.y > 0.25 || (!fell && Math.hypot(b.vx, b.vz) < 1.3)) return;
    for (const f of this.around(b.x, b.z, 1)) if (f.gone <= 0 && (f.kind === "grass" || f.mat === "leaf") && Math.hypot(f.x - b.x, f.z - b.z) < b.r + f.r * 0.4) {
      if (b.state.burn > 0) this.kindle(f);
      else this.lose(f, "cut");
      // 덤불은 힘을 뺏는다
      if (f.mat === "leaf") (b.vx *= 0.82), (b.vz *= 0.82);
    }
  },
  /** 세워 둔 통이 넘어져 구른다. 뚜껑이 없으면 쏟아진다. */
  topple(this: World, b: Body, dx: number, dz: number): void {
    if (!b.rolls || b.lying) return;
    (b.lying = true), (b.h = lowOf(b)), (b.face = yawOf(dx, dz));
    this.events.push({ type: "topple", target: b.id });
    if (b.fill?.kg) b.fill.leak = 1;
  },
  fillTo(this: World, b: Body, kg: number, liquid = b.fill!.liquid): void {
    b.mass = KINDS[b.kind].mass * WOODS[b.wood ?? "oak"].mass + kg;
    Object.assign(b.fill!, { kg, liquid });
  },
  kick(this: World, b: Body, dx: number, dz: number, v: number, who: number): void {
    if (b.rolls && v > 3.2) this.topple(b, dx, dz), (v = 3.2 + (v - 3.2) * 0.4);
    // 양동이는 세게 차면 엎어져 쏟는다
    else if (b.kind === "pail" && v > 3.2 && !b.lying) (b.lying = true), (b.h = b.r * 2), (b.face = yawOf(dx, dz)), b.fill?.kg && (b.fill.leak = 1);
    // 미는 쪽의 빠르기만 바뀐다. 마주 오던 무거운 것은 그만큼 느려질 뿐이고, 몬스터는 덮치던 것을 멈추고 밀려난다
    const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, along = b.vx * ux + b.vz * uz, more = b.life || along > 0 ? Math.max(0, v - along) : v;
    (b.vx += ux * more), (b.vz += uz * more), (b.thrower = who), (b.fly = 0.25);
  },
  /** 사라진다: 베이거나, 부서지거나, 다 탄다. 얼마 뒤 제자리에 돌아온다. */
  lose(this: World, b: Body, how: "cut" | "broke" | "ash" | "harvest"): void {
    if (b.gone > 0 || (how !== "harvest" && KEPT.has(nameOf(b)))) return;
    if (how === "ash" && b.mat === "tree" && b.fix && !b.burnt) return this.sear(b);
    // 들고 있던 것이 없어지면 손이 빈다
    const bearer = b.by ? this.players.find((q) => q.hold === b.id) : undefined;
    if (bearer) this.free(bearer, b);
    const leave = LEAVE[nameOf(b)], { vx, vz } = b, cold = b.state.ice! > 0;
    if (how === "cut" || how === "broke" || how === "ash") this.events.push({ type: how, target: b.id, x: b.x, y: b.y, z: b.z });
    // 풀은 곧 자란다. 심는 것은 다시 심을 때까지 없고, 나머지는 며칠 뒤 아침에 돌아온다
    b.gone = b.kind === "grass" ? RULES.grow : 1e9;
    b.until = (b.made && !(LASTING.has(b.kind) && how !== "harvest")) || b.fix?.once ? 1e9 : this.day + (leave?.days ?? 1);
    b.state = calm();
    if (b.kind === "grass" || b.fix) b.gone < 1e8 ? this.busy.add(b) : this.busy.delete(b);
    for (const q of b.shape ?? []) q.off = true;
    if (b.fix) {
      // 밑동이 남는 것은 그 높이까지만 막는다
      const stays = b.fix.stump && b.mat !== "tree" && how === "ash";
      for (const q of b.fix.blocks) if (!stays) q.off = true;
      if (b.fix.thicket) b.fix.thicket.off = true;
      // 이어져 있던 이웃은 팔을 거둔다
      if (isTile(b)) this.link(b.x, b.z);
    }
    if (how === "broke" || how === "ash") for (const it of leave?.[how] ?? []) this.drop(it === "plank" ? inWood("plank", b.wood) : it, b.x, b.z, b.y);
    if (how === "broke" && nameOf(b) === "branch" && b.fix && this.dice() < 0.5) this.drop("stick", b.x, b.z, b.y);
    if (how === "broke" && nameOf(b) === "rock" && this.dice() < 0.15) this.drop("flint", b.x, b.z, b.y);
    if (how === "cut" && nameOf(b) === "bush") this.drop("stick", b.x, b.z, b.y);
    if (how === "ash") this.cinder(b);
    if (isShed(b) && how !== "harvest") this.salvage(b, how === "broke");
    if (b.brew?.length && how !== "harvest") how === "ash" ? (b.brew = []) : this.emptyBin(b, null);
    if (b.store && how !== "harvest") this.unload(b);
    // 큰 작물을 부수면 낱개로 쏟아지고, 다 타면 남는 것이 없다
    if (b.kind === "giant" && how !== "harvest" && how !== "ash") this.splitGiant(b);
    // 짚은 곡식의 마른 줄기에서만, 들풀과 다른 시든 작물에서는 섬유가 나온다 (docs/materials.md 6장)
    if (how === "cut" && b.dead && isCrop(nameOf(b))) this.drop(CROPS[nameOf(b) as Crop].straw ? "straw" : "fiber", b.x, b.z, b.y);
    if (how === "cut" && b.fix) for (let i = nameOf(b) === "reed" ? 2 : nameOf(b).startsWith("weed") ? 1 : 0; i > 0; i--) this.drop("fiber", b.x, b.z, b.y);
    if (how === "broke") this.noise(b.x, b.z);
    if (b.fill?.kg) {
      const from = this.wells;
      this.spill(b.x, b.z, b.fill.kg, b.fill.liquid, vx * 0.6, vz * 0.6, Math.max(0.9, b.y - this.walls.land(b.x, b.z) + 0.9)), this.fillTo(b, 0);
      // 얼어 있던 것은 얼음으로 깨져 나온다
      if (cold) for (const q of this.puddles) if (q.id > from && q.liquid !== "oil") (q.ice = 12), (q.t = Math.max(q.t, 14)), (q.vx = q.vz = 0);
    }
  },
  /** 다 탄 나무: 잎은 재가 되고, 숯이 된 줄기는 베거나 며칠이 지날 때까지 서 있다. */
  sear(this: World, b: Body): void {
    this.events.push({ type: "ash", target: b.id, x: b.x, y: b.y, z: b.z });
    Object.assign(b, { burnt: true, state: calm(), left: Math.min(b.left, b.hp * 0.4), until: b.stump ? b.until : this.day + (LEAVE[nameOf(b)]?.days ?? 1) });
    if (b.left <= 0) b.left = b.hp * 0.4;
    if (b.fix!.thicket) b.fix!.thicket.off = true;
    this.busy.delete(b);
  },
  drop(this: World, kind: Item, x: number, z: number, y = 0, n = 1): void {
    const a = this.dice() * 6.28;
    this.loot.push({ id: ++this.drops, kind, x, y: y + 0.4, z, vx: Math.cos(a) * 1.6, vy: 4.4, vz: Math.sin(a) * 1.6, t: 0, ...(n > 1 && { n }) });
  },
  /** 담긴 것을 앞에 끼얹는다. 큰 통은 여러 번 나눠 붓는다. */
  tip(this: World, p: Player, b: Body): void {
    const f = b.fill!, [fx, fz] = dirOf(p.yaw), kg = Math.min(f.kg, 10), far = this.clip(p, fx, fz, Math.min(2.4, Math.max(0.3, p.far))), [x, z] = this.walls.settle(p.x + fx * far, p.z + fz * far, 0.2, p.y, 0.5);
    this.events.push({ type: "pour", who: p.id, liquid: f.liquid, x: p.x + fx * 0.4, z: p.z + fz * 0.4, x1: x, z1: z });
    // 한꺼번에 생기지 않는다. 줄기가 날아가 닿는 동안 가까운 데서 먼 데로 쏟아진다
    this.streams.push({ who: p.id, x: p.x + (x - p.x) * 0.62, z: p.z + (z - p.z) * 0.62, x1: x, z1: z, fx, fz, kg, all: kg, liquid: f.liquid, t: 0 });
    this.fillTo(b, f.kg - kg);
  },
  /** 높은 벽에 막히면 그 앞에서 끊는다. 울타리쯤은 넘긴다. */
  clip(this: World, p: Player, fx: number, fz: number, far: number): number {
    // 끝이 벽 속이면 벽 너머로 밀려 나오므로 거기서도 물린다. 나무와 우물처럼 스스로 벽인 것에는 끼얹을 수 있다
    const far0 = far, shut = (d: number) => this.walls.between(p.x, p.z, p.x + fx * d, p.z + fz * d, p.y + 1), inside = (d: number) => { const x = p.x + fx * d, z = p.z + fz * d; return this.walls.solid(x, z, p.y + 1) && ![...this.around(x, z, 1)].some((f) => f.fix && f.gone <= 0 && f.kind !== "grass" && Math.hypot(f.x - x, f.z - z) < f.r + 0.3); };
    while (far > 0.3 && (shut(far) || (inside(far) && shut(far0 + 0.8)))) far -= 0.1;
    return far;
  },
  /** 앞에 있는 들 만한 것. */
  nearest(this: World, p: Player, skip: Body[] = []): Body | null {
    let best: Body | null = null, score = 1.25;
    for (const b of [...this.solid, ...this.around(p.x, p.z, 2)]) {
      if (!this.graspable(b) || Math.abs(b.y - p.y) > 0.9 || this.underfoot(p, b) || skip.includes(b)) continue;
      // 지은 것은 똑바로 바라볼 때만 잡힌다
      if (isTile(b) && Math.abs(turnTo(p.yaw, yawOf(b.x - p.x, b.z - p.z))) > 0.7) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) - b.r, s = d + Math.abs(turnTo(p.yaw, yawOf(dx, dz))) * 0.22;
      if (d < 0.8 && s < score && this.within(p, b.x, b.z, b.r, b.y)) (score = s), (best = b);
    }
    // 쌓여 있으면 손이 닿는 맨 위의 것부터 든다
    const first = best;
    for (let k = 0; best && k < 3; k++) {
      const low: Body = best, top = this.solid.find((o) => o.gone <= 0 && !o.by && !o.fixed && !o.life && o.y > low.y && o.y - p.y < 1.6 && this.restsOn(o) === low);
      if (!top || best.fix) break;
      // 제가 딛고 선 더미는 빼고 다음 것을 찾는다
      if (this.underfoot(p, top)) return skip.length < 3 ? this.nearest(p, [...skip, first!]) : null;
      best = top;
    }
    return best;
  },
  fireNear(this: World, p: Player): Body | null {
    let best: Body | null = null, near = RULES.heatReach;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.state.burn <= 0 || Math.abs(b.y - p.y) > 1) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z) - b.r;
      if (d < near && this.within(p, b.x, b.z, b.r, b.y)) (near = d), (best = b);
    }
    return best;
  },
  /** 손이 닿는 곳에 쓰러진 친구. */
  fallen(this: World, p: Player): Player | null {
    return this.players.find((o) => o !== p && o.down && !p.down && Math.hypot(o.x - p.x, o.z - p.z) < 1.25 && Math.abs(o.y - p.y) < 0.6 && Math.abs(turnTo(p.yaw, yawOf(o.x - p.x, o.z - p.z))) < 1.4 && this.within(p, o.x, o.z, RULES.radius)) ?? null;
  },
  pick(this: World, p: Player): void {
    // 쓰러진 친구가 먼저다
    const o = this.fallen(p);
    if (o) return this.end(p), (p.tow = { id: -o.id, dx: 0, dz: 0 }), void this.events.push({ type: "tow", who: p.id, target: -o.id });
    // 골라 둔 것이 있으면 그것을 든다
    const q = p.mark?.startsWith("b") ? this.bodies[+p.mark.slice(1)] : undefined, b = q && this.graspable(q) && !this.underfoot(p, q) && Math.hypot(q.x - p.x, q.z - p.z) - q.r < 1 && this.within(p, q.x, q.z, q.r, q.y) ? q : this.nearest(p);
    // 앞에 들 것이 없으면 손에 고른 물건을 가방에서 꺼내 든다
    if (!b) return void (isItem(p.grip) && this.unpack(p, p.grip));
    this.pickUp(p, b);
  },
  pickUp(this: World, p: Player, b0: Body): void {
    const how = this.grasp(p, b0);
    if (how === "haul") return this.tow(p, this.loosen(b0));
    // 박힌 것은 용을 써서 뽑는다
    if (how === "pull") return void this.start(p, { deed: "uproot", target: b0.id, x: b0.x, z: b0.z, done: false });
    if (!how) return void this.events.push({ type: "heavy", who: p.id, mass: Math.round((this.heft(b0) + this.topload(b0)) * (b0.fix && !b0.giant && (isTile(b0) || LOOSE[b0.fix.name]?.rooted) ? ROOT : 1)), limit: p.stats.str * 4 });
    this.hoistUp(p, this.loosen(b0));
  },
  /** 두 손에 든다. */
  hoistUp(this: World, p: Player, b: Body): void {
    if (!canLift(p.stats.str, b.mass)) return void this.events.push({ type: "heavy", who: p.id, mass: b.mass, limit: p.stats.str * 4 });
    this.end(p);
    p.hold = b.id;
    if (b.life) (b.hurled = false), b.life.mood !== "down" && (b.life.t = 0);
    if (b.lying) (b.lying = false), (b.h = KINDS[b.kind].h * (b.size ?? 1));
    b.by = p.id;
    b.vx = b.vy = b.vz = 0;
    this.events.push({ type: "lift", who: p.id, target: b.id });
  },
  /** 앞에서부터 둘레를 돌며 빈자리를 찾아 내려놓는다. 놓을 데가 없으면 그대로 든다. */
  put(this: World, p: Player, b: Body, at: [number, number] | null = null): void {
    // 쥔 것은 발 앞에 떨군다
    if (b.kind === "bit") {
      const [fx, fz] = dirOf(p.yaw);
      return this.free(p, b), Object.assign(b, { x: p.x + fx * 0.5, z: p.z + fz * 0.5, y: p.y + 0.4, thrower: p.id }), this.settleBit(b);
    }
    // 가리킨 자리가 괜찮으면 거기에 놓는다
    const q = at && this.spotFor(p, b, at);
    if (q?.ok) {
      this.free(p, b), Object.assign(b, { x: q.x, y: q.y, z: q.z, homeX: q.x, homeY: q.y, homeZ: q.z, vx: 0, vz: 0, vy: 0 });
      if (b.fill) b.fill.leak = 0;
      // 살며시 얹어도 무게는 실린다. 그 자리에 떨어져 있던 것은 옆으로 밀려난다
      this.unbury(b), this.burden(b);
      return void this.events.push({ type: "put", who: p.id, target: b.id });
    }
    const far = RULES.radius + b.r + 0.1;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5, Math.PI]) {
      const [fx, fz] = dirOf(p.yaw + turn), x = p.x + fx * far, z = p.z + fz * far, [sx, sz] = this.walls.settle(x, z, b.r, p.y, b.h);
      if (Math.hypot(sx - x, sz - z) > 0.06 || this.crowd(b, sx, sz, p.y) || !this.within(p, sx, sz, b.r)) continue;
      this.free(p, b);
      (b.x = sx), (b.z = sz), (b.y = p.y + 0.1);
      b.vx = b.vz = 0;
      (b.homeX = b.x), (b.homeY = p.y), (b.homeZ = b.z);
      this.unbury(b);
      if (b.fill) b.fill.leak = 0;
      return void this.events.push({ type: "put", who: p.id, target: b.id });
    }
    this.events.push({ type: "full", who: p.id });
  },
  /** 물건 밑에 깔릴 전리품을 옆으로 밀어낸다. */
  unbury(this: World, b: Body): void {
    if (b.kind !== "bit" && b.kind !== "torch") for (const l of this.loot) if (l.y < b.y + b.h - 0.12 && l.y + 0.2 > b.y) {
      const dx = l.x - b.x, dz = l.z - b.z, d = Math.hypot(dx, dz), r = b.r + 0.13;
      if (d < r) [l.x, l.z] = this.walls.settle(b.x + (d > 1e-6 ? dx / d : 1) * r, b.z + (d > 1e-6 ? dz / d : 0) * r, 0.15, l.y, 0.4);
    }
  },
  /** 그 자리에 다른 물건이 있는가. */
  crowd(this: World, b: Body, x: number, z: number, y: number): boolean {
    return this.solid.some((o) => o !== b && o.gone <= 0 && !o.by && o.y < y + b.h && o.y + o.h > y + 0.05 && Math.hypot(o.x - x, o.z - z) < o.r + b.r);
  },
  /** 들고 있던 것을 발 앞에 내려놓는다. 쓰러지거나, 날이 바뀌거나, 나갈 때. 놓을 데가 없으면 발밑에 둔다. */
  setdown(this: World, p: Player): void {
    const b = this.bodies[p.hold];
    if (!b) return;
    if (b.gone <= 0) this.put(p, b);
    if (p.hold >= 0) this.free(p, b), (b.y = p.y), (b.vx = b.vy = b.vz = 0);
  },
  free(this: World, p: Player, b: Body): void {
    p.hold = -1;
    b.by = 0;
    // 살며시 놓은 몬스터는 곧 정신을 차린다 (던지면 fling이 더 어지럽게 한다)
    if (b.life && b.life.mood !== "down") (b.life.t = 0), (b.life.wait = 0.5);
  },
  carry(this: World, p: Player, b: Body): void {
    const [fx, fz] = dirOf(p.yaw), small = b.mass < 3;
    b.x = p.x + (small ? fx * 0.35 + fz * 0.3 : 0);
    b.z = p.z + (small ? fz * 0.35 - fx * 0.3 : 0);
    (b.x = Math.max(0.05, Math.min(this.span[0] - 0.05, b.x))), (b.z = Math.max(0.05, Math.min(this.span[1] - 0.05, b.z)));
    b.y = p.y + (small ? 0.6 : 1.92);
    // 달리면 넘쳐흐른다. 기름이면 불길이 따라올 자국이 남는다
    const f = b.fill;
    if (f && f.kg > b.cap! * 0.25 && !p.air && !(b.state.ice! > 0)) {
      // 가득할수록, 갑자기 돌거나 멈출수록 많이 넘친다
      const jerk = Math.hypot(p.gx - (b.vx || 0), p.gz - (b.vz || 0));
      if (p.speed > 4) f.leak += TICK * 1.3;
      if (jerk > 0.55) f.leak += jerk * 0.035 * (f.kg / b.cap!);
      (b.vx = p.gx), (b.vz = p.gz);
      if (f.leak >= 0.8) (f.leak = 0), this.fillTo(b, f.kg - 0.8), this.spill(p.x, p.z, 0.8, f.liquid), this.events.push({ type: "drip", x: p.x, y: b.y, z: p.z, liquid: f.liquid });
    }
  },
  /** 뛰었다 내려서면 그릇의 것이 출렁여 넘친다. */
  jostle(this: World, p: Player, b: Body): void {
    const f = b.fill;
    if (!f || f.kg < b.cap! * 0.4 || b.state.ice! > 0) return;
    const kg = Math.min(f.kg, 0.5 + (f.kg / b.cap!) * 0.9);
    this.fillTo(b, f.kg - kg), this.spill(p.x, p.z, kg, f.liquid, 0, 0, 1.8), this.events.push({ type: "drip", x: p.x, y: b.y, z: p.z, liquid: f.liquid });
  },
  /** 그 사람이 그것을 던질 수 있는 거리. */
  castFar(p: Player, b: Body): number { return throwFar(p.stats.str * perk(p, "fling"), b.mass) * flies(b.mass, b.mat); },
  /**
   * 던질 때의 처음 빠르기. 땅을 겨누면 그 자리에 떨어지게 띄운다.
   * 생물을 겨누면 한 손에 드는 것(4kg까지)은 몸을 향해 곧고 세게 던지고, 무거운 것은 그 자리에 떨어지게 던진다.
   */
  heave(this: World, p: Player, b: Body, yaw: number, want: number, id: number | null | undefined = p.foe): { vx: number; vy: number; vz: number } {
    const [fx, fz] = dirOf(yaw), most = this.castFar(p, b), foe = this.sighted(p, yaw, id), d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 0;
    if (foe && d <= most && b.mass <= 4 && !(b.kind === "bit" && flies(b.mass, b.mat) < 1)) {
      const v = 15 / (1 + b.mass * 0.09), q = this.ahead0(p, foe, v, 0.3);
      return { vx: (q.x - p.x - fx * 0.3) / q.t, vz: (q.z - p.z - fz * 0.3) / q.t, vy: (q.y - p.y - THROW.high) / q.t + (THROW.gravity * q.t) / 2 };
    }
    const far = Math.max(0.8, Math.min(most, foe && d <= most ? d : want));
    return { vx: (fx * far) / flightTime, vz: (fz * far) / flightTime, vy: THROW.up };
  },
  fling(this: World, p: Player, b: Body): void {
    // 모닥불은 던지지 못하고 앞에 내려놓는다
    if (b.fixed) return this.put(p, b);
    const [fx, fz] = dirOf(p.yaw), go = this.heave(p, b, p.yaw, p.far);
    this.free(p, b);
    (b.y = p.y + THROW.high), ([b.x, b.z] = this.walls.settle(p.x + fx * 0.3, p.z + fz * 0.3, b.r, b.y, b.h));
    (b.vx = go.vx), (b.vz = go.vz), (b.vy = go.vy), (b.thrower = p.id), (b.fly = 0.3);
    if (b.life) (b.hurled = true), b.life.mood !== "down" && Object.assign(b.life, { mood: "stun", t: 0, wait: 1.4 });
  },
  /** 던지면 지나갈 길. 벽에 막히면 거기서 끝난다. 화면이 겨눌 때 쓴다. */
  preview(this: World, p: Player, yaw: number, far: number, id: number | null = null): { path: [number, number, number][]; blocked: boolean } {
    const b = this.bodies[p.hold], path: [number, number, number][] = [];
    if (!b) return { path, blocked: false };
    const foe = this.sighted(p, yaw, id), [fx, fz] = dirOf(yaw), airy = b.kind === "bit" && flies(b.mass, b.mat) < 1;
    let { vx, vy, vz } = this.heave(p, b, yaw, far, id), y = p.y + THROW.high, [x, z] = this.walls.settle(p.x + fx * 0.3, p.z + fz * 0.3, b.r, y, b.h);
    for (let n = 0; n < (airy ? 150 : 60); n++) {
      vy -= THROW.gravity * TICK;
      if (airy) (vy = Math.max(vy, -FLOAT.fall)), (vx *= FLOAT.keep), (vz *= FLOAT.keep);
      const nx = x + vx * TICK, nz = z + vz * TICK, [sx, sz] = this.walls.sweep(x, z, vx * TICK, vz * TICK, b.r, y, b.h);
      if (Math.hypot(sx - nx, sz - nz) > 1e-3) return path.push([sx, y, sz]), { path, blocked: true };
      (x = nx), (z = nz);
      const floor = this.under(x, z, y, b);
      y += vy * TICK;
      if (y <= floor && vy < 0) return path.push([x, floor, z]), { path, blocked: false };
      path.push([x, y, z]);
      // 겨눈 생물에 닿으면 거기서 끝난다
      if (foe && Math.hypot(...spine(foe, x, z).map((q, i) => q - (i ? z : x))) < foe.r + b.r && y < foe.y + foe.h && y + b.h > foe.y) return { path, blocked: false };
    }
    return { path, blocked: false };
  },
  /** 밑을 받치고 있는 물건. 땅이나 붙박이 위면 없다. */
  restsOn(this: World, b: Body): Body | null {
    if (b.y < 0.05) return null;
    return this.solid.find((o) => o !== b && o.gone <= 0 && !o.by && !o.life && Math.abs(this.topOf(o) - b.y) < 0.04 && away(o, b.x, b.z) < o.r + 0.06) ?? null;
  },
  /** 땅이나 밑의 물건에 끌려 느려진다. 누운 통은 옆으로만 구르고, 길이로 밀면 끌린다. */
  rub(this: World, b: Body): void {
    const on = this.restsOn(b), sx = on?.vx ?? 0, sz = on?.vz ?? 0;
    let vx = b.vx - sx, vz = b.vz - sz;
    const v = Math.hypot(vx, vz), slick = (b.life?.soak === "oil" && b.life.full > 0.3) || this.slippery(b.x, b.z, b.y, b.mass);
    if (on) {
      // 가장자리에 걸친 것은 기울어 떨어진다
      const dx = b.x - on.x, dz = b.z - on.z, d = Math.hypot(dx, dz);
      if (d > on.r * 0.94) return void ((b.vx = sx + (dx / d) * 0.9), (b.vz = sz + (dz / d) * 0.9));
      // 누운 통나무나 통의 둥근 등에 혼자 얹힌 것은 옆으로 미끄러져 내린다. 두 개에 걸치면 그대로 있다
      if (on.lying && on.rolls && !this.solid.some((o) => o !== b && o !== on && o.gone <= 0 && !o.by && !o.life && Math.abs(o.y + o.h - b.y) < 0.06 && Math.hypot(o.x - b.x, o.z - b.z) < o.r + b.r * 0.8)) {
        const [fx, fz] = dirOf(on.face ?? 0), side = dx * fx + dz * fz >= 0 ? 1 : -1;
        return void ((b.vx = sx + fx * side * 0.9), (b.vz = sz + fz * side * 0.9));
      }
    }
    if (!v) return void ((b.vx = sx), (b.vz = sz));
    if (b.lying && b.rolls) {
      // 못 둘레의 비탈에서는 구르던 것이 물 쪽으로 더 간다
      if (!on && this.pond && b.y < 0.05 && Math.abs(this.pond.edge(b.x, b.z) - 1.7) < 1.7) { const [gx, gz] = this.downhill(b.x, b.z); (vx += gx * 0.8 * TICK), (vz += gz * 0.8 * TICK); }
      const [fx, fz] = dirOf(b.face ?? 0), along = vx * fx + vz * fz, ox = vx - along * fx, oz = vz - along * fz, side = Math.hypot(ox, oz);
      const go = Math.sign(along) * Math.max(0, Math.abs(along) - (slick ? 1.6 : RULES.roll2) * TICK), drag = Math.max(0, side - (slick ? 3 : 9) * TICK) / (side || 1);
      (vx = fx * go + ox * drag), (vz = fz * go + oz * drag);
      // 가는 쪽으로 천천히 돌아선다. 뒤로 굴러도 앞뒤가 뒤집히지 않는다
      if (v > 0.5) { const k = along < 0 ? -1 : 1; b.face = (b.face ?? 0) + Math.max(-1, Math.min(1, turnTo(b.face ?? 0, yawOf(vx * k, vz * k)) * 4)) * Math.min(3.2, v * 1.4) * TICK; }
    } else {
      const k = Math.max(0, v - (slick ? 3 : RULES.drag * NATURE[b.mat].grip) * TICK) / v;
      (vx *= k), (vz *= k);
    }
    (b.vx = sx + vx), (b.vz = sz + vz);
  },
  /** 고인 액체에 떨어지면 물이 둘레로 밀려나며 튄다. */
  plop(this: World, b: Body, speed: number): void {
    if (this.pond && b.y < 0.05 && this.ice > 0 && this.pond.edge(b.x, b.z) < 0 && this.bears(b.x, b.z, b.mass)) return;
    let hit: Liquid | null = null;
    for (const q of this.puddles) {
      const dx = q.x - b.x, dz = q.z - b.z, d = Math.hypot(dx, dz);
      if (q.ice! > 0 || Math.abs((q.y ?? 0) - b.y) > 0.25 || d > q.r + b.r) continue;
      hit ??= q.liquid ?? "water";
      if (!q.spring && d > 1e-3) (q.vx = (q.vx ?? 0) + (dx / d) * Math.min(2.4, speed * 0.3)), (q.vz = (q.vz ?? 0) + (dz / d) * Math.min(2.4, speed * 0.3));
    }
    if (hit) this.events.push({ type: "plop", x: b.x, y: b.y, z: b.z, power: Math.min(3, speed * (0.25 + b.r)), liquid: hit });
  },
  drift(this: World, b: Body): void {
    if (b.gone > 0) return this.back(b);
    // 들고 있어도 타고, 상하고, 터진다
    if (b.by) return b.fill && this.gush(b), this.age(b);
    if (b.still > 0) return void (b.still -= TICK);
    const hands = this.haulers(b);
    if (hands.length) {
      // 끌려가는 동안에도 타고, 새고, 터진다
      if (b.fill) this.gush(b);
      this.age(b);
      return b.gone > 0 ? undefined : this.hauled(b, hands);
    }
    if (b.kind === "dummy") {
      // 용수철처럼 기울었다 돌아온다
      b.wx += (-b.tx * 190 - b.wx * 7) * TICK;
      b.wz += (-b.tz * 190 - b.wz * 7) * TICK;
      b.tx += b.wx * TICK;
      b.tz += b.wz * TICK;
    }
    if (b.fill) this.gush(b);
    this.age(b);
    if (b.gone > 0) return;
    if (b.fixed) {
      // 모닥불은 밀리지 않지만, 받치던 상자를 빼면 그 자리로 떨어진다
      if ((!b.made && b.kind !== "campfire") || b.y < 0.01) return;
      const floor = this.under(b.x, b.z, b.y, b);
      if (b.y <= floor + 1e-4) return void (b.vy = 0);
      b.vy -= RULES.jump.gravity * TICK;
      if ((b.y += b.vy * TICK) <= floor) (b.y = floor), this.events.push({ type: "bump", target: b.id, x: b.x, y: b.y, z: b.z, power: Math.min(9, -b.vy * 1.4) }), (b.vy = 0);
      return;
    }
    b.fly = Math.max(0, b.fly - TICK);
    let afloat = false;
    // 못에 빠진 것: 가벼우면 떠서 물가로 밀려 나오고, 무거우면 물의 저항에 느려지며 가라앉아 그 자리에 남는다
    if (this.pond && b.y < 0.05 && !b.life && !this.bears(b.x, b.z, b.mass + (this.ice > 0 ? this.topload(b) : 0))) {
      const e = this.pond.edge(b.x, b.z);
      // 받치지 못하는 얼음 위로 미끄러져 오면 깨진다
      if (this.frozen(b.x, b.z) > 0 && (b.vx || b.vz)) this.sinkHole(b, 0);
      if (e < -0.2 && sinks(b)) (b.vx *= 0.93), (b.vz *= 0.93);
      else if (e < 0 && this.ice <= 0) {
        const [ux, uz] = this.pond.out(b.x, b.z), k = e < -0.35 ? 0.9 : 0;
        // 물에 뜬 것은 땅에 끌리지 않으므로 끌림을 이기는 빠르기를 준다
        // 무거울수록 물을 오래 가르고 나아간 다음에 떠밀려 온다
        const give = 0.5 / (1 + b.mass / 4);
        afloat = k > 0;
        if (k) (b.vx += (ux * k - b.vx) * give), (b.vz += (uz * k - b.vz) * give);
      }
    }
    // 땅에 가만히 있는 것은 더 볼 것이 없다
    if (!b.vx && !b.vz && !b.vy && b.y < 0.01 && b.kind !== "bit") return void (b.fly = 0);
    const ground = this.under(b.x, b.z, b.y, b), v = Math.hypot(b.vx, b.vz), bounce = NATURE[b.mat].bounce;
    if (b.y > ground + 1e-4 || b.vy > 0) b.vy -= RULES.jump.gravity * TICK;
    else if (!afloat && (v > 0 || b.y > 0.05)) this.rub(b);
    if (b.kind === "bit" && b.y > ground + 0.02 && flies(b.mass, b.mat) < 1) (b.vy = Math.max(b.vy, -FLOAT.fall)), (b.vx *= FLOAT.keep), (b.vz *= FLOAT.keep);
    if (b.kind === "bit" && b.y <= ground + 0.02 && Math.hypot(b.vx, b.vz, b.vy) < 0.5) return this.settleBit(b);
    if (!b.vx && !b.vz && !b.vy) return;
    const nx = b.x + b.vx * TICK, nz = b.z + b.vz * TICK;
    const [sx, sz] = this.walls.sweep(b.x, b.z, b.vx * TICK, b.vz * TICK, b.r, b.y, b.h), hx = sx - nx, hz = sz - nz, hit = Math.hypot(hx, hz);
    // 떨어지다 턱의 옆에 걸리면 한꺼번에 튀지 않고 미끄러져 비켜난다
    const ease = b.vy < -1 && hit > v * TICK + 0.1 ? (v * TICK + 0.1) / hit : 1;
    (b.x = nx + hx * ease), (b.z = nz + hz * ease);
    if (hit > 1e-4) {
      // 벽에 부딪혔다: 벽 쪽으로 가던 몫을 튕긴다
      const ux = hx / hit, uz = hz / hit, into = -(b.vx * ux + b.vz * uz);
      if (into > 0) {
        const hard = into > 1.2 && (!b.life || b.hurled) ? this.slamInto(b, nx, nz, ux, uz, into) : PAVED;
        (b.vx += ux * into * (1 + bounce)), (b.vz += uz * into * (1 + bounce));
        this.crash(b, into, hard);
        if (b.gone > 0) return;
      }
    }
    this.trample(b);
    for (const o of this.solid) {
      if (o === b || o.gone > 0 || o.by || o.y > b.y + b.h - 0.02 || this.topOf(o) < b.y + 0.02) continue;
      const [bx, bz, ox, oz] = facingPoints(b, o), dx = ox - bx, dz = oz - bz, d = Math.hypot(dx, dz), r = o.r + b.r + (o.life?.mood === "fly" ? 0.2 : 0);
      // 위에서 떨어진 것은 몬스터를 짓누르고 옆으로 구른다
      if (o.life && !b.life && b.vy < -3 && -b.vy > v && d < r * 0.8 && b.y > o.y + o.h * 0.35) {
        const got = Math.round(ache(-b.vy, b.mass, NATURE[b.mat].hard) * NATURE[o.mat].guard.blunt), [ux, uz] = d > 0.05 ? [-dx / d, -dz / d] : dirOf(b.id);
        if (got > 0) this.events.push({ type: "hit", who: b.thrower, target: o.id, kind: "blunt", precise: false, crit: false, weak: false, amount: got, fire: 0, x: b.x, y: Math.max(0, b.y - 0.4), z: b.z, dx: -ux, dz: -uz });
        if (b.state.burn > 0) this.feed(o, 1.3);
        if (got > 0) this.stagger(o, 0.6, null), this.damage(o, got);
        (b.vx += ux * 2), (b.vz += uz * 2);
        this.crash(b, -b.vy, NATURE[o.mat].hard), (b.vy *= -0.15);
        if (b.gone > 0) return;
        continue;
      }
      if (d >= r || d < 1e-6) continue;
      const ux = dx / d, uz = dz / d, into = b.vx * ux + b.vz * uz - (o.vx * ux + o.vz * uz);
      // 떨어지다 가장자리에 걸린 것은 조금씩 비켜난다
      const far = b.vy < -1 ? Math.min(r, d + v * TICK + 0.1) : r;
      [b.x, b.z] = this.walls.settle(ox - ux * far + b.x - bx, oz - uz * far + b.z - bz, b.r, b.y, b.h);
      if (into <= 0) continue;
      // 덮치던 슬라임이 서로 부딪히면 튕기기만 한다
      // 불타는 것이 날아와 부딪히면 불똥이 옮는다
      if (b.state.burn > 0 && into > 1.2) this.feed(o, 1.3);
      if (o.gone > 0) continue;
      const m = o.fixed ? 1 : o.mass / (o.mass + b.mass), hurt = Math.hypot(into, b.vy * 0.5), firm = this.butt(b), n = o.life || o.gem || !Number.isFinite(o.hp) ? ache(hurt, b.mass, NATURE[b.mat].hard) : WHOLE.has(o.kind) || !dents(hurt, b.mass, firm, o.mat, o.hp) ? 0 : jar(hurt, b.mass, o.mat, firm, Math.min(o.mat === "stone" ? 8 : 5.5, frail(o)));
      // 둘의 힘의 합은 그대로다. 되튀는 정도는 두 재질의 가운데다
      const back = 1 + (bounce + NATURE[o.mat].bounce) / 2;
      (b.vx -= ux * into * m * back), (b.vz -= uz * into * m * back);
      if (o.fixed) (o.wx += ux * into * Math.min(1.4, b.mass / 16)), (o.wz += uz * into * Math.min(1.4, b.mass / 16));
      else (o.vx += ux * into * (1 - m) * back), (o.vz += uz * into * (1 - m) * back), (o.thrower = b.thrower), (o.fly = 0.2), o.rolls && !o.lying && b.mass > 5 && into > 2.8 && this.topple(o, ux, uz);
      if (o.life && (!b.life || b.hurled) && into > 1.5 && n >= 1) this.stagger(o, 0.5, null);
      if (n >= (o.life || o.gem || !Number.isFinite(o.hp) ? 1 : 0.01) && !(o.life && b.life && !b.hurled && !o.hurled)) {
        const got = Math.max(1, Math.round(o.life || !Number.isFinite(o.hp) ? n * NATURE[o.mat].guard.blunt : n));
        o.still = 0.05;
        if (o.gem) {
          this.burst(o, b.thrower);
          this.crash(b, into, 1);
          if (b.gone > 0) return;
          continue;
        }
        if (o.state.ice) this.shatter(o);
        this.events.push({ type: "hit", who: b.thrower, target: o.id, kind: "blunt", precise: false, crit: false, weak: false, amount: got, fire: 0, x: b.x + ux * b.r, y: Math.max(0, b.y - 0.4), z: b.z + uz * b.r, dx: ux, dz: uz });
        this.damage(o, got);
        this.crash(b, into, NATURE[o.mat].hard);
        if (b.gone > 0) return;
      } else if (into > 1.5 && !o.life) {
        if (o.state.ice && into > 4) this.shatter(o);
        this.crash(b, into, NATURE[o.mat].hard);
        if (b.gone > 0) return;
      }
    }
    // 사람에게 닿으면 멈춘다. 막 던진 사람은 잠깐 빼 준다
    for (const p of this.players) {
      // 위에서 떨어진 것에 머리를 맞는다
      const hx = b.x - p.x, hz = b.z - p.z, hd = Math.hypot(hx, hz);
      if (b.vy < -4 && !b.life && b.fly <= 0 && hd < b.r + RULES.radius && b.y > p.y + 0.9 && b.y + b.vy * TICK < p.y + RULES.tall) {
        { const n = Math.round(ache(-b.vy, b.mass, NATURE[b.mat].hard) * 0.6); if (n > 0) this.wound(p, n, b.x + 0.01, b.z); }
        (b.vy *= -0.15), (b.vx += (hd > 0.05 ? hx / hd : 1) * 2.4), (b.vz += hd > 0.05 ? (hz / hd) * 2.4 : 0);
        continue;
      }
      if (flung(b, p) || b.y > p.y + RULES.tall || b.y + b.h < p.y + 0.05) continue;
      const [bx, bz] = spine(b, p.x, p.z), dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz), r = RULES.radius + b.r, into = d > 1e-6 ? (b.vx * dx + b.vz * dz) / d : 0;
      if (d >= r || into <= 0) continue;
      // 사람도 무게만큼만 버틴다. 무거운 것은 덜 튕기고 사람이 더 밀린다
      const heft = b.life ? 1 : RULES.mass / (RULES.mass + b.mass), gain = b.life ? 0 : into * 1.2 * (1 - heft);
      (b.vx -= (dx / d) * into * 1.2 * heft), (b.vz -= (dz / d) * into * 1.2 * heft);
      if (gain > 0.4 && (p.act === "none" || p.act === "guard")) (p.gx += (dx / d) * gain), (p.gz += (dz / d) * gain);
      // 던지거나 굴린 것에 맞으면 사람도 다친다
      const n = b.life && !b.hurled ? 0 : Math.round(ache(Math.hypot(into, b.vy * 0.5), b.mass, NATURE[b.mat].hard) * 0.6);
      // 제가 치거나 끌어온 것에는 다치지 않는다
      if (n > 2 && b.thrower !== p.id) this.wound(p, n, b.x, b.z, true, b.life ? 1 : Math.max(0.5, Math.min(2, gain / 2)));
      if (into > 2) this.events.push({ type: "bump", target: b.id, power: into * 2, x: b.x, y: b.y, z: b.z });
    }
    b.y += b.vy * TICK;
    const floor = this.under(b.x, b.z, b.y - b.vy * TICK, b);
    if (b.y <= floor && b.vy <= 0) {
      const v2 = -b.vy;
      b.y = floor;
      b.vy = v2 > 2.8 && b.mass < 40 ? v2 * bounce * 0.75 : 0;
      if (v2 > 1.5) this.squash(b, v2);
      if (v2 > 0.2 && b.y > 0.3 && !b.life) this.burden(b);
      if (v2 > 1.8) this.plop(b, v2), this.trample(b, true);
      if (v2 > 0) (b.vx *= 0.75), (b.vz *= 0.75);
      if (v2 > 3 && b.fill?.kg && !b.rolls && !(b.state.ice! > 0)) this.spill(b.x, b.z, b.fill.kg, b.fill.liquid, b.vx * 0.7, b.vz * 0.7, Math.min(1.3, 0.3 + v2 * 0.1)), this.fillTo(b, 0);
      // 울타리처럼 좁은 것 위에는 얹히지 않고, 상하게 하며 굴러떨어진다
      if (v2 > 2.5 && floor > 0.3 && !b.life) {
        const d = Math.hypot(b.vx, b.vz), sides = d < 0.1 && !this.restsOn(b) ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [];
        // 곧게 떨어졌으면 낮은 쪽으로 기운다
        const [ux, uz] = d >= 0.1 ? [b.vx / d, b.vz / d] : sides.find(([x, z]) => this.walls.floor(b.x + x * b.r, b.z + z * b.r, b.y) < floor - 0.2) ?? [0, 0];
        this.slamInto(b, b.x, b.z, -ux, -uz, v2);
        if ((ux || uz) && this.walls.floor(b.x + ux * b.r, b.z + uz * b.r, b.y) < floor - 0.2) (b.vx = ux * 1.8), (b.vz = uz * 1.8), (b.vy = 1.6);
      }
      if (v2 > 2 && (b.kind === "torch" || b.kind === "pail") && !b.lying) (b.lying = true), (b.h = b.r * 2), (b.face = yawOf(b.vx, b.vz)), (b.vx *= 0.35), (b.vz *= 0.35), (b.vy = 0);
      if (v2 > 3 && b.rolls) this.topple(b, b.vx / (v || 1), b.vz / (v || 1)), (b.vx *= 0.6), (b.vz *= 0.6);
      if (v2 > 1.5) this.sinkHole(b, v2), this.crash(b, v2, this.footing0(b));
      if (v2 > 0.5) b.hurled = false;
    }
  },
  /** 떨어진 것이 밑의 물건을 짓누른다. 도자기는 무거운 것을 살며시 얹어도 깨진다. */
  squash(this: World, b: Body, speed: number): void {
    const on = this.restsOn(b);
    if (!on || on.gem || !Number.isFinite(on.hp) || WHOLE.has(on.kind)) return;
    if (on.state.ice && speed > 4) this.shatter(on);
    const n = Math.round(on.mat === "clay" && b.mass > 25 ? on.hp : jar(speed, b.mass, on.mat, NATURE[b.mat].hard, Math.min(on.mat === "stone" ? 8 : 5.5, frail(on))));
    if (n <= 0 || on.gone > 0) return;
    this.events.push({ type: "hit", who: b.thrower, target: on.id, kind: "blunt", precise: false, crit: false, weak: false, amount: n, fire: 0, x: b.x, y: Math.max(0, b.y - 0.4), z: b.z, dx: 0, dz: 0 });
    this.damage(on, n);
  },
  /** 쌓인 무게를 차례로 아래에 싣는다. 맨 밑이 도자기면 그 위의 모두를 견뎌야 한다. */
  burden(this: World, b: Body): void {
    let low = b;
    for (let on = this.restsOn(b), kg = b.mass + this.topload(b), n = 0; on && n < 8; n++) {
      low = on;
      const under = this.restsOn(on);
      kg += on.mass;
      if (under?.mat === "clay" && kg > 25 && Number.isFinite(under.hp)) return this.damage(under, under.hp);
      on = under;
    }
    // 얼음도 쌓인 무게를 모두 받친다
    if (low !== b) this.sinkHole(low, 0);
  },
  /** 부딪히는 몸의 단단함. 달려드는 멧돼지와 곰은 머리와 어깨로 받는다. */
  butt(b: Body): number { return b.life?.raid && b.life.mood === "charge" ? (b.kind === "bear" ? 1 : 0.8) : NATURE[b.mat].hard; },
  /** 긴 몸의 머리와 엉덩이가 벽에 박히면 몸을 물린다. 빠르기만큼만 물러 튀지 않는다. */
  snout(this: World, b: Body): void {
    const r = b.r * 0.5, reach = b.long! + b.r - r, [fx, fz] = dirOf(axisOf(b)!), most = Math.max(0.04, Math.hypot(b.vx, b.vz) * TICK + 0.02);
    for (const s of [1, -1]) {
      const x = b.x + fx * reach * s, z = b.z + fz * reach * s, [sx, sz] = this.walls.settle(x, z, r, b.y, b.h), dx = sx - x, dz = sz - z, d = Math.hypot(dx, dz);
      if (d < 1e-3) continue;
      const k = Math.min(d, most) / d;
      [b.x, b.z] = this.walls.settle(b.x + dx * k, b.z + dz * k, b.r, b.y, b.h);
    }
  },
  /** 겹친 물건을 떼어 놓는다. 무거운 것은 덜 움직이고, 벽에 막히면 상대가 더 물러난다. */
  part(this: World): void {
    for (const b of this.solid) if (b.long && axisOf(b) !== null && b.gone <= 0 && !b.by && !b.hurled && !aloft(b)) this.snout(b);
    // 넓은 칸으로 나눠 이웃한 칸의 것만 본다. 물건이 많아져도 느려지지 않는다
    const live = this.solid.filter((b) => b.gone <= 0 && !b.by && !aloft(b)), cells = new Map<number, number[]>(), at = (v: number) => Math.floor(v / CELL), near: number[] = [];
    live.forEach((b, i) => { const k = at(b.z) * 4096 + at(b.x), l = cells.get(k); l ? l.push(i) : cells.set(k, [i]); });
    for (let i = 0; i < live.length; i++) {
      near.length = 0;
      const cx = at(live[i].x), cz = at(live[i].z);
      for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) for (const j of cells.get(z * 4096 + x) ?? []) if (j > i) near.push(j);
      // 차례가 달라지면 결과가 달라지므로 놓인 차례대로 본다
      near.sort((p, q) => p - q);
      for (const j of near) {
      const a = live[i], b = live[j], span = a.r + b.r + (a.long ?? 0) + (b.long ?? 0);
      // 멀리 떨어진 것은 바로 넘긴다. 물건이 몇백 개여도 빨라야 한다
      if (b.x - a.x >= span || a.x - b.x >= span || b.z - a.z >= span || a.z - b.z >= span || (a.fixed && b.fixed) || this.topOf(a) <= b.y + 0.05 || this.topOf(b) <= a.y + 0.05) continue;
      const [ax, az, bx, bz] = facingPoints(a, b), r = a.r + b.r;
      let dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
      if (d >= r - 1e-4) continue;
      if (d < 1e-6) (dx = 1), (dz = 0), (d = 1);
      // 떨어지는 중에 걸친 것은 조금씩 비켜난다
      const deep = r - (dx === 1 && dz === 0 && d === 1 ? 0 : d), gap = a.vy < -1 || b.vy < -1 ? Math.min(0.1, deep) : deep, k = a.fixed ? 0 : b.fixed ? 1 : b.mass / (a.mass + b.mass);
      const move = (o: Body, m: number) => {
        const x = o.x + (dx / d) * m, z = o.z + (dz / d) * m;
        [o.x, o.z] = this.walls.settle(x, z, o.r, o.y, o.h);
      };
      if (k > 0) move(a, -gap * k);
      if (k < 1) move(b, gap * (1 - k));
      }
    }
    // 사람과 겹쳤으면 물건이 비킨다. 비킬 데가 없으면 다음 순간 사람이 밀려난다
    for (const p of this.players) for (const b of this.solid) {
      if (!this.blocks(b) || b.fixed || flung(b, p) || this.topOf(b) <= p.y + 0.26 || b.y > p.y + RULES.tall) continue;
      const [bx, bz] = spine(b, p.x, p.z), dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz), r = RULES.radius + b.r;
      if (d < r - 0.002 && d > 1e-6) [b.x, b.z] = this.walls.settle(p.x + (dx / d) * r + (b.x - bx), p.z + (dz / d) * r + (b.z - bz), b.r, b.y, b.h);
    }
  },
  /** 얇은 얼음에 무거운 것이 떨어지면 깨지고, 그 자리로 빠진다. */
  sinkHole(this: World, b: Body, speed: number): void {
    if (!this.pond || this.ice <= 0 || b.y > 0.05 || this.pond.edge(b.x, b.z) > -0.3 || this.frozen(b.x, b.z) <= 0 || this.bears(b.x, b.z, b.mass + this.topload(b), Math.min(0.2, (speed * b.mass) / 3000))) return;
    this.holes.push({ x: b.x, z: b.z, r: Math.max(0.45, b.r + 0.15), k: 1 }), (b.vx *= 0.3), (b.vz *= 0.3);
    this.events.push({ type: "crack", x: b.x, z: b.z, who: 0, deep: false });
  },
  /** 부딪힌 물건 스스로도 상한다. hard는 부딪힌 상대의 단단함이다. */
  crash(this: World, b: Body, speed: number, hard = 1): void {
    if (b.life && !b.hurled) return;
    if (speed > 3) this.noise(b.x, b.z);
    const n = b.life ? impact(speed, b.mass) * NATURE[b.mat].guard.blunt : WHOLE.has(b.kind) ? 0 : jar(speed, b.mass, b.mat, hard, frail(b));
    if (speed > 2 && hard > WATER) this.events.push({ type: "bump", target: b.id, power: Math.min(20, speed * Math.sqrt(b.mass) * 0.35 * (0.6 + hard * 0.5)), x: b.x, y: b.y, z: b.z });
    if (n > 0) this.damage(b, n);
  },
  back(this: World, b: Body): void {
    if (b.gone > 1e8 || (b.gone -= TICK) > 0) return;
    // 만든 것이 놓인 자리와 불가에는 풀이 돋지 않는다
    if (b.kind === "grass" && this.covered(b.x, b.z)) return void (b.gone = 9);
    if (b.kind === "grass" && this.solid.some((o) => o.made && o.gone <= 0 && !o.by && Math.hypot(o.x - b.x, o.z - b.z) < o.r + (o.fire ? 0.75 : 0.1))) return void (b.gone = 6);
    // 놓인 물건은 처음 자리로 돌아온다. 누가 그 자리에 서 있으면 기다린다
    if (!b.fix && b.kind !== "grass") (b.x = b.homeX), (b.y = b.homeY), (b.z = b.homeZ);
    if (b.kind !== "grass" && (this.players.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < b.r + 0.7) || this.crowd(b, b.x, b.z, b.y))) return void (b.gone = 0.5);
    this.restore(b);
  },
  /** 다시 세운다: 돌아오거나 심었을 때. */
  restore(this: World, b: Body): void {
    for (const q of b.shape ?? []) q.off = false;
    if (b.fix) {
      for (const q of b.fix.blocks) (q.off = false), (q.hi = q.full ?? q.hi);
      if (b.fix.thicket) b.fix.thicket.off = false;
    }
    Object.assign(b, { gone: 0, burnt: false, stump: false, dead: false, left: b.hp, vx: 0, vy: 0, vz: 0, state: calm(), fuel: b.fix?.fuel ?? b.fire, lying: false, h: b.kind === "fixture" ? b.tall ?? b.h : KINDS[b.kind].h });
    if (b.fire) b.state.burn = b.fire;
    if (b.cap && (b.kind === "water" || b.kind === "oil")) this.fillTo(b, b.cap, b.kind);
    this.busy.delete(b);
    this.events.push({ type: "grow", target: b.id, x: b.x, y: b.y, z: b.z });
  },
  /** 떨어져 있는 것이 불에 닿았는가. 다 타면 재가 되거나 없어진다. */
  toast(this: World, l: Loot): void {
    const n = NATURE[substance(l.kind)[1]], hot = n.ignite !== undefined && l.kind !== "coal" && l.kind !== "ash" && this.rainAt(l.x, l.z) < 0.25 && this.flames.some((q) => q.r > 0.12 && Math.hypot(q.x - l.x, q.z - l.z) < q.r + 0.22 && Math.abs(l.y - this.walls.land(q.x, q.z)) < 0.6 && !this.walls.between(q.x, q.z, l.x, l.z, l.y + 0.95, q.r));
    if (!hot) return void (l.heat && (l.heat = Math.max(0, l.heat - 0.12)));
    l.heat = (l.heat ?? 0) + 0.25;
    const done = l.heat >= n.ignite! * 6;
    if (done || Math.round(l.heat * 4) % 4 === 0) this.events.push({ type: "singe", x: l.x, y: l.y, z: l.z, item: l.kind, done });
    if (!done) return;
    // 묶음은 하나씩 탄다
    if ((l.n ?? 1) > 1) return void (l.n!--, (l.heat = n.ignite! * 4));
    if (["straw", "grass", "leaf"].includes(substance(l.kind)[1]) && this.dice() < 0.4) return void ((l.kind = "ash"), (l.heat = 0));
    l.t = 1e9;
  },
  /** 떨어진 것은 튀었다가, 가까이 가면 끌려온다. */
  scoop(this: World): void {
    for (const l of this.loot) {
      l.t += TICK;
      if (l.y > this.walls.land(l.x, l.z) + 1e-4 || l.vy > 0) {
        l.vy -= RULES.jump.gravity * 0.7 * TICK;
        // 깃털과 섬유는 너울거리며 떨어진다
        if (flies(...substance(l.kind)) < 1) (l.vy = Math.max(l.vy, -FLOAT.fall)), (l.vx *= FLOAT.keep), (l.vz *= FLOAT.keep);
        [l.x, l.z] = this.walls.settle(l.x + l.vx * TICK, l.z + l.vz * TICK, 0.15, l.y, 0.4);
        // 놓인 물건에 파묻히지 않고 위에 얹히거나 옆으로 비킨다
        for (const o of this.solid) if (o.gone <= 0 && !o.by && !o.life && o.kind !== "dummy" && o.kind !== "torch" && l.y < o.y + o.h - 0.12 && l.y + 0.2 > o.y) {
          const dx = l.x - o.x, dz = l.z - o.z, d = Math.hypot(dx, dz), r = o.r + 0.13;
          if (d < r) [l.x, l.z] = this.walls.settle(o.x + (d > 1e-6 ? dx / d : 1) * r, o.z + (d > 1e-6 ? dz / d : 0) * r, 0.15, l.y, 0.4);
        }
        const floor = Math.max(this.walls.land(l.x, l.z), ...this.solid.filter((o) => o.gone <= 0 && !o.by && !o.life && o.kind !== "dummy" && o.kind !== "torch" && l.y >= o.y + o.h - 0.12 && Math.hypot(l.x - o.x, l.z - o.z) < o.r).map((o) => o.y + o.h));
        if ((l.y += l.vy * TICK) < floor) (l.y = floor), (l.vy = l.vy < -2 ? -l.vy * 0.35 : 0), (l.vx *= 0.5), (l.vz *= 0.5);
      }
      // 굴러오거나 떨어진 물건에 묻히지 않고 앞으로 밀린다
      else for (const o of this.solid) if ((o.vx || o.vz || o.vy) && o.gone <= 0 && !o.by && !o.life && o.kind !== "bit" && o.kind !== "torch" && o.y < 0.25 + l.y && Math.abs(o.x - l.x) < 1.2 && Math.abs(o.z - l.z) < 1.2) {
        const dx = l.x - o.x, dz = l.z - o.z, d = Math.hypot(dx, dz), r = o.r + 0.13;
        if (d < r) [l.x, l.z] = this.walls.settle(o.x + (d > 1e-6 ? dx / d : 1) * r, o.z + (d > 1e-6 ? dz / d : 0) * r, 0.15, l.y, 0.4);
      }
      // 못에 떨어진 것은 물가로 떠밀려 나온다
      if (this.pond && l.y < 0.05 && l.t < 1e8 && this.pond.edge(l.x, l.z) < -0.35 && !this.bears(l.x, l.z, 1)) {
        const [ux, uz] = this.pond.out(l.x, l.z);
        // 무거운 것은 바닥을 따라 천천히 밀려온다
        const k = heavyItem(l.kind) ? 0.35 : 1;
        (l.x += ux * TICK * k), (l.z += uz * TICK * k);
      }
      // 분수에 떨어진 것은 테두리 밖으로 흘러나온다
      const tub = l.y < 0.05 && l.vy <= 0 && l.t > 1 && l.t < 1e8 ? this.puddles.find((q) => q.spring && (q.y ?? 0) > 0.2 && Math.hypot(l.x - q.x, l.z - q.z) < q.r + 0.4) : undefined;
      if (tub) { const a = Math.atan2(l.z - tub.z, l.x - tub.x), d = tub.spring! + 0.72; (l.x = tub.x + Math.cos(a) * d), (l.z = tub.z + Math.sin(a) * d), (l.y = tub.y! + 0.3), (l.vy = 0.6), (l.vx = Math.cos(a)), (l.vz = Math.sin(a)); }
      if (l.t < 0.6) continue;
      // 불길에 닿은 채로 있으면 재질대로 탄다: 섬유와 짚은 금세, 나무는 조금 뒤에, 채소는 한참 뒤에. 숯과 재는 이미 탄 것이다
      if ((this.n + l.id) % 15 === 0 && l.t < 1e8) this.toast(l);
      // 불타는 모닥불에 떨어진 땔감은 그대로 땔감이 된다
      const fuel = ITEM[l.kind].fuel, fire = fuel && l.t < 1e8 && l.vy <= 0 ? this.solid.find((o) => o.kind === "campfire" && o.gone <= 0 && o.state.burn > 0 && Math.abs(o.y - l.y) < 0.6 && Math.hypot(o.x - l.x, o.z - l.z) < o.r + 0.16) : undefined;
      if (fire) {
        (l.t = 1e9), (fire.state.burn = Math.min(1200, fire.state.burn + fuel! * (l.n ?? 1)));
        this.events.push({ type: "spark", who: 0, x: fire.x, z: fire.z, ok: true });
        continue;
      }
      for (const p of this.players) {
        if (p.down || p.bed) continue;
        const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz);
        // 턱 위나 담 너머의 것은 끌려오지 않는다
        if (d > 1.5 || Math.abs(l.y - p.y) > 1 || (l.t < 1e8 && this.walls.between(p.x, p.z, l.x, l.z, p.y + 0.5, 0, 0.2))) {
          if (d > 2 && l.shy === p.id) l.shy = undefined;
          continue;
        }
        if (l.shy === p.id) {
          if (d > 2) l.shy = undefined;
          continue;
        }
        if (d < 1.5 && d > 0.3) (l.x += (dx / d) * 6 * TICK), (l.z += (dz / d) * 6 * TICK);
        if (d <= 0.4 && l.t < 1e8) (l.t = 1e9), (p.bag[l.kind] += l.n ?? 1), l.old && (p.worn[l.kind] ??= []).push(l.old), this.events.push({ type: "got", who: p.id, loot: l.kind, ...(l.n && { n: l.n }) });
      }
    }
    // 주울 때까지 남아 있는다. 너무 많으면 오래된 것부터 없앤다
    this.loot = this.loot.filter((l) => l.t < 1e8);
    // 묶음은 상자에서 쏟아진 것이라 남긴다
    for (let over = this.loot.length - 120, i = 0; over > 0 && i < this.loot.length; ) this.loot[i].n || this.loot[i].old ? i++ : (this.loot.splice(i, 1), over--);
  },
};
