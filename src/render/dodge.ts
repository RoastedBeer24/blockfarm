// 손과 손에 든 것이 제 머리와 몸통을 뚫지 않게 한다. 동작을 다 돌린 뒤, 들어간 만큼만 어깨와 손목을 돌려 비켜 간다.
// 동작마다 따로 고치지 않는 까닭: 동작에서 동작으로 섞이는 사이에도, 나중에 만들 동작에서도 같은 규칙이 지켜져야 한다.

import * as THREE from "three";

const U = 1 / 16;
/** 비켜 갈 상자: 뼈에서 본 가운데와 반쪽 크기. 손의 굵기는 따로 더한다. */
interface Block { bone: string; mid: THREE.Vector3; half: THREE.Vector3 }
const block = (bone: string, a: [number, number, number], b: [number, number, number]): Block => ({
  bone, mid: new THREE.Vector3(...a).add(new THREE.Vector3(...b)).multiplyScalar(U / 2), half: new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).multiplyScalar(U / 2),
});
export const HEAD = block("head", [-5.5, 0.6, -5], [5.5, 10, 4.6]), TRUNK = block("body", [-3.3, 0, -2], [3.3, 7.8, 2]);
/** 오른 허벅지. 도구만 비켜 간다 (손은 늘 그 곁에 늘어뜨린다). */
const THIGH = block("legR", [-1.3, -4.7, -1.35], [1.4, 0, 1.35]), THIGH_L = block("legL", [-1.4, -4.7, -1.35], [1.3, 0, 1.35]);
/** 팔뚝에서 재는 두 점(손과 손목)의 높이와 굵기. */
const HAND: [number, number][] = [[-4, 1.1], [-2, 0.9]], CUFF = 1.15;

const at = new THREE.Vector3(), to = new THREE.Vector3(), base = new THREE.Vector3(), q = new THREE.Vector3(), m = new THREE.Matrix4(), spare = new THREE.Vector3(), turn = new THREE.Quaternion(), up = new THREE.Quaternion();
/**
 * 상자 속의 점을 밖으로 내보낼 자리. 상자의 속심에서 그 점을 지나 곧게 나간다. 가까운 면으로 내보내면 한가운데를 지날 때 면이 바뀌며 튄다.
 * side는 속심을 반대쪽으로 옮겨 제 팔이 있는 쪽으로 나가게 한다. 들어간 깊이를 돌려주고, 밖이면 0.
 */
function exit(b: Block, inv: THREE.Matrix4, world: THREE.Matrix4, fat: number, side: number, p: THREE.Vector3, out: THREE.Vector3): number {
  q.copy(p).applyMatrix4(inv).sub(b.mid);
  const h = [b.half.x + fat, b.half.y + fat, b.half.z + fat], deep = Math.min(h[0] - Math.abs(q.x), h[1] - Math.abs(q.y), h[2] - Math.abs(q.z));
  if (deep <= 0) return 0;
  const cx = -side * b.half.x, dx = q.x - cx, k = Math.min(dx ? (Math.sign(dx) * h[0] - cx) / dx : 99, q.y ? h[1] / Math.abs(q.y) : 99, q.z ? h[2] / Math.abs(q.z) : 99);
  out.set(cx + dx * k, q.y * k, q.z * k).add(b.mid).applyMatrix4(world);
  return deep;
}
/** 뼈를 돌려 from에 있던 점을 to 쪽으로 보낸다. */
function swing(bone: THREE.Object3D, from: THREE.Vector3, goal: THREE.Vector3): void {
  base.setFromMatrixPosition(bone.matrixWorld);
  from.sub(base).normalize(), goal.sub(base).normalize();
  turn.setFromUnitVectors(from, goal);
  // 세계에서 돌린 것을 부모 뼈에서 본 것으로 옮긴다
  up.setFromRotationMatrix(m.extractRotation(bone.parent!.matrixWorld));
  bone.quaternion.premultiply(up.clone().invert().multiply(turn).multiply(up));
  bone.updateMatrixWorld(true);
}
/** 든 것에서 잴 점: 자루를 따라 토막마다 가장 바깥의 것. 쥔 자리는 뺀다 (held 뼈에서 본 자리). */
export function outline(geos: THREE.BufferGeometry[], hold: THREE.Vector3, wide = false): THREE.Vector3[] {
  const bins = new Map<string, THREE.Vector3>();
  for (const g of geos) {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(a, i).sub(hold);
      if (!wide && Math.abs(v.z) < 2.4 * U) continue;
      const key = `${Math.round(v.z / U / 2)} ${v.y > 0}`, old = bins.get(key);
      if (!old || Math.abs(v.y) > Math.abs(old.y)) bins.set(key, wide ? v : v.setX(0));
    }
  }
  return [...bins.values()];
}
/** sleeve0은 팔뚝의 굵기의 반 (모델 단위). keep은 돌리기 전에 뼈의 각도를 적어 둔다 (다음 장에서 되돌린다). */
export function dodge(root: THREE.Object3D, bones: Map<string, THREE.Bone>, tool: THREE.Vector3[], spare2: THREE.Vector3[], sleeve0: number, keep: (b: THREE.Bone) => void): void {
  const head = bones.get("head"), trunk = bones.get("body");
  if (!head || !trunk) return;
  root.updateMatrixWorld(true);
  const blocks = ([[HEAD, head], [TRUNK, trunk]] as const).map(([b, o]) => [b, o.matrixWorld.clone().invert(), o.matrixWorld] as const);
  for (const [side, a, f] of [[1, "armR", "foreR"], [-1, "armL", "foreL"]] as const) {
    const arm = bones.get(a), fore = bones.get(f);
    if (!arm || !fore) continue;
    for (let n = 0; n < 12; n++) {
      let worst = 0.004, from: [number, number] | null = null;
      for (const [y, thin] of HAND) for (const [b, inv, w] of blocks) {
        // 소매가 넓은 옷은 그만큼 더 비켜 간다
        const r = thin + Math.max(0, Math.min(1.2, sleeve0 - CUFF)), body = 0.2 + Math.max(0, Math.min(0.8, sleeve0 - CUFF));
        const d = exit(b, inv, w, (b === HEAD ? r : body) * U, side, at.set(0, y * U, 0).applyMatrix4(fore.matrixWorld), spare);
        if (d > worst) (worst = d), (from = [y, r]), exit(b, inv, w, (b === HEAD ? r : body) * U, side, at, to);
      }
      if (!from) break;
      if (!n) keep(arm);
      swing(arm, at.set(0, from[0] * U, 0).applyMatrix4(fore.matrixWorld), to);
    }
  }
  // 오른손의 무기와 왼손의 방패나 활
  for (const [name, f, l, pts, side] of [["held", "foreR", "legR", tool, 1], ["off", "foreL", "legL", spare2, -1]] as const) {
    const held = bones.get(name), fore = bones.get(f);
    if (!held || !fore || !pts.length || held.scale.x < 0.1) continue;
    const leg = bones.get(l), around = leg ? [...blocks, [side > 0 ? THIGH : THIGH_L, leg.matrixWorld.clone().invert(), leg.matrixWorld] as const] : blocks;
    const sleeve = new THREE.Matrix4().copy(fore.matrixWorld).invert(), s = new THREE.Vector3();
    for (let n = 0; n < 12; n++) {
      let worst = 0.004, from: THREE.Vector3 | null = null;
      for (const p of pts) {
        at.copy(p).applyMatrix4(held.matrixWorld);
        // 제 팔 속에 묻힌 자루 끝은 보이지 않는다
        s.copy(at).applyMatrix4(sleeve);
        if (Math.abs(s.x) < 1.25 * U && Math.abs(s.z) < 1.25 * U && s.y > -5 * U) continue;
        for (const [b, inv, w] of around) {
          const d = exit(b, inv, w, 0.3 * U, side, at, spare);
          if (d > worst) (worst = d), (from = p), exit(b, inv, w, 0.3 * U, side, at, to);
        }
      }
      if (!from) break;
      if (!n) keep(held);
      swing(held, at.copy(from).applyMatrix4(held.matrixWorld), to);
    }
  }
}
