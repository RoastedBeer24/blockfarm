// 불. 그려 둔 그림을 돌리지 않고, 불마다 저마다의 씨앗으로 그 순간의 모양을 셈해 그린다.
// 끝이 뾰족한 불길이 위로 물결을 보내며 휘고, 흐르는 골이 그것을 갈래로 가르고 끊는다. 같은 모양이 되풀이되지 않는다.
// 모델과 어울리게 테두리와 또렷한 색 층을 두고, 겹친 불은 한 불길로 이어 그린다.
import { hex, noise2, type Painter } from "pixelfx";
import * as THREE from "three";
import { paint } from "../art/pix";
import { pixelTexture } from "../render/models";
import { BREEZE } from "../sim/stuff";

/** 타는 자리 하나. key가 같으면 옮겨 가도 같은 불이다. 적지 않으면 자리로 가린다 (움직이지 않는 것). */
export interface Fire { /** 집 안에 있는 불. 연기가 오르지 않고 바닥에 빛무늬가 번지지 않는다. */ calm?: boolean; /** 등불. 타닥거리지 않는다. */ lamp?: boolean; x: number; y: number; z: number; s: number;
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
/**
 * 불길의 층: 바깥에서 속으로. 한 층을 모든 불에 다 그린 다음 속 층을 그리므로, 겹친 불들이 테두리까지 한 불길로 이어진다.
 * cut은 불길 속으로 들어간 정도, cool은 위로 갈수록 그 층이 얇아지는 정도다. 그래서 노란 속은 밑에만 있다.
 */
const LAYERS = [
  { color: "#7d2630", cut: 0, cool: 0, rim: 0.024 }, { color: "#e0482a", cut: 0, cool: 0, rim: 0 }, { color: "#ff8a2c", cut: 0.2, cool: 0.24, rim: 0 }, { color: "#ffc83e", cut: 0.4, cool: 0.62, rim: 0 }, { color: "#fff3b8", cut: 0.62, cool: 1.15, rim: 0 },
];
const FRAGMENT = `
varying vec2 vAt; varying vec4 vLook;
uniform float uTime; uniform vec3 uColor, uCut;
vec2 slope(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
// 매끈한 잡음 (-0.7..0.7쯤)
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(slope(i), f), dot(slope(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(slope(i + vec2(0, 1)), f - vec2(0, 1)), dot(slope(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y) * 1.4;
}
void main() {
  float seed = vLook.x * 7.3, size = max(vLook.y, 0.05), wide = vLook.w;
  vec2 p = vAt;
  // 작은 불은 빨리, 큰 불은 천천히 너울거린다
  float pace = 1.0 / sqrt(max(size, 0.2)), t = uTime * pace;
  // 키는 확 피었다 잦아들었다 한다
  float tall = 1.16 * (1.0 + 0.5 * noise(vec2(t * 1.25, seed)) + 0.2 * noise(vec2(t * 2.7, seed + 40.0))) / mix(1.0, wide, 0.4);
  float h = (p.y + 0.06) / tall;
  if (h < 0.0 || h > 1.5) discard;
  // 불길 전체가 아래에서 위로 물결을 보내며 휜다
  float x = p.x - vLook.z * h * h * 0.9;
  x -= noise(vec2(h * 1.15 - t * 1.25, seed + 7.0)) * 0.42 * h;
  x -= noise(vec2(h * 2.6 - t * 2.3, seed + 19.0)) * 0.13 * min(1.0, h * 1.6);
  // 밑은 둥글고 끝은 뾰족한 물방울 꼴
  float k = clamp(h, 0.0, 1.0), w = 0.36 * wide * sqrt(min(1.0, k * 5.0 + 0.04)) * (1.0 - pow(k, 1.5) * 0.86);
  float body = 1.0 - abs(x) / max(w, 0.02);
  body = max(body, -2.0);
  // 위로 흐르는 골이 불길을 두세 갈래로 가르고, 끊긴 끝은 떠오르다 사라진다
  float lick = noise(vec2(x * 3.1 / sqrt(wide) + seed, p.y * 1.45 - t * 1.75)) + 0.4 * noise(vec2(x * 5.6 - seed, p.y * 2.9 - t * 3.1));
  float e = body * mix(1.0, 0.55, k) + lick * (0.12 + 1.45 * k) - 0.1 * k - 1.5 * smoothstep(0.68, 1.2, h);
  float d = e - uCut.x - uCut.y * h;
  // 테두리의 굵기는 세상의 크기로 맞춘다
  float px = max(fwidth(vAt.x) * size, 1e-4), a = d / max(fwidth(d), 1e-4) + uCut.z / px * min(1.0, size * 1.6) + 0.5;
  a = clamp(a, 0.0, 1.0);
  // 속이 없는 테두리는 그리지 않는다. 떨어진 조각의 끝에 어두운 실금이 생긴다
  if (a < 0.02 || e < -0.16) discard;
  gl_FragColor = vec4(uColor, a);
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
  private layers: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
  private time = { value: 0 };
  private glow: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), EMBERS);
  private embers: Ember[] = [];
  private t = 0;
  private count = 0;
  constructor() {
    const g = new THREE.PlaneGeometry(2.2, 2.3).translate(0, 1.08, 0);
    g.setAttribute("aLook", this.look);
    this.layers = LAYERS.map((l, i) => {
      const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, depthWrite: false, transparent: true, uniforms: { uTime: this.time, uColor: { value: new THREE.Color(l.color) }, uCut: { value: new THREE.Vector3(l.cut, l.cool, l.rim) } } }), MOST);
      m.renderOrder = 26 + i * 0.1;
      return m;
    });
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: GLOW, transparent: true, depthWrite: false, opacity: 0.17 }), 70);
    (this.glow.renderOrder = 5), (this.sparks.renderOrder = 27);
    this.sparks.setColorAt(0, TINT[0]);
    for (const m of [...this.layers, this.glow, this.sparks]) (m.frustumCulled = false), (m.count = 0), this.group.add(m);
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
    // 한도를 넘으면 카메라에 가까운 불부터 그린다
    const live = [...this.live], off = (f: Fire) => (f.x - camera.position.x) ** 2 + (f.z - camera.position.z) ** 2;
    if (live.length > MOST) live.sort((a, b) => off(a[1].at) - off(b[1].at));
    for (const [key, q] of live) {
      const gone = this.t - q.seen, f = q.at;
      if (gone > 0) q.grow -= dt / OUT;
      else q.grow = Math.min(1, q.grow + dt / 0.35);
      if (gone > 0 && q.grow <= 0) {
        this.live.delete(key);
        continue;
      }
      // 달리면 뒤로 눕고, 멈추면 천천히 선다. 바람은 세어졌다 잦아들었다 한다
      const v = dt > 0 ? THREE.MathUtils.clamp(((f.x - q.x) * right.x + (f.z - q.z) * right.z) / dt, -6, 6) : 0, gust = wind * (0.1 + 0.32 * waver(this.t * 0.7, 5) * waver(this.t * 1.9, q.seed));
      if (dt > 0) (q.bend += (-v * 0.16 + gust - q.bend) * Math.min(1, dt * 7)), (q.x = f.x), (q.z = f.z);
      if (n >= MOST) continue;
      const s = f.s * (0.25 + 0.75 * q.grow) * (0.93 + 0.14 * waver(this.t * 2.3, q.seed + 3));
      o.position.set(f.x, f.y, f.z);
      // 옆으로만 카메라를 보게 세우면 위에서 볼 때 눌려 보인다. 카메라 쪽으로 눕힌다
      o.quaternion.copy(camera.quaternion);
      o.scale.setScalar(s);
      o.updateMatrix();
      for (const m of this.layers) m.setMatrixAt(n, o.matrix);
      this.look.setXYZW(n++, q.seed, s, q.bend, (f.wide ?? 1) * (0.9 + 0.2 * waver(this.t * 0.8, q.seed + 9)));
      if (f.y < 1 && low < 70 && !f.calm) {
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
    for (const m of this.layers) (m.count = n), (m.instanceMatrix.needsUpdate = true);
    this.glow.count = low;
    this.glow.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
    this.time.value = this.t % 2048;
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
