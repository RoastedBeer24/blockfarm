// 활과 화살, 방패: 당기고, 쏘고, 날아가 박히고, 도로 줍고, 막는다. World에 붙는 함수들이다 (docs/gear.md 6-5).
// 불은 따로 만들지 않는다. 불길을 지난 화살에 불이 붙고, 물에 떨어지면 꺼지고, 닿은 것에는 재질의 규칙대로 옮는다.
import { aloft } from "./fowl";
import { perk } from "./calling";
import { might } from "./growth";
import { NATURE } from "./matter";
import { FLAME_EDGE } from "./stuff";
import { critical } from "./spells";
import { away, spine, type Body, dirOf, type Input, level, type Player, RULES, TICK, turnTo, yawOf } from "./types";
import { shielded } from "./arts";
import { anyOf } from "./items";
import { type Blow, SHIELD } from "./weapons";
import { familyOf, fair, tame } from "./creatures";
import type { World } from "./world";

export interface Arrow {
  id: number; who: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number;
  power: number; push: number;
  /** 몇을 더 뚫고 가는가와, 이미 맞은 것. */
  pass: number; hit: number[];
  burn?: boolean;
  /** 곧게 나는 화살이 떨어지는 정도 (적지 않으면 1). */
  sink?: number;
  /** 박혔다. on은 박힌 붙박이의 번호 (땅이면 -1). */
  stuck?: boolean; on?: number;
}
export const BOW = {
  /** 이만큼(초) 당기면 끝까지 당긴 것이고, 이보다 빨리는 놓지 못한다. */
  full: 0.9, least: 0.22,
  /** 덜 당겼을 때와 다 당겼을 때의 빠르기와 닿는 거리. */
  speed: [9, 19], far: [4, 13],
  high: 0.98, gravity: 11,
};
const MOST = 40;
/** 당긴 정도 (0..1). */
export const pulled = (p: Pick<Player, "act" | "t">): number => (p.act === "draw" ? Math.min(1, p.t / BOW.full) : 0);
const mix = ([a, b]: number[], k: number): number => a + (b - a) * k;
/** 방패를 앞에 들 수 있는가: 방패가 있고, 한 손 무기를 들었다. */
export const guards = (p: Player): boolean => p.hold < 0 && p.grip === null && shielded(p);

export const archery = {
  /** 시위에 화살을 메긴다. 화살이 없으면 처음 누를 때 한 번 알린다. */
  nock(this: World, p: Player, m: Blow, fresh: boolean): boolean {
    if (p.bag.arrow < 1) return fresh && this.events.push({ type: "lack", who: p.id, need: "화살이 없다. 나뭇가지와 돌로 만든다" }), false;
    if (!this.spend(p, m.cost)) return false;
    this.begin(p, "draw");
    this.events.push({ type: "nock", who: p.id });
    return true;
  },
  /** 가리킨 생물. 이미 쓰러졌거나, 들렸거나, 겨눈 쪽에서 크게 벗어났으면 없다. */
  sighted(this: World, p: Player, yaw: number, id: number | null | undefined): Body | null {
    const b = id === null || id === undefined ? undefined : this.bodies[id];
    return b && fair(b) && b.gone <= 0 && !b.by && b.y - p.y < 6 && b.y - p.y > -2 && Math.abs(turnTo(yaw, yawOf(b.x - p.x, b.z - p.z))) < (aloft(b) ? 1.3 : 0.5) ? b : null;
  },
  /** 빠르기 v로 던지거나 쏠 때 그 생물이 있을 자리(몸의 가운데)와 닿기까지의 시간. */
  ahead0(this: World, p: Player, b: Body, v: number, skip: number): { x: number; y: number; z: number; t: number } {
    let x = b.x, z = b.z, t = 0;
    const spin = aloft(b) ? b.life!.spin ?? 0 : 0;
    for (let k = 0; k < 4; k++) {
      // 맴도는 것은 도는 길을 따라 앞지른다
      t = Math.max(0.07, (Math.hypot(x - p.x, z - p.z) - skip) / v);
      const a = -(spin * t) / 2, c = Math.cos(a), n = Math.sin(a);
      (x = b.x + (b.vx * c - b.vz * n) * t), (z = b.z + (b.vx * n + b.vz * c) * t);
    }
    const y = Math.max(this.walls.land(x, z), b.y + (aloft(b) ? b.vy * Math.min(t, 0.25) : 0)) + b.h * 0.55;
    return { x, y, z, t };
  },
  /** 그쪽으로 쏠 때의 처음 빠르기. 가리킨 거리에 떨어지게 띄우고, 가리킨 것이 생물이면 그 몸을 겨눈다. off는 부채꼴로 벌리는 각도다. */
  launch(this: World, p: Player, yaw: number, far: number, pull: number, id: number | null | undefined = p.foe, off = 0, sink = 1): { x: number; y: number; z: number; vx: number; vy: number; vz: number } {
    const foe = this.sighted(p, yaw, id), [fx, fz] = dirOf(yaw + off), v = mix(BOW.speed, pull), reach = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : far;
    if (foe && reach <= mix(BOW.far, pull)) {
      const q = this.ahead0(p, foe, v, 0.35), sx = p.x + fx * 0.35, sz = p.z + fz * 0.35, sy = p.y + (sink < 1 ? 0.62 : BOW.high);
      const vx = (q.x - sx) / q.t, vz = (q.z - sz) / q.t, c = Math.cos(off), n = Math.sin(off);
      return { x: sx, y: sy, z: sz, vx: vx * c + vz * n, vz: vz * c - vx * n, vy: (q.y - sy) / q.t + (BOW.gravity * sink * q.t) / 2 };
    }
    const d = Math.max(0.8, Math.min(mix(BOW.far, pull), reach)), t = d / v;
    const to = this.walls.land(p.x + fx * d, p.z + fz * d) - p.y;
    return { x: p.x + fx * 0.35, y: p.y + BOW.high, z: p.z + fz * 0.35, vx: fx * v, vz: fz * v, vy: (to + 0.12 - BOW.high) / t + (BOW.gravity * t) / 2 };
  },
  /** 당긴 만큼 세고 멀리 쏜다. */
  release(this: World, p: Player, i: Input): void {
    p.foe = i.foe ?? null;
    const pull = pulled(p), m = p.weapon.blows[0], yaw = i.aim ?? this.lean(p, p.yaw, mix(BOW.far, pull), false, true);
    this.strike(p, m, 0, { ...i, aim: yaw }, yaw);
    this.shoot(p, m, yaw, i.far ?? Infinity, pull);
  },
  /** 화살을 날린다. 여러 대면 부채꼴로 퍼진다. */
  shoot(this: World, p: Player, m: Blow, yaw: number, far: number, pull: number): void {
    const q = m.shot!, n = Math.min(q.n, p.bag.arrow), lit = (q.fire || p.blade.burn > 0) && this.rainAt(p.x, p.z) <= 0.25;
    if (n < 1) return;
    p.bag.arrow -= n;
    // 활에 붙인 불은 화살촉의 불이라 한 번 쏘면 없다
    if (p.blade.burn > 0) p.blade.burn = 0;
    // 꿰뚫는 화살은 곧게 난다. 높이가 다른 것을 가리켰을 때만 그 몸으로 기울인다
    const foe = q.pass ? this.sighted(p, yaw, p.foe) : null, tilt = !!foe && Math.hypot(foe.x - p.x, foe.z - p.z) <= mix(BOW.far, pull) && Math.abs(foe.y + foe.h * 0.55 - p.y - 0.62) > 0.25;
    for (let k = 0; k < n; k++) {
      const go = this.launch(p, yaw, far, pull, p.foe, (k - (n - 1) / 2) * 0.26, q.pass ? 0.12 : 1);
      this.arrows.push({ id: ++this.drops, who: p.id, ...go, ...(q.pass && { y: p.y + 0.62, sink: 0.12, ...(!tilt && { vy: 0 }) }), t: 0, power: Math.round(m.power * (0.35 + 0.65 * pull) * might(p)), push: m.push, pass: q.pass ?? 0, hit: [], ...(lit && { burn: true }) });
    }
    this.events.push({ type: "shot", who: p.id, pull, x: p.x, y: p.y + BOW.high, z: p.z });
  },
  /** 날아가고 박힌 화살을 모두 한 순간씩 옮긴다. */
  volley(this: World): void {
    if (!this.arrows.length) return;
    for (const a of this.arrows) a.stuck ? this.lodged(a) : this.fly(a);
    this.arrows = this.arrows.filter((a) => a.t < 1e8);
    if (this.arrows.length > MOST) this.arrows.splice(0, this.arrows.length - MOST);
  },
  fly(this: World, a: Arrow): void {
    a.t += TICK;
    a.vy -= BOW.gravity * (a.sink ?? 1) * TICK;
    // 빠르므로 한 순간을 셋으로 나눠 본다
    for (let n = 0; n < 3; n++) {
      const x = a.x + (a.vx * TICK) / 3, y = a.y + (a.vy * TICK) / 3, z = a.z + (a.vz * TICK) / 3;
      if (!a.burn && this.rainAt(x, z) <= 0.25 && y < 1.7 && this.flames.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + 0.12)) a.burn = true;
      const floor = this.walls.land(x, z), wall = x < 0.05 || z < 0.05 || x > this.span[0] - 0.05 || z > this.span[1] - 0.05 || (y > floor && this.walls.solid(x, z, y));
      if (wall || (floor > a.y && y < floor)) return this.lodge(a, true);
      (a.x = x), (a.y = y), (a.z = z);
      // 불화살은 지나는 덤불과 풀에 불을 옮긴다
      if (a.burn && n === 0) for (const b of this.shrubs(x, y, z)) this.kindle(b);
      for (const b of this.solid) {
        if (b.gone > 0 || b.by || b.kind === "bush" || b.kind === "bit" || a.hit.includes(b.id) || y < b.y - (b.life?.mood === "fly" ? 0.22 : 0) || y > b.y + b.h + (b.life?.mood === "fly" ? 0.22 : 0) || Math.hypot(...spine(b, x, z).map((q, i) => q - (i ? z : x))) > b.r + (b.life?.mood === "fly" ? 0.24 : 0.04)) continue;
        a.hit.push(b.id);
        this.pierce(a, b);
        if (a.pass-- <= 0) return this.spent(a, b);
      }
      if (a.y <= floor) return (a.y = floor), this.lodge(a, false);
    }
  },
  /** 그 점에 닿는 덤불과 잎, 낮으면 풀까지. */
  shrubs(this: World, x: number, y: number, z: number): Body[] {
    return [...this.solid.filter((b) => b.kind === "bush"), ...this.around(x, z, 1)].filter((b) => b.gone <= 0 && !b.by && b.state.burn <= 0 && (b.mat === "leaf" || b.kind === "grass") && y > b.y && y < b.y + b.h && Math.hypot(b.x - x, b.z - z) < b.r + 0.05);
  },
  /** 화살이 물건이나 몬스터에 꽂힌다. */
  pierce(this: World, a: Arrow, b: Body): void {
    const v = Math.hypot(a.vx, a.vz) || 1, ux = a.vx / v, uz = a.vz / v, p = this.players.find((q) => q.id === a.who), f = b.life, g = this.guardOf(b);
    if (b.gem) return this.burst(b, a.who);
    if (this.spare(b, a.x - ux, a.z - uz)) return void (a.burn && this.feed(b, 1.45));
    // 날아온 길이 코어를 지나면 약점이다
    const cx = f ? b.x + f.cx - a.x : 0, cz = f ? b.z + f.cz - a.z : 0, crit = !!f && !!familyOf(b).core && Math.abs(cx * uz - cz * ux) < (f.mood === "splat" ? 0.36 : f.mood === "stun" ? 0.28 : 0.19);
    const force = a.power * (f && p ? perk(p, "hunt") : 1), n = Math.max(1, Math.round(force * (crit ? critical(this, p ?? null, b) : g.pierce))), fire = a.burn ? Math.round(a.power * FLAME_EDGE.share * g.fire * (p ? perk(p, "fire") : 1)) : 0;
    b.still = 0.05;
    this.events.push({ type: "hit", who: a.who, target: b.id, kind: "pierce", precise: true, crit, weak: !crit && g.pierce < 0.5, amount: n, fire, x: a.x, y: Math.max(0, a.y - 0.95), z: a.z, dx: ux, dz: uz });
    if (b.fixed) (b.wx += ux * a.push * 4), (b.wz += uz * a.push * 4);
    else this.kick(b, ux, uz, Math.sqrt(2 * RULES.drag * Math.min(0.5, (a.push * 5) / b.mass)), a.who);
    if (f) this.stagger(b, crit ? 0.6 : 0, p ?? null), (f.alert = Math.max(f.alert, 6));
    if (a.burn && (this.feed(b, 1.45), (b.state.fed = 1.5), b.gone > 0)) return;
    this.damage(b, n + fire);
  },
  /** 맞히고 난 화살: 셋 가운데 둘은 다시 쓸 수 있다. */
  spent(this: World, a: Arrow, b: Body): void {
    a.t = 1e9;
    if (!a.burn && this.dice() < (NATURE[b.mat].hard > 1.2 ? 0.35 : 0.67)) this.drop("arrow", a.x, a.z, a.y - 0.3);
    else this.events.push({ type: "snap", x: a.x, y: a.y, z: a.z });
  },
  /** 벽이나 땅에 박힌다. 돌에 맞으면 부러지기 쉽고, 물에 떨어지면 떠서 밀려 나온다. */
  lodge(this: World, a: Arrow, wall: boolean): void {
    const f = wall ? [...this.around(a.x, a.z, 1)].find((b) => b.gone <= 0 && b.fix && b.kind !== "grass" && b.fix.blocks.some((q) => !q.off && q.hi > a.y && q.lo < a.y) && Math.hypot(b.x - a.x, b.z - a.z) < b.r + 0.9) : undefined, hard = !!f && f.mat === "stone";
    a.on = f?.id ?? -1;
    if (f && a.burn && !f.fix!.safe) this.feed(f, 1.45), (f.state.fed = 1.5);
    if (f && f.gone <= 0 && !f.fix!.safe && f.mat !== "tree" && f.mat !== "stone") this.damage(f, Math.max(1, Math.round(a.power * 0.3 * NATURE[f.mat].guard.pierce)));
    if (!wall) {
      const wet = this.puddles.find((q) => q.liquid !== "oil" && !(q.ice! > 0) && level(q, a.y) && Math.hypot(q.x - a.x, q.z - a.z) < q.r), pond = this.pond && a.y < 0.05 && this.pond.edge(a.x, a.z) < -0.15 && this.frozen(a.x, a.z) <= 0;
      if (wet || pond) {
        (a.t = 1e9), this.drop("arrow", a.x, a.z, a.y - 0.4);
        return void this.events.push({ type: "plop", x: a.x, y: a.y, z: a.z, power: 0.6, liquid: "water" });
      }
      if (a.burn) this.scald(a.x, a.z, 0.3, a.y);
    }
    this.noise(a.x, a.z);
    this.events.push({ type: "thunk", x: a.x, y: a.y, z: a.z, hard });
    if (hard && this.dice() < 0.5) return void ((a.t = 1e9), this.events.push({ type: "snap", x: a.x, y: a.y, z: a.z }));
    Object.assign(a, { stuck: true, t: 0 });
  },
  /** 박혀 있는 동안: 가까이 가면 뽑아 챙긴다. 불붙은 것은 곧 탄다. */
  lodged(this: World, a: Arrow): void {
    a.t += TICK;
    if (a.burn && a.t > 2.5) return void ((a.t = 1e9), this.events.push({ type: "snap", x: a.x, y: a.y, z: a.z }));
    // 박혀 있던 것이 없어지면 떨어진다
    if (a.on! >= 0 && this.bodies[a.on!].gone > 0) return (a.t = 1e9), this.drop("arrow", a.x, a.z, a.y - 0.4);
    if (a.t < 0.4 || a.burn) return;
    const p = this.players.find((q) => !q.down && !q.bed && a.y > q.y - 0.6 && a.y < q.y + 1.9 && Math.hypot(q.x - a.x, q.z - a.z) < 0.85);
    if (p) (a.t = 1e9), p.bag.arrow++, this.events.push({ type: "got", who: p.id, loot: "arrow" });
  },
  /** 방패로 받아 낸다. 받은 만큼 스태미나가 줄고, 바닥나면 자세가 무너져 절반은 맞는다. */
  bear(this: World, p: Player, n: number, x: number, z: number): number {
    const cost = Math.round(n * 1.5 * Math.sqrt(3.5 / SHIELD.mass)), broke = p.stamina <= cost, d = Math.hypot(p.x - x, p.z - z) || 1;
    (p.stamina = Math.max(0, p.stamina - cost)), (p.rest = RULES.rest);
    // 막을 때마다 상하고, 불타는 것을 막으면 불이 옮는다
    if (!p.blaze && this.rainAt(p.x, p.z) <= 0.25 && p.state.wet <= 0 && (this.solid.some((b) => b.gone <= 0 && b.state.burn > 0 && Math.hypot(b.x - x, b.z - z) < 0.3) || this.scorching(x, z, 0))) (p.blaze = 6), this.events.push({ type: "board", who: p.id, what: "ignite" });
    this.chafe(p, n * 0.35);
    this.events.push({ type: "guarded", who: p.id, x, z, broke });
    if (broke) return (p.tired = RULES.tired), n * 0.5;
    (p.mercy = 0.45), (p.gx = ((p.x - x) / d) * 3), (p.gz = ((p.z - z) / d) * 3);
    return 0;
  },
  /** 방패를 들거나 내린다. 부서진 것은 판자와 끈으로 고쳐야 든다. */
  takeShield(this: World, p: Player, on: boolean): void {
    if (!on || !p.own?.includes("shield")) return void (p.shield = false);
    if ((p.board ?? 100) <= 0) {
      const wood = anyOf("#plank").filter((k) => p.bag[k] > 0), have = wood.reduce((a, k) => a + p.bag[k], 0);
      if (have < 3 || p.bag.rope < 1) return void this.events.push({ type: "lack", who: p.id, need: "방패가 부서졌다. 판자 3개와 끈 1개가 있으면 고친다" });
      let left = 3;
      for (const k of wood) { const n = Math.min(left, p.bag[k]); (p.bag[k] -= n), (left -= n); }
      p.bag.rope--, (p.board = 100), this.events.push({ type: "board", who: p.id, what: "mended" });
    }
    p.shield = true;
  },
  /** 방패가 상한다. 다 상하면 부서져 손에서 떨어진다. */
  chafe(this: World, p: Player, n: number): void {
    if ((p.board = (p.board ?? 100) - n) > 0) return;
    (p.board = 0), (p.shield = false), (p.blaze = 0), this.events.push({ type: "board", who: p.id, what: "broke" });
    if (p.act === "guard") this.end(p);
  },
  /** 나무 방패는 타기도 한다. 젖으면 꺼진다. */
  smolder(this: World, p: Player): void {
    if (!((p.blaze ?? 0) > 0)) return;
    if (p.state.wet > 0 || this.rainAt(p.x, p.z) > 0.25 || !shielded(p)) return void (p.blaze = 0);
    (p.blaze = Math.max(0, p.blaze! - TICK)), this.chafe(p, 9 * TICK);
  },
  /** 앞에서 온 것인가. */
  facing(p: Player, x: number, z: number): boolean {
    return Math.abs(turnTo(p.yaw, yawOf(x - p.x, z - p.z))) < 1.2;
  },
  /** 뒤로 돌아 들어가기: 고른 몬스터를 끼고 반 바퀴 돈다. 그 순간의 빠르기를 준다. */
  circle(this: World, p: Player, m: Blow): [number, number] {
    const b = p.round && this.bodies[p.round.id];
    if (!b || b.gone > 0 || p.t >= m.from) return [0, 0];
    const left = Math.max(1, (m.from - p.t) / TICK), r0 = Math.hypot(p.x - b.x, p.z - b.z), a0 = Math.atan2(p.z - b.z, p.x - b.x), turn = turnTo(a0, p.round!.a), r = r0 + (RULES.head + b.r + 0.1 - r0) / left, a = a0 + turn / left;
    const vx = (b.x + Math.cos(a) * r - p.x) / TICK, vz = (b.z + Math.sin(a) * r - p.z) / TICK, v = Math.hypot(vx, vz), k = Math.min(1, 10 / (v || 1));
    p.yaw = yawOf(b.x - p.x, b.z - p.z), ([p.dx, p.dz] = dirOf(p.yaw));
    return [vx * k, vz * k];
  },
  /** 뒤로 돌아갈 몬스터를 고른다. 도는 쪽은 겨눈 데서 가까운 쪽이다. */
  pickRound(this: World, p: Player, reach: number): void {
    const near = this.solid.filter((b) => fair(b) && (!tame(b) || b.id === p.foe) && b.gone <= 0 && !b.by && Math.abs(b.y - p.y) < 1 && away(b, p.x, p.z) < reach + b.r && Math.abs(turnTo(p.yaw, yawOf(b.x - p.x, b.z - p.z))) < 1.1).sort((a, b) => +(b.id === p.foe) - +(a.id === p.foe) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!near) return void (p.round = undefined);
    const side = turnTo(p.yaw, yawOf(near.x - p.x, near.z - p.z)) > 0 ? 1 : -1;
    p.round = { id: near.id, a: Math.atan2(p.z - near.z, p.x - near.x) + side * 2.9 };
  },
};
