// 게임의 계산. 화면, 시계, 난수를 쓰지 않는다. 같은 입력이면 언제나 같은 결과가 나온다.
// 나중에 방장의 기기가 이것을 돌리고 결과만 나눈다.
import { calm, canLift, type Change, flightTime, HOT_EDGE, impact, type Matter, NATURE, pass, shoveFar, soak, type State, THROW, throwFar, warm } from "./matter";
import { type Block, Walls } from "./shape";
import { type Blow, CRIT, type Hurt, LONGSWORD, type Weapon } from "./weapons";

/** 한 번 계산하는 시간. */
export const TICK = 1 / 60;
export const RULES = {
  walk: 3.1, run: 5.2,
  /** 몸통의 굵기, 머리의 굵기, 키. */
  radius: 0.3, head: 0.43, tall: 1.88,
  stamina: 100, regen: 35, rest: 0.6, tired: 1,
  roll: { time: 0.5, far: 3, cost: 18, safe: [0.04, 0.29] as const, free: 0.44 },
  /** 뛰는 힘과 끌어내리는 힘. 1.15칸쯤 뛰어오르고 0.62초쯤 떠 있다. */
  jump: { up: 7.4, gravity: 23.8, cost: 10 },
  shove: { time: 0.5, from: 0.17, to: 0.25, free: 0.38, cost: 12, reach: 1.15, arc: 1.7 },
  throw: { time: 0.46, at: 0.17, free: 0.38 },
  /** 불에 검을 댈 수 있는 거리. */
  heatReach: 1.45,
  buffer: 0.26, chain: 0.5,
  /** 발이 떨어진 뒤에도 뛸 수 있는 틈, 빨라지고 느려지는 정도. */
  coyote: 0.09, gain: 0.24, slip: 0.3,
  /** 다시 자라거나 돌아오는 시간: 풀, 놓인 물건, 붙박이. */
  grow: 40, back: 25, mend: 60,
  hurt: { time: 0.36, mercy: 0.9 },
  /** 땅에서 미끄러지다 멈추는 힘. */
  drag: 14,
  /** 한꺼번에 탈 수 있는 수. */
  fires: 70,
};
/** 한 틱의 입력. 방향은 세계 좌표다. */
export interface Input {
  mx: number; mz: number; run: boolean; use: boolean; roll: boolean; jump: boolean; shove: boolean; grab: boolean;
  /** 이어지는 동안 검을 불에 댄다. */
  heat: boolean;
  /** 스킬 (0..2). 없으면 -1. */
  skill: number;
  /** 점프 단추를 누르고 있는가. 일찍 떼면 낮게 뛴다. */
  high: boolean;
  /** 던질 곳을 고르는 동안 바라볼 쪽. */
  face: number | null;
  /** 겨눈 방향과 거리. 없으면 저절로 겨눈다. */
  aim: number | null; far: number | null;
}
export const IDLE: Input = { mx: 0, mz: 0, run: false, use: false, roll: false, jump: false, shove: false, grab: false, heat: false, skill: -1, high: true, face: null, aim: null, far: null };
export type Act = "none" | "blow" | "roll" | "shove" | "throw" | "heat" | "hurt";

export interface Player {
  id: number; x: number; y: number; z: number; vy: number; air: boolean; airV: number; yaw: number;
  /** 실제로 움직인 빠르기. */
  speed: number;
  /** 걷는 빠르기 (부드럽게 바뀐다). */
  gx: number; gz: number; ledge: number; mercy: number;
  act: Act; t: number; blow: number; move: Blow | null; weapon: Weapon; strength: number;
  /** 맞는 순간의 멈춤. */
  still: number;
  health: number; hurtT: number; stamina: number; rest: number; tired: number;
  combo: number; comboT: number; airCombo: number;
  want: Record<"use" | "roll" | "jump" | "shove" | "grab" | "skill", number>;
  /** 기억해 둔 스킬. */
  pick: number;
  dx: number; dz: number; struck: number[];
  /** 들고 있는 것의 번호 (없으면 -1). */
  hold: number; far: number;
  /** 헤치고 가는 정도: 1이면 막힘이 없고, 덤불 속에서는 작아진다. */
  brush: number;
  state: State; blade: State;
  bag: Record<Loot["kind"], number>;
}
export type Kind = "fixture" | "slime" | "dummy" | "grass" | "barrel" | "water" | "jar" | "boulder" | "torch" | "campfire";
interface Make { r: number; h: number; mass: number; mat: Matter; hp: number; fixed?: boolean; fire?: boolean }
/** 물건의 성질. 새 물건은 여기에 한 줄 더한다. */
export const KINDS: Record<Kind, Make> = {
  /** 붙박이: 나무, 울타리, 작물… 성질은 addFixture에서 준다. */
  fixture: { r: 0.4, h: 1, mass: 999, mat: "wood", hp: 40, fixed: true },
  slime: { r: 0.5, h: 0.78, mass: 30, mat: "gel", hp: 40 },
  dummy: { r: 0.36, h: 1.7, mass: 60, mat: "straw", hp: Infinity, fixed: true },
  grass: { r: 0.2, h: 0.3, mass: 0.1, mat: "grass", hp: 1, fixed: true },
  barrel: { r: 0.36, h: 0.95, mass: 20, mat: "wood", hp: 30 },
  water: { r: 0.36, h: 0.95, mass: 34, mat: "wood", hp: 24 },
  jar: { r: 0.24, h: 0.55, mass: 5, mat: "clay", hp: 4 },
  boulder: { r: 0.42, h: 0.7, mass: 60, mat: "stone", hp: 400 },
  torch: { r: 0.12, h: 0.7, mass: 1.5, mat: "wood", hp: 40, fire: true },
  campfire: { r: 0.42, h: 0.35, mass: 90, mat: "stone", hp: Infinity, fixed: true, fire: true },
};
export interface Body extends Make {
  id: number; kind: Kind; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** 기운 정도 (허수아비는 용수철처럼 되돌아온다). */
  tx: number; tz: number; wx: number; wz: number;
  still: number; left: number;
  /** 부서지거나 타서 없어진 뒤 돌아올 때까지. 0이면 있다. */
  gone: number;
  by: number; thrower: number; fly: number; homeX: number; homeY: number; homeZ: number;
  state: State; ache: number;
  /** 붙박이의 이름과, 막는 모양과, 헤치고 가는 자리. */
  fix?: Fixture;
  foe?: Foe;
}
export interface Fixture { name: string; blocks: Block[]; thicket?: Thicket; /** 불이 옮겨붙는 거리를 더한다 (큰 나무). */ wide?: number; /** 무기에 상하지 않는다. */ safe?: boolean; /** 다 타도 밑동은 남는다. */ stump?: boolean }
export type Mood = "idle" | "ready" | "hop" | "crouch" | "leap" | "splat" | "stun";
export interface Foe {
  mood: Mood; t: number; wait: number; yaw: number; prey: number;
  /** 덮칠 자리. */
  tx: number; tz: number;
  /** 몸속에서 흔들리는 코어의 자리 (몸의 가운데에서). */
  cx: number; cz: number; zone: number; cool: number; jolt: number;
}
/** 던전 태그가 달린 지역. 몹은 여기서만 나오고 밖으로 쫓아 나오지 않는다. */
export interface Zone { name: string; x0: number; z0: number; x1: number; z1: number; foe: "slime"; max: number; every: number }
export interface Loot { id: number; kind: "gel" | "core"; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
/** 헤치고 지나가는 것: 작물과 덤불. slow는 그 안에서 걷는 빠르기의 몫, h는 높이. */
export interface Thicket { x: number; z: number; r: number; h: number; slow: number; off?: boolean }
export interface Puddle { id: number; x: number; z: number; r: number; t: number }
export type Happening =
  | { type: "swing"; who: number; move: Blow; yaw: number }
  | { type: "knock"; target: number; x: number; y: number; z: number }
  | { type: "crouch" | "leap" | "splat" | "hop" | "slain" | "spawn"; target: number }
  | { type: "got"; who: number; loot: Loot["kind"] }
  | { type: "roll" | "jump" | "land" | "spent" | "slam" | "shove" | "throw" | "full"; who: number }
  | { type: "hit"; who: number; target: number; kind: Hurt; precise: boolean; crit: boolean; weak: boolean; amount: number; fire: number; x: number; y: number; z: number; dx: number; dz: number }
  | { type: "cut" | "grow" | "broke" | "ash"; target: number; x: number; y: number; z: number }
  | { type: "bump"; target: number; power: number; x: number; y: number; z: number }
  | { type: "scorch"; target: number; amount: number }
  | { type: "hurt"; who: number; amount: number }
  | { type: "fell"; who: number }
  | { type: "heavy"; who: number; mass: number; limit: number }
  | { type: "lift" | "put"; who: number; target: number }
  | { type: "change"; what: "body" | "player" | "blade"; id: number; change: Exclude<Change, null> }
  | { type: "splash"; x: number; z: number; puddle: number };

/** 방향과 각도: 모델은 -Z를 보므로 yaw가 0이면 -Z를 본다. */
export const dirOf = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const turnTo = (a: number, b: number): number => ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
const fold = (x: number, z: number) => Math.floor(z) * 1000 + Math.floor(x);

export class World {
  players: Player[] = [];
  bodies: Body[] = [];
  puddles: Puddle[] = [];
  events: Happening[] = [];
  loot: Loot[] = [];
  zones: (Zone & { t: number })[] = [];
  private seed = 7;
  private drops = 0;
  private walls: Walls;
  private thick = new Map<number, Thicket[]>();
  private n = 0;
  private wells = 0;
  /** 풀은 많고 움직이지 않으므로 칸마다 나눠 담는다. */
  private lawn = new Map<number, Body[]>();
  /** 풀이 아닌 것. */
  private solid: Body[] = [];
  /** 시간이 흐르면 달라지는 풀 (타거나, 젖었거나, 다시 자라는). */
  private busy = new Set<Body>();

  constructor(map: { w: number; h: number; high: (x: number, z: number) => boolean; blocks: Block[]; thickets?: Thicket[]; zones?: Zone[] }) {
    this.zones = (map.zones ?? []).map((q) => ({ ...q, t: 0.5 }));
    this.walls = new Walls(map.blocks, map.w, map.h, map.high);
    for (const t of map.thickets ?? []) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (Math.floor(t.z) + j) * 1000 + Math.floor(t.x) + i;
      this.thick.set(k, [...(this.thick.get(k) ?? []), t]);
    }
  }
  join(id: number, x: number, z: number): Player {
    const p: Player = {
      id, x, y: 0, z, vy: 0, air: false, airV: 0, yaw: Math.PI, speed: 0, gx: 0, gz: 0, ledge: 0, mercy: 0, act: "none", t: 0, blow: 0, move: null, weapon: LONGSWORD, strength: 10, still: 0,
      health: 100, hurtT: 0, stamina: RULES.stamina, rest: 0, tired: 0, combo: 0, comboT: 0, pick: 0, airCombo: 0,
      want: { use: 0, roll: 0, jump: 0, shove: 0, grab: 0, skill: 0 }, dx: 0, dz: 0, struck: [], hold: -1, far: 0, brush: 1, state: calm(), blade: calm(), bag: { gel: 0, core: 0 },
    };
    this.players.push(p);
    return p;
  }
  add(kind: Kind, x: number, z: number, y = 0): Body {
    const b: Body = {
      ...KINDS[kind], id: this.bodies.length, kind, x, y, z, vx: 0, vy: 0, vz: 0, tx: 0, tz: 0, wx: 0, wz: 0, still: 0, left: KINDS[kind].hp, gone: 0,
      by: 0, thrower: 0, fly: 0, homeX: x, homeY: y, homeZ: z, state: calm(), ache: 0,
    };
    this.bodies.push(b);
    if (kind === "grass" || kind === "fixture") {
      const k = fold(x, z);
      this.lawn.set(k, [...(this.lawn.get(k) ?? []), b]);
    } else this.solid.push(b);
    return b;
  }

  /** 붙박이 하나를 재질 규칙에 넣는다. */
  addFixture(x: number, z: number, y: number, r: number, h: number, mat: Matter, hp: number, fix: Fixture): Body {
    const b = this.add("fixture", x, z, y);
    return Object.assign(b, { r, h, mat, hp, left: hp, fix });
  }
  private dice(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }

  tick(inputs: Map<number, Input>): void {
    this.events = [];
    this.n++;
    for (const p of this.players) this.step(p, inputs.get(p.id) ?? IDLE);
    for (const b of this.solid) b.foe && b.gone <= 0 && this.mind(b, b.foe), this.drift(b);
    for (const q of this.zones) this.stock(q);
    this.scoop();
    this.part();
    for (const b of this.busy) this.age(b);
    for (const p of this.players) this.feel(p);
    this.puddles = this.puddles.filter((q) => (q.t -= TICK) > 0);
    // 불과 물은 1초에 열 번 번진다
    if (this.n % 6 === 0) this.spread(TICK * 6);
  }

  // ------------------------------------------------------------------ 사람
  private step(p: Player, i: Input): void {
    // 누른 것은 멈춘 동안에도 기억한다
    for (const k of ["use", "roll", "jump", "shove", "grab"] as const) p.want[k] = i[k] ? RULES.buffer : Math.max(0, p.want[k] - TICK);
    p.want.skill = i.skill >= 0 ? ((p.pick = i.skill), RULES.buffer) : Math.max(0, p.want.skill - TICK);
    if (p.still > 0) return void (p.still -= TICK);
    p.t += TICK;
    p.mercy = Math.max(0, p.mercy - TICK);
    p.ledge = p.air ? p.ledge - TICK : RULES.coyote;
    p.comboT = Math.max(0, p.comboT - TICK);
    p.tired = Math.max(0, p.tired - TICK);
    const len = Math.hypot(i.mx, i.mz), wish = Math.min(1, len), go = wish > 0.05, wx = go ? i.mx / Math.max(1, len) : 0, wz = go ? i.mz / Math.max(1, len) : 0;
    const held = p.hold >= 0 ? this.bodies[p.hold] : null;

    const m = p.move;
    // 내리꽂는 동안은 땅에 닿을 때까지 동작을 붙들어 둔다
    if (p.act === "blow" && m!.plunge && p.air && p.t > m!.to) p.t = m!.to;
    const span = p.act === "blow" ? m!.time : p.act === "roll" ? RULES.roll.time : p.act === "shove" ? RULES.shove.time : p.act === "throw" ? RULES.throw.time : p.act === "hurt" ? RULES.hurt.time : Infinity;
    if (p.t >= span || (p.act === "heat" && !(i.heat && this.fireNear(p)))) this.end(p);
    const loose = p.act === "none" || p.act === "heat" || (p.act === "blow" && p.t >= m!.free) || (p.act === "roll" && p.t >= RULES.roll.free) || (p.act === "shove" && p.t >= RULES.shove.free) || (p.act === "throw" && p.t >= RULES.throw.free);
    // 구르기는 휘두르기 전의 준비 동작도 끊을 수 있다
    const early = p.act === "blow" && !p.air && p.t < m!.from * 0.7;

    if (p.want.roll > 0 && !p.air && (loose || early) && !(held && held.mass > 3) && this.spend(p, RULES.roll.cost)) {
      this.begin(p, "roll");
      p.combo = 0;
      [p.dx, p.dz] = go ? [wx / Math.hypot(wx, wz), wz / Math.hypot(wx, wz)] : dirOf(p.yaw);
      p.yaw = yawOf(p.dx, p.dz);
      // 굴러서 몸에 붙은 불을 끈다
      if (p.state.burn > 0) (p.state.burn = 0), this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
      this.events.push({ type: "roll", who: p.id });
    } else if (p.want.jump > 0 && (!p.air || (p.ledge > 0 && p.vy <= 0)) && loose && !(held && held.mass > p.strength * 2) && this.spend(p, RULES.jump.cost)) {
      this.end(p);
      p.want.jump = 0;
      p.air = true;
      p.ledge = 0;
      p.vy = RULES.jump.up;
      p.airV = go ? (i.run && wish > 0.6 ? RULES.run : RULES.walk) : RULES.walk;
      p.airCombo = 0;
      this.events.push({ type: "jump", who: p.id });
    } else if (p.want.grab > 0 && loose && !p.air) {
      p.want.grab = 0;
      held ? this.put(p, held) : this.pick(p);
    } else if (p.want.use > 0 && loose && held) {
      if (this.spend(p, Math.min(40, 6 + held.mass * 0.5))) {
        this.begin(p, "throw");
        p.yaw = i.aim ?? this.lean(p, go ? yawOf(wx, wz) : p.yaw, throwFar(p.strength, held.mass));
        p.far = i.far ?? Infinity;
        this.events.push({ type: "throw", who: p.id });
      }
    } else if (p.want.shove > 0 && loose && !held && !p.air && this.spend(p, RULES.shove.cost)) {
      this.begin(p, "shove");
      p.yaw = i.aim ?? this.lean(p, go ? yawOf(wx, wz) : p.yaw, RULES.shove.reach, true);
      this.events.push({ type: "shove", who: p.id });
    } else if (p.want.skill > 0 && loose && !held && !p.air && p.weapon.skills[p.pick] && this.spend(p, p.weapon.skills[p.pick].cost)) {
      p.combo = 0;
      this.strike(p, p.weapon.skills[p.pick], 0, i, go ? yawOf(wx, wz) : p.yaw);
    } else if (p.want.use > 0 && loose && !held) {
      if (p.air) {
        const next = p.weapon.air[p.airCombo];
        if (next && this.spend(p, next.cost)) this.strike(p, next, p.airCombo++, i, go ? yawOf(wx, wz) : p.yaw);
      } else {
        const n = p.comboT > 0 || p.act === "blow" ? p.combo : 0, next = p.weapon.blows[n];
        if (this.spend(p, next.cost)) this.strike(p, next, n, i, go ? yawOf(wx, wz) : p.yaw), (p.combo = (n + 1) % p.weapon.blows.length);
      }
    } else if (i.heat && p.act === "none" && !p.air && !held) {
      const f = this.fireNear(p);
      if (f) this.begin(p, "heat"), (p.yaw = yawOf(f.x - p.x, f.z - p.z));
    }

    // 가로 움직임
    let vx = 0, vz = 0;
    if (p.act === "roll") {
      // 처음에 빠르고 끝에 느리다. 다 더하면 far
      const k = p.t / RULES.roll.time, v = (RULES.roll.far / RULES.roll.time) * 1.5 * (1 - k * k);
      (vx = p.dx * v), (vz = p.dz * v);
    } else if (p.act === "blow") {
      const q = p.move!, k = p.t > q.from * 0.6 && p.t < q.to ? q.step / (q.to - q.from * 0.6) : 0, ease = p.air ? (q.plunge ? 0.6 : 2) : 0.35;
      (vx = p.dx * k + wx * ease), (vz = p.dz * k + wz * ease);
      if (p.t >= q.from && (p.t < q.to + TICK || (q.plunge && p.air))) this.reach(p, q);
    } else if (p.act === "shove") {
      const q = RULES.shove, k = p.t < q.to ? 0.35 / q.to : 0;
      (vx = p.dx * k), (vz = p.dz * k);
      if (p.t >= q.from && p.t < q.to) this.push(p);
    } else if (p.act === "throw") {
      if (held && p.t >= RULES.throw.at) this.fling(p, held);
    } else if (p.act === "heat") {
      const c = warm(p.blade, "iron", TICK);
      if (c) this.events.push({ type: "change", what: "blade", id: p.id, change: c });
    } else if (p.act === "hurt") {
      const k = Math.max(0, 1 - p.t / 0.22);
      (vx = p.dx * k * 5), (vz = p.dz * k * 5);
    } else {
      const slow = (held ? 1 - 0.55 * Math.min(1, held.mass / (p.strength * 4)) : 1) * (i.face !== null ? 0.55 : 1), v = (p.air ? p.airV : i.run && wish > 0.6 && i.face === null ? RULES.run : RULES.walk) * slow;
      // 출발과 멈춤이 뚝뚝 끊기지 않게 잠깐에 걸쳐 바뀐다. 공중에서는 더 둔하다
      const k = p.air ? 0.1 : go ? RULES.gain : RULES.slip;
      (p.gx += (wx * v - p.gx) * k), (p.gz += (wz * v - p.gz) * k);
      if (!go && Math.hypot(p.gx, p.gz) < 0.15) p.gx = p.gz = 0;
      (vx = p.gx), (vz = p.gz);
      const face = i.face ?? (go ? yawOf(wx, wz) : null);
      if (face !== null) p.yaw += turnTo(p.yaw, face) * Math.min(1, TICK * (p.air ? 8 : i.face !== null ? 24 : 15));
    }
    if (p.act !== "none") (p.gx = vx * 0.5), (p.gz = vz * 0.5);
    p.brush = 1;
    for (const t of this.thick.get(fold(p.x, p.z)) ?? []) if (!t.off && p.y < t.h * 0.7 && Math.hypot(p.x - t.x, p.z - t.z) < t.r + 0.2) p.brush = Math.min(p.brush, t.slow);
    (vx *= p.brush), (vz *= p.brush);
    const ox = p.x, oz = p.z;
    [p.x, p.z] = this.fit(p, p.x + vx * TICK, p.z + vz * TICK);
    this.clear(p);
    p.speed = Math.hypot(p.x - ox, p.z - oz) / TICK;

    // 위아래 움직임
    const ground = this.under(p.x, p.z, p.y);
    if (!p.air && ground < p.y - 0.3) (p.air = true), (p.vy = 0), (p.airV = Math.max(RULES.walk, p.speed)), (p.airCombo = 0);
    if (p.air) {
      const q = p.act === "blow" ? p.move! : null;
      if (q?.plunge) p.vy = p.t < q.from ? 1.6 : -17;
      // 공중에서 베면 오르던 힘이 죽고 잠깐 떠 있는다. 이것으로 더 높이 오르지는 못한다
      else if (q?.hover) p.vy = Math.max(Math.min(p.vy, 1.6) - RULES.jump.gravity * 0.45 * TICK, -2.5);
      // 단추를 일찍 떼면 낮게 뛴다
      else p.vy -= RULES.jump.gravity * (p.vy > 2 && !i.high ? 2.4 : 1) * TICK;
      p.y += p.vy * TICK;
      // 머리가 무엇에 닿으면 더 오르지 못한다
      const roof = p.vy > 0 ? this.walls.roof(p.x, p.z, RULES.head * 0.8, p.y - p.vy * TICK + RULES.tall - 0.05) : Infinity;
      if (p.y + RULES.tall > roof) (p.y = Math.max(0, roof - RULES.tall)), (p.vy = 0);
      if (p.y <= ground && p.vy <= 0) {
        (p.y = ground), (p.vy = 0), (p.air = false);
        if (q?.plunge) (p.t = q.to), (p.still = 0.04), this.reach(p, q), this.events.push({ type: "slam", who: p.id });
        else {
          if (q) this.end(p);
          this.events.push({ type: "land", who: p.id });
        }
      }
      // 떨어지며 옆에 걸린 것에서 비켜선다
      [p.x, p.z] = this.fit(p, p.x, p.z);
      this.clear(p);
    } else if (p.y !== ground) {
      // 낮은 턱을 내려서면 아까는 넘던 것이 이제 옆을 막는다
      const down = ground < p.y;
      p.y = ground;
      if (down) ([p.x, p.z] = this.fit(p, p.x, p.z)), this.clear(p);
    }

    if (held && p.hold >= 0) this.carry(p, held);
    p.rest = Math.max(0, p.rest - TICK);
    if (p.rest <= 0) p.stamina = Math.min(RULES.stamina, p.stamina + RULES.regen * TICK);
  }
  /** 사람이 설 수 있는 자리로 맞춘다. */
  private fit(p: Player, x: number, z: number): [number, number] {
    return this.walls.settle(x, z, RULES.radius, p.y, RULES.tall, RULES.head);
  }
  /** 물건에서 비켜선다. 둘 사이에 끼였을 수 있으므로 몇 번 되풀이한다. */
  private clear(p: Player): void {
    for (let round = 0; round < 6; round++) {
      let hit = false;
      for (const b of this.solid) {
        if (!this.blocks(b) || b.y + b.h <= p.y + 0.26 || b.y > p.y + RULES.tall) continue;
        const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), r = (b.y + b.h > p.y + 1.05 ? RULES.head : RULES.radius) + b.r;
        if (d < r - 1e-4) (hit = true), ([p.x, p.z] = this.fit(p, b.x + (d > 1e-6 ? dx / d : 1) * r, b.z + (d > 1e-6 ? dz / d : 0) * r));
      }
      if (!hit) break;
    }
  }
  /** 몸으로 부딪히는 물건인가. 허수아비는 팔과 방패까지 모델의 모양대로 벽이 막는다. */
  private blocks(b: Body): boolean {
    return b.gone <= 0 && !b.by && b.kind !== "dummy";
  }
  private begin(p: Player, act: Act): void {
    p.act = act;
    p.t = 0;
    p.move = null;
    p.struck = [];
    for (const k in p.want) p.want[k as keyof Player["want"]] = 0;
  }
  private strike(p: Player, move: Blow, n: number, i: Input, face: number): void {
    this.begin(p, "blow");
    p.move = move;
    p.blow = n;
    p.yaw = i.aim ?? this.lean(p, face, move.reach + (move.step > 2 ? 2 : 0), false, !!move.precise);
    [p.dx, p.dz] = dirOf(p.yaw);
    this.events.push({ type: "swing", who: p.id, move, yaw: p.yaw });
  }
  private end(p: Player): void {
    if (p.act === "blow" && !p.air) p.comboT = p.combo ? RULES.chain : 0;
    p.act = "none";
    p.t = 0;
    p.move = null;
  }
  /** 스태미나가 조금이라도 남아 있으면 쓸 수 있다. 바닥나면 잠깐 지친다. */
  private spend(p: Player, cost: number): boolean {
    if (p.tired > 0 || p.stamina <= 0) return false;
    p.stamina -= cost;
    p.rest = RULES.rest;
    if (p.stamina <= 0) (p.stamina = 0), (p.tired = RULES.tired), this.events.push({ type: "spent", who: p.id });
    return true;
  }
  /** 겨눈 곳이 없을 때(터치): 보는 쪽 가까이에 있는 것에게 살짝 붙는다. */
  private lean(p: Player, yaw: number, reach: number, light = false, core = false): number {
    let best = yaw, score = Infinity;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.kind === "campfire" || (!light && b.kind !== "dummy" && !b.foe)) continue;
      const at = core ? b.foe : undefined, dx = b.x + (at?.cx ?? 0) - p.x, dz = b.z + (at?.cz ?? 0) - p.z, d = Math.hypot(dx, dz), a = Math.abs(turnTo(yaw, yawOf(dx, dz)));
      if (d > reach + 1 || a > 1.3) continue;
      if (d + a < score) (score = d + a), (best = yawOf(dx, dz));
    }
    return best;
  }
  /** 디딜 곳: 땅, 놓인 물건, 통이나 바위의 위. */
  private under(x: number, z: number, y: number, but?: Body): number {
    let top = this.walls.floor(x, z, y);
    for (const b of this.solid) {
      if (b === but || b.gone > 0 || b.by || b.kind === "dummy" || b.kind === "torch" || b.foe || (b.kind === "campfire" && !but)) continue;
      const t = b.y + b.h;
      if (t > top && t <= y + 0.26 && Math.hypot(x - b.x, z - b.z) < b.r + 0.06) top = t;
    }
    return top;
  }

  // ------------------------------------------------------------------ 때리기
  private reach(p: Player, m: Blow): void {
    const [fx, fz] = dirOf(p.yaw), cx = Math.floor(p.x), cz = Math.floor(p.z);
    const near: Body[] = this.solid.slice();
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) near.push(...(this.lawn.get((cz + j) * 1000 + cx + i) ?? []));
    const hot = p.blade.hot > 0;
    for (const b of near) {
      if (b.gone > 0 || b.by || p.struck.includes(b.id) || b.y > p.y + 1.6 || b.y + b.h < p.y - 0.3) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      if (d > m.reach + b.r) continue;
      // 가까울수록 몸집만큼 각도가 넉넉하다
      if (d > b.r && Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > m.arc / 2 + Math.asin(Math.min(1, b.r / d))) continue;
      if (b.fix?.safe) continue;
      p.struck.push(b.id);
      if (b.kind === "grass" || b.mat === "leaf") {
        // 달궈진 날은 풀에 불을 옮긴다
        if (hot && b.state.wet <= 0) this.kindle(b);
        else this.lose(b, "cut");
        continue;
      }
      const nx = d > 0.01 ? dx / d : fx, nz = d > 0.01 ? dz / d : fz, ux = nx * 0.6 + fx * 0.4, uz = nz * 0.6 + fz * 0.4;
      if (b.mat === "tree") {
        // 산 나무는 검으로 베이지 않는다. 잎이 떨어지고 검이 튄다
        p.still = Math.max(p.still, m.stop);
        this.events.push({ type: "knock", target: b.id, x: b.x - nx * b.r, y: p.y, z: b.z - nz * b.r });
        if (hot) this.feed(b, 0.5);
        continue;
      }
      const g = NATURE[b.mat].guard, crit = !!m.precise && !!b.foe && this.pierced(p, m, b);
      const amount = Math.max(1, Math.round(crit ? m.power * CRIT : m.power * g[m.kind])), fire = hot ? Math.round(m.power * HOT_EDGE * g.fire) : 0;
      p.still = Math.max(p.still, crit ? m.stop + 0.07 : m.stop);
      b.still = crit ? m.stop + 0.07 : m.stop;
      this.events.push({ type: "hit", who: p.id, target: b.id, kind: m.kind, precise: !!m.precise, crit, weak: !crit && g[m.kind] < 0.5, amount, fire, x: b.x - nx * b.r, y: p.y, z: b.z - nz * b.r, dx: nx, dz: nz });
      if (b.fixed) (b.wx += ux * m.push * 7), (b.wz += uz * m.push * 7);
      else this.kick(b, ux, uz, Math.sqrt(2 * RULES.drag * Math.min(1.2, (m.push * 9) / b.mass)), p.id);
      if (b.foe) this.stagger(b, crit ? 0.7 : m.stun ?? (m.kind === "blunt" ? 0.35 : 0), p);
      if (hot && this.feed(b, 0.4)) continue;
      this.damage(b, amount + fire);
    }
  }
  /** 날 끝이 지나는 곧은 길에 코어가 있는가. 퍼져 있을 때는 코어가 커져 맞히기 쉽다. */
  private pierced(p: Player, m: Blow, b: Body): boolean {
    const f = b.foe!, x = b.x + f.cx - p.x, z = b.z + f.cz - p.z, wide = f.mood === "splat" ? 0.36 : f.mood === "stun" ? 0.28 : 0.19;
    if (m.plunge) return Math.hypot(x, z) < wide + 0.22;
    const [fx, fz] = dirOf(p.yaw), along = x * fx + z * fz;
    return along > 0 && along < m.reach + 0.2 && Math.abs(x * fz - z * fx) < wide;
  }
  private push(p: Player): void {
    const q = RULES.shove, [fx, fz] = dirOf(p.yaw);
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.kind === "campfire" || p.struck.includes(b.id) || Math.abs(b.y - p.y) > 1) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      if (d > q.reach + b.r || (d > b.r && Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > q.arc / 2 + Math.asin(Math.min(1, b.r / d)))) continue;
      p.struck.push(b.id);
      p.still = b.still = 0.04;
      this.events.push({ type: "bump", target: b.id, power: 8, x: b.x - fx * b.r, y: b.y + 0.6, z: b.z - fz * b.r });
      if (b.foe) this.stagger(b, 0.6, p);
      if (b.fixed) (b.wx += fx * 9), (b.wz += fz * 9);
      else this.kick(b, fx, fz, Math.sqrt(2 * RULES.drag * shoveFar(p.strength, b.mass)), p.id);
    }
  }
  private kick(b: Body, dx: number, dz: number, v: number, who: number): void {
    const l = Math.hypot(dx, dz) || 1;
    (b.vx = (dx / l) * v), (b.vz = (dz / l) * v), (b.thrower = who), (b.fly = 0.25);
  }
  private damage(b: Body, n: number): void {
    if ((b.left -= n) <= 0) b.foe ? this.slay(b) : this.lose(b, "broke");
  }
  /** 사람이 다친다. 구르는 가운데와 막 다친 뒤에는 다치지 않는다. */
  private wound(p: Player, n: number, x: number, z: number): void {
    if (safe(p) || p.mercy > 0) return;
    p.health -= n;
    p.hurtT = 0;
    p.mercy = RULES.hurt.mercy;
    const l = Math.hypot(p.x - x, p.z - z) || 1;
    if (p.hold >= 0) {
      const b = this.bodies[p.hold];
      this.free(p, b);
      (b.thrower = p.id), (b.fly = 0.4);
    }
    this.begin(p, "hurt");
    (p.dx = (p.x - x) / l), (p.dz = (p.z - z) / l);
    this.events.push({ type: "hurt", who: p.id, amount: n });
  }
  /** 사라진다: 베이거나, 부서지거나, 다 탄다. 얼마 뒤 제자리에 돌아온다. */
  private lose(b: Body, how: "cut" | "broke" | "ash"): void {
    if (b.gone > 0) return;
    this.events.push({ type: how, target: b.id, x: b.x, y: b.y, z: b.z });
    b.gone = b.kind === "grass" ? RULES.grow : b.fix ? RULES.mend : RULES.back;
    b.state = calm();
    if (b.kind === "grass" || b.fix) this.busy.add(b);
    if (b.fix) {
      if (!b.fix.stump) for (const q of b.fix.blocks) q.off = true;
      if (b.fix.thicket) b.fix.thicket.off = true;
    }
    if (b.kind === "water") {
      const q = { id: ++this.wells, x: b.x, z: b.z, r: 1.7, t: 14 };
      this.puddles.push(q);
      this.events.push({ type: "splash", x: b.x, z: b.z, puddle: q.id });
      this.drench(q.x, q.z, q.r + 0.4);
    }
  }

  // ------------------------------------------------------------------ 들고 던지기
  /** 앞에 있는 들 만한 것. */
  nearest(p: Player): Body | null {
    let best: Body | null = null, score = 1.25;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.fixed || b.foe || Math.abs(b.y - p.y) > 0.9) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) - b.r, s = d + Math.abs(turnTo(p.yaw, yawOf(dx, dz))) * 0.22;
      if (d < 0.8 && s < score) (score = s), (best = b);
    }
    return best;
  }
  fireNear(p: Player): Body | null {
    let best: Body | null = null, near = RULES.heatReach;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || !(b.fire || b.state.burn > 0) || b.state.wet > 0 || Math.abs(b.y - p.y) > 1) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z) - b.r;
      if (d < near) (near = d), (best = b);
    }
    return best;
  }
  private pick(p: Player): void {
    const b = this.nearest(p);
    if (!b) return;
    if (!canLift(p.strength, b.mass)) return void this.events.push({ type: "heavy", who: p.id, mass: b.mass, limit: p.strength * 4 });
    this.end(p);
    p.hold = b.id;
    b.by = p.id;
    b.vx = b.vy = b.vz = 0;
    this.events.push({ type: "lift", who: p.id, target: b.id });
  }
  /** 앞에서부터 둘레를 돌며 빈자리를 찾아 내려놓는다. 놓을 데가 없으면 그대로 든다. */
  private put(p: Player, b: Body): void {
    const far = RULES.radius + b.r + 0.1;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5, Math.PI]) {
      const [fx, fz] = dirOf(p.yaw + turn), x = p.x + fx * far, z = p.z + fz * far, [sx, sz] = this.walls.settle(x, z, b.r, p.y, b.h);
      if (Math.hypot(sx - x, sz - z) > 0.06 || this.crowd(b, sx, sz, p.y)) continue;
      this.free(p, b);
      (b.x = sx), (b.z = sz), (b.y = p.y + 0.1);
      return void this.events.push({ type: "put", who: p.id, target: b.id });
    }
    this.events.push({ type: "full", who: p.id });
  }
  /** 그 자리에 다른 물건이 있는가. */
  private crowd(b: Body, x: number, z: number, y: number): boolean {
    return this.solid.some((o) => o !== b && o.gone <= 0 && !o.by && o.y < y + b.h && o.y + o.h > y + 0.05 && Math.hypot(o.x - x, o.z - z) < o.r + b.r);
  }
  private free(p: Player, b: Body): void {
    p.hold = -1;
    b.by = 0;
  }
  private carry(p: Player, b: Body): void {
    const [fx, fz] = dirOf(p.yaw), small = b.mass < 3;
    b.x = p.x + (small ? fx * 0.35 + fz * 0.3 : 0);
    b.z = p.z + (small ? fz * 0.35 - fx * 0.3 : 0);
    b.y = p.y + (small ? 0.6 : 1.92);
  }
  private fling(p: Player, b: Body): void {
    const [fx, fz] = dirOf(p.yaw), { up, high } = THROW, t = flightTime;
    const far = Math.max(0.8, Math.min(throwFar(p.strength, b.mass), p.far));
    this.free(p, b);
    (b.y = p.y + high), ([b.x, b.z] = this.walls.settle(p.x + fx * 0.3, p.z + fz * 0.3, b.r, b.y, b.h));
    (b.vx = (fx * far) / t), (b.vz = (fz * far) / t), (b.vy = up), (b.thrower = p.id), (b.fly = 0.3);
  }

  /** 던지면 지나갈 길. 벽에 막히면 거기서 끝난다. 화면이 겨눌 때 쓴다. */
  preview(p: Player, yaw: number, far: number): { path: [number, number, number][]; blocked: boolean } {
    const b = this.bodies[p.hold], path: [number, number, number][] = [];
    if (!b) return { path, blocked: false };
    const [fx, fz] = dirOf(yaw), v = Math.max(0.8, Math.min(throwFar(p.strength, b.mass), far)) / flightTime;
    let y = p.y + THROW.high, vy = THROW.up, [x, z] = this.walls.settle(p.x + fx * 0.3, p.z + fz * 0.3, b.r, y, b.h);
    for (let n = 0; n < 60; n++) {
      vy -= THROW.gravity * TICK;
      const nx = x + fx * v * TICK, nz = z + fz * v * TICK, [sx, sz] = this.walls.settle(nx, nz, b.r, y, b.h);
      if (Math.hypot(sx - nx, sz - nz) > 1e-3) return path.push([sx, y, sz]), { path, blocked: true };
      (x = nx), (z = nz);
      const floor = this.under(x, z, y, b);
      y += vy * TICK;
      if (y <= floor && vy < 0) return path.push([x, floor, z]), { path, blocked: false };
      path.push([x, y, z]);
    }
    return { path, blocked: false };
  }

  // ------------------------------------------------------------------ 물건의 움직임
  private drift(b: Body): void {
    if (b.gone > 0) return this.back(b);
    if (b.by) return void pass(b.state, b.fire ? 0 : TICK);
    if (b.still > 0) return void (b.still -= TICK);
    if (b.kind === "dummy") {
      // 용수철처럼 기울었다 돌아온다
      b.wx += (-b.tx * 190 - b.wx * 7) * TICK;
      b.wz += (-b.tz * 190 - b.wz * 7) * TICK;
      b.tx += b.wx * TICK;
      b.tz += b.wz * TICK;
    }
    this.age(b);
    if (b.fixed || b.gone > 0) return;
    b.fly = Math.max(0, b.fly - TICK);
    const ground = this.under(b.x, b.z, b.y, b), v = Math.hypot(b.vx, b.vz);
    if (b.y > ground + 1e-4 || b.vy > 0) b.vy -= RULES.jump.gravity * TICK;
    else if (v > 0) {
      const k = Math.max(0, v - RULES.drag * TICK) / v;
      (b.vx *= k), (b.vz *= k);
    }
    if (!b.vx && !b.vz && !b.vy) return;
    const nx = b.x + b.vx * TICK, nz = b.z + b.vz * TICK;
    const [sx, sz] = this.walls.settle(nx, nz, b.r, b.y, b.h), hx = sx - nx, hz = sz - nz, hit = Math.hypot(hx, hz);
    (b.x = sx), (b.z = sz);
    if (hit > 1e-4) {
      // 벽에 부딪혔다: 벽 쪽으로 가던 몫을 튕긴다
      const ux = hx / hit, uz = hz / hit, into = -(b.vx * ux + b.vz * uz);
      if (into > 0) {
        (b.vx += ux * into * 1.3), (b.vz += uz * into * 1.3);
        this.crash(b, into);
        if (b.gone > 0) return;
      }
    }
    for (const o of this.solid) {
      if (o === b || o.gone > 0 || o.by || o.y > b.y + b.h || o.y + o.h < b.y + 0.02) continue;
      const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), r = o.r + b.r;
      if (d >= r || d < 1e-6) continue;
      const ux = dx / d, uz = dz / d, into = b.vx * ux + b.vz * uz - (o.vx * ux + o.vz * uz);
      [b.x, b.z] = this.walls.settle(o.x - ux * r, o.z - uz * r, b.r, b.y, b.h);
      if (into <= 0) continue;
      // 덮치던 슬라임이 서로 부딪히면 튕기기만 한다
      const m = o.fixed ? 1 : o.mass / (o.mass + b.mass), n = impact(Math.hypot(into, b.vy * 0.5), b.mass);
      (b.vx -= ux * into * m * 1.3), (b.vz -= uz * into * m * 1.3);
      if (o.fixed) (o.wx += ux * into * Math.min(1.4, b.mass / 16)), (o.wz += uz * into * Math.min(1.4, b.mass / 16));
      else (o.vx += (ux * into * b.mass * 1.1) / (o.mass + b.mass)), (o.vz += (uz * into * b.mass * 1.1) / (o.mass + b.mass)), (o.thrower = b.thrower), (o.fly = 0.2);
      if (o.foe && !b.foe && into > 1.5) this.stagger(o, 0.5, null);
      if (n > 0 && !(o.foe && b.foe)) {
        const got = Math.max(1, Math.round(n * NATURE[o.mat].guard.blunt));
        o.still = 0.05;
        this.events.push({ type: "hit", who: b.thrower, target: o.id, kind: "blunt", precise: false, crit: false, weak: false, amount: got, fire: 0, x: b.x + ux * b.r, y: Math.max(0, b.y - 0.4), z: b.z + uz * b.r, dx: ux, dz: uz });
        this.damage(o, got);
        this.crash(b, into);
        if (b.gone > 0) return;
      }
    }
    // 사람에게 닿으면 멈춘다. 막 던진 사람은 잠깐 빼 준다
    for (const p of this.players) {
      if ((p.id === b.thrower && b.fly > 0) || b.y > p.y + RULES.tall || b.y + b.h < p.y + 0.05) continue;
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), r = RULES.radius + b.r, into = d > 1e-6 ? (b.vx * dx + b.vz * dz) / d : 0;
      if (d >= r || into <= 0) continue;
      (b.vx -= (dx / d) * into * 1.2), (b.vz -= (dz / d) * into * 1.2);
      if (into > 2) this.events.push({ type: "bump", target: b.id, power: into * 2, x: b.x, y: b.y, z: b.z });
    }
    b.y += b.vy * TICK;
    const floor = this.under(b.x, b.z, b.y - b.vy * TICK, b);
    if (b.y <= floor && b.vy <= 0) {
      const v2 = -b.vy;
      b.y = floor;
      b.vy = v2 > 4 && b.mass < 40 ? v2 * 0.22 : 0;
      if (v2 > 0) (b.vx *= 0.75), (b.vz *= 0.75);
      if (v2 > 1.5) this.crash(b, v2);
    }
  }
  /** 겹친 물건을 떼어 놓는다. 무거운 것은 덜 움직이고, 벽에 막히면 상대가 더 물러난다. */
  private part(): void {
    for (let i = 0; i < this.solid.length; i++) for (let j = i + 1; j < this.solid.length; j++) {
      const a = this.solid[i], b = this.solid[j];
      if (a.gone > 0 || b.gone > 0 || a.by || b.by || (a.fixed && b.fixed) || a.y + a.h <= b.y + 0.05 || b.y + b.h <= a.y + 0.05) continue;
      let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      const r = a.r + b.r;
      if (d >= r - 1e-4) continue;
      if (d < 1e-6) (dx = 1), (dz = 0), (d = 1);
      const gap = r - (dx === 1 && dz === 0 && d === 1 ? 0 : d), k = a.fixed ? 0 : b.fixed ? 1 : b.mass / (a.mass + b.mass);
      const move = (o: Body, m: number) => {
        const x = o.x + (dx / d) * m, z = o.z + (dz / d) * m;
        [o.x, o.z] = this.walls.settle(x, z, o.r, o.y, o.h);
      };
      if (k > 0) move(a, -gap * k);
      if (k < 1) move(b, gap * (1 - k));
    }
    // 사람과 겹쳤으면 물건이 비킨다. 비킬 데가 없으면 다음 순간 사람이 밀려난다
    for (const p of this.players) for (const b of this.solid) {
      if (!this.blocks(b) || b.fixed || (p.id === b.thrower && b.fly > 0) || b.y + b.h <= p.y + 0.26 || b.y > p.y + RULES.tall) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), r = RULES.radius + b.r;
      if (d < r - 0.002 && d > 1e-6) [b.x, b.z] = this.walls.settle(p.x + (dx / d) * r, p.z + (dz / d) * r, b.r, b.y, b.h);
    }
  }
  /** 부딪힌 물건 스스로도 상한다. */
  private crash(b: Body, speed: number): void {
    if (b.foe) return;
    const n = impact(speed, b.mass);
    if (speed > 2) this.events.push({ type: "bump", target: b.id, power: Math.min(20, speed * Math.sqrt(b.mass) * 0.35), x: b.x, y: b.y, z: b.z });
    if (n > 0) this.damage(b, n * NATURE[b.mat].guard.blunt);
  }
  private back(b: Body): void {
    if ((b.gone -= TICK) > 0) return;
    if (b.foe) return void (b.gone = 1e9);
    // 누가 그 자리에 서 있으면 기다린다
    if (b.kind !== "grass" && (this.players.some((p) => Math.hypot(p.x - b.homeX, p.z - b.homeZ) < b.r + 0.7) || this.crowd(b, b.homeX, b.homeZ, b.homeY))) return void (b.gone = 0.5);
    if (b.fix) {
      for (const q of b.fix.blocks) q.off = false;
      if (b.fix.thicket) b.fix.thicket.off = false;
    }
    Object.assign(b, { gone: 0, left: b.hp, x: b.homeX, y: b.homeY, z: b.homeZ, vx: 0, vy: 0, vz: 0, state: calm() });
    this.busy.delete(b);
    this.events.push({ type: "grow", target: b.id, x: b.x, y: b.y, z: b.z });
  }

  // ------------------------------------------------------------------ 불과 물
  /** 상태가 흐른다. 타는 것은 상하고, 다 타면 재가 된다. */
  private age(b: Body): void {
    if (b.gone > 0) return this.back(b);
    const n = NATURE[b.mat], was = b.state.burn > 0;
    if (was && n.hurt && !b.fire) {
      b.ache += n.hurt * TICK;
      if (b.ache >= n.hurt / 2) {
        const got = Math.round(b.ache);
        b.ache = 0;
        this.events.push({ type: "scorch", target: b.id, amount: got });
        // 붙박이는 부서지지 않고 재가 된다
        b.fix && b.left <= got ? this.lose(b, "ash") : this.damage(b, got);
        if (b.gone > 0) return;
      }
    }
    if (pass(b.state, TICK) === "out") n.ash ? this.lose(b, "ash") : this.events.push({ type: "change", what: "body", id: b.id, change: "out" });
    if ((b.kind === "grass" || b.fix) && b.gone <= 0 && !b.state.burn && !b.state.wet && !b.state.heat) this.busy.delete(b);
  }
  private feel(p: Player): void {
    const was = p.state.burn > 0;
    pass(p.blade, p.act === "heat" ? 0 : TICK);
    if (pass(p.state, TICK) === "out") this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
    p.hurtT += TICK;
    if (was) {
      const got = NATURE.flesh.hurt! * TICK;
      p.health -= got;
      p.hurtT = 0;
      if (this.n % 30 === 0) this.events.push({ type: "hurt", who: p.id, amount: Math.round(NATURE.flesh.hurt! / 2) });
    } else if (p.hurtT > 5) p.health = Math.min(100, p.health + 6 * TICK);
    if (p.health <= 0) {
      p.health = 100;
      p.mercy = 3;
      p.state = calm();
      this.events.push({ type: "fell", who: p.id });
    }
  }
  private feed(b: Body, t: number): boolean {
    if (b.state.burn <= 0 && this.blazing() >= RULES.fires) return false;
    const c = warm(b.state, b.mat, t);
    if (b.kind === "grass" || b.fix) this.busy.add(b);
    if (c) this.events.push({ type: "change", what: "body", id: b.id, change: c });
    return b.gone > 0;
  }
  private kindle(b: Body): void {
    this.feed(b, NATURE[b.mat].ignite ?? 0);
  }
  private blazing(): number {
    let n = 0;
    for (const b of this.busy) if (b.state.burn > 0) n++;
    return n;
  }
  private spread(dt: number): void {
    const fires: { x: number; y: number; z: number; r: number; far: number; me: unknown }[] = [];
    const lit = (b: Body) => fires.push({ x: b.x, y: b.y, z: b.z, r: b.r + (b.fix?.wide ?? 0), far: b.kind === "grass" || b.mat === "leaf" ? 0.42 : 0.34, me: b });
    for (const b of this.solid) if (b.gone <= 0 && (b.fire ? b.state.wet <= 0 : b.state.burn > 0)) lit(b);
    for (const b of this.busy) if (b.state.burn > 0) lit(b);
    for (const p of this.players) if (p.state.burn > 0) fires.push({ x: p.x, y: p.y, z: p.z, r: 0.25, far: 0.2, me: p });
    for (const f of fires) {
      // 붙박이끼리는 더디게 옮는다. 달려가 끌 틈이 있어야 한다
      const small = (f.me as Body).kind === "grass", t = (f.me as Body).fix ? dt * 0.85 : small ? dt * 0.45 : dt;
      for (const b of this.solid) if (b !== f.me && b.gone <= 0 && !b.fire && Math.hypot(b.x - f.x, b.z - f.z) < b.r + f.r + 0.22 && Math.abs(b.y - f.y) < 1) this.feed(b, t);
      // 들고 있는 횃불처럼 떠 있는 불은 풀에는 닿지 않지만 키 큰 것에는 닿는다
      const cx = Math.floor(f.x), cz = Math.floor(f.z), n = f.r > 1 ? 3 : 2;
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++)
        for (const b of this.lawn.get((cz + j) * 1000 + cx + i) ?? []) {
          if (b === f.me || b.gone > 0 || f.y > b.y + b.h + 0.35 || b.y > f.y + 1.6) continue;
          if (Math.hypot(b.x - f.x, b.z - f.z) < b.r + f.r + f.far) this.feed(b, b.kind === "grass" ? dt : t);
        }
      for (const p of this.players) {
        const near = (f.me as Body).fix ? (f.me as Body).r : f.r;
        if (p === f.me || (f.me as Body).by === p.id || safe(p) || Math.hypot(p.x - f.x, p.z - f.z) > near + 0.26 || p.y > f.y + 0.6 || f.y > p.y + 1.2) continue;
        const c = warm(p.state, "flesh", dt);
        if (c) this.events.push({ type: "change", what: "player", id: p.id, change: c });
      }
    }
    for (const q of this.puddles) this.drench(q.x, q.z, q.r);
  }
  /** 둘레를 적신다. */
  private drench(x: number, z: number, r: number): void {
    const tell = (what: "body" | "player" | "blade", id: number, c: Change) => c && this.events.push({ type: "change", what, id, change: c });
    for (const b of this.solid) if (b.gone <= 0 && b.y < 0.5 && b.kind !== "campfire" && Math.hypot(b.x - x, b.z - z) < r + b.r * 0.5) tell("body", b.id, soak(b.state, 8));
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++)
      for (const b of this.lawn.get((Math.floor(z) + j) * 1000 + Math.floor(x) + i) ?? []) if (b.gone <= 0 && Math.hypot(b.x - x, b.z - z) < r + (b.fix ? b.r * 0.5 : 0)) tell("body", b.id, soak(b.state, 8)), this.busy.add(b);
    for (const p of this.players) if (p.y < 0.4 && Math.hypot(p.x - x, p.z - z) < r) tell("player", p.id, soak(p.state, 6)), tell("blade", p.id, soak(p.blade, 3));
  }

  // ------------------------------------------------------------------ 슬라임
  /** 지역에 정해진 수만큼 몹을 채운다. */
  private stock(q: Zone & { t: number }): void {
    if ((q.t -= TICK) > 0) return;
    q.t = q.every;
    const n = this.zones.indexOf(q);
    if (this.solid.filter((b) => b.foe?.zone === n && b.gone <= 0).length >= q.max) return;
    for (let k = 0; k < 12; k++) {
      const x = q.x0 + 1 + this.dice() * (q.x1 - q.x0 - 2), z = q.z0 + 1 + this.dice() * (q.z1 - q.z0 - 2), [sx, sz] = this.walls.settle(x, z, 0.6, 0, 0.9);
      if (Math.hypot(sx - x, sz - z) > 0.01 || this.players.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
      // 쓰러진 자리를 다시 쓴다
      const old = this.solid.find((b) => b.foe && b.gone > 0), b = old ?? this.add(q.foe, x, z);
      if (this.crowd(b, x, z, 0)) continue;
      Object.assign(b, { gone: 0, left: b.hp, x, y: 0, z, vx: 0, vy: 0, vz: 0, state: calm() });
      b.foe = { mood: "idle", t: 0, wait: 0.6 + this.dice(), yaw: this.dice() * 6.28, prey: 0, tx: x, tz: z, cx: 0, cz: 0, zone: n, cool: 1.5, jolt: 0 };
      this.events.push({ type: "spawn", target: b.id });
      q.t = 0.3;
      return;
    }
  }
  private mind(b: Body, f: Foe): void {
    // 코어는 몸속을 떠돈다. 퍼져 있을 때는 가운데에 떠올라 멈춘다
    const s = this.n * TICK, calmly = f.mood === "splat" || f.mood === "stun", wx = calmly ? 0 : Math.sin(s * 1.9 + b.id) * 0.2, wz = calmly ? 0 : Math.cos(s * 1.4 + b.id * 2) * 0.2;
    (f.cx += (wx - f.cx) * 0.12), (f.cz += (wz - f.cz) * 0.12);
    f.jolt = Math.max(0, f.jolt - TICK * 3);
    if (b.still > 0) return;
    f.t += TICK;
    f.cool -= TICK;
    const q = this.zones[f.zone], inside = (x: number, z: number, m = 0) => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m;
    let prey: Player | null = null, near = 7.5;
    for (const p of this.players) {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d < near && inside(p.x, p.z, 1.2)) (near = d), (prey = p);
    }
    f.prey = prey?.id ?? 0;
    const go = (m: Mood, wait = 0) => ((f.mood = m), (f.t = 0), (f.wait = wait));
    const landed = b.vy <= 0 && b.y <= this.under(b.x, b.z, b.y, b) + 1e-3;
    if (f.mood === "idle") {
      if (prey) f.yaw += turnTo(f.yaw, yawOf(prey.x - b.x, prey.z - b.z)) * 0.08;
      if (f.t < f.wait) return;
      if (prey && near < 3.4 && f.cool <= 0) (f.tx = prey.x), (f.tz = prey.z), go("crouch", 0.62), this.events.push({ type: "crouch", target: b.id });
      else {
        const a = prey ? yawOf(prey.x - b.x, prey.z - b.z) + (near < 2.2 ? 2.2 : (this.dice() - 0.5) * 0.7) : this.dice() * 6.28;
        f.yaw = a;
        go("ready", 0.2);
      }
    } else if (f.mood === "ready" && f.t >= f.wait) {
      let [dx, dz] = dirOf(f.yaw);
      // 지역 밖으로는 나가지 않는다
      if (!inside(b.x + dx * 1.4, b.z + dz * 1.4)) (dx = (q.x0 + q.x1) / 2 - b.x), (dz = (q.z0 + q.z1) / 2 - b.z), (f.yaw = yawOf(dx, dz)), ([dx, dz] = dirOf(f.yaw));
      const v = prey ? 3.6 : 2.4;
      (b.vx = dx * v), (b.vz = dz * v), (b.vy = 4.9), (b.fly = 0), (b.thrower = 0);
      go("hop");
      this.events.push({ type: "hop", target: b.id });
    } else if (f.mood === "hop" && f.t > 0.1 && landed) (b.vx *= 0.2), (b.vz *= 0.2), go("idle", prey ? 0.25 + this.dice() * 0.3 : 1 + this.dice() * 2);
    else if (f.mood === "crouch") {
      // 웅크린 처음에만 따라 겨눈다. 끝에는 자리가 굳어 피할 틈이 있다
      if (prey && f.t < 0.34) (f.tx = Math.max(q.x0, Math.min(q.x1, prey.x))), (f.tz = Math.max(q.z0, Math.min(q.z1, prey.z)));
      f.yaw = yawOf(f.tx - b.x, f.tz - b.z);
      if (f.t < f.wait) return;
      const up = 7.6, air = (up * 2) / RULES.jump.gravity, d = Math.hypot(f.tx - b.x, f.tz - b.z) || 1, v = Math.min(d, 4) / air;
      (b.vx = ((f.tx - b.x) / d) * v), (b.vz = ((f.tz - b.z) / d) * v), (b.vy = up), (b.fly = 0), (b.thrower = 0);
      go("leap");
      this.events.push({ type: "leap", target: b.id });
    } else if (f.mood === "leap" && f.t > 0.15 && landed) {
      b.vx = b.vz = b.vy = 0;
      go("splat", 1.05);
      f.cool = 1.6 + this.dice();
      this.events.push({ type: "splat", target: b.id });
      for (const p of this.players) if (Math.hypot(p.x - b.x, p.z - b.z) < 1.05 && p.y < 0.75) this.wound(p, 14, b.x, b.z);
    } else if ((f.mood === "splat" || f.mood === "stun") && f.t >= f.wait) go("idle", 0.25);
  }
  private stagger(b: Body, t: number, by: Player | null): void {
    const f = b.foe!;
    f.jolt = 1;
    // 맞으면 때린 쪽을 돌아본다
    if (by && f.mood === "idle") f.wait = Math.min(f.wait, f.t + 0.3);
    if (t <= 0 || (f.mood === "splat" && f.wait - f.t > t)) return;
    (f.mood = f.mood === "splat" ? "splat" : "stun"), (f.t = 0), (f.wait = t);
  }
  private slay(b: Body): void {
    if (b.gone > 0) return;
    this.events.push({ type: "slain", target: b.id });
    b.gone = 1e9;
    b.state = calm();
    const n = b.foe!.zone;
    this.zones[n].t = Math.max(this.zones[n].t, this.zones[n].every);
    for (const kind of ["gel", "gel", "core"] as const) {
      if (this.drops % 5 === 4 && kind === "gel") continue;
      const a = this.dice() * 6.28;
      this.loot.push({ id: ++this.drops, kind, x: b.x, y: 0.4, z: b.z, vx: Math.cos(a) * 1.6, vy: 4.4, vz: Math.sin(a) * 1.6, t: 0 });
    }
  }
  /** 떨어진 것은 튀었다가, 가까이 가면 끌려온다. */
  private scoop(): void {
    for (const l of this.loot) {
      l.t += TICK;
      if (l.y > 0 || l.vy > 0) {
        l.vy -= RULES.jump.gravity * 0.7 * TICK;
        [l.x, l.z] = this.walls.settle(l.x + l.vx * TICK, l.z + l.vz * TICK, 0.15, 0, 0.4);
        if ((l.y += l.vy * TICK) < 0) (l.y = 0), (l.vy = l.vy < -2 ? -l.vy * 0.35 : 0), (l.vx *= 0.5), (l.vz *= 0.5);
      }
      if (l.t < 0.6) continue;
      for (const p of this.players) {
        const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz);
        if (d < 1.5 && d > 0.3) (l.x += (dx / d) * 6 * TICK), (l.z += (dz / d) * 6 * TICK);
        if (d <= 0.4 && l.t < 1e8) (l.t = 1e9), p.bag[l.kind]++, this.events.push({ type: "got", who: p.id, loot: l.kind });
      }
    }
    if (this.loot.some((l) => l.t > 90)) this.loot = this.loot.filter((l) => l.t <= 90);
  }
}
/** 지금 구르며 피하고 있는가. */
export const safe = (p: Player): boolean => p.act === "roll" && p.t >= RULES.roll.safe[0] && p.t < RULES.roll.safe[1];
