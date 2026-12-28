// 게임의 계산. 화면, 시계, 난수를 쓰지 않는다. 같은 입력이면 언제나 같은 결과가 나온다.
// 나중에 방장의 기기가 이것을 돌리고 결과만 나눈다.
import { Walls, type Block } from "./shape";
import { type Guard, type Hurt, LONGSWORD, STRAW, type Weapon } from "./weapons";

/** 한 번 계산하는 시간. */
export const TICK = 1 / 60;
export const RULES = {
  walk: 3.1, run: 5.2, radius: 0.3,
  stamina: 100, regen: 35, rest: 0.6, tired: 1, runCost: 9,
  roll: { time: 0.46, far: 3, cost: 18, safe: [0.04, 0.29] as const, free: 0.4 },
  /** 미리 누른 것을 기억하는 시간, 연격이 이어지는 틈. */
  buffer: 0.22, chain: 0.45,
  grow: 40,
};
/** 한 틱의 입력. 방향은 세계 좌표다. */
export interface Input { mx: number; mz: number; run: boolean; use: boolean; roll: boolean; /** 겨눈 방향. 없으면 저절로 겨눈다. */ aim: number | null }
export const IDLE: Input = { mx: 0, mz: 0, run: false, use: false, roll: false, aim: null };
export type Act = "none" | "blow" | "roll";

export interface Player {
  id: number; x: number; z: number; yaw: number;
  /** 실제로 움직인 빠르기. */
  speed: number;
  act: Act; t: number; blow: number; weapon: Weapon;
  /** 맞는 순간의 멈춤. */
  still: number;
  health: number; stamina: number; rest: number; tired: number;
  combo: number; comboT: number; wantUse: number; wantRoll: number;
  dx: number; dz: number; struck: number[];
}
export interface Target {
  id: number; kind: "dummy" | "grass"; x: number; z: number; r: number; guard: Guard;
  /** 밀려 기운 정도와 그 빠르기 (훈련용 허수아비는 되돌아온다). */
  tx: number; tz: number; vx: number; vz: number; still: number;
  /** 베인 풀이 다시 자랄 때까지. 0이면 서 있다. */
  gone: number;
}
export type Happening =
  | { type: "swing"; who: number; blow: number; yaw: number }
  | { type: "roll"; who: number }
  | { type: "hit"; who: number; target: number; kind: Hurt; precise: boolean; amount: number; x: number; z: number; dx: number; dz: number }
  | { type: "cut"; target: number; x: number; z: number }
  | { type: "grow"; target: number }
  | { type: "spent"; who: number };

/** 방향과 각도: 모델은 -Z를 보므로 yaw가 0이면 -Z를 본다. */
export const dirOf = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const turnTo = (a: number, b: number): number => ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;

export class World {
  players: Player[] = [];
  targets: Target[] = [];
  events: Happening[] = [];
  private walls: Walls;

  constructor(map: { w: number; h: number; high: (x: number, z: number) => boolean; blocks: Block[] }) {
    // 사람의 몸 높이에 걸리는 것만 막는다. 나무의 잎이나 처마 밑은 지나다닌다
    this.walls = new Walls(map.blocks.filter((b) => b.lo < 0.9 && b.hi > 0.2), map.w, map.h, map.high);
  }
  join(id: number, x: number, z: number): Player {
    const p: Player = {
      id, x, z, yaw: Math.PI, speed: 0, act: "none", t: 0, blow: 0, weapon: LONGSWORD, still: 0, health: 100, stamina: RULES.stamina, rest: 0, tired: 0,
      combo: 0, comboT: 0, wantUse: 0, wantRoll: 0, dx: 0, dz: 0, struck: [],
    };
    this.players.push(p);
    return p;
  }
  addDummy(x: number, z: number): Target {
    return this.add("dummy", x, z, 0.36);
  }
  addGrass(x: number, z: number, r = 0.2): Target {
    return this.add("grass", x, z, r);
  }
  private add(kind: Target["kind"], x: number, z: number, r: number): Target {
    const t: Target = { id: this.targets.length, kind, x, z, r, guard: STRAW, tx: 0, tz: 0, vx: 0, vz: 0, still: 0, gone: 0 };
    this.targets.push(t);
    return t;
  }

  tick(inputs: Map<number, Input>): void {
    this.events = [];
    for (const p of this.players) this.step(p, inputs.get(p.id) ?? IDLE);
    for (const t of this.targets) this.rock(t);
  }

  private step(p: Player, i: Input): void {
    // 누른 것은 멈춘 동안에도 기억한다
    p.wantUse = i.use ? RULES.buffer : Math.max(0, p.wantUse - TICK);
    p.wantRoll = i.roll ? RULES.buffer : Math.max(0, p.wantRoll - TICK);
    if (p.still > 0) return void (p.still -= TICK);
    p.t += TICK;
    p.comboT = Math.max(0, p.comboT - TICK);
    p.tired = Math.max(0, p.tired - TICK);
    const wish = Math.min(1, Math.hypot(i.mx, i.mz)), wx = wish > 0.05 ? i.mx / Math.max(1, Math.hypot(i.mx, i.mz)) : 0, wz = wish > 0.05 ? i.mz / Math.max(1, Math.hypot(i.mx, i.mz)) : 0;

    const b = p.act === "blow" ? p.weapon.blows[p.blow] : null;
    if (b && p.t >= b.time) this.end(p);
    else if (p.act === "roll" && p.t >= RULES.roll.time) this.end(p);
    const free = p.act === "none" || (b !== null && p.t >= b.free) || (p.act === "roll" && p.t >= RULES.roll.free);
    // 구르기는 휘두르기 전의 준비 동작도 끊을 수 있다
    const early = b !== null && p.t < b.from;
    if (p.wantRoll > 0 && (free || early) && this.spend(p, RULES.roll.cost)) {
      p.wantRoll = p.wantUse = 0;
      p.act = "roll";
      p.t = 0;
      p.combo = 0;
      [p.dx, p.dz] = wish > 0.05 ? [wx / Math.hypot(wx, wz), wz / Math.hypot(wx, wz)] : dirOf(p.yaw);
      p.yaw = yawOf(p.dx, p.dz);
      this.events.push({ type: "roll", who: p.id });
    } else if (p.wantUse > 0 && free) {
      const n = p.comboT > 0 || p.act === "blow" ? p.combo : 0, next = p.weapon.blows[n];
      if (this.spend(p, next.cost)) {
        p.wantUse = 0;
        p.act = "blow";
        p.t = 0;
        p.blow = n;
        p.combo = (n + 1) % p.weapon.blows.length;
        p.struck = [];
        p.yaw = i.aim ?? this.lean(p, wish > 0.05 ? yawOf(wx, wz) : p.yaw, next.reach);
        [p.dx, p.dz] = dirOf(p.yaw);
        this.events.push({ type: "swing", who: p.id, blow: n, yaw: p.yaw });
      }
    }

    let vx = 0, vz = 0;
    if (p.act === "roll") {
      // 처음에 빠르고 끝에 느리다. 다 더하면 far
      const k = p.t / RULES.roll.time, v = (RULES.roll.far / RULES.roll.time) * 1.5 * (1 - k * k);
      (vx = p.dx * v), (vz = p.dz * v);
    } else if (p.act === "blow") {
      const q = p.weapon.blows[p.blow], go = p.t < q.to ? q.step / q.to : 0;
      (vx = p.dx * go + wx * 0.5), (vz = p.dz * go + wz * 0.5);
      if (p.t >= q.from && p.t < q.to + TICK) this.reach(p);
    } else {
      const run = i.run && wish > 0.6 && p.tired <= 0 && p.stamina > 0, v = run ? RULES.run : RULES.walk;
      if (run) this.drain(p, RULES.runCost * TICK);
      (vx = wx * v), (vz = wz * v);
      if (wish > 0.05) p.yaw += turnTo(p.yaw, yawOf(wx, wz)) * Math.min(1, TICK * 16);
    }
    const ox = p.x, oz = p.z;
    [p.x, p.z] = this.walls.settle(p.x + vx * TICK, p.z + vz * TICK, RULES.radius);
    for (const t of this.targets) {
      if (t.kind !== "dummy") continue;
      const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), r = RULES.radius + 0.26;
      if (d < r && d > 1e-6) [p.x, p.z] = this.walls.settle(t.x + (dx / d) * r, t.z + (dz / d) * r, RULES.radius);
    }
    p.speed = Math.hypot(p.x - ox, p.z - oz) / TICK;
    p.rest = Math.max(0, p.rest - TICK);
    if (p.rest <= 0) p.stamina = Math.min(RULES.stamina, p.stamina + RULES.regen * TICK);
  }
  private end(p: Player): void {
    if (p.act === "blow") p.comboT = p.combo ? RULES.chain : 0;
    p.act = "none";
    p.t = 0;
  }
  /** 스태미나가 조금이라도 남아 있으면 쓸 수 있다. 바닥나면 잠깐 지친다. */
  private spend(p: Player, cost: number): boolean {
    if (p.tired > 0 || p.stamina <= 0) return false;
    this.drain(p, cost);
    return true;
  }
  private drain(p: Player, cost: number): void {
    p.stamina -= cost;
    p.rest = RULES.rest;
    if (p.stamina > 0) return;
    p.stamina = 0;
    p.tired = RULES.tired;
    this.events.push({ type: "spent", who: p.id });
  }
  /** 겨눈 곳이 없을 때(터치): 보는 쪽 가까이에 있는 적에게 살짝 붙는다. */
  private lean(p: Player, yaw: number, reach: number): number {
    let best = yaw, score = Infinity;
    for (const t of this.targets) {
      if (t.kind === "grass") continue;
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), a = Math.abs(turnTo(yaw, yawOf(dx, dz)));
      if (d > reach + 1 || a > 1.3) continue;
      if (d + a < score) (score = d + a), (best = yawOf(dx, dz));
    }
    return best;
  }
  private reach(p: Player): void {
    const b = p.weapon.blows[p.blow], [fx, fz] = dirOf(p.yaw);
    for (const t of this.targets) {
      if (t.gone > 0 || p.struck.includes(t.id)) continue;
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
      if (d > b.reach + t.r) continue;
      // 가까울수록 몸집만큼 각도가 넉넉하다
      if (d > t.r && Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > b.arc / 2 + Math.asin(Math.min(1, t.r / d))) continue;
      p.struck.push(t.id);
      if (t.kind === "grass") {
        t.gone = RULES.grow;
        this.events.push({ type: "cut", target: t.id, x: t.x, z: t.z });
        continue;
      }
      const amount = Math.max(1, Math.round(b.power * t.guard[b.kind]));
      p.still = t.still = b.stop;
      const nx = d > 0.01 ? dx / d : fx, nz = d > 0.01 ? dz / d : fz;
      t.vx += (nx * 0.6 + fx * 0.4) * b.push * 7;
      t.vz += (nz * 0.6 + fz * 0.4) * b.push * 7;
      this.events.push({ type: "hit", who: p.id, target: t.id, kind: b.kind, precise: !!b.precise, amount, x: t.x - nx * t.r, z: t.z - nz * t.r, dx: nx, dz: nz });
    }
  }
  /** 허수아비는 용수철처럼 기울었다 돌아오고, 풀은 다시 자란다. */
  private rock(t: Target): void {
    if (t.gone > 0) {
      t.gone = Math.max(0, t.gone - TICK);
      if (t.gone === 0) this.events.push({ type: "grow", target: t.id });
      return;
    }
    if (t.kind !== "dummy") return;
    if (t.still > 0) return void (t.still -= TICK);
    t.vx += (-t.tx * 190 - t.vx * 7) * TICK;
    t.vz += (-t.tz * 190 - t.vz * 7) * TICK;
    t.tx += t.vx * TICK;
    t.tz += t.vz * TICK;
  }
}
/** 지금 구르며 피하고 있는가. */
export const safe = (p: Player): boolean => p.act === "roll" && p.t >= RULES.roll.safe[0] && p.t < RULES.roll.safe[1];
