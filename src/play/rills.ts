// 표면을 타고 흐르는 물줄기: 물방울이 물건에 부딪히면 튀고, 남은 물은 윗면을 따라 가장자리로 갔다가 옆면을 타고 흘러내려 땅에 스민다.
// 양과 웅덩이는 계산(sim/soak.ts, liquid.ts)이 맡고, 여기서는 눈에 보이는 길만 그린다. 모양은 부딪히는 데 쓰는 블록을 그대로 쓴다.
import * as THREE from "three";
import { over, pushOut } from "../sim/shape";
import type { Body, World } from "../sim/world";

/** 물이 닿는 모양 하나. 살아 있는 것은 튀기만 하고 흐르지 않는다. */
interface Shape { p: [number, number][] | null; x: number; z: number; r: number; lo: number; hi: number; soft: boolean; cx: number; cz: number }
interface Rill { x: number; y: number; z: number; a: number; v: number; side: boolean; t: number; w: number; oil: boolean; lag: number; px: number; py: number; pz: number }
interface Trace { x: number; y: number; z: number; x1: number; y1: number; z1: number; t: number; w: number; oil: boolean }
const RILLS = 130, TRACES = 900, LIFE = 1.5, NEAR = 5;
const HEAD = new THREE.Color("#a6dcf5"), TAIL = new THREE.Color("#7fc3e6"), OIL = new THREE.Color("#6b4218"), OIL2 = new THREE.Color("#3a220c");
const NONE = new Set(["grass", "torch", "campfire", "bush", "bit", "dummy"]);

export class Rills {
  readonly group = new THREE.Group();
  /** 물이 땅에 닿은 자리. */
  onGround: (x: number, y: number, z: number, oil: boolean) => void = () => {};
  /** 물건에 부딪혀 튄다. */
  onSplat: (x: number, y: number, z: number, nx: number, nz: number, oil: boolean) => void = () => {};
  private shapes: Shape[] = [];
  private rills: Rill[] = [];
  private traces: Trace[] = [];
  private wait = 0;
  private focus: [number, number][] = [];
  private mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: "#16384a", transparent: true, opacity: 0.7, depthWrite: false }), RILLS + TRACES);
  constructor() {
    (this.mesh.frustumCulled = false), (this.mesh.count = 0), (this.mesh.renderOrder = 3), this.group.add(this.mesh);
  }
  clear(): void { (this.rills = []), (this.traces = []), (this.shapes = []), (this.focus = []), (this.mesh.count = 0); }
  /** 이 둘레에서 물이 부딪힐 수 있다. 붓는 동안 장면마다 부른다. */
  watch(x: number, z: number): void { this.focus.length < 6 && !this.focus.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5) && this.focus.push([x, z]); }
  private gather(w: World): void {
    this.shapes = [];
    for (const b of w.bodies as Body[]) {
      if (b.gone > 0 || b.by || NONE.has(b.kind) || b.mat === "leaf" || !this.focus.some((q) => Math.hypot(b.x - q[0], b.z - q[1]) < NEAR + b.r)) continue;
      if (b.fix) for (const q of b.fix.blocks) q.off || this.shapes.push({ p: q.p, x: 0, z: 0, r: 0, lo: q.lo, hi: q.hi, soft: false, cx: b.x, cz: b.z });
      else this.shapes.push({ p: null, x: b.x, z: b.z, r: b.r * 0.96, lo: b.y, hi: b.y + b.h, soft: !!b.life, cx: b.x, cz: b.z });
    }
    for (const p of w.players) if (!p.bed) this.shapes.push({ p: null, x: p.x, z: p.z, r: 0.26, lo: p.y, hi: p.y + 1.7, soft: true, cx: p.x, cz: p.z });
  }
  private inside = (s: Shape, x: number, z: number): boolean => (s.p ? over(x, z, 0, s.p) : Math.hypot(x - s.x, z - s.z) < s.r);
  /** 그 자리에서 높이 y 아래로 가장 높은 윗면. 없으면 땅이다. */
  private top(x: number, z: number, y: number, land: number): [number, Shape | null] {
    let h = land, on: Shape | null = null;
    for (const s of this.shapes) if (!s.soft && s.hi > h && s.hi <= y + 0.06 && this.inside(s, x, z)) (h = s.hi), (on = s);
    return [h, on];
  }
  /** 물방울이 무엇에 부딪혔는가. 부딪혔으면 튀고, more의 확률로 물줄기가 된다. 이미 튄 방울(more가 0)은 사라질 뿐이다. */
  strike(x: number, y: number, z: number, vx: number, vy: number, vz: number, oil: boolean, more: number): boolean {
    for (const s of this.shapes) {
      if (y > s.hi || y < s.lo || !this.inside(s, x, z)) continue;
      const above = s.hi - y < Math.max(0.07, -vy * 0.035), l = Math.hypot(vx, vz) || 1;
      let nx = -vx / l, nz = -vz / l;
      if (!above) {
        if (s.p) { const q = pushOut(x, z, 0.012, s.p); if (q) { const d = Math.hypot(q[0], q[1]) || 1; (nx = q[0] / d), (nz = q[1] / d), (x += q[0]), (z += q[1]); } }
        else { const d = Math.hypot(x - s.x, z - s.z) || 1; (nx = (x - s.x) / d), (nz = (z - s.z) / d), (x = s.x + nx * (s.r + 0.012)), (z = s.z + nz * (s.r + 0.012)); }
      }
      if (more > 0) this.onSplat(x, above ? s.hi : y, z, above ? 0 : nx, above ? 0 : nz, oil);
      if (!s.soft && Math.random() < more) this.start(x, above ? s.hi : y, z, !above, s, oil);
      return true;
    }
    return false;
  }
  private start(x: number, y: number, z: number, side: boolean, s: Shape, oil: boolean): void {
    if (this.rills.length >= RILLS) this.rills.shift();
    const out = Math.atan2(z - s.cz, x - s.cx) + (Math.random() - 0.5) * 1.5;
    this.rills.push({ x, y, z, a: out, v: 0.25 + Math.random() * 0.3, side, t: 0, w: 0.022 + Math.random() * 0.022, oil, lag: side ? 0 : Math.random() * 0.18, px: x, py: y, pz: z });
  }
  /** 비: 둘레의 물건 위 아무 데서나 줄기가 생긴다. */
  rain(n: number, land: (x: number, z: number) => number): void {
    const list = this.shapes.filter((s) => !s.soft && s.hi < 2.5);
    for (let i = 0; i < n && list.length; i++) {
      const s = list[Math.floor(Math.random() * list.length)], k = Math.random(), at = s.p ? s.p[Math.floor(Math.random() * s.p.length)] : null, a = Math.random() * 6.28;
      const x = at ? s.cx + (at[0] - s.cx) * k * 0.95 : s.x + Math.cos(a) * s.r * k, z = at ? s.cz + (at[1] - s.cz) * k * 0.95 : s.z + Math.sin(a) * s.r * k, [h, on] = this.top(x, z, 2.5, land(x, z));
      if (on) this.start(x, h + 0.004, z, false, on, false);
    }
  }
  /** 윗면에 고였던 물이 그쪽 가장자리로 넘친다. */
  shed(b: Body, x: number, y: number, z: number, x1: number, z1: number, oil: boolean): void {
    this.watch(b.x, b.z);
    const a = Math.atan2(z1 - z, x1 - x);
    for (let i = 0; i < 4; i++) {
      if (this.rills.length >= RILLS) this.rills.shift();
      const back = 0.08 + Math.random() * b.r * 0.7, off = (Math.random() - 0.5) * b.r * 0.9, px = x - Math.cos(a) * back - Math.sin(a) * off, pz = z - Math.sin(a) * back + Math.cos(a) * off;
      this.rills.push({ x: px, y: y + 0.004, z: pz, a: a + (Math.random() - 0.5) * 2.4, v: 0.3, side: false, t: 0, w: 0.024 + Math.random() * 0.024, oil, lag: i * 0.09 + 0.12, px, py: y, pz });
    }
  }
  private trace(r: Rill): void {
    if (Math.hypot(r.x - r.px, r.y - r.py, r.z - r.pz) < 0.035) return;
    if (this.traces.length >= TRACES) this.traces.shift();
    this.traces.push({ x: r.px, y: r.py, z: r.pz, x1: r.x, y1: r.y, z1: r.z, t: 0, w: r.w, oil: r.oil });
    (r.px = r.x), (r.py = r.y), (r.pz = r.z);
  }
  draw(w: World, dt: number, land: (x: number, z: number) => number): void {
    if ((this.wait -= dt) <= 0 && (this.focus.length || this.shapes.length)) {
      this.wait = 0.12;
      for (const r of this.rills) this.watch(r.x, r.z);
      this.gather(w), (this.focus = []);
    }
    const slow = (r: Rill) => (r.oil ? 0.45 : 1);
    this.rills = this.rills.filter((r) => {
      if ((r.lag -= dt) > 0) return true;
      if ((r.t += dt) > 6) return false;
      const ground = land(r.x, r.z);
      if (r.side) {
        // 옆면: 맺혔다 미끄러지기를 되풀이하며 내려간다
        r.v = Math.min(1.7, r.v + dt * 3.2) * (Math.sin(r.t * 13 + r.w * 900) > 0.75 ? 0.5 : 1);
        const y = r.y - r.v * dt * slow(r), [h, on] = this.top(r.x, r.z, r.y, ground);
        if (y > h) return (r.y = y), this.trace(r), true;
        (r.y = h + 0.004), this.trace(r);
        if (!on) return this.onGround(r.x, ground, r.z, r.oil), false;
        return (r.side = false), (r.v = 0.4), true;
      }
      // 윗면: 가장자리로 구불구불 간다. 더 높은 데를 만나면 비켜 돈다
      r.a += (Math.sin(r.t * 7 + r.w * 700) * 2.2 + (Math.random() - 0.5) * 3) * dt, (r.v = Math.min(1.1, r.v + dt * 1.1));
      const d = r.v * dt * slow(r), x = r.x + Math.cos(r.a) * d, z = r.z + Math.sin(r.a) * d;
      if (this.shapes.some((s) => !s.soft && s.hi > r.y + 0.05 && s.lo < r.y + 0.04 && this.inside(s, x, z))) return (r.a += 0.9 * (r.w > 0.039 ? 1 : -1)), true;
      const [h] = this.top(x, z, r.y, land(x, z));
      (r.x = x), (r.z = z);
      if (h < r.y - 0.03) (r.x += Math.cos(r.a) * 0.012), (r.z += Math.sin(r.a) * 0.012), (r.side = true), (r.v = 0.25);
      else r.y = h + 0.004;
      return this.trace(r), true;
    });
    this.traces = this.traces.filter((q) => (q.t += dt) < LIFE);
    const o = new THREE.Object3D();
    let n = 0;
    for (const q of this.traces) {
      const l = Math.hypot(q.x1 - q.x, q.y1 - q.y, q.z1 - q.z), k = q.w * (1 - (q.t / LIFE) ** 2);
      o.position.set((q.x + q.x1) / 2, (q.y + q.y1) / 2, (q.z + q.z1) / 2), o.up.set(0, Math.abs(q.y1 - q.y) > l * 0.7 ? 0 : 1, Math.abs(q.y1 - q.y) > l * 0.7 ? 1 : 0), o.lookAt(q.x1, q.y1, q.z1), o.scale.set(k, k * 0.4, l * 0.98), o.updateMatrix();
      this.mesh.setMatrixAt(n, o.matrix), this.mesh.setColorAt(n++, q.oil ? OIL2 : TAIL);
    }
    o.up.set(0, 1, 0), o.rotation.set(0, 0, 0);
    for (const r of this.rills) {
      const k = r.w * 1.15;
      o.position.set(r.x, r.y + (r.side ? 0 : k * 0.3), r.z), o.scale.set(k, r.side ? k * 1.7 : k * 0.8, k), o.updateMatrix();
      this.mesh.setMatrixAt(n, o.matrix), this.mesh.setColorAt(n++, r.oil ? OIL : HEAD);
    }
    if (!n && !this.mesh.count) return;
    (this.mesh.count = n), (this.mesh.instanceMatrix.needsUpdate = true), this.mesh.instanceColor && (this.mesh.instanceColor.needsUpdate = true);
  }
}
