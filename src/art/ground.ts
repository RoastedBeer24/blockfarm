// 땅 그림. 네모 칸이 드러나지 않게 한 장으로 이어 칠한다 (한 칸 32픽셀, pixelfx의 화가와 노이즈).
import { at, noise2, ramp } from "pixelfx";
import { paint, type Pix } from "./pix";

export const TILE = 32;
export interface Land { w: number; h: number; path: [number, number][][]; field: [number, number][]; wet: (x: number, y: number) => boolean; /** 물가까지의 거리 (칸). 못 안쪽이면 음수다. */ shore?: (x: number, y: number) => number; /** 돌을 깐 칸인가. */ paved?: (x: number, z: number) => boolean }

const GRASS = ramp(["#5d9a58", "#6daa5c", "#7eb962", "#90c56a", "#a5d177"]);
const SAND = ramp(["#b98d62", "#cfa676", "#e0bd8c", "#ecd0a2", "#f6e2ba"]);
const SOIL = ramp(["#5b3a34", "#70483a", "#875a45", "#9f6e52", "#b98663"]);
const WET = ramp(["#402b33", "#4f3437", "#61413c", "#745042", "#89624c"]);
const MUD = ramp(["#3d4a4a", "#56605a", "#75755f", "#97896a", "#b89f78"]);
const CLIFF = ramp(["#6b4a4a", "#87604f", "#a37a5c", "#bd976f", "#d6b486"]);
const rnd = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const step = (r: number[], v: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(v)))];

function toLine(px: number, py: number, line: [number, number][]): number {
  let best = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t));
  }
  return best;
}

/** 밭의 한 픽셀. 밭이 아니면 0. 이랑과 가장자리가 세계의 자리로 정해지므로 칸마다 따로 칠해도 이어진다. */
const MUCK = ramp(["#2e211d", "#3d2c23", "#4d3a29", "#61492f", "#7a6238"]), CINDER = ramp(["#6d6a70", "#86838a", "#9d9aa0", "#b4b1b5", "#cac7c9"]);
function soilAt(x: number, y: number, has: (cx: number, cy: number) => boolean, wet: (x: number, y: number) => boolean, rich?: (cx: number, cy: number) => string | undefined): number {
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE), me = has(cx, cy);
  let d = 20;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (has(cx + i, cy + j) === me) continue;
    const ex = i < 0 ? x - cx * TILE : i > 0 ? (cx + 1) * TILE - x : 0, ey = j < 0 ? y - cy * TILE : j > 0 ? (cy + 1) * TILE - y : 0;
    d = Math.min(d, Math.hypot(ex, ey));
  }
  const edge = noise2(x / 13, y / 13, 21) * 4 + noise2(x / 4, y / 4, 22) * 1.8, e = (me ? d : -d) + edge * 0.7 + 1;
  if (e <= 0) return e > -3.4 && rnd(Math.floor(x / 2), Math.floor(y / 2), 4) < 0.3 ? SOIL[3] : 0;
  if (e < 1.6) return SOIL[0];
  // 이랑은 칸을 가로질러 구불구불 이어진다
  const wave = y + noise2(x / 46, y / 90, 31) * 5, f = (((wave % 16) + 16) % 16) / 16, R = wet((x + edge * 1.5) / TILE, (y + edge * 1.5) / TILE) ? WET : SOIL;
  let s = f < 0.16 ? 0.4 : f < 0.34 ? 1.4 : f < 0.62 ? 3 : f < 0.8 ? 2.2 : 1.2;
  s += noise2(x / 5, y / 3, 33) * 0.55;
  if (rnd(Math.floor(x / 3), Math.floor(y / 2), 35) < 0.05) s += 1;
  // 거름: 퇴비는 검은 흙덩이로, 재는 옅은 잿빛으로 고랑에 흩어져 있다
  const add = e > 3.4 && rich?.(cx, cy);
  if (add) {
    const bx = Math.floor(x / 3), by = Math.floor(y / 3), k = rnd(bx, by, add === "ash" ? 37 : 36), patch = noise2(x / 9, y / 7, 38);
    if (add === "compost" && k < 0.42 + patch * 0.3) return step(MUCK, (k < 0.08 ? 3.6 : 1.2) + (f > 0.34 && f < 0.7 ? 0.8 : 0));
    if (add === "ash" && k < 0.34 + patch * 0.45) return step(CINDER, (R === WET ? 0.4 : 1.6) + (f > 0.34 && f < 0.7 ? 0.9 : 0));
  }
  return step(R, e < 3.4 ? Math.min(s, 1) : s);
}
/** 칸 둘레로 삐져나오는 가장자리 (픽셀). */
export const BRIM = 5;
/** 밭 한 칸의 그림 (한 변 TILE + BRIM * 2). */
export const paintPlot = (cx: number, cy: number, has: (x: number, y: number) => boolean, wet: (x: number, y: number) => boolean, rich?: (cx: number, cy: number) => string | undefined): Pix => {
  const n = TILE + BRIM * 2;
  return paint(n, n, 0, 0, (p) => p.shade(0, 0, n, n, (sx, sy) => soilAt(cx * TILE - BRIM + Math.floor(sx), cy * TILE - BRIM + Math.floor(sy), has, wet, rich)));
};

const SLAB = ramp(["#6f7183", "#888a9c", "#a2a3b2", "#b9bac6", "#d0d1da"]);
const GRIT = ramp(["#8d8073", "#a09283", "#b0a292", "#bfb1a0", "#cdc1b1"]);
/** 깐 길의 한 픽셀. 돌길은 모양이 다른 판돌이 맞물리고, 자갈길은 잔돌이 흩어져 있다. 이웃한 길끼리는 이어진다. */
function floorPixel(x: number, y: number, kind: "pave" | "gravel", at: (cx: number, cy: number) => string | undefined, gap = SOIL[1]): number {
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE), me = at(cx, cy) === kind;
  let d = 20;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (!!at(cx + i, cy + j) === me) continue;
    const ex = i < 0 ? x - cx * TILE : i > 0 ? (cx + 1) * TILE - x : 0, ey = j < 0 ? y - cy * TILE : j > 0 ? (cy + 1) * TILE - y : 0;
    d = Math.min(d, Math.hypot(ex, ey));
  }
  if (!me) return 0;
  const e = d + noise2(x / 9, y / 9, 71) * 2.2 + noise2(x / 3, y / 3, 72) * 1;
  if (e < 1.2) return 0;
  if (kind === "gravel") {
    if (e < 2.6) return GRIT[0];
    const bx = Math.floor(x / 4), by = Math.floor((y + (bx % 2) * 2) / 4), u = x - bx * 4 - 1.5, v = y + (bx % 2) * 2 - by * 4 - 1.5, k = rnd(bx, by, 73);
    if (k < 0.62 && u * u + v * v < 2.6 + k * 2) return step(GRIT, (k < 0.2 ? 3.4 : 2.6) + (v < 0 ? 0.4 : v > 1 ? -0.8 : 0));
    return step(GRIT, 1.6 + noise2(x / 12, y / 12, 74) * 0.7);
  }
  // 판돌: 가까운 씨앗점 둘의 거리 차로 틈을 낸다
  const S = 13, gx = Math.floor(x / S), gy = Math.floor(y / S);
  let a = 1e9, b = 1e9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const px = (gx + i + 0.18 + rnd(gx + i, gy + j, 75) * 0.64) * S, py = (gy + j + 0.18 + rnd(gx + i, gy + j, 76) * 0.64) * S, q = Math.hypot(px - x, (py - y) * 1.1);
    if (q < a) (b = a), (a = q), (id = rnd(gx + i, gy + j, 77));
    else if (q < b) b = q;
  }
  if (b - a < 1.5) return e < 3 ? 0 : gap;
  return step(SLAB, 1.7 + id * 1.7 + (b - a < 2.8 ? -0.8 : 0) + noise2(x / 5, y / 5, 78) * 0.5);
}
/** 길 한 칸의 그림. */
export const paintFloor = (cx: number, cy: number, kind: "pave" | "gravel", at: (cx: number, cy: number) => string | undefined): Pix => {
  const n = TILE + BRIM * 2;
  return paint(n, n, 0, 0, (p) => p.shade(0, 0, n, n, (sx, sy) => floorPixel(cx * TILE - BRIM + Math.floor(sx), cy * TILE - BRIM + Math.floor(sy), kind, at)));
};

/** from부터 to까지의 줄(칸)만 칠할 수도 있다. 큰 땅을 여러 번에 나눠 칠할 때 쓴다. */
export function paintGround(land: Land, from = 0, to = land.h): Pix {
  // 돌을 깐 칸을 한 번만 셈해 둔다
  const stone = land.paved ? Uint8Array.from({ length: land.w * land.h }, (_, i) => +land.paved!((i % land.w) + 0.5, Math.floor(i / land.w) + 0.5)) : null, laid = (a: number, b: number) => (stone && a >= 0 && b >= 0 && a < land.w && b < land.h && stone[b * land.w + a] ? "pave" : undefined);
  const tilled = new Set(land.field.map(([x, y]) => x + "," + y)), has = (x: number, y: number) => tilled.has(x + "," + y);
  // 길과 못은 가까운 칸에서만 픽셀마다 잰다
  const close = Array.from({ length: land.w * land.h }, (_, i) => land.path.some((l) => toLine((i % land.w) + 0.5, Math.floor(i / land.w) + 0.5, l) < 2.6)), wetland = Array.from({ length: land.w * land.h }, (_, i) => !!land.shore && land.shore((i % land.w) + 0.5, Math.floor(i / land.w) + 0.5) < 1.4);
  return paint(land.w * TILE, (to - from) * TILE, 0, 0, (p) =>
    p.shade(0, 0, land.w * TILE, (to - from) * TILE, (sx, sy) => {
      const x = Math.floor(sx), y = Math.floor(sy) + from * TILE;
      // 풀: 넓게 번지는 밝기에, 잎이 난 자국을 드문드문
      const wide = noise2(x / 110, y / 110, 3) * 0.9 + noise2(x / 34, y / 34, 5) * 0.55;
      let g = 2 + wide + (rnd(x, y) - 0.5) * 0.35;
      const tx = Math.floor(x / 7), ty = Math.floor(y / 6), r = rnd(tx, ty, 9);
      if (r < 0.16) {
        const u = x - tx * 7, v = y - ty * 6;
        if ((u === 1 && v < 3) || (u === 4 && v > 0 && v < 4) || (u === 2 && v === 3) || (u === 3 && v === 4)) g += r < 0.09 ? 1 : -1;
      }
      const cell = Math.floor(y / TILE) * land.w + Math.floor(x / TILE), grass = step(GRASS, g), edge = !close[cell] && !wetland[cell] ? 0 : noise2(x / 13, y / 13, 21) * 4 + noise2(x / 4, y / 4, 22) * 1.8;

      // 연못: 물가에 모래가 드러나고, 안으로 갈수록 어두운 진흙 바닥이 된다
      if (land.shore && wetland[cell]) {
        const d = land.shore(x / TILE, y / TILE) + edge * 0.018;
        if (d < 0.16) {
          if (d > 0.1) return SAND[0];
          if (d > -0.3) return step(SAND, 2 + noise2(x / 9, y / 9, 61) * 1.1 + (rnd(Math.floor(x / 3), Math.floor(y / 3), 62) < 0.08 ? 1 : 0));
          return step(MUD, 3.4 + d * 1.9 + noise2(x / 12, y / 12, 63) * 0.9 + (rnd(Math.floor(x / 4), Math.floor(y / 4), 64) < 0.07 ? 1 : 0));
        }
      }
      const dirt = soilAt(x, y, has, land.wet);
      if (dirt) return dirt;
      if (stone && stone[cell]) { const q = floorPixel(x, y, "pave", laid, SLAB[0]); if (q) return q; }

      // 흙길: 가장자리는 풀이 들쭉날쭉 파고든다
      if (!close[cell]) return grass;
      let q = 1e9;
      for (const l of land.path) q = Math.min(q, toLine(x / TILE, y / TILE, l) * TILE);
      const e = 21 + edge * 1.3 - q;
      if (e > 0) {
        if (e < 2) return SAND[0];
        let s = 2.4 + noise2(x / 26, y / 26, 41) * 0.8 + (e < 6 ? -0.7 : 0) + (rnd(x, y, 6) - 0.5) * 0.4;
        const bx = Math.floor(x / 11), by = Math.floor(y / 9);
        if (rnd(bx, by, 43) < 0.13) {
          const u = x - bx * 11 - 5, v = y - by * 9 - 4;
          if (u * u + v * v * 1.6 < 8) s = v < 0 ? 4 : v > 1 ? 1 : 3;
        }
        return step(SAND, s);
      }
      return e > -3 ? step(GRASS, g - 1) : grass;
    }),
  );
}

/** 절벽의 옆면. 위는 풀이 늘어지고 아래로 흙과 돌이 층진다. */
export function paintCliff(w: number, h: number): Pix {
  return paint(w, h, 0, 0, (p) =>
    p.shade(0, 0, w, h, (sx, sy) => {
      const x = Math.floor(sx), y = Math.floor(sy), hang = 4 + Math.floor(rnd(Math.floor(x / 3), 1) * 6);
      if (y < hang) return step(GRASS, y < 2 ? 3 : y === hang - 1 ? 0 : 1.4);
      // 결이 가로로 흐르는 바위층. 층의 높이와 금이 들쭉날쭉하다
      const layer = y + noise2(x / 22, 3, 51) * 5, band = Math.floor(layer / 12), v = layer - band * 12;
      const lump = noise2((x + band * 37) / 9, band * 5.3, 52);
      let s = 1.9 + lump * 1.5 + (v < 2 ? 1 : v > 10 ? -1.3 : 0) + noise2(x / 3, y / 2, 53) * 0.35;
      if (Math.abs(lump) < 0.05 && v > 3) s -= 1;
      if (y < hang + 3) s -= 1;
      return at(CLIFF, Math.max(0, Math.min(1, Math.round(s) / 4)));
    }),
  );
}
