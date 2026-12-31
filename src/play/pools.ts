// 고인 액체를 한 장으로 그린다. 덩이마다 둥근 무게를 작은 판에 더하고, 무게가 넘는 자리만 물로 칠한다.
// 그래서 가까이 온 덩이는 이어져 한 웅덩이가 되고, 떨어지면 목이 가늘어지다 끊긴다. 물과 기름은 판의 다른 칸에 담는다.
import * as THREE from "three";
import { SUN } from "../render/models";
import { MAP } from "../maps";
import { FROM } from "../render/region";
import type { Puddle } from "../sim/world";
import { NOISE, TINT } from "./water";

/** 한 번에 그리는 넓이(칸)와 무게 판의 크기, 물결의 수, 덩이의 한도. */
const SPAN = 30, GRID = 384, RIPPLES = 14, MOST = 110, WIDE = 1.55, EDGE = 0.341;
/** 젖은 자국을 담는 넓이(칸)와 한 칸의 점 수. */
const LAND: [number, number] = [MAP.w, MAP.h], DOTS = 8;
const SURFACE = `uniform float uTime;
uniform vec2 uAt;
uniform vec4 uRip[${RIPPLES}];
uniform vec3 uSun, uTint;
uniform sampler2D uField, uHigh, uDamp;
uniform vec2 uLand, uFrom;
uniform vec3 uRound[8];
uniform int uCount;
uniform float uShore;
varying vec2 vAt;
${NOISE}
// 연못의 물가까지의 거리 (sim/pond.ts와 같은 모양). p.y는 화면의 위쪽이다
float edge(vec2 p) {
  if (uCount == 0) return 9.0;
  float s = 0.0;
  for (int i = 0; i < 8; i++) if (i < uCount) s += exp(-(length(uRound[i].xy - vec2(p.x, -p.y)) - uRound[i].z) / 0.55);
  return -0.55 * log(max(s, 1e-9));
}
// 물이 지나가거나 마른 자리의 젖은 흙. 가장자리는 점점이 옅어진다
vec4 damp(vec2 p) {
  vec2 d = texture2D(uDamp, (vec2(p.x, -p.y) - uFrom) / vec2(${LAND[0]}.0, ${LAND[1]}.0)).rg;
  float n = noise(p * 9.0) * 0.5 + noise(p * 21.0) * 0.5, w = step(0.12 + n * 0.45, d.r) * (0.12 + 0.2 * d.r), o = step(0.12 + n * 0.45, d.g) * (0.16 + 0.26 * d.g);
  return o > w ? vec4(0.10, 0.07, 0.05, o) : vec4(0.08, 0.10, 0.07, w);
}
float high(vec2 p) {
  float h = (noise(p * 3.4 + vec2(uTime * 0.5, uTime * 0.32)) + noise(p * 5.2 - vec2(uTime * 0.42, -uTime * 0.6)) * 0.6) * 0.055;
  for (int i = 0; i < ${RIPPLES}; i++) {
    float t = uRip[i].z, d = length(p - uRip[i].xy) - t * 1.5;
    if (t < 2.5) h += sin(d * 24.0) * exp(-d * d * 26.0) * exp(-t * 3.0) * uRip[i].w * 0.03;
  }
  return h;
}
void main() {
  vec2 p = (floor(vAt * 32.0) + 0.5) / 32.0;
  // 높은 땅에 고인 것은 턱 너머 허공에 그리지 않는다
  if (uLand.x > 0.0 && texture2D(uHigh, (vec2(p.x, -p.y) - uFrom) / uLand).r < 0.5) discard;
  vec4 f = texture2D(uField, (p - uAt) / ${SPAN.toFixed(1)} + 0.5);
  vec4 soaked = damp(p);
  // 연못에 든 물은 연못이 된다. 젖은 흙의 자국도 물 위에는 없다
  float shore = edge(p);
  if (shore < -0.16) soaked = vec4(0.0);
  if (uShore > 0.5) f.r *= smoothstep(-0.34, -0.12, shore);
  if (f.r + f.g + f.b < 0.2) { if (soaked.a < 0.01) discard; gl_FragColor = soaked; return; }
  float ruffle = (noise(p * 2.3 + 7.0) - 0.5) * 0.13 + 0.012 * sin(uTime * 1.7 + p.x * 3.0 + p.y * 2.0);
  // 기름은 물 위에 뜬다
  float oil = step(${EDGE}, f.g + ruffle), v = mix(f.r + f.b, f.g, oil) + ruffle, in_ = (v - ${EDGE}) / 1.35;
  if (in_ < 0.0) { gl_FragColor = in_ > -0.05 ? vec4(0.08, 0.10, 0.07, max(0.3, soaked.a)) : soaked; if (gl_FragColor.a < 0.01) discard; return; }
  float e = 0.03, h = high(p);
  vec2 g = vec2(high(p + vec2(e, 0.0)) - h, high(p + vec2(0.0, e)) - h) / e;
  vec3 n = normalize(vec3(-g, 1.0));
  // 얇은 데는 바닥이 비치고, 두껍게 고인 데만 푸르다
  float deep = smoothstep(0.05, 0.85, in_);
  vec3 c = mix(vec3(0.24, 0.58, 0.72), vec3(0.07, 0.38, 0.68), deep);
  float al = mix(0.42, 0.74, deep);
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
  // 얼음은 물과 또렷이 갈리는 판이다. 제 무게가 넘는 자리만 또렷이 갈라 그리고, 아래쪽 가장자리에 두께를 보인다
  float solid = (f.b + ruffle - ${EDGE}) / 1.35, below = (texture2D(uField, (p + vec2(0.0, -0.07) - uAt) / ${SPAN.toFixed(1)} + 0.5).b + ruffle - ${EDGE}) / 1.35;
  bool frozen = solid > 0.0 && f.b > f.g;
  if (frozen) {
    float crack = abs(noise(p * 2.6) - 0.5) + abs(noise(p * 6.0 + 4.0) - 0.5) * 0.3;
    vec3 ice = mix(vec3(0.42, 0.76, 0.96), vec3(0.56, 0.86, 1.0), step(0.58, noise(p * 4.0 + 3.0)));
    ice = mix(ice, vec3(0.86, 0.97, 1.0), step(crack, 0.035));
    c = ice * (0.9 + 0.1 * smoothstep(0.0, 0.35, solid));
    c = mix(c, vec3(1.0), step(solid, 0.045) * 0.75);
    if (below < 0.0) c = vec3(0.20, 0.50, 0.74);
    al = 0.95;
    // 위로 퍼진 물은 얇은 막으로 비친다
    float film = smoothstep(0.12, 0.7, f.r);
    c = mix(c, mix(vec3(0.30, 0.64, 0.80), vec3(0.88, 0.97, 1.0), step(0.62, sky)), film * 0.5);
    c = mix(c, vec3(1.0), shine * film);
  }
  // 볼록한 가장자리: 해를 보는 쪽만 가늘게 빛나고 맞은쪽은 어둡다
  float rim = frozen ? 0.0 : 1.0 - step(0.06, in_), k2 = 0.06;
  vec2 to = vec2(1.0, 0.0) * k2;
  vec4 fx = texture2D(uField, (p + to.xy - uAt) / ${SPAN.toFixed(1)} + 0.5), fy = texture2D(uField, (p + to.yx - uAt) / ${SPAN.toFixed(1)} + 0.5);
  vec2 slope = vec2(fx.r + fx.g + fx.b - f.r - f.g - f.b, fy.r + fy.g + fy.b - f.r - f.g - f.b);
  float facing = dot(-slope / max(length(slope), 0.001), normalize(vec2(-0.45, 0.9)));
  c = mix(c, oil > 0.5 ? vec3(0.55, 0.38, 0.18) : vec3(0.80, 0.94, 0.98), rim * step(0.25, facing) * 0.75);
  c = mix(c, vec3(0.05, 0.16, 0.2), rim * step(facing, -0.3) * 0.4);
  c *= uTint;
  gl_FragColor = vec4(c, max(max(al, shine * 0.95), rim * step(0.25, facing) * 0.7));
  #include <colorspace_fragment>
}`;
export class Pools {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private field = new THREE.WebGLRenderTarget(GRID, GRID, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  /** 앞 장의 무게 판을 이어받아 천천히 따라가게 한 것. 그래서 두 물이 만날 때 목이 툭 붙지 않고 스미듯 이어진다. */
  private soft = [0, 1].map(() => new THREE.WebGLRenderTarget(GRID, GRID, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
  private flip = 0;
  private from = new THREE.Vector2(NaN, NaN);
  private linger = 0;
  private melt = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uNew: { value: null }, uOld: { value: null }, uMove: { value: new THREE.Vector2() }, uRate: { value: new THREE.Vector2(1, 1) } },
    vertexShader: "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D uNew, uOld; uniform vec2 uMove, uRate; varying vec2 vAt;
      void main() {
        vec2 at = vAt + uMove;
        vec4 a = texture2D(uNew, vAt), b = at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0 ? a : texture2D(uOld, at);
        gl_FragColor = b + (a - b) * mix(vec4(uRate.y), vec4(uRate.x), step(b, a));
      }`,
  }));
  private lab = new THREE.Scene();
  private blobs: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private stage = new THREE.Scene();
  private eye = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0, 2);
  private next = 0;
  private marks = new Uint8Array(LAND[0] * DOTS * LAND[1] * DOTS * 2);
  private damp = new THREE.DataTexture(this.marks, LAND[0] * DOTS, LAND[1] * DOTS, THREE.RGFormat);
  private wait = 0;
  private beat = 0;
  /** 젖은 자국이 남아 있는가. */
  private moist = false;
  /** 덩이마다 화면에서의 크기. 쏟아지면 빠르게 퍼지고, 마를 때는 줄어든다. */
  private shown = new Map<number, number>();
  /** 덩이마다 언 정도 (0..1). 얼 때는 가운데서 번져 나가고, 녹을 때는 가장자리부터 줄어든다. */
  private iced = new Map<number, number>();
  /** y는 물이 놓이는 땅의 높이, high는 높은 땅의 지도(칸마다 하나). 낮은 땅이면 주지 않는다. */
  constructor(readonly y = 0, high?: { w: number; h: number; at: (x: number, z: number) => boolean }, pond: { x: number; z: number; r: number }[] = []) {
    const map = new THREE.DataTexture(Uint8Array.from({ length: (high?.w ?? 1) * (high?.h ?? 1) }, (_, i) => (high?.at((i % high.w) + 0.5, Math.floor(i / high.w) + 0.5) ? 255 : 0)), high?.w ?? 1, high?.h ?? 1, THREE.RedFormat);
    map.needsUpdate = true;
    this.damp.magFilter = this.damp.minFilter = THREE.LinearFilter;
    this.damp.needsUpdate = true;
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
    this.melt.frustumCulled = false, this.lab.add(this.melt);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN), new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = vec2(w.x, -w.z); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: SURFACE, transparent: true, depthWrite: false,
      uniforms: { uFrom: FROM, uShore: { value: 1 }, uCount: { value: Math.min(8, pond.length) }, uRound: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector3(pond[i]?.x ?? 0, pond[i]?.z ?? 0, pond[i]?.r ?? 0)) }, uTime: { value: 0 }, uAt: { value: new THREE.Vector2() }, uField: { value: this.field.texture }, uHigh: { value: map }, uDamp: { value: this.damp }, uLand: { value: new THREE.Vector2(high?.w ?? 0, high?.h ?? 0) }, uSun: { value: SUN }, uTint: TINT, uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0)) } },
    }));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false;
  }
  /** 젖은 자국: 고인 데마다 찍고, 물은 1분쯤, 기름은 한참에 걸쳐 바랜다. */
  private soak(list: Puddle[], dt: number): void {
    if ((this.wait -= dt) > 0 || dt <= 0) return;
    this.wait = 0.125;
    const w = LAND[0] * DOTS, h = LAND[1] * DOTS, m = this.marks, slow = this.beat++ % 4 === 0 ? 1 : 0, fade = this.beat % 5 < 2;
    const here = list.filter((q) => Math.abs((q.y ?? 0) - this.y) < 0.5 && !(q.ice! > 0));
    if (!this.moist && !here.length) return;
    let left = here.length > 0;
    if (this.moist) for (let i = 0; i < m.length; i += 2) {
      if (!m[i] && !m[i + 1]) continue;
      // 바래지 않는 박자에도 자국은 남아 있다. 바랜 것만 세면 자국 전체가 꺼졌다 켜지며 깜빡인다
      left = true;
      if (m[i] && fade) m[i] -= 1;
      if (m[i + 1] && slow) m[i + 1] -= 1;
    }
    for (const o of here) {
      const q = { x: o.x - FROM.value.x, z: o.z - FROM.value.y, r: o.r, id: o.id, liquid: o.liquid }, r = (this.shown.get(q.id) ?? q.r) * 0.95, k = q.liquid === "oil" ? 1 : 0;
      for (let z = Math.max(0, Math.floor((q.z - r) * DOTS)); z <= Math.min(h - 1, (q.z + r) * DOTS); z++) for (let x = Math.max(0, Math.floor((q.x - r) * DOTS)); x <= Math.min(w - 1, (q.x + r) * DOTS); x++)
        if (Math.hypot((x + 0.5) / DOTS - q.x, (z + 0.5) / DOTS - q.z) < r) m[(z * w + x) * 2 + k] = 200;
    }
    this.moist = left;
    this.damp.needsUpdate = true;
  }
  /** 방울이 떨어진 자리를 적신다. */
  dab(x: number, z: number, r: number, oil: boolean): void {
    (x -= FROM.value.x), (z -= FROM.value.y);
    const w = LAND[0] * DOTS, h = LAND[1] * DOTS;
    for (let j = Math.floor((z - r) * DOTS); j <= (z + r) * DOTS; j++) for (let i = Math.floor((x - r) * DOTS); i <= (x + r) * DOTS; i++) if (i >= 0 && j >= 0 && i < w && j < h) { const k = (j * w + i) * 2 + (oil ? 1 : 0); this.marks[k] = Math.max(this.marks[k], 150); }
    this.moist = true;
  }
  clear(): void {
    this.shown.clear(), this.iced.clear(), this.from.set(NaN, NaN);
    this.marks.fill(0);
    this.damp.needsUpdate = true;
    this.moist = false;
  }
  /** 높은 땅의 지도를 바꾼다 (지역이 바뀔 때). 없으면 높은 땅이 없는 것이다. */
  terrain(high: { w: number; h: number; at: (x: number, z: number) => boolean } | null): void {
    const { w, h, at } = high ?? { w: 1, h: 1, at: () => false }, u = this.mesh.material.uniforms, map = new THREE.DataTexture(Uint8Array.from({ length: w * h }, (_, i) => (at((i % w) + 0.5, Math.floor(i / w) + 0.5) ? 255 : 0)), w, h, THREE.RedFormat);
    (map.unpackAlignment = 1), (map.needsUpdate = true), u.uHigh.value.dispose(), (u.uHigh.value = map), u.uLand.value.set(w, h);
  }
  /** 연못이 얼지 않아 웅덩이의 물이 이어지는가. */
  set shore(on: boolean) { this.mesh.material.uniforms.uShore.value = on ? 1 : 0; }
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
    this.soak(list, dt);
    let n = 0;
    const live = new Set<number>();
    for (const q of list) {
      if (Math.abs((q.y ?? 0) - this.y) > 0.5) continue;
      live.add(q.id);
      const goal = q.r * (0.35 + 0.65 * Math.min(1, q.t / 8)), was = this.shown.get(q.id) ?? goal * 0.25, r = was + (goal - was) * Math.min(1, dt * 7);
      this.shown.set(q.id, r);
      const cold = this.iced.get(q.id) ?? 0, chill = cold + (Math.max(Math.min(1, (q.ice ?? 0) / 4), (q.cold ?? 0) * 0.92) - cold) * Math.min(1, dt * 6);
      this.iced.set(q.id, chill < 0.02 ? 0 : chill);
      if (n >= MOST - 1 || Math.abs(q.x - cx) > SPAN / 2 + r || Math.abs(q.z - cz) > SPAN / 2 + r) continue;
      const oil = q.liquid === "oil", v = Math.hypot(q.vx ?? 0, q.vz ?? 0), long = 1 + Math.min(0.35, v * 0.12);
      // 흐르는 쪽으로 조금 늘어난다
      o.position.set(q.x - cx, -(q.z - cz), -1);
      o.rotation.z = v > 0.1 ? Math.atan2(-(q.vz ?? 0), q.vx ?? 0) : 0;
      o.scale.set(r * WIDE * long, (r * WIDE) / long, 1);
      o.updateMatrix();
      this.blobs.setMatrixAt(n, o.matrix);
      rush.setX(n, Math.min(1, v / 3));
      // 다 언 덩이는 얼음만, 녹는 덩이는 물 위에 줄어드는 얼음을 얹는다. 얼면 조금 부푼다
      const ice = oil ? 0 : this.iced.get(q.id)!;
      if (ice < 0.97) kind.setXYZ(n++, oil ? 0 : 1, oil ? 1 : 0, 0);
      if (ice > 0) {
        // 어는 동안에는 맞닿은 얼음 쪽에서부터 번진다
        let near: Puddle | null = null, best = Infinity;
        if (!(q.ice! > 0)) for (const s of list) if (s.ice! > 0) { const d = Math.hypot(s.x - q.x, s.z - q.z); if (d < best) (best = d), (near = s); }
        const k = near ? ((1 - ice) * r * 0.75) / Math.max(best, 0.2) : 0;
        if (near) o.position.set(q.x - cx + (near.x - q.x) * k, -(q.z - cz + (near.z - q.z) * k), -1);
        o.scale.setScalar(r * WIDE * 1.05 * ice);
        o.updateMatrix();
        this.blobs.setMatrixAt(n, o.matrix);
        rush.setX(n, 0);
        kind.setXYZ(n++, 0, 0, 1);
      }
    }
    for (const id of this.shown.keys()) if (!live.has(id)) this.shown.delete(id), this.iced.delete(id);
    // 다 없어진 뒤에도 잠깐은 남은 물이 스러지는 것을 그린다
    this.linger = n > 0 ? 0.8 : Math.max(0, this.linger - dt);
    this.mesh.visible = this.linger > 0 || this.moist;
    if (!this.mesh.visible) return;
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
    const old = this.soft[this.flip], next = this.soft[(this.flip = 1 - this.flip)], m = this.melt.material.uniforms, first = Number.isNaN(this.from.x);
    (m.uNew.value = this.field.texture), (m.uOld.value = old.texture), m.uMove.value.set(first ? 9 : (cx - this.from.x) / SPAN, first ? 9 : -(cz - this.from.y) / SPAN), m.uRate.value.set(1 - Math.exp(-dt * 10), 1 - Math.exp(-dt * 6));
    this.from.set(cx, cz);
    renderer.setRenderTarget(next), renderer.render(this.lab, this.eye);
    u.uField.value = next.texture;
    renderer.setRenderTarget(was);
    renderer.setClearColor(color, alpha);
    renderer.shadowMap.autoUpdate = shadow;
  }
}
