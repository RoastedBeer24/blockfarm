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
  draw(dt: number): void {
    const u = this.mesh.material.uniforms;
    u.uTime.value += dt;
    for (const q of u.uRip.value as THREE.Vector4[]) q.z += dt;
  }
}
