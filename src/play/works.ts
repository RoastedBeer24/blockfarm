// 짓기를 그린다: 울타리와 문과 담의 조각을 이웃에 맞춰 돌려 붙이고, 등불을 밝히고, 놓일 칸을 비춰 보인다.
import * as THREE from "three";
import type { Sprig } from "../render/plants";
import { SIDES, TILES } from "../sim/tiles";
import { faceOf, outOf, SHEDS } from "../sim/shed";
import { FEEDER } from "../sim/poultry";
import { RACK, TANK } from "../sim/stock";
import { BIN } from "../sim/manure";
import { TROUGH } from "../sim/channel";
import type { Body } from "../sim/world";
import { TINT } from "./water";

interface Look { pop: number; shake: number; sx: number; sz: number; char: number; swing: number; work: number; turn: number; /** 지붕과 앞벽이 걷힌 정도. */ bare: number }
const grain = (b: Body): string => (b.wood && b.wood !== "oak" ? `-${b.wood}` : "");
/** 등불의 자리 (기둥에서 옆으로, 높이). */
export const LANTERN: [number, number] = [0.375, 1.16];
/** 가로대는 북, 동, 남, 서로 뻗는다. */
const TURN = SIDES.map(([dx, dz]) => Math.atan2(-dz, dx));
const spotlight = (): THREE.DataTexture => {
  const n = 48, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // 세 단으로 끊긴 빛의 자리
    const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2), k = Math.max(0, 1 - r), a = r < 0.34 ? 0.42 : r < 0.66 ? 0.25 : r < 0.97 ? 0.12 : 0;
    d.set([255, 196, 110, Math.round(255 * a * (0.8 + 0.2 * k))], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(d, n, n);
  (t.colorSpace = THREE.SRGBColorSpace), (t.magFilter = THREE.NearestFilter), (t.needsUpdate = true);
  return t;
};
/** 외양간에 헌 짚이 쌓이는 자리. */
const HEAPS: [number, number][] = [[0, 0.5], [-0.5, -0.75], [0.7, -0.5], [0.15, 1.55], [-2.2, -1], [2.5, -0.95]];
export class Works {
  readonly group = new THREE.Group();
  private looks = new Map<number, Look>();
  private glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotlight(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 64);
  private grid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), 40);
  /** 홈통에 담긴 물: 칸마다 가운데와 팔. */
  private water = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uTint: TINT },
    vertexShader: "attribute float aKind; varying float vKind; varying vec2 vAt; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vAt = w.xz; vKind = aKind; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float uTime; uniform vec3 uTint; varying float vKind; varying vec2 vAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = floor(vAt * 32.0) / 32.0;
        float still = step(1.5, vKind), n = noise(p * 3.0 + uTime * 0.5 * (1.0 - still)) * 0.6 + noise(p * 7.0 - uTime * 0.7 * (1.0 - still)) * 0.4;
        vec3 c = mix(vec3(0.12, 0.40, 0.62), vec3(0.34, 0.68, 0.84), floor(n * 5.0) / 5.0) + step(0.74, n) * vec3(0.3, 0.26, 0.2);
        if (vKind > 0.5 && vKind < 1.5) c = mix(vec3(0.14, 0.09, 0.05), vec3(0.42, 0.27, 0.10), floor(n * 5.0) / 5.0);
        if (vKind > 1.5) c = mix(vec3(0.50, 0.74, 0.90), vec3(0.80, 0.93, 1.0), step(0.5, n));
        gl_FragColor = vec4(c * uTint, vKind > 0.5 ? 0.95 : 0.86);
        #include <colorspace_fragment>
      }`,
  }), 2400);
  private kinds = new THREE.InstancedBufferAttribute(new Float32Array(2400), 1);
  constructor() {
    this.water.geometry.setAttribute("aKind", this.kinds);
    (this.water.frustumCulled = false), (this.water.renderOrder = 4), (this.water.visible = false), this.group.add(this.water);
    this.grid.setColorAt(0, new THREE.Color());
    for (const m of [this.glow, this.grid]) (m.frustumCulled = false), (m.count = 0), (m.visible = false), this.group.add(m);
    (this.glow.renderOrder = 5), (this.grid.renderOrder = 6);
  }
  look(id: number): Look {
    let v = this.looks.get(id);
    if (!v) this.looks.set(id, (v = { pop: 1, shake: 0, sx: 0, sz: 0, char: 0, swing: -1, work: 0, turn: 0, bare: 0 }));
    return v;
  }
  clear(): void {
    this.looks.clear();
  }
  /** 막 놓였다. 줄로 놓으면 차례로 솟는다. */
  laid(b: Body, nth: number): void {
    Object.assign(this.look(b.id), { pop: -nth * 0.35, shake: 0, char: 0, swing: -1 });
  }
  hit(b: Body, x: number, z: number): void {
    const l = Math.hypot(b.x - x, b.z - z) || 1;
    Object.assign(this.look(b.id), { shake: 1, sx: (b.x - x) / l, sz: (b.z - z) / l });
  }
  /** 펌프를 한 번 저었다. */
  pumped(b: Body): void {
    this.look(b.id).work = 1;
  }
  /** 이번 장에 그릴 조각들. night는 0..1이고, spin은 물레방아가 도는가다. */
  sprigs(list: Body[], dt: number, night: number, out: Sprig[], burn: (b: Body) => number, spin: boolean, day: number, eye: { inside: Body | undefined; yaw: number }): void {
    const o = new THREE.Object3D();
    let lit = 0, wet = 0;
    (this.water.material as THREE.ShaderMaterial).uniforms.uTime.value += dt;
    const pool = (x: number, z: number, y: number, w: number, d: number, kind: number) => {
      if (wet >= 2400) return;
      o.position.set(x, y, z), o.scale.set(w, 1, d), o.updateMatrix(), this.water.setMatrixAt(wet, o.matrix), this.kinds.setX(wet++, kind), o.scale.setScalar(1);
    };
    for (const b of list) {
      if (b.gone > 0) continue;
      const v = this.look(b.id), name = b.fix!.name, tail = grain(b), l = b.fix!.blocks;
      v.pop = Math.min(1, v.pop + dt * 5), (v.shake = Math.max(0, v.shake - dt * 2.6));
      const k = burn(b);
      v.char = k > 0 ? Math.min(1, k * 1.6) : Math.max(0, v.char - dt / 14);
      const up = Math.max(0, v.pop), size = up * (1.7 - 0.7 * up), q = Math.sin((1 - v.shake) * 26) * v.shake ** 2 * 0.09;
      const piece = (model: string, turn: number, x = b.x, z = b.z, lift = 0, tx = 0, tz = 0) => out.push({ model: model + tail, x, z, turn, size, tx: v.sx * q + tx, tz: -v.sz * q + tz, lift: lift * size, char: v.char, gone: 0 });
      if (name in SHEDS) {
        // 안에 들어선 사람이 보면 지붕과 카메라 쪽 벽이 걷힌다
        const turn = faceOf(b.turn ?? 0), q0 = SHEDS[name], in0 = eye.inside === b;
        v.bare += ((in0 ? 1 : 0) - v.bare) * Math.min(1, dt * 7), v.bare < 0.01 && (v.bare = 0), v.bare > 0.99 && (v.bare = 1);
        const part = (model: string, gone: number) => { if (gone >= 1) return; piece(model, turn), (out[out.length - 1].gone = gone); };
        part(`bed-${name}`, 0), part(`bed-${name}roof`, v.bare);
        for (const [k, a] of [["s", 0], ["e", Math.PI / 2], ["n", Math.PI], ["w", -Math.PI / 2]] as const) part(`bed-${name}wall-${k}`, Math.cos(turn + a - eye.yaw) > 0.15 ? v.bare : 0);
        // 남은 모이와 둥지의 계란
        if (b.feed) part(`bed-${name}feed`, 0), (out[out.length - 1].lift = 0.03 + 0.1 * Math.min(1, b.feed / (q0.nests ? FEEDER : RACK)));
        // 외양간: 물통의 물과 얼음, 쌓인 헌 짚
        if (b.water! > 0.5) part(`bed-${name}${b.frozen ? "ice" : "water"}`, 0), (out[out.length - 1].lift = 0.3 * Math.min(1, b.water! / TANK));
        for (let i = 0; i < Math.min(HEAPS.length, Math.ceil((b.dung ?? 0) / 2)); i++) piece(`bed-${name}muck`, turn + i * 1.3, ...outOf(b, ...HEAPS[i]));
        b.nests?.forEach((n, i) => n.eggs.forEach((_, j) => { const [u, w, y] = q0.nests![i], a = j * 1.571 + 0.6 + i, [ex, ez] = outOf(b, u + Math.cos(a) * 0.1, w + Math.sin(a) * 0.08); piece("bed-egg", turn + a, ex, ez, y); }));
        const to = b.open ? 1 : 0, [hx, hz] = outOf(b, q0.door[0] - q0.door[1] + 0.01, q0.d / 2 - 0.15);
        v.swing = v.swing < 0 ? to : v.swing + (to - v.swing) * Math.min(1, dt * 8);
        piece(`bed-${name}leaf`, turn - v.swing * 1.75, hx, hz);
        if (q0.pair) piece(`bed-${name}leaf`, turn + Math.PI + v.swing * 1.75, ...outOf(b, q0.door[0] + q0.door[1] - 0.01, q0.d / 2 - 0.15));
        continue;
      }
      if (name === "gate") {
        const side = b.turn === 1, to = b.open ? 1 : 0;
        v.swing = v.swing < 0 ? to : v.swing + (to - v.swing) * Math.min(1, dt * 9);
        const turn = side ? -Math.PI / 2 : 0, ox = side ? 0 : -0.37, oz = side ? -0.37 : 0;
        piece("bed-gatepost", turn), piece("bed-gateleaf", turn + v.swing * 1.5, b.x + ox, b.z + oz);
        continue;
      }
      if (name === "trough" || name === "sluice") {
        const on = SIDES.map((_, i) => !l[i + 1].off), f = b.fill!, kind = b.state.ice! > 0 ? 2 : f.liquid === "oil" ? 1 : 0, y = 0.112 + 0.115 * Math.min(1, f.kg / TROUGH), to = b.open ? 1 : 0, ends = on.filter(Boolean).length;
        piece("bed-trough", 0);
        SIDES.forEach((_, i) => piece(on[i] || (name === "sluice" && b.open && ends === 1 && on[(i + 2) % 4]) ? "bed-trougharm" : "bed-troughend", TURN[i]));
        if (name === "sluice") {
          v.swing = v.swing < 0 ? to : v.swing + (to - v.swing) * Math.min(1, dt * 9);
          const turn = on[1] || on[3] || !ends ? 0 : Math.PI / 2;
          piece("bed-sluiceframe", turn), piece("bed-sluicedoor", turn, b.x, b.z, v.swing * 0.2);
        }
        if (f.kg > 0.03 && v.pop >= 1) {
          pool(b.x, b.z, y, 0.32, 0.32, kind);
          SIDES.forEach(([dx, dz], i) => on[i] && pool(b.x + dx * 0.33, b.z + dz * 0.33, y, dx ? 0.34 : 0.29, dz ? 0.34 : 0.29, kind));
        }
        continue;
      }
      if (name === "pump" || name === "wheel") {
        // 이어진 홈통 쪽을 본다
        const i = SIDES.findIndex(([dx, dz]) => list.some((c) => c.gone <= 0 && c.x === b.x + dx && c.z === b.z + dz && (c.fix!.name === "trough" || c.fix!.name === "sluice"))), [dx, dz] = SIDES[i < 0 ? 2 : i], turn = Math.atan2(dx, dz), c = Math.cos(turn), n = Math.sin(turn);
        piece(`bed-${name}`, turn);
        if (name === "pump") {
          v.work = Math.max(0, v.work - dt * 1.6);
          const a = -0.35 + Math.sin(v.work * Math.PI) * 0.8;
          piece("bed-pumphandle", turn, b.x, b.z, 0.93, a * n, a * c);
        } else {
          v.turn += (spin && burn(b) <= 0 ? 1 : 0) * dt * 1.1;
          piece("bed-wheelrim", turn, b.x, b.z, 0.5875, -v.turn * c, v.turn * n);
        }
        continue;
      }
      if (name === "mulch") {
        // 칸마다 돌려 깔아 같은 무늬가 이어지지 않게 한다
        const r = Math.abs(Math.floor(b.x) * 7 + Math.floor(b.z) * 13);
        piece("bed-mulch", ((r % 4) * Math.PI) / 2);
        continue;
      }
      if (name === "composter") {
        // 든 만큼 차오르고, 다 된 것이 있으면 검은 흙이 보인다
        const q = b.brew ?? [], n = q.reduce((a, v) => a + v[0], 0), done = q.some((v) => v[1] <= day);
        piece("bed-composter", 0);
        if (n) piece(done ? "bed-binsoil" : "bed-binheap", 0, b.x, b.z, 0.06 + 0.42 * Math.min(1, n / BIN));
        continue;
      }
      piece(`bed-${name}`, 0);
      if (TILES[name].arm) SIDES.forEach((_, i) => !l[i + 1].off && piece(`bed-${name}arm`, TURN[i]));
      if (name === "lamp" && night > 0.05 && lit < 64) {
        o.position.set(b.x + LANTERN[0], 0.02 + lit * 1e-4, b.z), o.scale.setScalar(6.4), o.updateMatrix();
        this.glow.setMatrixAt(lit++, o.matrix);
      }
    }
    (this.water.count = wet), (this.water.visible = wet > 0), (this.water.instanceMatrix.needsUpdate = this.kinds.needsUpdate = true);
    (this.glow.count = lit), (this.glow.visible = lit > 0), (this.glow.instanceMatrix.needsUpdate = true);
    (this.glow.material as THREE.MeshBasicMaterial).opacity = Math.min(1, night * 1.1);
  }
  /** 놓일 칸들. 되는 칸은 초록, 막힌 칸은 붉게 보인다. */
  preview(cells: { x: number; z: number; ok: boolean }[]): void {
    const o = new THREE.Object3D();
    cells.slice(0, 40).forEach((c, i) => {
      o.position.set(c.x, 0.05, c.z), o.updateMatrix();
      this.grid.setMatrixAt(i, o.matrix), this.grid.setColorAt(i, new THREE.Color(c.ok ? "#a8f08a" : "#ff6a5e"));
    });
    (this.grid.count = Math.min(40, cells.length)), (this.grid.visible = cells.length > 0), (this.grid.instanceMatrix.needsUpdate = true);
    if (this.grid.instanceColor) this.grid.instanceColor.needsUpdate = true;
  }
}
