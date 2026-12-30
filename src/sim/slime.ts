// 슬라임. World에 붙는 함수들이다 (world.ts가 모은다).
import { perk } from "./calling";
import { maxHealth, mod } from "./growth";
import { calm, soak } from "./matter";
import { type Liquid, LIQUIDS, POOL } from "./stuff";
import { type Item, isCrop } from "./items";
import { type Body, dirOf, type Foe, KINDS, type Mood, type Player, type Puddle, RULES, TICK, turnTo, yawOf, type Zone } from "./types";
import { napping } from "./spells";
import type { World } from "./world";
export const slime = {
  /** 지역에 정해진 수만큼 몹을 채운다. */
  stock(this: World, q: Zone & { t: number }): void {
    if ((q.t -= TICK) > 0) return;
    q.t = q.every;
    const n = this.zones.indexOf(q);
    if (this.solid.filter((b) => b.foe?.zone === n && b.gone <= 0).length >= q.max + (this.dark ? 2 : 0)) return;
    for (let k = 0; k < 12; k++) {
      const x = q.x0 + 1 + this.dice() * (q.x1 - q.x0 - 2), z = q.z0 + 1 + this.dice() * (q.z1 - q.z0 - 2), [sx, sz] = this.walls.settle(x, z, 0.6, 0, 0.9);
      if (Math.hypot(sx - x, sz - z) > 0.01 || this.players.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
      // 쓰러진 자리를 다시 쓴다
      const old = this.solid.find((b) => b.foe && b.gone > 0), b = old ?? this.add(q.foe, x, z);
      if (this.crowd(b, x, z, 0)) continue;
      Object.assign(b, { gone: 0, hp: KINDS.slime.hp, left: KINDS.slime.hp, x, y: 0, z, vx: 0, vy: 0, vz: 0, state: calm() });
      b.foe = { mood: "idle", t: 0, wait: 0.6 + this.dice(), yaw: this.dice() * 6.28, prey: 0, tx: x, tz: z, cx: 0, cz: 0, zone: n, cool: 1.5, jolt: 0, soak: null, full: 0, alert: 0 };
      this.events.push({ type: "spawn", target: b.id });
      q.t = 0.3;
      return;
    }
  },
  /** 소리가 나면 가까운 몹이 돌아본다. */
  noise(this: World, x: number, z: number): void {
    for (const b of this.solid) if (b.foe && b.gone <= 0 && Math.hypot(b.x - x, b.z - z) < 8) {
      b.foe.alert = 4;
      if (b.foe.mood === "idle" && !b.foe.prey) (b.foe.yaw = yawOf(x - b.x, z - b.z)), (b.foe.wait = Math.min(b.foe.wait, b.foe.t + 0.5));
    }
  },
  /** 액체를 빨아들인다. 다른 것을 머금고 있으면 먼저 그것을 밀어낸다. */
  drink(this: World, b: Body, f: Foe, liquid: Liquid, k: number): void {
    if (f.soak && f.soak !== liquid && f.full > 0) {
      f.full = Math.max(0, f.full - k);
      if (f.full > 0) return;
    }
    if (f.soak !== liquid || f.full < 0.05) this.events.push({ type: "drink", target: b.id, liquid });
    f.soak = liquid;
    f.full = Math.min(1, f.full + k);
    const life = KINDS.slime.hp + LIQUIDS[liquid].into.life * f.full;
    b.left = Math.min(life, b.left + Math.max(0, life - b.hp) + (liquid === "water" ? k * 12 : 0));
    b.hp = life;
  },
  scorching(this: World, x: number, z: number, m: number): boolean {
    return this.flames.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + m);
  },
  mind(this: World, b: Body, f: Foe): void {
    const into = f.soak && f.full > 0 ? LIQUIDS[f.soak].into : null, glide = !!into?.glide && f.full > 0.3, burning = b.state.burn > 0;
    if (into) {
      // 불타는 기름은 빨리 닳는다. 물은 불을 막는다
      f.full = Math.max(0, f.full - TICK * (burning && f.soak === "oil" ? 0.22 : 1 / into.keep));
      const life = KINDS.slime.hp + into.life * f.full;
      (b.hp = life), (b.left = Math.min(b.left, life));
      if (f.soak === "water" && f.full > 0.1 && !burning) b.state.wet = Math.max(b.state.wet, 1);
      if (f.soak === "oil" && !burning) b.state.oil = 1;
      if (f.full <= 0) f.soak = null;
    }
    f.alert = Math.max(0, f.alert - TICK);
    if (b.state.ice) return;
    // 잠든 동안은 꼼짝하지 않는다
    if (napping(this, b) && f.mood !== "leap") return void ((f.mood = "stun"), (f.t = 0), (f.wait = 0.4), (f.prey = 0));
    // 코어는 몸속을 떠돈다. 퍼져 있을 때는 가운데에 떠올라 멈춘다
    const s = this.n * TICK, calmly = f.mood === "splat" || f.mood === "stun", wx = calmly ? 0 : Math.sin(s * 1.9 + b.id) * 0.2, wz = calmly ? 0 : Math.cos(s * 1.4 + b.id * 2) * 0.2;
    (f.cx += (wx - f.cx) * 0.12), (f.cz += (wz - f.cz) * 0.12);
    f.jolt = Math.max(0, f.jolt - TICK * 3);
    if (b.still > 0) return;
    f.t += TICK;
    f.cool -= TICK;
    // 머금은 만큼 무겁다
    b.mass = KINDS.slime.mass + 9 * f.full;
    const q = this.zones[f.zone], inside = (x: number, z: number, m = 0) => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m;
    let prey: Player | null = null, near = Infinity;
    for (const p of this.players) {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      // 몸이 가벼운 사람은 늦게 알아챈다
      if (!p.down && !this.veiled(p) && d < near && d < (f.alert > 0 ? 11 : 7.5) - 0.4 * mod(p.stats.dex) - perk(p, "hush") && inside(p.x, p.z, 1.2)) (near = d), (prey = p);
    }
    f.prey = prey?.id ?? 0;
    const go = (m: Mood, wait = 0) => ((f.mood = m), (f.t = 0), (f.wait = wait));
    // 고인 액체에 닿으면 빨아들인다. 웅덩이는 그만큼 줄어든다. 코앞의 것만 알아챈다
    let pool: Puddle | null = null, dry = 1.9;
    for (const k of this.puddles) {
      const d = Math.hypot(k.x - b.x, k.z - b.z), l = k.liquid ?? "water";
      if (k.burn! > 0 || k.ice! > 0 || k.r < 0.2) continue;
      if (d < k.r + b.r * 0.4 && b.y < 0.2 && f.mood !== "leap" && (f.soak !== l || f.full < 1) && !burning) {
        this.drink(b, f, l, TICK * 0.4);
        k.r = POOL * Math.sqrt(Math.max(0, (k.r / POOL) ** 2 - TICK * 0.12));
      }
      if (d - k.r < dry && inside(k.x, k.z) && !burning && f.full < 0.35) (dry = d - k.r), (pool = k);
    }
    const landed = b.vy <= 0 && b.y <= this.under(b.x, b.z, b.y, b) + 1e-3;
    if (f.mood === "idle") {
      if (prey) f.yaw += turnTo(f.yaw, yawOf(prey.x - b.x, prey.z - b.z)) * 0.08;
      if (f.t < f.wait && !burning) return;
      if (prey && near < 3.4 && f.cool <= 0 && !burning) (f.tx = prey.x), (f.tz = prey.z), go("crouch", 0.62), this.events.push({ type: "crouch", target: b.id });
      else {
        const goal = pool as Puddle | null, home = goal && !prey && dry > -goal.r * 0.5 && this.dice() < 0.5 ? yawOf(goal.x - b.x, goal.z - b.z) : null;
        let a = home ?? (burning ? this.dice() * 6.28 : prey ? yawOf(prey.x - b.x, prey.z - b.z) + (near < 2.2 ? 2.2 : (this.dice() - 0.5) * 0.7) : this.dice() * 6.28);
        // 뜨거운 것에 코가 닿을 만하면 움찔해 아무 데로나 튼다. 돌아갈 길을 찾지는 못한다. 제 몸에 불이 붙으면 허둥대기만 한다
        const [ax, az] = dirOf(a);
        if (!burning && this.scorching(b.x + ax * 0.8, b.z + az * 0.8, 0.45)) a += (this.dice() < 0.5 ? 1 : -1) * (1.2 + this.dice() * 1.9);
        f.yaw = a;
        go("ready", burning ? 0.06 : glide ? 0.12 : 0.2);
      }
    } else if (f.mood === "ready" && f.t >= f.wait) {
      let [dx, dz] = dirOf(f.yaw);
      // 지역 밖으로는 나가지 않는다
      if (!inside(b.x + dx * 1.4, b.z + dz * 1.4)) (dx = (q.x0 + q.x1) / 2 - b.x), (dz = (q.z0 + q.z1) / 2 - b.z), (f.yaw = yawOf(dx, dz)), ([dx, dz] = dirOf(f.yaw));
      const v = (burning ? 4.6 : prey ? 3.6 : 2.4) * (into?.pace ?? 1);
      // 기름진 것은 낮게 미끄러져 간다
      (b.vx = dx * v), (b.vz = dz * v), (b.vy = glide ? 1.8 : 4.9), (b.fly = 0), (b.thrower = 0);
      go("hop");
      this.events.push({ type: "hop", target: b.id });
    } else if (f.mood === "hop" && f.t > 0.1 && landed) (b.vx *= glide ? 0.9 : 0.2), (b.vz *= glide ? 0.9 : 0.2), go("idle", glide ? 0.35 : prey ? 0.25 + this.dice() * 0.3 : 1 + this.dice() * 2);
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
      for (const p of this.players) if (Math.hypot(p.x - b.x, p.z - b.z) < this.splash(b) && p.y < 0.75 && !this.walls.between(b.x, b.z, p.x, p.z, 1)) this.wound(p, 14, b.x, b.z, true);
    } else if ((f.mood === "splat" || f.mood === "stun") && f.t >= f.wait) go("idle", 0.25);
  },
  /** 덮쳤을 때 퍼지는 넓이. */
  splash(this: World, b: Body): number {
    const f = b.foe!;
    return 1.05 + (f.soak ? LIQUIDS[f.soak].into.wide * f.full : 0);
  },
  stagger(this: World, b: Body, t: number, by: Player | null): void {
    const f = b.foe!;
    f.jolt = 1;
    // 맞으면 때린 쪽을 돌아본다
    if (by && f.mood === "idle") f.wait = Math.min(f.wait, f.t + 0.3);
    if (t <= 0 || ((f.mood === "splat" || f.mood === "stun") && f.wait - f.t > t)) return;
    (f.mood = f.mood === "splat" ? "splat" : "stun"), (f.t = 0), (f.wait = t);
  },
  /** 붙잡힌 몬스터가 버둥거린다. 무거울수록, 잡은 사람의 힘이 약할수록 빨리 빠져나간다. */
  wriggle(this: World, b: Body, f: Foe): void {
    const p = this.players.find((q) => q.hold === b.id);
    (f.mood = "stun"), (f.wait = 9), (f.t += TICK * (0.35 + b.mass / ((p?.stats.str ?? 10) * 4)));
    if (!p || f.t < 3.2) return;
    this.free(p, b);
    (f.t = 0), (f.wait = 0.5), (b.y = p.y + 0.4);
    [b.x, b.z] = this.walls.settle(p.x - Math.sin(p.yaw) * (RULES.radius + b.r + 0.05), p.z - Math.cos(p.yaw) * (RULES.radius + b.r + 0.05), b.r, b.y, b.h);
    this.events.push({ type: "wriggle", who: p.id, target: b.id });
  },
  slay(this: World, b: Body): void {
    if (b.gone > 0) return;
    const bearer = b.by ? this.players.find((q) => q.hold === b.id) : undefined;
    if (bearer) this.free(bearer, b);
    // 곁에서 싸운 모두가 똑같이 배운다
    for (const p of this.players) if (!p.down && Math.hypot(p.x - b.x, p.z - b.z) < 14) this.gain(p, "fight", 15), (p.health = Math.min(maxHealth(p), p.health + perk(p, "reap")));
    this.events.push({ type: "slain", target: b.id });
    b.gone = 1e9;
    b.state = calm();
    const n = b.foe!.zone;
    this.zones[n].t = Math.max(this.zones[n].t, this.zones[n].every);
    for (const kind of ["gel", "gel", "core"] as const) this.drop(kind, b.x, b.z);
    // 머금었던 것을 쏟는다
    const f = b.foe!;
    if (f.soak && f.full > 0.2) this.spill(b.x, b.z, 9 * f.full, f.soak);
    (f.soak = null), (f.full = 0), (b.hp = KINDS.slime.hp);
  },
};
