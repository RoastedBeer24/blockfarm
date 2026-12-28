// 코드로 그린 픽셀 그림 한 장. pixelfx의 프레임과 화가로 그린 뒤 RGBA 바이트로 굳힌 것이다.
// DOM을 쓰지 않으므로 브라우저(텍스처)와 Node(검수용 PNG) 양쪽에서 똑같이 돈다.

import { at, clamp, composite, createFrame, hex, noise2, painterFor, type Painter } from "pixelfx";

export interface Pix {
  w: number;
  h: number;
  /** RGBA, 곱하지 않은 알파. */
  data: Uint8ClampedArray;
}

/** 소품 한 개: 그림과, 그림 안에서 바닥에 닿는 점(발밑 가운데). */
export interface Sprite {
  pix: Pix;
  /** 발밑 기준점의 x, y (픽셀, 그림 왼쪽 위에서부터). */
  ax: number;
  ay: number;
}

export const INK = hex("#0e0b14");

export function makePix(w: number, h: number): Pix {
  return { w, h, data: new Uint8ClampedArray(w * h * 4) };
}

/** w x h 그림을 그린다. 화가의 원점 (0, 0)은 그림 안의 (ox, oy)에 놓인다. */
export function paint(w: number, h: number, ox: number, oy: number, draw: (p: Painter) => void): Pix {
  const f = createFrame(w, h);
  const p = painterFor(f);
  p.place(ox, oy);
  draw(p);
  const pix = makePix(w, h);
  composite(f, pix.data, null);
  return pix;
}

const alphaAt = (pix: Pix, x: number, y: number) => (x < 0 || y < 0 || x >= pix.w || y >= pix.h ? 0 : pix.data[(y * pix.w + x) * 4 + 3]);

/** 실루엣 바깥에 1픽셀 외곽선을 두른다. 그림 가장자리에 1픽셀 여백이 있어야 한다. */
export function outline(pix: Pix, color = INK, alpha = 255): Pix {
  const out = makePix(pix.w, pix.h);
  out.data.set(pix.data);
  const r = color & 255, g = (color >>> 8) & 255, b = (color >>> 16) & 255;
  for (let y = 0; y < pix.h; y++)
    for (let x = 0; x < pix.w; x++) {
      if (alphaAt(pix, x, y) > 40) continue;
      if (alphaAt(pix, x - 1, y) > 128 || alphaAt(pix, x + 1, y) > 128 || alphaAt(pix, x, y - 1) > 128 || alphaAt(pix, x, y + 1) > 128) {
        const i = (y * pix.w + x) * 4;
        out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = alpha;
      }
    }
  return out;
}

/** src를 dst의 (x, y)에 덮어 그린다. 알파가 절반을 넘는 픽셀만 옮긴다. */
export function blit(dst: Pix, src: Pix, x: number, y: number): void {
  for (let sy = 0; sy < src.h; sy++) {
    const dy = y + sy;
    if (dy < 0 || dy >= dst.h) continue;
    for (let sx = 0; sx < src.w; sx++) {
      const dx = x + sx;
      if (dx < 0 || dx >= dst.w) continue;
      const si = (sy * src.w + sx) * 4;
      if (src.data[si + 3] < 128) continue;
      const di = (dy * dst.w + dx) * 4;
      dst.data[di] = src.data[si]; dst.data[di + 1] = src.data[si + 1]; dst.data[di + 2] = src.data[si + 2]; dst.data[di + 3] = src.data[si + 3];
    }
  }
}

export function flipX(pix: Pix): Pix {
  const out = makePix(pix.w, pix.h);
  for (let y = 0; y < pix.h; y++)
    for (let x = 0; x < pix.w; x++) {
      const s = (y * pix.w + x) * 4, d = (y * pix.w + (pix.w - 1 - x)) * 4;
      out.data[d] = pix.data[s]; out.data[d + 1] = pix.data[s + 1]; out.data[d + 2] = pix.data[s + 2]; out.data[d + 3] = pix.data[s + 3];
    }
  return out;
}

/** 빛은 왼쪽 위에서 온다. 모든 그림이 이 방향을 따른다. */
export const LIGHT = { x: -0.55, y: -0.75 };

export interface BlobOpts {
  seed?: number;
  /** 가장자리의 울퉁불퉁함. 0이면 매끈한 타원. */
  rough?: number;
  /** 밝기 치우침. 양수면 밝게. */
  bias?: number;
  /** 가장자리 무늬의 잘기. */
  grain?: number;
}

/**
 * 빛을 받는 둥근 덩어리 하나. 나뭇잎 뭉치, 덤불, 자갈의 기본 단위다.
 * 색은 섞지 않고 ramp(어두움 → 밝음)의 한 단계를 고른다.
 */
export function blob(p: Painter, cx: number, cy: number, rx: number, ry: number, ramp: number[], o: BlobOpts = {}): void {
  const seed = o.seed ?? 1, rough = o.rough ?? 0.25, bias = o.bias ?? 0, grain = o.grain ?? 0.42;
  p.shade(cx - rx - 2, cy - ry - 2, cx + rx + 2, cy + ry + 2, (x, y) => {
    const nx = (x - cx) / rx, ny = (y - cy) / ry, d = nx * nx + ny * ny;
    const edge = 1 + noise2(x * grain, y * grain, seed) * rough;
    if (d > edge) return 0;
    const nz = Math.sqrt(Math.max(0, 1 - d / edge));
    const l = (nx * LIGHT.x + ny * LIGHT.y) * 0.62 + nz * 0.42 + bias + noise2(x * 0.7, y * 0.7, seed + 7) * 0.14;
    return at(ramp, clamp(l * 0.5 + 0.42));
  });
}

// pixelfx의 rect는 색 함수를 받지 않고, ellipse의 색 함수는 (거리, 각도)를 받는다.
// 좌표로 음영을 주려면 아래 둘을 쓴다.

/** 색을 좌표의 함수로 주는 사각형. fn(x, y)는 화가의 로컬 좌표를 받는다. */
export function fill(p: Painter, x: number, y: number, w: number, h: number, fn: (x: number, y: number) => number): void {
  p.shade(x, y, x + w, y + h, (lx, ly) => (lx < x || ly < y || lx >= x + w || ly >= y + h ? 0 : fn(lx, ly)));
}

/** 색을 중심에서의 거리(dx, dy 픽셀)의 함수로 주는 타원. */
export function oval(p: Painter, cx: number, cy: number, rx: number, ry: number, fn: (dx: number, dy: number) => number): void {
  p.shade(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => {
    const dx = x - cx, dy = y - cy;
    return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1 ? 0 : fn(dx, dy);
  });
}
