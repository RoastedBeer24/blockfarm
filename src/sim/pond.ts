// 연못: 둥근 못 몇 개를 이어 붙인 모양. 가장자리는 발을 담글 수 있고, 깊은 곳에는 들어가지 못한다.
export interface Round { x: number; z: number; r: number }
/** 수면은 땅보다 이만큼 낮다. 깊이는 가운데로 갈수록 늘고 끝이 있다. 사람은 물가에서 WADE까지만 들어간다. */
export const SURFACE = 0.12, SLOPE = 0.55, DEEP = 0.95, WADE = 0.95;
const BLEND = 0.55;
export class Pond {
  constructor(readonly rounds: Round[]) {}
  /** 물가까지의 거리. 안쪽이면 음수다. */
  edge(x: number, z: number): number {
    let sum = 0;
    for (const q of this.rounds) sum += Math.exp(-(Math.hypot(q.x - x, q.z - z) - q.r) / BLEND);
    return sum > 0 ? -BLEND * Math.log(sum) : 1e9;
  }
  /** 바닥이 땅보다 얼마나 낮은가. */
  bed(x: number, z: number): number {
    const d = -this.edge(x, z);
    return d <= 0 ? 0 : Math.min(DEEP, d * SLOPE);
  }
  /** 발이 물에 잠기는 자리인가. */
  wet(x: number, z: number): boolean {
    return this.bed(x, z) > SURFACE;
  }
  /** 물가 쪽을 보는 방향. */
  out(x: number, z: number): [number, number] {
    const e = 0.05, dx = this.edge(x + e, z) - this.edge(x - e, z), dz = this.edge(x, z + e) - this.edge(x, z - e), l = Math.hypot(dx, dz);
    return l > 1e-9 ? [dx / l, dz / l] : [1, 0];
  }
  /** 물가에서 limit보다 깊이 들어갔으면 그 선까지 나온 자리. */
  shore(x: number, z: number, limit = WADE): [number, number] {
    for (let i = 0; i < 12; i++) {
      const over = -limit - this.edge(x, z);
      if (over <= 1e-4) break;
      const [ux, uz] = this.out(x, z);
      (x += ux * Math.min(over, 0.6)), (z += uz * Math.min(over, 0.6));
    }
    return [x, z];
  }
}
