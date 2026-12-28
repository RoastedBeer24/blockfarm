// 위에서 본 모양의 충돌 계산. 모양은 모델의 블록에서 나온다 (src/render/place.ts).
export interface Block { p: [number, number][]; lo: number; hi: number }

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

/** 모양들을 칸마다 나눠 담아 가까운 것만 본다. */
export class Walls {
  private cells = new Map<number, Block[]>();
  constructor(blocks: Block[], private w: number, private h: number, private high: (x: number, z: number) => boolean) {
    for (const b of blocks) {
      const xs = b.p.map((q) => q[0]), zs = b.p.map((q) => q[1]);
      for (let z = Math.floor(Math.min(...zs) - 0.5); z <= Math.max(...zs) + 0.5; z++)
        for (let x = Math.floor(Math.min(...xs) - 0.5); x <= Math.max(...xs) + 0.5; x++) {
          const k = z * 1000 + x;
          this.cells.set(k, [...(this.cells.get(k) ?? []), b]);
        }
    }
  }
  /** 막히지 않는 자리로 밀어낸다. */
  settle(x: number, z: number, r: number): [number, number] {
    for (let round = 0; round < 4; round++) {
      let moved = false;
      const push = (q: [number, number] | null) => {
        if (q && Math.hypot(...q) > 1e-6) (x += q[0]), (z += q[1]), (moved = true);
      };
      const cx = Math.floor(x), cz = Math.floor(z);
      for (const b of this.cells.get(cz * 1000 + cx) ?? []) push(pushOut(x, z, r, b.p));
      // 높은 땅은 벽이다
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const a = Math.floor(x) + i, b = Math.floor(z) + j;
        if (this.high(a + 0.5, b + 0.5)) push(pushOut(x, z, r, [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]]));
      }
      x = Math.max(r, Math.min(this.w - r, x));
      z = Math.max(r, Math.min(this.h - r, z));
      if (!moved) break;
    }
    return [x, z];
  }
}
