// 위에서 본 모양의 충돌 계산. 모양은 모델의 블록에서 나온다 (src/render/place.ts).
export interface Block { p: [number, number][]; lo: number; hi: number; /** 밑동만 남기 전의 높이. */ full?: number; /** 부서지거나 타서 없어졌다. */ off?: boolean }

/** 반지름 r인 동그라미가 볼록한 모양에 파고들었으면 밀어낼 만큼을 준다. */
export function pushOut(x: number, z: number, r: number, p: [number, number][]): [number, number] | null {
  let inside = true, near = Infinity, nx = 0, nz = 0, deep = -Infinity, dx = 0, dz = 0;
  let area = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], ex = bx - ax, ez = bz - az, l = Math.hypot(ex, ez);
    if (l < 1e-6) continue;
    const ox = (ez / l) * turn, oz = (-ex / l) * turn, side = (x - ax) * ox + (z - az) * oz;
    if (side > 0) inside = false;
    if (side > deep) (deep = side), (dx = ox), (dz = oz);
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (l * l))), qx = x - ax - ex * t, qz = z - az - ez * t, d = Math.hypot(qx, qz);
    if (d < near) (near = d), (nx = qx), (nz = qz);
  }
  if (inside) return [dx * (r - deep), dz * (r - deep)];
  if (near >= r || near < 1e-9) return null;
  return [(nx / near) * (r - near), (nz / near) * (r - near)];
}

/** 점이 모양 안에(가장자리에서 r까지 넉넉히) 있는가. */
export const over = (x: number, z: number, r: number, p: [number, number][]): boolean => pushOut(x, z, r, p) !== null;

/** 높은 땅의 높이 (칸). */
export const RISE = 1.5;
/** 이만한 턱은 걸어서 오른다. */
export const STEP = 0.26;

/** 모양들을 칸마다 나눠 담아 가까운 것만 본다. y는 발의 높이다. */
export class Walls {
  private cells = new Map<number, Block[]>();
  constructor(blocks: Block[], private w: number, private h: number, private high: (x: number, z: number) => boolean, /** 높은 땅이 세계의 끝이다: 위로도 넘지 못한다. */ private rim = false) {
    for (const b of blocks) this.add(b);
  }
  /** 벽을 걷는다 (옮긴 가구). */
  drop(b: Block): void {
    for (const [k, l] of this.cells) if (l.includes(b)) this.cells.set(k, l.filter((q) => q !== b));
  }
  /** 걸어 다니는 것의 모양을 옮긴다. 놓인 칸이 그대로면 칸은 건드리지 않는다. */
  move(b: Block, p: [number, number][]): void {
    const span = (q: [number, number][]) => { const xs = q.map((v) => v[0]), zs = q.map((v) => v[1]); return [Math.floor(Math.min(...xs) - 0.6), Math.floor(Math.max(...xs) + 0.6), Math.floor(Math.min(...zs) - 0.6), Math.floor(Math.max(...zs) + 0.6)]; };
    const a = span(b.p), c = span(p);
    if (a.every((v, i) => v === c[i])) return void (b.p = p);
    for (let z = a[2]; z <= a[3]; z++) for (let x = a[0]; x <= a[1]; x++) { const k = z * 1000 + x, l = this.cells.get(k); if (l) this.cells.set(k, l.filter((q) => q !== b)); }
    (b.p = p), this.add(b);
  }
  /** 나중에 생긴 벽(심은 나무의 줄기)을 더한다. */
  add(b: Block): void {
    {
      const xs = b.p.map((q) => q[0]), zs = b.p.map((q) => q[1]);
      for (let z = Math.floor(Math.min(...zs) - 0.6); z <= Math.max(...zs) + 0.6; z++)
        for (let x = Math.floor(Math.min(...xs) - 0.6); x <= Math.max(...xs) + 0.6; x++) {
          const k = z * 1000 + x;
          this.cells.set(k, [...(this.cells.get(k) ?? []), b]);
        }
    }
  }
  /**
   * 막히지 않는 자리로 밀어낸다. 발보다 낮은 것은 넘어가고, 키보다 높은 것은 밑으로 지나간다.
   * 머리가 몸보다 크므로, 머리 높이(neck)까지 올라오는 것은 머리 굵기(wide)로 막는다.
   */
  settle(x: number, z: number, r: number, y = 0, tall = 0.9, wide = r, neck = 1.05): [number, number] {
    for (let round = 0; round < 5; round++) {
      let moved = false;
      const push = (q: [number, number] | null) => {
        if (q && Math.hypot(...q) > 1e-5) (x += q[0]), (z += q[1]), (moved = true);
      };
      for (const b of this.cells.get(Math.floor(z) * 1000 + Math.floor(x)) ?? []) if (!b.off && b.hi > y + STEP && b.lo < y + tall) push(pushOut(x, z, b.hi > y + neck ? wide : r, b.p));
      if (this.rim || y < RISE - STEP)
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const a = Math.floor(x) + i, b = Math.floor(z) + j;
          if (this.high(a + 0.5, b + 0.5)) push(pushOut(x, z, this.rim || y + neck < RISE ? wide : r, [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]]));
        }
      x = Math.max(r, Math.min(this.w - r, x));
      z = Math.max(r, Math.min(this.h - r, z));
      if (!moved) break;
    }
    return [x, z];
  }
  /** 한 번에 멀리 가는 것도 얇은 벽을 건너뛰지 못하게, 굵기의 반씩 나눠 옮긴다. */
  sweep(x: number, z: number, dx: number, dz: number, r: number, y: number, tall: number): [number, number] {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / Math.max(0.04, r * 0.5)));
    for (let k = 0; k < n; k++) [x, z] = this.settle(x + dx / n, z + dz / n, r, y, tall);
    return [x, z];
  }
  /** 그 자리의 땅의 높이. */
  land(x: number, z: number): number {
    return this.high(x, z) ? RISE : 0;
  }
  /**
   * 두 자리 사이를 높이 y에서 막는 벽이나 턱이 있는가. 손, 날, 불길, 폭발은 이것을 지나지 못한다.
   * from과 to는 양 끝에서 빼 줄 만큼이다 (그것 자신의 몸이 저를 가리지 않게).
   */
  between(x0: number, z0: number, x1: number, z1: number, y: number, from = 0, to = 0): boolean {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz);
    // 가려는 것이 나무나 우물처럼 스스로 벽인 것이면, 그것은 가리는 벽으로 치지 않는다
    const own = (this.cells.get(Math.floor(z1) * 1000 + Math.floor(x1)) ?? []).filter((b) => over(x1, z1, 0.02, b.p));
    if (own.length) to += 0.22;
    for (let d = from + 0.03; d < l - to; d += 0.07) {
      const x = x0 + (dx / l) * d, z = z0 + (dz / l) * d;
      if (this.land(x, z) > y) return true;
      for (const b of this.cells.get(Math.floor(z) * 1000 + Math.floor(x)) ?? []) if (!b.off && b.hi > y && b.lo < y && !own.includes(b) && over(x, z, 0.01, b.p)) return true;
    }
    return false;
  }
  /** 그 점이 벽 속인가 (날아가는 화살). */
  solid(x: number, z: number, y: number): boolean {
    return (this.cells.get(Math.floor(z) * 1000 + Math.floor(x)) ?? []).some((b) => !b.off && b.hi > y && b.lo < y && over(x, z, 0.03, b.p));
  }
  /** 머리 위에서 처음 닿는 것의 높이. */
  roof(x: number, z: number, r: number, y: number): number {
    let low = Infinity;
    for (const b of this.cells.get(Math.floor(z) * 1000 + Math.floor(x)) ?? []) if (!b.off && b.lo >= y && b.lo < low && over(x, z, r, b.p)) low = b.lo;
    return low;
  }
  /** 발밑에서 디딜 수 있는 가장 높은 곳. */
  floor(x: number, z: number, y: number): number {
    let top = this.high(x, z) && y >= RISE - STEP ? RISE : 0;
    for (const b of this.cells.get(Math.floor(z) * 1000 + Math.floor(x)) ?? []) if (!b.off && b.hi > top && b.hi <= y + STEP && over(x, z, 0.14, b.p)) top = b.hi;
    return top;
  }
}
