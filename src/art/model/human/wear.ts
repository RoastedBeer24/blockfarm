// 옷, 신발, 모자, 손에 드는 것. 칸(slot)마다 하나씩 입는다. 맨몸 위에 살짝 부풀려 씌운다.

import { cel, cloth, D, flat, from, hex, mat, on, type Paint, pick, sculpt, wood } from "../kit";
import type { ModelDef } from "../types";
import { bones, HIP, N } from "./rig";

type Hand = ReturnType<typeof sculpt>;
const make = (name: string, fn: (h: Hand) => void): ModelDef => {
  const h = sculpt();
  fn(h);
  return { name, bones, boxes: h.boxes, anims: [], density: 2 };
};
const top = cloth(D.top), trim = cloth(D.trim), bottom = cloth(D.bottom), accent = mat(D.accent), shoe = mat(D.shoe);
const dark = from("#3b3550"), steel = from("#b9cbe0"), straw = from("#ecc874"), grip = from("#7a4a34");

export const wears: ModelDef[] = [
  // 모험가: 허리띠를 맨 튜닉, 한쪽 어깨 갑옷, 짧은 망토
  make("top-tunic", (h) => {
    h.add("body", [-3.5, HIP + 0.4, -2.1], [3.5, N - 0.4, 2.1], (t) => (t.nz < -0.5 && Math.abs(t.x) < 1 && t.y > N - 3 ? D.trim[Math.abs(t.x) < 0.5 ? 1 : 2] : top(t)));
    h.add("skirtF", [-3.7, HIP - 1.8, -2.5], [3.7, HIP + 1.2, -1.5], (t) => (on(t).n !== 1 && on(t).low < 0.5 ? D.trim[2] : top(t)), [-6, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtB", [-3.7, HIP - 1.8, 1.5], [3.7, HIP + 1.2, 2.5], (t) => (on(t).n !== 1 && on(t).low < 0.5 ? D.trim[2] : top(t)), [6, 0, 0], [0, HIP + 1, 2]);
    h.add("body", [-3.8, HIP + 0.9, -2.4], [3.8, HIP + 2.3, 2.4], mat(D.shoe));
    h.add("body", [-1, HIP + 0.7, -2.8], [1, HIP + 2.5, -2.2], accent);
    h.add("body", [2, HIP - 0.8, -2.9], [3.8, HIP + 1.2, -1.9], mat(D.shoe, { lift: 0.1 }));
    h.pair("armR", [2.8, 13.4, -1.7], [5.8, N - 0.2, 1.7], (t) => (t.y < 14.2 ? D.trim[2] : top(t)));
    h.pair("foreR", [2.8, 10.2, -1.5], [5.5, 12.8, 1.5], mat(D.shoe));
    // 왼쪽 어깨 갑옷
    h.add("armL", [-6.6, N - 2.4, -2.2], [-2.8, N + 0.2, 2.2], mat(steel));
    h.add("armL", [-6.9, N - 3.2, -1.8], [-4.6, N - 1.8, 1.8], mat(steel, { lift: -0.15 }));
    // 망토: 목을 두르고 등으로 떨어진다
    const cape: Paint = (t) => (on(t).n !== 1 && on(t).low > 0.4 && on(t).low < 1 ? D.accent[3] : cloth(D.accent, { fold: 0.2 })(t));
    h.add("body", [-4, N - 1.6, -2.7], [4, N + 0.5, 2.9], cloth(D.accent));
    h.add("back", [-4, N - 9.4, 2.4], [4, N - 0.6, 3.3], cape, [5, 0, 0], [0, N - 1, 2.8]);
    h.add("body", [-0.9, N - 1.8, -3.2], [0.9, N - 0.2, -2.6], mat(D.trim));
  }),
  // 마법사 로브: 넓은 소매와 금빛 단, 가슴의 보석
  make("top-robe", (h) => {
    const hem: Paint = (t) => (on(t).n !== 1 && on(t).low > 0.4 && on(t).low < 1 ? D.accent[2] : top(t));
    h.add("body", [-3.5, HIP + 0.2, -2.1], [3.5, N - 0.4, 2.1], (t) => (t.nz < -0.5 && Math.abs(t.x) < 1 ? D.trim[2] : t.nz < -0.5 && Math.abs(t.x) < 1.5 ? D.accent[2] : top(t)));
    h.add("skirtF", [-4, HIP - 3, -2.7], [4, HIP + 1, -1.7], hem, [-9, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtB", [-4, HIP - 4.6, 1.7], [4, HIP + 1, 2.7], hem, [9, 0, 0], [0, HIP + 1, 2]);
    h.pair("body", [2.8, HIP - 3.6, -2.5], [3.8, HIP + 1, 2.5], hem, [0, 0, 9], [3.3, HIP + 1, 0]);
    h.add("body", [-3.8, HIP + 0.8, -2.35], [3.8, HIP + 1.9, 2.35], mat(D.accent));
    h.add("body", [-4.1, N - 2.6, -2.7], [4.1, N + 0.3, 2.8], (t) => (on(t).n !== 1 && on(t).low < 0.5 ? D.accent[2] : top(t)));
    h.add("body", [-0.8, N - 3, -3.3], [0.8, N - 1.4, -2.6], mat(D.eye, { lift: 0.15 }));
    h.pair("armR", [2.8, 12.8, -1.8], [6, N - 0.3, 1.8], top);
    h.pair("foreR", [2.5, 9.8, -2.4], [6.3, 13.4, 2.4], (t) => (t.ny < -0.5 ? D.trim[0] : on(t).low < 0.5 ? D.accent[2] : top(t)));
  }),
  // 사냥꾼 조끼: 끈으로 여민 가죽 조끼에 두건을 두르고 화살통을 멨다
  make("top-ranger", (h) => {
    h.add("body", [-3.3, HIP + 0.6, -1.95], [3.3, N - 0.5, 1.95], trim);
    const vest: Paint = (t) => (t.nz < -0.5 && Math.abs(t.x) < 1.5 ? (Math.abs(t.x) < 1 && Math.floor(t.y * 2) % 4 === 0 ? D.shoe[1] : D.trim[Math.abs(t.x) > 1 ? 1 : 2]) : on(t).n !== 1 && on(t).low < 0.5 ? D.shoe[2] : top(t));
    h.add("body", [-3.6, HIP + 0.2, -2.2], [3.6, N - 1, 2.2], vest);
    h.add("body", [-3.8, HIP + 0.8, -2.45], [3.8, HIP + 1.9, 2.45], mat(D.shoe));
    h.add("body", [-0.9, HIP + 0.6, -2.8], [0.9, HIP + 2.1, -2.3], accent);
    h.pair("armR", [2.8, 13, -1.6], [5.7, N - 0.3, 1.6], trim);
    h.pair("foreR", [2.8, 10.2, -1.5], [5.5, 13.3, 1.5], (t) => (Math.floor(t.y * 2) % 4 === 0 ? D.shoe[1] : D.shoe[2]));
    h.add("body", [-4, N - 1.8, -2.8], [4, N + 0.4, 2.9], cloth(D.accent));
    h.add("back", [-2.8, N - 3.4, 2.2], [2.8, N + 0.4, 4.4], cloth(D.accent));
    h.add("back", [-3.4, HIP + 1, 2.6], [-0.4, N - 2.6, 5], mat(D.shoe), [0, 0, -18]);
    for (const [x, z] of [[-3.6, 3.2], [-2.6, 4.2], [-1.8, 3.2]]) h.add("back", [x - 0.4, N - 3, z - 0.4], [x + 0.4, N + 0.6, z + 0.4], (t) => (t.y > N - 1 ? D.trim[3] : grip[2]), [0, 0, -18], [-1.9, HIP + 4.8, 3.8]);
  }),
  // 세일러 깃이 달린 셔츠와 리본
  make("top-sailor", (h) => {
    h.add("body", [-3.4, HIP + 0.6, -2], [3.4, N - 0.5, 2], trim);
    const collar: Paint = (t) => (on(t).n !== 1 && on(t).low > 0.4 && on(t).low < 1 ? D.trim[2] : top(t));
    h.add("body", [-3.9, N - 2.6, 1.6], [3.9, N + 0.2, 2.6], collar);
    h.pair("body", [0.9, N - 3, -2.5], [3.8, N + 0.2, 2], collar, [0, 0, 0]);
    h.pair("body", [0.3, N - 3.6, -3.1], [2.7, N - 1.9, -2.3], accent, [0, 0, 14]);
    h.pair("body", [0.2, N - 5.6, -2.9], [1.3, N - 3, -2.3], accent, [0, 0, 12]);
    h.add("body", [-0.7, N - 3.4, -3.4], [0.7, N - 2.1, -2.4], mat(D.accent, { lift: 0.25 }));
    h.pair("armR", [2.8, 13.6, -1.8], [6, N - 0.2, 1.8], (t) => (t.y < 14.6 ? top(t) : trim(t)));
  }),
  // 멜빵 작업복: 농부의 옷. 바지 칸과 짝이 맞는 가슴판
  make("top-overall", (h) => {
    h.add("body", [-3.3, HIP + 0.6, -1.95], [3.3, N - 0.5, 1.95], top);
    h.add("body", [-2.3, HIP + 1, -2.5], [2.3, N - 3, -1.9], bottom);
    h.add("body", [-1.2, HIP + 2.6, -2.8], [1.2, HIP + 4.4, -2.4], (t) => D.bottom[on(t).top < 0.5 ? 3 : 1]);
    h.pair("body", [1.4, HIP + 4, -2.4], [2.6, N - 0.2, 2.4], bottom);
    h.pair("body", [1.5, N - 4, -2.8], [2.5, N - 3, -2.3], accent);
    h.pair("armR", [2.8, 13, -1.6], [5.7, N - 0.3, 1.6], top);
    h.pair("armR", [2.7, 12.6, -1.8], [5.8, 13.8, 1.8], trim);
    h.pair("body", [0.3, N - 1.3, -2.6], [2.8, N + 0.3, -1.4], trim, [0, 0, 10]);
  }),
  make("bottom-shorts", (h) => {
    h.add("body", [-3.2, HIP - 0.8, -1.95], [3.2, HIP + 1.4, 1.95], (t) => (t.y > HIP + 0.6 ? (Math.abs(t.x) < 0.6 && t.nz < 0 ? D.accent[2] : D.shoe[1]) : bottom(t)));
    h.pair("legR", [-0.05, 5.8, -1.75], [3.25, HIP + 0.1, 1.75], (t) => (t.y < 6.4 ? D.bottom[3] : bottom(t)));
  }),
  make("bottom-skirt", (h) => {
    const pleat: Paint = (t) => {
      const p = on(t);
      if (p.n !== 1 && p.low > 0.4 && p.low < 1) return D.trim[2];
      return pick(D.bottom, cel(t) - (p.n !== 1 && Math.floor(p.u * 2) % 3 === 0 ? 0.25 : 0));
    };
    h.add("body", [-3.3, HIP + 0.2, -2], [3.3, HIP + 1.6, 2], mat(D.bottom, { lift: 0.1 }));
    h.add("skirtF", [-3.9, HIP - 3.4, -2.6], [3.9, HIP + 0.8, -1.6], pleat, [-10, 0, 0], [0, HIP + 0.8, -2]);
    h.add("skirtB", [-3.9, HIP - 3.4, 1.6], [3.9, HIP + 0.8, 2.6], pleat, [10, 0, 0], [0, HIP + 0.8, 2]);
    h.pair("body", [2.7, HIP - 3.2, -2.5], [3.7, HIP + 0.8, 2.5], pleat, [0, 0, 10], [3.2, HIP + 0.8, 0]);
    h.pair("legR", [0.1, 4.6, -1.5], [3, 6.8, 1.5], (t) => (t.y > 6.2 ? D.trim[2] : cloth(dark)(t)));
    h.pair("shinR", [0.15, 1, -1.4], [2.95, 5.4, 1.4], cloth(dark));
  }),
  make("bottom-pants", (h) => {
    h.add("body", [-3.2, HIP - 0.8, -1.95], [3.2, HIP + 1.4, 1.95], (t) => (t.y > HIP + 0.6 ? D.shoe[1] : bottom(t)));
    h.pair("legR", [0, 4.6, -1.6], [3.1, HIP + 0.1, 1.6], bottom);
    h.pair("shinR", [0, 1, -1.6], [3.1, 5.4, 1.6], (t) => (t.y < 1.8 ? D.bottom[3] : bottom(t)));
  }),
  make("shoes-boots", (h) => {
    h.pair("shinR", [-0.05, 0.6, -1.7], [3.15, 3.6, 1.7], shoe);
    h.pair("shinR", [-0.2, 3.1, -1.9], [3.3, 4.2, 1.9], mat(D.trim));
    h.pair("shinR", [-0.05, 0.6, -3], [3.15, 2.2, -1.4], mat(D.shoe, { lift: 0.1 }));
    h.pair("shinR", [-0.15, -0.1, -3.2], [3.25, 0.8, 1.9], flat(dark[1]));
  }),
  // 가죽 단화: 발목 끈과 놋쇠 버클
  make("shoes-leather", (h) => {
    h.pair("shinR", [0, 0.6, -1.6], [3.1, 2.4, 1.6], shoe);
    h.pair("shinR", [0, 0.6, -3], [3.1, 1.8, -1.4], mat(D.shoe, { lift: 0.1 }));
    h.pair("shinR", [-0.1, 2, -1.75], [3.2, 2.9, 1.75], mat(D.shoe, { lift: -0.2 }));
    h.pair("shinR", [1, 1.6, -3.2], [2.1, 2.2, -2.2], accent);
    h.pair("shinR", [-0.1, -0.1, -3.15], [3.2, 0.7, 1.8], flat(dark[1]));
  }),
  // 무쇠 정강이받이
  make("shoes-greaves", (h) => {
    h.pair("shinR", [-0.05, 0.6, -1.7], [3.15, 4.4, 1.7], shoe);
    h.pair("shinR", [0.2, 1.8, -2.2], [2.9, 5, -1.5], mat(steel));
    h.pair("shinR", [0, 4.4, -2.4], [3.1, 5.9, -1.4], mat(steel, { lift: 0.1 }));
    h.pair("shinR", [-0.05, 0.6, -3], [3.15, 2, -1.4], mat(steel, { lift: -0.1 }));
    h.pair("shinR", [-0.15, -0.1, -3.2], [3.25, 0.8, 1.9], flat(dark[1]));
  }),
  // 밀짚모자: 얼굴이 보이도록 뒤로 젖혀 쓴다
  make("hat-straw", (h) => {
    const weave: Paint = (t) => pick(straw, cel(t) - ((Math.floor(on(t).u * 2) + Math.floor(on(t).v * 2)) % 4 === 0 ? 0.25 : 0));
    const rot: [number, number, number] = [15, 0, 0], pivot: [number, number, number] = [0, N + 9.8, 5];
    h.add("head", [-9.4, N + 9.6, -8], [9.4, N + 10.4, 9], weave, rot, pivot);
    h.add("head", [-7.8, N + 9.65, -9.2], [7.8, N + 10.35, 10.2], weave, rot, pivot);
    h.add("head", [-6.3, N + 10.2, -5.9], [6.3, N + 11.8, 6.1], accent, rot, pivot);
    h.add("head", [-6.1, N + 11.6, -5.6], [6.1, N + 13.6, 5.8], weave, rot, pivot);
    h.add("head", [-4.6, N + 13.5, -4.2], [4.6, N + 14.4, 4.4], weave, rot, pivot);
  }),
  // 마법사 모자: 넓은 챙과 뒤로 꺾인 고깔
  make("hat-witch", (h) => {
    const rot: [number, number, number] = [13, 0, 0], pivot: [number, number, number] = [0, N + 9.8, 5], felt: Paint = (t) => pick(D.top, t.ny > 0.3 ? 0.6 : on(t).n !== 1 && on(t).low < 0.5 ? 0.25 : 0.5);
    h.add("head", [-9.2, N + 9.8, -7.8], [9.2, N + 10.7, 8.8], felt, rot, pivot);
    h.add("head", [-7.6, N + 9.85, -9], [7.6, N + 10.65, 10], felt, rot, pivot);
    h.add("head", [-6.3, N + 10.4, -5.9], [6.3, N + 12.2, 6.1], accent, rot, pivot);
    h.add("head", [-1.5, N + 10.6, -6.5], [1.5, N + 12.8, -5.7], mat(D.trim), rot, pivot);
    h.add("head", [-6, N + 12, -5.6], [6, N + 14.4, 5.8], felt, rot, pivot);
    h.add("head", [-4.4, N + 14.2, -3.6], [4.4, N + 17.2, 5], felt, [20, 0, 0], [0, N + 14, 3]);
    h.add("head", [-2.9, N + 16.8, -1.2], [2.9, N + 20, 4.4], felt, [34, 0, 0], [0, N + 16, 3]);
    h.add("head", [-1.6, N + 19.4, 0.6], [1.6, N + 22.6, 3.8], felt, [52, 0, 0], [0, N + 18, 3]);
  }),
  // 고양이 귀 머리띠
  make("hat-cat", (h) => {
    const ear: Paint = (t) => (t.nz < -0.5 && on(t).side > 0.6 && on(t).low > 0.4 ? hex("#ffb9c2") : pick(D.hair, cel(t)));
    h.pair("head", [1.8, N + 11, -2.4], [5.6, N + 13.6, -0.6], ear, [0, 0, -12]);
    h.pair("head", [3, N + 13.2, -2.3], [5.6, N + 15.2, -0.7], ear, [0, 0, -12]);
    h.add("head", [-5.9, N + 10.8, -3], [-3.4, N + 12.2, -0.2], accent, [0, 0, 12]);
  }),
  make("held-sword", (h) => {
    const G = 9.3;
    const blade: Paint = (t) => (Math.abs(t.nx) > 0.5 ? steel[t.y > G + 0.4 ? 4 : t.y > G - 0.4 ? 1 : 2] : steel[t.ny > 0 ? 4 : 2]);
    h.add("held", [3.6, G - 0.5, -2.6], [4.6, G + 0.5, 2.6], mat(grip));
    h.add("held", [3.3, G - 0.8, 2.4], [4.9, G + 0.8, 3.8], accent);
    h.add("held", [3.2, G - 2.6, -3.8], [5, G + 2.6, -2.5], accent);
    h.add("held", [3.7, G - 1.5, -15], [4.5, G + 1.5, -3.6], blade);
    h.add("held", [3.7, G - 0.9, -17], [4.5, G + 0.9, -14.8], blade);
    h.add("held", [3.4, G - 0.7, -4.4], [4.8, G + 0.7, -3.2], mat(D.eye, { lift: 0.2 }));
  }),
  make("held-sickle", (h) => {
    const G = 9.3;
    h.add("held", [3.6, G - 0.5, -3], [4.6, G + 0.5, 3], wood(from("#a9744c")));
    h.add("held", [3.8, G - 0.8, -6.4], [4.4, G + 0.8, -2.8], mat(steel));
    h.add("held", [3.8, G - 0.7, -8], [4.4, G + 2.4, -6.2], mat(steel, { lift: 0.1 }));
    h.add("held", [3.8, G + 2, -7.4], [4.4, G + 5, -5.8], mat(steel, { lift: 0.2 }));
    h.add("held", [3.5, G - 0.7, 2.6], [4.7, G + 0.7, 3.8], accent);
  }),
  make("held-axe", (h) => {
    const G = 9.3;
    h.add("held", [3.6, G - 0.5, -13], [4.6, G + 0.5, 5], wood(from("#a9744c")));
    h.add("held", [3.3, G - 0.9, -13.6], [4.9, G + 0.9, -9.4], mat(steel, { lift: -0.2 }));
    h.add("held", [3.6, G - 3.4, -13.2], [4.6, G - 0.6, -9.6], mat(steel));
    h.add("held", [3.8, G - 5, -14.4], [4.4, G - 3, -8.4], mat(steel, { lift: 0.25 }));
    h.add("held", [3.5, G - 0.7, 3], [4.7, G + 0.7, 4.6], accent);
  }),
  make("held-pick", (h) => {
    const G = 9.3;
    h.add("held", [3.6, G - 0.5, -13], [4.6, G + 0.5, 5], wood(from("#a9744c")));
    h.add("held", [3.2, G - 1.6, -13.8], [5, G + 1.6, -11.4], mat(steel, { lift: -0.2 }));
    for (const s of [-1, 1]) {
      h.add("held", [3.5, G + (s > 0 ? 1.4 : -4.8), -13.4], [4.7, G + (s > 0 ? 4.8 : -1.4), -11.8], mat(steel));
      h.add("held", [3.7, G + (s > 0 ? 4.6 : -6.8), -13], [4.5, G + (s > 0 ? 6.8 : -4.6), -11.4], mat(steel, { lift: 0.25 }));
    }
    h.add("held", [3.5, G - 0.7, 3], [4.7, G + 0.7, 4.6], accent);
  }),
  make("held-hoe", (h) => {
    const G = 9.3;
    h.add("held", [3.6, G - 0.5, -13], [4.6, G + 0.5, 6], wood(from("#b07a4a")));
    h.add("held", [3.3, G - 0.9, -14], [4.9, G + 0.9, -12], mat(steel, { lift: -0.2 }));
    h.add("held", [2.2, G - 5.4, -13.8], [6, G - 0.6, -12.8], mat(steel));
    h.add("held", [3.5, G - 0.7, 3.4], [4.7, G + 0.7, 5], accent);
  }),
];
