// 물건 위에 얹힌 물: 자리마다 원기둥 하나(가운데, 넓이, 윗면의 높이)를 적어 두고, 그 안에 드는 면을 그릴 때 물을 입힌다.
// 모델의 진짜 면을 따라 칠하므로 바위의 층마다 물이 고이고, 옆면으로는 줄기가 되어 흘러내린다.
import * as THREE from "three";
import type { Film } from "../sim/soak";

const MOST = 8;
const U = { uFilm: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uFilmTop: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uFilmN: { value: 0 }, uFilmT: { value: 0 } };
interface Shown { at: Film; k: number; damp: number }
const shown = new Map<string, Shown>();
/** 화면 가까이의 물을 셰이더에 적는다. 붓는 동안 차오르고, 마르면 젖은 빛만 남았다가 사라진다. */
export function drawFilms(list: Film[], dt: number, x: number, z: number): void {
  U.uFilmT.value += dt;
  const live = new Set<string>();
  for (const f of list) {
    const key = `${f.id}${f.liquid}`, v = shown.get(key) ?? { at: f, k: 0, damp: 0 };
    live.add(key), (v.at = { ...f }), (v.k += (Math.min(1, (f.kg + f.drip) / 1.1) - v.k) * Math.min(1, dt * 9)), (v.damp = Math.min(1, v.damp + dt * 6));
    shown.set(key, v);
  }
  for (const [key, v] of shown) if (!live.has(key)) (v.k = Math.max(0, v.k - dt * 1.5)), (v.damp -= dt / 14) <= 0 && shown.delete(key);
  const near = [...shown.values()].sort((a, b) => Math.hypot(a.at.x - x, a.at.z - z) - Math.hypot(b.at.x - x, b.at.z - z)).slice(0, MOST);
  U.uFilmN.value = near.length;
  near.forEach(({ at, k, damp }, i) => (U.uFilm.value[i].set(at.x, at.z, at.r, k), U.uFilmTop.value[i].set(at.y, damp, at.liquid === "oil" ? 1 : 0, 0)));
}
export const clearFilms = (): void => (shown.clear(), void (U.uFilmN.value = 0));
/** 재질에 물을 입힌다 (toon의 셰이더에 덧댄다). */
export function filmed(sh: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFilm;").replace("#include <project_vertex>", `#include <project_vertex>
    #ifdef USE_INSTANCING
      vFilm = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
    #else
      vFilm = (modelMatrix * vec4(transformed, 1.0)).xyz;
    #endif`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    varying vec3 vFilm; uniform vec4 uFilm[${MOST}], uFilmTop[${MOST}]; uniform int uFilmN; uniform float uFilmT;
    float grainF(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
    float softF(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(grainF(i), grainF(i + vec2(1, 0)), f.x), mix(grainF(i + vec2(0, 1)), grainF(i + vec2(1, 1)), f.x), f.y); }`)
    .replace("#include <map_fragment>", `#include <map_fragment>
    if (uFilmN > 0 && vFilm.y > 0.05) {
      vec3 upF = normalize(cross(dFdx(vFilm), dFdy(vFilm)));
      for (int i = 0; i < ${MOST}; i++) {
        if (i >= uFilmN) break;
        vec4 f = uFilm[i], g = uFilmTop[i];
        float d = length(vFilm.xz - f.xy);
        if (d > f.z * 1.5 || vFilm.y > g.x + 0.12) continue;
        vec3 wetF = g.z > 0.5 ? vec3(0.17, 0.10, 0.04) : vec3(0.16, 0.44, 0.62), shineF = g.z > 0.5 ? vec3(0.62, 0.42, 0.16) : vec3(0.72, 0.92, 0.98);
        if (abs(upF.y) > 0.6) {
          // 윗면: 가운데부터 고여 번지고, 물결이 반짝인다
          vec2 p = (floor(vFilm.xz * 32.0) + 0.5) / 32.0;
          float n = softF(p * 5.0) * 0.5 + softF(p * 11.0) * 0.2, in_ = f.w * 1.55 - length(p - f.xy) / f.z - n * 0.5;
          diffuseColor.rgb *= 1.0 - 0.38 * g.y * step(0.0, 1.35 - length(p - f.xy) / f.z - n * 0.4);
          if (in_ > 0.0) {
            float w = softF(p * 6.0 + vec2(uFilmT * 1.1, -uFilmT * 0.8)) * 0.6 + softF(p * 13.0 - uFilmT * 1.5) * 0.4;
            diffuseColor.rgb = mix(diffuseColor.rgb, wetF, in_ < 0.07 ? 0.35 : 0.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, shineF, step(0.66, w) * 0.75 + (in_ < 0.05 ? 0.35 : 0.0));
          }
        } else {
          // 옆면: 줄기마다 흘러내린다
          float s = floor((abs(upF.x) > abs(upF.z) ? vFilm.z : vFilm.x) * 20.0), own = grainF(vec2(s, float(i) + 3.0)), y = floor(vFilm.y * 24.0) / 24.0;
          float streak = step(own, 0.18 + f.w * 0.6);
          diffuseColor.rgb *= 1.0 - 0.34 * g.y * step(own, 0.8);
          if (f.w > 0.04 && streak > 0.5) {
            float run = fract(y * 1.7 + uFilmT * (1.7 + own * 1.4) + own * 7.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, wetF, 0.4);
            if (run < 0.4) diffuseColor.rgb = mix(diffuseColor.rgb, shineF, 0.75 - run);
          }
        }
      }
    }`);
}
