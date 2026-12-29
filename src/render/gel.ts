// 젤리처럼 비쳐 보이는 재질. 블록으로 지은 몸을 둥근 덩어리처럼 비춘다.
// 1) 깊이만 먼저 그려 맨 앞의 면만 남기고 2) 그 면만 한 번 반투명하게 섞는다. 겹친 블록의 속 면이 비치지 않는다.
// 가장자리로 갈수록 두꺼워 짙고, 해의 반대편 아래로 빛이 새어 나오며, 해 쪽에 끊어진 윤기가 맺힌다. 무늬는 텍스처와 같은 픽셀 칸에 맞춘다.

import * as THREE from "three";
import { lineStencil, skipOwnShadow, SUN } from "./models";

export interface Gel { line: string; deep: string; body: string; glow: string; /** 가운데의 높이와 반지름 (칸). */ mid: number; r: THREE.Vector3Tuple }
/** 빨아들인 액체의 빛깔. */
export const TINT: Record<"water" | "oil" | "ice", Pick<Gel, "line" | "deep" | "body" | "glow">> = {
  water: { line: "#143e6a", deep: "#1468ae", body: "#43aee6", glow: "#c4f4ff" },
  ice: { line: "#5a8fb0", deep: "#9ccfe6", body: "#d2f0fb", glow: "#ffffff" },
  oil: { line: "#241510", deep: "#4a2c12", body: "#9a6426", glow: "#ffd070" },
};
export const GREEN: Gel = { line: "#124a3c", deep: "#0f8f5e", body: "#2fce74", glow: "#b4ff9a", mid: 0.26, r: [0.5, 0.54, 0.5] };

/** 출렁임: 높은 데일수록 크게, 물결이 타고 오르듯. 껍질, 외곽선, 속에 똑같이 넣는다. */
export const wobble = (vertexShader: string): string =>
  vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <skinning_vertex>", `#include <skinning_vertex>
    float sway = min(position.y, 0.8);
    transformed.x += sin(uTime * 3.1 - position.y * 6.0) * 0.022 * sway * 1.6;
    transformed.z += cos(uTime * 2.6 - position.y * 5.0) * 0.022 * sway * 1.6;
    transformed.xz *= 1.0 + sin(uTime * 4.2 - position.y * 11.0) * 0.012;`);

export function gelMaterials(look: Gel, id: number, time: { value: number }) {
  const col = (c: string) => ({ value: new THREE.Color(c) });
  const hue = { deep: col(look.deep), body: col(look.body), glow: col(look.glow) };
  const patch = (sh: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(sh.uniforms, { uTime: time, uDeep: hue.deep, uBody: hue.body, uGlow: hue.glow, uMid: { value: look.mid }, uR: { value: new THREE.Vector3(...look.r) }, uSun: { value: SUN } });
    // 면이 픽셀 칸의 경계에 놓이면 칸이 오락가락해 점점이 지글거린다. 그래서 조금 안쪽에서 잰다 (vRest)
    sh.vertexShader = wobble(sh.vertexShader);
    skipOwnShadow(sh, 2.2);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position - normal * 0.012;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vRest;
        uniform mat4 modelViewMatrix;
        uniform vec3 uDeep, uBody, uGlow, uR, uSun;
        uniform float uMid;`)
      .replace("#include <opaque_fragment>", `
        vec3 cell = (floor(vRest * 32.0) + 0.5) / 32.0 - vec3(0.0, uMid, 0.0);
        vec3 n = normalize(mat3(modelViewMatrix) * (cell / (uR * uR)));
        vec3 v = normalize(vViewPosition), s = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
        float lit = clamp(dot(outgoingLight, vec3(0.33)) * 0.9, 0.0, 1.15);
        float rim = 1.0 - max(dot(n, v), 0.0);
        rim = floor(rim * 6.0 + 0.5) / 6.0;
        float low = 1.0 - smoothstep(-0.2, 0.12, cell.y);
        // 가운데는 맑고 가장자리와 바닥은 짙다
        vec3 c = mix(uBody, uDeep, clamp(low * 0.75 + rim * 0.35, 0.0, 1.0));
        float a = clamp(0.5 + rim * 0.42 + low * 0.22, 0.0, 0.93);
        // 빛이 몸을 지나 반대편 아래로 새어 나온다
        float through = floor(smoothstep(0.55, 1.0, dot(n, normalize(vec3(-s.x, -0.55 * abs(s.y), 0.55)))) * 4.0 + 0.5) / 4.0;
        c = mix(c, uGlow, through * 0.42);
        // 맨 가장자리의 얇은 빛
        c = mix(c, uGlow, step(0.8, rim) * 0.4 * (1.0 - low));
        c *= mix(1.0, lit, 0.5);
        // 윤기: 어깨를 따라 휘어 흐르는 한 줄. 둥글게 둘을 찍으면 눈으로 보이므로 하나만, 길게 둔다
        vec3 h = normalize(s * 1.1 + v), across = normalize(cross(vec3(0.0, 1.0, 0.0), h)), up = cross(h, across);
        float a1 = dot(n, across), b1 = dot(n, up) + a1 * a1 * 0.9 - 0.16;
        float front = step(0.0, dot(n, h));
        float shine = front * step(abs(a1 + 0.05), 0.34) * step(abs(b1), 0.05);
        float soft = front * step(abs(a1 + 0.05), 0.46) * step(abs(b1 + 0.03), 0.13) * (1.0 - shine);
        c = mix(c, uGlow, soft * 0.5);
        c = mix(c, vec3(1.0), shine * 0.85);
        outgoingLight = c;
        diffuseColor.a = max(a, shine * 0.9);
        #include <opaque_fragment>`);
  };
  const make = (o: THREE.MeshLambertMaterialParameters) => {
    const m = new THREE.MeshLambertMaterial({ transparent: true, ...o });
    m.onBeforeCompile = patch;
    m.customProgramCacheKey = () => "gel";
    return m;
  };
  const line = new THREE.MeshBasicMaterial({ color: look.line, transparent: true, ...lineStencil(id) });
  line.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = wobble(sh.vertexShader);
  };
  line.customProgramCacheKey = () => "gel line";
  const to = new THREE.Color();
  return {
    /** 액체를 빨아들인 만큼 물든다. */
    tint(soak: "water" | "oil" | "ice" | null, k: number) {
      for (const n of ["deep", "body", "glow"] as const) hue[n].value.set(look[n]), soak && hue[n].value.lerp(to.set(TINT[soak][n]), k);
      line.color.set(look.line), soak && line.color.lerp(to.set(TINT[soak].line), k);
    },
    /** 깊이와 번호만 적는다. */
    front: make({ colorWrite: false, stencilWrite: true, stencilRef: id, stencilZPass: THREE.ReplaceStencilOp }),
    skin: make({ depthWrite: false }),
    line,
  };
}
