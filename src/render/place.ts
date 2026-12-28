// 물건 놓기: 모델의 블록으로 실제 차지하는 자리를 재고, 서로 겹치지 않게 한다. 나중에 걷기의 충돌도 이 자리를 쓴다.
import * as THREE from "three";
import { part } from "./actor";

/** 놓은 자리: x, 높이, z, 도는 각도, 크기. */
export type Spot = [number, number, number, number, number?];
/** 블록 하나가 차지하는 자리: 위에서 본 볼록한 모양과 높이의 범위. */
export interface Solid { p: [number, number][]; lo: number; hi: number }
export interface Thing { name: string; spot: Spot; solids: Solid[]; x: number; z: number; r: number }

const shapes = new Map<string, Promise<THREE.Vector3[][]>>();
/** 모델의 블록마다 여덟 모서리 (모델 공간, 칸 단위). */
const shape = (name: string) => {
  let s = shapes.get(name);
  if (!s) shapes.set(name, (s = part(name).then((m) => {
    const out: THREE.Vector3[][] = [];
    m.scene.updateMatrixWorld(true);
    m.scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry;
      if (!g) return;
      g.computeBoundingBox();
      const b = g.boundingBox!;
      out.push([0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld)));
    });
    return out;
  })));
  return s;
};
function hull(q: [number, number][]): [number, number][] {
  const s = [...q].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l: [number, number][]) => {
    const h: [number, number][] = [];
    for (const c of l) {
      while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (c[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (c[0] - h[h.length - 2][0]) <= 1e-9) h.pop();
      h.push(c);
    }
    return h.slice(0, -1);
  };
  return [...half(s), ...half([...s].reverse())];
}
export async function thing(name: string, spot: Spot): Promise<Thing> {
  const [x, y, z, r, s = 1] = spot, c = Math.cos(r), n = Math.sin(r);
  const solids = (await shape(name)).map((b): Solid => {
    const ys = b.map((v) => y + v.y * s);
    return { p: hull(b.map((v) => [x + (v.x * c + v.z * n) * s, z + (v.z * c - v.x * n) * s])), lo: Math.min(...ys), hi: Math.max(...ys) };
  });
  return { name, spot, solids, x, z, r: Math.max(...solids.flatMap((q) => q.p.map(([a, b]) => Math.hypot(a - x, b - z)))) };
}
/** 서 있는 사람처럼 둥근 것. */
export const post = (name: string, x: number, y: number, z: number, r: number, h: number): Thing => ({
  name, spot: [x, y, z, 0], x, z, r, solids: [{ p: Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r] as [number, number]), lo: y, hi: y + h }],
});
/** 두 모양이 파고든 깊이 (떨어져 있으면 0). */
function depth(a: [number, number][], b: [number, number][]): number {
  let best = Infinity;
  for (const s of [a, b]) for (let i = 0; i < s.length; i++) {
    const q = s[(i + 1) % s.length], ex = q[0] - s[i][0], ez = q[1] - s[i][1], l = Math.hypot(ex, ez) || 1, nx = ez / l, nz = -ex / l;
    const u = a.map((v) => v[0] * nx + v[1] * nz), w = b.map((v) => v[0] * nx + v[1] * nz);
    best = Math.min(best, Math.min(Math.max(...u), Math.max(...w)) - Math.max(Math.min(...u), Math.min(...w)));
    if (best <= 0) return 0;
  }
  return best;
}
/** 두 물건이 얼마나 파고드는가 (칸). gap만큼은 떨어져 있어야 한다. */
export function clash(a: Thing, b: Thing, gap = 0): number {
  if (Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + gap) return 0;
  let worst = 0;
  for (const s of a.solids) for (const t of b.solids) {
    if (Math.min(s.hi, t.hi) - Math.max(s.lo, t.lo) < 0.01) continue;
    worst = Math.max(worst, depth(s.p, t.p));
  }
  if (worst || !gap) return worst;
  // 여유: 조금 키운 자리끼리 본다
  const grow = (q: Thing, k: number): Thing => ({ ...q, r: q.r + k, solids: q.solids.map((s) => {
    const cx = s.p.reduce((v, p) => v + p[0], 0) / s.p.length, cz = s.p.reduce((v, p) => v + p[1], 0) / s.p.length;
    return { ...s, p: s.p.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz) || 1; return [x + ((x - cx) / l) * k, z + ((z - cz) / l) * k] as [number, number]; }) };
  }) });
  return clash(grow(a, gap), b);
}
