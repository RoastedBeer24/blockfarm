// 짐승류의 모델. 네 발 뼈대 하나를 함께 쓰고, 몸은 종마다 새로 놓는다. 동작 이름은 field.ts의 beasts가 부른다.
import { cel, flat, from, hash, hex, mat, type Paint, pick, type Ramp, sculpt } from "./kit";
import type { AnimDef, BoneDef, Key, ModelDef, V3 } from "./types";

/** 네 발 짐승의 치수: 다리가 붙는 높이와 앞뒤, 좌우 벌어짐, 무릎, 목과 머리의 자리, 꼬리. */
interface Frame { leg: number; fore: number; hind: number; wide: number; knee: number; neck: V3; head: V3; jaw: V3; ear: V3; tail: V3 }
/** 네 발 뼈대. 다리는 위아래 둘로 접힌다. */
export const frame = (f: Frame): BoneDef[] => [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, f.leg, (f.fore + f.hind) / 2] },
  { name: "neck", parent: "body", pivot: f.neck },
  { name: "head", parent: "neck", pivot: f.head },
  { name: "jaw", parent: "head", pivot: f.jaw },
  { name: "earR", parent: "head", pivot: f.ear }, { name: "earL", parent: "head", pivot: [-f.ear[0], f.ear[1], f.ear[2]] },
  { name: "tail", parent: "body", pivot: f.tail },
  ...(["R", "L"] as const).flatMap((s) => { const k = s === "R" ? f.wide : -f.wide; return [
    { name: `fore${s}`, parent: "body", pivot: [k, f.leg, f.fore] }, { name: `shin${s}`, parent: `fore${s}`, pivot: [k, f.knee, f.fore] },
    { name: `hind${s}`, parent: "body", pivot: [k, f.leg + 0.2, f.hind] }, { name: `hock${s}`, parent: `hind${s}`, pivot: [k, f.knee, f.hind + 0.2] },
  ] as BoneDef[]; }),
];
export const goatBones = frame({ leg: 6.4, fore: -3.2, hind: 4.4, wide: 2.1, knee: 3, neck: [0, 9.6, -4.6], head: [0, 13, -6.6], jaw: [0, 11.6, -7.4], ear: [2, 14, -6.4], tail: [0, 10.4, 6.4] });
const horn = from("#8d7a68"), hoof = from("#4d3f47"), nose = from("#b08a80"), strap = from("#a8433f"), brass = from("#e6b34a");
/** 염소의 몸. 털빛 둘을 받는다: 바탕과 얼룩. 숫염소는 뿔이 크고 수염이 길다. */
export const goatBoxes = (fleece: Ramp, brown: Ramp, billy = false) => {
const b = sculpt();
/** 털: 옆구리에 밝고 어두운 털 뭉치가 드문드문 섞이고, 등에는 갈색 얼룩이 있다. */
const fur: Paint = (t) => {
  const patch = t.z > 0.5 && t.y > 7.6 && Math.abs(t.z - 3) < 3.4 - (t.y < 8.6 ? 1.2 : 0), n = hash(Math.floor(t.x * 1.4) + t.nx * 7, Math.floor(t.y * 1.4), Math.floor(t.z * 1.4) + t.nz * 5);
  return pick(patch ? brown : fleece, cel(t, { low: 0.8 }) + (n < 0.14 ? -0.25 : n > 0.93 ? 0.25 : 0));
};
// ---- 몸통: 가슴이 깊고 배가 둥글다
b.add("body", [-3.2, 5.6, -4.8], [3.2, 11, 6], fur);
b.add("body", [-3.7, 6.4, -3.8], [3.7, 10.3, 5], fur);
b.add("body", [-2.5, 5, -3.4], [2.5, 6, 4.4], fur);
b.add("body", [-2.6, 10.8, -3.6], [2.6, 11.6, 5], fur);
b.add("tail", [-0.9, 10, 5.8], [0.9, 12.4, 7.4], fur, [-28, 0, 0], [0, 10.2, 6]);
// ---- 목과 머리
b.add("neck", [-2, 8.4, -7], [2, 13, -3.6], fur, [18, 0, 0], [0, 10, -5]);
b.add("neck", [-2.3, 10.5, -7.4], [2.3, 11.6, -3.7], mat(strap), [18, 0, 0], [0, 10, -5]);
b.add("neck", [-0.7, 8.9, -8], [0.7, 10.3, -6.9], mat(brass));
const face: Paint = (t) => pick(t.z < -9.6 || t.y > 15.2 ? fleece : Math.abs(t.x) < 0.9 && t.z < -6 ? fleece : brown, cel(t));
b.add("head", [-2.1, 11.6, -9.4], [2.1, 15.6, -5], face);
b.add("head", [-1.6, 11.8, -11.6], [1.6, 14, -9.2], face);
b.add("head", [-1.2, 12.9, -11.9], [1.2, 13.7, -11.4], mat(nose));
b.add("jaw", [-1.3, 10.9, -11], [1.3, 11.9, -7.4], mat(fleece));
b.add("jaw", billy ? [-0.9, 6.6, -10.2] : [-0.6, 8.9, -10], [billy ? 0.9 : 0.6, 11, -8.6], mat(fleece));
// 눈은 작고 옆에 붙어 있다
b.pair("head", [2.05, 13.7, -8.4], [2.2, 14.6, -7.5], flat(hex("#3a2338")));
b.pair("earR", [1.9, 13.6, -6.9], [4.9, 14.5, -5.7], (t) => pick(t.ny < -0.5 ? nose : brown, cel(t)), [0, 0, -16], [2, 14, -6.3]);
// 뿔: 뒤로 휘어 넘어간다
if (billy) {
  b.pair("head", [0.3, 15.2, -7.8], [2.1, 19, -5.8], mat(horn), [18, 0, -8], [1.1, 15.4, -6.8]);
  b.pair("head", [0.9, 18.4, -6.6], [2.5, 22, -4.9], mat(horn), [52, 0, -10], [1.6, 18.6, -5.8]);
  b.pair("head", [1.6, 20.2, -3.3], [2.9, 23, -2], mat(horn, { lift: 0.1 }), [92, 0, -12], [2.2, 20.4, -2.8]);
} else {
  b.pair("head", [0.5, 15.3, -7.2], [1.7, 17.4, -6], mat(horn), [24, 0, 0], [1.1, 15.4, -6.6]);
  b.pair("head", [0.6, 17, -6.3], [1.6, 18.6, -5.3], mat(horn), [58, 0, 0], [1.1, 17, -5.8]);
}
// ---- 다리
for (const [top, low, z, z1] of [["foreR", "shinR", -3.2, -3.2], ["hindR", "hockR", 4.3, 4.6]] as const) {
  b.pair(top, [1, 2.8, z - (z > 0 ? 1.5 : 1.1)], [3.2, 7, z + (z > 0 ? 1.3 : 1.1)], fur);
  b.pair(low, [1.2, 0.9, z1 - 0.9], [3, 3.2, z1 + 0.9], mat(fleece));
  b.pair(low, [1.1, 0, z1 - 1.05], [3.1, 1.1, z1 + 0.95], mat(hoof));
}
return b.boxes;
};
const swing = (a: number, off: number, len: number, lift = 0): Key[] => [0, 0.25, 0.5, 0.75, 1].map((k) => { const s = (k + off) * Math.PI * 2; return [k * len, Math.sin(s) * a - lift, 0, 0]; });
/** 뒤로 갔다가 앞으로 나올 때 무릎이 접힌다. */
const fold = (a: number, off: number, len: number): Key[] => [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map((k) => { const s = (k + off) * Math.PI * 2; return [k * len, -Math.max(0, Math.cos(s)) * a, 0, 0]; });
const gait = (name: string, len: number, a: number, k: number, bob: number, offs: [number, number, number, number], extra: AnimDef["tracks"]): AnimDef => ({ name, length: len, loop: "loop", tracks: {
  foreR: { rot: swing(a, offs[0], len) }, foreL: { rot: swing(a, offs[1], len) }, hindR: { rot: swing(a, offs[2], len) }, hindL: { rot: swing(a, offs[3], len) },
  shinR: { rot: fold(k, offs[0], len) }, shinL: { rot: fold(k, offs[1], len) }, hockR: { rot: fold(k, offs[2], len) }, hockL: { rot: fold(k, offs[3], len) },
  body: { pos: [[0, 0, 0, 0], [len / 4, 0, bob, 0], [len / 2, 0, 0, 0], [(len * 3) / 4, 0, bob, 0], [len, 0, 0, 0]] }, ...extra,
} });
const ears = (len: number, a: number): AnimDef["tracks"] => ({ earR: { rot: [[0, 0, 0, 0], [len / 2, 0, 0, -a], [len, 0, 0, 0]] }, earL: { rot: [[0, 0, 0, 0], [len / 2, 0, 0, a], [len, 0, 0, 0]] } });
const anims: AnimDef[] = [
  { name: "idle", length: 3, loop: "loop", tracks: { neck: { rot: [[0, 0, 0, 0], [1.4, 3, 5, 0], [2.2, 0, -4, 0], [3, 0, 0, 0]] }, tail: { rot: [[0, 0, 0, 0], [0.4, 0, 0, 14], [0.7, 0, 0, -14], [1, 0, 0, 10], [1.3, 0, 0, 0], [3, 0, 0, 0]] }, body: { scale: [[0, 1, 1, 1], [1.5, 1.015, 1.01, 1], [3, 1, 1, 1]] }, earR: { rot: [[0, 0, 0, 0], [2.2, 0, 0, 0], [2.35, 0, 0, 22], [2.5, 0, 0, 0], [3, 0, 0, 0]] }, earL: { rot: [[0, 0, 0, 0], [3, 0, 0, 0]] } } },
  // 고개를 숙여 풀을 뜯고 씹는다
  { name: "graze", length: 2.4, loop: "loop", tracks: { neck: { rot: [[0, -72, 0, 0], [0.6, -76, 5, 0], [1.2, -72, 0, 0], [1.8, -76, -5, 0], [2.4, -72, 0, 0]] }, head: { rot: [[0, 22, 0, 0], [0.3, 30, 0, 0], [0.6, 22, 0, 0], [1.2, 22, 0, 0], [1.5, 30, 0, 0], [1.8, 22, 0, 0], [2.4, 22, 0, 0]] }, jaw: { rot: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4].map((t, i) => [t, i % 2 ? -12 : 0, 0, 0] as Key) }, tail: { rot: [[0, 0, 0, 0], [1.1, 0, 0, 12], [1.3, 0, 0, -12], [1.5, 0, 0, 0], [2.4, 0, 0, 0]] } } },
  gait("walk", 0.9, 24, 34, 0.35, [0, 0.5, 0.75, 0.25], { neck: { rot: [[0, 0, 0, 0], [0.225, -4, 0, 0], [0.45, 0, 0, 0], [0.675, -4, 0, 0], [0.9, 0, 0, 0]] }, ...ears(0.9, 8) }),
  gait("run", 0.42, 46, 60, 1.3, [0, 0.12, 0.55, 0.45], { neck: { rot: [[0, -14, 0, 0], [0.21, -4, 0, 0], [0.42, -14, 0, 0]] }, tail: { rot: [[0, -40, 0, 0], [0.42, -40, 0, 0]] }, ...ears(0.42, 26) }),
  // 통에 고개를 대고 먹거나 마신다
  { name: "munch", length: 1.6, loop: "loop", tracks: { neck: { rot: [[0, -34, 0, 0], [0.8, -38, 0, 0], [1.6, -34, 0, 0]] }, head: { rot: [[0, 4, 0, 0], [0.4, 9, 0, 0], [0.8, 4, 0, 0], [1.2, 9, 0, 0], [1.6, 4, 0, 0]] }, jaw: { rot: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6].map((t, i) => [t, i % 2 ? -10 : 0, 0, 0] as Key) }, tail: { rot: [[0, 0, 0, 0], [0.5, 0, 0, 12], [0.8, 0, 0, -12], [1.1, 0, 0, 0], [1.6, 0, 0, 0]] } } },
  // 다리를 접고 엎드려 쉰다
  { name: "down", length: 3, loop: "loop", tracks: { body: { pos: [[0, 0, -4.2, 0], [3, 0, -4.2, 0]], scale: [[0, 1, 1, 1], [1.5, 1.03, 1.02, 1], [3, 1, 1, 1]] }, neck: { rot: [[0, -34, 14, 0], [1.5, -38, 14, 0], [3, -34, 14, 0]] }, ...Object.fromEntries(["R", "L"].flatMap((s) => [[`fore${s}`, { rot: [[0, 78, 0, 0], [3, 78, 0, 0]] }], [`shin${s}`, { rot: [[0, -150, 0, 0], [3, -150, 0, 0]] }], [`hind${s}`, { rot: [[0, 70, 0, 0], [3, 70, 0, 0]] }], [`hock${s}`, { rot: [[0, -146, 0, 0], [3, -146, 0, 0]] }]])) } },
];
const goat: ModelDef = { name: "goat", bones: goatBones, boxes: goatBoxes(from("#efe6d6"), from("#b98a5e")), anims, density: 2 }, goat1: ModelDef = { ...goat, name: "goat-1", boxes: goatBoxes(from("#8b6c5a"), from("#5a4540")) };
/** 염소와 같은 동작을 하는 네발짐승. */
export const grown = (name: string, boxes: ModelDef["boxes"], frame: BoneDef[]): ModelDef => ({ name, bones: frame, boxes, anims, density: 2 });
/** 염소와 같은 길이의 네 다리. */
export const legs = (b: ReturnType<typeof sculpt>, top: Paint, low: Paint, foot: Paint, wide: number): void => {
  for (const [a, c, z, z1] of [["foreR", "shinR", -3.2, -3.2], ["hindR", "hockR", 4.3, 4.6]] as const) b.pair(a, [wide - 1.3, 3.4, z - 1.3], [wide + 1.2, 7.2, z + 1.3], top), b.pair(c, [wide - 0.8, 0.9, z1 - 0.8], [wide + 0.7, 3.8, z1 + 0.8], low), b.pair(c, [wide - 0.9, 0, z1 - 0.95], [wide + 0.8, 1.1, z1 + 0.85], foot);
};

/** 털가죽: 등은 짙고 배는 옅다. 털 뭉치가 드문드문 섞인다. */
const pelt = (top: Ramp, low: Ramp, at: number, grain = 0.16): Paint => (t) => {
  const n = hash(Math.floor(t.x * 1.3) + t.nx * 7, Math.floor(t.y * 1.3), Math.floor(t.z * 1.3) + t.nz * 5);
  return pick(t.y < at + (n < 0.4 ? 0.6 : 0) ? low : top, cel(t, { low: 0.8 }) + (n < grain ? -0.25 : n > 0.94 ? 0.25 : 0));
};
const still = (rot: V3, len = 3): Key[] => [[0, ...rot], [len, ...rot]];
/** 엎드리기: 다리 길이에 맞춰 몸을 내린다. */
const lie = (drop: number): AnimDef => { const d = structuredClone(anims.find((a) => a.name === "down")!); d.tracks.body.pos = [[0, 0, -drop, 0], [3, 0, -drop, 0]]; return d; };

// ---- 고라니: 뿔이 없고 귀가 둥글고 크며, 송곳니가 길게 나와 있다. 엉덩이가 높다
const g = sculpt(), tan = from("#b98455"), cream = from("#ead7b8"), dusk = from("#6b4d3a"), tooth = from("#f6efe0");
const deer = pelt(tan, cream, 7.6);
g.add("body", [-2.5, 7.2, -4.4], [2.5, 11.4, 5.4], deer), g.add("body", [-2.9, 7.9, -3.4], [2.9, 11, 4.6], deer), g.add("body", [-2.4, 10.6, 1], [2.4, 12.2, 5.2], deer);
g.add("tail", [-0.7, 10.4, 5.2], [0.7, 11.8, 6.2], mat(cream));
g.add("neck", [-1.5, 9.4, -6.4], [1.5, 15.4, -3.4], deer, [22, 0, 0], [0, 10.4, -4.6]);
g.add("head", [-1.9, 14.2, -9.8], [1.9, 17.6, -6], pelt(tan, tan, 0)), g.add("head", [-1.3, 14.2, -12.2], [1.3, 16.2, -9.6], mat(tan)), g.add("head", [-1, 15, -12.6], [1, 16, -12], mat(dusk));
g.add("jaw", [-1.1, 13.6, -11.8], [1.1, 14.4, -8], mat(cream));
g.pair("head", [0.75, 11.7, -11.7], [1.25, 14.4, -11.2], mat(tooth), [8, 0, 0], [1, 14.2, -11.4]);
g.pair("head", [1.8, 15.7, -9], [2.05, 16.8, -7.9], flat(hex("#3a2338")));
g.pair("earR", [1.2, 17, -7.6], [3.6, 20.8, -6.6], (t) => pick(t.nz < -0.5 ? cream : tan, cel(t)), [0, 0, -24], [1.6, 17.2, -7]);
for (const [top, low, z, z1] of [["foreR", "shinR", -3.2, -3.2], ["hindR", "hockR", 4, 4.2]] as const) g.pair(top, [0.8, 3.6, z - (z > 0 ? 1.4 : 0.9)], [2.5, 8.6, z + (z > 0 ? 1.2 : 0.9)], deer), g.pair(low, [1, 1, z1 - 0.7], [2.3, 4, z1 + 0.7], mat(tan)), g.pair(low, [0.95, 0, z1 - 0.85], [2.35, 1.1, z1 + 0.75], mat(dusk));
const gorani: ModelDef = { name: "gorani", bones: frame({ leg: 8, fore: -3.2, hind: 4, wide: 1.65, knee: 3.8, neck: [0, 10.4, -4.4], head: [0, 15, -6.6], jaw: [0, 14.2, -8.4], ear: [1.6, 17.2, -7], tail: [0, 11.2, 5.4] }), boxes: g.boxes, density: 2, anims: [
  anims[0], anims[1], gait("walk", 0.8, 24, 36, 0.4, [0, 0.5, 0.75, 0.25], { neck: { rot: [[0, 0, 0, 0], [0.2, -5, 0, 0], [0.4, 0, 0, 0], [0.6, -5, 0, 0], [0.8, 0, 0, 0]] }, ...ears(0.8, 8) }), gait("run", 0.38, 54, 70, 2.2, [0, 0.1, 0.5, 0.42], { neck: { rot: still([10, 0, 0], 0.38) }, tail: { rot: still([40, 0, 0], 0.38) }, ...ears(0.38, 20) }), lie(5.6),
  // 빤히 본다: 목을 곧추세우고 귀를 활짝 편 채 꼼짝하지 않는다
  { name: "stare", length: 2, loop: "loop", tracks: { neck: { rot: still([16, 0, 0], 2) }, head: { rot: still([-14, 0, 0], 2) }, earR: { rot: [[0, 0, 0, -14], [1, 0, 0, -14], [1.1, 0, 0, -30], [1.2, 0, 0, -14], [2, 0, 0, -14]] }, earL: { rot: still([0, 0, 14], 2) } } },
] };

// ---- 멧돼지: 어깨가 높고 머리가 크며, 등에 뻣뻣한 갈기가 선다
const w = sculpt(), bristle = from("#6a5148"), under = from("#8a6e5c"), mane = from("#4a3838"), snout = from("#a87f72"), ivory = from("#efe4cc");
const hide = pelt(bristle, under, 5.4, 0.24);
w.add("body", [-3.6, 4.2, -5.2], [3.6, 11.2, 2], hide), w.add("body", [-3.3, 4, 0], [3.3, 10, 6.6], hide), w.add("body", [-4.1, 5.2, -4], [4.1, 10, 5], hide), w.add("body", [-2.9, 3.6, -4], [2.9, 4.6, 5.4], mat(under));
w.add("body", [-0.9, 10.8, -5.4], [0.9, 13, 1.4], mat(mane, { grain: 0.3 })), w.add("body", [-0.8, 9.6, 1], [0.8, 11, 5.6], mat(mane, { grain: 0.3 }));
w.add("tail", [-0.4, 6.4, 6.4], [0.4, 9.4, 7.1], mat(mane)), w.add("tail", [-0.7, 5.6, 6.3], [0.7, 6.8, 7.3], mat(mane));
w.add("neck", [-3.1, 4.8, -7.4], [3.1, 10.8, -4], hide), w.add("neck", [-0.8, 10.4, -7.2], [0.8, 12, -4.2], mat(mane, { grain: 0.3 }));
w.add("head", [-2.6, 4.8, -10.6], [2.6, 9.8, -6.6], hide), w.add("head", [-1.8, 4.6, -13.6], [1.8, 7.6, -10.2], mat(bristle)), w.add("head", [-1.9, 4.8, -14.4], [1.9, 7.8, -13.4], mat(snout));
w.add("jaw", [-1.5, 3.8, -13], [1.5, 4.8, -8], mat(under));
w.pair("head", [1.6, 4.6, -12.8], [2.3, 7, -12], mat(ivory), [-14, 0, -12]);
w.pair("head", [2.5, 7.6, -9.8], [2.72, 8.4, -9], flat(hex("#2c1c26")));
w.pair("earR", [1.4, 9.2, -8.2], [3.2, 12, -7.2], mat(mane), [0, 0, -18], [2, 9.6, -7.6]);
for (const [top, low, z, z1] of [["foreR", "shinR", -3, -3], ["hindR", "hockR", 4.6, 4.8]] as const) w.pair(top, [1, 2, z - 1.4], [3.5, 5.8, z + 1.4], hide), w.pair(low, [1.3, 0.8, z1 - 0.9], [3.1, 2.6, z1 + 0.9], mat(bristle)), w.pair(low, [1.2, 0, z1 - 1.1], [3.2, 1, z1 + 0.9], mat(hoof));
const boar: ModelDef = { name: "boar", bones: frame({ leg: 5.2, fore: -3, hind: 4.6, wide: 2.2, knee: 2.4, neck: [0, 7.6, -4.6], head: [0, 7.4, -7], jaw: [0, 4.8, -8.2], ear: [2, 9.6, -7.6], tail: [0, 9.2, 6.4] }), boxes: w.boxes, density: 2, anims: [
  { ...anims[0], tracks: { ...anims[0].tracks, neck: { rot: [[0, 0, 0, 0], [1.4, -6, 4, 0], [2.2, -2, -4, 0], [3, 0, 0, 0]] } } },
  // 코로 땅을 판다
  { name: "graze", length: 0.9, loop: "loop", tracks: { neck: { rot: [[0, -34, 0, 0], [0.3, -44, 0, 0], [0.55, -26, 0, 0], [0.9, -34, 0, 0]] }, head: { rot: [[0, -10, 0, 0], [0.3, -18, 0, 0], [0.55, 16, 0, 0], [0.9, -10, 0, 0]] }, body: { rot: [[0, -4, 0, 0], [0.3, -7, 0, 0], [0.55, -2, 0, 0], [0.9, -4, 0, 0]] }, tail: { rot: [[0, 0, 0, 0], [0.4, 0, 0, 24], [0.9, 0, 0, 0]] } } },
  gait("walk", 0.7, 22, 30, 0.3, [0, 0.5, 0.75, 0.25], { neck: { rot: still([-6, 0, 0], 0.7) }, tail: { rot: [[0, 0, 0, 12], [0.35, 0, 0, -12], [0.7, 0, 0, 12]] }, ...ears(0.7, 8) }), gait("run", 0.34, 42, 54, 1, [0, 0.1, 0.55, 0.45], { neck: { rot: still([-14, 0, 0], 0.34) }, tail: { rot: still([60, 0, 0], 0.34) }, ...ears(0.34, 14) }), lie(3.6),
  // 앞발로 땅을 긁으며 머리를 낮춘다
  { name: "warn", length: 0.4, loop: "loop", tracks: { neck: { rot: still([-22, 0, 0], 0.4) }, body: { rot: still([-5, 0, 0], 0.4) }, foreR: { rot: [[0, 30, 0, 0], [0.18, -34, 0, 0], [0.4, 30, 0, 0]] }, shinR: { rot: [[0, -40, 0, 0], [0.18, 0, 0, 0], [0.4, -40, 0, 0]] }, tail: { rot: still([60, 0, 0], 0.4) } } },
  // 엄니로 치기 전에 고개를 옆으로 낮게 물린다
  { name: "dip", length: 0.3, loop: "hold", tracks: { neck: { rot: [[0, -14, 0, 0], [0.3, -34, 20, 0]] }, head: { rot: [[0, 0, 0, 0], [0.3, -8, 10, 14]] }, body: { rot: [[0, 0, 0, 0], [0.3, -7, 0, 0]] }, tail: { rot: still([60, 0, 0], 0.3) } } },
  { name: "gore", length: 0.4, loop: "hold", tracks: { neck: { rot: [[0, -34, 20, 0], [0.07, -20, 6, 0], [0.16, 32, -22, 0], [0.26, 26, -18, 0], [0.4, 0, 0, 0]] }, head: { rot: [[0, -8, 10, 14], [0.16, 22, -8, -14], [0.4, 0, 0, 0]] }, body: { rot: [[0, -7, 0, 0], [0.16, 8, 0, 0], [0.4, 0, 0, 0]] }, tail: { rot: still([60, 0, 0], 0.4) } } },
  // 어지러워 고개를 떨구고 흔든다
  { name: "dizzy", length: 1, loop: "loop", tracks: { neck: { rot: [[0, -26, 14, 0], [0.25, -30, 0, 0], [0.5, -26, -14, 0], [0.75, -30, 0, 0], [1, -26, 14, 0]] }, head: { rot: [[0, 0, 0, 12], [0.5, 0, 0, -12], [1, 0, 0, 12]] }, body: { rot: [[0, -2, 0, 4], [0.5, -2, 0, -4], [1, -2, 0, 4]] } } },
] };

// ---- 곰: 사실상 몬스터다. 네 발로 서도 어깨가 사람만 하고, 머리를 낮게 빼고, 일어서면 훨씬 크다. 귀는 작고 눈은 눈두덩에 가린다
const u = sculpt(), fur2 = from("#5a3f33"), belly = from("#463029"), ridge = from("#38262a"), claw = from("#cfc3ae"), muzzle = from("#86644c"), gum = from("#8f3f3f"), BACK = 5, BIG = 1.15;
const set = (v: V3): V3 => [v[0] * BIG, v[1] * BIG, (v[2] + BACK) * BIG];
/** 크기를 키우고 앞뒤로 조금 물려 놓는다. 부딪히는 원의 가운데가 몸의 가운데에 오게 한다. */
const at = (bone: string, a: V3, z: V3, paint: Paint, rot?: V3, pivot?: V3) => u.add(bone, set(a), set(z), paint, rot, pivot && set(pivot));
const two = (bone: string, a: V3, z: V3, paint: Paint, rot?: V3, pivot?: V3) => u.pair(bone, set(a), set(z), paint, rot, pivot && set(pivot));
/** 거친 털: 아래로 갈수록 짙고, 아래로 흐르는 짙은 털 뭉치만 섞는다. 밝은 점은 넣지 않는다. */
const shag: Paint = (t) => { const n = hash(Math.floor(t.x * 1.1) + t.nx * 7, Math.floor(t.y * 0.5), Math.floor(t.z * 1.1) + t.nz * 5); return pick(t.y < 13 * BIG + n * 3 ? belly : fur2, cel(t, { low: 0.7 }) - (n < 0.3 ? 0.22 : 0)); };
const mane2: Paint = (t) => pick(belly, cel(t, { low: 0.7 }) - (hash(Math.floor(t.x), Math.floor(t.y * 0.6), Math.floor(t.z)) < 0.45 ? 0.3 : 0.05));
/** 어깨에 난 오래된 발톱 자국. */
const scarred: Paint = (t) => { const y = t.y / BIG, z = t.z / BIG - BACK, k = (((z + y * 0.45) % 2.6) + 2.6) % 2.6; return Math.abs(t.nx) > 0.5 && t.x > 0 && z > -8.4 && z < -1.2 && y > 14 && y < 20.4 && k < 0.6 ? pick(muzzle, 0.8) : shag(t); };
// 몸통: 가슴이 깊고, 어깨의 혹이 엉덩이보다 높다
at("body", [-7.4, 9.4, -11], [7.4, 23.4, 2], shag), at("body", [-6.9, 9, 0], [6.9, 20.8, 14], shag), at("body", [-8.4, 11.6, -9], [8.4, 21, -0.6], scarred), at("body", [-7.8, 11, -0.6], [7.8, 19, 11.6], shag);
at("body", [-5.4, 22.6, -10], [5.4, 26.4, -1.4], shag), at("body", [-3, 25.6, -9.4], [3, 27.2, -1.8], mane2), at("body", [-2.6, 20, -1.8], [2.6, 23.4, 4], mane2), at("body", [-2.2, 20, 4], [2.2, 21.8, 12.6], mane2);
// 배와 가슴에 늘어진 털
at("body", [-5.6, 7.6, -7.6], [5.6, 10, 11], mat(belly, { grain: 0.3 })), at("body", [-4.6, 6.8, -11.6], [4.6, 13, -7], mat(belly, { grain: 0.3 }));
at("tail", [-1.6, 14.6, 13.4], [1.6, 17.4, 15.2], mat(fur2));
at("neck", [-5.6, 12, -15.6], [5.6, 22.4, -9.4], shag), at("neck", [-6.4, 11.4, -14], [6.4, 20.6, -10], mat(belly, { grain: 0.35 }));
// 머리: 납작하고 길다. 눈두덩이 눈을 덮는다
at("head", [-4.7, 13.2, -20.6], [4.7, 20.2, -13.6], shag), at("head", [-5.4, 12.6, -17.6], [5.4, 17.6, -13.8], mat(belly, { grain: 0.3 }));
two("head", [0.7, 17.9, -21.5], [4.5, 19.5, -19.8], mat(ridge), [0, 0, 14], [2.6, 18.6, -20.6]);
two("head", [2.1, 16.9, -20.95], [3.1, 17.7, -20.5], flat(hex("#d08a34")));
at("head", [-2.7, 13.4, -25.4], [2.7, 17.2, -20.2], mat(muzzle)), at("head", [-1.6, 15.8, -26], [1.6, 17.6, -24.8], mat(ridge));
two("head", [1.7, 11.4, -25], [2.5, 13.8, -24.1], mat(ivory)), two("head", [1.9, 12.5, -23], [2.5, 13.8, -22.2], mat(ivory));
at("jaw", [-2.2, 11.6, -24], [2.2, 13.2, -16.4], mat(muzzle)), at("jaw", [-1.5, 12.9, -23.4], [1.5, 13.35, -17], mat(gum)), two("jaw", [1.1, 12.9, -23.8], [1.7, 14.4, -23.2], mat(ivory));
two("earR", [3, 19.4, -16.2], [5, 21.6, -14.9], mat(ridge), [0, 0, -16], [3.8, 19.8, -15.6]);
// 다리: 굵고, 발마다 긴 발톱이 넷이다
for (const [top, low, z, len] of [["foreR", "shinR", -7.7, 2.4], ["hindR", "hockR", 8.6, 1.4]] as const) {
  two(top, [2.8, 6, z - 3.4], [8.9, 16.4, z + 3.6], shag), two(low, [3.2, 1.6, z - 2.9], [8.5, 7.6, z + 2.9], shag), two(low, [2.9, 0, z - 4.6], [8.8, 3, z + 2.6], mat(belly, { grain: 0.2 }));
  for (let i = 0; i < 4; i++) two(low, [3.2 + i * 1.45, 0.25, z - 4.4 - len], [4 + i * 1.45, 1.35, z - 4.3], mat(claw), [-8, 0, 0], [3.6 + i * 1.45, 0.8, z - 4.4]);
}
/** 뒷발로 일어선 몸. 몸통이 가운데를 두고 도니, 뒷발이 땅에 닿게 올리고 뒤로 물린다. */
const UP = 60, rise = (k: number): [V3, V3, V3] => { const a = (UP * k * Math.PI) / 180, d = 8.15 * BIG; return [[UP * k, 0, 0], [0, d * Math.sin(a) - 0.3 * k, d * (1 - Math.cos(a))], [-UP * k, 0, 0]]; };
const REAR = (len: number, paw: number): AnimDef["tracks"] => { const [rot, pos, leg] = rise(1); return { body: { rot: still(rot, len), pos: still(pos, len) }, neck: { rot: still([-38, 0, 0], len) }, hindR: { rot: still(leg, len) }, hindL: { rot: still(leg, len) }, foreR: { rot: [[0, 30, 0, 12], [len / 2, 30 + paw, 0, 22], [len, 30, 0, 12]] }, foreL: { rot: [[0, 30 + paw, 0, -22], [len / 2, 30, 0, -12], [len, 30 + paw, 0, -22]] }, shinR: { rot: still([26, 0, 0], len) }, shinL: { rot: still([26, 0, 0], len) } }; };
/** 덮치기: 일어선 데서 두 앞발을 치켜들었다가 온몸으로 내리찍는다. */
const maul = (): AnimDef => {
  const steps: [number, number][] = [[0, 1], [0.1, 1.08], [0.2, 0.7], [0.28, 0], [0.36, -0.06], [0.7, 0]], cut = (f: (k: number) => V3): Key[] => steps.map(([t, k]) => [t, ...f(k)] as Key);
  const paws = (s: number): Key[] => [[0, 60, 0, 18 * s], [0.1, 104, 0, 22 * s], [0.2, 70, 0, 10 * s], [0.28, 14, 0, 4 * s], [0.36, 10, 0, 4 * s], [0.7, 0, 0, 0]];
  return { name: "maul", length: 0.7, loop: "hold", tracks: { body: { rot: cut((k) => rise(k)[0]), pos: cut((k) => rise(k)[1]) }, hindR: { rot: cut((k) => rise(k)[2]) }, hindL: { rot: cut((k) => rise(k)[2]) }, neck: { rot: [[0, -38, 0, 0], [0.2, -30, 0, 0], [0.28, 6, 0, 0], [0.7, -10, 0, 0]] }, jaw: { rot: still([-30, 0, 0], 0.7) }, foreR: { rot: paws(1) }, foreL: { rot: paws(-1) } } };
};
const bear: ModelDef = { name: "bear", bones: frame({ leg: 13 * BIG, fore: (-7.7 + BACK) * BIG, hind: (8.6 + BACK) * BIG, wide: 5.8 * BIG, knee: 6.8 * BIG, neck: set([0, 17.6, -9.8]), head: set([0, 17, -14]), jaw: set([0, 13.2, -17]), ear: set([3.8, 19.8, -15.6]), tail: set([0, 16.8, 13.4]) }), boxes: u.boxes, density: 2, anims: [
  // 머리를 낮게 빼고 느리게 숨을 쉰다
  { name: "idle", length: 3.6, loop: "loop", tracks: { neck: { rot: [[0, -14, 0, 0], [1.4, -18, 9, 0], [2.4, -13, -9, 0], [3.6, -14, 0, 0]] }, head: { rot: still([6, 0, 0], 3.6) }, body: { scale: [[0, 1, 1, 1], [1.8, 1.03, 1.02, 1], [3.6, 1, 1, 1]] } } },
  { name: "graze", length: 1.2, loop: "loop", tracks: { neck: { rot: [[0, -40, 0, 0], [0.4, -47, 8, 0], [0.8, -42, -8, 0], [1.2, -40, 0, 0]] }, head: { rot: [[0, -8, 0, 0], [0.4, 0, 0, 0], [0.8, -12, 0, 0], [1.2, -8, 0, 0]] }, jaw: { rot: [[0, 0, 0, 0], [0.3, -16, 0, 0], [0.6, 0, 0, 0], [0.9, -16, 0, 0], [1.2, 0, 0, 0]] }, foreR: { rot: [[0, 0, 0, 0], [0.3, 26, 0, 0], [0.6, 0, 0, 0], [1.2, 0, 0, 0]] } } },
  gait("walk", 1.3, 20, 26, 0.5, [0, 0.5, 0.75, 0.25], { neck: { rot: [[0, -18, 5, 0], [0.65, -18, -5, 0], [1.3, -18, 5, 0]] }, body: { pos: [[0, 0, 0, 0], [0.325, 0, 0.5, 0], [0.65, 0, 0, 0], [0.975, 0, 0.5, 0], [1.3, 0, 0, 0]], rot: [[0, 0, 0, 2.5], [0.65, 0, 0, -2.5], [1.3, 0, 0, 2.5]] } }), gait("run", 0.56, 40, 44, 2.4, [0, 0.12, 0.55, 0.45], { neck: { rot: still([-16, 0, 0], 0.56) }, jaw: { rot: still([-14, 0, 0], 0.56) } }), lie(9.2 * BIG),
  { name: "warn", length: 0.9, loop: "loop", tracks: { ...REAR(0.9, 34), jaw: { rot: [[0, -26, 0, 0], [0.45, -34, 0, 0], [0.9, -26, 0, 0]] }, head: { rot: [[0, -10, 7, 0], [0.45, -10, -7, 0], [0.9, -10, 7, 0]] } } },
  maul(),
  // 앞발 휘두르기: 몸을 틀며 오른발을 든다. 이어서 오른발, 왼발로 크게 후려친다
  { name: "windup", length: 0.4, loop: "hold", tracks: { body: { rot: [[0, 0, 0, 0], [0.4, 14, -16, 0]], pos: [[0, 0, 0, 0], [0.4, 0, 1.6, 1]] }, hindR: { rot: [[0, 0, 0, 0], [0.4, -14, 0, 0]] }, hindL: { rot: [[0, 0, 0, 0], [0.4, -14, 0, 0]] }, neck: { rot: [[0, -14, 0, 0], [0.4, -20, 14, 0]] }, jaw: { rot: still([-20, 0, 0], 0.4) }, foreR: { rot: [[0, 0, 0, 0], [0.4, 62, 0, 46]] }, shinR: { rot: [[0, 0, 0, 0], [0.4, 30, 0, 0]] }, foreL: { rot: [[0, 0, 0, 0], [0.4, -14, 0, 0]] } } },
  { name: "swipe", length: 1.05, loop: "hold", tracks: {
    body: { rot: [[0, 14, -16, 0], [0.1, 14, -4, 0], [0.2, 10, 20, 0], [0.45, 14, 18, 0], [0.58, 14, 4, 0], [0.7, 10, -20, 0], [1.05, 0, 0, 0]], pos: [[0, 0, 1.6, 1], [0.7, 0, 1.4, 0.6], [1.05, 0, 0, 0]] },
    hindR: { rot: [[0, -14, 0, 0], [0.7, -10, 0, 0], [1.05, 0, 0, 0]] }, hindL: { rot: [[0, -14, 0, 0], [0.7, -10, 0, 0], [1.05, 0, 0, 0]] },
    neck: { rot: [[0, -20, 14, 0], [0.2, -18, -12, 0], [0.45, -20, -14, 0], [0.7, -18, 12, 0], [1.05, -14, 0, 0]] }, jaw: { rot: [[0, -20, 0, 0], [0.2, -30, 0, 0], [0.7, -30, 0, 0], [1.05, 0, 0, 0]] },
    foreR: { rot: [[0, 62, 0, 46], [0.1, 74, 0, 24], [0.2, 58, 0, -16], [0.34, 10, 0, -4], [0.45, -12, 0, 0], [0.7, -12, 0, 0], [1.05, 0, 0, 0]] }, shinR: { rot: [[0, 30, 0, 0], [0.2, 6, 0, 0], [1.05, 0, 0, 0]] },
    foreL: { rot: [[0, -14, 0, 0], [0.24, -12, 0, 0], [0.45, 62, 0, -46], [0.58, 74, 0, -24], [0.7, 58, 0, 16], [0.86, 10, 0, 4], [1.05, 0, 0, 0]] }, shinL: { rot: [[0, 0, 0, 0], [0.45, 30, 0, 0], [0.7, 6, 0, 0], [1.05, 0, 0, 0]] } } },
  // 포효: 네 발로 버티고 숨을 들이켰다가 고개를 쳐들어 울부짖는다
  { name: "brace", length: 0.3, loop: "hold", tracks: { neck: { rot: [[0, -14, 0, 0], [0.3, -36, 0, 0]] }, body: { rot: [[0, 0, 0, 0], [0.3, -3, 0, 0]], scale: [[0, 1, 1, 1], [0.3, 1.05, 1.03, 1]] } } },
  { name: "roar", length: 1.2, loop: "hold", tracks: { neck: { rot: [[0, -36, 0, 0], [0.18, 16, 0, 0], [0.4, 18, 7, 0], [0.6, 17, -7, 0], [0.8, 18, 7, 0], [1, 12, 0, 0], [1.2, -14, 0, 0]] }, head: { rot: [[0, 0, 0, 0], [0.18, 12, 0, 0], [1, 12, 0, 0], [1.2, 6, 0, 0]] }, jaw: { rot: [[0, 0, 0, 0], [0.18, -42, 0, 0], [1, -40, 0, 0], [1.2, 0, 0, 0]] }, body: { rot: [[0, -3, 0, 0], [0.18, 5, 0, 0], [1, 5, 0, 0], [1.2, 0, 0, 0]], scale: [[0, 1.05, 1.03, 1], [0.3, 1, 1, 1], [1.2, 1, 1, 1]] }, foreR: { rot: [[0, 0, 0, 0], [0.18, 0, 0, 8], [1, 0, 0, 8], [1.2, 0, 0, 0]] }, foreL: { rot: [[0, 0, 0, 0], [0.18, 0, 0, -8], [1, 0, 0, -8], [1.2, 0, 0, 0]] } } },
  // 달려와 덮치기: 몸을 낮췄다가 앞발을 뻗고 뛰어내린다
  { name: "crouch", length: 0.4, loop: "hold", tracks: { body: { rot: [[0, 0, 0, 0], [0.4, -9, 0, 0]], pos: [[0, 0, 0, 0], [0.4, 0, -0.6, 2]] }, neck: { rot: [[0, -14, 0, 0], [0.4, -6, 0, 0]] }, jaw: { rot: still([-18, 0, 0], 0.4) }, foreR: { rot: [[0, 0, 0, 0], [0.4, 30, 0, 6]] }, foreL: { rot: [[0, 0, 0, 0], [0.4, 30, 0, -6]] }, hindR: { rot: [[0, 0, 0, 0], [0.4, 9, 0, 0]] }, hindL: { rot: [[0, 0, 0, 0], [0.4, 9, 0, 0]] } } },
  { name: "pounce", length: 0.95, loop: "hold", tracks: { body: { rot: [[0, -9, 0, 0], [0.18, 16, 0, 0], [0.4, 26, 0, 0], [0.55, -5, 0, 0], [0.7, -2, 0, 0], [0.95, 0, 0, 0]], pos: [[0, 0, -0.6, 2], [0.18, 0, 4, 0], [0.4, 0, 7, 0], [0.55, 0, 0.6, 0], [0.95, 0, 0, 0]] }, neck: { rot: [[0, -6, 0, 0], [0.4, -22, 0, 0], [0.55, 4, 0, 0], [0.95, -14, 0, 0]] }, jaw: { rot: [[0, -18, 0, 0], [0.3, -36, 0, 0], [0.7, -30, 0, 0], [0.95, 0, 0, 0]] }, foreR: { rot: [[0, 30, 0, 6], [0.18, 60, 0, 14], [0.4, 84, 0, 16], [0.55, 16, 0, 6], [0.95, 0, 0, 0]] }, foreL: { rot: [[0, 30, 0, -6], [0.18, 60, 0, -14], [0.4, 84, 0, -16], [0.55, 16, 0, -6], [0.95, 0, 0, 0]] }, hindR: { rot: [[0, 9, 0, 0], [0.18, -46, 0, 0], [0.4, -52, 0, 0], [0.55, 12, 0, 0], [0.95, 0, 0, 0]] }, hindL: { rot: [[0, 9, 0, 0], [0.18, -46, 0, 0], [0.4, -52, 0, 0], [0.55, 12, 0, 0], [0.95, 0, 0, 0]] } } },
  { name: "dizzy", length: 1.3, loop: "loop", tracks: { neck: { rot: [[0, -34, 14, 0], [0.33, -39, 0, 0], [0.65, -34, -14, 0], [0.98, -39, 0, 0], [1.3, -34, 14, 0]] }, head: { rot: [[0, 0, 0, 10], [0.65, 0, 0, -10], [1.3, 0, 0, 10]] }, jaw: { rot: still([-14, 0, 0], 1.3) }, body: { rot: [[0, -2, 0, 3], [0.65, -2, 0, -3], [1.3, -2, 0, 3]] } } },
  // 나무를 짚고 흔든다
  { name: "shake", length: 0.5, loop: "loop", tracks: { ...REAR(0.5, 16), neck: { rot: still([-34, 0, 0], 0.5) } } },
] };

// ---- 까마귀: 새의 뼈대. 닭도 이 뼈대를 쓴다
const birdBones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "body", parent: "root", pivot: [0, 2.6, 0] }, { name: "head", parent: "body", pivot: [0, 4.6, -1.8] }, { name: "jaw", parent: "head", pivot: [0, 5.2, -3.4] }, { name: "tail", parent: "body", pivot: [0, 3.4, 2.4] },
  ...(["R", "L"] as const).flatMap((s) => { const k = s === "R" ? 1 : -1; return [{ name: `wing${s}`, parent: "body", pivot: [1.5 * k, 4.4, -0.6] }, { name: `tip${s}`, parent: `wing${s}`, pivot: [5 * k, 4.4, -0.4] }, { name: `leg${s}`, parent: "body", pivot: [0.8 * k, 2, 0.2] }] as BoneDef[]; }),
];
const c = sculpt(), black = from("#4a4763"), sheen = from("#6a6390"), beak = from("#3a3440"), shank = from("#5a4a48");
const plume: Paint = (t) => pick(hash(Math.floor(t.x * 1.5), Math.floor(t.y * 1.5), Math.floor(t.z * 1.5)) > 0.8 ? sheen : black, cel(t, { low: 0.5 }));
c.add("body", [-1.7, 1.9, -2.2], [1.7, 4.9, 2.4], plume), c.add("body", [-1.3, 1.6, -1.6], [1.3, 2.2, 1.8], plume);
c.add("head", [-1.3, 4.2, -3.6], [1.3, 6.8, -1.1], plume), c.add("head", [-0.55, 5, -5.4], [0.55, 5.9, -3.4], mat(beak)), c.add("jaw", [-0.45, 4.6, -5], [0.45, 5.05, -3.4], mat(beak));
c.pair("head", [1.25, 5.6, -3.1], [1.4, 6.1, -2.6], flat(hex("#f0e6d2")));
c.add("tail", [-1.2, 3, 2.2], [1.2, 3.7, 5.6], plume);
c.pair("wingR", [1.4, 4, -1.9], [5.2, 4.6, 1.9], plume), c.pair("tipR", [5, 4.05, -1.6], [8.4, 4.55, 2.6], plume);
c.pair("legR", [0.55, 0.3, -0.05], [1, 2.2, 0.4], mat(shank)), c.pair("legR", [0.4, 0, -0.9], [1.15, 0.35, 0.7], mat(shank));
const folded: AnimDef["tracks"] = { wingR: { rot: still([0, 0, -82], 2.4) }, wingL: { rot: still([0, 0, 82], 2.4) }, tipR: { rot: still([0, -84, 0], 2.4) }, tipL: { rot: still([0, 84, 0], 2.4) } };
const flap = (name: string, len: number, up: number, down: number): AnimDef => ({ name, length: len, loop: "loop", tracks: {
  wingR: { rot: [[0, 0, 0, up], [len * 0.45, 0, 0, -down], [len, 0, 0, up]] }, wingL: { rot: [[0, 0, 0, -up], [len * 0.45, 0, 0, down], [len, 0, 0, -up]] }, tipR: { rot: [[0, 0, 0, -up * 0.5], [len * 0.3, 0, 0, up * 0.7], [len, 0, 0, -up * 0.5]] }, tipL: { rot: [[0, 0, 0, up * 0.5], [len * 0.3, 0, 0, -up * 0.7], [len, 0, 0, up * 0.5]] },
  legR: { rot: still([-70, 0, 0], len) }, legL: { rot: still([-70, 0, 0], len) }, body: { pos: [[0, 0, 0, 0], [len * 0.45, 0, 0.7, 0], [len, 0, 0, 0]] },
} });
const crow: ModelDef = { name: "crow", bones: birdBones, boxes: c.boxes, density: 2, anims: [
  { name: "idle", length: 2.4, loop: "loop", tracks: { ...folded, head: { rot: [[0, 0, 0, 0], [0.5, 0, 30, 0], [0.9, 0, 30, 0], [1.1, 0, -26, 8], [1.7, 0, -26, 8], [1.9, 0, 0, 0], [2.4, 0, 0, 0]] } } },
  { name: "graze", length: 0.8, loop: "loop", tracks: { ...Object.fromEntries(Object.entries(folded).map(([k, v]) => [k, { rot: v.rot!.map((q) => [Math.min(q[0], 0.8), q[1], q[2], q[3]] as Key) }])), body: { rot: [[0, 0, 0, 0], [0.2, -38, 0, 0], [0.32, -20, 0, 0], [0.45, -40, 0, 0], [0.62, 0, 0, 0], [0.8, 0, 0, 0]] }, legR: { rot: [[0, 0, 0, 0], [0.2, 38, 0, 0], [0.32, 20, 0, 0], [0.45, 40, 0, 0], [0.62, 0, 0, 0], [0.8, 0, 0, 0]] }, legL: { rot: [[0, 0, 0, 0], [0.2, 38, 0, 0], [0.32, 20, 0, 0], [0.45, 40, 0, 0], [0.62, 0, 0, 0], [0.8, 0, 0, 0]] } } },
  flap("fly", 0.42, 44, 38), flap("glide", 1.4, 12, -4),
  { name: "down", length: 3, loop: "loop", tracks: { body: { pos: still([0, -1.4, 0]), rot: still([0, 0, 24]) }, wingR: { rot: still([0, 0, -30]) }, wingL: { rot: still([0, 0, 70]) } } },
] };
export const beasts: ModelDef[] = [goat, goat1, gorani, boar, bear, crow];
