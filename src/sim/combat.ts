// 싸움: 휘두르기, 밀치기, 베어 넘기기, 다치기. World에 붙는 함수들이다 (world.ts가 모은다).
import { perk } from "./calling";
import { levelOf, might, mod } from "./growth";
import { calm, HOT_EDGE, NATURE, shoveFar } from "./matter";
import { FALL, FLAME_EDGE, LIQUIDS } from "./stuff";
import { type Item, isCrop } from "./items";
import { KEPT } from "./hoist";
import { isLit } from "./species";
import { spine, type Act, type Body, dirOf, type Input, nameOf, type Player, RULES, safe, TICK, turnTo, yawOf } from "./types";
import { type Blow, BREEDS, CRIT, TOOLS } from "./weapons";
import { type Wood, woodOf } from "./woods";
import { critical, hexed, magic, MANA, maxMana, SORE } from "./spells";
import { familyOf, fair, tame } from "./creatures";
import type { World } from "./world";
export const combat = {
  begin(this: World, p: Player, act: Act): void {
    if (act !== "job") this.dropJob(p);
    p.act = act;
    p.t = 0;
    p.move = null;
    p.struck = [];
    for (const k in p.want) p.want[k as keyof Player["want"]] = 0;
  },
  strike(this: World, p: Player, move: Blow, n: number, i: Input, face: number): void {
    this.begin(p, "blow");
    p.move = move;
    p.blow = n;
    p.yaw = i.aim ?? this.lean(p, face, move.reach + (move.step > 2 ? 2 : 0), false, !!move.precise);
    [p.dx, p.dz] = dirOf(p.yaw);
    if (move.shot || move.spell || move.behind) (p.far = i.far ?? Infinity), (p.foe = i.foe ?? null);
    if (move.behind) this.pickRound(p, move.reach + 0.6);
    this.events.push({ type: "swing", who: p.id, move, yaw: p.yaw });
  },
  end(this: World, p: Player): void {
    if (p.act === "blow" && !p.air) p.comboT = p.combo ? RULES.chain : 0;
    this.dropJob(p);
    p.act = "none";
    p.t = 0;
    p.move = null;
  },
  /** 스태미나가 조금이라도 남아 있으면 쓸 수 있다. 바닥나면 잠깐 지친다. */
  spend(this: World, p: Player, cost: number): boolean {
    if (p.tired > 0 || p.stamina <= 0) return false;
    p.stamina -= cost;
    p.rest = RULES.rest;
    if (p.stamina <= 0) (p.stamina = 0), (p.tired = RULES.tired), this.events.push({ type: "spent", who: p.id });
    return true;
  },
  /** 겨눈 곳이 없을 때: 보는 쪽 가까이에 있는 것에게 살짝 붙는다. */
  lean(this: World, p: Player, yaw: number, reach: number, light = false, core = false): number {
    let best = yaw, score = Infinity;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.kind === "campfire" || (!light && b.kind !== "dummy" && !fair(b)) || (b.life && (!fair(b) || tame(b)))) continue;
      const at = core ? b.life : undefined, dx = b.x + (at?.cx ?? 0) - p.x, dz = b.z + (at?.cz ?? 0) - p.z, d = Math.hypot(dx, dz), a = Math.abs(turnTo(yaw, yawOf(dx, dz)));
      if (d > reach + 1 || a > 1.3) continue;
      if (d + a < score) (score = d + a), (best = yawOf(dx, dz));
    }
    return best;
  },
  reach(this: World, p: Player, m: Blow): void {
    const [fx, fz] = dirOf(p.yaw), cx = Math.floor(p.x), cz = Math.floor(p.z);
    const near: Body[] = this.solid.slice();
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) near.push(...(this.lawn.get((cz + j) * 1000 + cx + i) ?? []));
    // 곡괭이는 언 연못에 구멍을 낸다
    if (p.weapon.tool === "pick" && this.pond && this.ice > 0 && !p.struck.includes(-7)) {
      const x = p.x + fx * 0.95, z = p.z + fz * 0.95;
      if (this.pond.edge(x, z) < -0.2) p.struck.push(-7), this.chip(p, x, z);
    }
    const flaming = p.blade.burn > 0, hot = p.blade.hot > 0 || flaming;
    for (const b of near) {
      if (b.gone > 0 || b.by || p.struck.includes(b.id) || this.asleep(b) || (p.chore && b.kind === "log" && p.chore.target !== b.id) || b.y > p.y + 1.6 || b.y + b.h < p.y - 0.3) continue;
      const [bx, bz] = spine(b, p.x, p.z), dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz);
      if (d > m.reach + b.r) continue;
      // 가까울수록 몸집만큼 각도가 넉넉하다
      if (d > b.r && Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > m.arc / 2 + Math.asin(Math.min(1, b.r / d))) continue;
      // 벽이나 나무 너머까지 베지는 못한다
      if (this.walls.between(p.x, p.z, bx, bz, p.y + 0.8, 0, b.r)) continue;
      if (b.fix?.safe && !b.dead) {
        // 작물은 날에 베이지 않지만, 뜨거운 날에는 불이 붙는다
        if (hot) p.struck.push(b.id), this.feed(b, flaming ? 1.45 : 0.7), (b.state.fed = 1.5);
        continue;
      }
      p.struck.push(b.id);
      // 온순한 생물은 무기에 다치지 않고 놀라 비켜난다
      if (this.spare(b, p.x, p.z)) continue;
      if (b.gem) {
        this.burst(b, p.id);
        p.still = Math.max(p.still, m.stop);
        continue;
      }
      if (b.kind === "grass" || b.mat === "leaf") {
        // 달궈진 날은 풀에 불을 옮긴다
        if (hot && b.state.wet <= 0) this.kindle(b);
        else {
          if (b.fix) this.gain(p, "gather", 2);
          this.lose(b, "cut");
        }
        continue;
      }
      const nx = d > 0.01 ? dx / d : fx, nz = d > 0.01 ? dz / d : fz, ux = nx * 0.6 + fx * 0.4, uz = nz * 0.6 + fz * 0.4;
      // 무엇으로든 상한다. 다만 알맞은 연장은 몇 배로 잘 듣는다
      const bite = m.art ? 0 : p.weapon.bite?.[b.mat] ?? 0;
      // 집과 우편함은 무엇으로도 상하지 않는다. 둔한 소리만 난다
      if (KEPT.has(nameOf(b))) {
        this.events.push({ type: "bump", target: b.id, power: 5, x: b.x, y: p.y + 0.6, z: b.z }), (p.still = Math.max(p.still, m.stop));
        continue;
      }
      const g = this.guardOf(b), crit = !!b.life && ((!!m.precise && this.pierced(p, m, b)) || (!!m.behind && Math.abs(turnTo(b.life.yaw, yawOf(p.x - b.x, p.z - b.z))) > 1.3) || (!!p.weapon.breed && !!BREEDS[p.weapon.breed].keen && !(b.state.ice! > 0) && (b.life.mood === "stun" || b.life.mood === "splat")));
      const force = m.power * (m.mana ? magic(p) : might(p)) * (b.life ? perk(p, "hunt") : 1) * (b.fix ? 1 + 0.04 * levelOf(p.skills.gather) : 1) * (b.mat === "stone" && !b.life ? perk(p, "mine") : 1);
      const amount = Math.max(1, Math.round(force * (crit ? critical(this, p, b) : bite || g[m.kind]))), fire = hot ? Math.round(m.power * (flaming ? FLAME_EDGE.share : HOT_EDGE) * g.fire * perk(p, "fire")) : 0;
      p.still = Math.max(p.still, crit ? m.stop + 0.07 : m.stop);
      b.still = crit ? m.stop + 0.07 : m.stop;
      this.events.push({ type: "hit", who: p.id, target: b.id, kind: m.kind, precise: !!m.precise, crit, weak: !crit && !bite && g[m.kind] < 0.5, amount, fire, x: bx - nx * b.r, y: p.y, z: bz - nz * b.r, dx: nx, dz: nz });
      if (b.fixed) (b.wx += ux * m.push * 7), (b.wz += uz * m.push * 7);
      // 이어서 캐는 것은 밀려나지 않게 눌러 둔다
      else if (p.chore?.target !== b.id) this.kick(b, ux, uz, Math.sqrt(2 * RULES.drag * Math.min(1.2, (m.push * 9) / b.mass)), p.id);
      if (m.pull && !b.fixed) {
        // 날에 걸린 것을 앞까지 끌어온다. 무거운 것은 조금만 끌린다
        const gap = Math.max(0, d - b.r - RULES.radius - 0.3), v = Math.sqrt(2 * RULES.drag * NATURE[b.mat].grip * gap) * Math.min(1, (p.stats.str * 4) / b.mass);
        this.kick(b, -nx, -nz, v, p.id);
      }
      if (m.up && !b.fixed) (b.vy = m.up * Math.min(1, Math.sqrt(24 / b.mass))), (b.y += 0.01);
      if (b.life && p.weapon.breed && BREEDS[p.weapon.breed].focus && !m.mana) p.mana = Math.min(maxMana(p), (p.mana ?? 0) + MANA.hit);
      if (b.life) this.stagger(b, crit ? 0.7 : m.stun ?? (m.kind === "blunt" ? 0.35 : 0), p);
      if (b.state.ice && (m.kind === "blunt" || m.crack)) this.shatter(b);
      if (hot) {
        // 불붙은 날은 마른 나무라면 한 번에, 산 나무나 집이라면 몇 번 만에 불을 옮긴다. 달군 날은 두 번쯤 지져야 붙고, 그 자리는 한동안 뜨겁다
        if (this.feed(b, flaming ? 1.45 : b.mat === "tree" ? 0.5 : 0.7)) continue;
        b.state.fed = 1.5;
      }
      if (fire && b.life?.soak === "water") b.life.full = Math.max(0, b.life.full - 0.2);
      if (b.mat === "tree" && b.fix && b.left <= amount + fire) {
        this.gain(p, "gather", b.stump ? 6 : 14);
        b.stump ? this.uproot(b) : this.fell(b, fx, fz, p.id);
      } else {
        this.damage(b, amount + fire);
        if (b.gone > 0 && b.mat === "stone" && b.fix) this.gain(p, "gather", b.hp > 60 ? 10 : 4);
      }
    }
  },
  /** 받는 피해의 비율. 슬라임은 빨아들인 만큼 달라진다. */
  guardOf(this: World, b: Body) {
    const g = NATURE[b.mat].guard, f = b.life;
    // 언 것은 날이 미끄러지고 타격에 깨진다
    if (f && b.state.ice) return { slash: 0.4, pierce: 0.5, blunt: 1.7, fire: 0.8 };
    if (!f?.soak || f.full <= 0) return g;
    const o = LIQUIDS[f.soak].into.guard, k = Math.min(1, f.full);
    return { slash: g.slash + (o.slash - g.slash) * k, pierce: g.pierce + (o.pierce - g.pierce) * k, blunt: g.blunt + (o.blunt - g.blunt) * k, fire: g.fire + (o.fire - g.fire) * k };
  },
  /** 나무가 친 쪽의 반대로 쓰러진다. 쓰러지는 길에 있는 것은 깔린다. */
  fell(this: World, b: Body, dx: number, dz: number, by: number): void {
    // 타던 나무는 겉만, 다 탄 나무는 속까지 숯이다
    const coal = b.burnt ? 4 : b.state.burn > 0 ? 2 : 0, burnt = !!b.burnt;
    this.cutdown(b);
    this.events.push({ type: "felled", target: b.id, x: b.x, y: b.y, z: b.z, dx, dz, burnt });
    this.falls.push({ x: b.x, z: b.z, dx, dz, t: FALL.down, by, lying: false, coal, wood: woodOf(b.fix!.name) });
  },
  /** 밑동만 남긴다. 그대로 두면 거기서 다시 자란다. */
  cutdown(this: World, b: Body): void {
    b.tall ??= b.h;
    Object.assign(b, { stump: true, h: FALL.stump, state: calm(), left: b.hp * 0.4, until: this.day + 3 });
    for (const q of b.fix!.blocks) (q.full ??= q.hi), (q.hi = Math.min(q.hi, b.y + FALL.stump));
    if (b.fix!.thicket) b.fix!.thicket.off = true;
    this.busy.delete(b);
  },
  /** 밑동까지 캐낸다. 자리가 비고, 어린 나무가 다시 크는 데는 오래 걸린다. */
  uproot(this: World, b: Body): void {
    const coal = !!b.burnt || b.state.burn > 0;
    this.lose(b, "harvest");
    b.until = this.day + 7;
    for (const q of b.fix!.blocks) q.off = true;
    this.events.push({ type: "broke", target: b.id, x: b.x, y: b.y, z: b.z });
    this.noise(b.x, b.z);
    if (coal) this.drop("coal", b.x, b.z, b.y), this.drop("coal", b.x, b.z, b.y);
    // 뽑힌 토막은 자리를 비켜 눕는다
    else {
      const a = this.dice() * 6.28;
      this.layLog(b.x + Math.cos(a) * 1.35, b.z + Math.sin(a) * 1.35, b.y, woodOf(b.fix!.name), a);
    }
  },
  /** 누워 있던 나무가 통나무와 나뭇가지로 나뉜다. 탄 만큼은 숯이다. */
  logs(this: World, f: { x: number; z: number; dx: number; dz: number; coal: number; wood?: Wood }): void {
    this.events.push({ type: "logs", x: f.x, z: f.z, dx: f.dx, dz: f.dz, coal: f.coal });
    // 통나무는 쓰러진 자리에 그대로 눕는다
    // 벽에 걸렸으면 그 앞까지만 놓인다
    let room = 4;
    while (room > 1 && this.walls.between(f.x, f.z, f.x + f.dx * room, f.z + f.dz * room, this.walls.land(f.x, f.z) + 1.2, 0.6)) room -= 0.2;
    const step = Math.min(1.02, (room - 0.8) / 2.6);
    for (let k = 0; k < (f.coal > 3 ? 0 : f.coal ? 1 : 3); k++) this.layLog(f.x + f.dx * (0.8 + k * step), f.z + f.dz * (0.8 + k * step), this.walls.land(f.x, f.z), f.wood, yawOf(-f.dz, f.dx) + (this.dice() - 0.5) * 0.5, f.dx * 0.3, f.dz * 0.3);
    const rest: Item[] = f.coal > 3 ? ["coal", "coal", "coal", "coal"] : f.coal ? ["coal", "coal"] : ["stick", ...(this.dice() < 0.5 ? ["stick" as Item] : [])];
    rest.forEach((it, k) => this.drop(it, f.x + f.dx * Math.min(room - 0.3, 0.9 + k * 0.5), f.z + f.dz * Math.min(room - 0.3, 0.9 + k * 0.5)));
  },
  timber(this: World, f: { x: number; z: number; dx: number; dz: number; by: number; coal: number }): void {
    const land = this.walls.land(f.x, f.z), hit = (x: number, z: number, r: number) => {
      // 벽 너머로는 쓰러지지 않는다
      if (this.walls.between(f.x, f.z, x, z, land + 1.2, 0.6, r)) return false;
      const a = (x - f.x) * f.dx + (z - f.z) * f.dz;
      return a > 0.3 && a < 3.6 && Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx) < r + (a > 1.6 ? 0.8 : 0.3);
    };
    this.events.push({ type: "timber", x: f.x, z: f.z, dx: f.dx, dz: f.dz, coal: f.coal });
    // 타면서 넘어간 나무는 누운 자리에 불을 옮긴다
    if (f.coal === 2) for (const b of this.around(f.x + f.dx * 2, f.z + f.dz * 2, 3)) if (b.gone <= 0 && (b.kind === "grass" || b.mat === "leaf") && hit(b.x, b.z, b.r)) this.kindle(b);
    this.noise(f.x, f.z);
    for (const b of [...this.solid, ...this.around(f.x + f.dx * 2, f.z + f.dz * 2, 3)]) if (b.gone <= 0 && !b.by && b.hp < 1e6 && b.mat !== "stone" && b.mat !== "tree" && b.kind !== "log" && b.r < 1 && b.y < land + 2 && hit(b.x, b.z, b.r)) b.kind === "grass" || b.mat === "leaf" ? b.state.burn <= 0 && this.lose(b, "cut") : (this.damage(b, 40), b.gone <= 0 && !b.fixed && !b.life && Math.abs(b.y - land) < 1 && this.kick(b, (b.x - f.x) * f.dz - (b.z - f.z) * f.dx > 0 ? f.dz : -f.dz, (b.x - f.x) * f.dz - (b.z - f.z) * f.dx > 0 ? -f.dx : f.dx, Math.min(3, 60 / b.mass), 0));
    for (const p of this.players) if (Math.abs(p.y - land) < 1.2 && hit(p.x, p.z, 0.2)) this.wound(p, 25, f.x, f.z);
  },
  /** 날 끝이 지나는 곧은 길에 코어가 있는가. 퍼져 있을 때는 코어가 커져 맞히기 쉽다. */
  pierced(this: World, p: Player, m: Blow, b: Body): boolean {
    if (!familyOf(b).core) return false;
    const f = b.life!, x = b.x + f.cx - p.x, z = b.z + f.cz - p.z, wide = f.mood === "splat" ? 0.36 : f.mood === "stun" ? 0.28 : 0.19;
    if (m.plunge) return Math.hypot(x, z) < wide + 0.22;
    const [fx, fz] = dirOf(p.yaw), along = x * fx + z * fz;
    return along > 0 && along < m.reach + 0.2 && Math.abs(x * fz - z * fx) < wide;
  },
  /** 그쪽으로 밀치면 밀리는 것들. */
  shoved(this: World, p: Player, yaw: number): Body[] {
    const q = RULES.shove;
    return this.solid.filter((b) => {
      if (b.gone > 0 || b.by || b.kind === "campfire" || Math.abs(b.y - p.y) > 1) return false;
      const [bx, bz] = spine(b, p.x, p.z), dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz);
      return d <= q.reach + b.r && (d <= b.r || Math.abs(turnTo(yaw, yawOf(dx, dz))) <= q.arc / 2 + Math.asin(Math.min(1, b.r / d))) && this.within(p, bx, bz, b.r, b.y);
    });
  },
  /** 밀치면 지나갈 길. 실제로 움직이는 셈을 그림자에게 시켜 보므로 벽과 다른 물건에 막히는 것까지 맞는다. */
  foresee(this: World, p: Player, b: Body, yaw: number): [number, number, number][] {
    if (b.fixed) return [];
    const none = () => {}, twin = (o: Body): Body => ({ ...o, state: { ...o.state }, fill: o.fill && { ...o.fill } }), me = twin(b), w = Object.create(this) as World;
    Object.assign(w, { events: [], players: [], solid: this.solid.filter((o) => o !== b && !o.by && Math.hypot(o.x - b.x, o.z - b.z) < 6).map(twin).concat(me) });
    for (const k of ["slamInto", "trample", "crash", "damage", "burst", "spill", "feed", "noise", "age", "shatter", "stagger", "sinkHole", "plop"] as const) (w as unknown as Record<string, unknown>)[k] = none;
    const [fx, fz] = dirOf(yaw), path: [number, number, number][] = [[b.x, b.y, b.z]];
    w.kick(me, fx, fz, Math.sqrt(2 * RULES.drag * shoveFar(p.stats.str * perk(p, "fling"), b.mass + this.topload(b))), p.id);
    for (let n = 0; n < 240 && (n < 2 || Math.hypot(me.vx, me.vz) > 0.05 || me.vy); n++) w.drift(me), n % 4 === 3 && path.push([me.x, me.y, me.z]);
    return path.push([me.x, me.y, me.z]), path;
  },
  push(this: World, p: Player): void {
    const q = RULES.shove, [fx, fz] = dirOf(p.yaw);
    for (const b of this.shoved(p, p.yaw)) {
      if (p.struck.includes(b.id)) continue;
      p.struck.push(b.id);
      if (b.gem) this.burst(b, p.id);
      p.still = b.still = 0.04;
      this.events.push({ type: "bump", target: b.id, power: 8, x: b.x - fx * b.r, y: b.y + 0.6, z: b.z - fz * b.r });
      if (b.life) this.stagger(b, 0.6, p);
      if (b.fixed) (b.wx += fx * 9), (b.wz += fz * 9);
      else this.kick(b, fx, fz, Math.sqrt(2 * RULES.drag * shoveFar(p.stats.str * perk(p, "fling"), b.mass + this.topload(b))), p.id);
    }
    // 친구는 다치지 않고 한 걸음쯤 밀려난다
    for (const o of this.players) {
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      if (o === p || o.down || o.bed || o.sit || p.struck.includes(-o.id) || d > q.reach + RULES.radius || Math.abs(o.y - p.y) > 1 || Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > q.arc / 2 || !this.within(p, o.x, o.z, RULES.radius)) continue;
      p.struck.push(-o.id);
      if (o.act === "none" || o.act === "heat") {
        // 얼음 위에서는 살살 밀어도 미끄러진다
        const v = this.slippery(o.x, o.z, o.y) ? 4 : 18;
        this.end(o), (o.gx = fx * v), (o.gz = fz * v);
      }
    }
    // 나무를 흔들면 열매가 떨어진다
    for (const b of this.around(p.x, p.z, 1)) if (b.mat === "tree" && b.gone <= 0 && !p.struck.includes(b.id) && Math.hypot(b.x - p.x, b.z - p.z) < q.reach + b.r) {
      p.struck.push(b.id);
      this.shake(b, fx, fz, p.y);
    }
  },
  /** 나무가 흔들려 마른 나뭇가지가 떨어진다. 열매는 심은 나무에서만 난다. */
  shake(this: World, b: Body, fx: number, fz: number, y: number): void {
    this.events.push({ type: "knock", target: b.id, x: b.x - fx * b.r, y, z: b.z - fz * b.r });
    if ((b.cool ?? 0) > this.n * TICK || b.state.burn > 0 || b.burnt || b.stump) return;
    b.cool = this.n * TICK + 60;
    this.drop("stick", b.x - fx * 0.7, b.z - fz * 0.7, 1.4);
  },
  damage(this: World, b: Body, n: number): void {
    if (KEPT.has(nameOf(b))) return;
    // 맞으면 잠이 깬다
    if (b.life?.nap) b.life.nap = 0;
    // 저주에 걸렸으면 무엇에 맞든 더 아프다. 막 알린 숫자에도 더한다
    if (b.life && hexed(this, b)) {
      const more = Math.max(1, Math.round(n * (SORE - 1))), e = [...this.events].reverse().find((q) => (q.type === "hit" || q.type === "scorch") && q.target === b.id);
      if (e && "amount" in e) e.amount += more;
      n += more;
    }
    if ((b.left -= n) <= 0) b.life ? this.slay(b) : b.state.burn <= 0 ? this.lose(b, "broke") : b.fill?.liquid === "oil" && b.fill.kg > 1 ? this.blast(b) : this.lose(b, "ash");
    else if (b.life?.raid) this.rattle(b, n);
  },
  /** 사람이 다친다. 구르는 가운데와 막 다친 뒤에는 다치지 않는다. */
  /** 다친다. blow면 막아 낼 수 있는 타격이다 (몬스터가 덮치거나 던진 것에 맞을 때). */
  wound(this: World, p: Player, n: number, x: number, z: number, blow = false, push = 1): void {
    if (safe(p) || p.mercy > 0 || p.down) return;
    const g = blow && p.act === "blow" ? p.move?.guard : undefined;
    if (g && p.t >= g[0] && p.t <= g[1] && !p.struck.includes(-9)) {
      // 막아 내고, 그쪽으로 돌아서며 바로 되받아친다
      p.struck.push(-9), (p.t = p.move!.from - TICK * 3), (p.mercy = 0.5);
      if (Math.hypot(x - p.x, z - p.z) > 0.05) (p.yaw = yawOf(x - p.x, z - p.z)), ([p.dx, p.dz] = dirOf(p.yaw));
      return void this.events.push({ type: "parry", who: p.id, x, z });
    }
    if (blow && p.act === "guard" && this.facing(p, x, z) && (n = this.bear(p, n, x, z)) <= 0) return;
    n = Math.max(1, Math.round(n * this.guarded(p)));
    p.health -= n;
    p.hurtT = 0;
    p.mercy = RULES.hurt.mercy;
    const l = Math.hypot(p.x - x, p.z - z) || 1;
    if (p.hold >= 0) {
      const b = this.bodies[p.hold];
      this.free(p, b);
      (b.thrower = p.id), (b.fly = 0.4);
    }
    // 큰 도끼처럼 무거운 것은 휘두르는 동안 맞아도 끝까지 휘두른다
    if (p.act === "blow" && p.t < p.move!.free && p.weapon.breed && BREEDS[p.weapon.breed].poise) return void this.events.push({ type: "hurt", who: p.id, amount: n });
    this.begin(p, "hurt");
    // 무겁고 빠른 것에 맞을수록 멀리 밀린다
    (p.dx = ((p.x - x) / l) * push), (p.dz = ((p.z - z) / l) * push);
    this.events.push({ type: "hurt", who: p.id, amount: n });
  },
};
