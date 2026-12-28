// 시안용 장면: 농장 한 귀퉁이.
import * as THREE from "three";
import { type FieldStyle, type Land, paintCliff, paintGround, TILE } from "../art/ground";
import type { Pix } from "../art/pix";
import { scatter } from "./actor";
import { pixelTexture } from "./models";

export const W = 28, H = 26;
const cells: [number, number][] = [];
for (let y = 12; y < 17; y++) for (let x = 12; x < 19; x++) if (!(y === 12 && x > 16) && !(y === 16 && x === 12)) cells.push([x, y]);
const land: Land = {
  w: W, h: H,
  path: [[[8, 9.6], [8.1, 12], [9.2, 15], [9.6, 18.6], [13, 19.6], [19, 19.2], [28, 20.4]], [[9.6, 18.6], [8, 22], [8.4, 26]]],
  field: cells,
  wet: (x) => x < 15.4,
};
/** 높은 땅: 뒤쪽 두 변을 따라 계단처럼 물러난다. */
export const high = (x: number, z: number): number => {
  if (x < 0 || z < 0) return 1;
  const a = [5, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 5, 5, 4, 4, 4][Math.floor(x)] ?? 3, b = [6, 6, 5, 4, 4, 3, 3, 3, 3, 2, 2, 2, 3, 3, 3, 2, 2, 2, 2][Math.floor(z)] ?? 2;
  return z < a - 1 || x < b - 1 ? 1 : 0;
};
const RISE = 1.5;

const canvasOf = (p: Pix): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = p.w, c.height = p.h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
  return c;
};

export class Farm {
  readonly group = new THREE.Group();
  private top: THREE.MeshLambertMaterial;
  private maps = new Map<FieldStyle, THREE.Texture>();

  constructor() {
    this.top = new THREE.MeshLambertMaterial();
    const pos: number[] = [], uv: number[] = [], side: number[] = [], suv: number[] = [];
    const quad = (out: number[], o2: number[], p: number[][], t: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) (out.push(...p[i]), o2.push(...t[i]));
    };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const y = high(x, z) * RISE;
      quad(pos, uv, [[x, y, z], [x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z]], [[x / W, z / H], [x / W, (z + 1) / H], [(x + 1) / W, (z + 1) / H], [(x + 1) / W, z / H]]);
      // 낮은 이웃을 보는 옆면
      if (y && !high(x, z + 1) && z + 1 < H) quad(side, suv, [[x, y, z + 1], [x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, y, z + 1]], [[x / 8, 0], [x / 8, 1], [(x + 1) / 8, 1], [(x + 1) / 8, 0]]);
      if (y && x + 1 < W && !high(x + 1, z)) quad(side, suv, [[x + 1, y, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x + 1, y, z]], [[z / 8, 0], [z / 8, 1], [(z + 1) / 8, 1], [(z + 1) / 8, 0]].reverse().map((_, i, r) => [r[[3, 2, 1, 0][i]][0], [0, 1, 1, 0][i]]));
    }
    // 화면 끝까지 이어지는 낮은 풀밭과 높은 풀밭
    const geo = (p: number[], t: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
      g.computeVertexNormals();
      return g;
    };
    const ground = new THREE.Mesh(geo(pos, uv), this.top);
    ground.receiveShadow = ground.castShadow = true;
    const wall = pixelTexture(canvasOf(paintCliff(8 * TILE, RISE * TILE)));
    wall.wrapS = THREE.RepeatWrapping;
    const cliff = new THREE.Mesh(geo(side, suv), new THREE.MeshLambertMaterial({ map: wall }));
    cliff.receiveShadow = true;
    this.group.add(ground, cliff);
    // 맵 바깥: 화면 끝에 가장자리가 드러나지 않게 같은 풀빛으로 잇는다
    const rest = new THREE.MeshLambertMaterial({ color: "#7eb962" });
    for (const [x, y, z, w, d] of [[40, -0.02, 40, 120, 120], [-30, RISE - 0.001, 10, 60, 160], [40, RISE - 0.001, -30, 80, 60]]) {
      const far = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), rest);
      far.position.set(x, y, z);
      far.receiveShadow = true;
      this.group.add(far);
    }
    this.field("flow");
  }

  field(style: FieldStyle): void {
    let m = this.maps.get(style);
    if (!m) this.maps.set(style, (m = pixelTexture(canvasOf(paintGround(land, style)))));
    this.top.map = m;
    this.top.needsUpdate = true;
  }

  async fill(): Promise<void> {
    const r = (i: number, s = 0) => {
      const v = Math.sin(i * 91.7 + s * 33.1) * 43758.5453;
      return v - Math.floor(v);
    };
    const crop = (row: number, from = 12, to = 18) => cells.filter(([x, y]) => y === row && x >= from && x <= to).map(([x, y]) => [x + 0.5, 0, y + 0.5, r(x * 7 + y) * 6, 0.92 + r(x + y * 3) * 0.16] as [number, number, number, number, number]);
    const posts: [number, number, number, number][] = [];
    for (let x = 11; x < 20; x++) posts.push([x, 0, 11.2, 0]);
    for (let z = 0; z < 6; z++) posts.push([20, 0, 11.2 + z, -Math.PI / 2]);
    const free: [number, number, number, number, number][] = [], flowers: typeof free = [];
    for (let i = 0; i < 420; i++) {
      const x = r(i, 1) * W, z = r(i, 2) * H, y = high(x, z) * RISE;
      const road = land.path.some((l) => l.some((p, k) => k && (() => {
        const [ax, ay] = l[k - 1], dx = p[0] - ax, dy = p[1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - ay) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(x - ax - dx * t, z - ay - dy * t) < 1;
      })()));
      if (road || (x > 11.6 && x < 19.4 && z > 11.6 && z < 17.4) || (x > 5 && x < 11 && z > 5 && z < 10)) continue;
      (i % 6 ? free : flowers).push([x, y, z, r(i, 3) * 6, 0.8 + r(i, 4) * 0.5]);
    }
    const R = RISE;
    this.group.add(
      ...(await Promise.all([
        scatter("house", [[8, 0, 6.9, 0]]),
        scatter("tree-0", [[13.4, 0, 6, 0.4], [1, R, 9, 1], [20.6, R, 2.6, 2], [3.6, 0, 19.6, 1.2, 1.05]]),
        scatter("tree-1", [[23.8, 0, 7.4, 0.2, 1.05], [11.6, R, 0.6, 2], [1, R, 14, 0], [17, R, 1.6, 1, 0.9]]),
        scatter("tree-blossom", [[17.8, 0, 7, 0.9], [2.4, R, 2, 0.3], [24.8, 0, 13.4, 0.5, 0.95]]),
        scatter("rock", [[21.6, 0, 9.4, 0.4], [4.9, 0, 14.6, 1.6, 0.8], [15, 0, 5, 2.4, 0.7], [23, 0, 17.4, 0.9, 0.7]]),
        scatter("fence", posts),
        scatter("post", [[20, 0, 17.2, 0]]),
        scatter("carrot", crop(14)),
        scatter("cabbage", crop(15)),
        scatter("tomato", crop(13)),
        scatter("sunflower", crop(12).map(([x, y, z, r, s]) => [x, y, z, 0.35 + (r / 6 - 0.5) * 0.6, s])),
        scatter("sprout", crop(16)),
        scatter("scarecrow", [[18.5, 0, 12.3, 0.5]]),
        scatter("crate", [[10.4, 0, 11.6, 0.3], [11.4, 0, 18, -0.2]]),
        scatter("mailbox", [[10.2, 0, 10.2, 0]]),
        scatter("tuft", free, false),
        scatter("flower", flowers, false),
      ])),
    );
  }
}
