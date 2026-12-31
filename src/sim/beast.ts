// 짐승류의 움직임: 풀을 뜯고, 돌아다니고, 먹이를 든 사람을 따라가고, 놀라면 달아난다. World에 붙는 함수들이다.
import { become, type Creature, type CreatureDef, CREATURES } from "./creatures";
import type { Item } from "./items";
import { type Body, dirOf, type Life, type Player, RULES, TICK, turnTo, yawOf } from "./types";
import { NATURE } from "./matter";
import { owned } from "./stock";
import type { World } from "./world";

/** 한 번에 달아나는 거리, 먹이를 든 사람에게 다가가 서는 거리, 따라가던 사람을 잊는 거리. */
const BOLT = 5, HEEL = 1.15, FOLLOW = 13;
export const beast = {
  /** 그쪽에서 놀라 달아난다. */
  startle(this: World, b: Body, x: number, z: number): void {
    const f = b.life!;
    if (f.mood === "down") return;
    (f.tx = x), (f.tz = z), (f.shy = 1.4);
  },
  /** 돌아다닐 다음 자리. 지역 밖에 나와 있으면 안쪽으로 돌아간다. */
  stroll(this: World, b: Body, f: Life): [number, number] {
    const q = this.zones[f.zone];
    if (q && !this.roams(f, b.x, b.z)) {
      const x = Math.max(q.x0 + 1.5, Math.min(q.x1 - 1.5, b.x)), z = Math.max(q.z0 + 1.5, Math.min(q.z1 - 1.5, b.z)), d = Math.hypot(x - b.x, z - b.z), k = Math.min(1, 9 / (d || 1));
      return [b.x + (x - b.x) * k, b.z + (z - b.z) * k];
    }
    // 몰려다니는 것은 무리 쪽으로 간다
    const mates = CREATURES[b.kind as Creature].flock ? this.solid.filter((o) => o !== b && o.kind === b.kind && o.gone <= 0 && o.life?.zone === f.zone) : [];
    if (mates.length && this.dice() < 0.65) return [mates.reduce((a, o) => a + o.x, 0) / mates.length + (this.dice() - 0.5) * 3.4, mates.reduce((a, o) => a + o.z, 0) / mates.length + (this.dice() - 0.5) * 3.4];
    const far = 1.5 + this.dice() * 4, [dx, dz] = dirOf(this.dice() * 6.28);
    return [b.x + dx * far, b.z + dz * far];
  },
  walking(this: World, b: Body, f: Life, c: CreatureDef): void {
    const burning = b.state.burn > 0;
    // 목장의 가축이 밀려서 울타리를 넘었으면, 보는 사람이 없을 때 풀밭에 돌아와 있다
    if (f.kept && (this.n + b.id) % 120 === 0 && !b.by && !this.roams(f, b.x, b.z, 1.2) && !this.players.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < 16)) { const q = this.zones[f.zone]; [b.x, b.z] = this.walls.settle((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, b.r, 0, b.h), (b.y = b.vx = b.vz = 0), (f.path = []); }
    // 물에는 들어가지 않는다. 밀려 들어갔으면 나온다
    if (this.pond && b.y < 0.05 && f.mood !== "vault" && this.pond.edge(b.x, b.z) < 0 && !this.bears(b.x, b.z, b.mass)) { const [ux, uz] = this.pond.out(b.x, b.z); if (b.vx * ux + b.vz * uz < 2.6) (b.vx += ux * 24 * TICK), (b.vz += uz * 24 * TICK); }
    if (f.raid) return this.raiding(b, f, c);
    if (f.mood === "down") return void (f.t >= f.wait && this.rouse(b, f));
    // 다친 데는 천천히 낫는다
    if (b.left < b.hp && !burning && (this.n + b.id) % 180 === 0) b.left = Math.min(b.hp, b.left + 1);
    if (f.mood === "stun") return void (f.t >= f.wait && become(f, "idle", 0.2));
    // 던져지거나 밀려 나는 동안은 발을 딛지 못한다
    if (b.y > this.under(b.x, b.z, b.y, b) + 0.03 || b.hurled) return;
    f.shy = Math.max(0, (f.shy ?? 0) - TICK);
    // 불이 가까우면 그쪽에서 달아난다. 몸에 불이 붙으면 아무 데로나 내닫는다
    const fire = this.flames.find((q) => q.id !== b.id && Math.hypot(q.x - b.x, q.z - b.z) < q.r + 1.6 && !this.walls.between(b.x, b.z, q.x, q.z, b.y + 0.6));
    if (fire && !burning) (f.tx = fire.x), (f.tz = fire.z), (f.shy = 0.6);
    if (burning && f.mood !== "run" && f.cool <= 0) { const [dx, dz] = dirOf(this.dice() * 6.28); (f.tx = b.x + dx), (f.tz = b.z + dz), (f.shy = 0.6); }
    const go = (m: "walk" | "run", way: [number, number][]) => ((f.path = way), (f.stuck = 0), become(f, m));
    if (f.shy! > 0 && f.mood !== "run" && f.cool <= 0 && this.thinks()) {
      const way = this.refuge(b, f.tx, f.tz, BOLT);
      if (way.length) return void go("run", way);
      // 갈 데가 없으면 잠깐 움츠렸다가 다시 본다
      return (f.cool = 0.5), become(f, "idle", 0.5);
    }
    // 좋아하는 것을 든 사람을 따라간다. 길은 반 초마다 다시 찾는다
    const holds = (p: Player) => !p.down && (!f.kept || this.roams(f, p.x, p.z, 1.4)) && !!c.likes?.includes(p.grip as Item), was = this.players.find((p) => p.id === f.prey), [who] = this.notice(b, f, c);
    // 따라가던 사람은 울타리를 돌아가느라 멀어져도 잊지 않는다
    const lure = f.mood === "run" ? null : was && holds(was) && Math.hypot(was.x - b.x, was.z - b.z) < FOLLOW ? was : who && holds(who) ? who : null, near = lure ? Math.hypot(lure.x - b.x, lure.z - b.z) : Infinity;
    f.prey = lure?.id ?? 0;
    if (lure) {
      if (near < HEEL) {
        f.path = [];
        if (f.mood === "walk") become(f, "idle", 1);
        f.wait = Math.max(f.wait, f.t + 0.6), (f.yaw += turnTo(f.yaw, yawOf(lure.x - b.x, lure.z - b.z)) * 0.1);
      } else if (((this.n + b.id) % 30 === 0 || (f.mood === "idle" && !f.path?.length && (this.n + b.id) % 10 === 0)) && this.thinks()) {
        const way = this.route(b, lure.x, lure.z, HEEL);
        if (way) go("walk", way);
      }
    } else if (f.hen && f.mood === "idle") {
      if (f.t >= f.wait && this.thinks()) return this.henAct(b, f);
    } else if (f.stock && f.mood === "idle") {
      if (f.t >= f.wait && this.thinks()) return this.stockAct(b, f);
    } else if (f.mood === "idle" && f.t >= f.wait && this.thinks()) {
      const [x, z] = this.stroll(b, f), way = this.roams(f, x, z) || !this.roams(f, b.x, b.z) ? this.route(b, x, z, 1) : null;
      way ? go("walk", way) : become(f, "idle", 0.5);
    }
    if (f.mood !== "walk" && f.mood !== "run") return;
    if (!f.path?.length || (lure && near < HEEL)) return become(f, "idle", f.mood === "run" ? 0.8 : owned(f) ? (this.housed(b.x, b.z) || this.clock > 1100 ? 0.15 : 1.5 + this.dice() * 4) : 2 + this.dice() * 4);
    // 먹이를 든 사람이 멀면 서둘러 온다
    let rest = Math.hypot(f.path[0][0] - b.x, f.path[0][1] - b.z);
    for (let i = 1; lure && i < f.path.length; i++) rest += Math.hypot(f.path[i][0] - f.path[i - 1][0], f.path[i][1] - f.path[i - 1][1]);
    this.stride(b, f, c, lure && rest > 3 ? 1.75 : 1);
  },
  /** 길의 다음 점으로 한 걸음 나아간다. haste는 서두르는 몫이다. */
  stride(this: World, b: Body, f: Life, c: CreatureDef, haste = 1): void {
    const to = f.path?.[0], burning = b.state.burn > 0;
    if (!to) return become(f, "idle", 0.3);
    const dx = to[0] - b.x, dz = to[1] - b.z, d = Math.hypot(dx, dz);
    if (d < 0.14) return void f.path!.shift();
    f.yaw += Math.max(-1, Math.min(1, turnTo(f.yaw, yawOf(dx, dz)) * 6)) * (f.mood === "run" ? 9 : 5) * TICK;
    // 막 돌아서는 동안은 느리다. 땅에 끌리는 만큼을 더해 준다
    const v = c.pace[burning ? 2 : f.mood === "run" ? 1 : 0] * haste * Math.max(0.15, 1 - Math.abs(turnTo(f.yaw, yawOf(dx, dz))) / 1.6) * (b.state.wet > 0 ? 0.9 : 1), drag = this.slippery(b.x, b.z, b.y, b.mass) ? 0 : RULES.drag * NATURE[b.mat].grip * TICK, k = Math.min(v, d / TICK) + drag;
    // 막혀서 나아가지 못하면 길을 다시 찾는다
    const gone = Math.hypot(b.x - (f.lx ?? b.x), b.z - (f.lz ?? b.z)) / TICK;
    (f.stuck = gone < v * 0.3 && f.t > 0.15 ? (f.stuck ?? 0) + TICK : 0), (f.lx = b.x), (f.lz = b.z);
    if (f.stuck > 0.5) return (f.path = []), (f.jam = this.n + 180), become(f, "idle", 0.2 + this.dice() * 0.6);
    // 옆에서 밀린 힘은 남긴다: 제 발로는 가려는 빠르기까지만 바꾼다
    const gx = (dx / d) * k - b.vx, gz = (dz / d) * k - b.vz, g = Math.hypot(gx, gz), most = 0.6 + drag;
    (b.vx += g > most ? (gx / g) * most : gx), (b.vz += g > most ? (gz / g) * most : gz), (b.thrower = 0);
  },
};
