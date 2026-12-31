// 분수의 물: 못과 두 단의 그릇에 담긴 물(water.ts와 같은 물)과, 단에서 단으로 흘러내리는 물막과 물줄기. 추우면 얼어 멈춘다.
import * as THREE from "three";
import { AT, FOUNTAIN } from "../village";
import { NOISE, TINT, Water } from "./water";

const U = 1 / 16, X = AT[0] + FOUNTAIN.x, Z = AT[1] + FOUNTAIN.z;
/** 물이 담긴 높이와 넓이: 못, 아래 그릇, 위 그릇. */
const LEVELS: [number, number][] = [[FOUNTAIN.r, FOUNTAIN.y], [13.6 * U, 23 * U], [7.6 * U, 37 * U]];
/** 흘러내리는 물막: 위와 아래의 넓이와 높이. */
const FALLS: [number, number, number, number][] = [[15.5 * U, 23.7 * U, 18 * U, FOUNTAIN.y], [9.5 * U, 37.7 * U, 11 * U, 23 * U], [2.4 * U, 41.5 * U, 3.4 * U, 37 * U]];
const veil = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uIce: { value: 0 }, uTint: TINT }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: "attribute float aAround; varying vec2 vAt; varying float vDown; void main() { vAt = vec2(aAround, position.y); vDown = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform float uTime, uIce; uniform vec3 uTint; varying vec2 vAt; varying float vDown;
${NOISE}void main() {
  // 아래로 갈수록 빨라지는 줄기. 땅과 같은 픽셀 칸으로 끊는다
  vec2 p = floor(vAt * 32.0) / 32.0;
  float run = uTime * 2.6 * (1.0 - uIce), fall = 1.0 - floor(vDown * 16.0) / 16.0;
  float strand = noise(vec2(p.x * 7.0, 1.7)), body = noise(vec2(p.x * 9.0, (p.y + run) * 2.2)), thin = step(0.36 + fall * 0.12, strand * 0.75 + body * 0.45);
  if (thin < 0.5) discard;
  float bright = step(0.62, noise(vec2(p.x * 16.0, (p.y + run * 1.15) * 3.4)));
  vec3 c = mix(vec3(0.42, 0.74, 0.88), vec3(0.90, 0.98, 1.0), max(bright, step(0.93, fall) + step(fall, 0.07)));
  c = mix(c, mix(vec3(0.70, 0.88, 0.96), vec3(1.0), bright), uIce);
  gl_FragColor = vec4(c * uTint, mix(0.42 + 0.4 * bright, 0.88, uIce));
  #include <colorspace_fragment>
}`,
});
export class Fountain {
  readonly group = new THREE.Group();
  private pools = LEVELS.map(([r], i) => new Water(r, true, 3 + i));
  private drop = 0;
  constructor() {
    this.pools.forEach((q, i) => (q.mesh.position.set(X, LEVELS[i][1], Z), this.group.add(q.mesh)));
    for (const [r0, y0, r1, y1] of FALLS) {
      // 여덟 모의 테를 따라 흐른다. 밑으로 가며 조금 퍼진다
      const geo = new THREE.CylinderGeometry(r0, r1, y0 - y1, 24, 4, true), at = geo.attributes.position, way = new Float32Array(at.count);
      for (let i = 0; i < at.count; i++) way[i] = geo.attributes.uv.getX(i) * Math.round(r0 * 6.28 * 32) / 32;
      geo.setAttribute("aAround", new THREE.BufferAttribute(way, 1));
      const m = new THREE.Mesh(geo, veil);
      m.position.set(X, (y0 + y1) / 2, Z), (m.renderOrder = 13), this.group.add(m);
    }
    this.group.visible = false;
  }
  /** 못에 무엇이 떨어졌다. 못 위가 아니면 거짓이다. */
  ripple(x: number, y: number, z: number, power = 1): boolean {
    if (y < 0.2 || Math.hypot(x - X, z - Z) > FOUNTAIN.r) return false;
    return this.pools[0].ripple(x - X, z - Z, power), true;
  }
  /** ice는 언 정도, spray는 물방울을 튀긴다. */
  draw(dt: number, ice: number, spray: (x: number, y: number, z: number) => void): void {
    (veil.uniforms.uTime.value += dt), (veil.uniforms.uIce.value = ice);
    for (const q of this.pools) (q.ice = ice), q.update(ice > 0.5 ? 0 : dt);
    if (ice > 0.5 || !dt || (this.drop -= dt) > 0) return;
    // 물막이 닿는 데마다 물결이 번지고 방울이 튄다
    this.drop = 0.09;
    const k = Math.floor(Math.random() * 3), a = Math.random() * 6.28, r = FALLS[k][2], x = Math.cos(a) * r, z = Math.sin(a) * r;
    this.pools[k].ripple(x, z, 0.5), spray(X + x, FALLS[k][3] + 0.04, Z + z);
  }
}
