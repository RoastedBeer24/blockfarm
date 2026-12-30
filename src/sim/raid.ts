// 농장에 들어온 걷는 동물의 행동: 먹을 것을 찾아가고, 울타리를 넘거나 부수고, 겁먹으면 달아나고, 몰리면 덤빈다. World에 붙는 함수들이다.
import { become, type CreatureDef } from "./creatures";
import { type Body, dirOf, type Life, type Player, spine, TICK, turnTo, yawOf } from "./types";
import { type Goal, type Guest, LINGER } from "./visits";
import type { World } from "./world";

/** 덤비는 방법: 알아채는 거리, 예고하는 시간, 내닫는 시간과 빠르기, 피해. */
const TEMPER: Partial<Record<Guest, { near: number; warn: number; dash: number; pace: number; hurt: number }>> = { boar: { near: 2.3, warn: 0.75, dash: 0.95, pace: 7.4, hurt: 14 }, bear: { near: 3.7, warn: 1.35, dash: 0.62, pace: 7.2, hurt: 34 } };
/** 이만큼 놀라면 아주 돌아간다. */
const ENOUGH = 4;
/** 먹을 것에 이만큼 다가가면 닿는다. 곰은 몸이 커서 상자나 나무에 더 붙지 못한다. */
export const reachOf = (kind: Guest, q: Goal): number => (q.what === "loot" ? 0.7 : kind === "bear" ? 1.6 : 0.95);
/** 한 입에 걸리는 시간. */
const BITE: Record<Guest, number> = { crow: 6, gorani: 4, boar: 5, bear: 3.5 };
export const raid = {
  /** 몸의 가운데 줄에서 사람까지의 거리. */
  beside(b: Body, p: Player): number { const [x, z] = spine(b, p.x, p.z); return Math.hypot(p.x - x, p.z - z); },
  /** 한 번에 뛰어 옮긴다: 담의 틈을 넘거나 울타리를 뛰어넘을 때. 그동안은 부딪히지 않는다. */
  vault(this: World, b: Body, f: Life, x: number, z: number, time = 0.6): void {
    (f.leap = [b.x, b.z, x, z]), (f.yaw = yawOf(x - b.x, z - b.z)), become(f, "vault", time);
    b.vx = b.vz = b.vy = 0;
    this.events.push({ type: "vault", target: b.id });
  },
  raiding(this: World, b: Body, f: Life, c: CreatureDef): void {
    const r = f.raid!, kind = b.kind as Guest, burning = b.state.burn > 0, temper = TEMPER[kind], gap = this.gaps[r.gap];
    if (f.mood === "vault") {
      const k = Math.min(1, f.t / f.wait), [x0, z0, x1, z1] = f.leap!;
      (b.x = x0 + (x1 - x0) * k), (b.z = z0 + (z1 - z0) * k), (b.y = Math.sin(k * Math.PI) * 1.15);
      if (k < 1) return;
      b.y = 0;
      // 바깥으로 넘었으면 숲으로 사라진다
      if (r.leave && gap && (b.x - gap.x) * gap.dx + (b.z - gap.z) * gap.dz > 2) return void ((b.gone = 1e9), this.events.push({ type: "left", target: b.id, kind }));
      return become(f, "idle", 0.25);
    }
    if (f.mood === "down") return void (f.t >= f.wait && ((r.leave = true), this.rouse(b, f)));
    if (f.mood === "stun") return void (f.t >= f.wait && become(f, "idle", 0.2));
    if (b.y > this.under(b.x, b.z, b.y, b) + 0.03 || b.hurled) return;
    r.t -= TICK;
    if (r.t <= 0 || (temper && b.left < b.hp / 3)) r.leave = true;
    if (kind === "gorani" && this.dark && (this.n + b.id * 37) % 1000 === 0) this.events.push({ type: "cry", target: b.id, kind });
    r.angry = Math.max(0, (r.angry ?? 0) - TICK);
    // ---- 덤비기: 예고한 다음 내닫는다
    if (f.mood === "warn") {
      const p = this.players.find((q) => q.id === f.prey);
      if (p && f.t < f.wait - 0.25) f.yaw += turnTo(f.yaw, yawOf(p.x - b.x, p.z - b.z)) * 0.2;
      if (f.t < f.wait) return;
      // 곰은 물러서면 봐준다
      if (!p || p.down || p.bed || (kind === "bear" && !r.angry && Math.hypot(p.x - b.x, p.z - b.z) > temper!.near)) return (f.cool = 1.5), become(f, "idle", 0.4);
      return become(f, "charge"), void this.events.push({ type: "charge", target: b.id });
    }
    if (f.mood === "charge") {
      const [dx, dz] = dirOf(f.yaw), gone = Math.hypot(b.x - (f.lx ?? b.x), b.z - (f.lz ?? b.z)) / TICK;
      (f.lx = b.x), (f.lz = b.z);
      // 곰은 앞발이 내려오는 동안에만 닿고, 찍은 다음에는 제자리에 선다
      const slam = kind === "bear", hit = (!slam || (f.t > 0.24 && f.t < 0.44)) && this.players.find((p) => !p.down && !p.bed && Math.abs(p.y - b.y) < 0.9 && this.beside(b, p) < b.r + 0.55 && Math.abs(turnTo(f.yaw, yawOf(p.x - b.x, p.z - b.z))) < 1.1);
      if (hit) return this.wound(hit, temper!.hurt, b.x, b.z, true, 1.7), (b.vx *= 0.2), (b.vz *= 0.2), (f.cool = slam ? 1.9 : 2.6), become(f, "idle", 0.7);
      // 나무나 벽을 들이받으면 잠깐 어지럽다
      if (!slam && f.t > 0.2 && gone < 1.2) return this.events.push({ type: "bump", target: b.id, power: 8, x: b.x, y: b.y, z: b.z }), (f.cool = 2.6), become(f, "stun", 1.3);
      if (f.t > temper!.dash) return (f.cool = slam ? 1.9 : 2.6), become(f, "idle", slam ? 0.9 : 0.6);
      if (slam && (f.t > 0.34 || this.players.some((p) => !p.down && this.beside(b, p) < b.r + 0.4))) return void ((b.vx *= 0.6), (b.vz *= 0.6));
      const k = temper!.pace + 0.3;
      return void ((b.vx = dx * k), (b.vz = dz * k), (b.thrower = 0));
    }
    // ---- 겁
    f.shy = Math.max(0, (f.shy ?? 0) - TICK);
    const fire = this.flames.find((q) => q.id !== b.id && q.r > 0.12 && Math.hypot(q.x - b.x, q.z - b.z) < q.r + 2 && !this.walls.between(b.x, b.z, q.x, q.z, b.y + 0.6)), [who, near] = this.notice(b, f, c);
    if (burning) r.leave = true;
    if (f.mood !== "run" && f.mood !== "stare" && f.cool <= 0) {
      if (fire) return this.spook(b, f, fire.x, fire.z);
      if (temper && who && (near < temper.near || r.angry > 0) && !r.leave) return (f.prey = who.id), (f.path = []), become(f, "warn", temper.warn), void this.events.push({ type: "warn", target: b.id, kind });
      if (!temper && f.shy > 0) return this.spook(b, f, f.tx, f.tz);
      // 고라니는 사람을 보면 먼저 멈춰 서서 빤히 본다
      if (!temper && who && near < 4.5) return (f.prey = who.id), (f.path = []), become(f, "stare", 0.8 + this.dice() * 0.9);
    }
    if (f.mood === "stare") {
      const p = this.players.find((q) => q.id === f.prey);
      if (p) f.yaw += turnTo(f.yaw, yawOf(p.x - b.x, p.z - b.z)) * 0.25;
      if (f.t < f.wait && f.shy <= 0) return;
      // 그러다 아무 쪽으로나 튀어 나간다. 셋에 하나는 사람 쪽이다
      const a = p && this.dice() < 0.33 ? yawOf(p.x - b.x, p.z - b.z) + Math.PI : this.dice() * 6.28, [dx, dz] = dirOf(a);
      return this.spook(b, f, b.x + dx * 1.5, b.z + dz * 1.5);
    }
    if (f.mood === "run" && kind === "gorani") this.barge(b, f);
    // ---- 먹기
    if (f.mood === "eat") {
      const q = r.goal!, l = q.what === "loot" ? this.loot.find((o) => o.id === q.id) : undefined, live = q.what === "loot" ? !!l : this.bodies[q.id].gone <= 0;
      if (!live) return (r.goal = undefined), become(f, "idle", 0.3);
      f.yaw += turnTo(f.yaw, yawOf(q.x - b.x, q.z - b.z)) * 0.15;
      if ((this.n + b.id) % 50 === 0) this.events.push({ type: "munch", target: b.id, kind });
      if (f.t < f.wait) return;
      if (this.devour(kind, q, b.id) && !(kind === "bear" && q.what === "plot")) r.full--;
      r.goal = undefined;
      // 배가 차면 조금 더 어슬렁거리다 돌아간다
      if (r.full <= 0) (r.sated = true), (r.t = Math.min(r.t, LINGER));
      return become(f, "idle", 0.5);
    }
    if (f.mood === "ram") {
      const t = this.bodies[f.block ?? -1];
      if (!t || t.gone > 0) return become(f, "idle", 0.1);
      if (f.t < f.wait) return;
      this.events.push({ type: "bump", target: t.id, power: 9, x: t.x, y: 0.4, z: t.z });
      this.damage(t, kind === "bear" ? 40 : 12);
      return t.gone > 0 ? become(f, "idle", 0.1) : become(f, "ram", 0.75);
    }
    if (f.mood === "idle" && f.t >= f.wait && this.thinks()) this.scheme(b, f, kind);
    if (f.mood === "walk" || f.mood === "run") {
      // 돌아가던 길에 틈에 닿았으면 달리던 채로 넘는다
      if (r.leave && gap && Math.hypot(b.x - gap.x, b.z - gap.z) < 1.1) return this.vault(b, f, gap.x + gap.dx * 3.4, gap.z + gap.dz * 3.4, 0.9);
      // 앞을 막은 울타리: 고라니는 뛰어넘고, 멧돼지와 곰은 들이받는다
      const to = f.path?.[0], wall = to && this.fenceAhead(b, to[0], to[1]);
      if (wall) return this.breach(b, f, kind, wall, to!);
      // 크게 다친 것은 절뚝거려 따라잡을 수 있다
      this.stride(b, f, c, (burning || !!r.leave ? 1.35 : 1.25) * (b.left < b.hp / 3 ? 0.62 : 1));
      // 걸은 자리에 발자국이 남는다
      if (Math.hypot(b.x - (f.px ?? 0), b.z - (f.pz ?? 0)) > 1.1) this.mark(b.x, b.z, f.yaw, kind), (f.px = b.x), (f.pz = b.z);
    }
  },
  /** 다음 할 일을 정한다: 먹을 것을 찾거나, 돌아간다. */
  scheme(this: World, b: Body, f: Life, kind: Guest): void {
    const r = f.raid!, gap = this.gaps[r.gap], go = (way: [number, number][]) => ((f.path = way), (f.stuck = 0), become(f, r.leave ? "run" : "walk"));
    if (!r.leave) {
      if (!r.sated) for (const q of this.lures(kind, b.x, b.z).slice(0, 3)) {
        if (this.solid.some((o) => o !== b && o.life?.raid?.goal?.id === q.id && o.gone <= 0)) continue;
        const reach = reachOf(kind, q);
        if (Math.hypot(q.x - b.x, q.z - b.z) < reach + 0.15) return (r.goal = q), become(f, "eat", BITE[kind]);
        const way = this.trespass(kind, () => this.route(b, q.x, q.z, reach, 5000, 70));
        if (way) return go(way);
      }
      // 먹을 만한 것이 없으면 밭 쪽으로 한 번 가 보고, 그다음에는 풀을 뜯으며 돌아다닌다
      if (!r.looked && gap) {
        r.looked = true;
        const d = Math.hypot(r.hx! - b.x, r.hz! - b.z) || 1, k = Math.max(0, d - 4.5) / d, way = k > 0 && this.trespass(kind, () => this.route(b, b.x + (r.hx! - b.x) * k, b.z + (r.hz! - b.z) * k, 1.5, 5000, 70));
        if (way) return go(way);
      }
      if (f.wait < 1.2) return become(f, "idle", 2.5 + this.dice() * 4);
      for (let i = 0; i < 3; i++) { const at = this.haunt(kind, (b.x + r.hx!) / 2, (b.z + r.hz!) / 2, 9), way = at && this.route(b, at[0], at[1], 1.2, 1500, 16); if (way) return go(way); }
      return become(f, "idle", 2 + this.dice() * 2);
    }
    if (!gap) return void (b.gone = 1e9);
    if (Math.hypot(b.x - gap.x, b.z - gap.z) < 1.3) return this.vault(b, f, gap.x + gap.dx * 3.4, gap.z + gap.dz * 3.4, 0.9);
    const way = this.trespass(kind, () => this.route(b, gap.x, gap.z, 0.9, 5000, 70));
    if (way) return go(way);
    // 갇혔으면 한참 뒤 아무도 안 볼 때 사라진다
    if (r.t < -40 && !this.players.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < 16)) b.gone = 1e9;
    become(f, "idle", 1);
  },
  /** 놀라 달아난다. 거듭 놀라면 아주 돌아간다. */
  spook(this: World, b: Body, f: Life, x: number, z: number): void {
    const r = f.raid!;
    (r.goal = undefined), (f.tx = x), (f.tz = z), (f.shy = 0), (f.cool = 0.9);
    if (++r.scares >= ENOUGH) r.leave = true;
    const way = this.trespass(b.kind as Guest, () => this.refuge(b, x, z, 6));
    this.events.push({ type: "spook", target: b.id, kind: b.kind as Guest });
    way.length ? ((f.path = way), (f.stuck = 0), become(f, "run")) : become(f, "idle", 0.3);
  },
  /** 내닫다가 사람과 부딪히면 밀치고 간다. 다치게 하지는 않는다. */
  barge(this: World, b: Body, f: Life): void {
    const v = Math.hypot(b.vx, b.vz);
    if (v < 2.5 || f.cool > 0.55) return;
    const p: Player | undefined = this.players.find((q) => !q.down && Math.abs(q.y - b.y) < 0.8 && this.beside(b, q) < b.r + 0.5);
    if (!p) return;
    (p.gx += (b.vx / v) * 9), (p.gz += (b.vz / v) * 9), (f.cool = 1.4);
    this.events.push({ type: "barge", target: b.id, who: p.id });
  },
  /** 가는 쪽을 막고 있는 울타리. */
  fenceAhead(this: World, b: Body, x: number, z: number): Body | null {
    const l = Math.hypot(x - b.x, z - b.z) || 1, ux = (x - b.x) / l, uz = (z - b.z) / l;
    for (const d of [0.35, 0.7]) {
      if (d > l + 0.3) break;
      const px = b.x + ux * d, pz = b.z + uz * d;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const t = this.tileAt(px + i * 0.3, pz + j * 0.3);
        if (t && ["rail", "gate", "dike"].includes(t.fix!.name) && t.fix!.blocks.some((q) => !q.off) && (t.x - b.x) * ux + (t.z - b.z) * uz > 0) { const [sx, sz] = this.walls.settle(px, pz, b.r, b.y, b.h); if (Math.hypot(sx - px, sz - pz) > 0.03) return t; }
      }
    }
    return null;
  },
  breach(this: World, b: Body, f: Life, kind: Guest, t: Body, to: [number, number]): void {
    const wood = t.fix!.name !== "dike";
    if (kind === "boar" || (kind === "bear" && wood)) return (f.block = t.id), (f.yaw = yawOf(t.x - b.x, t.z - b.z)), (b.vx = b.vz = 0), become(f, "ram", 0.6);
    // 울타리 너머의 설 수 있는 자리
    const l = Math.hypot(to[0] - b.x, to[1] - b.z) || 1, ux = (to[0] - b.x) / l, uz = (to[1] - b.z) / l, free = this.passable(b);
    for (const d of [1.3, 1.6, 2, 2.5, 3, 3.5]) if (free(b.x + ux * d, b.z + uz * d)) {
      const x = b.x + ux * d, z = b.z + uz * d;
      while (f.path!.length > 1 && Math.hypot(f.path![0][0] - b.x, f.path![0][1] - b.z) < d) f.path!.shift();
      return this.vault(b, f, x, z, kind === "bear" ? 1.1 : 0.55);
    }
    (f.path = []), become(f, "idle", 0.6);
  },
};
