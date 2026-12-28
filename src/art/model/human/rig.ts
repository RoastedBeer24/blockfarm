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
export const anims: AnimDef[] = [idle, go("walk", 0.72, 0.8), go("run", 0.5, 1.35), swing];
