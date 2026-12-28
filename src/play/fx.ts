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
const EDGE = hex("#ffffff"), PALE = hex("#d8f0ff"), BLUE = hex("#8fc4ee"), GOLD = hex("#ffe08a"), DUST = hex("#e6d3ae"), DUST2 = hex("#c9ae82");

/** 베기 자국: 앞쪽을 도는 초승달. 앞이 위쪽이고 오른쪽에서 왼쪽으로 돈다. 앞날은 희고 꼬리는 옅은 푸른빛으로 끊어진다. */
const ARC = sheet(7, 128, 128, 64, 64, (p, k) => {
  const from = -0.1, to = -Math.PI + 0.1, head = from + (to - from) * Math.min(1, k * 1.9), tail = from + (to - from) * Math.max(0, k * 1.5 - 0.5);
  p.shade(-64, -64, 64, 64, (x, y) => {
    const r = Math.hypot(x, y), a = Math.atan2(y, x);
    if (a > 0 || a < head || a > tail) return 0;
    const u = (a - tail) / (head - tail || 1), wide = 3 + 15 * u * (1 - k * 0.6), d = 53 - r + noise2(a * 9, k * 4, 3) * 1.6;
    if (d < 0 || d > wide) return 0;
    if (u < 0.5 && noise2(x / 3, y / 3, 7) > u * 2.6 - 0.35) return 0;
    return d < 2 ? EDGE : d < wide * 0.4 ? PALE : BLUE;
  });
});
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
const STAR = star(false), NEEDLE = star(true);

interface Card { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; frames: THREE.Texture[]; t: number; life: number; face: boolean }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; spin: number; c: THREE.Color }
const BITS = 160;

export class Fx {
  readonly group = new THREE.Group();
  private cards: Card[] = [];
  private bits: Bit[] = [];
  private cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), BITS);
  private seed = 1;
  constructor() {
    this.cubes.frustumCulled = false;
    this.cubes.count = 0;
    this.cubes.setColorAt(0, new THREE.Color());
    this.group.add(this.cubes);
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
  slash(x: number, z: number, yaw: number, flip: boolean): void {
    const m = this.card(ARC, 128, 128, 0.2, false);
    m.rotation.order = "YXZ";
    m.rotation.set(-Math.PI / 2 + 0.06, yaw, 0);
    m.scale.x = flip ? -1 : 1;
    m.position.set(x, 0.78, z);
  }
  thrust(x: number, z: number, yaw: number): void {
    const m = this.card(LINE, 48, 112, 0.18, false);
    m.geometry.translate(0, 1.5, 0);
    m.rotation.order = "YXZ";
    m.rotation.set(-Math.PI / 2, yaw, 0);
    m.position.set(x, 0.86, z);
  }
  hit(x: number, z: number, dx: number, dz: number, precise: boolean): void {
    this.card(precise ? NEEDLE : STAR, 64, 64, 0.16, true).position.set(x, 0.95, z);
    this.scatter(x, 0.95, z, dx, dz, precise ? 9 : 12, ["#f0cf7e", "#d9a94e", "#fbe6ad", "#d9b988"], 2.6);
  }
  cut(x: number, z: number, dx: number, dz: number): void {
    this.scatter(x, 0.2, z, dx, dz, 7, ["#8cc653", "#a5d177", "#6daa5c", "#c4e08a"], 1.7);
  }
  dust(x: number, z: number): void {
    this.card(PUFF, 48, 48, 0.32, true).position.set(x, 0.22, z);
  }
  private scatter(x: number, y: number, z: number, dx: number, dz: number, n: number, colors: string[], power: number): void {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * Math.PI * 2, v = power * (0.4 + this.rnd() * 0.8);
      if (this.bits.length >= BITS) this.bits.shift();
      this.bits.push({ x, y: y + this.rnd() * 0.2, z, vx: dx * v + Math.cos(a) * 1.1, vy: 1.6 + this.rnd() * 2.4, vz: dz * v + Math.sin(a) * 1.1, t: 0, life: 0.5 + this.rnd() * 0.45, size: 0.045 + this.rnd() * 0.05, spin: this.rnd() * 6, c: new THREE.Color(colors[Math.floor(this.rnd() * colors.length)]) });
    }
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
    this.cubes.count = this.bits.length;
    this.cubes.instanceMatrix.needsUpdate = true;
    if (this.cubes.instanceColor) this.cubes.instanceColor.needsUpdate = true;
  }
}
