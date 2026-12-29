// 짓기를 그린다: 울타리와 문과 담의 조각을 이웃에 맞춰 돌려 붙이고, 등불을 밝히고, 놓일 칸을 비춰 보인다.
import * as THREE from "three";
import type { Sprig } from "../render/plants";
import { SIDES, TILES } from "../sim/tiles";
import type { Body } from "../sim/world";

interface Look { pop: number; shake: number; sx: number; sz: number; char: number; swing: number }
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
export class Works {
  readonly group = new THREE.Group();
  private looks = new Map<number, Look>();
  private glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotlight(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 64);
  private grid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), 40);
  constructor() {
    this.grid.setColorAt(0, new THREE.Color());
    for (const m of [this.glow, this.grid]) (m.frustumCulled = false), (m.count = 0), (m.visible = false), this.group.add(m);
    (this.glow.renderOrder = 5), (this.grid.renderOrder = 6);
  }
  look(id: number): Look {
    let v = this.looks.get(id);
    if (!v) this.looks.set(id, (v = { pop: 1, shake: 0, sx: 0, sz: 0, char: 0, swing: -1 }));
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
  /** 이번 장에 그릴 조각들. night는 0..1이다. */
  sprigs(list: Body[], dt: number, night: number, out: Sprig[], burn: (b: Body) => number): void {
    const o = new THREE.Object3D();
    let lit = 0;
    for (const b of list) {
      if (b.gone > 0) continue;
      const v = this.look(b.id), name = b.fix!.name, tail = grain(b), l = b.fix!.blocks;
      v.pop = Math.min(1, v.pop + dt * 5), (v.shake = Math.max(0, v.shake - dt * 2.6));
      const k = burn(b);
      v.char = k > 0 ? Math.min(1, k * 1.6) : Math.max(0, v.char - dt / 14);
      const up = Math.max(0, v.pop), size = up * (1.7 - 0.7 * up), q = Math.sin((1 - v.shake) * 26) * v.shake ** 2 * 0.09;
      const piece = (model: string, turn: number, x = b.x, z = b.z) => out.push({ model: model + tail, x, z, turn, size, tx: v.sx * q, tz: -v.sz * q, lift: 0, char: v.char, gone: 0 });
      if (name === "gate") {
        const side = b.turn === 1, to = b.open ? 1 : 0;
        v.swing = v.swing < 0 ? to : v.swing + (to - v.swing) * Math.min(1, dt * 9);
        const turn = side ? -Math.PI / 2 : 0, ox = side ? 0 : -0.37, oz = side ? -0.37 : 0;
        piece("bed-gatepost", turn), piece("bed-gateleaf", turn + v.swing * 1.5, b.x + ox, b.z + oz);
        continue;
      }
      piece(`bed-${name}`, 0);
      if (TILES[name].arm) SIDES.forEach((_, i) => !l[i + 1].off && piece(`bed-${name}arm`, TURN[i]));
      if (name === "lamp" && night > 0.05 && lit < 64) {
        o.position.set(b.x + LANTERN[0], 0.02 + lit * 1e-4, b.z), o.scale.setScalar(6.4), o.updateMatrix();
        this.glow.setMatrixAt(lit++, o.matrix);
      }
    }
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
