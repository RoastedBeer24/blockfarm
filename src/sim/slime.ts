// 슬라임류의 움직임과 성질: 통통 뛰고, 웅크렸다 덮치고, 액체를 빨아들이고, 코어가 몸속을 떠돈다. World에 붙는 함수들이다.
import { become, type CreatureDef } from "./creatures";
import { type Liquid, LIQUIDS, POOL } from "./stuff";
import { type Body, dirOf, KINDS, type Life, type Mood, type Puddle, RULES, TICK, turnTo, yawOf } from "./types";
import type { World } from "./world";
export const slime = {
  /** 액체를 빨아들인다. 다른 것을 머금고 있으면 먼저 그것을 밀어낸다. */
  drink(this: World, b: Body, f: Life, liquid: Liquid, k: number): void {
    if (f.soak && f.soak !== liquid && f.full > 0) {
      f.full = Math.max(0, f.full - k);
      if (f.full > 0) return;
    }
    if (f.soak !== liquid || f.full < 0.05) this.events.push({ type: "drink", target: b.id, liquid });
    f.soak = liquid;
    f.full = Math.min(1, f.full + k);
    const life = KINDS[b.kind].hp + LIQUIDS[liquid].into.life * f.full;
    b.left = Math.min(life, b.left + Math.max(0, life - b.hp) + (liquid === "water" ? k * 12 : 0));
    b.hp = life;
  },
  /** 머금은 것이 시간이 지나며 닳는다. */
  steep(this: World, b: Body, f: Life): void {
    const into = f.soak && f.full > 0 ? LIQUIDS[f.soak].into : null, burning = b.state.burn > 0;
    if (into) {
      // 불타는 기름은 빨리 닳는다. 물은 불을 막는다
      f.full = Math.max(0, f.full - TICK * (burning && f.soak === "oil" ? 0.22 : 1 / into.keep));
      const life = KINDS[b.kind].hp + into.life * f.full;
      (b.hp = life), (b.left = Math.min(b.left, life));
      if (f.soak === "water" && f.full > 0.1 && !burning) b.state.wet = Math.max(b.state.wet, 1);
      if (f.soak === "oil" && !burning) b.state.oil = 1;
      if (f.full <= 0) f.soak = null;
    }
  },
  /** 코어의 자리. */
  wobble(this: World, b: Body, f: Life): void {
    // 코어는 몸속을 떠돈다. 퍼져 있을 때는 가운데에 떠올라 멈춘다
    const s = this.n * TICK, calmly = f.mood === "splat" || f.mood === "stun", wx = calmly ? 0 : Math.sin(s * 1.9 + b.id) * 0.2, wz = calmly ? 0 : Math.cos(s * 1.4 + b.id * 2) * 0.2;
    (f.cx += (wx - f.cx) * 0.12), (f.cz += (wz - f.cz) * 0.12);
  },
  hopping(this: World, b: Body, f: Life, c: CreatureDef): void {
    const into = f.soak && f.full > 0 ? LIQUIDS[f.soak].into : null, glide = !!into?.glide && f.full > 0.3, burning = b.state.burn > 0;
    const q = this.zones[f.zone] ?? { x0: 0, z0: 0, x1: this.wide, z1: this.deep }, inside = (x: number, z: number, m = 0) => this.roams(f, x, z, m), [prey, near] = this.notice(b, f, c), go = (m: Mood, wait = 0) => become(f, m, wait);
    f.prey = prey?.id ?? 0;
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
      const v = c.pace[burning ? 2 : prey ? 1 : 0] * (into?.pace ?? 1);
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
    const f = b.life!;
    return 1.05 + (f.soak ? LIQUIDS[f.soak].into.wide * f.full : 0);
  },
};
