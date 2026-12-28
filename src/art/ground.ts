// 땅 그림. 네모 칸이 드러나지 않게 한 장으로 이어 칠한다 (한 칸 32픽셀, pixelfx의 화가와 노이즈).
import { at, noise2, ramp } from "pixelfx";
import { paint, type Pix } from "./pix";

export const TILE = 32;
export type FieldStyle = "flow" | "grid";
export interface Land { w: number; h: number; path: [number, number][][]; field: [number, number][]; wet: (x: number, y: number) => boolean }

const GRASS = ramp(["#5d9a58", "#6daa5c", "#7eb962", "#90c56a", "#a5d177"]);
const SAND = ramp(["#b98d62", "#cfa676", "#e0bd8c", "#ecd0a2", "#f6e2ba"]);
const SOIL = ramp(["#5b3a34", "#70483a", "#875a45", "#9f6e52", "#b98663"]);
const WET = ramp(["#402b33", "#4f3437", "#61413c", "#745042", "#89624c"]);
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

export function paintGround(land: Land, style: FieldStyle): Pix {
  const tilled = new Set(land.field.map(([x, y]) => x + "," + y)), has = (x: number, y: number) => tilled.has(x + "," + y);
  /** 갈아 둔 칸들의 가장자리까지의 거리(픽셀). 안쪽이 양수. */
  const inside = (x: number, y: number) => {
    const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE), me = has(cx, cy);
    let d = 20;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (has(cx + i, cy + j) === me) continue;
      const ex = i < 0 ? x - cx * TILE : i > 0 ? (cx + 1) * TILE - x : 0, ey = j < 0 ? y - cy * TILE : j > 0 ? (cy + 1) * TILE - y : 0;
      d = Math.min(d, Math.hypot(ex, ey));
    }
    return me ? d : -d;
  };
  return paint(land.w * TILE, land.h * TILE, 0, 0, (p) =>
    p.shade(0, 0, land.w * TILE, land.h * TILE, (sx, sy) => {
      const x = Math.floor(sx), y = Math.floor(sy);
      // 풀: 넓게 번지는 밝기에, 잎이 난 자국을 드문드문
      const wide = noise2(x / 110, y / 110, 3) * 0.9 + noise2(x / 34, y / 34, 5) * 0.55;
      let g = 2 + wide + (rnd(x, y) - 0.5) * 0.35;
      const tx = Math.floor(x / 7), ty = Math.floor(y / 6), r = rnd(tx, ty, 9);
      if (r < 0.16) {
        const u = x - tx * 7, v = y - ty * 6;
        if ((u === 1 && v < 3) || (u === 4 && v > 0 && v < 4) || (u === 2 && v === 3) || (u === 3 && v === 4)) g += r < 0.09 ? 1 : -1;
      }
      const grass = step(GRASS, g), edge = noise2(x / 13, y / 13, 21) * 4 + noise2(x / 4, y / 4, 22) * 1.8;

      // 밭
      const d = inside(x, y), cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
      if (style === "flow") {
        const e = d + edge * 0.7 + 1;
        if (e > 0 || (e > -3.4 && rnd(Math.floor(x / 2), Math.floor(y / 2), 4) < 0.3)) {
          if (e <= 0) return SOIL[3];
          if (e < 1.6) return SOIL[0];
          // 이랑은 칸을 가로질러 구불구불 이어진다
          const wave = y + noise2(x / 46, y / 90, 31) * 5, f = (((wave % 16) + 16) % 16) / 16;
          const wet = land.wet((x + edge * 1.5) / TILE, (y + edge * 1.5) / TILE), R = wet ? WET : SOIL;
          let s = f < 0.16 ? 0.4 : f < 0.34 ? 1.4 : f < 0.62 ? 3 : f < 0.8 ? 2.2 : 1.2;
          s += noise2(x / 5, y / 3, 33) * 0.55;
          if (rnd(Math.floor(x / 3), Math.floor(y / 2), 35) < 0.05) s += 1;
          return step(R, e < 3.4 ? Math.min(s, 1) : s);
        }
      } else if (d > 0) {
        const u = x - cx * TILE, v = y - cy * TILE, m = Math.min(u, v, TILE - 1 - u, TILE - 1 - v);
        const R = land.wet(cx + 0.5, cy + 0.5) ? WET : SOIL;
        if (m < 1) return SOIL[0];
        if (m < 3) return step(R, v < 3 || u < 3 ? 4 : 1);
        const f = (v % 9) / 9;
        return step(R, (f < 0.25 ? 1 : f < 0.7 ? 3 : 2) + noise2(x / 5, y / 3, 33) * 0.5);
      }

      // 흙길: 가장자리는 풀이 들쭉날쭉 파고든다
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
