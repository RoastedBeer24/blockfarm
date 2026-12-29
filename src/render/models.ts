// 블록형 3D 모델(Blockbench에서 뽑은 .gltf)을 읽고 그리는 데 함께 쓰는 것들: 읽기, 외곽선, 빛.
// 게임은 아티팩트 페이지에서도 돌아야 하므로 fetch를 쓰지 않는다 (data:, blob: 주소도 막힌다).

import * as THREE from "three";

// 비스듬히 선 면의 가장자리에서는 그림 자리가 면 밖으로 넘어가 옆 칸의 색이 점점이 찍힌다. 면 안쪽의 점으로만 재게 한다.
for (const k of ["uv_pars_vertex", "uv_pars_fragment"] as const) THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace("varying vec2 vMapUv", "centroid varying vec2 vMapUv");

/** 외곽선의 굵기 (칸). */
export const OUTLINE = 1 / 44;
export const OUTLINE_COLOR = "#4a2c48";

export interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  image: HTMLImageElement;
  /** 블록의 도형 → 사방으로 조금 부풀린 도형 (외곽선용). */
  hulls: Map<THREE.BufferGeometry, THREE.BufferGeometry>;
}

// ---- 모델 읽기
// 빌드할 때 줄여 실은 것(tools/pack.ts)을 푼다. 블록은 모두 반듯한 상자이고 꼭짓점의 차례가 같다.
interface Packed { n: [string, number, number[], number[] | 0, number[] | 0, number[] | 0][]; m: number[][]; i: string; a: [string, [number, 0 | 1 | 2, 0 | 1, number[], number[]][]][] }
const FINE = 1e5, DOT = 100, CORNERS = "111110101100010011000001010110011111001101000100011111001101110010100000";
const NORMALS = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1], INDEX = [0, 2, 1, 2, 3, 1];
const fine = (l: number[]) => l.map((v) => v / FINE);

export async function loadModel(text: string | object): Promise<Model> {
  const g = (typeof text === "string" ? JSON.parse(text) : text) as Packed;
  // 텍스처: 그림은 data: 주소로 읽을 수 있다
  const img = new Image();
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(new Error("모델의 텍스처를 읽지 못했다"));
    img.src = g.i;
  });
  const geos = g.m.map((m) => {
    const geo = new THREE.BufferGeometry(), at = new Float32Array(72), uv = new Float32Array(48);
    for (let i = 0; i < 72; i++) at[i] = m[(CORNERS[i] === "1" ? 3 : 0) + (i % 3)] / FINE;
    for (let f = 0; f < 6; f++) {
      const [u0, v0, u1, v1] = m.slice(6 + f * 4, 10 + f * 4);
      [u0, v0, u1, v0, u0, v1, u1, v1].forEach((v, k) => (uv[f * 8 + k] = v / DOT / (k % 2 ? img.height : img.width)));
    }
    geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(72).map((_, i) => NORMALS[Math.floor(i / 12) * 3 + (i % 3)]), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(36).map((_, i) => INDEX[i % 6] + Math.floor(i / 6) * 4), 1));
    return geo;
  });
  const mat = new THREE.MeshBasicMaterial();
  const nodes = g.n.map(([name, mesh, , t, r, s], i) => {
    const o: THREE.Object3D = mesh < 0 ? new THREE.Group() : new THREE.Mesh(geos[mesh], mat);
    // 동작이 이름으로 마디를 찾으므로 이름은 서로 달라야 한다
    o.name = THREE.PropertyBinding.sanitizeNodeName(name) + "_" + i;
    if (t) o.position.fromArray(fine(t));
    if (r) o.quaternion.fromArray(fine(r)).normalize();
    if (s) o.scale.fromArray(fine(s));
    return o;
  });
  g.n.forEach(([, , kids], i) => kids.forEach((c) => nodes[i].add(nodes[c])));
  const inner = new Set(g.n.flatMap((n) => n[2]));
  const scene = new THREE.Group();
  nodes.forEach((o, i) => inner.has(i) || scene.add(o));

  const clips = g.a.map(([name, list]) => new THREE.AnimationClip(name, -1, list.map(([node, path, step, times, values]) => {
    const at = times.map((v) => v / 1e4), to = fine(values), mode = step ? THREE.InterpolateDiscrete : THREE.InterpolateLinear, who = nodes[node].name;
    if (path === 0) return new THREE.QuaternionKeyframeTrack(`${who}.quaternion`, at, to, mode);
    return new THREE.VectorKeyframeTrack(`${who}.${path === 1 ? "position" : "scale"}`, at, to, mode);
  })));

  const hulls = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const geo of geos) {
    // 블록의 모서리마다 바깥 대각선으로 밀어내면 고르게 부푼 상자가 된다
    const hull = geo.clone(), p = hull.attributes.position as THREE.BufferAttribute;
    geo.computeBoundingBox();
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sign(p.getX(i) - c.x) * OUTLINE, p.getY(i) + Math.sign(p.getY(i) - c.y) * OUTLINE, p.getZ(i) + Math.sign(p.getZ(i) - c.z) * OUTLINE);
    hulls.set(geo, hull);
  }
  return { scene, clips, image: img, hulls };
}

// ---- 스텐실: 픽셀마다 그려진 물체의 번호를 적는다.
let lastId = 0;
/** 물체마다 다른 번호(1..255)를 돌려 가며 준다. 겹쳐 보이는 두 물체의 번호가 다르기만 하면 된다. */
export const nextId = (): number => (lastId = (lastId % 255) + 1);
/** 몸: 그린 픽셀에 제 번호를 적는다. */
export const bodyStencil = (id: number): THREE.MaterialParameters => ({ stencilWrite: true, stencilRef: id, stencilZPass: THREE.ReplaceStencilOp });
/** 외곽선: 조금 부풀린 블록을 몸 다음에 그리되 제 몸이 그려진 픽셀은 건너뛴다. 그래서 윤곽만 남는다. */
export const lineStencil = (id: number): THREE.MaterialParameters => ({ stencilWrite: true, stencilRef: id, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc });

/** 그림의 픽셀을 꺼낸다. */
export function pixelsOf(src: HTMLImageElement | HTMLCanvasElement): ImageData {
  const c = document.createElement("canvas");
  c.width = src.width, c.height = src.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}
/**
 * 가까이서는 픽셀이 또렷하고, 멀어지면 미리 줄여 둔 그림으로 넘어가는 텍스처. 줄인 그림이 없으면 움직일 때 무늬가 지글거린다.
 * 모델의 텍스처는 두 단계까지만 줄인다 (그 아래로는 이웃 면의 색이 섞인다. 여백은 tools/model.ts가 둔다).
 */
export function pixelTexture(img: ImageData, steps = 2): THREE.Texture {
  const levels = [{ data: new Uint8Array(img.data), width: img.width, height: img.height }];
  while (levels.length <= steps && levels.at(-1)!.width > 1 && levels.at(-1)!.height > 1) {
    const { data: s, width: w } = levels.at(-1)!, W = w >> 1, H = levels.at(-1)!.height >> 1, d = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) {
      const i = (y * 2 * w + x * 2) * 4 + k;
      d[(y * W + x) * 4 + k] = (s[i] + s[i + 4] + s[i + w * 4] + s[i + w * 4 + 4] + 2) >> 2;
    }
    levels.push({ data: d, width: W, height: H });
  }
  const t = new THREE.DataTexture(levels[0].data, img.width, img.height);
  t.mipmaps = levels as unknown as typeof t.mipmaps;
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = false;
  // 모델은 한 장에 여러 면이 모여 있어 비스듬히 넓게 읽으면 이웃이 섞인다
  t.anisotropy = steps > 2 ? 4 : 1;
  t.needsUpdate = true;
  return t;
}

/** 셰이더 조각: 빛이 면의 방향보다 세워 둔 그림들과 같은 방향을 k만큼 더 따르게 한다. 어느 쪽을 보는 면이든 어둠에 묻히지 않는다. */
export const evenLight = (vertexShader: string, k: number): string =>
  vertexShader.replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>\nvec3 faceNormal = normalize(transformedNormal);\ntransformedNormal = normalize(mix(normalize(transformedNormal), normalize((viewMatrix * vec4(0.0, 0.5, 0.866, 0.0)).xyz), ${k.toFixed(2)}));`);

/**
 * 셰이더 조각: 카메라와 거의 나란한 면을 한참 뒤로 보낸다 (evenLight 다음에 쓴다).
 * 그런 면은 깊이가 너무 가팔라서, 옷 속에 묻힌 면의 모서리가 겉으로 점점이 새어 나와 깜빡인다. 어차피 한 픽셀보다 가늘어 없어도 티가 나지 않는다.
 * 카메라에서 면까지의 거리(면의 모든 꼭짓점에서 같다)를 보므로 한 면이 찢어지지 않는다.
 */
export const dropEdgeOn = (vertexShader: string): string =>
  vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
  if (abs(dot(faceNormal, mvPosition.xyz)) < 0.014 * abs((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z)) {
    vec4 far = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz) * 1.2, 1.0);
    gl_Position.z = far.z / far.w * gl_Position.w;
  }`);

/** 해(밤에는 달)가 있는 쪽. 시각에 따라 sky.ts가 제자리에서 바꾸고, 셰이더와 그림자는 모두 이 하나를 본다. */
export const SUN = new THREE.Vector3(-7, 26, 12).normalize();
/** 셰이더 조각: 그림자를 재는 자리를 해 쪽으로 k칸 옮겨, 제 몸이 드리운 그림자를 건너뛴다. */
export const skipOwnShadow = (sh: THREE.WebGLProgramParametersWithUniforms, k: number): void => {
  sh.uniforms.uSunAt = { value: SUN };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uSunAt;").replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      vDirectionalShadowCoord[ 0 ] += directionalShadowMatrix[ 0 ] * vec4( uSunAt * ${k.toFixed(2)}, 0.0 );
    #endif`);
};
