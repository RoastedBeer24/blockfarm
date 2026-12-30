// 머리 모양의 틈을 찾는다: 머리통의 살갗에 점을 찍고, 보는 쪽으로 선을 뻗어 머리카락에 가리는지 본다.
// 양옆이 머리카락에 가렸는데 그 사이만 좁고 길게 보이면 틈이다. 이마에 드리운 가닥 사이처럼 넓은 것은 세지 않는다. 30초쯤 걸린다.
//   npx tsx tools/hair-check.ts [뒷머리 이름들] [앞머리 이름들] [옆머리 이름들]     적지 않으면 모든 조합이다
import { bangs, hairs, locks } from "../src/art/model/human/hair";
import type { BoxDef, ModelDef } from "../src/art/model/types";
import { BARE } from "../src/looks";

const N = 18, D = Math.PI / 180, STEP = 0.2;
type V = [number, number, number];
/** 블록 하나: 돌리기 전으로 되돌리는 셈과 두 모서리. */
interface Solid { box: BoxDef; sx: number; cx: number; sy: number; cy: number; sz: number; cz: number; p: V }
const solid = (box: BoxDef): Solid => {
  const [x, y, z] = box.rot ?? [0, 0, 0], p = (box.pivot ?? box.from.map((v, i) => (v + box.to[i]) / 2)) as V;
  return { box, p, sx: Math.sin(-x * D), cx: Math.cos(x * D), sy: Math.sin(-y * D), cy: Math.cos(y * D), sz: Math.sin(-z * D), cz: Math.cos(z * D) };
};
/** 한 축만 돌므로 차례는 상관없다. */
const back = (s: Solid, v: V, at: boolean): V => {
  let [x, y, z] = at ? [v[0] - s.p[0], v[1] - s.p[1], v[2] - s.p[2]] : v;
  [y, z] = [y * s.cx - z * s.sx, y * s.sx + z * s.cx], [x, z] = [x * s.cy + z * s.sy, -x * s.sy + z * s.cy], [x, y] = [x * s.cz - y * s.sz, x * s.sz + y * s.cz];
  return at ? [x + s.p[0], y + s.p[1], z + s.p[2]] : [x, y, z];
};
const hit = (s: Solid, o: V, d: V): boolean => {
  let lo = 1e-3, hi = 60;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < s.box.from[i] || o[i] > s.box.to[i]) return false; continue; }
    const a = (s.box.from[i] - o[i]) / d[i], b = (s.box.to[i] - o[i]) / d[i];
    (lo = Math.max(lo, Math.min(a, b))), (hi = Math.min(hi, Math.max(a, b)));
    if (lo > hi) return false;
  }
  return true;
};
/** 머리통의 네 면을 왼쪽 뒤에서 앞을 지나 오른쪽 뒤로 펼친 자리. u는 둘레를 따라간 길이다. */
const RIM: [V, V, V][] = [[[-5.51, 0, 4.6], [0, 0, -1], [-1, 0, 0]], [[-5.5, 0, -5.01], [1, 0, 0], [0, 0, -1]], [[5.51, 0, -5], [0, 0, 1], [1, 0, 0]], [[5.5, 0, 4.61], [-1, 0, 0], [0, 0, 1]]], LONG = [9.6, 11, 9.6, 11];
const VIEWS = [[-20, 0], [20, 0], [-35, 8], [35, 8], [-60, 10], [60, 10], [-90, 10], [90, 10], [-130, 15], [130, 15], [180, 15], [0, 45], [45, 45], [-45, 45], [135, 45], [-135, 45], [180, 45]];
interface Slit { view: number[]; u: number; wide: number; tall: number }
export function slits(models: ModelDef[]): Slit[] {
  const loose = models.some((m) => /^bang-(thin|strands|lock|back|split|rise|curly|cross|spiky|pony)$/.test(m.name));
  const all = models.flatMap((m) => m.boxes).filter((b) => !/^skin/.test(b.name)).map(solid), out: Slit[] = [];
  for (const [yaw, pitch] of VIEWS) {
    const d: V = [Math.sin(yaw * D) * Math.cos(pitch * D), Math.sin(pitch * D), -Math.cos(yaw * D) * Math.cos(pitch * D)], turned = all.map((s) => back(s, d, false));
    // 보이는 면만 이어 붙인다
    const cols: { o: V; at: number }[] = [];
    let u = 0;
    RIM.forEach(([a, e, n], f) => { const face = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0.12; for (let k = STEP / 2; k < LONG[f]; k += STEP) face && cols.push({ o: [a[0] + e[0] * k, 0, a[2] + e[2] * k], at: u + k }); u += LONG[f]; });
    const rows: boolean[][] = [];
    for (let y = N + 3.2; y < N + 9.6; y += 0.4) rows.push(cols.map(({ o }) => { const p: V = [o[0], y, o[2]]; return !all.some((s, i) => hit(s, back(s, p, true), turned[i])); }));
    // 세로로 이어지는 좁은 구멍을 모은다
    let open = new Map<number, { n: number; wide: number }>();
    for (const row of rows.concat([cols.map(() => false)])) {
      const next = new Map<number, { n: number; wide: number }>();
      for (let i = 0; i < row.length; i++) if (row[i]) {
        let j = i; while (j < row.length && row[j]) j++;
        const wide = (j - i) * STEP, mid = cols[(i + j) >> 1].at, front = mid > 9.6 + 1.2 && mid < 9.6 + 9.8;
        // 성기게 드리운 앞머리는 가닥 사이로 이마가 보이는 것이 맞다
        if (mid > 9.7 && mid < 20.5 && loose) { i = j; continue; }
        // 짧은 머리에서 드러난 귀의 둘레도 틈이 아니다
        const z = mid < 9.6 ? 4.6 - mid : mid > 20.6 ? mid - 25.6 : 9;
        if (z > -2.2 && z < 3.4 && rows.indexOf(row) < 8 && row !== rows[0] && (z > -9)) { i = j; continue; }
        if (i > 0 && j < row.length && wide < (front ? 0.65 : 1.7)) {
          const near = [...open].find(([k]) => Math.abs(k - mid) < 0.7);
          next.set(mid, { n: (near?.[1].n ?? 0) + 1, wide: Math.max(near?.[1].wide ?? 0, wide) }), near && open.delete(near[0]);
        }
        i = j;
      }
      for (const [k, v] of open) if (v.n * 0.4 >= (pitch > 40 ? 2 : 1.6)) out.push({ view: [yaw, pitch], u: +k.toFixed(1), wide: +v.wide.toFixed(1), tall: +(v.n * 0.4).toFixed(1) });
      open = next;
    }
  }
  return out;
}
const pick = (list: ModelDef[], arg?: string) => (arg && arg !== "all" ? list.filter((m) => arg.split(",").includes(m.name.replace(/^\w+-/, ""))) : list);
/** 눈으로 보고 괜찮다고 한 것: 가르마 아래로 이마가 조금 보인다. */
const FINE = new Set(["hair-swept bang-part"]);
const [h, b, l] = process.argv.slice(2), bad: [string, number, string][] = [];
let n = 0;
for (const hair of pick(hairs, h).filter((m) => !BARE.has(m.name))) for (const bang of pick(bangs, b)) for (const lock of l ? pick(locks, l) : [null]) {
  const got = slits([hair, bang, ...(lock ? [lock] : [])]);
  n++;
  if (got.length && !FINE.has(`${hair.name} ${bang.name}`)) got.sort((x, y) => y.tall - x.tall), bad.push([[hair.name, bang.name, lock?.name].filter(Boolean).join(" "), got.reduce((a, q) => a + q.tall, 0), got.slice(0, 3).map((q) => `${q.view} 자리${q.u} 폭${q.wide} 길이${q.tall}`).join(" | ")]);
}
bad.sort((x, y) => y[1] - x[1]);
const by = (i: number) => { const m = new Map<string, number>(); for (const [k] of bad) m.set(k.split(" ")[i], (m.get(k.split(" ")[i]) ?? 0) + 1); return [...m].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", "); };
for (const q of bad.slice(0, 14)) console.log(q[0], q[1].toFixed(1), q[2]);
if (bad.length) console.log("뒷머리마다:", by(0)), console.log("앞머리마다:", by(1));
console.log(`${n}가지 가운데 틈이 있는 것 ${bad.length}`);
process.exit(bad.length ? 1 : 0);
