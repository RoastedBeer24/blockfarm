// 농장에 짓는 건물: 여러 칸을 차지하고, 걸어 들어가는 문과 지붕이 있다 (docs/animals.md). World에 붙는 함수들이다.
// 몸은 울타리와 같은 칸 놓기(tiles.ts)의 하나라서 불, 저장, 함께하기의 규칙을 그대로 따른다.
// 새 건물은 여기 SHEDS에 한 줄, TILES에 한 줄, items.ts와 craft.ts에 한 줄, 모델 한 벌이면 된다.
import type { Item } from "./items";
import type { Block } from "./shape";
import type { Body, Player } from "./types";
import type { World } from "./world";

/** 건물 하나의 짜임새. 자리는 가운데에서 잰 것이고 앞면이 남쪽(+z)이다. */
export interface ShedDef {
  /** 차지하는 칸 (홀수). */
  w: number; d: number;
  /** 문의 가운데와 반너비, 벽과 지붕의 높이. */
  door: [number, number]; tall: number; roof: number;
  /** 안에 붙박인 것: x0, z0, x1, z1, 높이. */
  inside: [number, number, number, number, number][];
  /** 다 타거나 부서지면 남는 재료의 절반. */
  salvage: [Item, number][];
  /** 닭장: 둥지와 횃대의 자리와 높이, 모이통의 가운데. */
  nests?: [number, number, number][]; perch?: [number, number, number][]; feeder?: [number, number];
  /** 외양간: 물통의 가운데와, 엎드려 자는 자리들. 문이 두 짝인가. */
  tank?: [number, number]; beds?: [number, number][]; pair?: boolean;
}
export const SHEDS: Record<string, ShedDef> = {
  coop: { w: 5, d: 3, door: [-1, 0.56], tall: 1.95, roof: 2.05, inside: [[0.15, -1.28, 2.28, -0.74, 0.6], [-2.28, -1.28, -0.35, -0.46, 0.7], [1.86, -0.45, 2.28, 0.85, 0.42]], salvage: [["plank", 12], ["straw", 5], ["stone", 4]], nests: [[0.53, -0.93, 0.27], [1.21, -0.93, 0.27], [1.89, -0.93, 0.27]], perch: [...[-2, -1.6, -1.2, -0.8].map((x): [number, number, number] => [x, -0.56, 0.49]), ...[-1.8, -1.4, -1, -0.6].map((x): [number, number, number] => [x, -0.87, 0.725])], feeder: [2.07, 0.2] },
  // 외양간: 뒷벽에 건초통과 물통, 양옆에 짚을 깐 잠자리
  barn: { w: 7, d: 5, door: [0, 0.95], pair: true, tall: 2.3, roof: 2.4, inside: [[-2.95, -2.28, -0.05, -1.72, 0.85], [0.6, -2.28, 2.95, -1.72, 0.55]], salvage: [["plank", 20], ["trunk", 3], ["stone", 10], ["rope", 2]], feeder: [-1.5, -2], tank: [1.78, -2], beds: [[-2.6, 0], [2.6, 0], [-2.6, 1.45], [2.6, 1.45], [-1.45, 0.75], [1.45, 0.75], [-1.5, 1.85], [1.5, 1.85]] },
};
/** 벽의 바깥 끝과 두께. */
const EDGE = 0.08, THICK = 0.14;
export const isShed = (b: Body): boolean => !!b.fix && b.fix.name in SHEDS;
/** 앞면이 보는 각도. turn은 0 남, 1 동, 2 북, 3 서다. */
export const faceOf = (turn: number): number => ((turn % 4) * Math.PI) / 2;
/** 건물의 좌표를 세계로. */
export const outOf = (b: { x: number; z: number; turn?: number }, x: number, z: number): [number, number] => {
  const t = (b.turn ?? 0) % 4, [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][t];
  return [b.x + x * c + z * s, b.z + z * c - x * s];
};
/** 세계의 좌표를 건물의 것으로. */
export const intoOf = (b: { x: number; z: number; turn?: number }, x: number, z: number): [number, number] => {
  const t = (b.turn ?? 0) % 4, [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][t], dx = x - b.x, dz = z - b.z;
  return [dx * c - dz * s, dx * s + dz * c];
};
/** 막는 것들. 첫째가 문짝, 마지막이 지붕이다. 가운데가 (0, 0)이고 turn만큼 돌아 있다. */
export function shedBlocks(name: string, x: number, z: number, turn: number): Block[] {
  const q = SHEDS[name], X = q.w / 2 - EDGE, Z = q.d / 2 - EDGE, [dx, dr] = q.door, at = { x, z, turn };
  const box = (x0: number, z0: number, x1: number, z1: number, hi: number, lo = 0): Block => ({ p: ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as [number, number][]).map(([a, b]) => outOf(at, a, b)), lo, hi, off: true });
  return [
    box(dx - dr, Z - THICK, dx + dr, Z, q.tall), box(-X, Z - THICK, dx - dr, Z, q.tall), box(dx + dr, Z - THICK, X, Z, q.tall),
    box(-X, -Z, X, -Z + THICK, q.tall), box(-X, -Z, -X + THICK, Z, q.tall), box(X - THICK, -Z, X, Z, q.tall),
    ...q.inside.map(([a, b, c, d, h]) => box(a, b, c, d, h)), box(-X - 0.1, -Z - 0.1, X + 0.1, Z + 0.1, q.roof + 0.6, q.roof),
  ];
}
export const shed = {
  /** 그 자리를 덮은 건물. m은 넉넉히 볼 거리다. 지붕 밑이면 비가 들지 않는다. */
  housed(this: World, x: number, z: number, m = 0): Body | undefined {
    return this.sheds.find((b) => {
      if (b.gone > 0) return false;
      const q = SHEDS[b.fix!.name], [u, v] = intoOf(b, x, z);
      return Math.abs(u) < q.w / 2 + m && Math.abs(v) < q.d / 2 + m;
    });
  },
  /** 건물이 차지하는 칸들의 가운데. */
  footOf(name: string, cx: number, cz: number, turn: number): [number, number][] {
    const q = SHEDS[name], side = turn % 2 === 1, w = side ? q.d : q.w, d = side ? q.w : q.d;
    return Array.from({ length: w * d }, (_, i) => [cx - (w - 1) / 2 + (i % w), cz - (d - 1) / 2 + Math.floor(i / w)]);
  },
  /** 그 점에서 벽까지의 거리. 안쪽이면 0이다. */
  shedGap(b: Body, x: number, z: number): number {
    const q = SHEDS[b.fix!.name], [u, v] = intoOf(b, x, z);
    return Math.hypot(Math.max(0, Math.abs(u) - q.w / 2 + EDGE), Math.max(0, Math.abs(v) - q.d / 2 + EDGE));
  },
  /** 문 앞의 자리 (바깥으로 far만큼). */
  doorOf(b: Body, far = 0): [number, number] {
    const q = SHEDS[b.fix!.name];
    return outOf(b, q.door[0], q.d / 2 - EDGE + far);
  },
  /** 안이 비어 있는가. 사람이나 물건, 동물이 있으면 거두지 못한다. */
  vacant(this: World, b: Body): boolean {
    const here = (x: number, z: number) => this.housed(x, z, 0.1) === b;
    return !this.players.some((p) => here(p.x, p.z)) && !this.solid.some((o) => o.gone <= 0 && !o.by && here(o.x, o.z));
  },
  /** 통째로 거두어 가방에 넣는다. */
  foldShed(this: World, p: Player, b: Body): void {
    if (b.gone > 0 || b.state.burn > 0) return;
    if (!this.vacant(b)) return void this.events.push({ type: "lack", who: p.id, need: "안에 있는 것을 먼저 내보낸다" });
    // 둥지의 계란, 남은 모이와 건초, 헌 짚은 가방으로 돌아온다
    (p.bag.egg += b.nests?.reduce((a, n) => a + n.eggs.length, 0) ?? 0), (p.bag[b.nests ? "feed" : "hay"] += b.feed ?? 0), (p.bag.litter += b.dung ?? 0);
    this.pullTile(p, b);
  },
  /** 무너진 자리에 재료의 절반이 남는다. 부서졌으면(whole) 안에 든 것도 쏟아진다. */
  salvage(this: World, b: Body, whole = false): void {
    const q = SHEDS[b.fix!.name];
    if (whole) for (const [k, n] of [["egg", b.nests?.reduce((a, v) => a + v.eggs.length, 0) ?? 0], [b.nests ? "feed" : "hay", b.feed ?? 0], ["litter", b.dung ?? 0]] as [Item, number][]) if (n > 0) this.drop(k, ...outOf(b, 0, 0.8), 0.2, n);
    q.salvage.forEach(([k, n], i) => { const [x, z] = outOf(b, (i - (q.salvage.length - 1) / 2) * 1.2, 0); this.drop(k, x, z, 0.2, n); });
  },
};
