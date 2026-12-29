// 깜빡임 막기: 같은 쪽을 보는 두 면이 같은 자리에 겹치면 그릴 때마다 앞뒤가 바뀌어 깜빡인다.
// 모델을 뽑기 전에 그런 면을 모두 찾아, 나중에 적은 블록의 그 면만 아주 조금 바깥으로 민다.
// 함께 입을 수 있는 부품끼리도 견준다. 옷을 새로 만들어도 손으로 맞출 필요가 없다.

import type { BoxDef, ModelDef, V3 } from "./types";

/** 떼어 놓는 간격과, 겹쳤다고 보는 간격 (단위). */
const STEP = 0.03, NEAR = 0.025;
interface Face { n: V3; d: number; p: V3[] }
type Solid = { faces: Face[]; box: BoxDef };

function turn(v: V3, rot: V3): V3 {
  let [x, y, z] = v;
  const [a, b, c] = rot.map((d) => (d * Math.PI) / 180);
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  return [x, y, z];
}
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function facesOf(b: BoxDef): Face[] {
  const lo = b.from.map((v, k) => v - (b.grow?.lo[k] ?? 0)) as V3, hi = b.to.map((v, k) => v + (b.grow?.hi[k] ?? 0)) as V3, rot = b.rot ?? [0, 0, 0], o = b.pivot ?? (b.from.map((v, k) => (v + b.to[k]) / 2) as V3);
  const place = (q: V3): V3 => {
    const w = turn([q[0] - o[0], q[1] - o[1], q[2] - o[2]], rot as V3);
    return [w[0] + o[0], w[1] + o[1], w[2] + o[2]];
  };
  return [0, 1, 2].flatMap((k) => [lo, hi].map((side, s) => {
    const i = (k + 1) % 3, j = (k + 2) % 3, n: V3 = [0, 0, 0];
    n[k] = s ? 1 : -1;
    const p = ([[0, 0], [1, 0], [1, 1], [0, 1]] as const).map(([a, c]) => {
      const q: V3 = [0, 0, 0];
      q[k] = side[k], q[i] = a ? hi[i] : lo[i], q[j] = c ? hi[j] : lo[j];
      return place(q);
    }), m = turn(n, rot as V3);
    return { n: m, d: dot(m, p[0]), p };
  }));
}
/** 같은 평면에 놓인 두 네모가 겹치는가 (모서리만 닿은 것은 빼고). */
function overlap(a: Face, b: Face): boolean {
  for (const [q, r] of [[a, b], [b, a]]) for (const i of [0, 1]) {
    const e = [0, 1, 2].map((k) => q.p[i + 1][k] - q.p[i][k]) as V3, l = Math.hypot(...e), u = e.map((v) => v / l) as V3;
    const s = q.p.map((v) => dot(v, u)), t = r.p.map((v) => dot(v, u));
    if (Math.min(Math.max(...s), Math.max(...t)) - Math.max(Math.min(...s), Math.min(...t)) < 0.12) return false;
  }
  return true;
}
const clash = (f: Face, b: Face[]) => b.some((g) => dot(f.n, g.n) > 0.9997 && Math.abs(f.d - g.d) < NEAR && overlap(f, g));
/** 표정 판끼리는 함께 보이지 않는다. */
const apart = (a: BoxDef, b: BoxDef) => a.bone.startsWith("face") && b.bone.startsWith("face") && a.bone !== b.bone;

/** 블록들을 떼어 놓는다. others는 함께 입을 수 있는, 이미 자리 잡은 부품의 블록. */
export function settle(def: ModelDef, others: Solid[] = [], thin = false): Solid[] {
  const done: Solid[] = [];
  for (const box of def.boxes) {
    const near = [...others, ...done].filter((o) => !apart(box, o.box));
    box.grow = { lo: [0, 0, 0], hi: [0, 0, 0] };
    // thin이면 안쪽 빈자리도 찾는다 (+1, -1, +2, -2 …). 함께 입을 것이 많은 칸은 바깥으로만 밀면 부풀어 오른다
    const tries = [0, 0, 0, 0, 0, 0];
    // 한 면을 밀면 옆면이 넓어져 새로 겹칠 수 있으므로, 모두 떨어질 때까지 돈다
    for (let round = 0; ; round++) {
      if (round > 240) throw new Error(`${def.name}/${box.name}: 겹친 면을 떼어 놓을 자리가 없다`);
      const bad = facesOf(box).findIndex((f) => near.some((o) => clash(f, o.faces)));
      if (bad < 0) break;
      const k = ++tries[bad];
      box.grow[bad % 2 ? "hi" : "lo"][bad >> 1] = thin ? Math.ceil(k / 2) * STEP * (k % 2 ? 1 : -1) : k * STEP;
    }
    done.push({ faces: facesOf(box), box });
  }
  return done;
}
/** 겹쳐 입는 순서대로 칸을 받아, 다른 칸의 모든 부품과 겹치지 않게 한다. */
export function settleSlots(slots: ModelDef[][], thin: (m: ModelDef) => boolean = () => false): void {
  const worn: Solid[] = [];
  for (const items of slots) worn.push(...items.flatMap((m) => settle(m, worn, thin(m))));
}
