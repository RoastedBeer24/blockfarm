// 목장의 저절로 닫히는 울타리 문: 두 짝이 다가선 사람의 반대쪽으로 열렸다가 천천히 닫힌다. 열렸는가는 계산(World.sway)이 정한다.
import * as THREE from "three";
import { Actor } from "../render/actor";
import type { Swing } from "../sim/types";

export class Pens {
  readonly group = new THREE.Group();
  private leaves: { pair: Actor[]; at: number; open: boolean }[];
  constructor(list: Swing[]) {
    this.leaves = list.map((s) => {
      // 양쪽 끝이 돌쩌귀다. 한 짝은 돌려 세운다
      const pair = [0, 1].map((k) => { const a = new Actor(); a.group.position.set(s.x - 1 + k * 2, 0, s.z), void a.wear([`ranch-gate-${k}`]), this.group.add(a.group); return a; });
      return { pair, at: 0, open: false };
    });
    this.group.visible = false;
  }
  draw(dt: number, list: Swing[], creak: (x: number, z: number, open: boolean) => void): void {
    this.leaves.forEach((q, i) => {
      const s = list[i];
      if (!s) return;
      if (q.open !== s.open) (q.open = s.open), creak(s.x, s.z, s.open);
      q.at += ((s.open ? 1 : 0) - q.at) * Math.min(1, dt * (s.open ? 9 : 4.5));
      q.pair.forEach((a, k) => ((a.group.rotation.y = (k ? 1 : -1) * s.out * q.at * 1.5), a.update(dt)));
    });
  }
}
