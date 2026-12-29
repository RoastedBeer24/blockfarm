// 연못의 물: 파인 땅에 한 장의 수면을 띄운다. 물 밖은 땅이 가려 주고, 깊이에 따라 바닥이 비치는 정도가 달라진다.
import * as THREE from "three";
import { SUN } from "../render/models";
import { type Pond, SLOPE, SURFACE } from "../sim/pond";
import { NOISE, TINT } from "./water";

const RIPPLES = 12;
const FRAGMENT = `uniform float uTime;
uniform vec3 uRound[8];
uniform int uCount;
uniform vec4 uRip[${RIPPLES}];
uniform vec3 uSun, uTint;
uniform float uIce, uRain;
uniform vec3 uHole[12];
varying vec2 vAt;
${NOISE}
float edge(vec2 p) {
  float s = 0.0;
  for (int i = 0; i < 8; i++) if (i < uCount) s += exp(-(length(uRound[i].xy - p) - uRound[i].z) / 0.55);
  return -0.55 * log(max(s, 1e-9));
}
float high(vec2 p) {
  float h = (noise(p * 1.7 + vec2(uTime * 0.32, uTime * 0.2)) + noise(p * 3.1 - vec2(uTime * 0.26, -uTime * 0.38)) * 0.5) * 0.075;
  for (int i = 0; i < ${RIPPLES}; i++) {
    float t = uRip[i].z, d = length(p - uRip[i].xy) - t * 1.5;
    if (t < 2.5) h += sin(d * 20.0) * exp(-d * d * 20.0) * exp(-t * 2.4) * uRip[i].w * 0.035;
  }
  return h;
}
void main() {
  vec2 p = (floor(vAt * 32.0) + 0.5) / 32.0;
  // 물의 깊이. 가장자리는 잔물결에 조금씩 들고 난다
  float deep = -edge(p) * ${SLOPE.toFixed(2)} - ${SURFACE.toFixed(2)} + (noise(p * 2.4 + uTime * 0.25) - 0.5) * 0.03;
  float e = 0.04, h = high(p);
  vec3 n = normalize(vec3(-(vec2(high(p + vec2(e, 0.0)), high(p + vec2(0.0, e))) - h) / e, 1.0));
  // 깊이의 색을 몇 단으로 끊는다
  float k = floor(clamp(deep / 0.8, 0.0, 1.0) * 5.0 + noise(p * 5.0) * 0.6) / 5.0;
  vec3 c = mix(vec3(0.42, 0.74, 0.76), vec3(0.10, 0.36, 0.56), clamp(k, 0.0, 1.0));
  float al = mix(0.42, 0.9, smoothstep(0.0, 0.6, deep));
  float sky = floor(clamp(0.5 + dot(n.xy, vec2(0.45, 0.8)) * 1.3, 0.0, 1.0) * 4.0 + 0.5) / 4.0;
  c = mix(c, vec3(0.72, 0.90, 0.95), max(0.0, sky - 0.5) * 0.75);
  c *= 0.88 + 0.24 * min(sky, 0.5);
  // 물가의 흰 띠
  float foam = step(deep, 0.035 + 0.02 * noise(p * 6.0 + uTime * 0.4));
  c = mix(c, vec3(0.90, 0.97, 0.96), foam * 0.75);
  al = max(al, foam * 0.7);
  float shine = step(0.988, dot(n, normalize(vec3(uSun.x, -uSun.z, uSun.y) + vec3(0.42, -0.42, 0.62)))) * step(0.1, deep);
  c = mix(c, vec3(1.0), shine * 0.85);
  // 빗방울이 떨어진 자리마다 작은 고리가 번진다
  if (uRain > 0.0) {
    vec2 cell = floor(p * 1.7), at = fract(p * 1.7) - 0.5;
    float seed = hash(cell), t = fract(uTime * 1.1 + seed * 7.0), on = step(hash(cell + floor(uTime * 1.1 + seed * 7.0)), uRain * 0.8);
    float ring = on * (1.0 - t) * step(abs(length(at - (vec2(hash(cell + 3.1), hash(cell + 5.7)) - 0.5) * 0.4) - t * 0.42), 0.035);
    c = mix(c, vec3(0.86, 0.95, 0.99), ring * 0.8);
  }
  // 얼음: 물가는 두껍고 희며, 얇은 데는 검푸른 물이 비친다
  if (uIce > 0.0) {
    float thick = uIce * (1.3 - 0.7 * clamp((deep + ${SURFACE.toFixed(2)}) / 0.95, 0.0, 1.0)), gap = 9.0;
    for (int i = 0; i < 12; i++) gap = min(gap, length(uHole[i].xy - p) - uHole[i].z * (0.9 + 0.2 * noise(p * 5.0)));
    if (thick > 0.08 && gap > 0.0) {
      // 금: 곧은 줄이 여기저기 끊겨 있다
      vec2 q = p * 0.62, base = floor(q);
      float d1 = 9.0, d2 = 9.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c0 = base + vec2(float(i), float(j)), o = c0 + vec2(hash(c0), hash(c0 + 17.3)) - q;
        float d0 = dot(o, o);
        if (d0 < d1) (d2 = d1), (d1 = d0); else d2 = min(d2, d0);
      }
      float vein = (sqrt(d2) - sqrt(d1)) + step(noise(p * 0.7 + 4.0), 0.46), lum = smoothstep(0.1, 0.75, thick);
      vec3 ice = mix(vec3(0.07, 0.24, 0.38), vec3(0.40, 0.62, 0.82), floor((lum * 0.8 + noise(p * 3.0) * 0.2) * 5.0) / 5.0);
      ice = mix(ice, vec3(0.70, 0.86, 0.98), step(vein, 0.03) * 0.8);
      ice = mix(ice, vec3(0.72, 0.84, 0.95), step(0.72, noise(p * 0.8 + 9.0)) * 0.5);
      if (gap < 0.07) ice = vec3(0.78, 0.90, 0.98);
      c = ice, al = 0.72 + 0.26 * lum, shine = 0.0;
    }
  }
  gl_FragColor = vec4(c * uTint, max(al, shine));
  #include <colorspace_fragment>
}`;
export class PondView {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private next = 0;
  constructor(pond: Pond) {
    const q = pond.rounds, x0 = Math.min(...q.map((r) => r.x - r.r)) - 1, x1 = Math.max(...q.map((r) => r.x + r.r)) + 1, z0 = Math.min(...q.map((r) => r.z - r.r)) - 1, z1 = Math.max(...q.map((r) => r.z + r.r)) + 1;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = vec2(w.x, w.z); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uCount: { value: Math.min(8, q.length) }, uRound: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector3(q[i]?.x ?? 0, q[i]?.z ?? 0, q[i]?.r ?? 0)) },
        uIce: { value: 0 }, uRain: { value: 0 }, uHole: { value: Array.from({ length: 12 }, () => new THREE.Vector3(0, -99, 0)) },
        uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 9, 0)) }, uSun: { value: SUN }, uTint: TINT,
      },
    }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set((x0 + x1) / 2, -SURFACE, (z0 + z1) / 2);
    this.mesh.renderOrder = 3;
  }
  ripple(x: number, z: number, power = 1): void {
    this.mesh.material.uniforms.uRip.value[this.next++ % RIPPLES].set(x, z, 0, power);
  }
  draw(dt: number, ice = 0, holes: { x: number; z: number; r: number; k: number }[] = [], rain = 0): void {
    const u = this.mesh.material.uniforms;
    (u.uIce.value = ice), (u.uRain.value = rain);
    (u.uHole.value as THREE.Vector3[]).forEach((v, i) => { const h = holes[holes.length - 1 - i]; h ? v.set(h.x, h.z, h.r * Math.min(1, h.k) ** 2) : v.set(0, -99, 0); });
    // 언 물에는 물결이 일지 않는다
    if (ice > 0.3) dt *= 0.15;
    u.uTime.value += dt;
    for (const q of u.uRip.value as THREE.Vector4[]) q.z += dt;
  }
}
