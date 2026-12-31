// 집과 가게의 안을 그린다: 바닥과 벽(pixelfx로 칠한다), 가구, 창, 벽에 건 것. 자리는 rooms.ts에 있다.
// 지붕은 그리지 않고, 카메라와 방 사이에 서는 벽은 발목 높이로 내려 안이 들여다보이게 한다.
import { ramp } from "pixelfx";
import * as THREE from "three";
import { paint, type Pix } from "../art/pix";
import { originOf, type Room, ROOMS, type Side, WARES } from "../rooms";
import { type Form, HANG, type Piece, wallOf } from "../sim/furnish";
import { ITEM } from "../sim/items";
import type { World } from "../sim/world";
import { Actor, scatter } from "./actor";
import { pixelTexture } from "./models";
import { clash, type Spot, thing, type Thing } from "./place";

const T = 32, TALL = 2.7, LOW = 0.24, THICK = 0.22, U = 1 / 16;
const rnd = (x: number, y: number, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const step = (r: number[], v: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(v)))];
const R = {
  plank: ramp(["#7d5540", "#946649", "#ab7a56", "#bf8e65", "#d0a277"]), dark: ramp(["#523a34", "#654840", "#78574b", "#8a6757", "#9b7866"]), stone: ramp(["#5f6172", "#77798b", "#8c8e9f", "#a1a3b2", "#b7b9c5"]), tile: ramp(["#9a8f8c", "#b5aaa4", "#cbc1b8", "#ddd4c9", "#ebe4d9"]),
  plaster: ramp(["#c9b492", "#ddc9a6", "#ecdbbb", "#f4e7cb", "#faf1dc"]), white: ramp(["#b9bfc0", "#cfd5d3", "#e1e5e1", "#eef0ea", "#f8f8f3"]), sage: ramp(["#93a888", "#a9bc9b", "#bfcfb0", "#d0ddc1", "#dfe9d2"]), sand: ramp(["#b99b6d", "#cfb081", "#dfc396", "#ead3ab", "#f3e1c0"]), blue: ramp(["#6f83a8", "#8297ba", "#96aac9", "#abbdd6", "#c0cfe2"]),
  marble: ramp(["#a39fb0", "#bab6c5", "#cdcad6", "#dddbe4", "#ebeaf0"]), brick: ramp(["#6b4a4a", "#845a54", "#9c6c60", "#b08070", "#c39584"]), log: ramp(["#6d4a38", "#845b42", "#9b6e4e", "#b0825d", "#c4976f"]), beam: ramp(["#5e3f33", "#754f3c", "#8d6249", "#a37556", "#b88a67"]),
};
/** 바닥 한 장. */
function paintFloor(r: Room, seed: number): Pix {
  const W = r.w * T, H = r.d * T, wood = r.floor === "plank" || r.floor === "dark", q = R[r.floor];
  return paint(W, H, 0, 0, (p) => p.shade(0, 0, W, H, (sx, sy) => {
    const x = Math.floor(sx), y = Math.floor(sy), near = Math.min(x, y, W - 1 - x, H - 1 - y), dim = near < 3 ? -1.4 : near < 7 ? -0.6 : 0;
    if (wood) {
      const row = Math.floor(y / 11), long = 74 + Math.floor(rnd(row, 1, seed) * 40), a = x + Math.floor(rnd(row, 2, seed) * 90), n = Math.floor(a / long), u = a - n * long, v = y - row * 11;
      if (v === 0 || u === 0) return step(q, 0.2 + dim);
      const nail = (u === 3 || u === long - 3) && (v === 3 || v === 8);
      return step(q, 2.2 + (rnd(row, n, seed + 3) - 0.5) * 1.5 + (v === 1 ? 0.6 : 0) + (rnd(Math.floor(a / 9), y, seed) < 0.13 ? -0.8 : 0) + (nail ? -2 : 0) + dim);
    }
    const S = r.floor === "tile" ? 32 : 26, row = Math.floor(y / S), a = r.floor === "tile" ? x : x + (row & 1) * 13, col = Math.floor(a / S), u = a - col * S, v = y - row * S;
    if (u === 0 || v === 0) return step(q, 0.3 + dim);
    const own = r.floor === "tile" ? ((row + col) & 1 ? 0.9 : -0.5) : (rnd(row, col, seed) - 0.5) * 1.6;
    return step(q, 2.3 + own + (u === 1 || v === 1 ? 0.6 : u === S - 1 || v === S - 1 ? -0.5 : 0) + (rnd(Math.floor(x / 3), Math.floor(y / 3), seed) < 0.07 ? -0.7 : 0) + dim);
  }));
}
/** 벽 한 면. door가 있으면 그 자리에 문을 그린다. */
function paintWall(kind: Room["wall"], long: number, seed: number, door: number | null): Pix {
  const W = Math.round(long * T), H = Math.round(TALL * T), q = R[kind], b = R.beam, timber = ["plaster", "sage", "sand", "white"].includes(kind);
  return paint(W, H, 0, 0, (p) => p.shade(0, 0, W, H, (sx, sy) => {
    const x = Math.floor(sx), y = Math.floor(sy), up = H - 1 - y;
    if (door !== null) {
      const u = Math.abs(x + 0.5 - door * T);
      if (u < 21 && up < 67) return u > 17 || up > 62 ? step(b, u > 20 || up > 65 ? 0.6 : 2.6) : up > 26 && up < 30 || up > 50 && up < 54 ? step(R.stone, 0.4) : x - door * T > 11 && x - door * T < 14 && up > 36 && up < 41 ? ramp(["#f4c24a", "#f4c24a"])[0] : step(R.log, 1.6 + (Math.floor((x + 400) / 8) % 2) * 0.5 - ((x + 400) % 8 === 0 ? 1.4 : 0) + (rnd(x, Math.floor(y / 6), seed) < 0.1 ? -0.6 : 0));
    }
    // 바닥 쪽의 굽도리와 천장 쪽의 들보
    if (up < 7) return step(b, up === 6 ? 3.4 : up === 0 ? 0.4 : 1.8 + (rnd(Math.floor(x / 11), up, seed) < 0.2 ? -0.6 : 0));
    if (y < 6) return step(b, y === 5 ? 0.6 : 2.2 + (rnd(Math.floor(x / 9), y, seed) < 0.2 ? -0.6 : 0));
    const shade = y < 10 ? -1 : 0;
    if (kind === "log") { const row = Math.floor(y / 12), v = y - row * 12; return step(q, 2.6 - Math.abs(v - 4) * 0.34 + (rnd(Math.floor(x / 13), row, seed) < 0.12 ? -0.8 : 0) + shade); }
    if (kind === "brick" || kind === "marble") {
      const h = kind === "brick" ? 8 : 20, w = kind === "brick" ? 18 : 42, row = Math.floor(y / h), a = x + (row & 1) * (w / 2), u = a % w, v = y - row * h;
      return u === 0 || v === 0 ? step(q, 0.6) : step(q, 2.3 + (rnd(row, Math.floor(a / w), seed) - 0.5) * 1.4 + (v === 1 ? 0.5 : 0) + shade);
    }
    // 허리 높이의 띠와 기둥
    if (timber && up > 27 && up < 31) return step(b, up === 30 ? 3.2 : 2);
    if (kind === "blue" && up > 27 && up < 31) return step(R.marble, up === 30 ? 4 : 2.6);
    if (up <= 27 && timber) { const u = (x + 6) % 24; return step(b, u === 0 ? 0.8 : u === 1 ? 3.2 : 2.6 + (rnd(x, Math.floor(y / 7), seed) < 0.08 ? -0.6 : 0)); }
    return step(q, 2.6 + (rnd(Math.floor(x / 5), Math.floor(y / 4), seed) < 0.06 ? -0.7 : 0) + (kind === "blue" && Math.abs(((x + 8) % 16) - 8) + Math.abs(((y + 6) % 16) - 8) < 2 ? 0.9 : 0) + shade);
  }));
}
const texture = (p: Pix) => pixelTexture(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 4);
const EDGE = new THREE.MeshLambertMaterial({ color: "#8d6249" }), BACK = new THREE.MeshLambertMaterial({ color: "#5e3f33" });
/** 벽마다: 방 안에서 바깥을 보는 방향, 길이, 놓는 법. */
const SIDES: Record<Side, { out: [number, number]; turn: number; at: (r: Room, u: number) => [number, number] }> = {
  n: { out: [0, -1], turn: 0, at: (_r, u) => [u, 0] }, s: { out: [0, 1], turn: Math.PI, at: (r, u) => [u, r.d] }, w: { out: [-1, 0], turn: Math.PI / 2, at: (_r, u) => [0, u] }, e: { out: [1, 0], turn: -Math.PI / 2, at: (r, u) => [r.w, u] },
};
/** 등잔의 불이 있는 자리. */
const WICK: [number, number] = [2.6 * U, 4.4 * U];
interface Built { group: THREE.Group; sides: { side: Side; full: THREE.Group; k: number }[]; lamps: [number, number, number, Side][] }

export class Inside {
  readonly group = new THREE.Group();
  /** 방마다 놓인 가구의 자리. 벽처럼 막는다. 세계의 좌표다. */
  things: Thing[][] = [];
  private rooms: (Built | null)[] = ROOMS.map(() => null);
  private glass = new THREE.MeshBasicMaterial({ color: "#bfe6f5" });
  private shaft = new THREE.MeshBasicMaterial({ color: "#fff0c8", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private now = -1;
  /** 가구의 모양을 잰다. 그림은 들어갈 때 만든다. */
  async measure(): Promise<void> {
    await Promise.all(WARES.map(async (m) => { this.forms[m] = (await thing(m, [0, 0, 0, 0, 1])).solids.map((q) => ({ p: q.p, lo: q.lo, hi: q.hi })); }));
    this.things = await Promise.all(ROOMS.map(async (r, i) => {
      const [x, z] = originOf(i);
      return (await Promise.all(Object.entries(r.set).map(([n, l]) => Promise.all(l.map((s) => thing(n, [s[0] + x, s[1], s[2] + z, s[3], s[4] ?? 1])))))).flat();
    }));
  }
  /** 옮기는 가구의 모양 (가운데에서 잰 것). */
  forms: Record<string, Form> = {};
  private wares = new Map<string, { actor: Actor; q: Piece }>();
  private laid = -1;
  /** 집의 가구를 계산과 같게 놓는다. 달라졌을 때만 한다. */
  furnish(w: World): void {
    const b = this.rooms[0];
    if (this.now !== 0 || !b || this.laid === w.piecesN) return;
    const first = !this.wares.size;
    this.laid = w.piecesN;
    const [ox, oz] = originOf(0), r = ROOMS[0], keep = new Set<string>(), n = new Map<string, number>();
    for (const q of w.pieces) {
      const base = `${q.k} ${q.x} ${q.z} ${q.turn}`, i = n.get(base) ?? 0, key = `${base} ${i}`, d = ITEM[q.k].furn!;
      n.set(base, i + 1), keep.add(key);
      if (this.wares.has(key)) continue;
      const actor = new Actor();
      const ready = actor.wear([d.model]).then(() => d.kind === "rug" && actor.group.traverse((o) => (o.castShadow = false)));
      // 처음 들어설 때만 기다린다. 옮길 때 화면이 어두워지면 안 된다
      first ? this.wait(ready) : void ready;
      if (d.kind === "wall") {
        const side = wallOf(q.turn), flat = side === "n" || side === "s";
        actor.group.position.set((flat ? q.x - ox - r.w / 2 : q.z - oz - r.d / 2) * (side === "s" || side === "w" ? -1 : 1), HANG, 0.012), b.sides.find((s) => s.side === side)!.full.add(actor.group);
      } else actor.group.position.set(q.x - ox, 0, q.z - oz), (actor.group.rotation.y = q.turn), b.group.add(actor.group);
      this.wares.set(key, { actor, q });
    }
    for (const [key, v] of this.wares) if (!keep.has(key)) v.actor.group.removeFromParent(), v.actor.dispose(), this.wares.delete(key);
  }
  /** 그려 둔 가구의 수. */
  count(): number { return this.wares.size; }
  /** 겹치거나 벽을 뚫은 가구. 비어 있어야 한다 (tools/room-check.mjs). 깔개 위에는 무엇이든 놓는다. */
  clashes(): string[] {
    return this.things.flatMap((l, i) => {
      const [x, z] = originOf(i), { w, d, id } = ROOMS[i], list = l.filter((t) => !/^in-(rug|doormat)/.test(t.name)), tag = (t: Thing) => `${t.name}(${(t.x - x).toFixed(1)}, ${(t.z - z).toFixed(1)})`;
      return list.flatMap((a, k) => [...(a.solids.some((s) => s.p.some(([u, v]) => u < x - 0.01 || v < z - 0.01 || u > x + w + 0.01 || v > z + d + 0.01)) ? [`${id} ${tag(a)} 벽`] : []), ...list.slice(k + 1).flatMap((b) => { const n = clash(a, b); return n > 0.005 ? [`${id} ${tag(a)} - ${tag(b)} ${n.toFixed(2)}`] : []; })]);
    });
  }
  /** 방 하나를 만든다. 가구는 준비되는 대로 나타난다. */
  private build(i: number): Built {
    const r = ROOMS[i], g = new THREE.Group(), [ox, oz] = originOf(i), sides: Built["sides"] = [], lamps: Built["lamps"] = [];
    g.position.set(ox, 0, oz);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: texture(paintFloor(r, i + 1)) }));
    // 그림의 위쪽이 북쪽이 되게 한다
    const uv = floor.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k));
    floor.position.set(r.w / 2, 0, r.d / 2), (floor.receiveShadow = true), g.add(floor);
    for (const side of ["n", "s", "w", "e"] as Side[]) {
      const q = SIDES[side], flat = side === "n" || side === "s", long = flat ? r.w : r.d, wide = flat ? long + THICK * 2 : long, stand = new THREE.Group(), full = new THREE.Group(), [mx, mz] = q.at(r, long / 2);
      stand.position.set(mx, 0, mz), (stand.rotation.y = q.turn);
      const slab = (w: number, h: number, x: number, face: THREE.Material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, THICK), [BACK, BACK, EDGE, BACK, face, BACK]); m.position.set(x, h / 2, -THICK / 2), (m.receiveShadow = true); return m; };
      // 안쪽 면은 그림이 방의 길이에 꼭 맞게 따로 붙인다
      const map = texture(paintWall(r.wall, long, i * 4 + "nswe".indexOf(side), side === "s" ? r.w - r.door : null)), inner = new THREE.Mesh(new THREE.PlaneGeometry(long, TALL), new THREE.MeshLambertMaterial({ map }));
      const v = inner.geometry.attributes.uv; for (let k = 0; k < v.count; k++) v.setY(k, 1 - v.getY(k));
      inner.position.set(0, TALL / 2, 0.004), (inner.receiveShadow = true), full.add(inner, slab(wide, TALL, 0, BACK)), stand.add(full);
      // 낮춘 벽. 문이 있는 데는 비운다
      const low = new THREE.Group(), gap = side === "s" ? r.w / 2 - r.door : null;
      if (gap === null) low.add(slab(wide, LOW, 0, EDGE));
      else { const a = -wide / 2, b = gap - 0.55, c = gap + 0.55, d = wide / 2; low.add(slab(b - a, LOW, (a + b) / 2, EDGE), slab(d - c, LOW, (c + d) / 2, EDGE)); }
      stand.add(low);
      // 벽에 건 것
      const hung = r.hung.filter((h) => h[1] === side), kinds = [...new Set(hung.map((h) => h[0]))], along = (u: number) => (flat ? u - r.w / 2 : u - r.d / 2) * (side === "s" || side === "w" ? -1 : 1);
      for (const n of kinds) {
        const list = hung.filter((h) => h[0] === n).map((h): Spot => [along(h[2]), h[3], 0.012, 0]);
        this.wait(scatter(n, list).then((s) => full.add(s)));
        if (n.startsWith("in-window")) for (const [x, y] of list) {
          const tall = n.endsWith("tall"), pane = new THREE.Mesh(new THREE.PlaneGeometry((tall ? 9.6 : 14.8) * U, (tall ? 23.6 : 14.8) * U), this.glass);
          pane.position.set(x, y, 0.074), full.add(pane);
          // 낮에는 창으로 든 빛이 바닥에 비스듬히 눕는다
          const w = (tall ? 4.4 : 7) * U, a = 0.25, b = 1.9, lean = 0.5, sh = new THREE.BufferGeometry();
          sh.setAttribute("position", new THREE.Float32BufferAttribute([x - w + a * lean, 0.03, a, x + w + a * lean, 0.03, a, x + w + b * lean, 0.03, b, x - w + b * lean, 0.03, b], 3)), sh.setIndex([0, 2, 1, 0, 3, 2]);
          const m = new THREE.Mesh(sh, this.shaft); (m.renderOrder = 5), full.add(m);
        }
      }
      // 등잔의 자리를 방의 좌표로 옮긴다
      for (const h of hung) if (h[0] === "in-lamp") { const [x, z] = q.at(r, h[2]); lamps.push([x - q.out[0] * (WICK[1] + 0.012), h[3] + WICK[0], z - q.out[1] * (WICK[1] + 0.012), side]); }
      sides.push({ side, full, k: 1 }), g.add(stand);
    }
    for (const [n, l] of Object.entries(r.set)) this.wait(scatter(n, l, !/^in-(rug|doormat)/.test(n)).then((s) => { if (/^in-(rug|doormat)/.test(n)) for (const m of s.meshes) m.castShadow = false; g.add(s); }));
    return { group: g, sides, lamps };
  }
  /** 그 방을 보인다. -1이면 모두 감춘다. */
  show(i: number): void {
    this.now = i;
    if (i >= 0 && !this.rooms[i]) this.group.add((this.rooms[i] = this.build(i)).group);
    this.rooms.forEach((q, k) => q && (q.group.visible = k === i));
    // 들어서자마자 벽이 움직이지 않게 바로 맞춘다
    this.quick = true;
  }
  private quick = false;
  /** 카메라 쪽 벽을 내리고, 창밖의 빛을 맞춘다. yaw는 카메라가 있는 쪽이다. */
  draw(dt: number, yaw: number, night: number, sky: THREE.Color, cloud: number): void {
    const q = this.now >= 0 && this.rooms[this.now];
    if (!q) return;
    const cx = Math.sin(yaw), cz = Math.cos(yaw);
    for (const s of q.sides) {
      const [ox, oz] = SIDES[s.side].out, to = ox * cx + oz * cz > -0.22 ? 0 : 1;
      s.k = this.quick ? to : s.k + Math.max(-dt * 7, Math.min(dt * 7, to - s.k));
      (s.full.visible = s.k > 0.02), s.full.scale.set(1, Math.max(0.02, s.k), 1);
    }
    this.quick = false;
    this.glass.color.copy(sky).lerp(new THREE.Color("#ffffff"), 0.35 * (1 - night));
    this.shaft.opacity = 0.16 * (1 - night) * (1 - cloud * 0.8);
  }
  /** 그 벽이 서 있는가. 내려간 벽의 등잔은 보이지 않으니 불도 켜지 않는다. */
  private up(side: Side): boolean { return (this.rooms[this.now]?.sides.find((s) => s.side === side)?.k ?? 0) > 0.9; }
  /** 처음 만든 방의 가구가 아직 준비되는 중인가. */
  get busy(): boolean { return this.loading > 0; }
  private loading = 0;
  private wait(q: Promise<unknown>): void { this.loading++, void q.catch((e) => console.error("방", e)).finally(() => this.loading--); }
  /** 타고 있는 불: [열쇠, x, y, z, 크기]. 등잔은 어두울 때만 켠다. */
  fires(night: number): [string, number, number, number, number][] {
    if (this.now < 0) return [];
    const [x, z] = originOf(this.now), q = this.rooms[this.now];
    const own: [string, number, number, number, number][] = this.now ? [] : [...this.wares].flatMap(([key, { q: v }]) => { const d = ITEM[v.k].furn!, s = Math.sin(v.turn), c = Math.cos(v.turn), far = d.fire ? 0.2 : WICK[1] + 0.012; return d.fire ? [[key, v.x + s * far, 0.24, v.z + c * far, 0.72]] : d.lamp && night > 0.1 && this.up(wallOf(v.turn)) ? [[key, v.x + s * far, HANG + WICK[0], v.z + c * far, 0.15]] : []; });
    return [...own, ...ROOMS[this.now].fires.map(([a, y, c, s], i): [string, number, number, number, number] => [`in${this.now}-${i}`, x + a, y, z + c, s]), ...(night > 0.1 && q ? q.lamps.filter((l) => this.up(l[3])).map(([a, y, c], i): [string, number, number, number, number] => [`lamp${this.now}-${i}`, x + a, y, z + c, 0.15]) : [])];
  }
  get room(): Room | null { return ROOMS[this.now] ?? null; }
}
