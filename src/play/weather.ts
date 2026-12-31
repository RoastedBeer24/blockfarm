// 하늘에서 내리는 것: 빗줄기, 눈송이, 날리는 잎, 번개. 자리는 셰이더가 시간으로 셈하므로 수가 많아도 가볍다.
import { SHEDS } from "../sim/shed";
import * as THREE from "three";
import type { World } from "../sim/world";
import { seasonOf } from "../sim/season";
import { TINT } from "./water";

const BOX = [30, 13, 30] as const;
/** 한 무리: 수, 한 알의 크기, 빠르기(x, y, z), 흔들림, 색. */
function flock(n: number, size: [number, number, number], vel: [number, number, number], wave: number, colors: string[], alpha: number, spin = 0) {
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(...size), seed = new Float32Array(n * 4), hue = new Float32Array(n * 3), c = new THREE.Color();
  g.index = b.index, g.setAttribute("position", b.attributes.position), g.setAttribute("normal", b.attributes.normal);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random();
    c.set(colors[i % colors.length]).toArray(hue, i * 3);
  }
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)), g.setAttribute("aHue", new THREE.InstancedBufferAttribute(hue, 3));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAt: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3(...vel) }, uOn: { value: 0 }, uTint: TINT, uDry: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: `attribute vec4 aSeed; attribute vec3 aHue; uniform float uTime, uOn; uniform vec3 uAt, uVel; uniform vec4 uDry; varying vec3 vHue; varying float vFade;
      void main() {
        vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(", ")}), run = uVel * uTime * (0.85 + 0.3 * aSeed.w);
        run.x += sin(uTime * 1.3 + aSeed.w * 40.0) * ${wave.toFixed(2)}; run.z += cos(uTime * 1.1 + aSeed.w * 31.0) * ${wave.toFixed(2)};
        vec3 at = mod(aSeed.xyz * box + run - uAt, box) - box * 0.5;
        vec3 q = position;
        ${spin ? `float a = uTime * ${spin.toFixed(1)} * (0.6 + aSeed.w) + aSeed.x * 6.28; q.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xy; q.yz = mat2(cos(a * 0.7), -sin(a * 0.7), sin(a * 0.7), cos(a * 0.7)) * q.yz;` : `vec3 d = normalize(uVel); q += vec3(d.x, 0.0, d.z) * (-q.y / max(-d.y, 0.2)) * step(${size[0].toFixed(3)} * 3.0, ${size[1].toFixed(3)});`}
        vec4 w = vec4(at + uAt + vec3(0.0, box.y * 0.5 - 0.2, 0.0) + q, 1.0);
        vHue = aHue; vFade = step(aSeed.w, uOn) * step(0.0, w.y);
        // 지붕이 걷힌 건물 안에는 내리지 않는다
        if (w.y < 2.6 && abs(w.x - uDry.x) < uDry.z && abs(w.z - uDry.y) < uDry.w) vFade = 0.0;
        gl_Position = projectionMatrix * viewMatrix * w;
        // 카메라 바로 앞의 것은 커다랗게 보여 가린다
        if (vFade < 0.5 || (projectionMatrix * viewMatrix * vec4(at + uAt + vec3(0.0, box.y * 0.5 - 0.2, 0.0), 1.0)).w < 9.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform vec3 uTint; varying vec3 vHue; void main() { gl_FragColor = vec4(vHue * (0.35 + 0.65 * uTint), ${alpha.toFixed(2)});\n#include <colorspace_fragment>\n}`,
  }));
  m.frustumCulled = false, m.renderOrder = 20, m.visible = false;
  return m;
}
export class Weather {
  readonly group = new THREE.Group();
  private rain = flock(900, [0.022, 0.62, 0.022], [3.2, -17, 1.9], 0, ["#cfe6f5", "#a9cfe8"], 0.5);
  private splash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#dff1fb", transparent: true, opacity: 0.55, depthWrite: false }), 90);
  private snow = flock(750, [0.075, 0.075, 0.075], [0.7, -1.5, 0.4], 0.5, ["#ffffff", "#eef5fc"], 0.95);
  private storm = flock(1500, [0.045, 0.15, 0.045], [9.5, -4.2, 5.6], 0.4, ["#ffffff", "#e6eff8"], 0.95);
  private leaves = flock(44, [0.16, 0.02, 0.12], [1.5, -0.8, 0.9], 0.8, ["#ee7d3a", "#f6c044", "#d9553f", "#c98a34"], 1, 2.4);
  private gale = flock(70, [0.14, 0.02, 0.1], [9, -0.9, 5.2], 0.9, ["#8cc653", "#d8bf6a", "#a5d177"], 1, 5);
  private drops: { x: number; z: number; t: number }[] = Array.from({ length: 90 }, () => ({ x: 0, z: 0, t: 9 }));
  private bolts: { g: THREE.Group; t: number }[] = [];
  /** 번쩍이는 정도 (0..1), 하늘이 흐린 정도, 눈보라의 짙기. */
  flash = 0; cloud = 0; white = 0;
  constructor() {
    this.splash.frustumCulled = false, this.splash.renderOrder = 5;
    this.group.add(this.rain, this.splash, this.snow, this.storm, this.leaves, this.gale);
  }
  clear(): void {
    for (const b of this.bolts) this.group.remove(b.g);
    (this.bolts = []), (this.flash = this.cloud = this.white = 0);
    for (const d of this.drops) d.t = 9;
  }
  /** 번개 한 줄기: 하늘에서 꺾이며 내려온다. */
  bolt(x: number, z: number, y: number, strong: boolean): void {
    const g = new THREE.Group(), core = new THREE.MeshBasicMaterial({ color: "#fffbe0" }), halo = new THREE.MeshBasicMaterial({ color: "#9fc4ff", transparent: true, opacity: 0.5, depthWrite: false });
    const line = (from: THREE.Vector3, to: THREE.Vector3, w: number) => {
      for (const [m, k] of [[halo, 2.6], [core, 1]] as const) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w * k, w * k, from.distanceTo(to)), m);
        b.position.copy(from).lerp(to, 0.5), b.lookAt(to), b.renderOrder = 21, g.add(b);
      }
    };
    let at = new THREE.Vector3(x + 1.5, 15, z - 1.5);
    for (let i = 1; i <= 7; i++) {
      const k = i / 7, to = new THREE.Vector3(x + (1 - k) * 1.5 + (i < 7 ? Math.sin(i * 2.7 + x) * 0.8 : 0), 15 + (y - 15) * k, z - (1 - k) * 1.5 + (i < 7 ? Math.cos(i * 3.1 + z) * 0.8 : 0));
      line(at, to, strong ? 0.15 : 0.09);
      if (i % 2 === 0 && i < 6) line(to, to.clone().add(new THREE.Vector3(Math.sin(i * 5) * 1.7, -1.6, Math.cos(i * 4) * 1.4)), 0.05);
      at = to;
    }
    this.group.add(g), this.bolts.push({ g, t: 0 });
  }
  /** x, z는 화면의 가운데. dt가 0이면 멎어 있다. */
  draw(w: World, dt: number, x: number, z: number, land: (x: number, z: number) => number): void {
    const rain = w.force("rain", "storm"), snow = w.force("snow"), wild = w.force("blizzard"), wind = w.force("wind"), fall = w.seasons && seasonOf(w.day) === 2 ? 0.55 : 0, ease = Math.min(1, dt * 1.2);
    this.cloud += (Math.max(rain * (w.today().kind === "storm" ? 1 : 0.75), snow * 0.5, wild * 0.8) - this.cloud) * ease;
    this.white += (wild - this.white) * ease;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    const home = w.sheds.length ? w.housed(w.me.x, w.me.z, 0.05) : undefined, q = home && SHEDS[home.fix!.name], side = home && (home.turn ?? 0) % 2 === 1;
    for (const [m, on] of [[this.rain, rain], [this.snow, snow], [this.storm, wild], [this.leaves, wild ? 0 : fall], [this.gale, wind]] as const) {
      const u = m.material.uniforms;
      m.visible = on > 0.01, u.uOn.value = on, u.uTime.value += dt, u.uAt.value.set(x, 0, z), home ? u.uDry.value.set(home.x, home.z, (side ? q!.d : q!.w) / 2 + 0.1, (side ? q!.w : q!.d) / 2 + 0.1) : u.uDry.value.set(0, 0, 0, 0);
    }
    // 땅에 튀는 빗방울
    const o = new THREE.Object3D();
    this.splash.visible = rain > 0.05;
    if (this.splash.visible) {
      this.drops.forEach((d, i) => {
        if ((d.t += dt * 4.5) > 1) (d.t = d.t > 2 ? Math.random() : 0), (d.x = x + (Math.random() - 0.5) * 22), (d.z = z + (Math.random() - 0.5) * 20);
        o.position.set(d.x, land(d.x, d.z) + 0.03, d.z), o.scale.setScalar(i / 90 < rain ? (0.05 + d.t * 0.16) * (d.t < 0.8 ? 1 : 0.4) : 0), o.updateMatrix();
        this.splash.setMatrixAt(i, o.matrix);
      });
      this.splash.instanceMatrix.needsUpdate = true;
    }
    this.bolts = this.bolts.filter((b) => ((b.g.visible = Math.floor(b.t * 26) % 4 !== 2), (b.t += dt) < 0.34 || (this.group.remove(b.g), b.g.traverse((m) => (m as THREE.Mesh).geometry?.dispose()), false)));
  }
}
