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
b.pair("shinR", [0.3, 0, -1.25], [2.8, 5.2, 1.25], (t) => (t.y < 2.5 ? cloth(inner)(t) : skin(t)));
b.pair("shinR", [0.3, 0, -2.4], [2.8, 1.3, -1.2], cloth(inner));
export const body: ModelDef = { name: "body", bones, boxes: b.boxes, anims, density: 2 };

// ---- 얼굴: 앞면을 한 픽셀씩 적는다 (22 x 20). 화면의 왼쪽이 모델의 오른쪽(+X)이다.
// 눈 하나를 5 x 6으로 적으면 반대쪽은 뒤집어 찍는다. 반짝임(H, h)은 두 눈 모두 같은 쪽에 온다.
// K 속눈썹, D 짙은 홍채, C 홍채, c 밝은 홍채, P 눈동자, w 흰자, l 아래 속눈썹, b 눈썹, r 볼, m 입
interface Eyes { /** 얼굴에 더 얹는 점: 주근깨, 흉터. [글자, x, y] */ marks?: [string, number, number][]; open: string[]; blink: string[]; smile: string[]; brow: string[]; mouth: string[] }
const NO = ".....";
const SMILE = [NO, NO, ".KKK.", "K...K", NO, NO];
const FACES: Record<string, Eyes> = {
  // 동그란 눈: 순하다
  round: {
    open: [".KKK.", "KDDDK", "wDPDw", "wCPCw", ".CCC.", NO],
    blink: [NO, NO, NO, "K...K", ".KKK.", NO],
    smile: SMILE, brow: [NO, ".bbb."], mouth: ["m..m", ".mm."],
  },
  // 올라간 눈: 바깥쪽 끝이 살짝 올라갔다
  sharp: {
    open: ["K....", ".KKK.", "wDDDK", "wCPCw", ".CCC.", NO],
    blink: [NO, NO, "K....", ".KKKK", NO, NO],
    smile: SMILE, brow: [NO, NO], mouth: ["m..m", ".mm."],
  },
  // 처진 눈: 졸린 듯 나른하다
  sleepy: {
    open: [NO, ".KKK.", "KDPDK", "wCPCK", ".CCC.", NO],
    blink: [NO, NO, NO, ".KKKK", "K....", NO],
    smile: SMILE, brow: [NO, "bbb.."], mouth: ["....", ".mm."],
  },
};
Object.assign(FACES, {
  // 차분한 눈: 작고 곧다
  calm: { open: [NO, "KKKK.", "wDPDw", "wCCCw", NO, NO], blink: [NO, NO, NO, "KKKKK", NO, NO], smile: SMILE, brow: ["bbb..", NO], mouth: ["....", "mmmm"] },
  // 짙은 눈썹: 굳세다
  bold: { open: [NO, "KKKKK", "wDPDK", "wCPCw", NO, NO], blink: [NO, NO, NO, "KKKKK", NO, NO], smile: SMILE, brow: ["bbbb.", ".bbbb"], mouth: ["mmmm", "...."] },
  // 긴 속눈썹
  lash: { open: ["K.K..", ".KKKK", "wDPDK", "wCPCw", ".CCC.", NO], blink: [NO, NO, NO, "KKKKK", "K.K..", NO], smile: SMILE, brow: ["..bbb", NO], mouth: [".mm.", ".rr."] },
  // 실눈: 늘 웃는 듯하다
  slit: { open: [NO, NO, ".KKK.", "KCCCK", NO, NO], blink: [NO, NO, NO, "KKKKK", NO, NO], smile: SMILE, brow: ["..bb.", ".b..."], mouth: ["m..m", ".mm."] },
  // 주근깨
  freckle: { open: [NO, ".KKK.", "wDPDw", "wCPCw", ".CCC.", NO], blink: [NO, NO, NO, "K...K", ".KKK.", NO], smile: SMILE, brow: [NO, ".bbb."], mouth: ["m..m", ".mm."], marks: [["f", 4, 16], ["f", 6, 15], ["f", 7, 17], ["f", 17, 16], ["f", 15, 15], ["f", 14, 17]] },
  // 흉터: 한쪽 눈을 가로지른 옛 상처
  scar: { open: ["K....", ".KKKK", "wDPDK", "wCPCw", NO, NO], blink: [NO, NO, "K....", ".KKKK", NO, NO], smile: SMILE, brow: ["bbbb.", NO], mouth: ["....", "mmm."], marks: [["s", 17, 5], ["s", 17, 6], ["s", 16, 7], ["s", 16, 14], ["s", 15, 15], ["s", 15, 16]] },
} satisfies Record<string, Eyes>);
const COLOR: Record<string, RGBA> = {
  f: D.skin[0], s: hex("#c0605e"),
  K: INK, D: D.eye[0], C: D.eye[2], c: D.eye[3], P: hex("#1d1730"), w: hex("#efe6e8"), l: D.skin[1], b: D.hair[1],
  r: hex("#ffb6ae"), m: hex("#b0525e"), H: hex("#f4f6ff"),
};
function draw(e: Eyes, mode: "open" | "blink" | "smile"): string[] {
  const g = Array.from({ length: 20 }, () => Array<string>(22).fill("."));
  const put = (rows: string[], x: number, y: number, flip: boolean) =>
    rows.forEach((r, j) => [...r].forEach((c, i) => c !== "." && (g[y + j][flip ? x + r.length - 1 - i : x + i] = c)));
  for (const flip of [false, true]) {
    put(e.brow, flip ? 13 : 4, 6, flip);
    put(e[mode], flip ? 13 : 4, 9, flip);
    put(["rr"], flip ? 18 : 2, 15, false);
  }
  // 반짝임은 한 픽셀만
  if (mode === "open" && e !== FACES.sleepy && e !== FACES.slit) for (const x of [4, 13]) {
    const row = [10, 11, 12].find((y) => "DC".includes(g[y][x + 1]));
    if (row) g[row][x + 1] = "H";
  }
  put(mode === "smile" ? ["mmmm", "mrrm", ".mm."] : e.mouth, 9, 16, false);
  for (const [c, x, y] of e.marks ?? []) g[y][x] = c;
  return g.map((r) => r.join(""));
}
export const faces: ModelDef[] = Object.entries(FACES).map(([name, e]) => {
  const s = sculpt();
  for (const [bone, mode] of [["faceOpen", "open"], ["faceBlink", "blink"], ["faceSmile", "smile"]] as const) {
    const g = draw(e, mode);
    const plate: Paint = (t) => COLOR[g[Math.floor((N + 10 - t.y) * 2)]?.[Math.floor((5.5 - t.x) * 2)]] ?? D.skin[t.y > N + 7.5 ? 1 : 2];
    s.add(bone, [-5.5, N + 2, -5.12], [5.5, N + 10, -4.9], plate);
    s.add(bone, [-4.5, N + 1, -5.12], [4.5, N + 2, -4.9], plate);
    s.add(bone, [-3, N, -5.12], [3, N + 1, -4.9], plate);
  }
  return { name: `face-${name}`, bones, boxes: s.boxes, anims: [], density: 2 };
});
