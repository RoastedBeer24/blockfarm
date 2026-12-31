// 목장의 건물, 소품, 가축. 앞면은 +Z이고 16단위가 한 칸이다. 가축은 beasts.ts의 네 발 뼈대를 쓰고 앞이 -Z다.
import { cel, cloth, flat, from, hash, hex, mat, on, type Paint, pick, type Ramp, sculpt, wood } from "./kit";
import type { AnimDef, Key, ModelDef, V3 } from "./types";
import { type Hand, C, make, rock } from "./things";
import { block, door, flowers, pane, plaster, plaque, shell, T, tiles } from "./town";
import { frame, legs, grown } from "./beasts";

export const hay = from("#dcb85c"), straw = mat(hay, { grain: 0.34 });
const barnred = from("#a8463e"), trim = from("#efe3cc"), beam = wood(C.wood), pale = wood(C.pale), iron = mat(C.iron, { lift: 0.1 }), tin = from("#b9c0cc");
/** 세로로 댄 판자. */
export const slats = (r: Ramp, w = 4): Paint => (t) => { const u = on(t).u, i = Math.floor(u / w), m = ((u % w) + w) % w; return pick(r, 0.5 + (hash(i, 3) - 0.5) * 0.24 - (m < 0.5 ? 0.3 : 0) + (hash(i, Math.floor(t.y / 6)) < 0.07 ? -0.15 : 0) + (t.ny > 0.5 ? 0.2 : 0)); };
/** 건초: 가로결이 있고 끈 두 줄로 묶여 있다. */
const bound = (x: number, w: number): Paint => (t) => (Math.abs(Math.abs(t.x - x) - w * 0.5) < 0.6 ? C.wood[1] : pick(hay, 0.5 + (hash(Math.floor(t.x / 2.4 + t.z / 3), Math.floor(t.y * 1.2)) - 0.5) * 0.5 + (t.ny > 0.5 ? 0.15 : -0.08)));
const bale = (h: Hand, x: number, y: number, z: number, a = 0, w = 7): void => h.add("root", [x - w, y, z - 4.6], [x + w, y + 8, z + 4.6], bound(x, w), [0, a, 0], [x, y, z]);

/** 계란 하나: 아래가 넓은 둥근 모양. */
const egg = (h: Hand, x: number, k = 1): void => { const shell = mat(from("#f2dcc0"), { edge: false }); h.add("root", [x - 0.95 * k, 0, -0.95 * k], [x + 0.95 * k, 1.5 * k, 0.95 * k], shell), h.add("root", [x - 1.15 * k, 0.35 * k, -0.75 * k], [x + 1.15 * k, 1.2 * k, 0.75 * k], shell), h.add("root", [x - 0.75 * k, 0.35 * k, -1.15 * k], [x + 0.75 * k, 1.2 * k, 1.15 * k], shell), h.add("root", [x - 0.6 * k, 1.4 * k, -0.6 * k], [x + 0.6 * k, 2.2 * k, 0.6 * k], shell); };
const places: ModelDef[] = [
  // 큰 외양간: 붉은 널벽에 꺾인 지붕, 흰 테를 두른 큰 문, 위에는 건초 다락
  make("ranch-barn", (h) => {
    const w = 52, d = 44, hi = 40, red = slats(barnred, 4.4), white = mat(trim), roof = tiles(T.slate);
    h.add("root", [-w - 2, 0, -d - 2], [w + 2, 5, d + 2], rock);
    h.add("root", [-w, 5, -d], [w, hi, d], red);
    h.add("root", [-w - 0.8, 4, -d - 0.8], [w + 0.8, 9, d + 0.8], block(C.stone));
    for (const x of [-w - 0.6, w - 2.6]) for (const z of [-d - 0.6, d - 2.6]) h.add("root", [x, 4.2, z], [x + 3.2, hi, z + 3.2], white);
    // 꺾인 지붕 밑의 박공: 아래는 가파르고 위는 완만하다
    const half = (y: number) => (y < 26 ? w + 1 - y * 0.72 : w + 1 - 26 * 0.72 - (y - 26) * 2.1);
    for (let y = 0; y < 40; y += 2.5) { const s = half(y + 2.5) - 1.2; if (s > 2) h.add("root", [-s, hi + y, -d + 0.8], [s, hi + y + 2.6, d - 0.8], red); }
    const a = Math.atan2(26, 26 * 0.72) * (180 / Math.PI), b = Math.atan2(1, 2.1) * (180 / Math.PI), l0 = Math.hypot(26, 26 * 0.72) + 6, kx = w + 1 - 26 * 0.72, l1 = Math.hypot(kx, kx / 2.1) + 2;
    for (const s of [-1, 1]) {
      const g = (x0: number, x1: number): [number, number] => (s > 0 ? [x0, x1] : [-x1, -x0]), [p0, p1] = g(kx - 0.5, kx + l0), [q0, q1] = g(-0.6, l1);
      h.add("root", [p0, hi + 26 - 1.6, -d - 5], [p1, hi + 26 + 2.2, d + 5], roof, [0, 0, -a * s], [kx * s, hi + 26, 0]);
      h.add("root", [q0, hi + 26 + kx / 2.1 - 1.4, -d - 5.4], [q1, hi + 26 + kx / 2.1 + 2.6, d + 5.4], roof, [0, 0, -b * s], [0, hi + 26 + kx / 2.1, 0]);
    }
    h.add("root", [-2.6, hi + 26 + kx / 2.1 + 0.4, -d - 6], [2.6, hi + 26 + kx / 2.1 + 4.4, d + 6], mat(T.slate, { lift: -0.12 }));
    // 두 짝의 큰 문: 흰 테와 가새
    h.add("root", [-19, 4.2, d - 0.4], [19, 37, d + 1.2], white);
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? 0.4 : -17, x1 = s > 0 ? 17 : -0.4, cx = (x0 + x1) / 2;
      h.add("root", [x0, 4.4, d + 0.6], [x1, 35, d + 2.2], slats(from("#8f3a35"), 3.4));
      for (const y of [4.6, 18.4, 32.4]) h.add("root", [x0 + 0.2, y, d + 1.8], [x1 - 0.2, y + 2.4, d + 3], white);
      for (const x of [x0 + 0.1, x1 - 2.3]) h.add("root", [x, 4.5, d + 1.7], [x + 2.2, 34.9, d + 2.9], white);
      for (const y of [6.4, 20.4]) h.bar("root", [x0 + 2, s > 0 ? y : y + 12.4, d + 2.3], [x1 - 2, s > 0 ? y + 12.4 : y, d + 2.3], 1.9, 0.9, white);
      h.add("root", [cx + s * -5.8 - 0.6, 15.6, d + 2.8], [cx + s * -5.8 + 0.6, 21, d + 4], iron);
    }
    h.add("root", [-21, 0, d + 1.6], [21, 3, d + 10], rock);
    // 건초 다락의 창과 도르래
    h.add("root", [-9, 45, d - 1.4], [9, 60, d + 0.4], white), h.add("root", [-7.2, 46.6, d - 0.6], [7.2, 58.4, d + 0.9], (t) => pick(T.dark, 0.3)), h.add("root", [-6.4, 46.8, d - 0.2], [6.4, 52 , d + 2.6], straw);
    h.add("root", [-1.1, 62, d - 6], [1.1, 64.2, d + 9], beam), h.add("root", [-0.3, 55.4, d + 7], [0.3, 62, d + 7.6], flat(C.straw[1])), h.add("root", [-1, 53.8, d + 6.6], [1, 55.6, d + 8], iron);
    for (const x of [-36, 36]) pane(h, x, 21.5, d, 6, 6.5);
    for (const z of [-24, 4, 28]) pane(h, z, 21.5, w, 5.5, 5.5, true);
  }),
  // 목장 주인의 집: 초록 지붕에 앞마루가 있다
  make("ranch-house", (h) => {
    shell(h, { w: 38, d: 26, hi: 37, roof: from("#5d8a56"), wall: plaster(T.cream), chimney: [24, -10] });
    door(h, -16, 26, barnred);
    for (const x of [8, 27]) pane(h, x, 21.5, 26), flowers(h, x, 9.6, 27.4, 6.4);
    pane(h, 0, 21.5, 38, 6, 6, true);
    h.add("root", [-29, 34, 26], [-3, 35.8, 39], tiles(from("#5d8a56")), [13, 0, 0], [-16, 34.6, 26]);
    for (const x of [-27.4, -6.8]) h.add("root", [x, 3, 35], [x + 2.2, 33, 37.2], pale);
    plaque(h, 18, 40.6, 27.2, 7, 4.4, T.cream, (u, v) => (Math.hypot(u, v + 0.4) < 2.6 ? T.white[4] : Math.abs(u - 3) < 1.2 && Math.abs(v - 1) < 1.2 ? T.dark[1] : v < -2 && v > -4 && Math.abs(Math.abs(u) - 1.4) < 0.5 ? T.dark[1] : null));
  }),
  // 닭장: 다리로 땅에서 띄운 작은 집. 앞에 드나드는 구멍과 비탈널, 옆에 알 낳는 상자
  make("ranch-coop", (h) => {
    for (const x of [-19, 16]) for (const z of [-13, 10]) h.add("root", [x, 0, z], [x + 3, 10, z + 3], beam);
    h.add("root", [-20, 9, -14], [20, 11, 14], wood(C.pale, -0.1)), h.add("root", [-19, 11, -13], [19, 28, 13], slats(from("#cf9a62"), 3.6));
    for (const x of [-19.6, 17]) for (const z of [-13.6, 11]) h.add("root", [x, 11, z], [x + 2.6, 28.2, z + 2.6], mat(trim));
    for (let y = 0; y < 12; y += 2) h.add("root", [-18.2, 28 + y, -12.2 + y * 1.05], [18.2, 30 + y, 12.2 - y * 1.05], slats(from("#cf9a62"), 3.6));
    for (const s of [-1, 1]) h.add("root", [-23, 40.4, s > 0 ? -0.6 : -20], [23, 42.6, s > 0 ? 20 : 0.6], tiles(barnred), [s * 42, 0, 0], [0, 41, 0]);
    h.add("root", [-23.6, 40.8, -1.8], [23.6, 43.8, 1.8], mat(barnred, { lift: -0.12 }));
    h.add("root", [-13, 11.2, 12.6], [-3, 21.6, 13.8], mat(trim)), h.add("root", [-11.4, 11.3, 13.2], [-4.6, 20, 14.2], flat(T.dark[0]));
    h.add("root", [-11, 0.2, 13], [-5, 1.6, 30], (t) => (Math.floor(((t.z % 3) + 3) % 3) === 0 && t.ny > 0.5 ? C.wood[1] : pale(t)), [30, 0, 0], [-8, 11, 13.6]);
    pane(h, 8, 19, 13, 4.6, 4);
    h.add("root", [19, 12, -9], [26, 19, 8], slats(from("#b98352"), 3.4)), h.add("root", [18.8, 19, -10], [28, 20.4, 9], tiles(barnred), [0, 0, -16], [19, 20, 0]);
  }),
  // 매대: 초록 천막 밑에 건초 묶음과 모이 자루, 연장. 주인이 뒤에 선다
  make("ranch-stall", (h) => {
    for (const x of [-20, 18]) for (const z of [-14, 9]) h.add("root", [x, 0, z], [x + 2, z < 0 ? 38 : 32, z + 2], beam);
    h.add("root", [-23, 34.6, -17], [23, 36.2, 15], (t) => pick(Math.floor((t.x + 23) / 5.75) % 2 ? T.cream : T.green, t.ny > 0 ? 0.65 : 0.25), [12, 0, 0], [0, 35, 0]);
    h.add("root", [-21, 0, 5], [21, 11, 12], slats(from("#b98352"), 4)), h.add("root", [-22, 11, 4.2], [22, 12.8, 13], pale);
    h.add("root", [-19, 12.8, 5.4], [-7, 18.6, 11.6], bound(-13, 6)), h.add("root", [-17.6, 18.6, 5.9], [-8.2, 23.4, 11], bound(-12.8, 4.7));
    for (const [x, r] of [[-1.6, 3.4], [6.2, 3.2]] as const) h.add("root", [x - r, 12.8, 5.2], [x + r, 17.4, 11.4], cloth(from("#d9b988"))), h.add("root", [x - r + 0.7, 17.2, 5.9], [x + r - 0.7, 18.2, 10.7], mat(x < 0 ? C.gold : C.straw, { grain: 0.5 }));
    h.add("root", [12, 12.8, 5.6], [19, 19.6, 11.2], wood(C.pale, -0.08)), h.add("root", [11.7, 17.2, 5.3], [19.3, 18.2, 11.5], iron), h.add("root", [12.8, 19.4, 6.4], [18.2, 19.9, 10.4], flat(T.dark[0]));
    h.add("root", [-8, 5.4, 11.9], [8, 10.2, 12.7], (t) => { const u = t.x, v = t.y - 7.8; return on(t).side < 0.8 || on(t).low < 0.6 || on(t).top < 0.6 ? C.pale[3] : Math.hypot(u, v * 1.3) < 2.1 ? T.white[4] : Math.abs(u - 2.8) < 1 && Math.abs(v - 0.5) < 0.9 ? T.dark[1] : T.green[2]; });
  }),
  make("ranch-bale", (h) => bale(h, 0, 0, 0)),
  make("ranch-bales", (h) => { for (const [x, y, z, a] of [[-7.6, 0, -5, 0], [7.6, 0, -4.6, 2], [-7.2, 0, 5.2, -2], [7.8, 0, 5.4, 1], [0.6, 8, -4.4, 3], [-0.4, 8, 5, -3], [0.4, 16, 0.4, 84]]) bale(h, x, y, z, a); }),
  // 건초 더미와 꽂아 둔 쇠스랑
  make("ranch-heap", (h) => {
    [[13, 0, 6, 0], [11, 5.8, 5, 34], [8.4, 10.6, 4.4, 12], [5, 14.8, 3.4, 48]].forEach(([r, y, t, a]) => h.add("root", [-r, y, -r * 0.9], [r, y + t, r * 0.9], straw, [0, a, 0]));
    h.add("root", [8.4, 7, 5.4], [9.8, 31, 6.8], pale, [14, 0, -16], [9, 8, 6]);
  }),
  // 구유: 다리가 달린 긴 나무통에 건초가 담겨 있다
  make("ranch-trough", (h) => {
    for (const x of [-15, 12]) h.add("root", [x, 0, -5], [x + 3, 7, -2.4], beam), h.add("root", [x, 0, 2.4], [x + 3, 7, 5], beam);
    h.add("root", [-18, 5, -5], [18, 7, 5], pale);
    for (const z of [-6, 4.6]) h.add("root", [-18, 6.6, z], [18, 12.4, z + 1.4], pale);
    for (const x of [-18.6, 17]) h.add("root", [x, 6.4, -5.8], [x + 1.6, 12.8, 5.8], beam);
    for (let i = 0; i < 6; i++) h.add("root", [-16.6 + i * 5.5, 7, -4.4], [-11.2 + i * 5.5, 10.6 + hash(i, 2) * 2.2, 4.4], straw);
  }),
  // 건초 수레: 바퀴 둘과 끌채
  make("ranch-cart", (h) => {
    h.add("root", [-16, 9, -9], [16, 11, 9], pale);
    for (const z of [-10, 8.6]) h.add("root", [-16.6, 10.6, z], [16.6, 17, z + 1.4], wood(C.pale, -0.08));
    h.add("root", [-17, 10.7, -9], [-15.6, 16.8, 9], wood(C.pale, -0.08));
    for (const z of [-12.4, 10.6]) { for (const a of [0, 45, 90, 135]) h.add("root", [-8.6, 7.1, z + a / 900], [8.6, 10.1, z + 1.8 - a / 900], beam, [0, 0, a], [0, 8.6, z]); for (let i = 0; i < 8; i++) h.add("root", [-3.9, 16, z - 0.2], [3.9, 18, z + 2 + (i % 2) * 0.06], iron, [0, 0, i * 45], [0, 8.6, z]); }
    h.add("root", [-3, 7.4, -12], [3, 9.8, 12], beam);
    for (const z of [-6, 4.4]) h.add("root", [15, 8.6, z], [36, 10.2, z + 1.6], pale, [0, 0, -12], [15, 9.4, z]);
    h.add("root", [-14.8, 11, -8.2], [14, 17.4, 8.2], straw), h.add("root", [-11.6, 17, -6.4], [10, 21.4, 6.4], straw, [0, 8, 0]), h.add("root", [-6, 21, -4], [6, 23.6, 4.4], straw, [0, -14, 0]);
  }),
  // 우유 통 셋
  make("ranch-cans", (h) => {
    const drum = (x: number, z: number, r: number, y0: number, y1: number, p: Paint) => [0, 45, 90, 135].forEach((a) => h.add("root", [x - r, y0, z - r * 0.41], [x + r, y1 + a / 900, z + r * 0.41], p, [0, a, 0], [x, 0, z]));
    for (const [x, z, s] of [[-5, 0, 1], [4.6, -2.4, 1.05], [2.4, 6, 0.9]]) {
      drum(x, z, 4 * s, 0, 9.4 * s, mat(tin)), drum(x, z, 4.2 * s, 7.6 * s, 8.6 * s, mat(tin, { lift: -0.2 })), drum(x, z, 2.4 * s, 9.2 * s, 12 * s, mat(tin, { lift: -0.1 })), drum(x, z, 3.1 * s, 11.8 * s, 13.4 * s, mat(tin, { lift: 0.1 }));
      h.add("root", [x - 1.2 * s, 13.2 * s, z - 0.5], [x + 1.2 * s, 14.6 * s, z + 0.5], iron);
    }
  }),
  // 울타리 문의 두 짝: 돌쩌귀가 0이고 하나는 +X, 하나는 -X로 뻗는다
  ...[0, 1].map((k) => make(`ranch-gate-${k}`, (h) => {
    const s = k ? -1 : 1, box = (a: number, b: number, y0: number, y1: number, z: number, p: Paint) => h.add("root", [Math.min(a * s, b * s), y0, -z], [Math.max(a * s, b * s), y1, z], p);
    box(2.4, 4.2, 2.2, 13, 0.75, pale), box(13.8, 15.6, 2.2, 13, 0.75, pale);
    for (const y of [3.4, 7, 10.6]) box(3, 15, y, y + 1.8, 0.55, pale);
    h.bar("root", [4 * s, 4.4, 0], [14 * s, 11.4, 0], 1.4, 1.7, beam);
    for (const y of [4, 11]) box(1, 5, y, y + 1, 1.1, iron);
  })),
  // 농장에 짓는 닭장 (다섯 칸에 세 칸). 바닥과 낮은 턱과 안의 것이 한 벌이고, 벽 넷과 지붕과 문짝은 따로라 안에 들어가면 걷힌다. 자리는 sim/shed.ts와 같다
  make("bed-coop", (h) => {
    h.add("root", [-37.4, 0, -21.4], [37.4, 0.7, 21.4], (t) => (hash(Math.floor(t.x * 0.6), Math.floor(t.z * 1.4)) < 0.42 ? pick(hay, 0.45 + (hash(Math.floor(t.x * 1.6), Math.floor(t.z * 3)) - 0.5) * 0.5) : pick(C.pale, 0.34 - (((t.z % 6) + 6) % 6 < 0.6 ? 0.3 : 0))));
    const sill = block(C.stone, 6, 3.4);
    h.add("root", [-38.7, 0, -22.7], [38.7, 4.6, -20.5], sill), h.add("root", [-38.7, 0, 20.5], [-25, 4.6, 22.7], sill), h.add("root", [-7, 0, 20.5], [38.7, 4.6, 22.7], sill);
    for (const s of [-1, 1]) h.add("root", [Math.min(s * 38.7, s * 36.5), 0, -20.4], [Math.max(s * 38.7, s * 36.5), 4.5, 20.4], sill);
    // 알 낳는 둥지 셋: 칸막이 상자에 짚이 깔려 있다
    h.add("root", [2.4, 0.7, -20.4], [36.4, 3, -11.8], wood(C.wood)), h.add("root", [2.4, 3, -20.4], [36.4, 9.6, -19], wood(C.pale)), h.add("root", [2.4, 3, -13], [36.4, 5.6, -11.8], wood(C.pale));
    for (let i = 0; i < 4; i++) h.add("root", [2.4 + i * 10.87, 2.9, -19.2], [3.8 + i * 10.87, 9.6, -12.4], wood(C.pale, -0.08));
    for (let i = 0; i < 3; i++) h.add("root", [4 + i * 10.87, 2.8, -18.8], [13 + i * 10.87, 4.4, -13.2], straw);
    // 횃대: 두 단
    for (const x of [-35.8, -8]) h.add("root", [x, 0.6, -9.7], [x + 1.6, 6.4, -8.2], beam), h.add("root", [x, 0.6, -14.7], [x + 1.6, 10.1, -13.2], beam), h.add("root", [x + 0.1, 3, -13.4], [x + 1.5, 4.4, -9.5], beam);
    h.add("root", [-36.2, 6.2, -9.8], [-5.8, 7.9, -8.1], pale), h.add("root", [-36.2, 9.9, -14.8], [-5.8, 11.6, -13.1], pale);
    // 먹이통
    for (const z of [-6.6, 11.4]) h.add("root", [30.4, 0.6, z], [36, 3, z + 1.8], beam);
    h.add("root", [30, 2.4, -7.2], [36.4, 3.6, 13.6], pale), h.add("root", [30, 3.4, -7.2], [31.2, 6.4, 13.6], pale), h.add("root", [35.2, 3.4, -7.2], [36.4, 6.4, 13.6], pale);
    for (const z of [-7.4, 12.6]) h.add("root", [29.8, 2.3, z], [36.6, 6.7, z + 1.2], beam);
  }),
  // 모이통에 담긴 모이: 남은 만큼 올라온다
  make("bed-coopfeed", (h) => h.add("root", [31.25, 1.7, -6.1], [35.15, 3.5, 12.5], mat(C.gold, { grain: 0.6 }))),
  make("bed-egg", (h) => egg(h, 0)),
  make("loot-egg", (h) => { egg(h, 0, 1.7); }),
  make("loot-friedEgg", (h) => {
    for (const a of [0, 45]) h.add("root", [-3, 0, -2.4], [3, 0.7 + a / 900, 2.4], (t) => (Math.hypot(t.x, t.z) > 2.6 ? from("#d9b27a")[3] : T.white[t.ny > 0.5 ? 4 : 2]), [0, a, 0], [0, 0, 0]);
    h.add("root", [-1.3, 0.6, -1.2], [1.1, 1.6, 1.2], mat(from("#f4a52e"), { lift: 0.1 }));
  }),
  ...(["n", "s", "w", "e"] as const).map((k) => make(`bed-coopwall-${k}`, (h) => {
    const skin = slats(from("#cf9a62"), 3.8), white = mat(trim), box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, p: Paint) => h.add("root", [x0, y0, z0], [x1, y1, z1], p);
    if (k === "n") box(-38.4, 38.4, 4.6, 32, -22.4, -20.7, skin), box(-39, -35.6, 0.2, 32.4, -23, -20, white), box(35.6, 39, 0.2, 32.4, -23, -20, white);
    if (k === "s") {
      box(-38.4, -25, 4.6, 32, 20.7, 22.4, skin), box(-7, 38.4, 4.6, 32, 20.7, 22.4, skin), box(-25.2, -6.8, 28.4, 32, 20.7, 22.4, skin);
      box(-39, -35.6, 0.2, 32.4, 20, 23, white), box(35.6, 39, 0.2, 32.4, 20, 23, white);
      box(-26.6, -24.8, 0.4, 30, 20.2, 23.2, white), box(-7.2, -5.4, 0.4, 30, 20.2, 23.2, white), box(-26.8, -5.2, 28.2, 30.2, 20.1, 23.3, white);
      pane(h, 16, 19, 22.4, 8, 5);
    }
    if (k === "w" || k === "e") {
      const s = k === "e" ? 1 : -1, side = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]), [x0, x1] = side(36.7, 38.4);
      h.add("root", [x0, 4.5, -20], [x1, 32, 20], skin);
      // 박공: 지붕 밑을 계단으로 채운다
      for (let i = 0; i < 14; i++) h.add("root", [x0, 32 + i * 1.2, -20.6 + i * 1.46], [x1, 33.2 + i * 1.2, 20.6 - i * 1.46], skin);
      const [a, b] = side(38, 39.2); for (const z of [-7, 0, 7]) h.add("root", [a, 23.4, z - 2.2], [b, 26.8, z + 2.2], (t) => (Math.abs(t.z - z) > 1.4 || t.y < 24 || t.y > 26.2 ? trim[3] : T.dark[0]));
    }
  })),
  make("bed-coopleaf", (h) => {
    h.add("root", [0.2, 1.2, -0.8], [17.6, 28, 0.8], slats(from("#8f5a3c"), 3.5));
    for (const y of [3, 14, 24.4]) for (const z of [-1.5, 0.7]) h.add("root", [0.4, y, z], [17.4, y + 2.2, z + 0.8], mat(trim));
    for (const y of [3.6, 25]) h.add("root", [-0.2, y, 1.4], [6, y + 1.1, 2], iron);
    h.add("root", [14.4, 15.4, -2.4], [15.6, 19, 2.4], iron);
  }),
  make("bed-cooproof", (h) => {
    const a = 38, k = Math.tan((a * Math.PI) / 180), top = 32 + 24 * k, long = 28 / Math.cos((a * Math.PI) / 180);
    h.add("root", [-42, top - 1.4, -0.7], [42, top + 1.8, long], tiles(barnred), [a, 0, 0], [0, top, 0]), h.add("root", [-42, top - 1.4, -long], [42, top + 1.8, 0.7], tiles(barnred), [-a, 0, 0], [0, top, 0]);
    h.add("root", [-42.8, top - 0.2, -2.4], [42.8, top + 3.6, 2.4], mat(barnred, { lift: -0.12 }));
  }),
  make("loot-coop", (h) => {
    h.add("root", [-3.6, 0, -2.4], [3.6, 3.4, 2.4], slats(from("#cf9a62"), 1.2)), h.add("root", [-1.9, 0.1, 2.2], [-0.3, 2.6, 2.7], flat(T.dark[1])), h.add("root", [0.8, 1.3, 2.2], [2.4, 2.5, 2.7], flat(C.glass[3]));
    for (const s of [-1, 1]) h.add("root", [-4.2, 5.3, s > 0 ? -0.2 : -4], [4.2, 6.1, s > 0 ? 4 : 0.2], tiles(barnred), [s * 40, 0, 0], [0, 5.8, 0]);
    h.add("root", [-3.5, 3.3, -1.5], [3.5, 4.8, 1.5], slats(from("#cf9a62"), 1.2));
  }),
  make("loot-coopPlan", (h) => {
    const paper = from("#7fa6d6");
    h.add("root", [-3.4, 0.4, -2.4], [3.4, 0.9, 2.4], (t) => { const x = t.x, z = t.z; return t.ny < 0.5 ? paper[1] : (Math.abs(Math.abs(x) - 1.7) < 0.25 && z > -0.4 && z < 1.4) || (Math.abs(z - 1.4) < 0.25 && Math.abs(x) < 1.9) || (Math.abs(z + 0.4) < 0.25 && Math.abs(x) < 2.2) || (Math.abs(Math.abs(x) * 0.8 + z + 1.9) < 0.3 && z < -0.3) ? T.white[4] : paper[2]; });
    for (const s of [-1, 1]) h.add("root", [s * 3.7 - 0.7, 0, -2.6], [s * 3.7 + 0.7, 1.4, 2.6], mat(paper, { lift: 0.1 }));
  }),
  make("loot-hay", (h) => { h.add("root", [-3.4, 0, -2.2], [3.4, 4, 2.2], bound(0, 3.4)); for (const [x, y, z, a] of [[-3.2, 3.2, 1, 20], [2.8, 3.4, -0.8, -24], [0.4, 3.7, 0.6, 8]]) h.add("root", [x - 1, y, z - 0.3], [x + 1, y + 0.7, z + 0.3], straw, [0, a, a]); }),
  make("loot-feed", (h) => { const sack = cloth(from("#d9b988")); h.add("root", [-2.6, 0, -2.1], [2.6, 4.6, 2.1], sack), h.add("root", [-3, 0.6, -1.8], [3, 3.6, 1.8], sack), h.add("root", [-2.2, 4.5, -1.7], [2.2, 5.3, 1.7], mat(C.gold, { grain: 0.6 })), h.add("root", [-1.2, 1.5, 2], [1.2, 3.5, 2.35], (t) => (Math.abs(t.x) < 0.5 || t.y > 2.8 ? C.gold[3] : T.cream[3])); }),
];

// ---- 양: 둥글고 두꺼운 털, 털 없는 얼굴과 다리
export const sheepBones = frame({ leg: 6.4, fore: -3.2, hind: 4.4, wide: 2.2, knee: 3, neck: [0, 9.6, -4.6], head: [0, 12, -7], jaw: [0, 10.6, -8.2], ear: [2, 13.2, -7.4], tail: [0, 10.4, 6.6] });
/** 양의 몸. 숫양은 뿔이 감겨 있고, 털을 깎으면 몸이 홀쭉하다. */
export const sheepBoxes = (wool: Ramp, face: Ramp, { ram = false, bald = false } = {}): ModelDef["boxes"] => {
  const b = sculpt(), curl: Paint = (t) => { const n = hash(Math.floor(t.x * 0.75 + t.nx * 7), Math.floor(t.y * 0.8), Math.floor(t.z * 0.75) + t.nz * 5); return pick(wool, cel(t, { low: 1 }) + (n < 0.26 ? -0.22 : n > 0.84 ? 0.2 : 0)); };
  // 깎은 자리에는 짧은 털과 가위가 지나간 줄이 남는다
  const nap: Paint = (t) => pick(wool, cel(t, { low: 0.9 }) + 0.1 - ((((t.z * 0.8 + t.y * 0.3) % 2.4) + 2.4) % 2.4 < 0.7 ? 0.16 : 0));
  if (bald) b.add("body", [-3, 6, -4.6], [3, 11, 5.6], nap), b.add("body", [-3.4, 6.8, -3.6], [3.4, 10.2, 4.8], nap), b.add("body", [-2.3, 5.5, -3.4], [2.3, 11.5, 4.6], nap), b.add("tail", [-0.8, 8, 5.4], [0.8, 10.8, 6.8], nap, [-24, 0, 0], [0, 10.4, 6]), b.add("neck", [-1.8, 8.4, -7], [1.8, 12.8, -4], nap, [12, 0, 0], [0, 10, -5]);
  else {
    b.add("body", [-4.6, 5.4, -5], [4.6, 12.2, 6], curl), b.add("body", [-5.3, 6.6, -4], [5.3, 11.2, 5], curl), b.add("body", [-3.8, 4.8, -4], [3.8, 13.1, 5], curl), b.add("body", [-3.7, 6.4, -6], [3.7, 11.6, 6.9], curl);
    b.add("tail", [-1.2, 8, 6.4], [1.2, 11, 8.2], curl, [-24, 0, 0], [0, 10.4, 6.6]);
    b.add("neck", [-2.6, 8, -7.4], [2.6, 13.2, -4], curl, [12, 0, 0], [0, 10, -5]);
  }
  b.add("head", [-2, 10.6, -10.8], [2, 14.4, -6.4], mat(face)), b.add("head", [-1.5, 10.5, -12.2], [1.5, 13, -10.4], mat(face));
  bald ? b.add("head", [-1.7, 14, -8.8], [1.7, 15, -6], nap) : (b.add("head", [-2.5, 13.4, -9], [2.5, 16, -5.6], curl), b.add("head", [-1.7, 13.9, -10.1], [1.7, 15.2, -8.6], curl));
  b.add("head", [-0.9, 11.7, -12.5], [0.9, 12.4, -12], flat(face[0]));
  b.add("jaw", [-1.2, 9.8, -11.6], [1.2, 10.7, -7.6], mat(face, { lift: -0.08 }));
  b.pair("head", [1.95, 12.5, -9.7], [2.1, 13.3, -8.9], flat(hex("#241c2c")));
  b.pair("earR", [2, 12.6, -8], [5, 13.6, -6.7], mat(face), [0, 0, -18], [2, 13.2, -7.4]);
  if (ram) {
    // 감긴 뿔: 위로 나와 뒤로 돌아 뺨 옆으로 내려온다
    const horn = from("#c9b28c"), ring: Paint = (t) => pick(horn, cel(t) - (((Math.floor(t.y * 1.2) + Math.floor(t.z * 1.2)) % 2 + 2) % 2 ? 0.18 : 0));
    b.pair("head", [1.2, 14.4, -8.6], [4.2, 16.6, -6.2], ring), b.pair("head", [2.8, 14.6, -6.8], [5, 16.4, -4.2], ring), b.pair("head", [3.3, 11.4, -5.4], [5.3, 15.2, -3.5], ring), b.pair("head", [3.6, 10.2, -7.6], [5.4, 12, -4.2], ring), b.pair("head", [3.8, 10.8, -9], [5.2, 12.6, -7.4], ring);
  }
  legs(b, bald ? nap : curl, mat(face), mat(from("#4d3f47")), bald ? 1.9 : 2.2);
  return b.boxes;
};
const sheep = (name: string, wool: Ramp, face: Ramp): ModelDef => grown(name, sheepBoxes(wool, face), sheepBones);
// ---- 닭: 두 다리, 볏과 턱볏, 부채꼴 꼬리
const hen = (name: string, body: Ramp, wing: Ramp, tail: Ramp, kind: "hen" | "cock" | "chick" = "hen", hackle = body): ModelDef => {
  const b = sculpt(), red = mat(from("#d8433f")), yolk = mat(from("#e9a63a")), plume = (r: Ramp): Paint => (t) => pick(r, cel(t, { low: 0.6 }) + (Math.floor(t.y * 1.1 + Math.floor(t.z * 0.9 + t.x) * 0.5) % 2 ? -0.12 : 0.04));
  const legs2 = (): void => { b.pair("legR", [0.65, 0.3, -0.05], [1.15, 3, 0.45], yolk), b.pair("legR", [0.35, 0, -1.2], [1.45, 0.4, 0.4], yolk); }, eye = flat(hex("#241c2c"));
  if (kind === "chick") {
    // 병아리: 솜뭉치 두 개. 머리가 크고 볏이 없다. 게임에서 반으로 줄이므로 크게 그린다
    b.add("body", [-2.1, 1.8, -2], [2.1, 5.4, 2.4], plume(body)), b.add("body", [-1.7, 2.1, -2.5], [1.7, 5, 2.9], plume(body)), b.add("body", [-2.5, 2.4, -1.4], [2.5, 4.6, 1.8], plume(body));
    b.add("head", [-1.9, 4.8, -3.6], [1.9, 8.4, 0], plume(hackle)), b.add("head", [-1.5, 5.2, -4], [1.5, 7.9, 0.4], plume(hackle)), b.add("head", [-0.7, 6, -5], [0.7, 6.9, -3.8], yolk);
    b.pair("head", [1.87, 6.5, -3], [1.98, 7.2, -2.3], eye);
    b.pair("wingR", [2.3, 2.8, -0.9], [2.9, 4.4, 1.3], plume(wing)), b.add("tail", [-0.8, 3.6, 2.4], [0.8, 5, 3.6], plume(tail)), legs2();
  } else {
    b.add("body", [-1.9, 2.6, -2], [1.9, 5.9, 2.7], plume(body)), b.add("body", [-2.2, 3.1, -1.4], [2.2, 5.3, 2], plume(body)), b.add("body", [-1.5, 3.2, -2.7], [1.5, 5.5, 3.2], plume(body));
    b.add("neck", [-1.2, 4.6, -2.7], [1.2, 7.6, -0.7], plume(hackle), [-6, 0, 0], [0, 5, -1.6]);
    b.add("head", [-1.15, 6.9, -3], [1.15, 9, -0.9], plume(hackle)), b.add("head", [-0.5, 7.5, -4.2], [0.5, 8.2, -2.9], yolk);
    b.pair("head", [1.13, 7.8, -2.6], [1.22, 8.3, -2.1], eye);
    b.pair("wingR", [1.95, 3.4, -1.4], [2.6, 5.4, 1.7], plume(wing)), b.pair("wingR", [1.95, 3.6, 1.4], [2.45, 4.9, 2.8], plume(tail)), legs2();
    if (kind === "cock") {
      // 수탉: 큰 볏과 턱볏, 목의 깃, 휘어 늘어지는 긴 꽁지깃
      for (const [z, y, w] of [[-3.1, 10.2, 0.8], [-2.3, 11, 0.8], [-1.5, 10.7, 0.8], [-0.8, 9.9, 0.6]]) b.add("head", [-0.35, 8.7, z], [0.35, y, z + w], red);
      b.pair("head", [0.1, 5.8, -3.5], [0.65, 7.5, -2.8], red), b.add("neck", [-1.6, 4.4, -2.9], [1.6, 6.2, -0.4], plume(hackle), [-6, 0, 0], [0, 5, -1.6]);
      for (const [x, a, y, z, k] of [[0, 0, 10.4, 4.6, 18], [-0.7, 9, 9.8, 4.4, 24], [0.7, -9, 9.8, 4.4, 24], [-1.2, 20, 8.4, 4, 36], [1.2, -20, 8.4, 4, 36]]) b.add("tail", [x - 0.42, 4.8, 2.4], [x + 0.42, y, z - 0.9], plume(tail), [k, 0, a], [x, 5, 2.8]);
      for (const s of [-1, 1]) b.add("tail", [s * 0.7 - 0.35, 7.2, 5.4], [s * 0.7 + 0.35, 9.4, 6.4], plume(tail), [62, 0, 0], [s * 0.7, 8.4, 5.8]);
    } else {
      b.add("head", [-0.35, 6.5, -3.4], [0.35, 7.5, -2.8], red);
      for (const [z, y] of [[-2.8, 9.7], [-2, 10.2], [-1.3, 9.6]]) b.add("head", [-0.3, 8.8, z], [0.3, y, z + 0.65], red);
      for (const [x, a, y] of [[0, 0, 9.2], [-0.75, 12, 8.6], [0.75, -12, 8.6]]) b.add("tail", [x - 0.45, 4.6, 2.4], [x + 0.45, y, 4], plume(tail), [16, 0, a], [x, 5, 2.8]);
    }
  }
  const len = (l: number, a: number, off: number): Key[] => [0, 0.25, 0.5, 0.75, 1].map((k) => [k * l, Math.sin((k + off) * 6.2832) * a, 0, 0]), run = (l: number, a: number, extra: AnimDef["tracks"]): AnimDef["tracks"] => ({ legR: { rot: len(l, a, 0) }, legL: { rot: len(l, a, 0.5) }, ...extra }), hold = (r: V3): Key[] => [[0, ...r], [1, ...r]];
  const flap = (l: number): AnimDef["tracks"] => ({ wingR: { rot: [[0, 0, 0, 78], [l / 2, 0, 0, 20], [l, 0, 0, 78]] }, wingL: { rot: [[0, 0, 0, -78], [l / 2, 0, 0, -20], [l, 0, 0, -78]] } });
  const hold2 = (r: V3): Key[] => [[0, ...r], [2.4, ...r]], fold: AnimDef["tracks"] = Object.fromEntries(["legR", "legL"].map((k) => [k, { rot: [[0, 84, 0, 0], [0.9, 84, 0, 0]] as Key[], pos: [[0, 0, -2.4, 0], [0.9, 0, -2.4, 0]] as Key[] }]));
  return { name, density: 2, boxes: b.boxes, bones: [
    { name: "root", pivot: [0, 0, 0] }, { name: "body", parent: "root", pivot: [0, 3, 0] }, { name: "neck", parent: "body", pivot: [0, 5, -1.5] }, { name: "head", parent: "neck", pivot: [0, 7.2, -1.9] }, { name: "tail", parent: "body", pivot: [0, 5, 2.6] },
    ...(["R", "L"] as const).flatMap((s) => { const k = s === "R" ? 1 : -1; return [{ name: `wing${s}`, parent: "body", pivot: [2 * k, 5.2, -0.6] as V3 }, { name: `leg${s}`, parent: "root", pivot: [0.9 * k, 3, 0.2] as V3 }]; }),
  ], anims: [
    // 고개를 이리저리 돌린다
    { name: "idle", length: 2.4, loop: "loop", tracks: { neck: { rot: [[0, 0, 0, 0], [0.7, 0, 0, 0], [0.78, 0, 24, 0], [1.4, 0, 24, 0], [1.48, 4, -20, 0], [2.1, 4, -20, 0], [2.18, 0, 0, 0], [2.4, 0, 0, 0]] }, body: { scale: [[0, 1, 1, 1], [1.2, 1.02, 1.015, 1], [2.4, 1, 1, 1]] } } },
    // 몸을 숙여 땅을 두 번 쪼고 고개를 든다
    { name: "graze", length: 1.6, loop: "loop", tracks: { body: { rot: [[0, 0, 0, 0], [0.2, -30, 0, 0], [0.9, -30, 0, 0], [1.1, 0, 0, 0], [1.6, 0, 0, 0]] }, neck: { rot: [[0, 0, 0, 0], [0.24, -62, 0, 0], [0.36, -88, 0, 0], [0.48, -58, 0, 0], [0.6, -88, 0, 0], [0.74, -58, 0, 0], [1.05, 0, 0, 0], [1.6, 0, 0, 0]] }, tail: { rot: [[0, 0, 0, 0], [0.3, -10, 0, 0], [1.1, 0, 0, 0], [1.6, 0, 0, 0]] } } },
    // 걸을 때마다 고개가 앞으로 나간다
    { name: "walk", length: 0.5, loop: "loop", tracks: run(0.5, 34, { neck: { pos: [[0, 0, 0, 0.4], [0.12, 0, 0, -0.5], [0.25, 0, 0, 0.4], [0.37, 0, 0, -0.5], [0.5, 0, 0, 0.4]] }, body: { rot: [[0, 0, 0, 4], [0.25, 0, 0, -4], [0.5, 0, 0, 4]] } }) },
    { name: "run", length: 0.26, loop: "loop", tracks: run(0.26, 56, { ...flap(0.26), neck: { rot: [[0, -18, 0, 0], [0.26, -18, 0, 0]] }, body: { pos: [[0, 0, 0, 0], [0.065, 0, 0.7, 0], [0.13, 0, 0, 0], [0.195, 0, 0.7, 0], [0.26, 0, 0, 0]] } }) },
    // 앉기: 다리를 접고 몸을 부풀린다. 자기: 고개를 날개에 묻는다
    { name: "sit", length: 2.4, loop: "loop", tracks: { ...fold, body: { pos: hold2([0, -2.3, 0]), scale: [[0, 1.08, 0.96, 1.06], [1.2, 1.12, 0.98, 1.08], [2.4, 1.08, 0.96, 1.06]] }, neck: { rot: [[0, 0, 0, 0], [0.9, 0, 0, 0], [1, 0, 26, 0], [1.6, 0, 26, 0], [1.7, 0, -14, 0], [2.2, 0, -14, 0], [2.4, 0, 0, 0]] } } },
    { name: "sleep", length: 2.4, loop: "loop", tracks: { ...fold, body: { pos: hold2([0, -2.3, 0]), scale: [[0, 1.1, 0.96, 1.08], [1.2, 1.15, 1, 1.1], [2.4, 1.1, 0.96, 1.08]] }, neck: { rot: hold2([18, 118, 0]), pos: hold2([0, -0.9, 0.6]) } } },
    // 모래 목욕: 옆으로 누워 날개와 다리로 흙을 끼얹는다
    { name: "bath", length: 0.9, loop: "loop", tracks: { ...fold, body: { pos: [[0, 0, -2.3, 0], [0.9, 0, -2.3, 0]], rot: [[0, 0, 0, 26], [0.22, 0, 10, 40], [0.45, 0, 0, 26], [0.67, 0, -10, 40], [0.9, 0, 0, 26]] }, wingR: { rot: [[0, 0, 0, 20], [0.11, 0, 0, 80], [0.22, 0, 0, 20], [0.33, 0, 0, 80], [0.45, 0, 0, 20], [0.9, 0, 0, 20]] }, wingL: { rot: [[0, 0, 0, -20], [0.45, 0, 0, -20], [0.56, 0, 0, -80], [0.67, 0, 0, -20], [0.78, 0, 0, -80], [0.9, 0, 0, -20]] }, neck: { rot: [[0, -30, 0, 0], [0.45, -46, 20, 0], [0.9, -30, 0, 0]] } } },
    // 울기: 목을 뽑고 고개를 젖힌다
    { name: "crow", length: 1.7, loop: "hold", tracks: { body: { rot: [[0, 0, 0, 0], [0.25, 22, 0, 0], [1.35, 22, 0, 0], [1.7, 0, 0, 0]] }, neck: { rot: [[0, 0, 0, 0], [0.25, 24, 0, 0], [1.3, 28, 0, 0], [1.7, 0, 0, 0]], pos: [[0, 0, 0, 0], [0.25, 0, 0.8, 0], [1.3, 0, 0.9, 0], [1.7, 0, 0, 0]] }, head: { rot: [[0, 0, 0, 0], [0.3, 26, 0, 0], [0.6, 18, 0, 0], [0.8, 30, 0, 0], [1.3, 24, 0, 0], [1.7, 0, 0, 0]] }, wingR: { rot: [[0, 0, 0, 0], [0.15, 0, 0, 40], [0.3, 0, 0, 6], [1.7, 0, 0, 0]] }, wingL: { rot: [[0, 0, 0, 0], [0.15, 0, 0, -40], [0.3, 0, 0, -6], [1.7, 0, 0, 0]] } } },
    { name: "down", length: 1, loop: "loop", tracks: { body: { pos: hold([0, -2.4, 0]) }, neck: { rot: hold([-24, 0, 0]) }, legR: { rot: hold([80, 0, 0]), pos: hold([0, -2.4, 0]) }, legL: { rot: hold([80, 0, 0]), pos: hold([0, -2.4, 0]) } } },
  ] };
};
const soot = from("#5a4a52");
export const ranch: ModelDef[] = [
  ...places,
  sheep("sheep", from("#f1eadb"), from("#e3c9ae")), sheep("sheep-1", from("#f1eadb"), soot), sheep("sheep-2", from("#a98b74"), from("#6b5148")),
  hen("chicken", from("#f5efe4"), from("#e9dfcf"), from("#d8cbb8")), hen("chicken-1", from("#b5713f"), from("#94552f"), from("#4a4a48")), hen("chicken-2", from("#55505e"), from("#454152"), from("#38484c")),
  hen("rooster", from("#f3ece0"), from("#e2d4c0"), from("#d8cdbd"), "cock", from("#f0d9a6")), hen("rooster-1", from("#a8582f"), from("#7a3f2a"), from("#2f5a4c"), "cock", from("#e39a3c")), hen("rooster-2", from("#4b4656"), from("#3a3548"), from("#2c5560"), "cock", from("#c98a34")),
  hen("chick", from("#f6d25c"), from("#eec04a"), from("#eec04a"), "chick"), hen("chick-1", from("#dba860"), from("#b98246"), from("#a8743c"), "chick"), hen("chick-2", from("#7d6f70"), from("#6a5c60"), from("#5c5056"), "chick", from("#e6cf8a")),
];
