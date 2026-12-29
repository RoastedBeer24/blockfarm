// 밭과 작물 그리기: 일군 칸이 늘고 줄어도 되게, 칸마다 땅 그림을 따로 칠하고 작물은 종류별로 모아 그린다.
import * as THREE from "three";
import { BRIM, paintPlot, TILE } from "../art/ground";
import { type Crop, CROPS } from "../sim/items";
import { scatter, type Stand } from "./actor";
import { seasonal } from "./season";

const CELL = TILE + BRIM * 2, COLS = 16;
type Model = Crop | "sprout";
/** 그릴 작물 한 포기. gone이 -1이면 열매만 없다. */
export interface Sprig { model: Model; x: number; z: number; turn: number; size: number; tx: number; tz: number; lift: number; char: number; gone: number }
export class Plants {
  readonly group = new THREE.Group();
  private stands = {} as Record<Model, Stand>;
  private data: Uint8Array<ArrayBuffer>;
  private map: THREE.DataTexture;
  private soil: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  /** 칸마다 마지막으로 칠한 모습. 달라진 것만 다시 칠한다. */
  private drawn: string[] = [];
  private rows: number;
  constructor(private max: number) {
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
    this.soil = new THREE.Mesh(g, seasonal(new THREE.MeshLambertMaterial({ map: this.map, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), "ground", false));
    this.soil.receiveShadow = true;
    this.soil.frustumCulled = false;
    this.group.add(this.soil);
  }
  async load(): Promise<void> {
    const spare = Array.from({ length: this.max }, () => [0, -50, 0, 0, 0.0001] as [number, number, number, number, number]);
    for (const name of [...(Object.keys(CROPS) as Crop[]), "sprout"] as Model[]) {
      const s = (this.stands[name] = await scatter(name, spare, true, true, { stump: 0, fruit: name === "tomato" ? 2.8 / 16 : undefined }));
      for (const m of s.meshes) (m.count = 0), (m.frustumCulled = false);
      this.group.add(s);
    }
  }
  settle(): void {
    for (const s of Object.values(this.stands)) s.settle();
  }
  /** 땅: 칸의 자리와 젖었는지. */
  ground(plots: { x: number; z: number; moist: boolean }[]): void {
    const at = new Map(plots.map((p) => [`${Math.floor(p.x)},${Math.floor(p.z)}`, p])), has = (x: number, y: number) => at.has(`${x},${y}`), wet = (x: number, y: number) => !!at.get(`${Math.floor(x)},${Math.floor(y)}`)?.moist;
    let fresh = false;
    plots.slice(0, this.max).forEach((p, i) => {
      const cx = Math.floor(p.x), cz = Math.floor(p.z);
      let key = `${cx},${cz}`;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) key += has(cx + k, cz + j) ? (at.get(`${cx + k},${cz + j}`)!.moist ? 2 : 1) : 0;
      if (this.drawn[i] === key) return;
      this.drawn[i] = key;
      fresh = true;
      const pix = paintPlot(cx, cz, has, wet), ox = (i % COLS) * CELL, oy = Math.floor(i / COLS) * CELL, W = COLS * CELL;
      for (let y = 0; y < CELL; y++) this.data.set(pix.data.subarray(y * CELL * 4, (y + 1) * CELL * 4), ((oy + y) * W + ox) * 4);
      const m = BRIM / TILE, H = this.rows * CELL, pos = this.soil.geometry.attributes.position as THREE.BufferAttribute, uv = this.soil.geometry.attributes.uv as THREE.BufferAttribute;
      const c = [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]];
      c.forEach(([u, v], q) => {
        pos.setXYZ(i * 6 + q, cx - m + u * (1 + m * 2), 0.004, cz - m + v * (1 + m * 2));
        uv.setXY(i * 6 + q, (ox + 0.02 + u * (CELL - 0.04)) / W, (oy + 0.02 + v * (CELL - 0.04)) / H);
      });
      pos.needsUpdate = uv.needsUpdate = true;
    });
    this.drawn.length = Math.min(this.drawn.length, plots.length);
    this.soil.geometry.setDrawRange(0, Math.min(plots.length, this.max) * 6);
    if (fresh) this.map.needsUpdate = true;
  }
  draw(list: Sprig[]): void {
    const n = Object.fromEntries(Object.keys(this.stands).map((k) => [k, 0])) as Record<Model, number>, o = new THREE.Object3D();
    for (const s of list) {
      if (s.size <= 0.001) continue;
      const g = this.stands[s.model], i = n[s.model]++;
      o.position.set(s.x, s.lift, s.z);
      o.rotation.set(s.tz, 0, -s.tx);
      o.rotateY(s.turn);
      o.scale.setScalar(s.size);
      o.updateMatrix();
      g.place(i, o.matrix);
      g.char(i, s.char, s.gone);
    }
    for (const [k, g] of Object.entries(this.stands)) for (const m of g.meshes) (m.count = n[k as Model]), (m.visible = m.count > 0);
  }
}
