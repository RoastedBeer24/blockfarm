// 싸움의 이펙트. 그림은 pixelfx의 화가로 그려 몇 장씩 굳혀 두고, 판에 붙여 넘긴다 (한 칸 32픽셀).
import { hex, noise2, type Painter } from "pixelfx";
import * as THREE from "three";
import { paint, type Pix } from "../art/pix";
import { pixelTexture } from "../render/models";

const S = 32, sheet = (n: number, w: number, h: number, ox: number, oy: number, draw: (p: Painter, k: number) => void): THREE.Texture[] =>
  Array.from({ length: n }, (_, i) => texture(paint(w, h, ox, oy, (p) => draw(p, i / (n - 1)))));
const texture = (p: Pix) => {
  const t = pixelTexture(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0);
  t.minFilter = THREE.NearestFilter;
  return t;
};
/** 색마다 비치는 정도를 정한다. 화가는 진하기를 버리므로 그린 뒤에 적는다. */
const veil = (frames: THREE.Texture[], alpha: Record<string, number>): THREE.Texture[] => {
  const to = Object.entries(alpha).map(([c, a]) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), a * 255]);
  for (const t of frames) for (const m of t.mipmaps as unknown as { data: Uint8Array }[]) for (let i = 0; i < m.data.length; i += 4) if (m.data[i + 3]) for (const [r, g, b, a] of to) if (m.data[i] === r && m.data[i + 1] === g && m.data[i + 2] === b) m.data[i + 3] = a;
  return frames;
};
const EDGE = hex("#ffffff"), PALE = hex("#d8f0ff"), BLUE = hex("#8fc4ee"), GOLD = hex("#ffe08a"), DUST = hex("#e6d3ae"), DUST2 = hex("#c9ae82");

/** 베기 자국: 앞쪽을 도는 초승달. 앞이 위쪽이고 오른쪽에서 왼쪽으로 돈다. 앞날은 희고 꼬리는 옅은 푸른빛으로 끊어진다. */
const crescent = (thick: number, pale: number, tail0: number) => sheet(7, 128, 128, 64, 64, (p, k) => {
  const from = -0.1, to = -Math.PI + 0.1, head = from + (to - from) * Math.min(1, k * 1.9), tail = from + (to - from) * Math.max(0, k * 1.5 - 0.5);
  p.shade(-64, -64, 64, 64, (x, y) => {
    const r = Math.hypot(x, y), a = Math.atan2(y, x);
    if (a > 0 || a < head || a > tail) return 0;
    const u = (a - tail) / (head - tail || 1), wide = (3 + 15 * u * (1 - k * 0.6)) * thick, d = 53 - r + noise2(a * 9, k * 4, 3) * 1.6;
    if (d < 0 || d > wide) return 0;
    if (u < 0.5 && noise2(x / 3, y / 3, 7) > u * 2.6 - 0.35) return 0;
    return d < 2 ? EDGE : d < wide * 0.4 ? pale : tail0;
  });
});
const ARC = crescent(1, PALE, BLUE);
/** 도끼 자국: 날이 넓은 만큼 두껍고, 쇠가 무거워 누런빛이 돈다. */
const HEW = crescent(1.55, hex("#ffe9c4"), hex("#d9a066"));
/** 찌르기: 앞으로 곧게 뻗는 빛줄기. */
const LINE = sheet(6, 48, 112, 24, 104, (p, k) => {
  const tip = -100 * Math.min(1, k * 2.4), back = -100 * Math.max(0, k * 1.5 - 0.5);
  p.shade(-24, -104, 24, 8, (x, y) => {
    if (y < tip || y > back) return 0;
    const u = (y - back) / (tip - back || 1), w = (1 - k) * 6 * Math.sin(Math.min(1, u * 1.05) * Math.PI) ** 0.6 + 0.6, d = Math.abs(x);
    return d > w ? 0 : d < w * 0.4 ? EDGE : d < w * 0.75 ? PALE : BLUE;
  });
});
/** 맞은 자리: 짧게 튀는 별. 정밀 공격은 가늘고 길다. */
const star = (long: boolean) => sheet(5, 64, 64, 32, 32, (p, k) => {
  const L = (long ? 30 : 22) * (0.55 + k * 0.45), w = 5 * (1 - k);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3, l = L * (i % 2 ? 0.5 : 1), s = l * k * 0.75;
    for (let r = s; r < l; r += 0.5) p.circle(Math.cos(a) * r, Math.sin(a) * r, Math.max(0.6, w * (1 - r / l)), r < l * 0.55 ? EDGE : long ? PALE : GOLD);
  }
});
const PUFF = sheet(6, 48, 48, 24, 24, (p, k) => {
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4, d = 5 + k * 13, r = (1 - k) * (5 + (i % 3) * 1.6);
    if (r > 0.6) (p.circle(Math.cos(a) * d, Math.sin(a) * d * 0.55 - k * 5, r, DUST2), p.circle(Math.cos(a) * d - 0.8, Math.sin(a) * d * 0.55 - k * 5 - 1, r * 0.7, DUST));
  }
});
const cloud = (a: string, b: string) => sheet(7, 48, 56, 24, 40, (p, k) => {
  for (let i = 0; i < 5; i++) {
    const s = Math.sin(i * 2.4) * (4 + k * 7), r = (3 + (i % 3) * 1.8) * Math.sin(Math.min(1, k * 1.4 + 0.25) * Math.PI) ** 0.7;
    if (r > 0.6) (p.circle(s, -k * 26 - i * 2, r, hex(b)), p.circle(s - 0.8, -k * 26 - i * 2 - 1, r * 0.7, hex(a)));
  }
});
const STEAM = cloud("#ffffff", "#dbe8f0"), SMOKE = cloud("#8d8490", "#6a6270");
/** 내리꽂은 자리의 고리와, 바닥에 고인 물. */
const RING = sheet(6, 96, 96, 48, 48, (p, k) => p.shade(-48, -48, 48, 48, (x, y) => {
  const d = Math.hypot(x, y) - (12 + k * 32), w = 7 * (1 - k) + 0.6;
  return Math.abs(d) > w || noise2(x / 5, y / 5, 5) < k * 1.4 - 0.9 ? 0 : d > w * 0.2 ? DUST : DUST2;
}));
/** 물이 튀어 오르는 왕관. */
/** 타고 남은 자리. */
const SCORCH = veil(sheet(2, 64, 64, 32, 32, (p) => p.shade(-32, -32, 32, 32, (x, y) => {
  const r = Math.hypot(x, y) + noise2(x / 6, y / 6, 11) * 12;
  return r < 16 ? hex("#2b2426") : r < 24 ? hex("#3a3030") : r < 29 && noise2(x / 2, y / 2, 4) > 0.4 ? hex("#4a3d38") : 0;
})), { "#2b2426": 0.62, "#3a3030": 0.42, "#4a3d38": 0.26 });
/** 떨어질 자리의 표시. 끊어진 고리 둘. */
const mark = (a: string, b: string, fill: string) => veil(sheet(2, 96, 96, 48, 48, (p) => p.shade(-48, -48, 48, 48, (x, y) => {
  const r = Math.hypot(x, y), t = (Math.atan2(y, x) / Math.PI + 1) * 4;
  if (r > 40 && r < 45.5) return t % 1 < 0.72 ? (r > 41.5 && r < 44 ? hex(a) : hex(b)) : 0;
  return r > 40 ? 0 : hex(fill);
})), { [fill]: 0.2 });
const GOOD = mark("#fff3c4", "#7a5a2c", "#fff3c5"), HALT = mark("#ffb09a", "#7a2c34", "#ff8f7a"), DANGER = mark("#ff7a5c", "#7a1f2e", "#ff6a50");
const BOX = new THREE.BoxGeometry(1, 1, 1), GLINT = new THREE.MeshBasicMaterial({ color: "#ffe27a" }), CORE = new THREE.MeshBasicMaterial({ color: "#ffffff", depthTest: false, transparent: true });
const STAR = star(false), NEEDLE = star(true);

interface Card { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; frames: THREE.Texture[]; t: number; life: number; face: boolean }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; spin: number; c: THREE.Color }
const SCARS = 120, BITS = 620, MOTES = 120, WHITE = new THREE.Color(), BLUE2 = new THREE.Color("#a9e0f6"), BLACK = new THREE.Color("#5a3614");
export class Fx {
  readonly group = new THREE.Group();
  private cards: Card[] = [];
  private bits: Bit[] = [];
  private cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), BITS);
  private lights: Bit[] = [];
  private glints = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MOTES);
  /** 물방울은 비쳐 보이고, 나는 쪽으로 길어진다. */
  private wet: Bit[] = [];
  /** 이번 장면에 부딪혀 튄 방울. 있던 방울을 거르는 동안 생기므로 따로 모았다가 붙인다. */
  private fresh: Bit[] = [];
  private beads = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: "#1c3c4c", transparent: true, opacity: 0.72, depthWrite: false }), BITS);
  /** 방울이 땅에 닿은 자리. */
  onDrop: (x: number, y: number, z: number) => void = () => {};
  /** 방울이 물건에 부딪혔는가. 부딪혔으면 사라진다. */
  onHit: (b: Bit) => boolean = () => false;
  /** 땅의 높이. */
  land: (x: number, z: number) => number = () => 0;
  private marks: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private dots = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#fff3c4" }), 24);
  /** 그을린 자리들. 한 번에 묶어 그린다. 오래된 것은 작아지며 사라진다. */
  private scars: { x: number; y: number; z: number; r: number; turn: number; t: number }[] = [];
  private soot = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: SCORCH[0], transparent: true, depthWrite: false }), SCARS);
  private seed = 1;
  constructor() {
    this.beads.frustumCulled = this.dots.frustumCulled = false;
    this.beads.count = this.dots.count = 0;
    this.beads.renderOrder = 28;
    this.beads.setColorAt(0, WHITE);
    this.glints.frustumCulled = false, (this.glints.count = 0), this.glints.setColorAt(0, WHITE);
    this.group.add(this.beads, this.dots, this.glints);
    this.cubes.frustumCulled = false;
    this.cubes.count = 0;
    this.cubes.setColorAt(0, new THREE.Color());
    this.soot.frustumCulled = false;
    this.soot.count = 0;
    this.soot.renderOrder = 3;
    this.group.add(this.cubes, this.soot);
  }
  private rnd(): number {
    const v = Math.sin(this.seed++ * 91.7) * 43758.5453;
    return v - Math.floor(v);
  }
  private card(frames: THREE.Texture[], w: number, h: number, life: number, face: boolean): Card["mesh"] {
    const geo = new THREE.PlaneGeometry(w / S, h / S), uv = geo.attributes.uv as THREE.BufferAttribute;
    // 텍스처는 위에서부터 담겨 있으므로 세로를 뒤집어 붙인다
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: frames[0], transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 30;
    this.cards.push({ mesh: m, frames, t: 0, life, face });
    this.group.add(m);
    return m;
  }
  /** 바닥과 나란한 베기 자국. */
  slash(x: number, y: number, z: number, yaw: number, flip: boolean, turn = 0): void {
    const m = this.card(ARC, 128, 128, 0.2, false);
    m.rotation.order = "YXZ";
    m.rotation.set(-Math.PI / 2 + 0.06, yaw + turn, 0);
    m.scale.x = flip ? -1 : 1;
    m.position.set(x, y + 0.78, z);
  }
  /** 도끼를 비스듬히 내리치거나 휩쓴 자국. roll은 앞을 축으로 기운 각도 (90도면 위에서 아래로). */
  hew(x: number, y: number, z: number, yaw: number, roll: number, flip = false): void {
    const m = this.card(HEW, 128, 128, 0.24, false);
    m.rotation.order = "YZX";
    m.rotation.set(-Math.PI / 2 + 0.06, yaw, roll);
    m.scale.set(flip ? -0.92 : 0.92, 0.92, 1);
    m.position.set(x, y + 0.85, z);
  }
  thrust(x: number, y: number, z: number, yaw: number): void {
    const m = this.card(LINE, 48, 112, 0.18, false);
    m.geometry.translate(0, 1.5, 0);
    m.rotation.order = "YXZ";
    m.rotation.set(-Math.PI / 2, yaw, 0);
    m.position.set(x, y + 0.86, z);
  }
  hit(x: number, y: number, z: number, dx: number, dz: number, precise: boolean): void {
    this.card(precise ? NEEDLE : STAR, 64, 64, 0.16, true).position.set(x, y + 0.95, z);
    this.scatter(x, y + 0.95, z, dx, dz, precise ? 9 : 12, ["#f0cf7e", "#d9a94e", "#fbe6ad", "#d9b988"], 2.6);
  }
  cut(x: number, y: number, z: number, dx: number, dz: number): void {
    this.scatter(x, y + 0.2, z, dx, dz, 7, ["#8cc653", "#a5d177", "#6daa5c", "#c4e08a"], 1.7);
  }
  steam(x: number, y: number, z: number): void {
    this.card(STEAM, 48, 56, 0.7, true).position.set(x, y + 0.3, z);
  }
  /** 추울 때의 입김. 보는 쪽으로 작게 피어오른다. */
  breath(x: number, y: number, z: number, dx: number, dz: number): void {
    const m = this.card(STEAM, 48, 56, 0.9, true);
    m.scale.setScalar(0.4), (m.material.opacity = 0.6);
    m.position.set(x + dx * 0.12, y + 0.12, z + dz * 0.12);
  }
  smoke(x: number, y: number, z: number, k = 0.75): void {
    // 뭉치마다 크기와 좌우, 머무는 때가 다르다
    const m = this.card(SMOKE, 48, 56, 0.9 + this.rnd() * 0.6, true), big = 0.75 + this.rnd() * 0.6;
    m.scale.set(this.rnd() < 0.5 ? -big : big, big * (0.85 + this.rnd() * 0.4), 1);
    m.renderOrder = 25; // 불꽃의 뒤로 오른다
    m.material.opacity = k;
    m.position.set(x, y + 0.3, z);
  }
  /** 바닥에 퍼지는 고리. */
  slam(x: number, y: number, z: number, size = 1): void {
    const m = this.card(RING, 96 * size, 96 * size, 0.3, false);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.05, z);
    this.scatter(x, y + 0.1, z, 0, 0, 10, ["#8cc653", "#c9ae82", "#6daa5c", "#e6d3ae"], 2);
  }
  /** 번개 줄기. 두 점 사이를 꺾이며 잇고 금세 사라진다. */
  bolt(x: number, z: number, x1: number, z1: number, y = 0.5): void {
    const n = 7, at: [number, number, number][] = Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n, w = i && i < n ? 0.22 : 0;
      return [x + (x1 - x) * k + (this.rnd() - 0.5) * w * 2, y + (this.rnd() - 0.3) * w * 2, z + (z1 - z) * k + (this.rnd() - 0.5) * w * 2];
    });
    const g = new THREE.Group();
    for (const w of [0.09, 0.04]) for (let i = 0; i < n; i++) {
      const a = new THREE.Vector3(...at[i]), b = new THREE.Vector3(...at[i + 1]), m = new THREE.Mesh(BOX, w > 0.05 ? GLINT : CORE);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.lookAt(b);
      m.scale.set(w, w, a.distanceTo(b) + w);
      m.renderOrder = w > 0.05 ? 31 : 32;
      g.add(m);
    }
    this.group.add(g);
    this.bolts.push({ g, t: 0 });
  }
  private bolts: { g: THREE.Group; t: number }[] = [];
  /** 냉기가 퍼진다. */
  frost(x: number, z: number, r: number): void {
    this.slam(x, 0, z);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.28, d = r * (0.3 + this.rnd() * 0.7);
      this.scatter(x + Math.cos(a) * d, 0.1, z + Math.sin(a) * d, 0, 0, 1, ["#ffffff", "#bfeaff", "#8fd3f0"], 0.6, 1.6);
    }
  }
  ice(x: number, y: number, z: number): void {
    this.scatter(x, y, z, 0, 0, 22, ["#ffffff", "#bfeaff", "#8fd3f0"], 2.6, 1.7);
  }
  boom(x: number, z: number): void {
    for (let i = 0; i < 5; i++) this.smoke(x + (this.rnd() - 0.5) * 2, 0.3 + this.rnd(), z + (this.rnd() - 0.5) * 2, 0.6);
    this.slam(x, 0, z);
    this.scatter(x, 0.5, z, 0, 0, 60, ["#fff6c8", "#ffb23e", "#f5792a", "#cf4326"], 4.6, 1.8);
  }
  shards(x: number, y: number, z: number, of: "wood" | "clay" | "stone"): void {
    this.scatter(x, y + 0.4, z, 0, 0, of === "wood" ? 22 : 14, of === "wood" ? ["#a9744c", "#7a4a34", "#d9ab74", "#5b5f74"] : of === "clay" ? ["#c9764f", "#a5573a", "#f6e8cf"] : ["#a7a6b8", "#8a8898"], 2.4, 1.7);
  }
  /** 물통이 깨져 쏟아진다. */
  splash(x: number, y: number, z: number, oil = false): void {
    this.drip(x, y + 0.08, z, oil ? 12 : 22, oil ? 1.2 : 1.9, 1.1, oil);
  }
  /** 무엇이 빠져 튀어 오른다: 둘레로 고르게 솟는 물방울 고리. */
  plop(x: number, y: number, z: number, power: number, oil = false): void {
    const n = Math.round(8 + power * 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + this.rnd() * 0.3, v = (0.5 + this.rnd() * 0.5) * (0.5 + power * 0.45);
      if (this.wet.length >= BITS) this.wet.shift();
      this.wet.push({ x: x + Math.cos(a) * 0.2, y: y + 0.05, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * v, vy: (1.4 + this.rnd() * 1.6) * (oil ? 0.6 : 1) * (0.6 + power * 0.3), vz: Math.sin(a) * v, t: 0, life: 1.6, size: 0.025 + this.rnd() * 0.03, spin: 0, c: oil ? BLACK : BLUE2 });
    }
  }
  /** 그릇의 주둥이에서 이어지는 줄기. 붓는 동안 장면마다 조금씩 보탠다. time은 날아가는 시간이다. */
  stream(x: number, y: number, z: number, x1: number, y1: number, z1: number, time: number, n: number, oil: boolean): void {
    const up = (y1 - y + 7.5 * time * time) / time;
    for (let i = 0; i < n; i++) {
      const r = () => (this.rnd() - 0.5) * 0.09, e = () => (this.rnd() - 0.5) * 0.35;
      if (this.wet.length >= BITS) this.wet.shift();
      this.wet.push({ x: x + r(), y: y + r(), z: z + r(), vx: (x1 - x) / time + e(), vy: up + e(), vz: (z1 - z) / time + e(), t: 0, life: 1.6, size: 0.035 + this.rnd() * 0.035, spin: 0, c: oil ? BLACK : BLUE2 });
    }
  }
  /** 물뿌리개의 꼭지에서 부채처럼 퍼져 나가는 가는 물줄기들. */
  shower(x: number, y: number, z: number, x1: number, y1: number, z1: number, n: number): void {
    const time = 0.3, up = (y1 - y + 7.5 * time * time) / time;
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28, d = Math.sqrt(this.rnd()), e = () => (this.rnd() - 0.5) * 0.05;
      if (this.wet.length >= BITS) this.wet.shift();
      this.wet.push({ x: x + Math.cos(a) * d * 0.07, y: y + e(), z: z + Math.sin(a) * d * 0.07, vx: (x1 - x + Math.cos(a) * d * 0.2) / time, vy: up * (0.94 + this.rnd() * 0.12), vz: (z1 - z + Math.sin(a) * d * 0.2) / time, t: 0, life: 1.6, size: 0.018 + this.rnd() * 0.02, spin: 0, c: BLUE2 });
    }
  }
  /** 물건에 부딪혀 잘게 튄다. spin이 1인 방울은 다시 튀지 않는다. */
  splat(x: number, y: number, z: number, nx: number, nz: number, oil: boolean): void {
    for (let i = this.rnd() < 0.6 ? 1 : 2; i > 0; i--) {
      const a = this.rnd() * 6.28, v = 0.3 + this.rnd() * 0.7;
      if (this.wet.length + this.fresh.length >= BITS) return;
      this.fresh.push({ x: x + nx * 0.03, y: y + 0.02, z: z + nz * 0.03, vx: Math.cos(a) * v + nx * 0.7, vy: nx || nz ? 0.2 + this.rnd() * 0.5 : 0.7 + this.rnd() * 1.1, vz: Math.sin(a) * v + nz * 0.7, t: 0, life: 0.7, size: 0.012 + this.rnd() * 0.012, spin: 1, c: oil ? BLACK : BLUE2 });
    }
  }
  /** 물방울 몇 개. */
  drip(x: number, y: number, z: number, n: number, power = 1, big = 1, oil = false): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28, v = power * (0.3 + this.rnd() * 0.8);
      if (this.wet.length >= BITS) this.wet.shift();
      this.wet.push({ x, y, z, vx: Math.cos(a) * v, vy: (1 + this.rnd() * 1.5) * Math.min(2.6, 0.8 + power * 0.6), vz: Math.sin(a) * v, t: 0, life: 1.6, size: (0.03 + this.rnd() * 0.035) * big, spin: 0, c: oil ? BLACK : BLUE2 });
    }
  }
  /** 그릇에서 땅으로 쏟아지는 줄기. */
  /** up은 처음에 솟는 빠르기. 0이면 가장자리에서 그대로 흘러내린다. */
  pour(x: number, y: number, z: number, x1: number, z1: number, oil: boolean, n = 46, up = 3): void {
    const t = Math.max(0.15, (up + Math.sqrt(up * up + 30 * y)) / 15);
    for (let i = 0; i < n; i++) {
      const k = 0.55 + this.rnd() * 0.6;
      if (this.wet.length >= BITS) this.wet.shift();
      this.wet.push({ x, y: y + this.rnd() * (up ? 0.2 : 0.05), z, vx: ((x1 - x) / t) * k + (this.rnd() - 0.5) * (up ? 0.7 : 0.2), vy: up + (this.rnd() - 0.5) * (up ? 0.9 : 0.3), vz: ((z1 - z) / t) * k + (this.rnd() - 0.5) * (up ? 0.7 : 0.2), t: 0, life: 1.6, size: 0.05 + this.rnd() * 0.06, spin: 0, c: oil ? BLACK : BLUE2 });
    }
  }
  /** 젤리가 튄다. */
  goo(x: number, y: number, z: number, dx: number, dz: number, n: number, soak: "water" | "oil" | null = null): void {
    this.scatter(x, y, z, dx, dz, n, soak === "oil" ? ["#9a6426", "#4a2c12", "#ffd070"] : soak ? ["#43aee6", "#c4f4ff", "#1468ae"] : ["#2fce74", "#58e08a", "#b4ff9a", "#17a864"], 2.2, 1.5);
  }
  leaves(x: number, y: number, z: number, n: number, colors: string[]): void {
    for (let i = 0; i < n; i++) this.scatter(x + (this.rnd() - 0.5) * 1.6, y + this.rnd() * 0.6, z + (this.rnd() - 0.5) * 1.6, 0, 0, 1, colors, 0.4, 1.1);
  }
  /** 그을린 자리. 한참 뒤에 옅어진다. */
  scorch(x: number, y: number, z: number, r: number): void {
    if (this.scars.length >= SCARS) this.scars.shift();
    this.scars.push({ x, y: y + 0.018 + (this.scars.length % 5) * 0.001, z, r, turn: this.rnd() * 6, t: 0 });
  }
  /** 풀이 탄 자리: 작은 그을음. 많이 타면 드문드문만 남긴다. */
  char(x: number, y: number, z: number): void {
    if (this.rnd() < Math.max(0.15, 0.75 - this.scars.length * 0.008)) this.scorch(x, y, z, 0.22 + this.rnd() * 0.24);
  }
  private flat(map: THREE.Texture, size: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  /** 이번 장면에 그릴 자리 표시들과, 던질 때의 포물선. */
  aim(spots: { x: number; y: number; z: number; r: number; kind: "good" | "halt" | "danger" }[], path: [number, number, number][], every = 3): void {
    while (this.marks.length < spots.length) {
      const m = this.flat(GOOD[0], 1);
      m.renderOrder = 6;
      this.marks.push(m);
      this.group.add(m);
    }
    this.marks.forEach((m, i) => {
      const s = spots[i];
      m.visible = !!s;
      if (!s) return;
      m.material.map = (s.kind === "good" ? GOOD : s.kind === "halt" ? HALT : DANGER)[0];
      m.position.set(s.x, s.y + 0.045 + i * 0.002, s.z);
      m.scale.setScalar(s.r * 2.13);
      m.rotation.z = performance.now() / 1600;
    });
    const o = new THREE.Object3D(), n = Math.min(24, Math.floor(path.length / every));
    for (let i = 0; i < n; i++) {
      o.position.set(...path[i * every + every - 1]);
      o.scale.setScalar(0.05 + 0.035 * (i / n));
      o.updateMatrix();
      this.dots.setMatrixAt(i, o.matrix);
    }
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
  }
  private area: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private areaKey = "";
  /** 스킬이 닿는 자리: 내딛는 길과 그 끝의 부채꼴. */
  zone(s: { x: number; y: number; z: number; yaw: number; step: number; reach: number; arc: number } | null): void {
    if (!this.area) {
      this.area = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
      (this.area.renderOrder = 6), (this.area.frustumCulled = false);
      this.group.add(this.area);
    }
    const m = this.area;
    m.visible = !!s;
    if (!s) return;
    const key = `${s.step},${s.reach},${s.arc}`;
    if (key !== this.areaKey) {
      this.areaKey = key;
      const pos: number[] = [], col: number[] = [], RIM = [1, 0.62, 0.2, 0.95], BODY = [1, 0.83, 0.4, 0.34];
      const quad = (q: [number, number][], k: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i][0], 0, q[i][1]), col.push(...k); };
      const arc = Math.min(s.arc, Math.PI * 2), n = Math.max(6, Math.round(arc * 9)), t = 0.07, full = arc > 6.2;
      const at = (r: number, a: number): [number, number] => [Math.sin(a) * r, -s.step - Math.cos(a) * r];
      const lane = arc < 1, end = -s.step - s.reach;
      if (lane) {
        // 찌르기는 곧은 길이다. 끝이 뾰족하다
        const h = 0.34;
        quad([[-h, -0.3], [h, -0.3], [h, end + 0.4], [-h, end + 0.4]], BODY);
        quad([[-h, end + 0.4], [h, end + 0.4], [0, end], [0, end]], BODY);
        for (const d of [-1, 1]) quad([[h * d, -0.3], [(h + t) * d, -0.3], [(h + t) * d, end + 0.38], [h * d, end + 0.4]], RIM), quad([[h * d, end + 0.4], [(h + t) * d, end + 0.38], [0, end - t], [0, end]], RIM);
      } else for (let i = 0; i < n; i++) {
        const a = -arc / 2 + (arc * i) / n, b = -arc / 2 + (arc * (i + 1)) / n;
        quad([at(0, a), at(s.reach - t, a), at(s.reach - t, b), at(0, b)], BODY);
        quad([at(s.reach - t, a), at(s.reach, a), at(s.reach, b), at(s.reach - t, b)], RIM);
      }
      if (!full && !lane) for (const a of [-arc / 2, arc / 2]) {
        const [x, z] = at(s.reach, a), d = Math.sign(a) * t, c = Math.cos(a), w = Math.sin(a);
        quad([[0, -s.step], [x, z], [x + c * d, z + w * d], [c * d, -s.step + w * d]], RIM);
      }
      m.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      m.geometry.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    }
    m.position.set(s.x, s.y + 0.06, s.z);
    m.rotation.y = s.yaw;
  }
  /** 위로 떠오르는 작은 빛. 떨어지지 않고 천천히 오르다 사라진다. */
  motes(x: number, y: number, z: number, n: number, colors: string[]): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28, d = 0.25 + this.rnd() * 0.3;
      this.lights.push({ x: x + Math.cos(a) * d, y: y + this.rnd() * 0.5, z: z + Math.sin(a) * d, vx: Math.cos(a) * 0.15, vy: 0.5 + this.rnd() * 0.7, vz: Math.sin(a) * 0.15, t: 0, life: 0.7 + this.rnd() * 0.6, size: 0.05 + this.rnd() * 0.035, spin: this.rnd() * 6, c: new THREE.Color(colors[Math.floor(this.rnd() * colors.length)]) });
      if (this.lights.length > MOTES) this.lights.shift();
    }
  }
  sparks(x: number, y: number, z: number, n: number): void {
    this.scatter(x, y, z, 0, 0, n, ["#ffe27a", "#ffb23e", "#f5792a"], 1.6, 0.6);
  }
  ash(x: number, y: number, z: number): void {
    this.scatter(x, y + 0.1, z, 0, 0, 3, ["#5a4a48", "#3d3436"], 0.7, 0.7);
  }
  dust(x: number, z: number, y = 0): void {
    this.card(PUFF, 48, 48, 0.32, true).position.set(x, y + 0.22, z);
  }
  private scatter(x: number, y: number, z: number, dx: number, dz: number, n: number, colors: string[], power: number, big = 1): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * Math.PI * 2, v = power * (0.4 + this.rnd() * 0.8);
      if (this.bits.length >= BITS) this.bits.shift();
      this.bits.push({ x, y: y + this.rnd() * 0.2, z, vx: dx * v + Math.cos(a) * 1.1, vy: 1.6 + this.rnd() * 2.4, vz: dz * v + Math.sin(a) * 1.1, t: 0, life: 0.5 + this.rnd() * 0.45, size: (0.045 + this.rnd() * 0.05) * big, spin: this.rnd() * 6, c: new THREE.Color(colors[Math.floor(this.rnd() * colors.length)]) });
    }
  }
  /** 앞 세상의 자국과 떠 있던 것을 모두 걷는다. */
  clear(): void {
    for (const c of this.cards) this.group.remove(c.mesh), c.mesh.geometry.dispose(), c.mesh.material.dispose();
    for (const b of this.bolts) this.group.remove(b.g);
    (this.cards = []), (this.bits = []), (this.lights = []), (this.wet = []), (this.bolts = []), (this.scars = []);
  }
  update(dt: number, camera: THREE.Camera): void {
    this.cards = this.cards.filter((c) => {
      c.t += dt;
      if (c.t >= c.life) {
        this.group.remove(c.mesh);
        c.mesh.geometry.dispose();
        c.mesh.material.dispose();
        return false;
      }
      c.mesh.material.map = c.frames[Math.min(c.frames.length - 1, Math.floor((c.t / c.life) * c.frames.length))];
      if (c.face) c.mesh.quaternion.copy(camera.quaternion);
      return true;
    });
    const o = new THREE.Object3D();
    this.bits = this.bits.filter((b) => (b.t += dt) < b.life);
    this.bits.forEach((b, i) => {
      b.vy -= 13 * dt;
      b.x += b.vx * dt, b.y += b.vy * dt, b.z += b.vz * dt;
      if (b.y < b.size / 2) (b.y = b.size / 2), (b.vy *= -0.3), (b.vx *= 0.6), (b.vz *= 0.6);
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(b.spin + b.t * 9, b.spin * 2 + b.t * 7, 0);
      o.scale.setScalar(b.size * Math.min(1, (b.life - b.t) * 6));
      o.updateMatrix();
      this.cubes.setMatrixAt(i, o.matrix);
      this.cubes.setColorAt(i, b.c);
    });
    this.lights = this.lights.filter((b) => (b.t += dt) < b.life);
    this.lights.forEach((b, i) => {
      b.x += (b.vx + Math.sin(b.t * 5 + b.spin) * 0.2) * dt, b.y += b.vy * dt, b.z += b.vz * dt;
      o.position.set(b.x, b.y, b.z), o.rotation.set(b.spin, b.spin + b.t * 3, 0), o.scale.setScalar(b.size * Math.min(1, (b.life - b.t) * 4, b.t * 9)), o.updateMatrix();
      this.glints.setMatrixAt(i, o.matrix), this.glints.setColorAt(i, b.c);
    });
    if (this.lights.length || this.glints.count) (this.glints.count = this.lights.length), (this.glints.instanceMatrix.needsUpdate = true), (this.glints.instanceColor!.needsUpdate = true);
    this.bolts = this.bolts.filter((b) => ((b.g.visible = Math.floor(b.t * 30) % 3 !== 2), (b.t += dt) < 0.24 || (this.group.remove(b.g), false)));
    this.scars = this.scars.filter((s) => (s.t += dt) < 45);
    this.scars.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z), o.rotation.set(-Math.PI / 2, 0, s.turn), o.scale.setScalar(s.r * 2 * Math.min(1, (45 - s.t) / 8) ** 0.5), o.updateMatrix();
      this.soot.setMatrixAt(i, o.matrix);
    });
    this.soot.count = this.scars.length;
    this.soot.instanceMatrix.needsUpdate = true;
    this.wet = this.wet.filter((b) => {
      b.vy -= 15 * dt;
      b.x += b.vx * dt, b.y += b.vy * dt, b.z += b.vz * dt;
      if (this.onHit(b)) return false;
      const low = this.land(b.x, b.z);
      // 높은 땅의 옆을 떨어지는 것은 그 땅에 닿은 것이 아니다
      if (b.y < low + 0.03 && (low === 0 || b.y > low - 0.4)) return this.onDrop(b.x, low, b.z), false;
      return (b.t += dt) < b.life;
    });
    this.wet.push(...this.fresh.splice(0));
    this.wet.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
      o.scale.set(b.size, b.size, b.size * (1 + Math.min(2.2, Math.hypot(b.vx, b.vy, b.vz) * 0.35)));
      o.updateMatrix();
      this.beads.setMatrixAt(i, o.matrix);
      this.beads.setColorAt(i, b.c);
    });
    this.beads.count = this.wet.length;
    this.beads.instanceMatrix.needsUpdate = true;
    if (this.beads.instanceColor) this.beads.instanceColor.needsUpdate = true;
    this.cubes.count = this.bits.length;
    this.cubes.instanceMatrix.needsUpdate = true;
    if (this.cubes.instanceColor) this.cubes.instanceColor.needsUpdate = true;
  }
}
