// 조류의 움직임: 하늘을 맴돌고, 내려앉아 쪼고, 놀라면 날아오른다. World에 붙는 함수들이다.
import { become, type CreatureDef } from "./creatures";
import { type Body, dirOf, type Life, TICK, turnTo, yawOf } from "./types";
import type { Guest } from "./visits";
import type { World } from "./world";

/** 맴도는 높이와 반지름(높으면 화면 위로 벗어나 겨눌 수 없다), 사람이 이보다 가까우면 날아오른다. */
const HIGH = 2.9, WIDE = 4, SHY = 3.1;
export const fowl = {
  /** 날거나 뛰어넘는 동안에는 물건의 움직임(drift)을 하지 않으므로, 굳은 시간과 불과 얼음은 여기서 흐른다. 언 새는 떨어진다. */
  hang(this: World, b: Body): void {
    if (b.gone > 0 || b.by) return;
    b.still = Math.max(0, b.still - TICK);
    this.age(b);
    if (b.gone <= 0 && b.state.ice! > 0 && b.life!.mood === "fly") (b.vx *= 0.3), (b.vz *= 0.3), become(b.life!, "stun", 0.6);
  },
  flying(this: World, b: Body, f: Life, c: CreatureDef): void {
    const r = f.raid;
    if (f.mood === "down") return void (f.t >= f.wait && (r && (r.phase = "away"), this.rouse(b, f)));
    if (f.mood === "stun") return void (f.t >= f.wait && become(f, "idle", 0));
    if (!r) return;
    f.shy = Math.max(0, (f.shy ?? 0) - TICK);
    if ((r.t -= TICK) <= 0 || b.state.burn > 0) r.phase = "away";
    const near = this.players.some((p) => !p.down && !p.bed && !this.veiled(p) && Math.hypot(p.x - b.x, p.z - b.z) < SHY);
    if (f.mood !== "fly") {
      // 앉아 있는 동안
      if (near || f.shy > 0 || r.phase === "away" || this.pouring > 0.3) return this.takeoff(b, f);
      if (b.y > this.under(b.x, b.z, b.y, b) + 0.03) return;
      if (f.mood !== "eat") return void (f.t >= f.wait && this.takeoff(b, f));
      const q = r.goal!, t = this.bodies[q.id];
      // 먹을 것이 없어 쉬는 중: 땅을 쪼다가 날아오른다
      if (q.what === "rest") return void (f.t >= f.wait && ((r.scares -= 1), this.takeoff(b, f)));
      if (t.gone > 0) return this.takeoff(b, f);
      f.yaw += turnTo(f.yaw, yawOf(q.x - b.x, q.z - b.z)) * 0.2;
      if ((this.n + b.id) % 40 === 0) this.events.push({ type: "munch", target: b.id, kind: "crow" });
      if (f.t < f.wait) return;
      this.devour("crow", q, b.id), this.mark(b.x, b.z, f.yaw, "crow");
      (r.goal = undefined), (r.phase = "away");
      return this.takeoff(b, f);
    }
    // ---- 나는 동안
    let tx: number, tz: number, high = HIGH + Math.sin(this.n * 0.03 + b.id) * 0.3, pace = 5.2;
    if (r.phase === "away") {
      const [dx, dz] = dirOf(f.yaw);
      (tx = b.x + dx * 4), (tz = b.z + dz * 4), (high = 11), (pace = 6.4);
      if (b.y > 9 || b.x < -6 || b.z < -6 || b.x > this.wide + 6 || b.z > this.deep + 6) return void ((b.gone = 1e9), this.events.push({ type: "left", target: b.id, kind: "crow" }));
    } else if (r.phase === "land") {
      const q = r.goal!, d = Math.hypot(q.x - b.x, q.z - b.z), rest = q.what === "rest", on = rest ? this.walls.floor(q.x, q.z, 3) : 0;
      if ((!rest && this.bodies[q.id].gone > 0) || this.watched("crow", q.x, q.z) || this.players.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < SHY)) return void ((r.goal = undefined), (r.phase = "circle"), become(f, "fly", 2));
      (tx = q.x), (tz = q.z), (high = Math.min(b.y, on + Math.max(0, (d - 0.35) * 0.9))), (pace = Math.max(1.6, Math.min(5.2, d * 2)));
      if (d < 0.42 && b.y < on + 0.25) return void ((b.y = on), (b.vx = b.vy = b.vz = 0), become(f, "eat", rest ? 5 + this.dice() * 6 : 6));
    } else {
      // 밭 위를 맴돌며 내려앉을 자리를 본다
      const a = this.n * TICK * 1.05 + b.id * 2.1;
      (tx = r.hx! + Math.cos(a) * WIDE), (tz = r.hz! + Math.sin(a) * WIDE);
      if (f.t > f.wait && Math.hypot(b.x - r.hx!, b.z - r.hz!) < WIDE + 2) {
        const taken = (id: number) => this.solid.some((o) => o !== b && o.kind === "crow" && o.gone <= 0 && o.life?.raid?.goal?.id === id);
        const q = r.full > 0 ? this.lures("crow", r.hx!, r.hz!).find((g) => !taken(g.id) && Math.hypot(g.x - r.hx!, g.z - r.hz!) < 12 && !this.players.some((p) => Math.hypot(p.x - g.x, p.z - g.z) < SHY + 0.6)) : undefined;
        if (q) (r.goal = q), (r.phase = "land"), become(f, "fly");
        else {
          // 쪼아 먹을 데가 없으면 둘레의 땅이나 바위, 울타리 위에 내려앉아 쉰다
          if (!r.looked && this.sown().length) this.events.push({ type: "balk", target: b.id, x: b.x, z: b.z });
          const at = this.haunt("crow", r.hx!, r.hz!, 9);
          r.looked = true;
          if (at && !this.players.some((p) => Math.hypot(p.x - at[0], p.z - at[1]) < SHY + 1)) (r.goal = { what: "rest", id: -1, x: at[0], z: at[1] }), (r.phase = "land"), become(f, "fly");
          else become(f, "fly", 2);
        }
      }
    }
    const want = yawOf(tx - b.x, tz - b.z), turn = Math.max(-1, Math.min(1, turnTo(f.yaw, want) * 3)) * 3.4 * TICK;
    f.yaw += r.phase === "land" ? turnTo(f.yaw, want) * 0.12 : turn;
    f.spin = r.phase === "land" ? 0 : turn / TICK;
    const [dx, dz] = r.phase === "land" && Math.hypot(tx - b.x, tz - b.z) < 2.5 ? [(tx - b.x) / (Math.hypot(tx - b.x, tz - b.z) || 1), (tz - b.z) / (Math.hypot(tx - b.x, tz - b.z) || 1)] : dirOf(f.yaw);
    (b.x += dx * pace * TICK), (b.z += dz * pace * TICK), (b.vy = Math.max(-3.2, Math.min(2.8, (high - b.y) * 2.4))), (b.y += b.vy * TICK);
    (b.vx = dx * pace), (b.vz = dz * pace);
  },
  /** 날아오른다. 두 번 쫓기면 돌아간다. */
  takeoff(this: World, b: Body, f: Life): void {
    const r = f.raid!;
    r.goal = undefined;
    if (r.phase !== "away") r.phase = ++r.scares >= 3 ? "away" : "circle";
    f.shy = 0;
    // 놀란 쪽의 반대로 난다
    const p = this.players.filter((q) => !q.down).sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z))[0];
    if (p && Math.hypot(p.x - b.x, p.z - b.z) < 6) f.yaw = yawOf(b.x - p.x, b.z - p.z);
    become(f, "fly", 5), this.events.push({ type: "flap", target: b.id });
  },
};
/** 날거나 뛰어넘는 중인가. 그동안은 물건과 벽에 부딪히지 않는다. */
export const aloft = (b: Body): boolean => b.life?.mood === "fly" || b.life?.mood === "vault";
export type { Guest };
