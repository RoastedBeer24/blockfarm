// 불. 그려 둔 그림을 돌리지 않고, 불마다 저마다의 씨앗으로 그 순간의 모양을 셈해 그린다.
// 아래에서 위로 흐르는 잡음이 불길을 가르고 끊으므로 같은 모양이 되풀이되지 않는다. 한 점의 크기는 불의 크기와 상관없이 같다 (픽셀 그림답게).
import { hex, noise2, type Painter } from "pixelfx";
import * as THREE from "three";
import { paint } from "../art/pix";
import { pixelTexture } from "../render/models";
import { BREEZE } from "../sim/stuff";

/** 타는 자리 하나. key가 같으면 옮겨 가도 같은 불이다. 적지 않으면 자리로 가린다 (움직이지 않는 것). */
export interface Fire { x: number; y: number; z: number; s: number;
  /** 화면에서 옆으로 누운 각도 (손에 든 횃불). 적지 않으면 움직임과 바람에서 셈한다. */
  lean?: number;
  key?: string;
  /** 퍼진 정도: 1보다 크면 낮고 넓게, 작으면 가늘고 높게 탄다. */
  wide?: number }
/** 살아 있는 불: 붙으면 자라고, 꺼지면 잦아든다. */
interface Live { at: Fire; seed: number; grow: number; seen: number; bend: number; x: number; z: number; spit: number }
const MOST = 200, EMBERS = 90, OUT = 0.28;
/** 되풀이되지 않는 흔들림 (0..1). 시간과 씨앗만으로 정해진다. */
export function waver(t: number, seed: number): number {
  const at = (n: number) => { const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f);
  return at(i) + (at(i + 1) - at(i)) * k;
}
const VERTEX = `
attribute vec4 aLook; // 씨앗, 크기, 휜 정도, 퍼진 정도
varying vec2 vAt; varying vec4 vLook;
void main() {
  vAt = position.xy; vLook = aLook;
  gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const FRAGMENT = `
varying vec2 vAt; varying vec4 vLook;
uniform float uTime; uniform vec3 uHot[5];
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030) + 0.123); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float seed = vLook.x, size = max(vLook.y, 0.05), wide = vLook.w;
  // 점의 크기를 세상의 크기로 맞춘다
  float grain = 26.0 * size;
  vec2 p = (floor(vAt * grain) + 0.5) / grain;
  // 작은 불은 빨리, 큰 불은 천천히 너울거린다. 1초에 열여섯 번쯤 바뀐다
  float beat = 16.0, t = floor(uTime * beat + seed) / beat, pace = 1.0 / sqrt(max(size, 0.25));
  float s1 = seed * 13.7, rise = t * 2.3 * pace;
  // 키는 숨 쉬듯 오르내린다
  float tall = 1.25 * (0.72 + 0.55 * noise(vec2(t * 1.7 * pace, s1))) / mix(1.0, wide, 0.55);
  // 밑은 둥글게 감싸고 들쭉날쭉하다
  float foot = p.x / (0.33 * wide), h = (p.y + 0.02 - 0.17 * foot * foot - 0.07 * noise(vec2(p.x * 7.0 + s1, t * 4.0))) / tall;
  if (h < 0.0) discard;
  // 불길이 위로 흐르며 휘고 구불거린다
  float x = p.x - vLook.z * h * h * 0.9;
  x += (noise(vec2(h * 1.9 - rise * 0.9, s1 + 7.0)) - 0.5) * 0.62 * h;
  x += (noise(vec2(h * 5.0 - rise * 1.9, s1 + 19.0)) - 0.5) * 0.2 * min(1.0, h * 2.0);
  float w = 0.33 * wide * (h < 0.16 ? 0.62 + 0.38 * sqrt(h / 0.16) : mix(1.0, 0.24, pow(min(1.0, (h - 0.16) / 0.9), 0.85)));
  float body = 1.0 - abs(x) / w;
  // 큰 덩이와 잔 결. 위로 갈수록 결이 불길을 가르고, 끊긴 조각이 떠오르다 사라진다
  float lump = noise(vec2(x * 4.6 + s1, p.y * 2.7 - rise * 1.5)), fine = noise(vec2(x * 11.0 - s1, p.y * 7.0 - rise * 3.1));
  float n = lump * 0.68 + fine * 0.32;
  float e = body + (n - 0.54) * (0.45 + 2.5 * h) - h * h * h * 1.05;
  if (e < 0.0) discard;
  float heat = e * 0.72 + (1.0 - h) * 0.62 + (fine - 0.5) * 0.24 - 0.18;
  vec3 c = heat > 0.98 ? uHot[0] : heat > 0.74 ? uHot[1] : heat > 0.5 ? uHot[2] : heat > 0.27 ? uHot[3] : uHot[4];
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const GLOW = (() => {
  const p = paint(64, 64, 32, 32, (q: Painter) => q.shade(-32, -32, 32, 32, (x, y) => {
    const r = Math.hypot(x, y);
    return r < 13 ? hex("#ffe2a0") : r < 22 ? hex("#ffc266") : r < 31 && noise2(x / 4, y / 4, 6) > (r - 26) / 5 ? hex("#ffab4a") : 0;
  }));
  return pixelTexture(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0);
})();
const TINT = ["#fff0a8", "#ffc24a", "#f5792a", "#b53a22", "#4a2a28"].map((c) => new THREE.Color(c));
interface Ember { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; seed: number }

export class Flames {
  readonly group = new THREE.Group();
  private live = new Map<string, Live>();
  private look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private body: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private glow: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), EMBERS);
  private embers: Ember[] = [];
  private t = 0;
  private count = 0;
  constructor() {
    const g = new THREE.PlaneGeometry(1.9, 2.2).translate(0, 1.06, 0);
    g.setAttribute("aLook", this.look);
    this.body = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, depthWrite: false, transparent: true, uniforms: { uTime: { value: 0 }, uHot: { value: ["#fff6c8", "#ffe27a", "#ffb23e", "#f5792a", "#cf4326"].map((c) => new THREE.Color(c)) } } }), MOST);
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: GLOW, transparent: true, depthWrite: false, opacity: 0.17 }), 70);
    (this.body.renderOrder = 26), (this.glow.renderOrder = 5), (this.sparks.renderOrder = 27);
    this.sparks.setColorAt(0, TINT[0]);
    for (const m of [this.body, this.glow, this.sparks]) (m.frustumCulled = false), (m.count = 0), this.group.add(m);
  }
  /** 앞 세상의 불을 걷는다. */
  clear(): void {
    this.live.clear(), (this.embers = []);
  }
  update(dt: number, camera: THREE.Camera, at: Fire[]): void {
    this.t += dt;
    const o = new THREE.Object3D(), right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), wind = BREEZE[0] * right.x + BREEZE[1] * right.z;
    for (const f of at) {
      const key = f.key ?? `${Math.round(f.x * 8)},${Math.round(f.y * 5)},${Math.round(f.z * 8)}`;
      let q = this.live.get(key);
      if (!q) this.live.set(key, (q = { at: f, seed: (++this.count * 0.618) % 1 * 97, grow: 0, seen: 0, bend: 0, x: f.x, z: f.z, spit: Math.random() }));
      (q.at = f), (q.seen = this.t);
    }
    let n = 0, low = 0;
    for (const [key, q] of this.live) {
      const gone = this.t - q.seen, f = q.at;
      if (gone > 0) q.grow -= dt / OUT;
      else q.grow = Math.min(1, q.grow + dt / 0.35);
      if (gone > 0 && q.grow <= 0) {
        this.live.delete(key);
        continue;
      }
      // 달리면 뒤로 눕고, 멈추면 천천히 선다. 바람은 세어졌다 잦아들었다 한다
      const v = dt > 0 ? THREE.MathUtils.clamp(((f.x - q.x) * right.x + (f.z - q.z) * right.z) / dt, -6, 6) : 0, gust = wind * (0.1 + 0.32 * waver(this.t * 0.7, 5) * waver(this.t * 1.9, q.seed));
      if (dt > 0) (q.bend += ((f.lean === undefined ? -v * 0.16 : 0) + gust - q.bend) * Math.min(1, dt * 7)), (q.x = f.x), (q.z = f.z);
      if (n >= MOST) continue;
      const s = f.s * (0.25 + 0.75 * q.grow) * (0.93 + 0.14 * waver(this.t * 2.3, q.seed + 3));
      o.position.set(f.x, f.y, f.z);
      // 옆으로만 카메라를 보게 세우면 위에서 볼 때 눌려 보인다. 카메라 쪽으로 눕힌다
      o.quaternion.copy(camera.quaternion);
      if (f.lean) o.rotateZ(f.lean);
      o.scale.setScalar(s);
      o.updateMatrix();
      this.body.setMatrixAt(n, o.matrix);
      this.look.setXYZW(n++, q.seed, s, q.bend, (f.wide ?? 1) * (0.9 + 0.2 * waver(this.t * 0.8, q.seed + 9)));
      if (f.y < 1 && low < 70) {
        o.position.set(f.x, 0.03 + (low % 7) * 0.002, f.z);
        o.rotation.set(-Math.PI / 2, 0, q.seed);
        o.scale.setScalar(s * (1.35 + 0.3 * waver(this.t * 5, q.seed + 1)));
        o.updateMatrix();
        this.glow.setMatrixAt(low++, o.matrix);
      }
      // 큰 불에서는 불티가 제멋대로 날린다
      if (f.s > 0.4 && gone === 0 && (q.spit -= dt * f.s * 1.5) < 0) {
        q.spit = 0.25 + Math.random() * 1.5;
        for (let k = Math.random() < 0.2 ? 3 : 1; k > 0 && this.embers.length < EMBERS; k--) this.embers.push({ x: f.x + (Math.random() - 0.5) * 0.3 * s, y: f.y + 0.45 * s + Math.random() * 0.4 * s, z: f.z + (Math.random() - 0.5) * 0.3 * s, vx: (Math.random() - 0.5) * 0.7, vy: 0.9 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 0.7, t: 0, life: 0.5 + Math.random() * 1.3, size: 0.022 + Math.random() * 0.026, seed: Math.random() * 99 });
      }
    }
    this.body.count = n, this.glow.count = low;
    this.body.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
    this.body.material.uniforms.uTime.value = this.t % 4096;
    this.embers = this.embers.filter((e) => (e.t += dt) < e.life);
    this.embers.forEach((e, i) => {
      const push = (k: number) => (waver(e.t * 3.5, e.seed + k) - 0.5) * 5;
      (e.vx += (push(0) + BREEZE[0] * 0.8) * dt), (e.vz += (push(1) + BREEZE[1] * 0.8) * dt), (e.vy *= 1 - dt * 0.5);
      (e.x += e.vx * dt), (e.y += e.vy * dt), (e.z += e.vz * dt);
      const k = e.t / e.life;
      o.position.set(e.x, e.y, e.z), o.rotation.set(0, e.seed, 0), o.scale.setScalar(e.size * (1 - k * 0.6)), o.updateMatrix();
      this.sparks.setMatrixAt(i, o.matrix), this.sparks.setColorAt(i, TINT[Math.min(4, Math.floor(k * 5))]);
    });
    this.sparks.count = this.embers.length;
    this.sparks.instanceMatrix.needsUpdate = true;
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
  }
}
