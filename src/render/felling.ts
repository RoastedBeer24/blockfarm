// 쓰러지는 나무: 밑동은 제자리에 남고, 그 위의 줄기와 잎이 친 쪽으로 넘어간다.
// 처음에는 버티다가 제 무게로 점점 빨라지고, 가지가 땅에 닿아 한 번 튄 뒤 누워 있다가 통나무로 나뉜다. 때는 계산(FALL)과 같다.
import * as THREE from "three";
import { FALL } from "../sim/stuff";
import { Actor } from "./actor";

/** 누웠을 때의 각도. 가지가 받쳐 줄기가 땅에 완전히 붙지는 않는다. */
const REST = 1.3, CUT = FALL.stump, SPEED = 3.1;
interface Falling { actor: Actor; at: THREE.Vector3; axis: THREE.Vector3; dir: THREE.Vector3; turn: number; size: number; t: number }
export class Felling {
  readonly group = new THREE.Group();
  private pool = new Map<string, Actor[]>();
  private live: (Falling & { name: string })[] = [];
  async load(names: string[]): Promise<void> {
    await Promise.all(names.flatMap((n) => [0, 1].map(async () => this.free(n, await this.make(n)))));
  }
  private free(name: string, a: Actor): void {
    a.group.visible = false;
    this.pool.set(name, [...(this.pool.get(name) ?? []), a]);
  }
  private async make(name: string): Promise<Actor> {
    const a = new Actor();
    const burnt = name.endsWith("!"), bare = burnt || name.endsWith("~");
    await a.wear([name.replace(/[!~]$/, "")]);
    this.group.add(a.group);
    // 밑동 아래는 잘린 자리로 모은다. 뿌리가 함께 뽑혀 올라오지 않는다
    a.group.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const p = g?.attributes.position as THREE.BufferAttribute | undefined;
      if (!p) return;
      // 숯이 된 나무는 잎이 없다. 밑동보다 높이 떠 있는 블록(꼭짓점 스물넷씩)을 접어 없앤다
      if (bare) for (let q = 0; q + 24 <= p.count; q += 24) {
        let low = Infinity;
        for (let i = q; i < q + 24; i++) low = Math.min(low, p.getY(i));
        // 가지는 잎과 달리 가늘다. 남겨 둔다
        let thin = Infinity;
        for (let i = q + 1; i < q + 4; i++) thin = Math.min(thin, Math.hypot(p.getX(i) - p.getX(q), p.getY(i) - p.getY(q), p.getZ(i) - p.getZ(q)));
        if (low > 0.72 && thin > 0.3) for (let i = q; i < q + 24; i++) p.setXYZ(i, 0, CUT, 0);
      }
      for (let i = 0; i < p.count; i++) if (p.getY(i) < CUT) p.setY(i, CUT), p.setX(i, Math.max(-0.19, Math.min(0.19, p.getX(i)))), p.setZ(i, Math.max(-0.19, Math.min(0.19, p.getZ(i))));
      p.needsUpdate = true;
    });
    if (burnt) a.soot(0.95);
    return a;
  }
  start(name: string, x: number, y: number, z: number, turn: number, size: number, dx: number, dz: number): void {
    const actor = this.pool.get(name)?.pop();
    if (!actor) return;
    actor.group.visible = true;
    this.live.push({ name, actor, at: new THREE.Vector3(x, y, z), dir: new THREE.Vector3(dx, 0, dz), axis: new THREE.Vector3(dz, 0, -dx).normalize(), turn, size, t: 0 });
  }
  clear(): void {
    for (const f of this.live) this.free(f.name, f.actor);
    this.live = [];
  }
  /** 넘어가는 동안 잎이 흩날릴 자리를 알려 준다. */
  update(dt: number, shed: (x: number, y: number, z: number, burnt: boolean) => void): void {
    const q = new THREE.Quaternion(), own = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), off = new THREE.Vector3();
    this.live = this.live.filter((f) => {
      f.t += dt;
      const end = FALL.down + FALL.lie, k = Math.min(1, f.t / FALL.down), after = f.t - FALL.down;
      if (f.t >= end) return this.free(f.name, f.actor), false;
      // 거꾸로 선 막대가 넘어가는 곡선: 끝으로 갈수록 빨라진다. 처음에는 삐걱거리며 떤다
      let a = (REST * (Math.cosh(SPEED * k * 1.35) - 1)) / (Math.cosh(SPEED * 1.35) - 1);
      if (k < 0.45) a += Math.sin(f.t * 34) * 0.012 * (1 - k / 0.45);
      if (after > 0) a -= Math.abs(Math.sin(after * 10)) * 0.11 * Math.exp(-after * 6);
      // 많이 기울면 줄기 끝이 밑동에서 미끄러져 땅으로 내려온다
      const s = Math.max(0, Math.min(1, (a - 0.75) / 0.5)), slide = s * s * (3 - 2 * s), g = f.actor.group;
      // 마지막에는 잠깐에 작아지며 통나무에게 자리를 내준다
      const last = Math.max(0, 1 - (end - f.t) / 0.16), size = f.size * (1 - last * 0.75);
      q.setFromAxisAngle(f.axis, a).multiply(own.setFromAxisAngle(up, f.turn));
      g.quaternion.copy(q);
      g.scale.setScalar(size);
      // 잘린 자리가 축이다
      off.set(0, -CUT * size, 0).applyQuaternion(q);
      g.position.copy(f.at).addScaledVector(f.dir, slide * 0.42).add(off);
      g.position.y += CUT * f.size - slide * (CUT * f.size - 0.26);
      f.actor.update(dt);
      if (after < 0 && k > 0.35) {
        const h = 1.6 + ((f.t * 977) % 1) * 1.6, w = ((f.t * 631) % 1) - 0.5;
        if (Math.floor(f.t * 20) !== Math.floor((f.t - dt) * 20)) shed(f.at.x + f.dir.x * Math.sin(a) * h - f.dir.z * w * 1.6, Math.cos(a) * h + 0.6, f.at.z + f.dir.z * Math.sin(a) * h + f.dir.x * w * 1.6, f.name.endsWith("!"));
      }
      return true;
    });
  }
}
