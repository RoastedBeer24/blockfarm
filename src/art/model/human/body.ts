// 맨몸(속옷 차림)과 얼굴. 모든 사람이 함께 쓴다.

import { cel, cloth, D, from, hex, INK, on, type Paint, pick, sculpt } from "../kit";
import type { ModelDef, RGBA } from "../types";
import { anims, bones, HIP, N } from "./rig";

const skin: Paint = (t) => pick(D.skin, cel(t, { edge: false }));
const inner = from("#f3eef2"), shorts = from("#4a4458");

const b = sculpt();
// 머리: 뺨에서 턱으로 두 번 좁아진다
// 앞면은 얼굴 판과 같은 색이어야 판의 이음새로 다른 색이 새지 않는다
const under: Paint = (t) => t.nz < -0.5 ? D.skin[2] : pick(D.skin, t.ny < -0.5 ? 0.25 : on(t).n === 1 ? 0.5 : t.y < N + 1 ? 0.3 : 0.5);
b.add("head", [-5.5, N + 2, -5], [5.5, N + 10, 4.6], under);
b.add("head", [-4.5, N + 1, -5], [4.5, N + 2, 4], under);
b.add("head", [-3, N, -5], [3, N + 1, 3], under);
b.pair("head", [5.4, N + 3, -0.8], [6.1, N + 5.5, 1], (t) => D.skin[Math.abs(t.nx) > 0.5 && on(t).side > 0.4 && on(t).low > 0.4 && on(t).top > 0.5 ? 1 : 2]);
b.add("body", [-1.2, N - 1.4, -1.2], [1.2, N + 0.4, 1.2], (t) => D.skin[t.ny ? 2 : 1]);
b.add("body", [-3, HIP + 0.8, -1.7], [3, N - 0.7, 1.7], cloth(inner));
b.add("body", [-2.9, HIP - 1, -1.65], [2.9, HIP + 1, 1.65], cloth(shorts));
b.pair("armR", [3, 13.1, -1.1], [5.2, N - 0.8, 1.1], (t) => (t.y > N - 3 ? cloth(inner)(t) : skin(t)));
b.pair("foreR", [3.05, 9.8, -1.05], [5.15, 13.4, 1.05], skin);
b.pair("foreR", [2.95, 8.4, -1.2], [5.25, 10.2, 1.2], skin);
b.pair("foreR", [2.6, 8.9, -1.5], [3.5, 10.2, -0.6], skin);
b.pair("legR", [0.2, 4.8, -1.35], [2.9, HIP, 1.35], (t) => (t.y > HIP - 2 ? cloth(shorts)(t) : skin(t)));
b.pair("shinR", [0.3, 0, -1.25], [2.8, 5.2, 1.25], skin);
// 맨발: 앞코에 발가락 사이의 줄이 있다
b.pair("shinR", [0.3, 0, -2.4], [2.8, 1.3, -1.2], (t) => (t.nz < -0.5 && t.y < 0.9 && Math.floor(Math.abs(t.x) * 2) % 2 === 1 ? D.skin[1] : skin(t)));
export const body: ModelDef = { name: "body", bones, boxes: b.boxes, anims, density: 2 };

// ---- 얼굴: 앞면을 한 픽셀씩 적는다 (22 x 20). 화면의 왼쪽이 모델의 오른쪽(+X)이다.
// 눈 하나를 5 x 6으로 적으면 반대쪽은 뒤집어 찍는다. 반짝임(H, h)은 두 눈 모두 같은 쪽에 온다.
// K 속눈썹, D 짙은 홍채, C 홍채, c 밝은 홍채, P 눈동자, w 흰자, l 아래 속눈썹, b 눈썹, r 볼, m 입
interface Eyes { open: string[]; blink: string[]; /** 반짝임을 찍지 않는다. */ dull?: boolean }
const NO = ".....";
const SMILE = [NO, NO, ".KKK.", "K...K", NO, NO], SHUT = [NO, NO, NO, "KKKKK", NO, NO], SOFT = [NO, NO, NO, "K...K", ".KKK.", NO];
const FACES: Record<string, Eyes> = {
  // 동그란 눈: 순하다
  round: { open: [".KKK.", "KDDDK", "wDPDw", "wCPCw", ".CCC.", NO], blink: SOFT },
  // 올라간 눈: 바깥쪽 끝이 살짝 올라갔다
  sharp: { open: ["K....", ".KKK.", "wDDDK", "wCPCw", ".CCC.", NO], blink: [NO, NO, "K....", ".KKKK", NO, NO] },
  // 처진 눈: 졸린 듯 나른하다
  sleepy: { open: [NO, ".KKK.", "KDPDK", "wCPCK", ".CCC.", NO], blink: [NO, NO, NO, ".KKKK", "K....", NO], dull: true },
  // 차분한 눈: 작고 곧다
  calm: { open: [NO, "KKKK.", "wDPDw", "wCCCw", NO, NO], blink: SHUT },
  // 굳센 눈: 윗눈꺼풀이 곧고 짙다
  bold: { open: [NO, "KKKKK", "wDPDK", "wCPCw", NO, NO], blink: SHUT },
  // 긴 속눈썹
  lash: { open: ["K.K..", ".KKKK", "wDPDK", "wCPCw", ".CCC.", NO], blink: [NO, NO, NO, "KKKKK", "K.K..", NO] },
  // 실눈: 늘 웃는 듯하다
  slit: { open: [NO, NO, ".KKK.", "KCCCK", NO, NO], blink: SHUT, dull: true },
  // 매서운 눈: 안쪽으로 내리깔렸다
  fierce: { open: [NO, "KKK..", "wDKKK", "wCPCw", ".CC..", NO], blink: [NO, NO, "KK...", "..KKK", NO, NO], dull: true },
  // 반쯤 감은 눈
  half: { open: [NO, NO, "KKKKK", "wDPDw", ".CCC.", NO], blink: SHUT, dull: true },
  // 고양이 눈: 세로로 길쭉한 눈동자
  cat: { open: ["K....", "KKKK.", "KCPCK", "wCPCw", ".cPc.", NO], blink: [NO, NO, "K....", ".KKKK", NO, NO], dull: true },
  // 작은 눈: 점처럼 단순하다
  small: { open: [NO, NO, ".KKK.", ".DPD.", ".CCC.", NO], blink: SHUT, dull: true },
  // 지친 눈: 눈 밑이 어둡다
  tired: { open: [NO, ".KKK.", "KDPDK", "wCPCw", NO, ".lll."], blink: [NO, NO, NO, "KKKKK", NO, ".lll."], dull: true },
  // 아래 속눈썹
  under: { open: [".KKK.", "KDDDK", "wDPDw", "wCPCw", "K.K..", NO], blink: SOFT },
  // 온화한 눈: 윗눈꺼풀이 둥글게 내려온다
  gentle: { open: [NO, ".KKK.", "KDDDK", ".CPC.", ".CCC.", NO], blink: SOFT, dull: true },
  // 내리깐 눈: 아래를 본다
  down: { open: [NO, NO, "KKKKK", ".DDD.", ".CPC.", NO], blink: SHUT, dull: true },
  // 또렷한 눈: 위아래가 길고 눈초리가 곧다
  keen: { open: ["KKKK.", "KDDDK", ".DPD.", ".CPC.", ".CCC.", NO], blink: [NO, NO, NO, "KKKK.", "K....", NO] },
  // 빈 듯한 눈: 눈동자가 없이 고르다
  pale: { open: [NO, ".KKK.", "KCCCK", "wCcCw", ".CCC.", NO], blink: SHUT, dull: true },
  // 짙게 칠한 눈
  smoky: { open: [NO, "KKKKK", "KDPDK", "lCPCl", ".lll.", NO], blink: [NO, NO, NO, "KKKKK", ".lll.", NO], dull: true },
};
const COLOR: Record<string, RGBA> = {
  f: D.skin[0], s: hex("#c0605e"), t: hex("#f6f0ea"), a: D.accent[2], A: D.accent[1], u: hex("#4a7fc0"),
  1: D.eye2[0], 2: D.eye2[2], 3: D.eye2[3], K: INK, D: D.eye[0], C: D.eye[2], c: D.eye[3], P: hex("#1d1730"), w: hex("#efe6e8"), l: D.skin[1], b: D.hair[1],
  r: hex("#ffb6ae"), m: hex("#b0525e"), H: hex("#f4f6ff"),
};
function draw(e: Eyes, mode: "open" | "blink" | "smile"): string[] {
  const g = Array.from({ length: 20 }, () => Array<string>(22).fill("."));
  const put = (rows: string[], x: number, y: number, flip: boolean) =>
    rows.forEach((r, j) => [...r].forEach((c, i) => c !== "." && (g[y + j][flip ? x + r.length - 1 - i : x + i] = c)));
  for (const flip of [false, true]) {
    // 왼쪽 눈의 홍채는 다른 글자로 적는다 (따로 염색한다)
    put((mode === "smile" ? SMILE : e[mode]).map((r) => (flip ? r.replace(/[DCc]/g, (c) => ({ D: "1", C: "2", c: "3" })[c]!) : r)), flip ? 13 : 4, 9, flip);
    put(["rr"], flip ? 18 : 2, 15, false);
  }
  // 반짝임은 한 픽셀만
  if (mode === "open" && !e.dull) for (const x of [4, 13]) {
    const row = [10, 11, 12].find((y) => "DC12".includes(g[y][x + 1]));
    if (row) g[row][x + 1] = "H";
  }
  if (mode === "smile") put(["mmmm", "mrrm", ".mm."], 9, 16, false);
  return g.map((r) => r.join(""));
}
export const faces: ModelDef[] = Object.entries(FACES).map(([name, e]) => {
  const s = sculpt();
  for (const [bone, mode] of [["faceOpen", "open"], ["faceBlink", "blink"], ["faceSmile", "smile"]] as const) {
    const g = draw(e, mode);
    const plate: Paint = (t) => COLOR[g[Math.floor((N + 10 - t.y) * 2)]?.[Math.floor((5.5 - t.x) * 2)]] ?? D.skin[2];
    s.add(bone, [-5.5, N + 2, -5.12], [5.5, N + 10, -4.9], plate);
    s.add(bone, [-4.5, N + 1, -5.12], [4.5, N + 2, -4.9], plate);
    s.add(bone, [-3, N, -5.12], [3, N + 1, -4.9], plate);
  }
  return { name: `face-${name}`, bones, boxes: s.boxes, anims: [], density: 2 };
});

// ---- 눈썹, 입, 표식: 얼굴 판 앞에 얇은 조각을 붙인다. 따로 골라 섞을 수 있다.
/** 글자 그림을 조각으로. x, y는 얼굴의 픽셀 자리, z는 앞으로 나온 정도. 옆으로 이어진 픽셀은 한 조각이 된다. */
function dots(h: ReturnType<typeof sculpt>, on: string[], rows: string[], x: number, y: number, z: number): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; ) {
      let k = i;
      while (k < r.length && r[k] !== ".") k++;
      if (k > i) {
        const a = 5.5 - (x + i) * 0.5, b = 5.5 - (x + k) * 0.5, y1 = N + 10 - (y + j) * 0.5, at = i;
        for (const bone of on) h.add(bone, [b, y1 - 0.5, -z], [a, y1, -5.1], (t) => COLOR[r[Math.max(at, Math.min(r.length - 1, Math.floor((5.5 - t.x) * 2 - x)))]] ?? COLOR.m);
      }
      i = Math.max(k, i + 1);
    }
  });
}
const back = (rows: string[]) => rows.map((r) => [...r].reverse().join(""));
const piece = (name: string, fn: (h: ReturnType<typeof sculpt>) => void): ModelDef => {
  const s = sculpt();
  fn(s);
  return { name, bones, boxes: s.boxes, anims: [], density: 2 };
};
// 눈썹은 화면 왼쪽 것을 5칸으로 적는다 (왼쪽이 바깥)
export const brows = Object.entries({
  soft: [NO, ".bbb."], flat: [NO, "bbbb."], low: ["bbb..", NO], thick: ["bbbb.", ".bbbb"], arch: [".bbb.", "b...."], angry: ["bb...", "..bb."], worry: ["..bb.", "bb..."], short: [NO, "..bb."], long: [".bbbb", "b...."], split: [NO, "b.bbb"],
}).map(([n, rows]) => piece(`brow-${n}`, (h) => (dots(h, ["head"], rows, 4, 6, 5.3), dots(h, ["head"], back(rows), 13, 6, 5.3))));
// 입은 웃을 때는 바뀌므로 눈을 뜬 얼굴과 감은 얼굴에만 붙인다
export const mouths = Object.entries({
  smile: ["m..m", ".mm."], line: ["....", "mmmm"], small: ["....", ".mm."], grin: ["mmmm", "mttm", ".mm."], frown: [".mm.", "m..m"], open: [".mm.", ".rr.", ".mm."], cat: ["m.m.m", ".m.m."], smirk: ["...m", "mmm."], fang: ["mmmm", ".t.."], pout: [".mm.", ".ss."], teeth: ["mmmm", "tmtm", "mmmm"], round: [".mm.", ".mm."], wry: ["m...", ".mmm"], calm: ["mmmm", ".ss."],
}).map(([n, rows]) => piece(`mouth-${n}`, (h) => dots(h, ["faceOpen", "faceBlink"], rows, 9, 16, 5.3)));
export const marks = Object.entries({
  freckle: [["f...f", "..f..", "....."], 4, 15, true], scar: [["..s", "..s", ".s."], 15, 5, false], cheek: [["s...", ".s.s", "..s.", ".s.s"], 15, 13, false], mole: [["K"], 5, 15, false], beauty: [["K"], 13, 17, false], blush: [["rrrr", ".rr."], 1, 15, true],
  paint: [["aaa", "...", "aaa"], 2, 14, true], tears: [["u.", "uu", ".u"], 5, 15, true], rune: [[".a.", "a.a", ".a.", ".A."], 9.5, 4, false], stripe: [["ss..ss", "..ss.."], 8, 14, false], tape: [["tttt", "tftt"], 9, 13.5, false],
  star: [[".a.", "aaa", "a.a"], 16, 14, false], moon: [[".aa", "a..", ".aa"], 3, 14, false], leaf: [["..u", ".uu", "uu.", "u.."], 16, 13, false], claw: [["s.s.s", "s.s.s", ".s.s."], 14, 15, false], dots: [["a.a.a"], 8.5, 7.5, false], shade: [["lll"], 4, 14, true], band: [["AAAAAAAAAAAA"], 5, 14, false], drop: [["a", "a", "A"], 6, 15, true],
} as Record<string, [string[], number, number, boolean]>).map(([n, [rows, x, y, twin]]) => piece(`mark-${n}`, (h) => {
  dots(h, ["head"], rows, x, y, 5.22);
  // 흉터는 눈을 건너 뺨까지 이어진다
  if (n === "scar") dots(h, ["head"], [".s.", "s..", "s.."], 14, 14, 5.22);
  if (twin) dots(h, ["head"], back(rows), 22 - x - rows[0].length, y, 5.22);
}));
