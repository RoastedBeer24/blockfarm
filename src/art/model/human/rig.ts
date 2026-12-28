// 사람의 공용 뼈대와 동작. 플레이어와 마을 사람의 모든 부품(얼굴, 머리, 옷, 도구)은 이 뼈대에 맞춰 만든다.
// 뼈의 이름과 자리를 바꾸면 모든 부품을 다시 뽑아야 하므로, 늘리기만 하고 옮기지 않는다.
// 모델은 -Z를 본다. 키 29단위 가운데 머리가 11단위(약 2.7등신)다.

import type { AnimDef, BoneDef, Key } from "../types";

/** 골반의 높이와 머리 밑(목)의 높이. */
export const HIP = 9.5, N = 18;

export const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 13, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  // 표정: 한 번에 하나만 보인다
  { name: "faceOpen", parent: "head", pivot: [0, N + 4, -5] },
  { name: "faceBlink", parent: "head", pivot: [0, N + 4, -5] },
  { name: "faceSmile", parent: "head", pivot: [0, N + 4, -5] },
  // 머리카락: 모자를 쓰면 숨는 윗머리, 흔들리는 옆과 뒤
  { name: "hairCrown", parent: "head", pivot: [0, N + 10, 0] },
  { name: "hairTop", parent: "head", pivot: [0, N + 11, 0] },
  { name: "hairR", parent: "head", pivot: [6, N + 8, 1] },
  { name: "hairL", parent: "head", pivot: [-6, N + 8, 1] },
  { name: "hairBack", parent: "head", pivot: [0, N + 4, 5] },
  { name: "hairEnd", parent: "hairBack", pivot: [0, N - 3, 5] },
  { name: "armR", parent: "body", pivot: [4, N - 1.4, 0] },
  { name: "armL", parent: "body", pivot: [-4, N - 1.4, 0] },
  { name: "foreR", parent: "armR", pivot: [4.1, 13.2, 0] },
  { name: "foreL", parent: "armL", pivot: [-4.1, 13.2, 0] },
  { name: "held", parent: "foreR", pivot: [4.1, 9.2, 0] },
  { name: "legR", parent: "tumble", pivot: [1.5, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.5, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [1.5, 5, 0] },
  { name: "shinL", parent: "legL", pivot: [-1.5, 5, 0] },
  // 옷자락
  { name: "skirtF", parent: "body", pivot: [0, HIP + 1, -1.8] },
  { name: "skirtB", parent: "body", pivot: [0, HIP + 1, 1.8] },
  { name: "back", parent: "body", pivot: [0, N - 2, 2.2] },
];

type Turn = [number, number, number];
/** 한 바퀴 물결치는 회전. shift는 늦게 따라오는 정도, times는 한 바퀴에 몇 번. */
const wave = (len: number, base: Turn, amp: Turn, shift = 0, times = 1): Key[] =>
  Array.from({ length: 9 }, (_, i) => {
    const s = Math.sin(((i / 8) * times - shift) * 2 * Math.PI);
    return [(i / 8) * len, base[0] + amp[0] * s, base[1] + amp[1] * s, base[2] + amp[2] * s];
  });
const go = (name: string, L: number, k: number): AnimDef => ({
  name, length: L, loop: "loop",
  tracks: {
    tumble: { pos: wave(L, [0, -0.3, 0], [0, 0.55 * k, 0], 0.125, 2), rot: [[0, -5 * k + 3, 0, 0], [L, -5 * k + 3, 0, 0]] },
    body: { rot: wave(L, [0, 0, 0], [0, 7 * k, 0], 0.5) },
    head: { rot: wave(L, [2 * k, 0, 0], [0, -6 * k, 0], 0.5) },
    legR: { rot: wave(L, [2, 0, 0], [30 * k, 0, 0]) },
    legL: { rot: wave(L, [2, 0, 0], [30 * k, 0, 0], 0.5) },
    shinR: { rot: wave(L, [-22 * k, 0, 0], [20 * k, 0, 0], 0.75) },
    shinL: { rot: wave(L, [-22 * k, 0, 0], [20 * k, 0, 0], 0.25) },
    armR: { rot: wave(L, [0, 0, 7], [26 * k, 0, 0], 0.5) },
    armL: { rot: wave(L, [0, 0, -7], [26 * k, 0, 0]) },
    foreR: { rot: wave(L, [26 * k, 0, 0], [10, 0, 0], 0.5) },
    foreL: { rot: wave(L, [26 * k, 0, 0], [10, 0, 0]) },
    hairBack: { rot: wave(L, [-9 * k, 0, 0], [4, 3, 0], 0.2, 2) },
    hairEnd: { rot: wave(L, [-7 * k, 0, 0], [6, 4, 0], 0.4, 2) },
    hairR: { rot: wave(L, [-8 * k, 0, 4], [5, 0, 3], 0.2, 2) },
    hairL: { rot: wave(L, [-8 * k, 0, -4], [5, 0, 3], 0.3, 2) },
    skirtF: { rot: wave(L, [7 * k, 0, 0], [6 * k, 0, 0], 0.1, 2) },
    skirtB: { rot: wave(L, [-9 * k, 0, 0], [6 * k, 0, 0], 0.1, 2) },
    back: { rot: wave(L, [-6 * k, 0, 0], [4, 0, 0], 0.2, 2) },
  },
});
/** 도구를 어깨 위로 들었다가 앞으로 내려친다. 무기와 농기구가 함께 쓴다. */
const swing: AnimDef = {
  name: "swing", length: 0.6, loop: "once",
  tracks: {
    body: { rot: [[0, 0, 0, 0], [0.18, 6, -24, 0], [0.3, -14, 26, 0], [0.42, -12, 22, 0], [0.6, 0, 0, 0]] },
    head: { rot: [[0, 0, 0, 0], [0.18, 0, 16, 0], [0.3, 6, -18, 0], [0.42, 6, -14, 0], [0.6, 0, 0, 0]] },
    armR: { rot: [[0, 0, 0, 5], [0.18, 150, 0, -40], [0.3, 48, 0, -6], [0.42, 40, 0, -6], [0.6, 0, 0, 5]] },
    foreR: { rot: [[0, 14, 0, 0], [0.18, 50, 0, 0], [0.3, 8, 0, 0], [0.42, 10, 0, 0], [0.6, 14, 0, 0]] },
    held: { rot: [[0, -30, 0, 0], [0.18, 20, 0, 0], [0.3, -40, 0, 0], [0.42, -46, 0, 0], [0.6, -30, 0, 0]] },
    armL: { rot: [[0, 0, 0, -5], [0.18, 40, 0, -20], [0.3, -30, 0, -26], [0.42, -26, 0, -22], [0.6, 0, 0, -5]] },
    foreL: { rot: [[0, 14, 0, 0], [0.18, 40, 0, 0], [0.42, 30, 0, 0], [0.6, 14, 0, 0]] },
    legR: { rot: [[0, 0, 0, 0], [0.18, -14, 0, 0], [0.3, 20, 0, 0], [0.42, 20, 0, 0], [0.6, 0, 0, 0]] },
    legL: { rot: [[0, 0, 0, 0], [0.18, 14, 0, 0], [0.3, -20, 0, 0], [0.42, -20, 0, 0], [0.6, 0, 0, 0]] },
    hairBack: { rot: [[0, 0, 0, 0], [0.18, -10, 12, 0], [0.34, 10, -14, 0], [0.6, 0, 0, 0]] },
  },
};
const I = 2.4;
const idle: AnimDef = {
  name: "idle", length: I, loop: "loop",
  tracks: {
    body: { rot: wave(I, [0, 0, 0], [0.8, 0, 0]), pos: wave(I, [0, 0, 0], [0, 0.12, 0]) },
    head: { rot: wave(I, [0, 0, 0], [1.2, 0, 1], 0.15) },
    armR: { rot: wave(I, [2, 0, 6], [2, 0, 1.4], 0.1) },
    armL: { rot: wave(I, [2, 0, -6], [2, 0, -1.4], 0.1) },
    foreR: { rot: [[0, 14, 0, 0], [I, 14, 0, 0]] },
    foreL: { rot: [[0, 14, 0, 0], [I, 14, 0, 0]] },
    held: { rot: [[0, -30, 0, 0], [I, -30, 0, 0]] },
    hairBack: { rot: wave(I, [0, 0, 0], [1.6, 1, 0], 0.25) },
    hairEnd: { rot: wave(I, [0, 0, 0], [2.4, 1.4, 0], 0.4) },
    hairR: { rot: wave(I, [0, 0, 0], [1.4, 0, 1.4], 0.25) },
    hairL: { rot: wave(I, [0, 0, 0], [1.4, 0, -1.4], 0.25) },
    skirtF: { rot: wave(I, [0, 0, 0], [1, 0, 0], 0.2) },
    skirtB: { rot: wave(I, [0, 0, 0], [1, 0, 0], 0.7) },
  },
};
// ---- 싸움의 동작. 길이는 모두 1로 적고, 게임이 계산의 진행에 맞춰 돌린다
/** X로 돌린 뒤 제 축(Z)으로 비튼 것을 뼈의 각도(Z, Y, X 순서)로 옮긴다. 칼날을 눕힐 때 쓴다. */
function rolled(x: number, roll: number): Turn {
  const r = Math.PI / 180, cx = Math.cos(x * r), sx = Math.sin(x * r), c = Math.cos(roll * r), s = Math.sin(roll * r);
  return [Math.atan2(sx * c, cx) / r, Math.asin(-Math.max(-1, Math.min(1, sx * s))) / r, Math.atan2(cx * s, c) / r];
}
const FLAT = rolled(-84, 90), still = (r: Turn): Key[] => [[0, ...r], [1, ...r]];
/** 옆으로 베기. dir이 1이면 오른쪽에서 왼쪽으로. */
const cut = (name: string, dir: 1 | -1): AnimDef => ({
  name, length: 1, loop: "once",
  tracks: {
    tumble: { pos: [[0, 0, 0, 0], [0.25, 0, -0.5, 0], [0.5, 0, -1, 0], [1, 0, 0, 0]] },
    body: { rot: [[0, 0, -10 * dir, 0], [0.25, 0, -38 * dir, 0], [0.5, -9, 34 * dir, 0], [0.7, -7, 38 * dir, 0], [1, 0, 0, 0]] },
    head: { rot: [[0, 0, 8 * dir, 0], [0.25, 0, 30 * dir, 0], [0.5, 6, -26 * dir, 0], [0.7, 4, -28 * dir, 0], [1, 0, 0, 0]] },
    armR: { rot: [[0, 60, -40 * dir, 0], [0.25, 82, dir > 0 ? -78 : 66, 0], [0.5, 80, dir > 0 ? 52 : -58, 0], [0.7, 74, dir > 0 ? 66 : -70, 0], [1, 14, 0, 5]] },
    foreR: { rot: [[0, 24, 0, 0], [0.25, 34, 0, 0], [0.5, 4, 0, 0], [1, 14, 0, 0]] },
    held: { rot: still(FLAT) },
    armL: { rot: [[0, 0, 0, -8], [0.25, 34 * dir, 0, -26], [0.5, -34, 0, -34], [1, 0, 0, -5]] },
    foreL: { rot: [[0, 20, 0, 0], [0.5, 44, 0, 0], [1, 14, 0, 0]] },
    legR: { rot: [[0, 0, 0, 0], [0.25, -10 * dir, 0, 3], [0.5, 24 * dir, 0, 3], [0.75, 22 * dir, 0, 3], [1, 0, 0, 0]] },
    legL: { rot: [[0, 0, 0, 0], [0.25, 10 * dir, 0, -3], [0.5, -24 * dir, 0, -3], [0.75, -22 * dir, 0, -3], [1, 0, 0, 0]] },
    shinR: { rot: [[0, 0, 0, 0], [0.5, -14, 0, 0], [1, 0, 0, 0]] },
    shinL: { rot: [[0, 0, 0, 0], [0.5, -14, 0, 0], [1, 0, 0, 0]] },
    hairBack: { rot: [[0, 0, 0, 0], [0.25, 0, 14 * dir, 0], [0.55, -8, -20 * dir, 0], [1, 0, 0, 0]] },
    hairR: { rot: [[0, 0, 0, 0], [0.5, -16 * dir, 0, 10], [1, 0, 0, 0]] },
    hairL: { rot: [[0, 0, 0, 0], [0.5, 16 * dir, 0, -10], [1, 0, 0, 0]] },
    back: { rot: [[0, 0, 0, 0], [0.5, -22, 10 * dir, 0], [1, 0, 0, 0]] },
  },
});
/** 몸을 실어 곧게 찌르기. */
const stab: AnimDef = {
  name: "stab", length: 1, loop: "once",
  tracks: {
    tumble: { pos: [[0, 0, 0, 0], [0.3, 0, -0.6, 1], [0.46, 0, -2.2, -1.4], [0.7, 0, -2, -1.2], [1, 0, 0, 0]] },
    body: { rot: [[0, 0, 20, 0], [0.3, 2, -46, 0], [0.46, -20, 36, 0], [0.7, -17, 32, 0], [1, 0, 0, 0]] },
    head: { rot: [[0, 0, -14, 0], [0.3, 0, 40, 0], [0.46, 16, -30, 0], [0.7, 14, -28, 0], [1, 0, 0, 0]] },
    armR: { rot: [[0, 40, 0, 0], [0.3, -16, -30, -12], [0.46, 92, -30, 0], [0.7, 90, -28, 0], [1, 14, 0, 5]] },
    foreR: { rot: [[0, 40, 0, 0], [0.3, 100, 0, 0], [0.46, 0, 0, 0], [0.7, 2, 0, 0], [1, 14, 0, 0]] },
    held: { rot: [[0, -60, 0, 0], [0.3, -86, 0, 0], [0.46, -80, 0, 0], [0.7, -80, 0, 0], [1, -30, 0, 0]] },
    armL: { rot: [[0, 0, 0, -8], [0.3, 60, 0, -14], [0.46, -52, 0, -30], [0.7, -46, 0, -28], [1, 0, 0, -5]] },
    foreL: { rot: [[0, 14, 0, 0], [0.3, 30, 0, 0], [0.46, 20, 0, 0], [1, 14, 0, 0]] },
    legR: { rot: [[0, 0, 0, 0], [0.3, 8, 0, 0], [0.46, -34, 0, 3], [0.7, -32, 0, 3], [1, 0, 0, 0]] },
    legL: { rot: [[0, 0, 0, 0], [0.3, -10, 0, 0], [0.46, 42, 0, -3], [0.7, 40, 0, -3], [1, 0, 0, 0]] },
    shinL: { rot: [[0, 0, 0, 0], [0.46, -38, 0, 0], [0.7, -36, 0, 0], [1, 0, 0, 0]] },
    hairBack: { rot: [[0, 0, 0, 0], [0.3, 10, 0, 0], [0.5, -26, 0, 0], [1, 0, 0, 0]] },
    hairEnd: { rot: [[0, 0, 0, 0], [0.55, -20, 0, 0], [1, 0, 0, 0]] },
    hairR: { rot: [[0, 0, 0, 0], [0.5, -26, 0, 8], [1, 0, 0, 0]] },
    hairL: { rot: [[0, 0, 0, 0], [0.5, -26, 0, -8], [1, 0, 0, 0]] },
    back: { rot: [[0, 0, 0, 0], [0.5, -40, 0, 0], [1, 0, 0, 0]] },
  },
};
/** 구르기의 [때, 돈 각도, 몸을 만 정도]. */
const SPIN: [number, number, number][] = [[0, 0, 0], [0.1, -24, 0.5], [0.2, -72, 1], [0.3, -120, 1], [0.4, -168, 1], [0.5, -216, 1], [0.6, -262, 1], [0.7, -304, 1], [0.8, -334, 0.7], [0.9, -353, 0.25], [1, -360, 0]];
/** 그만큼 돌고 말았을 때 몸의 가장 낮은 점의 높이. 이만큼 내리거나 올려야 땅에 붙어 구른다. 아래 동작의 각도와 맞춘다. */
function lowest(spin: number, k: number): number {
  const turn = ([y, z]: [number, number], at: number, deg: number): [number, number] => {
    const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), h = y - at;
    return [at + h * c - z * s, h * s + z * c];
  };
  const all: [number, number][] = [];
  for (const q of [[N + 1, -5], [N + 10.5, -5.8], [N + 11.6, 0], [N + 10, 5.8], [N + 1, 5]] as [number, number][]) all.push(turn(turn(turn(q, N, -28 * k), HIP, -34 * k), 13, spin));
  for (const q of [[N - 1, 2.6], [HIP, 2.4]] as [number, number][]) all.push(turn(turn(q, HIP, -34 * k), 13, spin));
  for (const q of [[0, -3], [0, 1.8], [5, -1.6]] as [number, number][]) all.push(turn(turn(turn(q, 5, -108 * k), HIP, 96 * k), 13, spin));
  return Math.min(...all.map((q) => q[0]));
}
/** 앞으로 몸을 말아 한 바퀴. */
const roll: AnimDef = {
  name: "roll", length: 1, loop: "once",
  tracks: {
    tumble: { rot: SPIN.map(([t, a]) => [t, a, 0, 0]), pos: SPIN.map(([t, a, k]) => [t, 0, -lowest(a, k), 0]) },
    body: { rot: [[0, 0, 0, 0], [0.2, -34, 0, 0], [0.7, -34, 0, 0], [1, 0, 0, 0]] },
    head: { rot: [[0, 0, 0, 0], [0.2, -30, 0, 0], [0.7, -26, 0, 0], [1, 0, 0, 0]] },
    armR: { rot: [[0, 20, 0, 5], [0.2, 80, 20, 0], [0.7, 70, 20, 0], [1, 0, 0, 5]] },
    armL: { rot: [[0, 20, 0, -5], [0.2, 80, -20, 0], [0.7, 70, -20, 0], [1, 0, 0, -5]] },
    foreR: { rot: [[0, 20, 0, 0], [0.2, 70, 0, 0], [0.7, 60, 0, 0], [1, 14, 0, 0]] },
    foreL: { rot: [[0, 20, 0, 0], [0.2, 70, 0, 0], [0.7, 60, 0, 0], [1, 14, 0, 0]] },
    held: { rot: still([-30, 0, 0]) },
    legR: { rot: [[0, 0, 0, 0], [0.2, 96, 0, 0], [0.7, 90, 0, 0], [0.9, 24, 0, 0], [1, 0, 0, 0]] },
    legL: { rot: [[0, 0, 0, 0], [0.2, 100, 0, 0], [0.7, 96, 0, 0], [0.9, -10, 0, 0], [1, 0, 0, 0]] },
    shinR: { rot: [[0, 0, 0, 0], [0.2, -110, 0, 0], [0.7, -104, 0, 0], [0.9, -30, 0, 0], [1, 0, 0, 0]] },
    shinL: { rot: [[0, 0, 0, 0], [0.2, -114, 0, 0], [0.7, -110, 0, 0], [0.9, -20, 0, 0], [1, 0, 0, 0]] },
  },
};
export const anims: AnimDef[] = [idle, go("walk", 0.72, 0.8), go("run", 0.5, 1.35), swing, cut("cut1", 1), cut("cut2", -1), stab, roll];
