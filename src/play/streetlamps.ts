// 마을과 목장의 가로등: 어두워지면 등이 켜지고, 바닥에 따뜻한 빛이 번진다. 광원을 여럿 두지 않고 빛깔을 더해 그린다.
import * as THREE from "three";
import type { LandDef } from "../lands";

const U = 1 / 16;
const glow = (soft: number, face: boolean) => new THREE.ShaderMaterial({
  uniforms: { uOn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  // 후광은 카메라를 보고, 바닥의 빛은 땅에 눕는다. 땅과 같은 픽셀 칸으로 끊는다
  vertexShader: `varying vec2 vP; void main() { vP = position.xz${face ? " * 2.0" : ""}; vec4 q = ${face ? "viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.x, position.z, 0.45, 0.0)" : "viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0)"}; gl_Position = projectionMatrix * q; }`,
  fragmentShader: `uniform float uOn; varying vec2 vP; void main() { vec2 p = floor(vP * 16.0) / 16.0; float d = length(p) / ${soft.toFixed(2)}, k = max(0.0, 1.0 - d); k = floor(k * k * 9.0 + fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55) * 0.9) / 9.0; if (k <= 0.0) discard; gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * k * uOn * ${face ? "0.55" : "0.42"}, 1.0); }`,
});
export class Streetlamps {
  readonly group = new THREE.Group();
  private floor = glow(3.4, false);
  private halo = glow(1.1, true);
  private lit = new THREE.MeshBasicMaterial({ color: "#ffdf98" });
  private bulbs: THREE.InstancedMesh;
  constructor(readonly land: LandDef) {
    const { at, map } = land, SPOTS = map.set["town-lamp"];
    const lay = (geo: THREE.BufferGeometry, m: THREE.Material, y: number, order: number) => {
      const q = new THREE.InstancedMesh(geo, m, SPOTS.length), o = new THREE.Matrix4();
      SPOTS.forEach((s, i) => q.setMatrixAt(i, o.makeTranslation(at[0] + s[0], y, at[1] + s[2])));
      (q.frustumCulled = false), (q.renderOrder = order), this.group.add(q);
      return q;
    };
    lay(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), this.floor, 0.05, 5), lay(new THREE.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2), this.halo, 38.7 * U, 14);
    this.bulbs = lay(new THREE.BoxGeometry(5 * U, 6.3 * U, 5 * U), this.lit, 38.7 * U, 2);
    this.group.visible = false;
  }
  /** night는 어두운 정도 (0..1). */
  draw(on: boolean, night: number): void {
    this.group.visible = on && night > 0.12;
    this.floor.uniforms.uOn.value = this.halo.uniforms.uOn.value = Math.min(1, night * 1.2);
  }
}
