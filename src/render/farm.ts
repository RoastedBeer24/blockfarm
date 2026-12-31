// 시안용 장면: 농장 한 귀퉁이.
import * as THREE from "three";
import { type Land, paintCliff, paintGround, TILE } from "../art/ground";
import type { Pix } from "../art/pix";
import type { Matter } from "../sim/matter";
import { scatter, type Stand } from "./actor";
import { pixelTexture } from "./models";
import { MAP, type MapDef } from "../maps";
import { SURFACE } from "../sim/pond";
import { outland, Rim } from "./rim";
import { seasonal } from "./season";
import { clash, post, type Spot, thing, type Thing } from "./place";

/** 땅의 크기와 높낮이는 지도(src/maps.ts)가 정한다. */
export const W = MAP.w, H = MAP.h, high = (x: number, z: number): number => (MAP.high(x, z) ? 1 : 0), FIELD = MAP.field;
const RISE = 1.5;
/** 흙길 위인가. */
export const onPath = (x: number, z: number, wide = 1, path = MAP.path): boolean => path.some((l) => l.some((p, k) => {
  if (!k) return false;
  const [ax, ay] = l[k - 1], dx = p[0] - ax, dy = p[1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, z - ay - dy * t) < wide;
}));
/** 헤치고 지나가는 것: 둘레와 그 안에서 걷는 빠르기의 몫. */
export const SOFT: Record<string, { r: number; slow: number }> = {
  bush: { r: 0.62, slow: 0.4 }, tomato: { r: 0.36, slow: 0.55 }, sunflower: { r: 0.22, slow: 0.7 }, cabbage: { r: 0.4, slow: 0.6 }, carrot: { r: 0.26, slow: 0.75 }, sprout: { r: 0.1, slow: 0.95 }, "weed-0": { r: 0.36, slow: 0.62 }, "weed-1": { r: 0.36, slow: 0.62 },
};
/** 타거나 부서지는 붙박이: 재질과 튼튼함. 예외는 없다. 집도 탄다. 돌은 재질 때문에 타지 않는다. */
export const FIXED: Record<string, { mat: Matter; hp: number; name: string; safe?: boolean; stump?: number; wide?: number; tough?: number; fuel?: number }> = {
  house: { mat: "wood", hp: 600, name: "집", stump: 0.29, tough: 3.5, fuel: 34 }, rock: { mat: "stone", hp: 90, name: "바위" },
  "tree-0": { mat: "tree", hp: 150, name: "나무", stump: 0.7, wide: 0.75 }, "tree-1": { mat: "tree", hp: 150, name: "나무", stump: 0.7, wide: 0.75 }, "tree-blossom": { mat: "tree", hp: 150, name: "꽃나무", stump: 0.7, wide: 0.75 },
  fence: { mat: "wood", hp: 30, name: "울타리" }, post: { mat: "wood", hp: 30, name: "말뚝" }, crate: { mat: "wood", hp: 34, name: "상자" }, sign: { mat: "wood", hp: 34, name: "팻말" },
  bin: { mat: "wood", hp: 80, name: "출하 상자" },
  mailbox: { mat: "wood", hp: Infinity, name: "우편함" }, "stone-0": { mat: "stone", hp: 26, name: "돌" }, "stone-1": { mat: "stone", hp: 26, name: "돌" }, branch: { mat: "wood", hp: 12, name: "나뭇가지" },
  reed: { mat: "leaf", hp: 1, name: "부들" }, lily: { mat: "leaf", hp: 1, name: "연잎" },
  "weed-0": { mat: "leaf", hp: 1, name: "잡초" }, "weed-1": { mat: "leaf", hp: 1, name: "잡초" },
  scarecrow: { mat: "straw", hp: 24, name: "밭 허수아비" }, bush: { mat: "leaf", hp: 1, name: "덤불" },
  sunflower: { mat: "leaf", hp: 1, name: "해바라기", safe: true }, tomato: { mat: "leaf", hp: 1, name: "토마토", safe: true }, cabbage: { mat: "leaf", hp: 1, name: "양배추", safe: true }, carrot: { mat: "leaf", hp: 1, name: "당근", safe: true },
};
const texture = (p: Pix, steps: number) => pixelTexture(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), steps);

export class Farm {
  readonly group = new THREE.Group();
  /** 놓인 물건과 그 자리. */
  things: Thing[] = [];
  /** 벨 수 있는 풀과 꽃. */
  wild: { spot: Spot; mesh: THREE.InstancedMesh; i: number }[] = [];

  /** 타거나 부서지는 붙박이. */
  fixed: { thing: Thing; stand: Stand; i: number }[] = [];

  /** 바깥의 숲과, 예전 저장의 차례에서 지금 차례로 옮기는 표 (-1이면 없어졌다). */
  rim: Rim;
  moved: number[] = [];

  /** bare면 밭과 작물은 게임이 따로 그린다. */
  constructor(private bare = false, private map: MapDef = MAP, late = false) {
    this.rim = new Rim(map);
    if (!late) this.soil();
  }
  private pix: Uint8ClampedArray | null = null;
  private row = 0;
  private land(): Land {
    const { map, bare } = this, pond = map.pond;
    return { w: map.w, h: map.h, path: map.path, field: bare ? [] : map.field.map((q) => [q.x, q.z] as [number, number]), wet: () => false, shore: pond ? (x, y) => pond.edge(x, y) : undefined, paved: map.paved };
  }
  /** 땅 그림을 n줄(칸) 더 칠한다. 다 칠했으면 참이다. */
  paintSome(n: number): boolean {
    const { w, h } = this.map, to = Math.min(h, this.row + n), side = w * TILE * 4;
    this.pix ??= new Uint8ClampedArray(side * h * TILE);
    if (this.row < to) this.pix.set(new Uint8ClampedArray(paintGround(this.land(), this.row, to).data), this.row * TILE * side), (this.row = to);
    return this.row >= h;
  }
  /** 땅과 절벽을 그린다. 먼 지역은 여는 시간을 아끼려고 나중에 부른다. */
  soil(): void {
    const { map } = this;
    if (this.group.userData.soil) return;
    this.group.userData.soil = true;
    const { w: W, h: H, pond } = map, high = (x: number, z: number): number => +map.high(x, z);
    const pos: number[] = [], uv: number[] = [], side: number[] = [], suv: number[] = [];
    const quad = (out: number[], o2: number[], p: number[][], t: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) (out.push(...p[i]), o2.push(...t[i]));
    };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const y = high(x, z) * RISE;
      // 연못 자리는 잘게 나눠 바닥까지 판다. 경사는 블록의 각이 살게 여덟 칸으로 끊는다
      if (pond && !y && pond.edge(x + 0.5, z + 0.5) < 1) {
        for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
          const at = (a: number, b: number) => [x + (i + a) / 8, -pond.bed(x + (i + a) / 8, z + (j + b) / 8), z + (j + b) / 8], c = [at(0, 0), at(0, 1), at(1, 1), at(1, 0)];
          quad(pos, uv, c, c.map((q) => [q[0] / W, q[2] / H]));
        }
        continue;
      }
      quad(pos, uv, [[x, y, z], [x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z]], [[x / W, z / H], [x / W, (z + 1) / H], [(x + 1) / W, (z + 1) / H], [(x + 1) / W, z / H]]);
      // 낮은 이웃을 보는 옆면
      if (y && !high(x, z + 1) && z + 1 < H) quad(side, suv, [[x, y, z + 1], [x, 0, z + 1], [x + 1, 0, z + 1], [x + 1, y, z + 1]], [[x / 8, 0], [x / 8, 1], [(x + 1) / 8, 1], [(x + 1) / 8, 0]]);
      if (y && x + 1 < W && !high(x + 1, z)) quad(side, suv, [[x + 1, y, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z], [x + 1, y, z]], [[z / 8, 0], [z / 8, 1], [(z + 1) / 8, 1], [(z + 1) / 8, 0]].reverse().map((_, i, r) => [r[[3, 2, 1, 0][i]][0], [0, 1, 1, 0][i]]));
      // 화면을 돌리면 뒤쪽에서도 보인다
      if (y && x > 0 && !high(x - 1, z)) quad(side, suv, [[x, y, z], [x, 0, z], [x, 0, z + 1], [x, y, z + 1]], [[z / 8, 0], [z / 8, 1], [(z + 1) / 8, 1], [(z + 1) / 8, 0]]);
      if (y && z > 0 && !high(x, z - 1)) quad(side, suv, [[x + 1, y, z], [x + 1, 0, z], [x, 0, z], [x, y, z]], [[(x + 1) / 8, 0], [(x + 1) / 8, 1], [x / 8, 1], [x / 8, 0]]);
    }
    // 화면 끝까지 이어지는 낮은 풀밭과 높은 풀밭
    const geo = (p: number[], t: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
      g.computeVertexNormals();
      return g;
    };
    const ground = new THREE.Mesh(geo(pos, uv), seasonal(new THREE.MeshLambertMaterial({ map: this.skin() }), "ground", false));
    ground.receiveShadow = ground.castShadow = true;
    const wall = texture(paintCliff(8 * TILE, RISE * TILE), 4);
    wall.wrapS = THREE.RepeatWrapping;
    const cliff = new THREE.Mesh(geo(side, suv), seasonal(new THREE.MeshLambertMaterial({ map: wall }), "ground", false));
    cliff.receiveShadow = true;
    this.group.add(ground, cliff);
    // 맵 바깥: 화면 끝에 가장자리가 드러나지 않게 같은 풀빛으로 잇는다
    const rest = seasonal(new THREE.MeshLambertMaterial({ color: "#7eb962" }), "ground", false);
    // 둘레가 있는 땅은 바깥까지 이어 그린다
    if (map.rim) this.group.add(outland(map, cliff.material));
    else for (const [x, y, z, w, d] of [[W + 69, -0.02, H / 2, 140, 240], [W / 2, -0.02, H + 59, W, 120], [-30, RISE - 0.001, 30, 60, 160], [W / 2, RISE - 0.001, -30, W, 60]]) {
      const far = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), rest);
      far.position.set(x, y, z);
      far.receiveShadow = true;
      this.group.add(far);
    }
  }

  private skin(): THREE.Texture {
    this.paintSome(this.map.h);
    const t = pixelTexture(new ImageData(this.pix! as Uint8ClampedArray<ArrayBuffer>, this.map.w * TILE, this.map.h * TILE), 5);
    return (this.pix = null), t;
  }
  /** 높은 땅의 벽이나 가장자리와 어긋나는가: 낮은 물건이 벽에 박히거나, 높은 물건의 밑동이 허공에 걸린다. */
  private offGround(t: Thing): boolean {
    const y = t.spot[1];
    if (t.name === "reed" || t.name === "lily") return false;
    return t.solids.some((s) => {
      if (y < 0.1 && s.lo >= RISE) return false;
      if (y > 0.1 && s.lo > y + 0.1) return false;
      const c = s.p.reduce((a, q) => [a[0] + q[0] / s.p.length, a[1] + q[1] / s.p.length], [0, 0]);
      return [...s.p, c].some(([x, z]) => +this.map.high(x, z) * RISE !== y);
    });
  }
  /** 겹친 물건들. 비어 있어야 한다 (tools/check.mjs가 본다). 이어 붙이는 울타리끼리는 뺀다. */
  clashes(extra: Thing[] = []): string[] {
    const all = [...this.things, ...extra], out: string[] = [], tag = (t: Thing) => `${t.name}(${t.x.toFixed(1)}, ${t.z.toFixed(1)})`;
    const rail = (t: Thing) => t.name === "fence" || t.name === "post" || t.name in (this.map.rim?.set ?? {});
    all.forEach((a, i) => {
      if (this.offGround(a)) out.push(`${tag(a)} 땅과 어긋남`);
      for (const b of all.slice(i + 1)) {
        const d = rail(a) && rail(b) ? 0 : clash(a, b);
        if (d > 0.005) out.push(`${tag(a)} - ${tag(b)} ${d.toFixed(2)}칸`);
      }
    });
    return out;
  }

  /** actors는 서 있을 사람과 몬스터의 자리. 풀과 꽃이 그 발밑에 나지 않게 한다. */
  async fill(actors: { name: string; x: number; z: number; r: number; h: number }[] = [], extra: Record<string, Spot[]> = {}): Promise<void> {
    const { w: W, h: H, pond } = this.map, cells = this.map.field.map((q) => [q.x, q.z] as [number, number]), high = (x: number, z: number): number => +this.map.high(x, z), path = this.map.path;
    const r = (i: number, s = 0) => {
      const v = Math.sin(i * 91.7 + s * 33.1) * 43758.5453;
      return v - Math.floor(v);
    };
    // 작물은 제 칸 안에 머물도록 조금씩만 돌린다
    const crop = (row: number, turn = 0.3, size = 1) => cells.filter(([, y]) => y === row).map(([x, y]) => [x + 0.5, 0, y + 0.5, (r(x * 7 + y) - 0.5) * turn, size * (0.94 + r(x + y * 3) * 0.1)] as Spot);
    const set: Record<string, Spot[]> = { ...this.map.set };
    if (cells.length) Object.assign(set, { sunflower: crop(12).map(([x, y, z, a, s]) => [x, y, z, 0.35 + a, s]), tomato: crop(13), carrot: [...crop(14), ...crop(16)], cabbage: crop(15, 0.16, 0.9) });
    if (set.lily) set.lily = set.lily.map(([x, , z, a, s]) => [x, -SURFACE - 0.01, z, a, s]);
    const put = async (name: string, spots: Spot[]) => Promise.all(spots.map((q) => thing(name, q)));
    if (this.bare) for (const k of ["carrot", "tomato", "cabbage", "sunflower"]) delete set[k];
    // 상자를 움직이는 물건으로 쓰면 붙박이로는 놓지 않는다
    if (extra.crate) delete set.crate;
    // extra는 자리만 잡아 둔다. 움직이는 것이라 그리기는 부른 쪽이 한다
    this.things = (await Promise.all(Object.entries({ ...set, ...extra }).map(([n, q]) => put(n, q)))).flat();
    await this.strew(set, actors.map((a) => post(a.name, a.x, 0, a.z, a.r, a.h)), r);

    // 예전에 붙박이였던 울타리와 바깥 나무는 걷어 내고, 돌담과 바깥 숲을 놓는다
    const old = Object.entries(set).map(([n, q]) => [n, [...q]] as [string, Spot[]]), gone = new Set<Spot>();
    if (this.map.rim) {
      for (const [n, q] of Object.entries(set)) q.forEach((s) => this.map.rim!.beyond(n, s) && gone.add(s)), (set[n] = q.filter((s) => !gone.has(s)));
      this.things = this.things.filter((t) => !gone.has(t.spot));
      const edge = (await Promise.all(Object.entries(this.map.rim.set).map(([n, q]) => put(n, q)))).flat();
      this.things.push(...edge), Object.assign(set, this.map.rim.set);
      await this.rim.fill(edge, old.flatMap(([n, q]) => (n.startsWith("tree") ? q.filter((s) => gone.has(s)).map((s) => [n, s] as [string, Spot]) : [])));
      this.group.add(this.rim.group);
    }

    // 풀과 꽃: 자리를 하나씩 대어 보고, 무엇과도 겹치지 않을 때만 심는다
    const fixed = [...this.things, ...actors.map((a) => post(a.name, a.x, 0, a.z, a.r, a.h))], wild: Record<string, Spot[]> = { tuft: [], flower: [] };
    for (let i = 0; i < this.map.grass; i++) {
      const x = r(i, 1) * W, z = r(i, 2) * H;
      const road = onPath(x, z, 1, path) || !!this.map.paved?.(x, z);
      if (road || (this.map.rim && (high(x, z) || x > this.map.inside.x1 - 0.5 || z > this.map.inside.z1 - 0.5)) || (pond && pond.edge(x, z) < 0.3) || cells.some(([cx, cy]) => x > cx - 0.35 && x < cx + 1.35 && z > cy - 0.35 && z < cy + 1.35)) continue;
      const name = i % 6 ? "tuft" : "flower", spot: Spot = [x, high(x, z) * RISE, z, r(i, 3) * 6, 0.8 + r(i, 4) * 0.5], t = await thing(name, spot);
      if (this.offGround(t) || fixed.some((o) => clash(t, o, 0.06))) continue;
      fixed.push(t);
      this.things.push(t);
      wild[name].push(spot);
    }
    const made = this.things.slice();
    // 붙박이의 번호는 어느 창에서든 같아야 한다. 다 만든 뒤 적힌 차례대로 번호를 매긴다
    const kinds = Object.entries(set).filter((q) => q[1].length), stands = await Promise.all(kinds.map(([n, q]) => scatter(n, q, true, n in SOFT, n in FIXED ? { stump: FIXED[n].stump ?? 0, fruit: n === "tomato" ? 2.8 / 16 : undefined } : null)));
    // 저장은 이 차례로 적힌다. 나중에 붙박이가 된 부들과 연잎은 맨 뒤에 두어, 예전 저장의 차례가 밀리지 않게 한다
    const late = (n: string) => n === "reed" || n === "lily";
    for (const last of [false, true]) kinds.forEach(([n, q], k) => n in FIXED && late(n) === last && q.forEach((spot, i) => this.fixed.push({ thing: made.find((t) => t.spot === spot)!, stand: stands[k], i })));
    if (this.map.gaps?.length && set["wall-gap"]) {
      const spots = set["wall-gap"], whole = await scatter("wall-1", spots);
      for (const m of whole.meshes) m.frustumCulled = false;
      this.group.add(whole), (this.rubble = { stand: stands[kinds.findIndex(([n]) => n === "wall-gap")], whole, spots }), this.patch([0]);
    }
    if (this.map.rim) {
      const now = new Map(this.fixed.map((f, i) => [f.thing.spot, i]));
      for (const last of [false, true]) for (const [n, q] of old) if (n in FIXED && late(n) === last) for (const s of q) this.moved.push(now.get(s) ?? -1);
    }
    this.group.add(...stands, ...(await Promise.all([...Object.entries(wild).map(async ([n, q]) => {
      const g = await scatter(n, q, false, true);
      q.forEach((spot, i) => this.wild.push({ spot, mesh: g.children[0] as THREE.InstancedMesh, i }));
      return g;
    })])));
  }
  private rubble: { stand: Stand; whole: Stand; spots: Spot[] } | null = null;
  private patched = "";
  /** 고친 틈에는 무너진 담 대신 온전한 담을 세운다. left는 틈마다의 튼튼함이다. */
  patch(left: number[]): void {
    const q = this.rubble, key = left.map((v) => +(v > 0)).join();
    if (!q || key === this.patched) return;
    this.patched = key;
    const m = new THREE.Object3D();
    q.spots.forEach((s, i) => {
      const k = (this.map.gaps ?? []).reduce((a, g, n, l) => (Math.hypot(g.x - s[0], g.z - s[2]) < Math.hypot(l[a].x - s[0], l[a].z - s[2]) ? n : a), 0), up = (left[k] ?? 0) > 0;
      for (const [stand, on] of [[q.stand, !up], [q.whole, up]] as const) m.position.set(s[0], s[1], s[2]), m.rotation.set(0, s[3], 0), m.scale.setScalar(on ? 1 : 1e-4), m.updateMatrix(), stand.place(i, m.matrix);
    });
  }
  /** 버려진 땅에 널린 것들: 자리를 하나씩 대어 보고, 겹치지 않으면 놓는다. 어느 창에서든 같은 자리다. */
  private async strew(set: Record<string, Spot[]>, actors: Thing[], r: (i: number, s?: number) => number): Promise<void> {
    const { w: W, h: H, pond } = this.map, high = (x: number, z: number): number => +this.map.high(x, z), taken = [...this.things, ...actors], { x0, z0, x1, z1 } = this.map.inside, yard = this.map.places.find((q) => q.kind === "door");
    // 잡초와 돌은 고르게 퍼지지 않고 무리를 짓는다
    const thick = (x: number, z: number) => 0.5 + 0.28 * Math.sin(x * 0.42 + Math.sin(z * 0.31) * 1.7) + 0.28 * Math.sin(z * 0.47 + Math.cos(x * 0.27) * 2.1);
    for (const [k, { names, n, size, gap, outside }] of this.map.strewn.entries()) {
      const tree = names[0].startsWith("tree");
      for (let i = 0, left = n; left > 0 && i < n * 14; i++) {
        const q = i * 3 + k * 7001, x = 0.6 + r(q, 1) * (W - 1.2), z = 0.6 + r(q, 2) * (H - 1.2), out = x > x1 + 0.7 || z > z1 + 0.7;
        if (out !== !!outside || (!out && (x < x0 || z < z0 || x > x1 - 0.7 || z > z1 - 0.7))) continue;
        if (high(x, z) || onPath(x, z, tree ? 2 : 1.25, out ? this.map.rim?.road : this.map.path) || (pond && pond.edge(x, z) < (tree ? 1.6 : 0.6))) continue;
        // 집 앞마당은 치워져 있다
        if (yard && Math.hypot((x - yard.x) / 1.7, z - yard.z - 1.6) < (tree ? 5 : 3.1)) continue;
        if (!tree && !out && r(q, 5) > thick(x, z) * 1.25) continue;
        const name = names[Math.floor(r(q, 3) * names.length)], spot: Spot = [x, 0, z, r(q, 4) * 6.28, size[0] + r(q, 6) * (size[1] - size[0])], t = await thing(name, spot);
        if (this.offGround(t) || taken.some((o) => clash(t, o, gap))) continue;
        taken.push(t), this.things.push(t), (set[name] = [...(set[name] ?? []), spot]), left--;
      }
    }
  }
  /** 처음 한 번 그린 뒤에 부른다. */
  settle(): void {
    for (const f of this.fixed) if (f.i === 0) f.stand.settle();
  }
  /** 붙박이의 크기와 기울기 (흔들리거나 다시 자랄 때). */
  pose(n: number, k: number, tx = 0, tz = 0, lift = 0): void {
    const { thing: { spot }, stand, i } = this.fixed[n], o = new THREE.Object3D();
    o.position.set(spot[0], spot[1] + lift, spot[2]);
    o.rotation.set(tz, 0, -tx);
    o.rotateY(spot[3]);
    o.scale.setScalar((spot[4] ?? 1) * Math.max(0.0001, k));
    o.updateMatrix();
    stand.place(i, o.matrix);
  }
  /** 베거나 다시 자라게 한다. k는 자란 정도 (0..1). */
  grow(n: number, k: number): void {
    const { spot, mesh, i } = this.wild[n], o = new THREE.Object3D();
    o.position.set(spot[0], spot[1], spot[2]);
    o.rotation.y = spot[3];
    o.scale.setScalar((spot[4] ?? 1) * Math.max(0.0001, k));
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }
}
