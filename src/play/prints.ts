// 야생동물이 남기는 흔적의 그림. pixelfx의 화가로 그린다 (앞이 위쪽이다).
import { hex, noise2, type Painter } from "pixelfx";
import * as THREE from "three";
import { paint } from "../art/pix";
import { pixelTexture } from "../render/models";
import type { Track } from "../sim/visits";

const SOIL = hex("#5b4334"), DEEP = hex("#432f28"), CLOD = hex("#7a5b43"), DARK = hex("#3c3954"), SHEEN = hex("#5c5784"), QUILL = hex("#b9b4c8");
const print = (n: number, draw: (p: Painter) => void): THREE.Texture => {
  const q = paint(n, n, n / 2, n / 2, draw), t = pixelTexture(new ImageData(new Uint8ClampedArray(q.data), q.w, q.h), 0);
  t.minFilter = THREE.NearestFilter;
  return t;
};
/** 갈라진 발굽 한 쌍. 왼발과 오른발이 어긋나 찍힌다. */
const hoof = (wide: number, long: number, dew: boolean) => print(16, (p) => { for (const [x, z] of [[-3, -3], [3, 3]]) p.shade(-8, -8, 8, 8, (a, b) => { const u = a - x, v = b - z; for (const s of [-1, 1]) if (Math.abs(u - s * wide) < wide * 0.75 && Math.abs(v) < long - Math.abs(u - s * wide) * 0.6) return v < 0 ? DEEP : SOIL; return dew && Math.abs(Math.abs(u) - wide * 1.6) < 0.6 && Math.abs(v - long - 0.8) < 0.7 ? SOIL : 0; }); });
export const PRINT: Record<Track["k"], THREE.Texture> = {
  crow: print(16, (p) => p.shade(-8, -8, 8, 8, (x, y) => { const c = Math.sin(y * 0.24) * 1.4, w = 2.6 * Math.sqrt(Math.max(0, 1 - ((y + 1) / 6.4) ** 2)); return Math.abs(x - c) < 0.6 && y < 7 ? QUILL : Math.abs(x - c) < w ? (x < c ? DARK : SHEEN) : 0; })),
  gorani: hoof(0.9, 2.6, false), boar: hoof(1.2, 2.3, true),
  bear: print(24, (p) => { for (const [x, z] of [[-5, -4], [5, 4]]) p.shade(-12, -12, 12, 12, (a, b) => { const u = a - x, v = b - z; if ((u / 3.6) ** 2 + ((v - 1) / 2.6) ** 2 < 1) return v < 1 ? DEEP : SOIL; for (let i = -2; i <= 2; i++) if (Math.hypot(u - i * 1.7, v + 3 - Math.abs(i) * 0.6) < 0.95) return DEEP; return 0; }); }),
  dirt: print(32, (p) => p.shade(-16, -16, 16, 16, (x, y) => { const r = Math.hypot(x, y) + noise2(x / 4, y / 4, 11) * 5; return r > 15 ? 0 : noise2(x / 2.4, y / 2.4, 3) > 0.62 ? CLOD : r < 8 ? DEEP : SOIL; })),
};
