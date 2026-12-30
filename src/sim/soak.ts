// 물이 닿는 것들의 물리: 물건 위에 부은 것은 윗면을 적시고 옆으로 흘러내리며, 못에 빠진 것은 뜨거나 가라앉는다. World에 붙는 함수들이다.
import type { Item } from "./items";
import { DEPTH } from "./elements";
import { isPipe } from "./channel";
import { over } from "./shape";
import type { Liquid } from "./stuff";
import { type Body, TICK } from "./types";
import { isCrop } from "./items";
import type { World } from "./world";

/** 물건 위에 얹힌 물: 어느 몸의 윗면인가, 그 자리와 높이, 남은 무게(kg), 흘러내리려고 모인 몫, 흘린 횟수. */
export interface Film { id: number; x: number; z: number; r: number; y: number; kg: number; liquid: Liquid; drip: number; n: number }
/** 손이 닿는 높이까지의 윗면만 본다. 이보다 높은 것(집, 나무)에 부으면 벽을 타고 바닥으로 간다. */
const LOW = 0.2, HIGH = 1.7, CLING = 0.1;
const DENSE = new Set<string>(["stone", "shard", "flint", "coal", "core", "dike", "pave", "gravel", "pot", "campfire", "lamp"] satisfies Item[]);
/** 물보다 무거운 물건인가. */
export const heavyItem = (k: Item): boolean => DENSE.has(k);
/** 못에 빠지면 가라앉는가. 돌과 쇠는 가라앉고, 나무와 풀은 뜬다. 항아리는 물이 차면 가라앉는다. */
export function sinks(b: Pick<Body, "mat" | "kind" | "form" | "fill" | "cap">): boolean {
  if (b.kind === "bit") return heavyItem(b.form as Item);
  if (b.mat === "clay") return !!b.fill && b.fill.kg > b.cap! * 0.4;
  return b.mat === "stone" || b.mat === "iron";
}
/** 뜬 것이 물에 잠기는 몫 (키에 대한). 담긴 것이 많을수록 깊이 잠긴다. */
export const draft = (b: Pick<Body, "mat" | "fill" | "cap" | "lying">): number => Math.min(0.85, (b.mat === "wood" ? 0.42 : b.mat === "clay" ? 0.5 : 0.25) + (b.fill && b.cap ? (b.fill.kg / b.cap) * 0.35 : 0));
/** 땅의 완만한 기울기. 눈에 띄지 않지만 물은 낮은 데로 모인다. 돌려주는 것은 내리막 쪽으로 붙는 빠르기다. */
export function lean(x: number, z: number): [number, number] {
  const a = Math.cos(0.55 * x + 0.31 * z), b = Math.cos(-0.27 * x + 0.62 * z + 2);
  return [-(0.55 * a - 0.27 * b) * 0.28, -(0.31 * a + 0.62 * b) * 0.28];
}
export const soaking = {
  /** 그 자리에서 물을 받는 윗면. 바닥에 떨어질 자리면 없다. */
  perch(this: World, x: number, z: number, from = 0): Omit<Film, "kg" | "liquid" | "drip" | "n"> | null {
    let top = null as Omit<Film, "kg" | "liquid" | "drip" | "n"> | null;
    for (const b of this.solid) {
      const y = b.y + b.h;
      if (b.gone > 0 || b.by || b.life || b.kind === "dummy" || b.kind === "torch" || b.kind === "bit" || b.fire || (b.cap && !b.lying) || y < from + LOW || y > from + HIGH || Math.hypot(b.x - x, b.z - z) > b.r * 0.95) continue;
      if (!top || y > top.y) top = { id: b.id, x: b.x, z: b.z, r: b.r, y };
    }
    for (const b of this.around(x, z, 2)) {
      if (b.gone > 0 || !b.fix || b.mat === "tree" || b.mat === "leaf" || isCrop(b.fix.name) || (isPipe(b) as boolean)) continue;
      for (const q of b.fix.blocks) if (!q.off && q.hi > from + LOW && q.hi <= from + HIGH && (!top || q.hi > top.y) && over(x, z, 0.02, q.p)) top = { id: b.id, x: b.x, z: b.z, r: b.r, y: q.hi };
    }
    return top;
  },
  /** 물건 위에 붓는다. */
  pourOn(this: World, at: Omit<Film, "kg" | "liquid" | "drip" | "n">, x: number, z: number, kg: number, liquid: Liquid): void {
    const old = this.films.find((f) => f.id === at.id && f.liquid === liquid);
    if (old) (old.kg += kg), (old.y = Math.max(old.y, at.y));
    else this.films.push({ ...at, kg, liquid, drip: 0, n: 0 });
    this.drench(at.x, at.z, Math.max(at.r * 0.8, 0.3), liquid, 0, Math.max(DEPTH.fall, at.y + 0.1));
    this.events.push({ type: "sheet", target: at.id, x, y: at.y, z, kg, liquid });
  },
  /** 윗면의 물이 가장자리로 흘러내린다. 낮은 쪽으로 먼저, 많으면 사방으로 넘친다. 끝에는 젖은 막만 남아 마른다. */
  runoff(this: World): void {
    if (!this.films.length) return;
    for (const f of this.films) {
      const b = this.bodies[f.id], lost = b.gone > 0 || !!b.by;
      if (!lost && !b.fix) (f.x = b.x), (f.z = b.z), (f.y = b.y + b.h);
      const run = lost ? f.kg : Math.max(0, f.kg - CLING) * Math.min(1, TICK * 1.5) + (f.kg > CLING ? TICK * 0.1 : 0);
      (f.kg -= run), (f.drip += run);
      if (f.kg <= CLING) f.kg -= TICK * 0.012;
      if (f.drip < 0.14 && (f.kg > CLING || f.drip <= 0) && !lost) continue;
      if (f.drip < 0.02) { f.drip = 0; continue; }
      const kg = f.drip, [gx, gz] = this.downhill(f.x, f.z), a = Math.atan2(gz, gx) + (f.n % 5 === 0 ? 0 : Math.sin(f.n * 2.4 + f.id) * (0.5 + Math.min(2.6, f.kg))), ux = Math.cos(a), uz = Math.sin(a), land = this.walls.land(f.x, f.z);
      (f.drip = 0), f.n++;
      // 모양을 벗어난 첫 자리에 떨어진다
      let far = b.fix ? 0.15 : f.r;
      if (b.fix) while (far < f.r + 0.6 && b.fix.blocks.some((q) => !q.off && over(f.x + ux * far, f.z + uz * far, 0.03, q.p))) far += 0.06;
      const [x, z] = this.walls.settle(f.x + ux * (far + 0.12), f.z + uz * (far + 0.12), 0.12, land, 0.3);
      this.events.push({ type: "cascade", x: f.x + ux * far, y: f.y, z: f.z + uz * far, x1: x, z1: z, liquid: f.liquid, film: f.id });
      this.spill(x, z, kg, f.liquid, ux * 0.7, uz * 0.7, 0.3);
    }
    this.films = this.films.filter((f) => f.kg > 0 && this.bodies[f.id].gone <= 0 && !this.bodies[f.id].by);
  },
  /** 그 자리에서 물이 흘러갈 쪽과 세기: 땅의 완만한 기울기에, 못 둘레의 비탈을 더한다. */
  downhill(this: World, x: number, z: number): [number, number] {
    let [gx, gz] = this.walls.land(x, z) > 0 ? [0, 0] : lean(x, z);
    if (this.pond && this.walls.land(x, z) <= 0) {
      const e = this.pond.edge(x, z);
      if (e < 3.4) {
        const [ux, uz] = this.pond.out(x, z), k = e <= 0 ? 4 : 0.5 + 2.4 * (1 - e / 3.4) ** 2, calm = Math.max(0, e / 3.4);
        (gx = gx * calm - ux * k), (gz = gz * calm - uz * k);
      }
    }
    return [gx, gz];
  },
};
