// 농장의 바깥: 돌담 너머와 절벽 위를 메우는 숲. 보기만 하는 그림이라 불도 도구도 닿지 않는다. 멀어질수록 어두워진다.
import * as THREE from "three";
import type { MapDef } from "../maps";
import { paintGround } from "../art/ground";
import { scatter, type Stand } from "./actor";
import { pixelTexture } from "./models";
import { clash, type Spot, thing, type Thing } from "./place";
import { BARE, seasonal } from "./season";

/** 지도 밖으로 이만큼 더 그린다. 가장 넓은 화면(21:9)의 구석까지 닿는다. */
export const BEYOND = 20;
const CHUNK = 12, RISE = 1.5;
const roll = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 농장에서 얼마나 떨어진 바깥인가 (칸). 안이면 0 이하. */
export function away(MAP: MapDef, x: number, z: number): number {
  const { x1, z1 } = MAP.inside, low = Math.max(x - x1, z - z1);
  if (!MAP.high(x, z)) return low;
  // 절벽 위: 가장 가까운 낮은 땅까지
  let near = 9;
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (!MAP.high(x + i, z + j) && x + i < x1 && z + j < z1) near = Math.min(near, Math.hypot(i, j));
  if (near < 9) return Math.max(0.1, near - 0.5);
  return Math.max(4.5, -Math.min(x, z), low);
}
/** 바깥으로 갈수록 어두워지는 몫. */
const shade = (d: number): number => 1 - 0.5 * Math.max(0, Math.min(1, (d - 5) / 10));

/** 지도 바깥의 땅. 높낮이는 지도의 규칙이 그대로 이어진다. */
export function outland(MAP: MapDef, cliff: THREE.Material): THREE.Group {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], side: number[] = [], suv: number[] = [], g = new THREE.Group(), W = MAP.w, H = MAP.h, high = (x: number, z: number) => MAP.high(x + 0.5, z + 0.5);
  const quad = (out: number[], o2: number[], p: number[][], t: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) out.push(...p[i]), o2.push(...t[i]); };
  for (let z = -BEYOND; z < H + BEYOND; z++) for (let x = -BEYOND; x < W + BEYOND; x++) {
    const y = high(x, z) ? RISE : 0, inside = x >= 0 && z >= 0 && x < W && z < H;
    // 지도 안의 땅은 Farm이 그린다. 지도 끝에서 바깥으로 떨어지는 옆면만 여기서 잇는다
    if (inside && x && z && x < W - 1 && z < H - 1) continue;
    const c = [[x, y, z], [x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z]];
    if (!inside) quad(pos, uv, c, c.map((q) => [q[0] / 16, q[2] / 16]));
    const k = c.map((q) => { const d = Math.max(-q[0], -q[2], q[0] - W, q[2] - H, 0); return shade(d + 4); });
    if (!inside) for (const i of [0, 1, 2, 0, 2, 3]) col.push(k[i], k[i], k[i]);
    if (y && !high(x, z + 1) && (!inside || z === H - 1)) quad(side, suv, [[x, y, z + 1], [x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, y, z + 1]], [[x / 8, 0], [x / 8, 1], [(x + 1) / 8, 1], [(x + 1) / 8, 0]]);
    if (y && !high(x + 1, z) && (!inside || x === W - 1)) quad(side, suv, [[x + 1, y, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x + 1, y, z]], [[(z + 1) / 8, 0], [(z + 1) / 8, 1], [z / 8, 1], [z / 8, 0]]);
    if (y && !high(x - 1, z) && (!inside || !x)) quad(side, suv, [[x, y, z], [x, 0, z], [x, 0, z + 1], [x, y, z + 1]], [[z / 8, 0], [z / 8, 1], [(z + 1) / 8, 1], [(z + 1) / 8, 0]]);
    if (y && !high(x, z - 1) && (!inside || !z)) quad(side, suv, [[x + 1, y, z], [x + 1, 0, z], [x, 0, z], [x, y, z]], [[(x + 1) / 8, 0], [(x + 1) / 8, 1], [x / 8, 1], [x / 8, 0]]);
  }
  const geo = (p: number[], t: number[], k?: number[]) => {
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), q.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
    if (k) q.setAttribute("color", new THREE.Float32BufferAttribute(k, 3));
    q.computeVertexNormals();
    return q;
  };
  const pix = paintGround({ w: 16, h: 16, path: [], field: [], wet: () => false }), map = pixelTexture(new ImageData(new Uint8ClampedArray(pix.data), pix.w, pix.h), 5);
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  const floor = new THREE.Mesh(geo(pos, uv, col), seasonal(new THREE.MeshLambertMaterial({ map, vertexColors: true }), "ground", false)), wall = new THREE.Mesh(geo(side, suv), cliff);
  floor.receiveShadow = floor.castShadow = wall.receiveShadow = true;
  g.add(floor, wall);
  return g;
}

/** 한 벌로 만든 것을 구역마다 나눈다. 화면에 들어온 구역만 그린다. */
function split(MAP: MapDef, stand: Stand, spots: Spot[]): THREE.InstancedMesh[] {
  const parts = new Map<string, number[]>(), out: THREE.InstancedMesh[] = [], m = new THREE.Matrix4(), c = new THREE.Color();
  spots.forEach((q, i) => { const k = `${Math.floor(q[0] / CHUNK)},${Math.floor(q[2] / CHUNK)}`; parts.set(k, [...(parts.get(k) ?? []), i]); });
  for (const list of parts.values()) stand.meshes.forEach((from, layer) => {
    const mesh = new THREE.InstancedMesh(from.geometry, from.material, list.length);
    list.forEach((i, n) => { from.getMatrixAt(i, m), mesh.setMatrixAt(n, m); if (!layer) mesh.setColorAt(n, c.setScalar(shade(away(MAP, spots[i][0], spots[i][2])))); });
    (mesh.renderOrder = from.renderOrder), (mesh.castShadow = from.castShadow), (mesh.receiveShadow = from.receiveShadow);
    if (from.customDepthMaterial) mesh.customDepthMaterial = from.customDepthMaterial;
    mesh.computeBoundingSphere();
    // 바람에 흔들리는 만큼 넉넉히 잡는다
    mesh.boundingSphere!.radius += 0.6;
    out.push(mesh);
  });
  return out;
}

export class Rim {
  readonly group = new THREE.Group();
  private leafy = new THREE.Group();
  private bare = new THREE.Group();
  /** 자리: 이름마다. 점검 도구가 겹침을 볼 때도 쓴다. */
  spots: Record<string, Spot[]> = {};
  things: Thing[] = [];
  constructor(private map: MapDef) {}
  /** keep은 이미 자리를 차지한 것(돌담과 문), first는 먼저 놓을 자리다. */
  async fill(keep: Thing[], first: [string, Spot][]): Promise<void> {
    const MAP = this.map, cells = new Map<string, Thing[]>(), cell = (x: number, z: number) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
    const add = (t: Thing) => { const k = cell(t.x, t.z); cells.set(k, [...(cells.get(k) ?? []), t]); };
    const near = (t: Thing) => { const l: Thing[] = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) l.push(...(cells.get(cell(t.x + i * 3, t.z + j * 3)) ?? [])); return l; };
    keep.forEach(add);
    const put = async (name: string, spot: Spot, gap: number): Promise<boolean> => {
      const t = await thing(name, spot);
      if (near(t).some((o) => clash(t, o, gap))) return false;
      add(t), this.things.push(t), (this.spots[name] ??= []).push(spot);
      return true;
    };
    const road = (x: number, z: number, wide: number) => MAP.path.some((l) => l.some((p, k) => {
      if (!k) return false;
      const [ax, az] = l[k - 1], dx = p[0] - ax, dz = p[1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - ax - dx * t, z - az - dz * t) < wide;
    }));
    for (const [n, s] of first) if (!road(s[0], s[2], 1.9)) await put(n, s, 0);
    const M = BEYOND - 3, sweep = async (step: number, seed: number, pick: (d: number, up: boolean, r: number, x: number, z: number) => [string, number, number] | null) => {
      for (let j = Math.floor(-M / step); j * step < MAP.h + M; j++) for (let i = Math.floor(-M / step); i * step < MAP.w + M; i++) {
        const n = (j + 90) * 211 + i + 90, x = (i + 0.15 + roll(n, seed) * 0.7) * step, z = (j + 0.15 + roll(n, seed + 1) * 0.7) * step, d = away(this.map, x, z);
        if (d <= 0.05) continue;
        const up = MAP.high(x, z), q = pick(d, up, roll(n, seed + 2), x, z);
        if (!q) continue;
        // 절벽 끝에 걸치지 않게
        if (up && [[0.7, 0], [0, 0.7], [0.5, 0.5]].some(([a, b]) => !MAP.high(x + a, z + b))) continue;
        if (!up && [[-0.9, 0], [0, -0.9], [-0.7, -0.7]].some(([a, b]) => MAP.high(x + a, z + b))) continue;
        await put(q[0], [x, up ? RISE : 0, z, roll(n, seed + 3) * 6.28, q[1]], q[2]);
      }
    };
    // 큰 나무. 담 가까이에는 카메라를 가리지 않게 심지 않는다
    await sweep(2.15, 1, (d, up, r, x, z) => (d < (up ? 1 : 4.6) || road(x, z, 1.9) ? null : [r < 0.62 ? "tree-0" : r < 0.94 ? "tree-1" : "tree-blossom", 0.95 + ((r * 97) % 1) * 0.3, 0]));
    // 그 사이와 담 바로 뒤를 덤불과 바위로 메운다
    await sweep(1.25, 11, (d, up, r, x, z) => (road(x, z, 1.5) || d > 13 || (up ? r > 0.5 : d < 0.7 || r > (d < 5 ? 0.86 : 0.6)) ? null : [r < 0.62 ? "bush" : r < 0.7 ? "rock" : "weed-0", 0.85 + ((r * 53) % 1) * 0.45, 0.02]));
    await sweep(0.8, 21, (d, _up, r, x, z) => (road(x, z, 1.15) || d > 9 || r > 0.55 ? null : [r < 0.4 ? "tuft" : r < 0.48 ? "flower" : r < 0.52 ? "weed-1" : "stone-0", 0.85 + ((r * 31) % 1) * 0.45, 0.02]));
    for (const [n, l] of Object.entries(this.spots)) {
      const small = n === "tuft" || n === "flower";
      if (!BARE.has(n)) this.group.add(...split(this.map, await scatter(n, l, !small, true), l));
      else {
        this.leafy.add(...split(this.map, await scatter(n, l), l));
        // 겨울의 빈 가지는 타서 잎이 사라진 모습과 같은 재질을 쓴다
        const b = await scatter(n, l, true, false, { stump: 0.7 });
        l.forEach((_, i) => b.char(i, 0, 1)), b.settle();
        this.bare.add(...split(this.map, b, l));
      }
    }
    this.bare.visible = false;
    this.group.add(this.leafy, this.bare);
  }
  strip(on: boolean): void {
    (this.leafy.visible = !on), (this.bare.visible = on);
  }
}
