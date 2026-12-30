// 염색: 모델은 채널마다 정해진 기본 색띠로 칠하고, 게임은 그 색을 정확히 찾아 고른 색의 띠로 바꾼다.
// 그래서 Blockbench에서 열어도 제 색으로 보이고, 색을 늘릴 때 모델을 다시 뽑지 않는다.
// 새 채널의 기본 색은 다른 채널과 겹치지 않아야 한다.

export type RGB = [number, number, number];
export type Channel = "skin" | "hair" | "eye" | "top" | "trim" | "bottom" | "shoe" | "accent" | "eye2" | "hat" | "cloak" | "tip" | "streak" | "glove" | "belt" | "horn" | "scale";

const toHsl = ([r, g, b]: RGB): RGB => {
  const m = Math.max(r, g, b) / 255, n = Math.min(r, g, b) / 255, l = (m + n) / 2, d = m - n;
  if (!d) return [0, 0, l];
  const R = r / 255, G = g / 255, B = b / 255;
  const h = m === R ? ((G - B) / d + 6) % 6 : m === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
const toRgb = ([h, s, l]: RGB): RGB => {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
};
/** 색상을 목표 쪽으로 가까운 길을 따라 옮긴다. */
const lean = (h: number, to: number, k: number) => (h + (((to - h + 540) % 360) - 180) * k + 360) % 360;
export const parse = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

/** 색 하나로 다섯 단계의 띠를 만든다 (어두움 → 밝음, 고른 색은 가운데). 그림자는 보라로, 빛은 노랑으로 기운다. */
export function band(base: string, shade = 268): RGB[] {
  const [h, s, l] = toHsl(parse(base)), deep = shade === 268 ? 1 : 0.6;
  // 아주 밝은 색을 그대로 어둡게 하면 형광으로 뜬다. 밝을수록 그림자의 채도를 낮춘다
  // 노랑은 보라로 기울이면 붉은 주황이 되므로 조금만 기울인다
  const tilt = h > 28 && h < 75 ? 0.4 : 1;
  const q = s * Math.min(1, 0.36 + (1 - l) * 1.5);
  return [
    toRgb([lean(h, shade, 0.24 * tilt), Math.min(1, q * 0.95 + 0.05), l * (1 - 0.46 * deep)]),
    toRgb([lean(h, shade, 0.13 * tilt), Math.min(1, q + 0.03), l * (1 - 0.2 * deep)]),
    parse(base),
    toRgb([lean(h, 50, 0.08), Math.min(1, s * 1.02), l + (1 - l) * 0.3]),
    toRgb([lean(h, 50, 0.14), s, l + (1 - l) * 0.64]),
  ];
}
/** 살은 그림자가 보라가 아니라 붉은 쪽으로 옅게 진다. */
export const bandOf = (c: Channel, base: string): RGB[] => band(base, c === "skin" ? 356 : 268);

export const BASE: Record<Channel, string> = {
  skin: "#ffdcc4", hair: "#f0a6b8", eye: "#3f9fd8", top: "#4f8fd0", trim: "#fdf6ea", bottom: "#46507e", shoe: "#9a5b3c", accent: "#f4b63e", eye2: "#2fb58c", hat: "#7d5bd0", cloak: "#c8446e", tip: "#6fc7a0", streak: "#e8a05c", glove: "#a08468", belt: "#7a8f4c", horn: "#c7b39e", scale: "#5a9fa8",
};
export const DEFAULT = Object.fromEntries((Object.keys(BASE) as Channel[]).map((c) => [c, bandOf(c, BASE[c])])) as Record<Channel, RGB[]>;

/** 볼의 홍조. 모델에는 이 색으로 적고, 물들일 때 피부색과 섞는다. 밝은 피부에서는 그대로다. */
export const BLUSH = "#ffb6ae";
const FLUSH: RGB = [255, 144, 152];
/** 그림 데이터(RGBA)에서 채널의 기본 색을 찾아 고른 색으로 바꾼다. */
export function dye(data: Uint8ClampedArray, pick: Partial<Record<Channel, string>>): void {
  const map = new Map<number, RGB>();
  for (const c of Object.keys(pick) as Channel[]) {
    const to = bandOf(c, pick[c]!);
    DEFAULT[c].forEach((q, i) => map.set((q[0] << 16) | (q[1] << 8) | q[2], to[i]));
  }
  if (pick.skin) { const q = parse(BLUSH), s = parse(pick.skin); map.set((q[0] << 16) | (q[1] << 8) | q[2], s.map((v, i) => Math.round(v + (FLUSH[i] - v) * (0.3 + 0.2 * (Math.min(...s) / 196)))) as RGB); }
  for (let i = 0; i < data.length; i += 4) {
    const q = map.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    if (q) (data[i] = q[0]), (data[i + 1] = q[1]), (data[i + 2] = q[2]);
  }
}
