// 밭과 작물 그리기: 일군 칸이 늘고 줄어도 되게, 칸마다 땅 그림을 따로 칠하고 작물은 종류별로 모아 그린다.
import * as THREE from "three";
import { BRIM, paintFloor, paintPlot, TILE } from "../art/ground";
import type { Rich } from "../sim/manure";
import { type Floor, MOST_FLOORS, MOST_SHEDS, MOST_TILES } from "../sim/tiles";
import { TINT } from "../play/water";
import { type Bed, type Crop, CROPS, type Form } from "../sim/crops";
import { scatter, type Stand } from "./actor";
import { seasonal } from "./season";

const CELL = TILE + BRIM * 2, COLS = 16;
/** 모양마다의 새싹. */
const SPROUT: Partial<Record<Form, string>> = { grain: "sprout-blade", tuber: "sprout-blade", tree: "sprout-tree", shrub: "sprout-tree", mush: "sprout-mush", mud: "sprout-water", water: "sprout-water" };
/** 열매가 따로 떨어져 있어, 거둔 뒤에는 열매만 없는 모양. */
const FRUIT = new Set<Form>(["fruit", "vine", "gourd", "shrub", "tree"]);
/** 자란 정도에 맞는 모델과 크기. 싹, 덜 자란 모습, 열매 없는 모습, 다 자란 모습의 차례로 바뀐다. */
export function stageOf(crop: Crop, g: number): { model: string; size: number; bare: boolean } {
  const c = CROPS[crop], again = !!c.again && FRUIT.has(c.form) && g >= 1 - c.again / c.days - 1e-6;
  if (g < 0.2 && !again) return { model: SPROUT[c.form] ?? "sprout", size: 0.8 + g * 2, bare: false };
  if (g >= 1 || again) return { model: `crop-${crop}`, size: 1, bare: g < 1 };
  if (g < 0.66 || !FRUIT.has(c.form)) return { model: `crop-${crop}-mid`, size: 0.62 + g * 0.42, bare: false };
  return { model: `crop-${crop}`, size: 0.5 + g * 0.5, bare: true };
}
/** 심는 자리마다 포기가 놓이는 높이와 크기. */
export const SEAT: Record<Bed, [number, number]> = { soil: [0, 1], paddy: [0.02, 1], shore: [-0.24, 1], log: [0.37, 1], tree: [0, 1], pot: [0.45, 0.86] };
/** 그릴 작물 한 포기. gone이 -1이면 열매만 없다. */
export interface Sprig { model: string; x: number; z: number; turn: number; size: number; tx: number; tz: number; lift: number; char: number; gone: number }
/** 땅에 까는 그림: 칸마다 따로 칠해 한 장에 모아 둔다. 달라진 칸만 다시 칠한다. */
export class Sheet {
  readonly soil: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private data: Uint8Array<ArrayBuffer>;
  private map: THREE.DataTexture;
  private drawn: string[] = [];
  private rows: number;
  constructor(private max: number, private y: number, lift: number) {
    this.rows = Math.ceil(max / COLS);
    this.data = new Uint8Array(COLS * CELL * this.rows * CELL * 4);
    this.map = new THREE.DataTexture(this.data, COLS * CELL, this.rows * CELL);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.magFilter = THREE.NearestFilter;
    this.map.minFilter = THREE.LinearFilter;
    const g = new THREE.BufferGeometry(), n = max * 6;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const up = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) up[i * 3 + 1] = 1;
    g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    g.setDrawRange(0, 0);
    this.soil = new THREE.Mesh(g, seasonal(new THREE.MeshLambertMaterial({ map: this.map, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -lift, polygonOffsetUnits: -4 * lift }), "ground", false));
    this.soil.receiveShadow = true;
    this.soil.frustumCulled = false;
  }
  /** 칸마다 열쇠(둘레까지 담은 모습)와 칠하는 법. */
  draw(cells: { cx: number; cz: number; key: string; paint: () => { data: ArrayLike<number> & { subarray(a: number, b: number): ArrayLike<number> } } }[]): void {
    let fresh = false;
    cells.slice(0, this.max).forEach(({ cx, cz, key, paint }, i) => {
      if (this.drawn[i] === key) return;
      this.drawn[i] = key;
      fresh = true;
      const pix = paint(), ox = (i % COLS) * CELL, oy = Math.floor(i / COLS) * CELL, W = COLS * CELL;
      for (let y = 0; y < CELL; y++) this.data.set(pix.data.subarray(y * CELL * 4, (y + 1) * CELL * 4), ((oy + y) * W + ox) * 4);
      const m = BRIM / TILE, H = this.rows * CELL, pos = this.soil.geometry.attributes.position as THREE.BufferAttribute, uv = this.soil.geometry.attributes.uv as THREE.BufferAttribute;
      const c = [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]];
      c.forEach(([u, v], q) => {
        pos.setXYZ(i * 6 + q, cx - m + u * (1 + m * 2), this.y, cz - m + v * (1 + m * 2));
        uv.setXY(i * 6 + q, (ox + 0.02 + u * (CELL - 0.04)) / W, (oy + 0.02 + v * (CELL - 0.04)) / H);
      });
      pos.needsUpdate = uv.needsUpdate = true;
    });
    this.drawn.length = Math.min(this.drawn.length, cells.length);
    this.soil.geometry.setDrawRange(0, Math.min(cells.length, this.max) * 6);
    if (fresh) this.map.needsUpdate = true;
  }
}
export class Plants {
  readonly group = new THREE.Group();
  /** 모델마다 한 벌. 처음 필요할 때 만든다. */
  private stands = new Map<string, Stand | null>();
  private water: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private sheet: Sheet;
  private road: Sheet;
  constructor(private max: number) {
    this.sheet = new Sheet(max, 0.004, 1);
    this.road = new Sheet(MOST_FLOORS, 0.008, 1.5);
    this.group.add(this.sheet.soil, this.road.soil);
    this.water = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uIce: { value: 0 }, uRain: { value: 0 }, uTint: TINT },
      vertexShader: "varying vec2 vAt; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vAt = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `uniform float uTime, uIce, uRain; uniform vec3 uTint; varying vec2 vAt;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = floor(vAt * 24.0) / 24.0;
          float n = noise(p * 1.3 + uTime * 0.12) * 0.6 + noise(p * 3.1 - uTime * 0.17) * 0.4, glint = step(0.72, noise(vec2(p.x * 2.2 + uTime * 0.3, p.y * 7.0)));
          vec3 c = mix(vec3(0.10, 0.27, 0.30), vec3(0.24, 0.50, 0.58), floor(n * 5.0) / 5.0) + glint * vec3(0.16, 0.2, 0.2);
          vec2 cell = floor(p * 2.4), at = fract(p * 2.4) - 0.5;
          float t = fract(uTime * 1.1 + hash(cell) * 7.0), on = step(hash(cell + floor(uTime * 1.1 + hash(cell) * 7.0)), uRain * 0.7);
          c = mix(c, vec3(0.8, 0.92, 0.97), on * (1.0 - t) * step(abs(length(at) - t * 0.42), 0.05));
          float ice = step(0.12, uIce);
          gl_FragColor = vec4(mix(c, mix(vec3(0.38, 0.58, 0.72), vec3(0.62, 0.78, 0.9), step(0.55, n)), ice) * uTint, mix(0.74, 0.94, ice));
          #include <colorspace_fragment>
        }`,
    }), this.max);
    (this.water.count = 0), (this.water.frustumCulled = false), (this.water.renderOrder = 1), (this.water.visible = false);
    this.group.add(this.water);
  }
  /** 한 벌을 만든다. 만드는 동안은 그리지 않는다. */
  async need(name: string): Promise<void> {
    if (this.stands.has(name)) return;
    this.stands.set(name, null);
    const spare = Array.from({ length: name === "bed-egg" ? MOST_SHEDS * 12 : name === "bed-barnmuck" ? MOST_SHEDS * 6 : /^bed-(coop|barn)/.test(name) ? MOST_SHEDS * (name.endsWith("leaf") ? 2 : 1) : /^bed-(rail|dike|gate|trough|mulch)/.test(name) ? MOST_TILES * (/arm|end/.test(name) ? 2 : 1) : name === "bed-rim" ? this.max * 2 : this.max }, () => [0, -50, 0, 0, 0.0001] as [number, number, number, number, number]), crop = name.replace(/^crop-|-mid$/g, "") as Crop, form = CROPS[crop]?.form;
    // 단단한 것은 사람이 지나가도 휘지 않는다
    const s = await scatter(name, spare, true, !name.startsWith("bed-") && form !== "tree" && form !== "shrub" && form !== "vine" && form !== "mush", { stump: 0 });
    for (const m of s.meshes) (m.count = 0), (m.frustumCulled = false);
    s.settle(), this.stands.set(name, s), this.group.add(s);
  }
  async load(): Promise<void> {
    await Promise.all(["sprout", "sprout-blade", "crop-carrot-mid", "crop-carrot"].map((n) => this.need(n)));
  }
  settle(): void {
    for (const s of this.stands.values()) s?.settle();
  }
  /** 땅: 칸의 자리와 젖었는지. */
  ground(plots: { x: number; z: number; moist: boolean; rich?: Rich }[]): void {
    const at = new Map(plots.map((p) => [`${Math.floor(p.x)},${Math.floor(p.z)}`, p])), has = (x: number, y: number) => at.has(`${x},${y}`), wet = (x: number, y: number) => !!at.get(`${Math.floor(x)},${Math.floor(y)}`)?.moist;
    this.sheet.draw(plots.map((p) => {
      const cx = Math.floor(p.x), cz = Math.floor(p.z);
      let key = `${cx},${cz}`;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) key += has(cx + k, cz + j) ? (at.get(`${cx + k},${cz + j}`)!.moist ? 2 : 1) + (at.get(`${cx + k},${cz + j}`)!.rich ?? "") : 0;
      return { cx, cz, key, paint: () => paintPlot(cx, cz, has, wet, (x, y) => at.get(`${x},${y}`)?.rich) };
    }));
  }
  private paved: unknown = null;
  private pavedN = -1;
  /** 깐 길. 목록이 달라졌을 때만 다시 본다. */
  pave(floors: Record<string, Floor>, stamp: number): void {
    if (this.paved === floors && this.pavedN === stamp) return;
    (this.paved = floors), (this.pavedN = stamp);
    const at = (x: number, z: number) => floors[`${x},${z}`];
    this.road.draw(Object.entries(floors).map(([k, kind]) => {
      const [cx, cz] = k.split(",").map(Number);
      let key = k + kind;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) key += at(cx + i, cz + j)?.[0] ?? "-";
      return { cx, cz, key, paint: () => paintFloor(cx, cz, kind, at) };
    }));
  }
  /** 논물: 칸마다 한 장. 이웃한 칸은 이어져 보인다. */
  flood(cells: { x: number; z: number }[], dt: number, ice: number, rain: number): void {
    const u = this.water.material.uniforms, o = new THREE.Object3D();
    (u.uTime.value += dt), (u.uIce.value = ice), (u.uRain.value = rain);
    cells.slice(0, this.max).forEach((c, i) => (o.position.set(c.x, 0.1, c.z), o.updateMatrix(), this.water.setMatrixAt(i, o.matrix)));
    (this.water.count = Math.min(cells.length, this.max)), (this.water.visible = cells.length > 0), (this.water.instanceMatrix.needsUpdate = true);
  }
  draw(list: Sprig[]): void {
    const n = new Map<string, number>(), o = new THREE.Object3D();
    for (const s of list) {
      if (s.size <= 0.001) continue;
      const g = this.stands.get(s.model), i = n.get(s.model) ?? 0;
      if (!g) {
        if (g === undefined) void this.need(s.model);
        continue;
      }
      if (i >= g.meshes[0].instanceMatrix.count) continue;
      n.set(s.model, i + 1);
      o.position.set(s.x, s.lift, s.z);
      o.rotation.set(s.tz, 0, -s.tx);
      o.rotateY(s.turn);
      o.scale.setScalar(s.size);
      o.updateMatrix();
      g.place(i, o.matrix);
      g.char(i, s.char, s.gone);
    }
    for (const [k, g] of this.stands) if (g) for (const m of g.meshes) (m.count = n.get(k) ?? 0), (m.visible = m.count > 0);
  }
}
