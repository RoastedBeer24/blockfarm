// 고인 액체를 한 장으로 그린다. 덩이마다 둥근 무게를 작은 판에 더하고, 무게가 넘는 자리만 물로 칠한다.
// 그래서 가까이 온 덩이는 이어져 한 웅덩이가 되고, 떨어지면 목이 가늘어지다 끊긴다. 물과 기름은 판의 다른 칸에 담는다.
import * as THREE from "three";
import { SUN } from "../render/models";
import type { Puddle } from "../sim/world";
import { NOISE, TINT } from "./water";

/** 한 번에 그리는 넓이(칸)와 무게 판의 크기, 물결의 수, 덩이의 한도. */
const SPAN = 30, GRID = 384, RIPPLES = 14, MOST = 110, WIDE = 1.55, EDGE = 0.341;
const SURFACE = `uniform float uTime;
uniform vec2 uAt;
uniform vec4 uRip[${RIPPLES}];
uniform vec3 uSun, uTint;
uniform sampler2D uField, uHigh;
uniform vec2 uLand;
varying vec2 vAt;
${NOISE}
float high(vec2 p) {
  float h = (noise(p * 3.4 + vec2(uTime * 0.5, uTime * 0.32)) + noise(p * 5.2 - vec2(uTime * 0.42, -uTime * 0.6)) * 0.6) * 0.055;
  for (int i = 0; i < ${RIPPLES}; i++) {
    float t = uRip[i].z, d = length(p - uRip[i].xy) - t * 1.5;
    if (t < 2.5) h += sin(d * 24.0) * exp(-d * d * 26.0) * exp(-t * 2.6) * uRip[i].w * 0.05;
  }
  return h;
}
void main() {
  vec2 p = (floor(vAt * 32.0) + 0.5) / 32.0;
  // 높은 땅에 고인 것은 턱 너머 허공에 그리지 않는다
  if (uLand.x > 0.0 && texture2D(uHigh, vec2(p.x, -p.y) / uLand).r < 0.5) discard;
  vec4 f = texture2D(uField, (p - uAt) / ${SPAN.toFixed(1)} + 0.5);
  if (f.r + f.g < 0.2) discard;
  float ruffle = (noise(p * 2.3 + 7.0) - 0.5) * 0.13 + 0.012 * sin(uTime * 1.7 + p.x * 3.0 + p.y * 2.0);
  // 기름은 물 위에 뜬다
  float oil = step(${EDGE}, f.g + ruffle), v = mix(f.r, f.g, oil) + ruffle, in_ = (v - ${EDGE}) / 1.35;
  if (in_ < -0.045) discard;
  if (in_ < 0.0) { gl_FragColor = vec4(0.13, 0.12, 0.10, 0.22); return; }
  float e = 0.03, h = high(p);
  vec2 g = vec2(high(p + vec2(e, 0.0)) - h, high(p + vec2(0.0, e)) - h) / e;
  vec3 n = normalize(vec3(-g, 1.0));
  float deep = smoothstep(0.0, 0.42, in_);
  vec3 c = mix(vec3(0.27, 0.66, 0.82), vec3(0.07, 0.38, 0.66), deep);
  float al = mix(0.5, 0.78, deep);
  float sky = floor(clamp(0.5 + dot(n.xy, vec2(0.45, 0.8)) * 1.5, 0.0, 1.0) * 4.0 + 0.5) / 4.0;
  c = mix(c, vec3(0.70, 0.90, 0.97), max(0.0, sky - 0.5) * 1.1);
  c *= 0.86 + 0.28 * min(sky, 0.5);
  float shine = step(0.985, dot(n, normalize(vec3(uSun.x, -uSun.z, uSun.y) + vec3(0.42, -0.42, 0.62))));
  c = mix(c, vec3(1.0), shine * 0.9);
  if (oil > 0.5) {
    float band = floor(fract(noise(p * 1.7 + uTime * 0.08) * 3.0 + n.x * 0.6) * 5.0) / 5.0;
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (band + vec3(0.0, 0.33, 0.67)));
    c = mix(vec3(0.16, 0.10, 0.05), vec3(0.38, 0.23, 0.08), max(0.0, sky - 0.4));
    c = mix(c, film * vec3(0.75, 0.6, 0.5), step(0.62, sky) * 0.35);
    c = mix(c, vec3(1.0, 0.92, 0.7), shine * 0.8);
    al = mix(0.6, 0.86, deep);
  }
  // 빠르게 흐르는 데에는 흰 물거품이 부서진다
  float fast = clamp(f.a / max(f.r + f.g, 0.05), 0.0, 1.0);
  float foam = step(1.0 - fast * 0.55, noise(p * 7.0 + vec2(uTime * 1.6, -uTime * 1.1)) * 0.6 + noise(p * 13.0 - uTime * 1.3) * 0.4 + 0.12 * fast);
  c = mix(c, oil > 0.5 ? vec3(0.72, 0.5, 0.24) : vec3(0.92, 0.99, 1.0), foam * (oil > 0.5 ? 0.35 : 0.8));
  al = max(al, foam * 0.85);
  float frozen = clamp(f.b / max(f.r, 0.05), 0.0, 1.0) * (1.0 - oil);
  if (frozen > 0.01) {
    float crack = abs(noise(p * 2.6) - 0.5) + abs(noise(p * 6.0 + 4.0) - 0.5) * 0.3;
    vec3 ice = mix(vec3(0.62, 0.84, 0.94), vec3(0.85, 0.96, 1.0), step(0.55, noise(p * 9.0 + 3.0)));
    ice = mix(ice, vec3(1.0), step(crack, 0.05));
    c = mix(c, ice, frozen);
    al = mix(al, 0.92, frozen);
  }
  float rim = 1.0 - step(0.075, in_);
  c = mix(c, oil > 0.5 ? vec3(0.62, 0.42, 0.18) : vec3(0.86, 0.97, 1.0), rim * (0.45 + 0.4 * step(0.5, noise(p * 6.0 + uTime * 0.4))));
  c *= uTint;
  gl_FragColor = vec4(c, max(max(al, shine * 0.95), rim * 0.8));
  #include <colorspace_fragment>
}`;
export class Pools {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private field = new THREE.WebGLRenderTarget(GRID, GRID, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  private blobs: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private stage = new THREE.Scene();
  private eye = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0, 2);
  private next = 0;
  /** 덩이마다 화면에서의 크기. 쏟아지면 빠르게 퍼지고, 마를 때는 줄어든다. */
  private shown = new Map<number, number>();
  /** y는 물이 놓이는 땅의 높이, high는 높은 땅의 지도(칸마다 하나). 낮은 땅이면 주지 않는다. */
  constructor(readonly y = 0, high?: { w: number; h: number; at: (x: number, z: number) => boolean }) {
    const map = new THREE.DataTexture(Uint8Array.from({ length: (high?.w ?? 1) * (high?.h ?? 1) }, (_, i) => (high?.at((i % high.w) + 0.5, Math.floor(i / high.w) + 0.5) ? 255 : 0)), high?.w ?? 1, high?.h ?? 1, THREE.RedFormat);
    map.needsUpdate = true;
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3));
    geo.setAttribute("aRush", new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1));
    this.blobs = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
      vertexShader: "attribute vec3 aKind; attribute float aRush; varying float vRush; varying vec2 vP; varying vec3 vKind; void main() { vP = position.xy; vKind = aKind; vRush = aRush; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float vRush; varying vec2 vP; varying vec3 vKind; void main() { float k = max(0.0, 1.0 - dot(vP, vP)); gl_FragColor = vec4(vKind.rgb, vRush) * k * k; }",
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    }), MOST);
    this.blobs.frustumCulled = false;
    this.stage.add(this.blobs);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN), new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = vec2(w.x, -w.z); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: SURFACE, transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uAt: { value: new THREE.Vector2() }, uField: { value: this.field.texture }, uHigh: { value: map }, uLand: { value: new THREE.Vector2(high?.w ?? 0, high?.h ?? 0) }, uSun: { value: SUN }, uTint: TINT, uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0)) } },
    }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false;
  }
  clear(): void {
    this.shown.clear();
  }
  /** 물결 하나. */
  ripple(x: number, z: number, power = 1): void {
    this.mesh.material.uniforms.uRip.value[this.next++ % RIPPLES].set(x, -z, 0, power);
  }
  /** x, z는 화면의 가운데. */
  draw(renderer: THREE.WebGLRenderer, list: Puddle[], dt: number, x: number, z: number): void {
    const u = this.mesh.material.uniforms, o = new THREE.Object3D(), kind = this.blobs.geometry.attributes.aKind as THREE.InstancedBufferAttribute, rush = this.blobs.geometry.attributes.aRush as THREE.InstancedBufferAttribute, texel = SPAN / GRID;
    u.uTime.value += dt;
    for (const q of u.uRip.value as THREE.Vector4[]) q.z += dt;
    // 판의 눈금에 맞춰 옮겨야 가장자리가 지글거리지 않는다
    const cx = Math.round(x / texel) * texel, cz = Math.round(z / texel) * texel;
    let n = 0;
    const live = new Set<number>();
    for (const q of list) {
      if (Math.abs((q.y ?? 0) - this.y) > 0.5) continue;
      live.add(q.id);
      const goal = q.r * (0.35 + 0.65 * Math.min(1, q.t / 5)), was = this.shown.get(q.id) ?? goal * 0.25, r = was + (goal - was) * Math.min(1, dt * 7);
      this.shown.set(q.id, r);
      if (n >= MOST || Math.abs(q.x - cx) > SPAN / 2 + r || Math.abs(q.z - cz) > SPAN / 2 + r) continue;
      const oil = q.liquid === "oil", v = Math.hypot(q.vx ?? 0, q.vz ?? 0), long = 1 + Math.min(0.35, v * 0.12);
      // 흐르는 쪽으로 조금 늘어난다
      o.position.set(q.x - cx, -(q.z - cz), -1);
      o.rotation.z = v > 0.1 ? Math.atan2(-(q.vz ?? 0), q.vx ?? 0) : 0;
      o.scale.set(r * WIDE * long, (r * WIDE) / long, 1);
      o.updateMatrix();
      this.blobs.setMatrixAt(n, o.matrix);
      rush.setX(n, Math.min(1, v / 3));
      kind.setXYZ(n++, oil ? 0 : 1, oil ? 1 : 0, oil ? 0 : Math.min(1, (q.ice ?? 0) / 1.5));
    }
    for (const id of this.shown.keys()) if (!live.has(id)) this.shown.delete(id);
    this.mesh.visible = n > 0;
    if (!n) return;
    this.blobs.count = n;
    this.blobs.instanceMatrix.needsUpdate = kind.needsUpdate = rush.needsUpdate = true;
    this.mesh.position.set(cx, this.y + 0.03, cz);
    u.uAt.value.set(cx, -cz);
    const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.field);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(this.stage, this.eye);
    renderer.setRenderTarget(was);
    renderer.setClearColor(color, alpha);
    renderer.shadowMap.autoUpdate = shadow;
  }
}
