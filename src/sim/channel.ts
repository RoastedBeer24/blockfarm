// 물길: 홈통을 이으면 물이 흐르고, 옆에 붙은 밭을 적신다. 손펌프와 물레방아가 연못의 물을 올린다. World에 붙는 함수들이다 (docs/build.md 4장).
// 물의 양은 늘거나 줄지 않는다: 부은 만큼 담기고, 밭이 마신 만큼, 넘치고 마른 만큼만 빠진다.
import { fed } from "./crops";
import type { Liquid } from "./stuff";
import { isTile, SIDES } from "./tiles";
import { type Body, type Player, TICK } from "./types";
import type { World } from "./world";

/** 홈통 한 칸에 담기는 양, 밭 한 칸이 마시는 양 (kg). */
export const TROUGH = 2, SIP = 0.5;
/** 물이 고르게 퍼지는 빠르기 (한 순간에 옮겨 가는 몫). */
const EVEN = 0.3;
/** 펌프질 한 번에 오르는 양과 이어서 하는 번수, 물레방아가 1초에 올리는 양과 도는 시간 (분). */
const STROKE = 2, WHEEL = 1.5, MORNING: [number, number] = [360, 660];
export const STROKES = 5;
export const isPipe = (b: Body | undefined): b is Body => !!b && isTile(b) && (b.fix!.name === "trough" || b.fix!.name === "sluice");
/** 물이 지나가는가: 닫힌 마개와 언 물은 막는다. */
const flows = (b: Body): boolean => (b.fix!.name === "trough" || !!b.open) && !(b.state.ice! > 0);
export const channel = {
  pipes(this: World): Body[] {
    return this.tiles.filter((b) => b.gone <= 0 && isPipe(b));
  },
  /** 이어진 홈통. */
  piped(this: World, b: Body): Body[] {
    return SIDES.map(([dx, dz]) => this.tileAt(b.x + dx, b.z + dz)).filter(isPipe);
  },
  /** 홈통에 붓는다. 이어진 데까지 차례로 채우고, 못 담은 만큼을 돌려준다. */
  charge(this: World, b: Body, kg: number, liquid: Liquid): number {
    const seen = new Set([b]), queue = [b];
    for (let i = 0; i < queue.length && kg > 1e-6; i++) {
      const q = queue[i], f = q.fill!;
      if (q.state.ice! > 0 || (f.liquid !== liquid && f.kg > 0.05)) continue;
      const n = Math.min(kg, TROUGH - f.kg);
      if (n > 0) (f.kg += n), (f.liquid = liquid), (kg -= n);
      if (flows(q)) for (const o of this.piped(q)) if (!seen.has(o) && flows(o)) seen.add(o), queue.push(o);
    }
    return kg;
  },
  /** 한 순간 흐른다. */
  channels(this: World): void {
    const list = this.pipes();
    for (const b of this.tiles) if (b.gone <= 0 && b.fix!.name === "wheel" && this.turning()) {
      // 한 줄이 가득 찼거나 막혔으면 남은 물은 다음 줄로 간다
      let kg = WHEEL * TICK;
      for (const [dx, dz] of SIDES) { const o = this.tileAt(b.x + dx, b.z + dz); if (kg > 1e-6 && isPipe(o)) kg = this.charge(o, kg, "water"); }
    }
    if (!list.length) return;
    for (const b of list) {
      const f = b.fill!;
      if (flows(b)) for (const [dx, dz] of [SIDES[1], SIDES[2]]) {
        const o = this.tileAt(b.x + dx, b.z + dz);
        if (!isPipe(o) || !flows(o)) continue;
        const g = o.fill!;
        if (f.liquid !== g.liquid && f.kg > 0.02 && g.kg > 0.02) continue;
        const n = (f.kg - g.kg) * EVEN;
        if (Math.abs(n) < 1e-5) continue;
        n > 0 ? (g.liquid = f.liquid) : (f.liquid = g.liquid);
        (f.kg -= n), (g.kg += n);
      }
    }
    if (this.n % 15 === 0) for (const b of list) {
      const f = b.fill!;
      if (f.kg <= 0.01 || b.state.ice! > 0) continue;
      if (f.liquid === "oil") {
        // 불붙은 기름은 홈통을 타고 달린다
        if (b.state.burn > 0) { (f.kg = Math.max(0, f.kg - 0.05)); for (const o of this.piped(b)) if (o.fill!.liquid === "oil" && o.fill!.kg > 0.05 && o.state.burn <= 0) this.kindle(o); }
      } else if (flows(b)) for (const [dx, dz] of SIDES) {
        const q = f.kg > 0.02 ? this.plotAt(b.x + dx, b.z + dz) : undefined;
        if (!q || q.moist || fed(q.bed)) continue;
        // 조금씩 스며, 한 칸이 마실 만큼 모이면 젖는다
        const n = Math.min(f.kg, 0.15, SIP - (q.wick ?? 0));
        (f.kg -= n), (q.wick = (q.wick ?? 0) + n);
        if (q.wick >= SIP - 1e-6) (q.moist = true), (q.wick = 0), this.events.push({ type: "soaked", target: q.id, x: q.x, z: q.z });
      }
      // 끝에 단 마개를 열면 앞으로 쏟아진다
      if (b.fix!.name === "sluice" && b.open) {
        const to = SIDES.findIndex(([dx, dz]) => isPipe(this.tileAt(b.x + dx, b.z + dz))), next = this.piped(b);
        if (next.length === 1 && f.kg > 0.12) {
          const [dx, dz] = SIDES[(to + 2) % 4], kg = Math.min(f.kg, 0.35);
          if (!this.plotAt(b.x + dx, b.z + dz)) (f.kg -= kg), this.spill(b.x + dx * 0.68, b.z + dz * 0.68, kg, f.liquid, dx * 1.2, dz * 1.2), this.events.push({ type: "drip", x: b.x + dx * 0.55, y: 0.05, z: b.z + dz * 0.55, liquid: f.liquid });
        }
      }
      if (f.liquid === "water") f.kg = Math.max(0, f.kg - 0.00005 * this.drying());
    }
  },
  /** 물레방아가 도는 때: 아침 여섯 시부터 열한 시까지. 연못이 얼면 멈춘다. */
  turning(this: World): boolean {
    return this.clock >= MORNING[0] && this.clock < MORNING[1] && this.ice <= 0.05;
  },
  /** 펌프질 한 번. 곁의 그릇, 이어진 홈통의 차례로 담기고, 없으면 발치로 쏟아진다. */
  pumpUp(this: World, p: Player, b: Body): void {
    let kg = STROKE;
    const [ux, uz] = [Math.sign(Math.round(p.x - b.x)), Math.sign(Math.round(p.z - b.z))];
    const pot = this.solid.find((o) => o.fill && o.gone <= 0 && !o.by && !o.lying && !(o.state.ice! > 0) && o.fill.kg < o.cap! - 0.1 && (o.fill.kg < 0.3 || o.fill.liquid === "water") && Math.hypot(o.x - b.x, o.z - b.z) < o.r + 0.75);
    if (pot) { const n = Math.min(kg, pot.cap! - pot.fill!.kg); this.fillTo(pot, pot.fill!.kg + n, "water"), (kg -= n); }
    for (const [dx, dz] of SIDES) { const o = this.tileAt(b.x + dx, b.z + dz); if (kg > 1e-6 && isPipe(o)) kg = this.charge(o, kg, "water"); }
    this.events.push({ type: "pumped", target: b.id, x: b.x, z: b.z });
    if (kg > 0.05) this.spill(b.x - (ux || (uz ? 0 : 1)) * 0.6, b.z - uz * 0.6, kg, "water");
  },
  /** 비가 고인다. */
  catchRain(this: World, kg: number): void {
    for (const b of this.pipes()) if (b.fill!.kg < TROUGH && !(b.state.ice! > 0) && (b.fill!.kg < 0.02 || b.fill!.liquid === "water")) (b.fill!.liquid = "water"), (b.fill!.kg = Math.min(TROUGH, b.fill!.kg + kg));
  },
};
