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
  passable(this: World, b: Body, span = SPAN): (x: number, z: number) => boolean {
    // 조금 전에 막혔으면 다른 생물도 비켜 간다. 제 몸의 불은 보지 않고, 불 곁에 서 있으면 그 불에서 멀어지는 쪽은 열어 둔다
    const wary = (b.life?.jam ?? 0) > this.n, hot = this.flames.filter((q) => q.id !== b.id).map((q) => ({ ...q, m: Math.min(q.r + b.r + 0.35, Math.hypot(q.x - b.x, q.z - b.z) - 0.04) }));
    const r = b.r + 0.02, block = this.solid.filter((o) => o !== b && this.blocks(o) && (wary || !o.life) && (o.fixed || o.mass > HEAVY) && o.y + o.h > b.y + 0.26 && o.y < b.y + b.h && Math.abs(o.x - b.x) < span && Math.abs(o.z - b.z) < span);
    return (x, z) => {
      if (x < r || z < r || x > (b.x > this.wide + 9 ? this.span[0] : this.wide) - r || z > (b.x > this.wide + 9 ? this.span[1] : this.deep) - r || Math.abs(this.walls.land(x, z) - this.walls.land(b.x, b.z)) > 0.3) return false;
      const [sx, sz] = this.walls.settle(x, z, r, b.y, b.h);
      if (Math.abs(sx - x) + Math.abs(sz - z) > 1e-3) return false;
      if (this.pond && this.pond.edge(x, z) < 0.15 && !this.bears(x, z, b.mass, 0.05)) return false;
      if (hot.some((q) => Math.hypot(q.x - x, q.z - z) < q.m)) return false;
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
  route(this: World, b: Body, x1: number, z1: number, near = 0.4, most = MOST, span = SPAN): Path | null {
    const free = this.passable(b, span);
    if (free(x1, z1) && this.straight(free, b.x, b.z, x1, z1)) return [[x1, z1]];
    const left = (x: number, z: number) => Math.hypot(x - x1, z - z1), all = this.search(b, free, most, span, left, (x, z) => left(x, z) <= Math.max(near, GRID));
    if (!all) return null;
    if (free(x1, z1) && this.straight(free, ...all.at(-1)!, x1, z1)) all.push([x1, z1]);
    return this.shorten(free, b, all);
  },
  /** 무서운 자리에서 far칸쯤 걸어 닿을 수 있는 가장 먼 데로 가는 길. 한 번만 넓게 훑는다. */
  refuge(this: World, b: Body, x0: number, z0: number, far: number): Path {
    const free = this.passable(b), here = Math.hypot(b.x - x0, b.z - z0);
    let best = here + 0.3, spot: [number, number] | null = null;
    const all = this.search(b, free, 340, far, () => 0, (x, z, end) => { const d = Math.hypot(x - x0, z - z0); if (d > best) (best = d), (spot = [x, z]); return end; }, () => spot);
    return all ? this.shorten(free, b, all) : [];
  },
  /** 격자를 넓혀 간다. ahead는 남은 거리의 어림, done은 다 왔는가. 끝까지 못 찾으면 last가 고른 자리까지의 길을 준다. */
  search(this: World, b: Body, free: (x: number, z: number) => boolean, most: number, span: number, ahead: (x: number, z: number) => number, done: (x: number, z: number, end: boolean) => boolean, last?: () => [number, number] | null): Path | null {
    const cx = Math.round(b.x / GRID), cz = Math.round(b.z / GRID), key = (i: number, j: number) => (j + 4096) * 8192 + i + 4096;
    const known = new Map<number, boolean>(), open = (i: number, j: number): boolean => { const k = key(i, j); let v = known.get(k); if (v === undefined) known.set(k, (v = free(i * GRID, j * GRID))); return v; };
    type Spot = { i: number; j: number; g: number; f: number; n: number; from: Spot | null };
    const best = new Map<number, Spot>(), heap: Spot[] = [], before = (a: Spot, c: Spot) => a.f < c.f || (a.f === c.f && a.n < c.n);
    let made = 0;
    const push = (i: number, j: number, g: number, from: Spot | null) => {
      const s: Spot = { i, j, g, f: g + ahead(i * GRID, j * GRID) / GRID, n: made++, from };
      best.set(key(i, j), s);
      let k = heap.push(s) - 1;
      while (k > 0) { const u = (k - 1) >> 1; if (!before(heap[k], heap[u])) break; [heap[k], heap[u]] = [heap[u], heap[k]], (k = u); }
    };
    const pop = (): Spot => {
      const top = heap[0], tail = heap.pop()!;
      if (heap.length) { heap[0] = tail; for (let k = 0; ; ) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && before(heap[l], heap[m])) m = l; if (r < heap.length && before(heap[r], heap[m])) m = r; if (m === k) break; [heap[k], heap[m]] = [heap[m], heap[k]], (k = m); } }
      return top;
    };
    // 선 자리가 격자에 꼭 맞지 않으므로, 곧게 갈 수 있는 둘레의 점에서 시작한다
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (open(cx + i, cz + j) && this.straight(free, b.x, b.z, (cx + i) * GRID, (cz + j) * GRID)) push(cx + i, cz + j, Math.hypot((cx + i) * GRID - b.x, (cz + j) * GRID - b.z) / GRID, null);
    let end: Spot | null = null;
    for (let seen = 0; heap.length && seen < most; seen++) {
      const s = pop();
      if (best.get(key(s.i, s.j)) !== s) continue;
      if (done(s.i * GRID, s.j * GRID, false)) { end = s; break; }
      for (const [di, dj, d] of NEXT) {
        const i = s.i + di, j = s.j + dj, g = s.g + d;
        if (Math.abs(i - cx) * GRID > span || Math.abs(j - cz) * GRID > span || !open(i, j)) continue;
        // 모서리를 깎아 지나가지 않는다
        if (di && dj && (!open(s.i + di, s.j) || !open(s.i, s.j + dj))) continue;
        if (g < (best.get(key(i, j))?.g ?? Infinity) - 1e-9) push(i, j, g, s);
      }
    }
    const pick = end ? null : last?.();
    if (pick) end = best.get(key(Math.round(pick[0] / GRID), Math.round(pick[1] / GRID))) ?? null;
    if (!end) return null;
    const all: Path = [];
    for (let s: Spot | null = end; s; s = s.from) all.unshift([s.i * GRID, s.j * GRID]);
    return all;
  },
  /** 곧게 갈 수 있는 데까지 건너뛴다. */
  shorten(this: World, free: (x: number, z: number) => boolean, b: Body, all: Path): Path {
    const out: Path = [];
    for (let x = b.x, z = b.z, k = 0; k < all.length; ) {
      let m = k;
      for (let q = all.length - 1; q > k; q--) if (this.straight(free, x, z, ...all[q])) { m = q; break; }
      out.push(all[m]), ([x, z] = all[m]), (k = m + 1);
    }
    return out;
  },
};
