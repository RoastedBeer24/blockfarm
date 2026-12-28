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
  // 기사 갑옷: 가슴판과 겹친 어깨판, 허리에 두른 천
  make("top-plate", (h) => {
    const plate = mat(steel), low = mat(steel, { lift: -0.15 }), chain: Paint = (t) => steel[(Math.floor(t.x * 2) + Math.floor(t.y * 2) + Math.floor(t.z * 2)) % 2 ? 1 : 2];
    h.add("body", [-3.5, HIP + 0.4, -2.05], [3.5, N - 0.4, 2.05], chain);
    h.add("body", [-3.7, HIP + 3, -2.6], [3.7, N - 0.8, 2.5], (t) => (t.nz < -0.5 && Math.abs(t.x) < 0.5 ? steel[4] : plate(t)));
    h.add("body", [-3, HIP + 1.9, -2.45], [3, HIP + 3.2, 2.35], low);
    h.add("body", [-3.85, HIP + 0.8, -2.4], [3.85, HIP + 2, 2.4], mat(D.shoe));
    h.add("body", [-0.9, HIP + 0.6, -2.8], [0.9, HIP + 2.2, -2.3], accent);
    h.add("skirtF", [-3.4, HIP - 2.6, -2.7], [3.4, HIP + 1.2, -1.8], (t) => (on(t).n !== 1 && on(t).low < 0.5 ? D.accent[2] : top(t)), [-7, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtB", [-3.4, HIP - 2.6, 1.8], [3.4, HIP + 1.2, 2.7], (t) => (on(t).n !== 1 && on(t).low < 0.5 ? D.accent[2] : top(t)), [7, 0, 0], [0, HIP + 1, 2]);
    h.pair("armR", [2.7, N - 2.6, -2.3], [6.4, N + 0.2, 2.3], plate);
    h.pair("armR", [3.2, N - 3.8, -2], [6.7, N - 2.3, 2], low);
    h.pair("armR", [2.8, 13, -1.6], [5.7, N - 3.4, 1.6], chain);
    h.pair("foreR", [2.7, 10, -1.7], [5.7, 13.4, 1.7], (t) => (on(t).n !== 1 && (on(t).top < 0.5 || on(t).low < 0.5) ? D.accent[2] : plate(t)));
    h.add("body", [-3, N - 1.2, -2.7], [3, N + 0.5, 2.8], low);
  }),
  // 귀족 외투: 금단추 두 줄과 뒤로 갈라진 자락
  make("top-coat", (h) => {
    const edge = (p: Paint): Paint => (t) => (on(t).n !== 1 && on(t).low < 0.5 ? D.accent[2] : p(t));
    h.add("body", [-3.3, HIP + 0.6, -1.95], [3.3, N - 0.5, 1.95], trim);
    h.add("body", [-3.65, HIP + 0.3, -2.3], [3.65, N - 0.6, 2.3], (t) => (t.nz < -0.5 && Math.abs(t.x) < 0.5 ? D.trim[2] : t.nz < -0.5 && Math.abs(Math.abs(t.x) - 1.25) < 0.3 && Math.floor(t.y * 2) % 4 === 0 ? D.accent[3] : top(t)));
    h.add("skirtB", [-3.8, HIP - 4.6, 1.7], [-0.15, HIP + 0.8, 2.7], edge(top), [8, 0, 0], [0, HIP + 1, 2]);
    h.add("skirtB", [0.15, HIP - 4.6, 1.7], [3.8, HIP + 0.8, 2.7], edge(top), [8, 0, 0], [0, HIP + 1, 2]);
    h.pair("body", [3, HIP - 2.2, -1.6], [3.8, HIP + 0.7, 2.2], edge(top), [0, 0, 6], [3.4, HIP + 0.8, 0]);
    h.pair("body", [1.1, N - 2.8, -2.75], [3.3, N - 0.2, -2.1], accent, [0, 0, -12]);
    h.add("body", [-3.9, N - 1.4, -1.2], [3.9, N + 0.9, 2.9], (t) => (on(t).n !== 1 && on(t).top < 0.5 ? D.accent[2] : top(t)));
    h.add("body", [-1.1, N - 2.4, -2.9], [1.1, N - 0.1, -2.2], cloth(D.trim, { lift: 0.1 }));
    h.pair("armR", [2.8, 13, -1.65], [5.75, N - 0.3, 1.65], top);
    h.pair("armR", [2.7, N - 1.4, -1.9], [6.2, N + 0.05, 1.9], accent);
    h.pair("foreR", [2.75, 10.6, -1.55], [5.6, 13.3, 1.55], top);
    h.pair("foreR", [2.55, 9.8, -1.85], [5.9, 11.4, 1.85], (t) => (on(t).n !== 1 && on(t).top < 0.5 ? D.accent[2] : trim(t)));
  }),
  // 마을 옷: 부푼 소매 블라우스에 끈으로 조인 조끼
  make("top-bodice", (h) => {
    h.add("body", [-3.35, HIP + 0.6, -2], [3.35, N - 0.5, 2], trim);
    h.add("body", [-3.6, HIP + 0.3, -2.3], [3.6, N - 3.2, 2.3], (t) => (t.nz < -0.5 && Math.abs(t.x) < 1 ? (Math.floor(t.y * 2) % 3 === 0 ? D.accent[2] : D.trim[1]) : top(t)));
    h.pair("body", [1.5, N - 3.6, -2.25], [2.7, N - 0.2, 2.25], top);
    h.add("body", [-3.9, HIP + 0.1, -2.5], [3.9, HIP + 1, 2.5], accent);
    h.pair("armR", [2.7, N - 3.8, -2.2], [6.5, N + 0.1, 2.2], cloth(D.trim, { fold: 0.3 }));
    h.pair("armR", [2.8, 13.1, -1.6], [5.7, N - 3.4, 1.6], trim);
    h.pair("foreR", [2.7, 11, -1.6], [5.6, 13.4, 1.6], trim);
    h.pair("foreR", [2.6, 10.6, -1.8], [5.8, 11.6, 1.8], accent);
    h.pair("body", [0.2, N - 1.2, -2.6], [3, N + 0.4, -1.4], trim, [0, 0, 12]);
  }),
  // 누비옷: 마름모로 누빈 두꺼운 윗옷
  make("top-gambeson", (h) => {
    const quilt: Paint = (t) => {
      const p = on(t), a = Math.floor(p.u * 2), b = Math.floor(p.v * 2);
      return p.n !== 1 && ((a + b) % 5 === 0 || (((a - b) % 5) + 5) % 5 === 0) ? D.top[1] : pick(D.top, cel(t));
    };
    h.add("body", [-3.7, HIP - 0.2, -2.35], [3.7, N - 0.4, 2.35], quilt);
    h.add("skirtF", [-3.8, HIP - 2.4, -2.7], [3.8, HIP + 1, -1.7], quilt, [-6, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtB", [-3.8, HIP - 2.4, 1.7], [3.8, HIP + 1, 2.7], quilt, [6, 0, 0], [0, HIP + 1, 2]);
    h.add("body", [-3.95, HIP + 1, -2.6], [3.95, HIP + 2.3, 2.6], mat(D.shoe));
    h.add("body", [-2.6, HIP + 0.8, -3], [-0.9, HIP + 2.5, -2.4], accent);
    h.pair("armR", [2.7, 13, -1.9], [6, N - 0.1, 1.9], quilt);
    h.pair("foreR", [2.7, 10.2, -1.7], [5.7, 13.4, 1.7], (t) => (t.y < 11.4 ? mat(D.shoe)(t) : quilt(t)));
    h.add("body", [-3.4, N - 1.2, -2.6], [3.4, N + 0.6, 2.7], (t) => (on(t).n !== 1 && on(t).top < 0.5 ? D.trim[2] : pick(D.top, cel(t))));
  }),
  // 대장장이: 걷어 올린 소매와 가죽 앞치마
  make("top-smith", (h) => {
    const hide = mat(D.shoe), pocket = mat(D.shoe, { lift: 0.18 });
    h.add("body", [-3.35, HIP + 0.6, -2], [3.35, N - 0.5, 2], top);
    h.add("body", [-2.7, HIP + 1.4, -2.55], [2.7, N - 2.2, -1.9], hide);
    h.add("skirtF", [-3.3, HIP - 4.4, -2.9], [3.3, HIP + 1.6, -2.1], hide, [-4, 0, 0], [0, HIP + 1, -2]);
    h.add("skirtF", [0.3, HIP - 2, -3.3], [2.6, HIP + 0.2, -2.7], pocket, [-4, 0, 0], [0, HIP + 1, -2]);
    h.add("body", [-3.7, HIP + 0.7, -2.3], [3.7, HIP + 1.7, 2.4], mat(D.shoe, { lift: -0.2 }));
    h.pair("body", [1.6, N - 2.8, -2.4], [2.5, N + 0.1, 2.3], mat(D.shoe, { lift: -0.1 }));
    h.pair("armR", [2.8, 13.8, -1.75], [5.8, N - 0.3, 1.75], top);
    h.pair("armR", [2.65, 13, -1.95], [5.95, 14.4, 1.95], mat(D.top, { lift: 0.15 }));
    h.pair("foreR", [2.75, 9.9, -1.5], [5.5, 11.6, 1.5], hide);
    h.pair("body", [0.3, N - 1.4, -2.5], [2.7, N + 0.3, -1.4], top, [0, 0, 12]);
  }),
  // 여행자: 어깨를 덮는 짧은 망토와 가로멘 끈
  make("top-traveler", (h) => {
    const mantle: Paint = (t) => (on(t).n !== 1 && on(t).low > 0.4 && on(t).low < 1 ? D.accent[2] : cloth(D.top, { fold: 0.25 })(t));
    h.add("body", [-3.4, HIP + 0.5, -2.05], [3.4, N - 0.5, 2.05], trim);
    h.add("body", [-3.7, HIP + 0.8, -2.35], [3.7, HIP + 2, 2.35], mat(D.shoe));
    h.add("body", [-4.6, N - 4.4, -2.9], [4.6, N - 0.4, 3], mantle);
    h.add("body", [-3.7, N - 1.4, -3.1], [3.7, N + 0.7, 3.2], cloth(D.top, { lift: 0.1 }));
    h.add("body", [-0.8, N - 1.6, -3.6], [0.8, N - 0.1, -2.9], accent);
    h.add("body", [-3.5, HIP + 1.4, -2.5], [-1.2, HIP + 3.4, -1.9], mat(D.shoe, { lift: 0.15 }));
    h.pair("armR", [2.9, 13, -1.8], [6.4, N - 0.6, 1.8], mantle);
    h.pair("foreR", [2.75, 10.4, -1.5], [5.5, 13.4, 1.5], (t) => (t.y < 12.4 && Math.floor(t.y * 2) % 3 === 0 ? D.shoe[1] : t.y < 12.4 ? D.shoe[2] : trim(t)));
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
  // 발목까지 오는 긴 치마와 앞치마
  make("bottom-long", (h) => {
    const hem: Paint = (t) => (on(t).n !== 1 && on(t).low > 0.4 && on(t).low < 1.4 ? D.trim[2] : cloth(D.bottom, { fold: 0.3 })(t));
    h.add("body", [-3.35, HIP + 0.2, -2.05], [3.35, HIP + 1.6, 2.05], mat(D.bottom, { lift: 0.1 }));
    h.add("skirtF", [-4, HIP - 7, -3], [4, HIP + 0.8, -1.8], hem, [-15, 0, 0], [0, HIP + 0.8, -2]);
    h.add("skirtB", [-4, HIP - 7, 1.5], [4, HIP + 0.8, 2.7], hem, [9, 0, 0], [0, HIP + 0.8, 2]);
    h.pair("body", [2.8, HIP - 6.8, -2.5], [3.8, HIP + 0.8, 2.5], hem, [0, 0, 8], [3.2, HIP + 0.8, 0]);
    h.add("skirtF", [-2.4, HIP - 5.6, -3.4], [2.4, HIP + 0.9, -2.8], cloth(D.trim), [-15, 0, 0], [0, HIP + 0.8, -2]);
    h.pair("shinR", [0.15, 1, -1.4], [2.95, 5.4, 1.4], cloth(dark));
  }),
  // 다리 갑옷
  make("bottom-plate", (h) => {
    h.add("body", [-3.2, HIP - 0.8, -1.95], [3.2, HIP + 1.4, 1.95], bottom);
    h.pair("legR", [0, 4.8, -1.6], [3.1, HIP + 0.1, 1.6], bottom);
    h.pair("legR", [0.2, 6, -2.1], [3.5, HIP - 0.3, 1.3], mat(steel));
    h.pair("shinR", [0, 1, -1.6], [3.1, 5.2, 1.6], bottom);
    h.pair("shinR", [0.15, 4, -2.3], [3.2, 5.9, -1.1], mat(steel, { lift: 0.15 }));
  }),
  // 무릎바지와 긴 양말
  make("bottom-breeches", (h) => {
    h.add("body", [-3.25, HIP - 0.8, -2], [3.25, HIP + 1.4, 2], (t) => (t.y > HIP + 0.6 ? D.shoe[1] : bottom(t)));
    h.pair("legR", [-0.1, 5.4, -1.95], [3.5, HIP + 0.1, 1.95], cloth(D.bottom, { fold: 0.28 }));
    h.pair("legR", [-0.05, 4.5, -1.6], [3.15, 5.8, 1.6], accent);
    h.pair("shinR", [0.15, 1, -1.4], [2.95, 5.4, 1.4], trim);
  }),
  // 통 넓은 바지: 발목에서 여몄다
  make("bottom-baggy", (h) => {
    h.add("body", [-3.3, HIP - 1, -2.05], [3.3, HIP + 1.4, 2.05], (t) => (t.y > HIP + 0.5 ? D.accent[2] : bottom(t)));
    h.pair("legR", [-0.1, 4.6, -2], [3.6, HIP + 0.1, 2], cloth(D.bottom, { fold: 0.3 }));
    h.pair("shinR", [-0.1, 2.2, -2], [3.6, 5.4, 2], cloth(D.bottom, { fold: 0.3 }));
    h.pair("shinR", [0.1, 1.2, -1.6], [3.1, 2.6, 1.6], mat(D.bottom, { lift: -0.2 }));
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
  // 무릎까지 오는 긴 장화
  make("shoes-tall", (h) => {
    h.pair("shinR", [-0.1, 0.6, -1.75], [3.2, 5, 1.75], shoe);
    h.pair("shinR", [-0.3, 4.2, -2], [3.4, 5.7, 2], mat(D.shoe, { lift: 0.2 }));
    h.pair("shinR", [-0.2, 2.2, -1.9], [3.3, 2.9, 1.9], accent);
    h.pair("shinR", [-0.05, 0.6, -3], [3.15, 2.1, -1.4], mat(D.shoe, { lift: 0.1 }));
    h.pair("shinR", [-0.15, -0.1, -3.2], [3.25, 0.8, 1.9], flat(dark[1]));
  }),
  // 샌들
  make("shoes-sandals", (h) => {
    h.pair("shinR", [0, -0.1, -3], [3.1, 0.7, 1.7], mat(D.shoe, { lift: -0.2 }));
    h.pair("shinR", [0.15, 0.6, -2.5], [2.95, 1.5, -1.6], shoe);
    h.pair("shinR", [0.1, 1.5, -1.5], [3, 2.1, 1.5], shoe);
    h.pair("shinR", [0.1, 2.9, -1.5], [3, 3.5, 1.5], shoe);
    h.pair("shinR", [1.2, 0.8, -2.1], [1.9, 3.4, -1.35], shoe);
  }),
  // 털신
  make("shoes-fur", (h) => {
    const fur: Paint = (t) => pick(D.trim, cel(t) - ((Math.floor(t.x * 2) * 3 + Math.floor(t.y * 2) + Math.floor(t.z * 2) * 5) % 4 === 0 ? 0.25 : 0));
    h.pair("shinR", [-0.15, 0.6, -1.8], [3.25, 3.4, 1.8], shoe);
    h.pair("shinR", [-0.5, 3, -2.2], [3.6, 4.9, 2.2], fur);
    h.pair("shinR", [-0.2, 0.6, -3.1], [3.3, 2.2, -1.5], shoe);
    h.pair("shinR", [-0.3, -0.1, -3.3], [3.4, 1, 2], fur);
  }),
  // 두건: 머리를 감싸 어깨까지 내려온다
  make("hat-hood", (h) => {
    const hood: Paint = (t) => (t.nz < -0.5 ? D.top[1] : cloth(D.top, { fold: 0.2 })(t));
    h.pair("head", [5.5, N + 0.4, -4.4], [7.3, N + 10.6, 5.6], hood);
    h.add("head", [-7.3, N + 0.4, 5.3], [7.3, N + 10.6, 7], hood);
    h.add("head", [-7, N + 10, -5.8], [7, N + 12.8, 6.8], hood);
    h.add("head", [-5.2, N + 12.4, -4.4], [5.2, N + 14, 7.4], hood, [6, 0, 0]);
    h.add("head", [-2.6, N + 10.8, 6.6], [2.6, N + 13.4, 9.6], hood, [-18, 0, 0]);
    h.pair("head", [5.3, N + 0.6, -5.9], [6.9, N + 10.4, -4.2], (t) => (Math.abs(t.nx) > 0.5 || t.nz < -0.5 ? D.accent[2] : D.top[1]));
    h.add("head", [-6.9, N + 9.8, -6.5], [6.9, N + 11.6, -5.2], accent);
  }),
  // 투구: 얼굴이 보이는 반투구와 깃 장식
  make("hat-helm", (h) => {
    const plate = mat(steel);
    h.pair("head", [5.5, N + 3.2, -3.4], [7.2, N + 10.8, 5.4], plate);
    h.add("head", [-7.2, N + 2.6, 5.2], [7.2, N + 10.8, 6.9], plate);
    h.add("head", [-7.4, N + 9.4, -6.6], [7.4, N + 11.4, 7.1], mat(steel, { lift: -0.15 }));
    h.add("head", [-6.4, N + 11.2, -5.6], [6.4, N + 13.6, 6.2], plate);
    h.add("head", [-4.4, N + 13.4, -3.8], [4.4, N + 14.8, 4.6], mat(steel, { lift: 0.15 }));
    h.add("head", [-0.7, N + 6.4, -6.9], [0.7, N + 11.6, -5.8], mat(steel, { lift: 0.2 }));
    h.add("head", [-0.8, N + 14, -4.6], [0.8, N + 17.6, 5.8], accent);
    h.add("head", [-0.7, N + 11, 5.6], [0.7, N + 16.4, 8.6], mat(D.accent, { lift: -0.15 }));
  }),
  // 깃털 모자: 한쪽 챙을 올린 사냥 모자
  make("hat-feather", (h) => {
    const rot: [number, number, number] = [8, 0, 0], pivot: [number, number, number] = [0, N + 9.8, 5], felt = mat(D.top);
    h.add("head", [-7.8, N + 9.7, -8.2], [7.8, N + 10.6, 7.8], felt, rot, pivot);
    h.add("head", [-6.2, N + 10.3, -5.8], [6.2, N + 13, 6.1], felt, rot, pivot);
    h.add("head", [-5, N + 12.8, -5], [5, N + 14.4, 4.4], mat(D.top, { lift: 0.12 }), rot, pivot);
    h.add("head", [-6.4, N + 10.5, -6], [6.4, N + 11.7, 6.3], accent, rot, pivot);
    for (const [y, z, l] of [[12, 0.6, 3], [14, 2.4, 3.4], [16.2, 4.6, 2.6]]) h.add("head", [-7.2, N + y, z - 0.8], [-6.5, N + y + l, z + 1], mat(D.trim), [28, 0, 0]);
  }),
  // 머릿수건
  make("hat-scarf", (h) => {
    const dots: Paint = (t) => ((Math.floor(t.x) + Math.floor(t.z) * 2) % 5 === 0 && t.ny > 0.5 ? D.trim[3] : cloth(D.accent)(t));
    h.add("head", [-6.5, N + 8.6, -4.6], [6.5, N + 12.6, 5.9], dots);
    h.add("head", [-5.2, N + 12.2, -4], [5.2, N + 13.4, 5], dots);
    h.add("head", [-6.4, N + 8.8, -7], [6.4, N + 11.4, -4.4], mat(D.accent, { lift: 0.12 }));
    h.add("head", [-1.4, N + 5.8, 5.6], [1.4, N + 8.8, 7], cloth(D.accent));
    h.pair("head", [0.3, N + 3, 5.8], [2.3, N + 6.4, 6.8], cloth(D.accent), [0, 0, 16]);
  }),
  // 뿔 한 쌍이 달린 머리띠
  make("hat-horns", (h) => {
    const horn: Paint = (t) => (Math.floor(t.y * 2) % 3 === 0 ? straw[0] : pick(from("#d8cbb4"), cel(t)));
    h.pair("head", [5, N + 9.6, -2.8], [7.8, N + 12, 0], horn, [0, 0, -20]);
    h.pair("head", [6.9, N + 11, -2.5], [9, N + 14, -0.4], horn, [0, 0, -8]);
    h.pair("head", [7.2, N + 13.6, -2.2], [8.7, N + 16, -0.8], horn, [0, 0, 12]);
  }),
  // 꽃 화관
  make("hat-flowers", (h) => {
    const leaf = mat(from("#63b257"));
    h.add("head", [-6.7, N + 9.8, -6.6], [6.7, N + 10.9, -5.4], leaf);
    h.add("head", [-6.7, N + 9.8, 5.5], [6.7, N + 10.9, 6.7], leaf);
    h.pair("head", [6.2, N + 9.75, -6], [7.4, N + 10.85, 6.1], leaf);
    [[-4.8, -6.9], [-1.7, -7.2], [1.6, -7.1], [4.7, -6.8], [7.3, -3], [7.4, 1], [6.6, 4.9], [2.4, 7], [-2.4, 7], [-6.6, 4.9], [-7.4, 1], [-7.3, -3]].forEach(([x, z], i) => {
      const w = i % 2 ? 1.35 : 1.1, petal = i % 3 === 0 ? D.trim : i % 3 === 1 ? D.accent : from("#ffd9e2");
      h.add("head", [x - w, N + 9.5 + (i % 2) * 0.3, z - w], [x + w, N + 11.4 + (i % 2) * 0.3, z + w], (t) => (on(t).side > 0.9 && (on(t).n === 1 || on(t).low > 0.6) ? D.eye[3] : pick(petal, cel(t))), [0, i * 31, 0]);
    });
  }),
  // 작은 관
  make("hat-circlet", (h) => {
    const gold = from("#f4c24a"), metal = mat(gold);
    h.add("head", [-6.6, N + 8.9, -6.4], [6.6, N + 9.9, -5.3], metal);
    h.pair("head", [6.1, N + 8.95, -5.8], [7, N + 9.85, 5.9], metal);
    h.add("head", [-6.6, N + 8.9, 5.5], [6.6, N + 9.9, 6.4], metal);
    for (const [x, t] of [[-3.4, 1.4], [0, 2.8], [3.4, 1.4]]) h.add("head", [x - 0.9, N + 9.6, -6.5], [x + 0.9, N + 9.9 + t, -5.6], metal);
    h.add("head", [-0.7, N + 9.2, -7], [0.7, N + 11, -6.3], mat(D.eye, { lift: 0.15 }));
  }),
  // ---- 장신구: 다른 옷 위에 하나 더 건다
  make("extra-glasses", (h) => {
    const rim = from("#5b5f74"), glass: Paint = (t) => (on(t).side < 0.5 || on(t).low < 0.5 || on(t).top < 0.5 ? rim[1] : D.skin[3]);
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [0.7, 4.3] : [-4.3, -0.7];
      // 알은 비워 눈이 보인다: 테만 네 줄로 두른다
      h.add("head", [a, N + 5.7, -5.7], [b, N + 6.2, -5.2], mat(rim));
      h.add("head", [a, N + 2.5, -5.7], [b, N + 3, -5.2], mat(rim));
      h.add("head", [a, N + 2.9, -5.65], [a + 0.5, N + 5.8, -5.25], mat(rim));
      h.add("head", [b - 0.5, N + 2.9, -5.65], [b, N + 5.8, -5.25], mat(rim));
    }
    h.add("head", [-0.8, N + 4.6, -5.75], [0.8, N + 5.1, -5.3], glass);
  }),
  make("extra-patch", (h) => {
    h.add("head", [0.8, N + 2.6, -5.7], [4.4, N + 6.2, -5.15], mat(dark));
    h.add("head", [-5.7, N + 6.6, -5.55], [5.7, N + 7.3, -5.15], mat(dark), [0, 0, -9]);
  }),
  make("extra-beard", (h) => {
    const hair: Paint = (t) => pick(D.hair, cel(t) - ((Math.floor(t.x * 2) + 40) % 3 === 0 ? 0.25 : 0));
    h.add("head", [-4.7, N - 0.6, -5.9], [4.7, N + 1.6, -3.6], hair);
    h.add("head", [-3.4, N - 2.6, -5.7], [3.4, N - 0.4, -3.4], hair);
    h.add("head", [-1.8, N - 4, -5.4], [1.8, N - 2.4, -3.6], hair);
    h.pair("head", [4.3, N + 0.6, -5.6], [5.8, N + 4.4, -3], hair);
    h.pair("head", [0.2, N + 2.2, -5.75], [2.6, N + 2.9, -5.2], hair, [0, 0, -8]);
  }),
  make("extra-scarf", (h) => {
    const knit: Paint = (t) => (on(t).n !== 1 && Math.floor(on(t).u * 2) % 6 < 2 ? D.trim[2] : pick(D.accent, cel(t)));
    h.add("body", [-4.7, N - 2, -3.7], [4.7, N + 0.7, 3.8], knit);
    h.add("body", [1, N - 7, -4.1], [3.4, N - 1.4, -3.2], knit, [0, 0, 5]);
    h.add("back", [-3.2, N - 8, 3.7], [-0.8, N - 1, 4.6], knit, [8, 0, 0], [0, N - 1, 4]);
  }),
  make("extra-cape", (h) => {
    const cape: Paint = (t) => (on(t).n !== 1 && on(t).low > 0.4 && on(t).low < 1.4 ? D.trim[2] : cloth(D.accent, { fold: 0.24 })(t));
    h.add("body", [-4.8, N - 2, -3.4], [4.8, N + 0.6, 3.9], cloth(D.accent, { lift: 0.08 }));
    h.add("back", [-4.9, N - 14.4, 3.5], [4.9, N - 0.8, 4.5], cape, [7, 0, 0], [0, N - 1, 4]);
    h.pair("back", [3.6, N - 13.6, 3.2], [5.6, N - 1, 4.1], cape, [7, 0, 0], [4, N - 1, 4]);
    h.add("body", [-1, N - 1.8, -4], [1, N - 0.1, -3.2], mat(D.trim));
  }),
  make("extra-pack", (h) => {
    const hide = mat(D.shoe);
    h.add("back", [-3.4, HIP + 0.6, 3], [3.4, N - 1.8, 6.4], hide);
    h.add("back", [-3.6, N - 4.6, 2.9], [3.6, N - 1.2, 6.7], mat(D.shoe, { lift: 0.18 }));
    h.add("back", [-0.8, N - 5.4, 6.4], [0.8, N - 3.2, 7.1], accent);
    h.add("back", [-4.2, N - 1.4, 3.2], [4.2, N + 1, 5.8], cloth(D.trim));
    h.pair("back", [3.2, HIP + 1, 3.4], [4.6, HIP + 4.4, 5.8], mat(D.shoe, { lift: -0.15 }));
    h.pair("body", [1.7, HIP + 2.4, -2.95], [2.7, N - 0.2, -2.3], mat(D.shoe, { lift: -0.2 }));
  }),
  make("extra-earring", (h) => {
    const gold = from("#f4c24a");
    h.pair("head", [6.2, N + 0.6, -1.2], [7, N + 3, -0.4], mat(gold));
    h.pair("head", [5.9, N - 0.6, -1.5], [7.3, N + 0.9, -0.1], mat(D.eye, { lift: 0.15 }), [0, 45, 0]);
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
