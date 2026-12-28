// 물: 그릇에 담긴 물 (바닥에 고인 것은 pools.ts). 바닥이 비쳐 보이고, 물결이 번지고, 해가 비친 자리가 반짝인다. 무늬는 땅과 같은 픽셀 칸(한 칸 32)에 맞춘다.
import * as THREE from "three";
import { SUN } from "../render/models";

const RIPPLES = 6;
/** 하루의 빛 (sky.ts가 바꾼다). */
export const TINT = { value: new THREE.Color("#ffffff") };
const VERT = `varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
/** 무늬에 쓰는 잡음 (셰이더 조각). */
export const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;
const FRAG = `uniform float uTime, uR, uK, uDeep, uSeed, uOil, uIce;
uniform vec4 uRip[${RIPPLES}];
uniform vec3 uSun, uTint;
varying vec2 vAt;
${NOISE}/** 물결의 높이: 느린 너울 둘과, 떨어진 자리에서 번지는 고리들. */
float high(vec2 p) {
  float h = (noise(p * 3.4 + vec2(uTime * 0.5, uTime * 0.32) + uSeed) + noise(p * 5.2 - vec2(uTime * 0.42, -uTime * 0.6)) * 0.6) * 0.055;
  for (int i = 0; i < ${RIPPLES}; i++) {
    float t = uRip[i].z, d = length(p - uRip[i].xy) - t * 1.5;
    h += sin(d * 24.0) * exp(-d * d * 26.0) * exp(-t * 2.6) * uRip[i].w * 0.05;
  }
  return h;
}
void main() {
  vec2 p = (floor(vAt * 32.0) + 0.5) / 32.0;
  float a = atan(p.y, p.x), wob = uDeep > 0.5 ? 1.0 : 0.86 + 0.2 * noise(vec2(cos(a), sin(a)) * 1.6 + uSeed) + 0.02 * sin(uTime * 1.7 + a * 3.0);
  float in_ = uR * wob - length(p);
  if (in_ < -0.1 || (uDeep > 0.5 && in_ < 0.0)) discard;
  // 물가의 젖은 흙
  if (in_ < 0.0) { gl_FragColor = vec4(0.13, 0.12, 0.10, 0.22 * uK); return; }
  float e = 0.03, h = high(p);
  vec2 g = vec2(high(p + vec2(e, 0.0)) - h, high(p + vec2(0.0, e)) - h) / e;
  vec3 n = normalize(vec3(-g, 1.0));
  float deep = uDeep > 0.5 ? 1.0 : smoothstep(0.0, 0.55, in_);
  vec3 c = mix(vec3(0.34, 0.66, 0.78), vec3(0.09, 0.36, 0.58), deep);
  float al = uDeep > 0.5 ? 0.78 : mix(0.3, 0.62, deep);
  // 하늘이 비친 자리는 기울기를 따라 밝고 어둡다. 단을 나눠 픽셀 그림처럼 끊는다
  float sky = floor(clamp(0.5 + dot(n.xy, vec2(0.45, 0.8)) * 1.5, 0.0, 1.0) * 4.0 + 0.5) / 4.0;
  c = mix(c, vec3(0.70, 0.90, 0.97), max(0.0, sky - 0.5) * 1.1);
  c *= 0.86 + 0.28 * min(sky, 0.5);
  // 해의 반짝임
  float shine = step(0.985, dot(n, normalize(vec3(uSun.x, -uSun.z, uSun.y) + vec3(0.42, -0.42, 0.62))));
  c = mix(c, vec3(1.0), shine * 0.9);
  if (uOil > 0.5) {
    // 기름: 검누렇고 걸쭉하다. 빛이 닿는 데에 무지갯빛 띠가 흐른다
    float band = floor(fract(noise(p * 1.7 + uTime * 0.08 + uSeed) * 3.0 + n.x * 0.6) * 5.0) / 5.0;
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (band + vec3(0.0, 0.33, 0.67)));
    c = mix(vec3(0.16, 0.10, 0.05), vec3(0.38, 0.23, 0.08), max(0.0, sky - 0.4));
    c = mix(c, film * vec3(0.75, 0.6, 0.5), step(0.62, sky) * 0.35);
    c = mix(c, vec3(1.0, 0.92, 0.7), shine * 0.8);
    al = uDeep > 0.5 ? 0.94 : mix(0.6, 0.86, deep);
  }
  if (uIce > 0.01) {
    // 얼음판: 움직이지 않는 금과 서리
    float crack = abs(noise(p * 2.6 + uSeed) - 0.5) + abs(noise(p * 6.0 + uSeed * 2.0) - 0.5) * 0.3;
    vec3 ice = mix(vec3(0.62, 0.84, 0.94), vec3(0.85, 0.96, 1.0), step(0.55, noise(p * 9.0 + 3.0)));
    ice = mix(ice, vec3(1.0), step(crack, 0.05));
    c = mix(c, ice, uIce);
    al = mix(al, 0.92, uIce);
  }
  // 얇은 물의 가장자리: 빛이 한 줄 맺힌다
  float rim = 1.0 - step(0.045, in_);
  c = mix(c, uOil > 0.5 ? vec3(0.62, 0.42, 0.18) : vec3(0.86, 0.97, 1.0), rim * (0.35 + 0.4 * step(0.5, noise(p * 6.0 + uTime * 0.4))));
  c *= uTint;
  gl_FragColor = vec4(c, max(max(al, shine * 0.95), rim * 0.6) * uK);
  #include <colorspace_fragment>
}`;
/** 물 한 자리. deep이면 그릇에 담긴 물이다. */
export class Water {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** 기울기와 그 빠르기 (출렁임). */
  private tx = 0; private tz = 0; private wx = 0; private wz = 0;
  private vx = 0; private vz = 0; private px = NaN; private pz = NaN;
  private next = 0;
  private drip = 0;
  constructor(readonly r: number, private deep: boolean, seed = 0) {
    const u = { uTime: { value: seed * 7 }, uR: { value: r }, uK: { value: 1 }, uDeep: { value: deep ? 1 : 0 }, uSeed: { value: seed * 3.7 }, uOil: { value: 0 }, uIce: { value: 0 }, uSun: { value: SUN }, uTint: TINT, uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0)) } };
    const w = r * 2 + (deep ? 0 : 0.8);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = deep ? 12 : 4;
  }
  set oil(on: boolean) {
    this.mesh.material.uniforms.uOil.value = on ? 1 : 0;
  }
  set ice(k: number) {
    this.mesh.material.uniforms.uIce.value = k;
  }
  /** 물결 하나. x, z는 물의 가운데에서 잰 자리. */
  ripple(x: number, z: number, power = 1): void {
    this.mesh.material.uniforms.uRip.value[this.next++ % RIPPLES].set(x, -z, 0, power);
  }
  /** size는 퍼진 정도, k는 진하기. */
  update(dt: number, size = 1, k = 1): void {
    const u = this.mesh.material.uniforms;
    u.uTime.value += dt;
    u.uR.value = this.r * size;
    u.uK.value = k;
    for (const q of u.uRip.value as THREE.Vector4[]) q.z += dt;
  }
  /** 담긴 물의 출렁임: 그릇이 빨라지고 느려지는 만큼 뒤로 쏠렸다가 돌아온다. 넘칠 만큼 출렁이면 참. */
  slosh(dt: number, x: number, z: number): boolean {
    if (!dt) return false;
    if (Number.isNaN(this.px) || Math.hypot(x - this.px, z - this.pz) > 2) (this.px = x), (this.pz = z);
    const vx = (x - this.px) / dt, vz = (z - this.pz) / dt, ax = vx - this.vx, az = vz - this.vz;
    (this.px = x), (this.pz = z), (this.vx = vx), (this.vz = vz);
    // 두 축의 흔들이. 물이 뒤쪽 벽을 타고 오른다
    this.wx += -ax * 0.55 - (this.tx * 95 + this.wx * 2.6) * dt;
    this.wz += -az * 0.55 - (this.tz * 95 + this.wz * 2.6) * dt;
    this.tx = Math.max(-0.34, Math.min(0.34, this.tx + this.wx * dt));
    this.tz = Math.max(-0.34, Math.min(0.34, this.tz + this.wz * dt));
    // 좁은 그릇일수록 덜 기운다. 넘칠 만큼 기울면 벽에 부딪혀 물결이 인다
    const lean = Math.min(1, this.r / 0.24);
    this.mesh.rotation.set(-Math.PI / 2 - this.tz * lean, this.tx * lean, 0);
    const power = Math.hypot(this.tx, this.tz);
    this.drip -= dt;
    if (power > 0.1 && this.drip < 0) {
      this.drip = 0.22;
      this.ripple((this.tx / power) * this.r * 0.7, (this.tz / power) * this.r * 0.7, 0.6);
      return power > 0.2;
    }
    return false;
  }
  drop(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
