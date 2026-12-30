// 길 찾기: 벽, 울타리, 닫힌 문, 무거운 물건, 연못, 불을 돌아가는 길. World에 붙는 함수들이다.
// 반 칸짜리 격자 위에서 찾고(A*), 곧게 갈 수 있는 데는 가운데 점을 뺀다. 같은 세상에서는 언제나 같은 길이 나온다.
import type { Body } from "./types";
import type { World } from "./world";

/** 격자의 간격, 살피는 자리의 수, 처음 자리에서 살피는 거리. */
const GRID = 0.5, MOST = 700, SPAN = 14;
/** 비켜 가야 하는 물건의 무게. 이보다 가벼운 것은 밀고 지나간다. */
const HEAVY = 6;
const NEXT: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
export type Path = [number, number][];
export const route = {
  /** 그 생물이 설 수 있는 자리인지 보는 함수. 둘레의 물건은 한 번만 모은다. */
  passable(this: World, b: Body): (x: number, z: number) => boolean {
    const r = b.r + 0.02, block = this.solid.filter((o) => o !== b && this.blocks(o) && !o.life && (o.fixed || o.mass > HEAVY) && o.y + o.h > b.y + 0.26 && o.y < b.y + b.h && Math.abs(o.x - b.x) < SPAN && Math.abs(o.z - b.z) < SPAN);
    return (x, z) => {
      if (x < r || z < r || x > this.wide - r || z > this.deep - r || Math.abs(this.walls.land(x, z) - this.walls.land(b.x, b.z)) > 0.3) return false;
      const [sx, sz] = this.walls.settle(x, z, r, b.y, b.h);
      if (Math.abs(sx - x) + Math.abs(sz - z) > 1e-3) return false;
      if (this.pond && this.pond.edge(x, z) < 0.15 && !this.bears(x, z, b.mass, 0.05)) return false;
      if (this.scorching(x, z, b.r + 0.35)) return false;
      return !block.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r);
    };
  },
  /** 두 자리 사이를 곧게 갈 수 있는가. */
  straight(free: (x: number, z: number) => boolean, x0: number, z0: number, x1: number, z1: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2));
    for (let i = 1; i <= n; i++) if (!free(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
    return true;
  },
  /** 그 자리까지의 길. 닿을 수 없으면 null이다. near를 주면 그만큼 다가간 데까지도 길로 친다. */
  route(this: World, b: Body, x1: number, z1: number, near = 0.4): Path | null {
    const free = this.passable(b);
    if (free(x1, z1) && this.straight(free, b.x, b.z, x1, z1)) return [[x1, z1]];
    const cx = Math.round(b.x / GRID), cz = Math.round(b.z / GRID), key = (i: number, j: number) => (j + 4096) * 8192 + i + 4096;
    const known = new Map<number, boolean>(), open = (i: number, j: number): boolean => { const k = key(i, j); let v = known.get(k); if (v === undefined) known.set(k, (v = free(i * GRID, j * GRID))); return v; };
    const left = (i: number, j: number) => Math.hypot(i * GRID - x1, j * GRID - z1);
    type Spot = { i: number; j: number; g: number; f: number; n: number; from: Spot | null };
    const best = new Map<number, number>(), heap: Spot[] = [], before = (a: Spot, c: Spot) => a.f < c.f || (a.f === c.f && a.n < c.n);
    let made = 0;
    const push = (s: Spot) => { let k = heap.push(s) - 1; while (k > 0) { const u = (k - 1) >> 1; if (!before(heap[k], heap[u])) break; [heap[k], heap[u]] = [heap[u], heap[k]], (k = u); } };
    const pop = (): Spot => {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) { heap[0] = last; for (let k = 0; ; ) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && before(heap[l], heap[m])) m = l; if (r < heap.length && before(heap[r], heap[m])) m = r; if (m === k) break; [heap[k], heap[m]] = [heap[m], heap[k]], (k = m); } }
      return top;
    };
    // 선 자리가 격자에 꼭 맞지 않으므로, 곧게 갈 수 있는 둘레의 점에서 시작한다
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (open(cx + i, cz + j) && this.straight(free, b.x, b.z, (cx + i) * GRID, (cz + j) * GRID)) {
      const g = Math.hypot((cx + i) * GRID - b.x, (cz + j) * GRID - b.z) / GRID;
      best.set(key(cx + i, cz + j), g), push({ i: cx + i, j: cz + j, g, f: g + left(cx + i, cz + j) / GRID, n: made++, from: null });
    }
    let end: Spot | null = null;
    for (let seen = 0; heap.length && seen < MOST; seen++) {
      const s = pop();
      if (s.g > best.get(key(s.i, s.j))! + 1e-9) continue;
      if (left(s.i, s.j) <= Math.max(near, GRID)) { end = s; break; }
      for (const [di, dj, d] of NEXT) {
        const i = s.i + di, j = s.j + dj, g = s.g + d;
        if (Math.abs(i - cx) * GRID > SPAN || Math.abs(j - cz) * GRID > SPAN || !open(i, j)) continue;
        // 모서리를 깎아 지나가지 않는다
        if (di && dj && (!open(s.i + di, s.j) || !open(s.i, s.j + dj))) continue;
        const k = key(i, j);
        if (g >= (best.get(k) ?? Infinity) - 1e-9) continue;
        best.set(k, g), push({ i, j, g, f: g + left(i, j) / GRID, n: made++, from: s });
      }
    }
    if (!end) return null;
    const all: Path = [];
    for (let s: Spot | null = end; s; s = s.from) all.unshift([s.i * GRID, s.j * GRID]);
    if (free(x1, z1) && this.straight(free, ...all.at(-1)!, x1, z1)) all.push([x1, z1]);
    // 곧게 갈 수 있는 데까지 건너뛴다
    const out: Path = [];
    for (let x = b.x, z = b.z, k = 0; k < all.length; ) {
      let m = k;
      for (let q = all.length - 1; q > k; q--) if (this.straight(free, x, z, ...all[q])) { m = q; break; }
      out.push(all[m]), ([x, z] = all[m]), (k = m + 1);
    }
    return out;
  },
};
