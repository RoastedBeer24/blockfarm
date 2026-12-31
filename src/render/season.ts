// 계절의 빛깔과 쌓인 눈: 그림은 봄의 것 하나만 두고, 그릴 때 풀빛을 계절의 색으로 바꾸고 윗면에 눈을 얹는다.
import * as THREE from "three";
import { MAP } from "../maps";
import { CROPS, isCrop } from "../sim/crops";
import { FROM } from "./region";

/** 걸은 자리, 불에 녹은 자리. 칸마다 여덟 점. */
const DOTS = 8, TW = MAP.w * DOTS, TH = MAP.h * DOTS, marks = new Uint8Array(TW * TH);
const track = new THREE.DataTexture(marks, TW, TH, THREE.RedFormat);
track.magFilter = track.minFilter = THREE.LinearFilter;
track.needsUpdate = true;
const pair = (a: string, b: string) => [new THREE.Color(a), new THREE.Color(b)] as const;
/** 계절마다: 바꾸는 정도, 풀, 늘 푸른 나무, 잎이 지는 나무(셋을 섞는다), 덤불과 잡초. 어두운 색과 밝은 색. */
const HUES = [
  { k: 0, grass: pair("#5d9a58", "#a5d177"), ever: pair("#3f8a4a", "#8cc653"), leaf: [pair("#4b9a4c", "#8cc653"), pair("#4b9a4c", "#8cc653"), pair("#4b9a4c", "#8cc653")], brush: pair("#5d9a58", "#a5d177"), bloom: 1 },
  { k: 1, grass: pair("#3f8747", "#86c95a"), ever: pair("#1f6340", "#4f9f4c"), leaf: [pair("#2c7a3c", "#6fbf45"), pair("#2f8440", "#7cc84c"), pair("#27703c", "#5fb044")], brush: pair("#38803f", "#7fc250"), bloom: 0.8 },
  { k: 0.9, grass: pair("#978a47", "#dcc268"), ever: pair("#4a6a3a", "#93a04c"), leaf: [pair("#a13d22", "#ee7d3a"), pair("#b06f1e", "#f6c044"), pair("#8a2f2c", "#d9553f")], brush: pair("#94602c", "#dba048"), bloom: 0 },
  { k: 1, grass: pair("#79775f", "#b5b092"), ever: pair("#22564a", "#548f72"), leaf: [pair("#7d6a55", "#b49c7c"), pair("#7d6a55", "#b49c7c"), pair("#7d6a55", "#b49c7c")], brush: pair("#7a7058", "#b0a37c"), bloom: 0 },
];
const U = {
  uHue: { value: 0 }, uSnow: { value: 0 }, uFrost: { value: 0 }, uBloom: { value: 1 }, uPad: { value: 1 }, uTrack: { value: track }, uLand: { value: new THREE.Vector2(MAP.w, MAP.h) }, uFrom: FROM,
  uGrass: { value: [new THREE.Color(), new THREE.Color()] }, uEver: { value: [new THREE.Color(), new THREE.Color()] }, uBrush: { value: [new THREE.Color(), new THREE.Color()] }, uLeaf: { value: Array.from({ length: 6 }, () => new THREE.Color()) },
};
/** inner는 지붕 밑이라 눈이 쌓이지 않는 것. 무엇을 어떻게 바꾸는가: 땅, 풀, 늘 푸른 나무, 잎이 지는 나무, 덤불, 꽃, 눈만 쌓이는 것. */
export type Coat = "ground" | "grass" | "ever" | "leaf" | "blossom" | "brush" | "flower" | "lily" | "plain" | "inner";
/** 잎이 지지 않는 나무와 덤불. */
export const EVER = new Set<string>(["olive", "juniper", "holly", "orange", "lemon", "kumquat", "tea", "coffee", "cacao"]);
const cropCoat = (id: string): Coat => (isCrop(id) && (CROPS[id].form === "tree" || CROPS[id].form === "shrub") && !EVER.has(id) ? "leaf" : "plain");
export const coatOf = (name: string): Coat => name === "bed-coop" || name === "bed-egg" || name === "bed-coopfeed" || name.startsWith("bed-coopwall") || name === "bed-coopleaf" ? "inner" : name.startsWith("crop-") ? cropCoat(name.slice(5).replace(/-mid$/, "")) : name === "tree-0" ? "ever" : name === "tree-1" ? "leaf" : name === "tree-blossom" ? "blossom" : name === "tuft" || name === "reed" ? "grass" : name === "flower" || name === "lily" ? name : name === "bush" || name === "branch" || name.startsWith("weed") ? "brush" : "plain";
/** 겨울이면 잎이 지는 나무인가. */
export const BARE = new Set(["tree-1", "tree-blossom"]);
/** 철이 지나면 사라지는 것(꽃, 물 위의 잎)을 그림자와 테두리에서도 줄인다. */
export const shrinks = (coat: Coat): boolean => coat === "flower" || coat === "lily";
const shrunk = (coat: Coat) => (shrinks(coat) ? `transformed *= ${coat === "flower" ? "uBloom" : "uPad"};` : "");
export function shrink<T extends THREE.Material>(mat: T, coat: Coat): T {
  if (!shrinks(coat)) return mat;
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    base.call(mat, sh, r), Object.assign(sh.uniforms, { uBloom: U.uBloom, uPad: U.uPad });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBloom, uPad;").replace("#include <begin_vertex>", `#include <begin_vertex>\n${shrunk(coat)}`);
  };
  mat.customProgramCacheKey = () => `${key} shrink ${coat}`;
  return mat;
}
export function setSeason(s: number, snow: number): void {
  const h = HUES[s];
  (U.uHue.value = h.k), (U.uBloom.value = h.bloom), (U.uPad.value = s === 3 ? 0 : 1), (U.uSnow.value = snow);
  for (const [u, c] of [[U.uGrass, h.grass], [U.uEver, h.ever], [U.uBrush, h.brush]] as const) u.value.forEach((v, i) => v.copy(c[i]));
  U.uLeaf.value.forEach((v, i) => v.copy(h.leaf[i >> 1][i % 2]));
}
/** 서리가 내린 정도 (0..1). */
export const setFrost = (k: number): void => void (U.uFrost.value = k);
/** 재질에 계절을 입힌다. inst면 여러 개를 한꺼번에 그리는 것이다. */
export function seasonal<T extends THREE.Material>(mat: T, coat: Coat, inst = true): T {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    base.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    const m = inst ? "modelMatrix * instanceMatrix" : "modelMatrix";
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAtS;\nvarying float vUpS;\nvarying float vOwnS;\nuniform float uBloom, uPad;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        ${shrunk(coat)}
        vAtS = (${m} * vec4(transformed, 1.0)).xyz;
        vUpS = normalize(mat3(${m}) * normal).y;
        ${inst ? "vec3 rootS = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vOwnS = fract(sin(dot(floor(rootS.xz * 4.0), vec2(12.99, 78.23))) * 43758.55);" : "vOwnS = 0.0;"}`);
    const tint = { ground: "uGrass", grass: "uGrass", flower: "uGrass", lily: "uGrass", ever: "uEver", brush: "uBrush", leaf: "", blossom: "", plain: "", inner: "" }[coat];
    const pick = coat === "leaf" || coat === "blossom" ? "vec3 loS = vOwnS < 0.34 ? uLeaf[0] : vOwnS < 0.7 ? uLeaf[2] : uLeaf[4], hiS = vOwnS < 0.34 ? uLeaf[1] : vOwnS < 0.7 ? uLeaf[3] : uLeaf[5];" : tint ? `vec3 loS = ${tint}[0], hiS = ${tint}[1];` : "";
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vAtS; varying float vUpS; varying float vOwnS;
      uniform float uHue, uSnow, uFrost; uniform sampler2D uTrack; uniform vec2 uLand, uFrom; uniform vec3 uGrass[2], uEver[2], uBrush[2], uLeaf[6];
      float grainS(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
      float softS(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(grainS(i), grainS(i + vec2(1, 0)), f.x), mix(grainS(i + vec2(0, 1)), grainS(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      {
        ${pick ? `vec3 cS = diffuseColor.rgb; ${pick}
        float lumS = sqrt(dot(cS, vec3(0.3, 0.59, 0.11)));
        // 풀빛인 점만 바꾼다${coat === "blossom" ? ". 꽃나무는 꽃잎도 잎이 된다" : ""}
        float isS = step(max(cS.r * 1.12, cS.b * 1.3), cS.g)${coat === "blossom" ? " + step(cS.g * 1.25, cS.r) * step(cS.g * 1.02, cS.b)" : ""};
        ${coat === "blossom" ? "lumS = lumS * 0.86 - 0.12;" : ""}
        diffuseColor.rgb = mix(cS, mix(loS, hiS, clamp((lumS - 0.42) / 0.36, 0.0, 1.0)), min(1.0, isS) * uHue);` : ""}
        ${["ground", "grass", "brush", "flower"].includes(coat) ? `// 추운 새벽의 서리: 풀과 잎 끝부터 하얗다
        if (uFrost > 0.0 && vUpS > 0.2) {
          vec2 iceS = floor(vAtS.xz * 16.0) / 16.0;
          float whiteS = step(1.0 - uFrost * 0.6, softS(iceS * 1.3) * 0.6 + grainS(iceS * 16.0) * 0.5) * step(diffuseColor.r, diffuseColor.g * 1.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.64, 0.72), whiteS * (0.22 + 0.26 * uFrost));
        }` : ""}
        ${coat === "inner" ? "if (false)" : ""} if (uSnow > 0.0 && vUpS > ${coat === "ground" ? "0.8" : "0.55"} && vAtS.y > ${coat === "ground" ? "-0.06" : "0.1"}) {
          vec2 cellS = floor(vAtS.xz * 16.0) / 16.0;
          float nS = softS(cellS * 0.9) * 0.55 + softS(cellS * 3.1) * 0.25 + grainS(cellS * 16.0) * 0.2, trodS = ${coat === "ground" ? "texture2D(uTrack, (vAtS.xz - uFrom) / uLand).r" : "0.0"};
          // 흙길 위는 눈이 얇아 길이 어렴풋이 보인다
          float deepS = uSnow * 1.45 - nS - trodS * 1.1${coat === "ground" ? " - 0.3 * step(diffuseColor.g * 1.12, diffuseColor.r)" : ""}, heapS = floor(clamp(softS(cellS * 0.55) * 0.9 + softS(cellS * 2.3) * 0.35 - 0.15 + grainS(cellS * 16.0) * 0.12, 0.0, 1.0) * 5.0) / 5.0;
          if (deepS > 0.0) diffuseColor.rgb = mix(vec3(0.36, 0.48, 0.70), mix(vec3(0.50, 0.60, 0.78), vec3(0.62, 0.70, 0.84), heapS), clamp(deepS * 3.2 + grainS(cellS * 16.0) * 0.2, 0.0, 1.0)) * (1.0 - vec3(0.42, 0.34, 0.2) * step(0.2, trodS));
          else if (deepS > -0.12 && trodS > 0.1) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.40, 0.58), 0.6);
        }
      }`);
  };
  mat.customProgramCacheKey = () => `${key} season ${coat} ${inst}`;
  return mat;
}
/** 눈을 밟는다. */
export function tread(x: number, z: number, r = 0.13, k = 0.62): void {
  const n = Math.ceil(r * DOTS), cx = (x - FROM.value.x) * DOTS, cz = (z - FROM.value.y) * DOTS;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const a = Math.floor(cx) + i, b = Math.floor(cz) + j, d = Math.hypot(a + 0.5 - cx, b + 0.5 - cz) / DOTS;
    if (a < 0 || b < 0 || a >= TW || b >= TH || d > r + 0.06) continue;
    marks[b * TW + a] = Math.max(marks[b * TW + a], 255 * k * Math.min(1, (r + 0.08 - d) / 0.08));
  }
  track.needsUpdate = true;
}
let rest = 0;
/** 내리는 눈이 자국을 메운다. */
export function refill(dt: number, falling: number): void {
  if (falling <= 0 || (rest += dt * falling) < 0.4) return;
  rest = 0;
  for (let i = 0; i < marks.length; i++) if (marks[i]) marks[i] = Math.max(0, marks[i] - 3);
  track.needsUpdate = true;
}
export function wipe(): void {
  marks.fill(0), (track.needsUpdate = true);
}
