// 덤비는 야생동물(멧돼지, 곰)의 싸움. 공격마다 예고 → 치는 때 → 빈틈의 차례가 있고, 거리와 화난 정도에 맞는 것을 고른다. World에 붙는 함수들이다.
// 새 공격은 PATTERNS에 한 줄, 모델에 동작 하나를 더한다.
import { become, type CreatureDef } from "./creatures";
import { type Body, dirOf, type Life, type Player, TICK, turnTo, yawOf } from "./types";
import type { Guest } from "./visits";
import type { World } from "./world";

export type Attack = "charge" | "gore" | "maul" | "swipe" | "roar" | "pounce";
export interface Pattern {
  /** 예고하는 시간, 치는 동안의 시간, 끝난 뒤의 빈틈과 다음 공격까지. */
  warn: number; act: number; rest: number; cool: number;
  /** 고를 수 있는 거리 (몸에서 사람까지, 칸). */
  range: [number, number];
  /** 닿는 때들: 언제부터 언제까지, 몸에서 얼마나, 앞쪽 몇 라디안, 피해, 미는 힘. side는 한쪽으로 치우친 각도다. */
  hits: { from: number; to: number; reach: number; arc: number; hurt: number; push: number; side?: number }[];
  /** 내닫는 때와 빠르기, 내닫는 동안 돌아볼 수 있는 빠르기 (1초에 라디안). */
  lunge?: { from: number; to: number; pace: number; turn: number };
  /** 고를 가능성의 무게. 화났을 때의 무게를 따로 둔다. */
  odds: [calm: number, angry: number];
  /** 화났을 때 이어서 한 번 더 할 가능성. */
  again?: number;
  /** 벽에 부딪히면 어지럽다. */
  crash?: boolean;
}
export const PATTERNS: Partial<Record<Guest, Partial<Record<Attack, Pattern>>>> = {
  boar: {
    // 앞발로 땅을 긁다가 곧게 내닫는다. 옆으로 비키면 지나치고, 나무나 벽에 부딪히면 한참 어지럽다
    charge: { warn: 0.8, act: 1.15, rest: 0.7, cool: 1.3, range: [0.7, 6], hits: [{ from: 0.05, to: 1.1, reach: 0.32, arc: 1.5, hurt: 18, push: 2 }], lunge: { from: 0, to: 1, pace: 8.4, turn: 0.9 }, odds: [3, 4], again: 0.55, crash: true },
    // 붙어 있으면 고개를 낮췄다가 엄니로 쳐올린다
    gore: { warn: 0.42, act: 0.4, rest: 0.45, cool: 0.8, range: [0, 0.95], hits: [{ from: 0.06, to: 0.22, reach: 0.75, arc: 2.2, hurt: 10, push: 1.2 }], odds: [2, 3] },
  },
  bear: {
    // 일어서서 온몸으로 내리찍는다. 물러나거나 옆으로 구르면 피한다
    maul: { warn: 1.2, act: 0.62, rest: 1.05, cool: 0.9, range: [0, 2.9], hits: [{ from: 0.24, to: 0.42, reach: 0.6, arc: 2.2, hurt: 34, push: 1.8 }], lunge: { from: 0, to: 0.32, pace: 7.4, turn: 0 }, odds: [3, 2] },
    // 앞발을 왼쪽, 오른쪽으로 크게 휘두른다. 첫 번을 피했어도 바로 다음 것이 온다
    swipe: { warn: 0.5, act: 1.05, rest: 0.6, cool: 0.7, range: [0, 1.25], hits: [{ from: 0.1, to: 0.24, reach: 1.05, arc: 2, hurt: 16, push: 1.1, side: -0.45 }, { from: 0.58, to: 0.74, reach: 1.1, arc: 2, hurt: 18, push: 1.4, side: 0.45 }], lunge: { from: 0.44, to: 0.62, pace: 3.4, turn: 3 }, odds: [2, 4] },
    // 성이 나면 한 번 포효한다. 다치지는 않지만 가까운 사람을 밀어낸다
    roar: { warn: 0.35, act: 1.2, rest: 0.25, cool: 0.3, range: [0, 9], hits: [{ from: 0.25, to: 0.4, reach: 2.6, arc: 6.3, hurt: 0, push: 1.6 }], odds: [0, 0] },
    // 멀리 있으면 달려와 덮친다
    pounce: { warn: 0.55, act: 0.95, rest: 1.15, cool: 1.1, range: [2.6, 5.6], hits: [{ from: 0.5, to: 0.8, reach: 0.6, arc: 2, hurt: 28, push: 2 }], lunge: { from: 0, to: 0.62, pace: 8.2, turn: 0.5 }, odds: [0, 4] },
  },
};
/** 화가 이어지는 시간, 비틀거리게 되는 피해의 몫(체력에 대한), 비틀거리는 시간, 달아나는 체력의 몫. */
const ANGER = 9;
export const POISE: Partial<Record<Guest, number>> = { boar: 0.3, bear: 0.2 };
const REEL = 1.9;
export const FLEE: Partial<Record<Guest, number>> = { boar: 0.3, bear: 0.18 };

export const brawl = {
  pattern(b: Body, f: Life): Pattern | undefined { return f.act ? PATTERNS[b.kind as Guest]?.[f.act] : undefined; },
  /** 몸에서 사람까지의 빈 거리. */
  gapTo(this: World, b: Body, p: Player): number { return Math.max(0, this.beside(b, p) - b.r - 0.3); },
  /** 싸울 사람: 막 때린 사람이 먼저고, 없으면 가장 가까이 알아챈 사람이다. */
  rival(this: World, b: Body, f: Life, c: CreatureDef): Player | null {
    const last = f.raid!.angry ? this.players.find((p) => p.id === f.prey && !this.veiled(p) && !p.down && !p.bed && Math.hypot(p.x - b.x, p.z - b.z) < 13) : undefined;
    return last ?? this.notice(b, f, c)[0];
  },
  /** 할 공격을 고른다. 같은 것을 거듭하지 않으려 하고, 닿는 거리의 것이 없으면 없다. */
  plan(this: World, b: Body, f: Life, p: Player): Attack | null {
    const list = PATTERNS[b.kind as Guest]!, d = this.gapTo(b, p), hot = f.raid!.angry ? 1 : 0;
    // 처음 성이 났거나 절반쯤 다쳤을 때 곰은 포효부터 한다
    if (list.roar && hot && ((f.roars ?? 0) < 1 || ((f.roars ?? 0) < 2 && b.left < b.hp * 0.5))) return "roar";
    const can = (Object.entries(list) as [Attack, Pattern][]).filter(([, q]) => q.odds[hot] > 0 && d >= q.range[0] && d <= q.range[1]).map(([k, q]) => [k, q.odds[hot] * (k === f.last ? 0.35 : 1)] as const);
    let r = this.dice() * can.reduce((a, q) => a + q[1], 0);
    for (const [k, w] of can) if ((r -= w) <= 0) return k;
    return null;
  },
  /** 예고를 시작한다. */
  threaten(this: World, b: Body, f: Life, act: Attack, p: Player, quick = 1): void {
    const q = PATTERNS[b.kind as Guest]![act]!;
    // 이어서 달려들 때도 다 돌아설 만큼은 예고한다
    const turn = Math.abs(turnTo(f.yaw, yawOf(p.x - b.x, p.z - b.z))) / 6;
    if (quick === 1) f.chain = 0;
    (f.prey = p.id), (f.path = []), (f.act = act), (f.last = act), (f.hits = []), become(f, "warn", Math.max(q.warn * quick * (f.raid!.angry ? 0.88 : 1), turn + 0.4));
    if (act === "roar") f.roars = (f.roars ?? 0) + 1;
    this.events.push({ type: "warn", target: b.id, kind: b.kind as Guest, act });
  },
  /** 예고와 공격의 한 순간. 싸우는 중이면 참이다. */
  fighting(this: World, b: Body, f: Life): boolean {
    const q = this.pattern(b, f), r = f.raid!, p = this.players.find((o) => o.id === f.prey);
    if (f.mood !== "warn" && f.mood !== "charge") return false;
    if (!q) return become(f, "idle", 0.3), true;
    const rest = (t: number, cool: number) => ((b.vx *= 0.25), (b.vz *= 0.25), (f.cool = t + cool), become(f, "idle", t));
    if (f.mood === "warn") {
      b.vx *= 0.8, b.vz *= 0.8;
      if (p && f.t < f.wait - 0.16) f.yaw += Math.max(-1, Math.min(1, turnTo(f.yaw, yawOf(p.x - b.x, p.z - b.z)) * 5)) * 6 * TICK;
      if (f.t < f.wait) return true;
      if (!p || p.down || p.bed) return rest(0.4, 0.6), true;
      // 성나지 않은 곰은 물러서면 봐준다
      if (b.kind === "bear" && !r.angry && this.gapTo(b, p) > 2.9) return rest(0.5, 1), true;
      return become(f, "charge", q.act), this.events.push({ type: "charge", target: b.id, act: f.act! }), true;
    }
    const [hx, hz] = dirOf(f.yaw), gone = ((b.x - (f.lx ?? b.x)) * hx + (b.z - (f.lz ?? b.z)) * hz) / TICK, u = q.lunge, on = !!u && f.t >= u.from && f.t < u.to;
    (f.lx = b.x), (f.lz = b.z);
    if (on) {
      // 내닫는 동안에는 조금만 돌 수 있다. 물가에서는 멈춘다. 바짝 붙으면 멈춰 선다(뚫고 지나가지 않는다)
      if (p && u.turn && !p.down) f.yaw += Math.max(-u.turn * TICK, Math.min(u.turn * TICK, turnTo(f.yaw, yawOf(p.x - b.x, p.z - b.z))));
      const [dx, dz] = dirOf(f.yaw), close = !q.crash && this.players.some((o) => !o.down && this.beside(b, o) < b.r + 0.46), deep = !!this.pond && this.pond.edge(b.x + dx * 0.7, b.z + dz * 0.7) < 0.15 && !this.bears(b.x + dx * 0.7, b.z + dz * 0.7, b.mass, 0.05), k = close || deep ? 0 : u.pace * (b.state.wet > 0 ? 0.95 : 1);
      // 무엇을 받으면 느려졌다가 다시 힘을 낸다. 무거운 것은 오래 밀지 못한다
      const more = f.t < 0.1 || !k ? 99 : 26 * TICK, gx = dx * k - b.vx, gz = dz * k - b.vz, g = Math.hypot(gx, gz), part = g > more ? more / g : 1;
      (b.vx += gx * part), (b.vz += gz * part), (b.thrower = 0);
      if (q.crash && !deep && f.t > 0.2 && gone < u.pace * 0.5 && !this.players.some((o) => this.beside(b, o) < b.r + 0.5)) {
        // 무엇에 들이받았다: 나무 울타리면 부수고, 저는 한참 어지럽다
        const wall = this.fenceAhead(b, b.x + dx, b.z + dz);
        if (wall && wall.fix!.name !== "dike") this.damage(wall, 26);
        this.events.push({ type: "bump", target: b.id, power: 9, x: b.x, y: b.y, z: b.z }), this.events.push({ type: "reel", target: b.id });
        return (f.cool = 2.8), (f.act = undefined), become(f, "stun", 2), true;
      }
    } else (b.vx *= 0.8), (b.vz *= 0.8);
    for (const [i, h] of q.hits.entries()) {
      if (f.t < h.from || f.t > h.to) continue;
      for (const o of this.players) {
        if (o.down || o.bed || f.hits?.includes(o.id * 10 + i) || Math.abs(o.y - b.y) > 0.85 || this.gapTo(b, o) > h.reach || (h.arc < 6 && Math.abs(turnTo(f.yaw + (h.side ?? 0), yawOf(o.x - b.x, o.z - b.z))) > h.arc / 2 && this.gapTo(b, o) > 0.05)) continue;
        if (this.walls.between(b.x, b.z, o.x, o.z, b.y + 0.7)) continue;
        (f.hits ??= []).push(o.id * 10 + i);
        if (!h.hurt) {
          // 포효: 밀려나기만 한다
          const l = Math.hypot(o.x - b.x, o.z - b.z) || 1;
          (o.gx += ((o.x - b.x) / l) * 7 * h.push), (o.gz += ((o.z - b.z) / l) * 7 * h.push);
          continue;
        }
        const was = o.health, dodged = o.struck.includes(-9), shield = o.act === "guard" && this.facing(o, b.x, b.z);
        this.wound(o, h.hurt, b.x, b.z, true, h.push);
        // 받아쳤으면 크게 흔들린다
        if (!dodged && o.struck.includes(-9)) this.rattle(b, b.hp * 0.1);
        if (f.mood !== "charge") return true;
        // 돌진을 방패로 막으면 멧돼지가 튕겨 어지럽다
        if (shield && o.health >= was - 2 && q.crash) return this.events.push({ type: "reel", target: b.id }), (f.cool = 2.4), (f.act = undefined), (b.vx *= -0.5), (b.vz *= -0.5), become(f, "stun", 1.6), true;
        if (q.crash) return rest(q.rest + 0.3, q.cool), true;
      }
    }
    if (f.t < f.wait) return true;
    // 성이 나면 돌진을 잇는다. 두 번까지다
    if (p && !p.down && q.again && r.angry && (f.chain ?? 0) < 1 && this.gapTo(b, p) > 1 && this.dice() < q.again) return (f.chain = 1), this.threaten(b, f, f.act!, p, 0.55), true;
    return (f.chain = 0), rest(q.rest, q.cool), true;
  },
  /** 쫓거나 덤빌지 정한다. 무엇을 했으면 참이다. */
  provoke(this: World, b: Body, f: Life, c: CreatureDef): boolean {
    const r = f.raid!, p = this.rival(b, f, c);
    if (!p || r.leave || f.cool > 0) return false;
    const d = this.gapTo(b, p), near = b.kind === "bear" ? 2.7 : 1.9;
    if (!r.angry && d > near) return false;
    // 타는 횃불을 든 사람에게는 덤비지 못하고 물러난다. 성난 것은 참지 않는다
    if (!r.angry && p.hold >= 0 && this.bodies[p.hold].state.burn > 0) return this.spook(b, f, p.x, p.z), true;
    // 높은 데 있거나 벽 너머면 치지 않고 돌아갈 길을 찾는다
    const shut = Math.abs(p.y - b.y) > 0.85 || this.walls.between(b.x, b.z, p.x, p.z, b.y + 0.7), act = shut ? null : this.plan(b, f, p);
    if (act) return this.threaten(b, f, act, p), true;
    // 닿는 거리가 아니면 쫓아간다
    if (f.mood === "run" && f.path?.length && f.t < 0.5) return false;
    if (!this.thinks()) return false;
    const way = this.trespass(b.kind as Guest, () => this.route(b, p.x, p.z, b.r + 0.9, 1500, 18));
    if (way?.length) return (f.path = way), (f.stuck = 0), (f.prey = p.id), become(f, "run"), true;
    return (f.cool = 0.8), false;
  },
  /** 맞은 만큼 비틀거림이 쌓인다. 차면 한참 빈틈을 보인다. */
  rattle(this: World, b: Body, n: number): void {
    const f = b.life!, most = POISE[b.kind as Guest];
    if (!most || !f.raid || f.mood === "down" || f.mood === "vault") return;
    // 비틀거리는 동안 맞은 것은 다음 비틀거림에 넣지 않는다
    if (f.mood === "stun") return void (f.poise = 0);
    f.poise = (f.poise ?? 0) + n / b.hp;
    // 달아날 만큼 다쳤으면 비틀거리지 않고 바로 달아난다
    if (f.poise < most || b.left < b.hp * FLEE[b.kind as Guest]!) return;
    (f.poise = 0), (f.act = undefined), (f.chain = 0), (f.cool = REEL + 0.5), become(f, "stun", REEL), this.events.push({ type: "reel", target: b.id });
  },
  /** 얻어맞아 성이 났다. */
  enrage(f: Life, by: Player): void { (f.raid!.angry = ANGER), (f.prey = by.id); },
};
