// 농장을 두른 돌담의 무너진 틈: 돌로 고치면 막히고, 멧돼지와 곰이 들이받으면 상하다가 다시 무너진다. World에 붙는 함수들이다.
import type { Guest } from "./visits";
import type { Player } from "./types";
import type { World } from "./world";

/** 고친 담의 튼튼함과, 하나를 되살리는 데 드는 돌. 무너진 데를 다 쌓으려면 18개다. */
export const WALL = 3, STONES = 6;
/** 하룻밤 들이받아 상하게 하는 정도. 고라니와 까마귀는 받지 않는다. */
const RAM: Partial<Record<Guest, number>> = { boar: 1, bear: 2 };
export const mason = {
  /** 그 틈을 막고 있는 담의 튼튼함. 0이면 뚫려 있다. */
  wallLeft(this: World, k: number): number { return this.mended[k] ?? 0; },
  /** 뚫려 있는 틈의 번호. */
  openGaps(this: World): number[] { return this.gaps.map((_, k) => k).filter((k) => this.wallLeft(k) <= 0); },
  /** 고치는 데 드는 돌. 멀쩡하면 0이다. */
  mendCost(this: World, k: number): number { return (WALL - this.wallLeft(k)) * STONES; },
  /** 그 자리의 틈. */
  gapNear(this: World, x: number, z: number): number { return this.gaps.findIndex((g) => Math.hypot(g.x - x, g.z - z) < 1.6); },
  /** 돌을 쌓아 고친다. */
  mendGap(this: World, p: Player, x: number, z: number): void {
    const k = this.gapNear(x, z), n = k < 0 ? 0 : this.mendCost(k);
    if (!n || p.bag.stone < n) return;
    const was = this.wallLeft(k);
    (p.bag.stone -= n), (this.mended = this.gaps.map((_, i) => (i === k ? WALL : this.wallLeft(i))));
    this.events.push({ type: "rebuilt", x: this.gaps[k].x + this.gaps[k].dx * 1.2, z: this.gaps[k].z + this.gaps[k].dz * 1.2, whole: was <= 0, all: !this.openGaps().length });
  },
  /** 고친 담을 들이받는다. 무너졌으면 참이다. all이면 한 번에 부순다. */
  batter(this: World, kind: Guest, k: number, all = false): boolean {
    const left = all ? 0 : Math.max(0, this.wallLeft(k) - (RAM[kind] ?? 0)), g = this.gaps[k];
    this.mended = this.gaps.map((_, i) => (i === k ? left : this.wallLeft(i)));
    this.events.push({ type: "batter", kind, x: g.x + g.dx * 1.2, z: g.z + g.dz * 1.2, fell: left <= 0 }), this.noise(g.x, g.z);
    return left <= 0;
  },
  /** 농장 안의 동물이 나갈 틈. 들어온 데가 막혔으면 다른 데로 간다. 모두 막혔으면 그대로 부수고 나간다. */
  wayOut(this: World, k: number): number { return this.wallLeft(k) <= 0 ? k : this.openGaps()[0] ?? k; },
};
