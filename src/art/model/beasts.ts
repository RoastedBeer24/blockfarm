// 짐승류의 모델. 네 발 뼈대 하나를 함께 쓰고, 몸은 종마다 새로 놓는다. 동작 이름은 field.ts의 beasts가 부른다.
import { flat, from, hex, mat, type Paint, pick, cel, hash, sculpt } from "./kit";
import type { AnimDef, BoneDef, Key, ModelDef } from "./types";

/** 네 발 뼈대. 다리는 위아래 둘로 접힌다. */
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 6.4, 1] },
  { name: "neck", parent: "body", pivot: [0, 9.6, -4.6] },
  { name: "head", parent: "neck", pivot: [0, 13, -6.6] },
  { name: "jaw", parent: "head", pivot: [0, 11.6, -7.4] },
  { name: "earR", parent: "head", pivot: [2, 14, -6.4] }, { name: "earL", parent: "head", pivot: [-2, 14, -6.4] },
  { name: "tail", parent: "body", pivot: [0, 10.4, 6.4] },
  ...(["R", "L"] as const).flatMap((s) => { const k = s === "R" ? 1 : -1; return [
    { name: `fore${s}`, parent: "body", pivot: [2.1 * k, 6.4, -3.2] }, { name: `shin${s}`, parent: `fore${s}`, pivot: [2.1 * k, 3, -3.2] },
    { name: `hind${s}`, parent: "body", pivot: [2.1 * k, 6.6, 4.4] }, { name: `hock${s}`, parent: `hind${s}`, pivot: [2.1 * k, 3, 4.6] },
  ] as BoneDef[]; }),
];
const fleece = from("#efe6d6"), brown = from("#b98a5e"), horn = from("#8d7a68"), hoof = from("#4d3f47"), nose = from("#b08a80"), strap = from("#a8433f"), brass = from("#e6b34a");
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
b.add("jaw", [-0.6, 8.9, -10], [0.6, 11, -8.8], mat(fleece));
// 눈은 작고 옆에 붙어 있다
b.pair("head", [2.05, 13.7, -8.4], [2.2, 14.6, -7.5], flat(hex("#3a2338")));
b.pair("earR", [1.9, 13.6, -6.9], [4.9, 14.5, -5.7], (t) => pick(t.ny < -0.5 ? nose : brown, cel(t)), [0, 0, -16], [2, 14, -6.3]);
// 뿔: 뒤로 휘어 넘어간다
b.pair("head", [0.5, 15.3, -7.2], [1.7, 17.4, -6], mat(horn), [24, 0, 0], [1.1, 15.4, -6.6]);
b.pair("head", [0.6, 17, -6.3], [1.6, 18.6, -5.3], mat(horn), [58, 0, 0], [1.1, 17, -5.8]);
// ---- 다리
for (const [top, low, z, z1] of [["foreR", "shinR", -3.2, -3.2], ["hindR", "hockR", 4.3, 4.6]] as const) {
  b.pair(top, [1, 2.8, z - (z > 0 ? 1.5 : 1.1)], [3.2, 7, z + (z > 0 ? 1.3 : 1.1)], fur);
  b.pair(low, [1.2, 0.9, z1 - 0.9], [3, 3.2, z1 + 0.9], mat(fleece));
  b.pair(low, [1.1, 0, z1 - 1.05], [3.1, 1.1, z1 + 0.95], mat(hoof));
}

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
  // 다리를 접고 엎드려 쉰다
  { name: "down", length: 3, loop: "loop", tracks: { body: { pos: [[0, 0, -4.2, 0], [3, 0, -4.2, 0]], scale: [[0, 1, 1, 1], [1.5, 1.03, 1.02, 1], [3, 1, 1, 1]] }, neck: { rot: [[0, -34, 14, 0], [1.5, -38, 14, 0], [3, -34, 14, 0]] }, ...Object.fromEntries(["R", "L"].flatMap((s) => [[`fore${s}`, { rot: [[0, 78, 0, 0], [3, 78, 0, 0]] }], [`shin${s}`, { rot: [[0, -150, 0, 0], [3, -150, 0, 0]] }], [`hind${s}`, { rot: [[0, 70, 0, 0], [3, 70, 0, 0]] }], [`hock${s}`, { rot: [[0, -146, 0, 0], [3, -146, 0, 0]] }]])) } },
];
export const beasts: ModelDef[] = [{ name: "goat", bones, boxes: b.boxes, anims, density: 2 }];
