// 마을의 건물과 소품. 앞면은 +Z이고 16단위가 한 칸이다. 건물은 같은 틀(shell)에 지붕, 벽, 간판을 달리해 짓는다.
import { type Ramp, cel, cloth, flat, from, hash, mat, on, type Paint, pick, wood } from "./kit";
import type { ModelDef } from "./types";
import { C, type Hand, make, rock } from "./things";

export const T = {
  blue: from("#4f7fb8"), green: from("#4f9a6a"), violet: from("#7d62ad"), amber: from("#c98a3c"), slate: from("#6f7590"), white: from("#f3efe6"), sage: from("#cfdcc0"), sand: from("#e6cfa4"), brick: from("#b86a52"), dark: from("#4a3a40"), marble: from("#dcd9e2"), cream: from("#f7ecd4"),
};
export const plaster = (r: Ramp): Paint => (t) => pick(r, cel(t, { edge: false, low: 0 }) - (hash(Math.floor(t.x / 3 + t.z / 3), Math.floor(t.y / 1.5)) < 0.04 ? 0.25 : 0));
/** 벽돌처럼 쌓은 돌. */
export const block = (r: Ramp, w = 5.2, tall = 2.4): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v / tall), x = p.u + (row & 1) * (w / 2), id = Math.floor(x / w), m = ((x % w) + w) % w;
  if (p.n === 1) return r[3];
  return pick(r, 0.55 + (hash(id, row, t.nx) - 0.5) * 0.4 + (p.v % tall < 0.5 ? -0.35 : p.v % tall > tall - 0.5 ? 0.15 : 0) - (m < 0.5 ? 0.35 : 0));
};
export const tiles = (r: Ramp): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v / 5), x = p.u + (row & 1) * 4;
  if (p.n !== 1) return pick(r, 0.25);
  return pick(r, (t.ny > 0 ? 0.55 : 0.1) + (p.v % 5 < 0.6 ? -0.3 : p.v % 5 < 1.2 ? 0.2 : 0) - (x % 8 < 0.6 ? 0.25 : 0) + (hash(Math.floor(x / 8), row) < 0.16 ? 0.2 : 0));
};
const beam = wood(C.wood), pale = wood(C.pale), iron = mat(C.iron, { lift: 0.1 });

interface Shell { w: number; d: number; hi: number; roof: Ramp; wall?: Paint; base?: Paint; /** 드러난 나무 기둥이 있는가. */ timber?: boolean; /** 층을 나누는 높이. */ floor?: number; /** 용마루가 앞뒤로 뻗는가 (박공이 앞을 본다). */ front?: boolean; pitch?: number; chimney?: [number, number] }
/** 건물의 몸: 돌 바닥, 벽, 기둥, 박공, 기와지붕. 지붕 꼭대기의 높이를 준다. */
export function shell(h: Hand, o: Shell): number {
  const { w, d, hi } = o, wall = o.wall ?? plaster(C.plaster), a = o.pitch ?? 40, k = Math.tan((a * Math.PI) / 180), half = o.front ? w : d, top = hi + half * k, long = (half + 5) / Math.cos((a * Math.PI) / 180), tile = tiles(o.roof), end = o.front ? d : w;
  h.add("root", [-w - 2, 0, -d - 2], [w + 2, 5, d + 2], rock);
  h.add("root", [-w, 5, -d], [w, hi, d], wall);
  h.add("root", [-w - 0.8, 4, -d - 0.8], [w + 0.8, 11, d + 0.8], o.base ?? block(C.stone));
  if (o.timber !== false) {
    for (const x of [-w - 0.5, w - 3]) for (const z of [-d - 0.5, d - 3]) h.add("root", [x, 4.2, z], [x + 3.5, hi, z + 3.5], beam);
    h.add("root", [-w - 0.9, hi - 3, d - 0.4], [w + 0.9, hi + 0.1, d + 1], beam), h.add("root", [w - 0.4, hi - 3.1, -d], [w + 1, hi + 0.05, d - 0.5], beam);
    if (o.floor) h.add("root", [-w - 0.7, o.floor, d - 0.3], [w + 0.7, o.floor + 2.4, d + 0.8], beam), h.add("root", [w - 0.3, o.floor + 0.05, -d], [w + 0.8, o.floor + 2.35, d - 0.4], beam);
  }
  // 박공 안쪽을 채운다. 지붕 밑에 묻히게 계단으로 좁힌다
  for (let y = 0; y < half * k - 3; y += 3) { const s = half - 1.4 - y / k; if (s > 1) o.front ? h.add("root", [-s, hi + y, -d + 0.8], [s, hi + y + 3, d - 0.8], wall) : h.add("root", [-w + 0.8, hi + y, -s], [w - 0.8, hi + y + 3, s], wall); }
  if (o.front) {
    h.add("root", [-0.8, top - 1.5, -end - 5], [long, top + 2.5, end + 5], tile, [0, 0, -a], [0, top, 0]);
    h.add("root", [-long, top - 1.5, -end - 5], [0.8, top + 2.5, end + 5], tile, [0, 0, a], [0, top, 0]);
    h.add("root", [-3, top, -end - 6], [3, top + 4.4, end + 6], mat(o.roof, { lift: -0.15 }));
  } else {
    h.add("root", [-end - 5, top - 1.5, -0.8], [end + 5, top + 2.5, long], tile, [a, 0, 0], [0, top, 0]);
    h.add("root", [-end - 5, top - 1.5, -long], [end + 5, top + 2.5, 0.8], tile, [-a, 0, 0], [0, top, 0]);
    h.add("root", [-end - 6, top, -3], [end + 6, top + 4.4, 3], mat(o.roof, { lift: -0.15 }));
  }
  if (o.chimney) { const [x, z] = o.chimney; h.add("root", [x - 5, hi + 4, z - 5], [x + 5, top + 12, z + 5], block(C.stone, 5, 3)), h.add("root", [x - 6.4, top + 10, z - 6.4], [x + 6.4, top + 13, z + 6.4], rock); }
  return top;
}
const glass = (u: number, v: number, lit: boolean) => (lit ? C.gold[Math.abs(u + v) < 1.4 ? 4 : v > 0 ? 3 : 2] : C.glass[u + v > 2 && u + v < 5 ? 4 : v > 0 ? 3 : 2]);
/** 창. side면 +X 벽에 난다. */
export function pane(h: Hand, u: number, y: number, at: number, w = 5.5, t = 6.5, side = false, lit = false): void {
  const box = (a: number, b: number, c: number, e: number, z0: number, z1: number, p: Paint) => h.add("root", side ? [z0, c, a] : [a, c, z0], side ? [z1, e, b] : [b, e, z1], p);
  box(u - w - 1.5, u + w + 1.5, y - t - 1.5, y + t + 1.5, at - 0.4, at + 1.2, beam);
  box(u - w, u + w, y - t, y + t, at + 0.4, at + 1.6, (q) => { const a = (side ? q.z : q.x) - u, b = q.y - y; return Math.abs(a) < 0.6 || Math.abs(b) < 0.6 ? C.pale[3] : glass(a, b, lit); });
}
/** 창 밑의 화분. */
export function flowers(h: Hand, x: number, y: number, z: number, w = 7): void {
  h.add("root", [x - w, y, z], [x + w, y + 3.2, z + 3.8], beam);
  for (let i = 0; i < 5; i++) { const s = (w * 2) / 5, a = x - w + i * s; h.add("root", [a + 0.3, y + 3, z + 0.4], [a + s - 0.3, y + 5 + (i % 2), z + 3.3], mat(C.leaf)), h.add("root", [a + 0.8, y + 4.8 + (i % 2), z + 1], [a + s - 0.8, y + 6.4 + (i % 2), z + 2.6], mat([C.blossom, C.gold, C.red][i % 3])); }
}
/** 문과 디딤돌. */
export function door(h: Hand, x: number, z: number, r: Ramp = C.wood, w = 7, t = 25): void {
  h.add("root", [x - w - 2, 4.1, z - 0.4], [x + w + 2, 4 + t + 2, z + 1.4], beam);
  h.add("root", [x - w, 4.2, z + 0.9], [x + w, 4 + t, z + 2], (q) => (Math.abs(q.x - x) < 3 && q.y > 18 && q.y < 24.5 ? glass(q.x - x, q.y - 21, false) : Math.abs(q.y - 9) < 0.8 || Math.abs(q.y - t) < 0.8 ? C.iron[2] : wood(r)(q)));
  h.add("root", [x + w - 3, 14, z + 1.8], [x + w - 1.6, 16, z + 3], flat(C.gold[3]));
  h.add("root", [x - w - 4, 0, z + 1.6], [x + w + 4, 3.4, z + 9], rock);
}
/** 줄무늬 차양. */
function awning(h: Hand, x0: number, x1: number, y: number, z: number, a: Ramp, b: Ramp = T.cream, out = 13): void {
  const n = Math.round((x1 - x0) / 5), s = (x1 - x0) / n;
  h.add("root", [x0, y - 0.8, z], [x1, y + 0.8, z + out], (t) => { const i = Math.floor((t.x - x0) / s); return pick(i % 2 ? b : a, (t.ny > 0 ? 0.65 : 0.25) + (t.z > z + out - 1 ? -0.1 : 0)); }, [22, 0, 0], [0, y, z]);
  for (let i = 0; i < n; i++) h.add("root", [x0 + i * s + 0.2, y - 6.4, z + out * 0.9], [x0 + (i + 1) * s - 0.2, y - 3.6, z + out * 0.9 + 0.8], cloth(i % 2 ? b : a));
}
/** 벽에서 내민 팔에 매단 간판. mark가 가운데 무늬를 칠한다 (가운데에서 잰 자리). */
function board(h: Hand, x: number, y: number, z: number, ground: Ramp, mark: (u: number, v: number) => ReturnType<typeof pick> | null, r = 6): void {
  h.add("root", [x - 0.7, y + r + 2, z], [x + 0.7, y + r + 3.4, z + r * 2 + 3], iron);
  for (const s of [2, r * 2]) h.add("root", [x - 0.3, y + r, z + s], [x + 0.3, y + r + 2.2, z + s + 0.6], iron);
  h.add("root", [x - 0.8, y - r, z + 1], [x + 0.8, y + r, z + r * 2 + 1], (t) => { const u = (t.z - z - r - 1) * (t.nx < 0 ? -1 : 1), v = t.y - y; return !t.nx ? C.pale[1] : on(t).side < 1 || on(t).low < 1 || on(t).top < 1 ? C.pale[3] : mark(u, v) ?? pick(ground, 0.5); });
}
/** 앞벽에 붙인 간판. */
export function plaque(h: Hand, x: number, y: number, z: number, w: number, t: number, ground: Ramp, mark: (u: number, v: number) => ReturnType<typeof pick> | null): void {
  h.add("root", [x - w, y - t, z], [x + w, y + t, z + 1.4], (q) => (q.nz < 0.5 ? C.wood[1] : on(q).side < 1 || on(q).low < 1 || on(q).top < 1 ? C.pale[3] : mark(q.x - x, q.y - y) ?? pick(ground, 0.5)));
}
const sprig = (u: number, v: number) => (Math.abs(u) < 0.7 && v > -4 && v < 3 ? C.leaf[1] : Math.hypot(u - 2.2, (v - 1) * 1.4) < 2.1 || Math.hypot(u + 2.2, (v + 0.4) * 1.4) < 2.1 || Math.hypot(u, v - 3.4) < 1.6 ? C.leaf[3] : null);

const buildings: ModelDef[] = [
  // 잡화점: 앞벽의 반이 판매대다. 붉은 차양 밑에 씨앗 자루와 과일을 늘어놓았다
  make("town-store", (h) => {
    shell(h, { w: 44, d: 28, hi: 38, roof: C.roof, chimney: [-26, -10] });
    door(h, -26, 28, from("#4f8f6a")), awning(h, -8, 40, 32.5, 28.6, C.red);
    // 열린 판매대와 안쪽의 선반
    h.add("root", [-7, 13, 27.4], [39, 30, 28.9], (t) => (Math.abs(((t.x + 7) % 11.5) - 0.4) < 0.5 || Math.abs(t.y - 21.5) < 0.7 ? C.wood[2] : t.y > 22 ? pick(T.dark, 0.35 + hash(Math.floor(t.x / 3), Math.floor(t.y / 4)) * 0.5) : hash(Math.floor(t.x / 2.6), Math.floor(t.y / 5)) < 0.55 ? pick([C.gold, C.red, C.leaf, T.blue][Math.floor(hash(Math.floor(t.x / 2.6), 7) * 4)], 0.45) : T.dark[1]));
    h.add("root", [-8, 4.3, 28], [40, 13.4, 35], wood(C.pale, -0.05)), h.add("root", [-9, 13.4, 27.6], [41, 15, 36], pale);
    for (let i = 0; i < 6; i++) {
      const x = -3.4 + i * 7.4;
      h.add("root", [x - 3, 15, 29.8], [x + 3, 17.6, 34.4], wood(C.wood));
      for (let k = 0; k < 4; k++) h.add("root", [x - 2.6 + (k % 2) * 2.7, 17, 30.2 + (k >> 1) * 2], [x - 0.1 + (k % 2) * 2.7, 19 + ((k + i) % 2) * 0.7, 32 + (k >> 1) * 2], mat([C.carrot, C.red, C.cabbage, C.gold, C.blossom, C.leaf2][i]));
    }
    pane(h, 0, 23, 44, 6, 6, true);
    board(h, -39, 29, 28.6, T.cream, (u, v) => (Math.abs(u) + Math.abs(v + 1) < 3.4 ? C.gold[2] : Math.hypot(u - 1.6, v - 3) < 1.6 || Math.hypot(u + 1.4, v - 2.4) < 1.5 ? C.leaf[2] : null));
  }),
  // 진료소: 흰 벽에 초록 지붕. 약초를 말리는 줄과 화분, 새싹을 그린 간판
  make("town-clinic", (h) => {
    shell(h, { w: 38, d: 27, hi: 38, roof: T.green, wall: plaster(T.white), chimney: [24, -10] });
    door(h, 0, 27, T.white);
    for (const x of [-24, 24]) pane(h, x, 21.5, 27), flowers(h, x, 9.6, 28.4);
    plaque(h, 0, 41.5, 28.2, 9, 5.4, T.cream, sprig);
    // 문 위의 작은 지붕과 기둥
    h.add("root", [-14, 34.6, 27], [14, 36.4, 39], tiles(T.green), [12, 0, 0], [0, 35, 27]);
    h.pair("root", [10.8, 3.2, 35], [13, 33.6, 37.2], pale);
    // 처마에 매단 약초 다발
    for (let i = 0; i < 4; i++) { const x = [-33, -16.5, 16.5, 33][i]; h.add("root", [x - 0.3, 30.4, 29.4], [x + 0.3, 35, 30], flat(C.straw[1])), h.add("root", [x - 1.7, 25.6, 28.8], [x + 1.7, 31, 31], mat([C.leaf, C.blossom, C.leaf2, T.violet][i], { grain: 0.3 })); }
    pane(h, -8, 21.5, 38, 6, 6.5, true);
  }),
  // 대장간: 돌벽에 앞이 트인 화덕 간. 모루와 물통이 밖에 있다
  make("town-smithy", (h) => {
    shell(h, { w: 40, d: 26, hi: 34, roof: T.slate, wall: block(C.stone, 6.4, 3.4), base: block(T.slate) });
    // 왼쪽 반은 화덕이 보이는 어두운 간이다
    h.add("root", [-37, 5.4, 25.4], [1, 30, 26.8], (t) => { const u = t.x + 18, v = t.y - 13; return Math.hypot(u * 0.8, v) < 5 ? pick(C.gold, 0.9 - Math.hypot(u * 0.8, v) * 0.08) : Math.hypot(u * 0.8, v) < 8 ? pick(from("#d9582c"), 0.8 - (Math.hypot(u * 0.8, v) - 5) * 0.16) : pick(T.dark, 0.3 + (hash(Math.floor(t.x / 3), Math.floor(t.y / 2)) < 0.2 ? 0.2 : 0)); });
    for (const x of [-39, -19.4, 0.4]) h.add("root", [x, 4.2, 26.4], [x + 3, 31, 30], beam);
    h.add("root", [-40, 30.8, 26], [5, 33.6, 31], beam);
    door(h, 21, 26, C.wood, 8), pane(h, 0, 21, 40, 6, 6, true, true);
    h.add("root", [-26, 36, -20], [-10, 78, -6], block(C.stone, 5, 3)), h.add("root", [-28, 76, -22], [-8, 80, -4], rock);
    // 모루
    h.add("root", [-12, 0, 37], [-5, 6, 44], beam), h.add("root", [-11, 6, 38.4], [-6, 8.4, 42.6], mat(T.slate, { lift: -0.25 })), h.add("root", [-15.5, 8.4, 37.8], [-3.4, 11.6, 43.2], mat(T.slate, { lift: -0.1 })), h.add("root", [-18.6, 9.6, 39.4], [-15.4, 11.5, 41.6], mat(T.slate, { lift: -0.1 }));
    board(h, 34, 27, 26.8, T.cream, (u, v) => (Math.abs(u) < 0.8 && v < 2.4 && v > -4 ? C.wood[2] : Math.abs(u) < 3.2 && v >= 1.4 && v < 4 ? C.iron[2] : null));
  }),
  // 여관: 마을에서 가장 큰 이층집. 아래는 돌, 위는 회벽
  make("town-inn", (h) => {
    shell(h, { w: 56, d: 32, hi: 60, roof: T.amber, floor: 32, chimney: [34, -12] });
    h.add("root", [-55.4, 10.8, 30.9], [55.4, 32.2, 32.4], block(T.sand, 6, 3));
    door(h, 0, 32.2, from("#7a3f3a"), 9, 26);
    for (const x of [-40, -21, 21, 40]) pane(h, x, 21.5, 32.2, 5.5, 6, false, true), pane(h, x, 46, 32), x > -30 && x < 30 && flowers(h, x, 34.8, 33);
    pane(h, 0, 46, 32, 7, 7);
    for (const z of [-14, 10]) pane(h, z, 21.5, 56, 6, 6, true, true), pane(h, z, 46, 56, 6, 6, true);
    board(h, 52, 25, 33, T.cream, (u, v) => (u > -3 && u < 1.8 && v > -3.6 && v < 2 ? C.gold[2] : u > -3.4 && u < 2.2 && v >= 2 && v < 4 ? T.white[4] : u >= 1.8 && u < 3.8 && v > -2.4 && v < 1.2 && !(u < 2.8 && v > -1.4 && v < 0.2) ? C.wood[1] : null), 7);
    h.add("root", [-14, 31, 32.8], [14, 33, 44], tiles(T.amber), [14, 0, 0], [0, 32, 32.8]), h.pair("root", [11, 3.2, 40], [13.4, 29.8, 42.4], beam);
  }),
  // 목공소: 통나무 벽과 앞마당의 판자 더미
  make("town-carpenter", (h) => {
    const log: Paint = (t) => (Math.abs(t.nz) > 0.5 || Math.abs(t.nx) > 0.5 ? pick(C.wood, 0.62 - Math.abs((t.y % 4.4) - 2.2) * 0.16 + (hash(Math.floor((t.x + t.z) / 6), Math.floor(t.y / 4.4)) < 0.1 ? -0.2 : 0)) : C.wood[2]);
    shell(h, { w: 40, d: 27, hi: 36, roof: from("#6f8f4e"), wall: log });
    door(h, 18, 27, C.pale), pane(h, -16, 21.5, 27, 8, 6), pane(h, 0, 21.5, 40, 6, 6, true);
    plaque(h, -16, 39.5, 28, 9, 4.6, T.cream, (u, v) => (v > -0.6 && v < 2.2 && u > -6 && u < 4 ? C.iron[3] : v >= -1.8 && v <= -0.6 && u > -6 && u < 4 && Math.floor(u + 20) % 2 ? C.iron[2] : u >= 4 && u < 7 && Math.abs(v) < 2.6 ? C.wood[1] : null));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) h.add("root", [-34 + i * 7.6 + j * 3.8, j * 5.8, 30.4], [-27.4 + i * 7.6 + j * 3.8, 5.6 + j * 5.8, 43], (t) => (Math.abs(t.nz) > 0.5 ? pick(C.pale, 0.4 + (Math.floor(Math.hypot(((t.x + 34 - j * 3.8) % 7.6) - 3.3, t.y - j * 5.8 - 2.8) * 1.2) % 2) * 0.3) : wood(from("#7d5a44"))(t)));
  }),
  // 박물관: 돌기둥이 늘어선 정면과 넓은 계단
  make("town-museum", (h) => {
    shell(h, { w: 46, d: 34, hi: 46, roof: T.blue, wall: block(T.marble, 8, 5), base: block(T.slate), timber: false, front: true, pitch: 24 });
    // 기둥이 받치는 박공 현관
    for (let i = 0; i < 3; i++) h.add("root", [-34 + i * 1.5, 0, 34 + i * 0.1], [34 - i * 1.5, 1.8 + i * 1.8, 54 - i * 4], block(T.marble, 9, 9));
    for (const x of [-27, -11, 11, 27]) h.add("root", [x - 3.4, 5.4, 40.6], [x + 3.4, 8, 47.4], mat(T.marble)), h.add("root", [x - 2.6, 8, 41.4], [x + 2.6, 39, 46.6], (t) => pick(T.marble, 0.62 - (Math.floor((t.x + t.z) * 0.9) % 2 ? 0.16 : 0))), h.add("root", [x - 3.6, 39, 40.4], [x + 3.6, 42, 47.6], mat(T.marble));
    h.add("root", [-34, 42, 34.5], [34, 47, 49], block(T.marble, 9, 9));
    for (let i = 0; i < 4; i++) h.add("root", [-30 + i * 7.6, 47 + i * 3, 35], [30 - i * 7.6, 50 + i * 3, 47], mat(T.marble, { edge: false }));
    for (const s of [-1, 1]) h.add("root", s < 0 ? [-39, 60.4, 33] : [-0.6, 60.4, 33], s < 0 ? [0.6, 63.4, 50.4] : [39, 63.4, 50.4], tiles(T.blue), [0, 0, s * -22], [0, 62, 0]);
    h.add("root", [-10, 5.2, 33.6], [10, 34, 35.6], beam), h.add("root", [-8, 5.3, 35], [8, 32, 36.4], (t) => (Math.abs(t.x) < 0.5 ? C.iron[1] : Math.abs(((t.y - 5) % 9) - 1) < 0.7 ? C.gold[2] : wood(from("#7a3f3a"))(t)));
    plaque(h, 0, 53, 47, 5, 4, T.blue, (u, v) => (Math.abs(u) < 4 && Math.abs(v + 1.6) < 0.8 ? C.gold[3] : Math.abs(u) < 3.4 && v > -0.6 && v < 2.6 && Math.floor(u + 20) % 2 ? C.gold[4] : Math.abs(u) + v < 4.2 && v >= 2.2 ? C.gold[3] : null));
    for (const z of [-16, 10]) pane(h, z, 24, 46, 5, 9, true);
  }),
  // 사원: 뾰족한 지붕과 종탑, 색유리
  make("town-temple", (h) => {
    const top = shell(h, { w: 28, d: 44, hi: 48, roof: T.violet, wall: block(T.cream, 7, 4), base: block(C.stone), timber: false, front: true, pitch: 52 });
    // 버팀벽
    for (const z of [-34, -12, 10, 32]) h.pair("root", [27.4, 0, z - 3], [33, 30, z + 3], block(C.stone, 5, 4)), h.pair("root", [27.2, 30, z - 2.4], [30.4, 38, z + 2.4], block(C.stone, 5, 4));
    for (const z of [-23, -1, 21]) h.add("root", [27.6, 15, z - 5], [29.2, 38, z + 5], (t) => { const u = t.z - z, v = t.y - 26; return Math.abs(u) > 4 || Math.abs(v) > 10.6 ? C.stone[1] : Math.abs(u) < 0.5 || Math.abs(v % 7) < 0.6 ? T.dark[1] : pick([T.violet, C.gold, C.glass, C.red][Math.floor(hash(Math.floor((u + 9) / 2.4), Math.floor((v + 12) / 3.5)) * 4)], 0.75); });
    // 정면: 큰 문과 둥근 색유리
    h.add("root", [-10.6, 4.2, 43.6], [10.6, 34, 45.6], block(C.stone, 5, 4)), h.add("root", [-8, 4.3, 45], [8, 30.6, 46.8], (t) => (Math.abs(t.x) < 0.5 ? T.dark[0] : Math.abs(t.y - 11) < 0.8 || Math.abs(t.y - 24) < 0.8 ? C.iron[2] : wood(C.wood)(t))), h.add("root", [-14, 0, 45.4], [14, 3.4, 55], rock);
    for (const a of [0, 45]) h.add("root", [-8.4, 41.6, 43.4], [8.4, 58.4, 44.6 + a / 300], (t) => { const u = t.x, v = t.y - 50, r = Math.hypot(u, v), q = Math.floor(((Math.atan2(v, u) + Math.PI) / Math.PI) * 4); return r > 7 ? C.stone[2] : r < 2 ? C.gold[4] : Math.abs(r - 4.6) < 0.5 ? T.dark[1] : pick([T.violet, C.glass][(q + +(r > 4.6)) % 2], 0.75); }, [0, 0, a], [0, 50, 0]);
    // 종탑
    h.add("root", [-11, top - 16, -12], [11, top + 14, 10], block(T.cream, 6, 4)), h.add("root", [-12.4, top + 13.6, -13.4], [12.4, top + 16.6, 11.4], block(C.stone, 6, 6));
    for (const x of [-10.6, 7.6]) for (const z of [-11.6, 6.6]) h.add("root", [x, top + 16.6, z], [x + 3, top + 30, z + 3], block(C.stone, 6, 4));
    h.add("root", [-3.6, top + 18, -4.6], [3.6, top + 25, 2.6], mat(C.gold, { lift: 0.05 })), h.add("root", [-4.6, top + 17, -5.6], [4.6, top + 19, 3.6], mat(C.gold)), h.add("root", [-0.6, top + 25, -1.6], [0.6, top + 30, -0.4], iron);
    for (let i = 0; i < 6; i++) h.add("root", [-13.6 + i * 2.2, top + 30 + i * 5, -14.6 + i * 2.2], [13.6 - i * 2.2, top + 35 + i * 5, 12.6 - i * 2.2], mat(T.violet, { lift: 0.05 - (i % 2) * 0.12 }));
    // 꼭대기의 해 장식
    h.add("root", [-0.8, top + 59, -1.8], [0.8, top + 65, -0.2], mat(C.gold));
    for (const q of [0, 45]) h.add("root", [-3.4, top + 64.6, -1.7 + q / 300], [3.4, top + 71.4, -0.3 - q / 300], mat(C.gold, { lift: q ? 0.12 : 0 }), [0, 0, q], [0, top + 68, 0]);
  }),
  // 사는 집 셋: 지붕과 벽 색이 다르다
  ...([["town-home-0", T.blue, C.plaster, 32], ["town-home-1", from("#a8574a"), T.sage, 36], ["town-home-2", T.violet, T.sand, 30]] as [string, Ramp, Ramp, number][]).map(([name, roof, wall, w], i) => make(name, (h) => {
    shell(h, { w, d: 25, hi: 36, roof, wall: plaster(wall), chimney: [i === 1 ? -w + 11 : w - 11, -9] });
    const x = [0, 16, -12][i];
    door(h, x, 25, [C.wood, T.blue, T.green][i]);
    for (const q of [[-21, 21], [-18], [14]][i]) pane(h, q, 21.5, 25, i === 2 ? 7 : 5.5), flowers(h, q, 9.6, 26.4, i === 2 ? 8 : 7);
    pane(h, 0, 21.5, w, 6, 6, true);
  })),
];
const props: ModelDef[] = [
  // 분수: 여덟 모의 못과 두 단의 그릇. 속은 비었고, 물은 게임이 담고 흘려 그린다 (src/play/fountain.ts)
  make("town-fountain", (h) => {
    const stone = block(T.marble, 7, 3.4), inside: Paint = (t) => pick(T.slate, 0.42 + (hash(Math.floor(t.x / 3), Math.floor(t.z / 3), Math.floor(t.y / 2)) - 0.5) * 0.25), side = (p: Paint): Paint => (t) => (t.nz < -0.5 ? inside(t) : p(t));
    for (let i = 0; i < 8; i++) h.add("root", [-14.2, 0, 27], [14.2, 9 + (i % 2) * 0.06, 32.6], side(stone), [0, i * 45, 0], [0, 0, 0]), h.add("root", [-14.8, 9, 26.4], [14.8, 11 + (i % 2) * 0.06, 33.4], side(mat(T.marble)), [0, i * 45, 0], [0, 0, 0]);
    for (const a of [0, 45, 90, 135]) h.add("root", [-28, 0.2, -11.8], [28, 1.2 + a / 900, 11.8], inside, [0, a, 0], [0, 0, 0]);
    h.add("root", [-5, 1, -5], [5, 21, 5], stone), h.add("root", [-3.4, 23, -3.4], [3.4, 35, 3.4], stone, [0, 45, 0]);
    // 단마다 넓은 받침과 여덟 모의 테
    for (const [r, y] of [[15, 20], [9, 34]] as const) {
      for (const a of [0, 45, 90, 135]) h.add("root", [-r + 0.6, y + a / 900, -r * 0.41], [r - 0.6, y + 1.4 + a / 900, r * 0.41], (t) => (t.ny > 0.5 ? inside(t) : mat(T.marble)(t)), [0, a, 0], [0, 0, 0]);
      for (let i = 0; i < 8; i++) h.add("root", [-r * 0.43, y + 0.4, r - 2], [r * 0.43, y + 3.8 + (i % 2) * 0.06, r + 0.2], side(mat(T.marble)), [0, i * 45, 0], [0, 0, 0]);
    }
    h.add("root", [-1.5, 35, -1.5], [1.5, 40, 1.5], stone), h.add("root", [-2.2, 39.8, -2.2], [2.2, 41.4, 2.2], mat(T.marble), [0, 45, 0]);
  }),
  // 가로등
  make("town-lamp", (h) => {
    h.add("root", [-3, 0, -3], [3, 3, 3], rock), h.add("root", [-1.2, 3, -1.2], [1.2, 34, 1.2], iron), h.add("root", [-2, 8, -2], [2, 10, 2], iron);
    h.add("root", [-3, 34, -3], [3, 35.4, 3], iron), h.add("root", [-2.4, 35.4, -2.4], [2.4, 42, 2.4], (t) => (on(t).side < 0.5 ? C.iron[2] : pick(C.gold, 0.75 + (t.y - 38) * 0.04))), h.add("root", [-3.6, 42, -3.6], [3.6, 43.6, 3.6], iron), h.add("root", [-2, 43.6, -2], [2, 45.4, 2], iron);
  }),
  // 긴 의자
  make("town-seat", (h) => {
    h.pair("root", [8, 0, -3], [10, 7, 3], rock);
    for (let i = 0; i < 3; i++) h.add("root", [-12, 7, -3.4 + i * 2.4], [12, 8.6, -1.2 + i * 2.4], pale);
    for (const y of [11, 14]) h.add("root", [-12, y, -4.6], [12, y + 2.2, -3.4], pale);
    h.pair("root", [8.4, 7, -5], [9.8, 16, -3.2], beam);
  }),
  // 꽃밭: 돌로 두른 네모
  make("town-bed", (h) => {
    h.add("root", [-14, 0, -7], [14, 4, 7], block(C.stone, 5, 2)), h.add("root", [-12.4, 3.6, -5.4], [12.4, 4.6, 5.4], mat(C.soil));
    for (let i = 0; i < 18; i++) { const x = -10.8 + (i % 6) * 4.3 + (hash(i, 1) - 0.5) * 1.4, z = -3.8 + Math.floor(i / 6) * 3.8 + (hash(i, 2) - 0.5), y = 7.4 + hash(i, 3) * 2.4; h.add("root", [x - 0.4, 4.4, z - 0.4], [x + 0.4, y, z + 0.4], mat(C.leaf)), h.add("root", [x - 1.6, 4.5, z - 1.3], [x + 1.6, 6, z + 1.3], mat(C.leaf2)), h.add("root", [x - 1.3, y - 0.2, z - 1.3], [x + 1.3, y + 1.6, z + 1.3], mat([C.blossom, C.gold, C.red, T.violet][i % 4])); }
  }),
  // 게시판: 지붕을 얹은 널에 쪽지가 붙어 있다
  make("town-board", (h) => {
    h.pair("root", [12, 0, -1.2], [14.4, 26, 1.2], beam), h.add("root", [-12.4, 8, -0.8], [12.4, 24, 0.8], wood(C.pale, -0.1));
    for (const [x, y, w, t, r, a] of [[-7.6, 18.6, 3, 3.6, T.cream, 3], [0.4, 19, 3.4, 2.8, C.plaster, -4], [7.4, 17.8, 2.8, 4, T.cream, 2], [-6.4, 11.6, 3.4, 2.4, C.plaster, -2], [2.6, 12.2, 3, 3, T.sage, 4], [8.6, 11, 2, 2, T.cream, 0]] as [number, number, number, number, Ramp, number][])
      h.add("root", [x - w, y - t, 0.8], [x + w, y + t, 1.3], (q) => (Math.abs(q.x - x) < 0.6 && q.y > y + t - 1.3 ? C.red[2] : Math.floor(q.y - y + 20) % 2 && Math.abs(q.x - x) < w - 0.9 && q.y < y + t - 1.6 ? T.dark[3] : pick(r, 0.75)), [0, 0, a], [x, y, 1]);
    h.add("root", [-17, 25.4, -0.4], [17, 27, 7], tiles(C.roof), [32, 0, 0], [0, 27, 0]), h.add("root", [-17, 25.4, -7], [17, 27, 0.4], tiles(C.roof), [-32, 0, 0], [0, 27, 0]);
  }),
  // 노점: 천막 아래 채소 상자
  make("town-stall", (h) => {
    for (const x of [-15, 13]) for (const z of [-9, 7]) h.add("root", [x, 0, z], [x + 2, z < 0 ? 33 : 28, z + 2], beam);
    h.add("root", [-17, 30.6, -11], [17, 32, 12], (t) => pick(Math.floor((t.x + 17) / 5.67) % 2 ? T.cream : T.blue, t.ny > 0 ? 0.65 : 0.25), [13, 0, 0], [0, 31, 0]);
    h.add("root", [-16, 0, 2], [16, 10, 8.6], wood(C.pale, -0.1)), h.add("root", [-16.8, 10, 1.4], [16.8, 11.6, 9.4], pale);
    for (let i = 0; i < 4; i++) { const x = -11.4 + i * 7.6; h.add("root", [x - 3.2, 11.6, 2.4], [x + 3.2, 13.6, 8.4], beam); for (let k = 0; k < 4; k++) h.add("root", [x - 2.7 + (k % 2) * 2.8, 13, 2.9 + (k >> 1) * 2.6], [x - 0.1 + (k % 2) * 2.8, 15.2 + ((k + i) % 2) * 0.8, 5.3 + (k >> 1) * 2.6], mat([C.cabbage, C.red, C.carrot, T.violet][i])); }
  }),
  // 자루와 통을 모아 둔 짐
  make("town-sacks", (h) => {
    const sack = cloth(from("#d9b988"));
    for (const [x, z, a, r] of [[-5, 0, 12, 4], [4, -2, -20, 4.4], [0.6, 5.4, 30, 3.6]]) h.add("root", [x - r, 0, z - r * 0.8], [x + r, r * 2, z + r * 0.8], sack, [0, a, 0]), h.add("root", [x - r * 0.45, r * 2, z - r * 0.4], [x + r * 0.45, r * 2 + 2, z + r * 0.4], sack, [0, a, 0]);
  }),
  // 길 끝의 팻말
  make("town-post", (h) => {
    h.add("root", [-1.4, 0, -1.4], [1.4, 27, 1.4], beam);
    for (const [y, s, k] of [[20.6, 1, 0], [15.4, -1, 0.1], [10.2, 1, -0.1]] as const) h.add("root", s > 0 ? [-5, y, 1.3] : [-10, y, 1.3], s > 0 ? [10, y + 4, 2.7] : [5, y + 4, 2.7], wood(C.pale, k)), h.add("root", [s * 9.6 - 1.4, y + 0.6, 1.4], [s * 9.6 + 1.4, y + 3.4, 2.6], wood(C.pale, k), [0, 0, 45]);
  }),
];
/** 물약: 유리병에 든 빛깔만 다르다. */
const bottles = ([["loot-potion", from("#d9485a")], ["loot-manaPotion", from("#4f86d9")], ["loot-warmPotion", from("#e8963c")]] as [string, Ramp][]).map(([name, r]) => make(name, (h) => {
  for (const [w, lo, hi] of [[3, 0, 1], [3.7, 0.9, 5], [2.8, 4.9, 6.4]]) for (const a of [0, 45]) h.add("root", [-w, lo, -w], [w, hi + a / 900, w], (t) => (t.ny > 0.5 ? C.glass[4] : hash(Math.floor(t.x), Math.floor(t.y), 3) < 0.12 && t.y < 4 ? r[4] : pick(r, cel(t, { edge: false }) + (t.x < -1 ? 0.15 : -0.05))), [0, a, 0], [0, 0, 0]);
  h.add("root", [-1.4, 6.3, -1.4], [1.4, 8.6, 1.4], mat(C.glass)), h.add("root", [-1.9, 8.2, -1.9], [1.9, 9.1, 1.9], mat(C.glass, { lift: 0.1 })), h.add("root", [-1.2, 9, -1.2], [1.2, 10.8, 1.2], pale);
  h.add("root", [-2, 1.8, 3.5], [2, 4.2, 3.95], (t) => (Math.abs(t.x) < 0.6 || Math.abs(t.y - 3) < 0.6 ? pick(r, 0.4) : T.cream[3]));
}));
export const town: ModelDef[] = [...buildings, ...props, ...bottles];
