// 고인 액체: 웅덩이는 한 자리에 붙은 동그라미가 아니라, 서로 밀고 당기는 작은 덩이들이다.
// 같은 것끼리는 끌어당겨 한 몸이 되고 두께를 나누며, 물과 기름은 서로 밀어낸다. 지나가는 것에 쓸려 가고, 벽과 놓인 물건을 돌아 흐른다.
import { isPipe } from "./channel";
import { DEPTH } from "./elements";
import { type Liquid, LIQUIDS, POOL, POUR } from "./stuff";
import { type Body, dirOf, level, type Player, type Puddle, TICK } from "./types";
import { familyOf } from "./creatures";
import type { World } from "./world";

export const weigh = (r: number): number => (r / POOL) ** 2 * POUR;
export const spread = (kg: number): number => POOL * Math.sqrt(Math.max(0, kg) / POUR);
/** 덩이 하나의 무게(kg), 한꺼번에 둘 수 있는 수. */
const DROP = 2.2, MOST = 80;
/** 부은 것이 땅에 닿기까지와, 다 쏟아지기까지 (초). */
export const LAG = 0.2, RUN = 0.38;
/** 흐르는 성질: 땅에 붙잡히는 정도, 함께 움직이려는 정도, 쓸려 가는 정도. */
const FLOW: Record<Liquid, { drag: number; thick: number; swept: number }> = { water: { drag: 1.7, thick: 3, swept: 2.8 }, oil: { drag: 5.5, thick: 9, swept: 1.5 } };
const kind = (q: Puddle): Liquid => q.liquid ?? "water";
export const liquid = {
  /** 쏟는다. 무거울수록 세게 퍼져 나간다. fall은 떨어지기 시작한 높이다: 바로 맞은 자리는 그 높이까지 젖고, 둘레에는 낮은 물보라만 튄다. */
  spill(this: World, x: number, z: number, kg: number, liquid: Liquid, vx = 0, vz = 0, fall = 0.3): void {
    if (kg <= 0) return;
    // 위에서 부은 것이 물건 위에 떨어지면 그 윗면을 적시고 흘러내린다
    if (fall >= DEPTH.fall) { const on = this.perch(x, z, this.walls.land(x, z)); if (on) return this.pourOn(on, x, z, kg, liquid); }
    const area = spread(kg), y = this.walls.land(x, z);
    // 불타는 기름에 물을 부으면 기름이 물에 떠밀려 불이 퍼진다
    if (liquid === "water") for (const q of [...this.puddles]) if ((q.burn ?? 0) > 0 && level(q, y)) {
      const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1;
      if (d > q.r + area) continue;
      if (!q.spring) {
        // 넓게 흩어질 뿐 양은 그대로다. 덩이가 둘로 갈라져 떠밀린다
        const m = weigh(q.r), a = Math.atan2(dz, dx);
        (q.vx = Math.cos(a) * 3), (q.vz = Math.sin(a) * 3);
        if (m > 0.7 && this.puddles.length < MOST) {
          q.r = spread(m / 2), (q.vx = Math.cos(a - 0.6) * 3), (q.vz = Math.sin(a - 0.6) * 3);
          this.puddles.push({ ...q, id: ++this.wells, x: q.x - Math.sin(a) * 0.08, z: q.z + Math.cos(a) * 0.08, vx: Math.cos(a + 0.6) * 3, vz: Math.sin(a + 0.6) * 3 });
        }
      }
      if (kg > 4 || this.n % 8 === 0) this.events.push({ type: "flare", x: q.x, z: q.z, r: q.r });
    }
    // 연못에 떨어진 물은 그 자리에서 물결이 되어 퍼진다
    if (liquid === "water" && this.brim(x, z, y) < 0) {
      this.events.push({ type: "join", x, y, z, kg });
      this.drench(x, z, Math.min(area, 0.26 + kg * 0.06), liquid, 0, fall);
      return;
    }
    const near = kg < 1 ? this.puddles.find((q) => !q.spring && !(q.ice! > 0) && level(q, y) && kind(q) === liquid && weigh(q.r) < DROP * 1.6 && Math.hypot(q.x - x, q.z - z) < q.r + (kg < 0.3 ? 0.4 : 0)) : undefined;
    if (near) {
      // 조금 부은 것은 있던 덩이에 섞인다
      const was = weigh(near.r), k = kg / (was + kg);
      if (kg > 0.15) this.events.push({ type: "join", x, y, z, kg, pool: true });
      (near.x += (x - near.x) * k), (near.z += (z - near.z) * k), (near.r = spread(was + kg)), (near.t = Math.max(near.t, LIQUIDS[liquid].keep)), (near.vx = (near.vx ?? 0) * (1 - k) + vx * k), (near.vz = (near.vz ?? 0) * (1 - k) + vz * k);
    } else {
      const n = Math.min(12, Math.max(1, Math.round(kg / DROP))), r = spread(kg / n);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + this.wells, d = n > 1 ? r * 0.8 * Math.sqrt(i) : 0, out = n > 1 ? 0.9 * Math.sqrt(i / n) * Math.sqrt(kg / 6) : 0;
        let [px, pz] = this.walls.settle(x + Math.cos(a) * d * 0.5, z + Math.sin(a) * d * 0.5, Math.min(0.2, r * 0.5), y, 0.3);
        // 벽 앞에서 쏟아진 것이 벽 너머로 밀려 나오지 않게 한다
        if (d > 0 && this.walls.between(x, z, px, pz, y + 1)) (px = x), (pz = z);
        this.puddles.push({ id: ++this.wells, y: this.walls.land(px, pz), x: px, z: pz, r, t: LIQUIDS[liquid].keep * (0.9 + 0.2 * this.dice()), liquid, vx: vx + Math.cos(a) * out, vz: vz + Math.sin(a) * out });
      }
      if (kg >= 1.5) this.events.push({ type: "splash", x, z, puddle: this.wells });
      this.huddle();
    }
    this.drench(x, z, area + (kg > 4 ? 0.4 : 0), liquid, 0, DEPTH.ring);
    this.drench(x, z, Math.min(area, 0.26 + kg * 0.06), liquid, 0, fall);
    // 슬라임에게 바로 끼얹으면 그만큼 빨아들인다
    if (kg > 1.2) for (const b of this.solid) if (b.life && familyOf(b).soaks && b.gone <= 0 && Math.abs(b.y - y) < 0.9 && Math.hypot(b.x - x, b.z - z) < area + b.r) this.drink(b, b.life, liquid, Math.min(0.5, kg * 0.065));
  },
  /** 쏟아지는 줄기. 날아가는 동안(LAG)이 지나면 땅에 닿아 고이기 시작한다. */
  stream(this: World): void {
    for (const s of this.streams) {
      s.t += TICK;
      const due = s.all * Math.min(1, Math.max(0, (s.t - LAG) / RUN)), ready = due - (s.all - s.kg);
      if (ready < 1.4 && due < s.all) continue;
      const k = Math.min(1, due / s.all), side = (this.dice() - 0.5) * 0.24, kg = Math.min(s.kg, ready), rx = s.x + (s.x1 - s.x) * k - s.fz * side, rz = s.z + (s.z1 - s.z) * k + s.fx * side, on = this.perch(rx, rz, this.walls.land(rx, rz)), [x, z] = on ? [rx, rz] : this.walls.settle(rx, rz, 0.15, this.walls.land(s.x, s.z), 0.4);
      s.kg -= kg;
      // 줄기가 그릇 위에 떨어지면 담기고, 넘친 것만 흐른다
      const into = this.vesselAt(x, z, s.liquid);
      if (into && kg > 1e-6) {
        const room = Math.min(kg, into.cap! - into.fill!.kg);
        this.fillTo(into, into.fill!.kg + room, s.liquid);
        if (kg - room > 0.05) this.spill(x, z, kg - room, s.liquid, s.fx, s.fz, DEPTH.fall);
      } else if (kg > 1e-6) {
        // 홈통에 부으면 이어진 데까지 차오른다
        const pipe = this.tileAt(x, z), over = isPipe(pipe) ? this.charge(pipe, kg, s.liquid) : kg;
        if (over > 0.05 || over === kg) this.spill(x, z, over, s.liquid, s.fx * 2, s.fz * 2, DEPTH.fall);
      }
    }
    this.streams = this.streams.filter((s) => s.t < LAG + RUN);
  },
  /**
   * 물이 스미고 마른다. 이어진 웅덩이의 양이 많을수록 깊어 오래 간다: 1kg은 40초, 8kg은 2분, 24kg은 4분쯤.
   * 가장자리의 얇은 데부터 줄어들고, 비가 오거나 얼어붙는 추위에는 마르지 않는다.
   */
  dry(this: World, dt: number): void {
    const loose = this.puddles.filter((q) => !q.spring && kind(q) === "water" && !(q.ice! > 0));
    if (!loose.length) return;
    // 추운 날에도 불 곁의 웅덩이는 그 자리의 온기에 마른다
    const pace = this.drying(), near = this.seasons && this.flames.length > 0 && this.air() < 12;
    const herd = loose.map((_, i) => i), top = (i: number): number => { while (herd[i] !== i) i = herd[i] = herd[herd[i]]; return i; };
    for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) if (level(loose[i], loose[j].y ?? 0) && Math.hypot(loose[i].x - loose[j].x, loose[i].z - loose[j].z) < (loose[i].r + loose[j].r) * 0.9) herd[top(i)] = top(j);
    const mass = new Map<number, number>();
    loose.forEach((q, i) => mass.set(top(i), (mass.get(top(i)) ?? 0) + weigh(q.r)));
    loose.forEach((q, i) => {
      const m = weigh(q.r), all = mass.get(top(i))!;
      // 다 줄어든 끄트머리가 오래 버티지 않게 한다
      const k = near && this.flames.some((f) => Math.hypot(f.x - q.x, f.z - q.z) < 5) ? this.drying(this.warmth(q.x, q.z, q.y ?? 0), q.x) : this.roofed(q.x) ? this.drying(this.warmth(q.x, q.z, q.y ?? 0), q.x) : pace;
      q.r = spread(Math.max(0, m - (m * Math.max(0.6, all) ** -0.55 * 0.028 + 0.0008) * k * dt));
    });
  },
  /** 마르는 빠르기. 보통 날이 1이다. */
  drying(this: World, t: number = this.air(), x = 0): number {
    if (!this.seasons) return 1;
    if (this.rainAt(x) > 0.1 || t < 0) return 0;
    // 17도가 보통이다. 더우면 두 배까지, 서늘하면 절반까지
    return Math.max(0.4, Math.min(2.2, 2 ** ((t - 17) / 13))) * (this.roofed(x) ? 1 : 1 + 0.5 * this.force("wind"));
  },
  /** 그 자리의 물이 이어질 연못이 있는가 (얼지 않은 물). 음수면 연못 안이다. */
  brim(this: World, x: number, z: number, y = 0): number {
    return this.pond && y < 0.3 && this.ice <= 0.05 ? this.pond.edge(x, z) + 0.2 : 9;
  },
  /** 너무 많아지면 가까운 것끼리 합친다. */
  huddle(this: World): void {
    for (let loose = this.puddles.filter((q) => !q.spring); loose.length > MOST; loose = this.puddles.filter((q) => !q.spring)) {
      let best: [Puddle, Puddle] | null = null, near = Infinity;
      for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) if (kind(loose[i]) === kind(loose[j]) && loose[i].ice! > 0 === loose[j].ice! > 0 && level(loose[i], loose[j].y ?? 0)) {
        const d = Math.hypot(loose[i].x - loose[j].x, loose[i].z - loose[j].z) + loose[i].r + loose[j].r;
        if (d < near) (near = d), (best = [loose[i], loose[j]]);
      }
      if (!best) break;
      this.blend(best[0], best[1]);
    }
  },
  /** b를 a에 합친다. 무게와 움직임은 그대로다. */
  blend(this: World, a: Puddle, b: Puddle): void {
    const m = weigh(a.r), n = weigh(b.r), k = n / (m + n || 1);
    if (!a.spring) {
      (a.x += (b.x - a.x) * k), (a.z += (b.z - a.z) * k);
      (a.vx = (a.vx ?? 0) * (1 - k) + (b.vx ?? 0) * k), (a.vz = (a.vz ?? 0) * (1 - k) + (b.vz ?? 0) * k);
      (a.r = spread(m + n)), (a.t = a.t * (1 - k) + b.t * k);
      if (b.burn) a.burn = Math.max(a.burn ?? 0, b.burn);
      if (b.ice) a.ice = Math.max(a.ice ?? 0, b.ice);
    }
    this.puddles.splice(this.puddles.indexOf(b), 1);
  },
  /** 넘어진 통은 주둥이로 콸콸 쏟고, 금이 간 통은 조금씩 샌다. */
  gush(this: World, b: Body): void {
    const f = b.fill!, cracked = b.hp < 1e6 && b.left < b.hp * 0.6 && f.kg > b.cap! * 0.2;
    if (f.kg <= 0 || b.gone > 0 || b.state.ice! > 0 || (!b.lying && !cracked)) return;
    // 가득할수록 세게 나온다
    f.leak += TICK * (b.lying ? 3 + f.kg * 0.8 : 0.45);
    if (f.leak < 1 && f.leak < f.kg) return;
    const kg = Math.min(f.kg, f.leak), a = b.face ?? 0, ux = b.lying ? -Math.cos(a) : Math.cos(b.id), uz = b.lying ? Math.sin(a) : Math.sin(b.id), far = b.lying ? 0.55 : b.r + 0.08, v = b.lying ? 0.9 + f.kg * 0.09 : 0.2;
    f.leak = 0;
    this.fillTo(b, f.kg - kg);
    const [x, z] = this.walls.settle(b.x + ux * far, b.z + uz * far, 0.15, b.y, 0.3);
    // 머리에 인 그릇에서 새면 든 사람이 젖는다
    if (b.by) return this.drench(b.x, b.z, 0.3, f.liquid, 0, DEPTH.fall), this.spill(b.x, b.z, kg, f.liquid), void this.events.push({ type: "drip", x: b.x, y: b.y, z: b.z, liquid: f.liquid });
    this.spill(x, z, kg, f.liquid, ux * v + b.vx * 0.4, uz * v + b.vz * 0.4);
    this.events.push({ type: "drip", x, y: b.y - 0.6, z, liquid: f.liquid });
  },
  /** 한 순간 흐른다. */
  flow(this: World): void {
    const all = this.puddles, dt = TICK;
    if (!all.some((q) => !q.spring)) return void this.trace();
    const push = (q: Puddle, ax: number, az: number) => {
      if (q.spring || q.ice! > 0) return;
      (q.vx = (q.vx ?? 0) + ax * dt), (q.vz = (q.vz ?? 0) + az * dt);
    };
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], R = a.r + b.r, dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(dx) > R * 1.1 || Math.abs(dz) > R * 1.1 || (a.spring && b.spring) || !level(a, b.y ?? 0)) continue;
      const d = Math.hypot(dx, dz) || 1e-3, ux = d > 1e-3 ? dx / d : Math.cos(a.id), uz = d > 1e-3 ? dz / d : Math.sin(a.id);
      if (d > R * 1.1) continue;
      const same = kind(a) === kind(b);
      if (a.ice! > 0 || b.ice! > 0) {
        if (a.ice! > 0 && b.ice! > 0) {
          // 겹쳐 언 것은 천천히 부풀며 자리를 넓힌다. 그래서 물이 붙어 언 만큼 얼음이 커진다
          const gap = Math.min(R * 0.62 - d, 0.3);
          if (gap > 0.01) for (const [q, k] of [[a, -1], [b, 1]] as const) if (!q.spring) [q.x, q.z] = this.walls.settle(q.x + ux * k * gap * dt * 0.9, q.z + uz * k * gap * dt * 0.9, Math.min(0.34, q.r * 0.6), q.y ?? 0, 0.3);
          continue;
        }
        // 물은 얼음에 끌리지도 막히지도 않고 그 위로 얇게 퍼진다. 살짝 볼록해서 가장자리로 천천히 흘러내린다
        const s = a.ice! > 0 ? a : b, q = s === a ? b : a, k = s === a ? 1 : -1, over = Math.min(1, Math.max(0, (R - d) / (Math.min(a.r, b.r) || 1)));
        if (q.spring || !over) continue;
        if (d < s.r) push(q, ux * k * 0.8, uz * k * 0.8);
        if (kind(q) !== "water") continue;
        // 닿은 만큼 차가움을 주고받는다. 얼음이 많으면 물이 얼고, 물이 많으면 얼음이 녹는다
        const m = weigh(s.r) + 0.1, n = weigh(q.r) + 0.1;
        q.cold = (q.cold ?? 0) + dt * over * 0.75 * (m / (m + n)) * Math.min(1, s.ice! / 5);
        if (!s.spring) s.ice = Math.max(0.01, s.ice! - dt * over * 0.9 * (n / (m + n)));
        if (q.pond) q.cold = 0;
        if (q.cold >= 1) (q.cold = 0), (q.ice = s.ice! * 0.85), (q.t = Math.max(q.t, q.ice + 6)), (q.vx = q.vz = 0);
        continue;
      }
      if (a.spring || b.spring) {
        // 샘에 닿은 같은 것은 샘으로 흘러들고, 다른 것은 그 위에 떠 있는다
        const s = a.spring ? a : b, q = a.spring ? b : a, k = a.spring ? -1 : 1;
        // 연못은 이어진 물가의 모양으로 따로 본다
        if (same && s.pond) continue;
        if (same && !(q.ice! > 0)) d < s.r - q.r * 0.3 ? (q.t = 0) : push(q, ux * k * 3, uz * k * 3);
        continue;
      }
      const m = weigh(a.r) + 0.1, n = weigh(b.r) + 0.1, fa = n / (m + n), fb = m / (m + n);
      // 너무 가까우면 밀어내고, 떨어지려 하면 끌어당긴다. 물과 기름은 밀어내기만 한다
      const rest = R * (same ? 0.62 : 0.92), f = d < rest ? (rest - d) * (same ? 24 : 26) : same ? -(d - rest) * 4.5 : 0;
      push(a, -ux * f * fa * 2, -uz * f * fa * 2), push(b, ux * f * fb * 2, uz * f * fb * 2);
      if (!same) continue;
      // 맞닿은 만큼 함께 움직인다. 그래서 부딪혀 튕기지 않고 한 몸으로 가라앉는다
      const v = Math.min(0.5, FLOW[kind(a)].thick * (d < rest ? 1.6 : 1) * dt), wx = (b.vx ?? 0) - (a.vx ?? 0), wz = (b.vz ?? 0) - (a.vz ?? 0);
      (a.vx = (a.vx ?? 0) + wx * v * fa), (a.vz = (a.vz ?? 0) + wz * v * fa), (b.vx = (b.vx ?? 0) - wx * v * fb), (b.vz = (b.vz ?? 0) - wz * v * fb);
      // 두꺼운 쪽에서 얇은 쪽으로 옮아가고, 마르는 때도 같아진다
      const g = (weigh(a.r) - weigh(b.r)) * 0.5 * Math.min(1, dt * 1.6);
      (a.r = spread(weigh(a.r) - g)), (b.r = spread(weigh(b.r) + g));
      const t = (b.t - a.t) * 0.5 * Math.min(1, dt * 1.2);
      (a.t += t), (b.t -= t);
    }
    // 지나가는 것은 물을 앞과 옆으로 밀어내고, 놓인 것은 자리를 차지한다
    const stir = (x: number, y: number, z: number, vx: number, vz: number, r: number, still: number) => {
      const v = Math.hypot(vx, vz);
      for (const q of all) {
        const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz), R = q.r + r;
        if (q.spring || d > R || Math.abs((q.y ?? 0) - y) > 0.3) continue;
        const k = 1 - d / R, s = FLOW[kind(q)].swept * Math.min(1, 6 / (3 + weigh(q.r))), ux = d > 1e-3 ? dx / d : 0, uz = d > 1e-3 ? dz / d : 0;
        if (v > 0.4) push(q, (vx + ux * v * 0.9) * k * s, (vz + uz * v * 0.9) * k * s);
        const gap = r + q.r * 0.3 - d;
        if (still && gap > 0) push(q, ux * gap * still * Math.min(1, 6 / (3 + weigh(q.r))), uz * gap * still * Math.min(1, 6 / (3 + weigh(q.r))));
      }
    };
    for (const p of this.players) stir(p.x, p.y, p.z, (p.x - (p.ox ?? p.x)) / dt, (p.z - (p.oz ?? p.z)) / dt, 0.26, 0);
    for (const b of this.solid) if (b.gone <= 0 && !b.by) stir(b.x, b.y, b.z, b.vx, b.vz, b.r * (b.kind === "dummy" ? 0.4 : 0.9), b.kind === "torch" ? 0 : 22);
    for (const q of all) {
      if (q.spring) continue;
      if (q.ice! > 0) (q.vx = q.vz = 0);
      else if (q.cold) q.cold = Math.max(0, q.cold - dt * 0.12);
      // 낮은 데로 흐른다. 조금 고인 것은 땅에 붙어 잘 움직이지 않는다
      if (!(q.ice! > 0) && (q.y ?? 0) < 0.3) { const [gx, gz] = this.downhill(q.x, q.z), k = Math.min(1, weigh(q.r) / 1.6) * (kind(q) === "oil" ? 0.5 : 1), g = Math.hypot(gx, gz) * k; if (g > 0.23) push(q, gx * k * (1 - 0.23 / g), gz * k * (1 - 0.23 / g)); }
      // 턱 가까이에서는 낮은 쪽으로 끌려 넘친다
      const y = q.y ?? 0;
      if (y > 0 && !(q.ice! > 0)) for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.walls.land(q.x + ux * q.r * 0.9, q.z + uz * q.r * 0.9) < y) push(q, ux * 4, uz * 4);
      // 물가에 닿은 물은 비탈을 따라 미끄러져 들어가 연못이 된다
      if (this.pond && kind(q) === "water" && !(q.ice! > 0)) {
        const e = this.brim(q.x, q.z, y);
        if (e < q.r * 0.8) {
          const [ux, uz] = this.pond.out(q.x, q.z), m = weigh(q.r), gone = Math.min(m, dt * (0.4 + m * 3.2) * (e < 0 ? 1 - e * 8 : 1 - e / (q.r * 0.8 + 1e-6)));
          push(q, -ux * 3.5, -uz * 3.5), (q.r = spread(m - gone));
          if ((this.n + q.id) % 12 === 0) this.events.push({ type: "join", x: q.x - ux * Math.max(0, e + 0.15), y, z: q.z - uz * Math.max(0, e + 0.15), kg: gone * 12 });
        }
      }
      let vx = q.vx ?? 0, vz = q.vz ?? 0;
      const v = Math.hypot(vx, vz);
      if (v < 0.015) {
        q.vx = q.vz = 0;
        continue;
      }
      const k = Math.min(1, 4 / v) * Math.max(0, 1 - FLOW[kind(q)].drag * dt - (0.12 * dt) / v);
      (vx *= k), (vz *= k);
      const nx = q.x + vx * dt, nz = q.z + vz * dt, [x, z] = this.walls.settle(nx, nz, Math.min(0.34, q.r * 0.6), y, 0.3), hx = x - nx, hz = z - nz, h = Math.hypot(hx, hz);
      if (h > 1e-4) {
        // 벽을 만나면 벽을 따라 흐른다
        const into = -(vx * hx + vz * hz) / h;
        // 부딪힌 물은 조금 되돌아 출렁인다
        if (into > 0) (vx += (hx / h) * into * 1.35), (vz += (hz / h) * into * 1.35);
      }
      Object.assign(q, { x, z, vx, vz });
      if (y > 0 && this.walls.land(x, z) < y) {
        // 턱을 넘은 물은 떨어져 아래에서 퍼진다
        const v2 = Math.hypot(vx, vz) || 1, ux = vx / v2, uz = vz / v2, [x1, z1] = this.walls.settle(x + ux * 0.3, z + uz * 0.3, Math.min(0.34, q.r * 0.6), 0, 0.3);
        this.events.push({ type: "cascade", x, y, z, x1, z1, liquid: kind(q) });
        Object.assign(q, { x: x1, z: z1, y: 0, vx: ux * 1.6, vz: uz * 1.6 });
        this.drench(x1, z1, q.r, kind(q));
      }
    }
    // 가벼운 것은 물살에 떠밀린다
    for (const o of [...this.loot, ...this.solid.filter((b) => !b.fixed && !b.by && b.gone <= 0 && b.mass < 7)]) {
      if ("t" in o && o.t > 1e8) continue;
      const q = all.find((k) => !k.spring && !(k.ice! > 0) && Math.abs((k.y ?? 0) - o.y) < 0.15 && Math.hypot(k.x - o.x, k.z - o.z) < k.r && Math.hypot(k.vx ?? 0, k.vz ?? 0) > 0.25);
      if (!q) continue;
      const k = "mass" in o ? 0.35 : 0.7;
      [o.x, o.z] = this.walls.settle(o.x + q.vx! * k * dt, o.z + q.vz! * k * dt, 0.18, o.y, 0.4);
    }
    // 밭에 닿은 물은 흙에 스민다
    for (const q of all) if (!q.spring && kind(q) === "water" && !(q.ice! > 0) && q.r > 0.1) {
      const b = this.plotAt(q.x, q.z);
      if (b) (b.moist = true), (b.kept = false), (q.r = spread(Math.max(0, weigh(q.r) - dt * 0.5)));
    }
    this.trace();
  },
  /** 사람이 얼마나 움직였는지 재려고 자리를 적어 둔다. */
  trace(this: World): void {
    for (const p of this.players) (p.ox = p.x), (p.oz = p.z);
  },
  /** 들고 있는 그릇을 담가 뜰 수 있는, 더 큰 그릇. */
  tub(this: World, p: Player, b: Body): Body | undefined {
    const [fx, fz] = dirOf(p.yaw);
    return this.solid.find((o) => {
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      return o !== b && o.fill && o.gone <= 0 && !o.by && !o.lying && !(o.state.ice! > 0) && !(o.state.burn > 0) && o.fill.kg >= 0.5 && o.cap! > b.cap! && (b.fill!.kg < 0.5 || b.fill!.liquid === o.fill.liquid) && Math.abs(o.y - p.y) < 0.6 && d < o.r + 0.85 && (dx * fx + dz * fz) / (d || 1) > 0.4 && this.within(p, o.x, o.z, o.r, o.y);
    });
  },
  /** 손이 닿는 웅덩이. */
  pool(this: World, p: Player): Puddle | undefined {
    return this.puddles.filter((q) => (!q.pond || this.open(p.x, p.z)) && !(q.burn! > 0) && !(q.ice! > 0) && q.r > 0.24 && level(q, p.y) && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.3 && this.within(p, q.x, q.z, q.r)).sort((a, b) => (b.spring ?? 0) - (a.spring ?? 0) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  },
  /** 둘레의 같은 액체를 want(kg)까지 떠낸다. 뜬 만큼을 준다. 샘은 줄지 않는다. */
  ladle(this: World, x: number, z: number, y: number, reach: number, liquid: Liquid, want: number): number {
    let got = 0;
    for (const q of this.puddles.filter((o) => level(o, y) && kind(o) === liquid && !(o.burn! > 0) && !(o.ice! > 0) && Math.hypot(o.x - x, o.z - z) < o.r + reach).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))) {
      if (q.spring) return want;
      const n = Math.min(want - got, weigh(q.r));
      (got += n), (q.r = spread(weigh(q.r) - n));
      if (got >= want - 1e-6) break;
    }
    this.puddles = this.puddles.filter((q) => q.spring || q.r > 0.06);
    return got;
  },
};
