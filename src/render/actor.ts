// 부품을 모아 한 몸으로 세운다. 부품마다 따로 뽑은 모델을 공용 뼈대에 붙이고, 텍스처를 한 장으로 모아 염색한 뒤
// 뼈대 있는 메시 하나로 합친다. 옷을 아무리 겹쳐 입어도 몸과 외곽선, 두 번만 그린다 (휴대폰에서 넷이 함께 하기 위해서다).

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Channel, dye } from "../art/dye";
import { GREEN, gelMaterials, wobble } from "./gel";
import { bodyStencil, dropEdgeOn, evenLight, lineStencil, loadModel, type Model, nextId, OUTLINE_COLOR, pixelsOf, pixelTexture, SUN } from "./models";

const FILES = import.meta.glob("../art/model/out/*.gltf", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const cache = new Map<string, Promise<Model>>();
export function part(name: string): Promise<Model> {
  let m = cache.get(name);
  const src = FILES[`../art/model/out/${name}.gltf`];
  if (!src) throw new Error(`모델이 없다: ${name}`);
  if (!m) cache.set(name, (m = loadModel(src)));
  return m;
}

/** 뽑힌 이름의 번호를 뗀다 (head_12 → head). */
const plain = (n: string) => n.replace(/_\d+$/, "");
/**
 * 만화풍 재질. selfless면 제 몸의 그림자를 받지 않는다: 그림자를 재는 자리를 해 쪽으로 옮겨 가까운 것은 건너뛴다.
 * 옷 겹 사이처럼 얇은 틈의 그림자는 움직일 때마다 지글거리기 때문이다. 나무나 집의 그림자는 그대로 진다.
 */
export const toon = (o: THREE.MeshLambertMaterialParameters, even = 0.45, selfless = 0): THREE.MeshLambertMaterial => {
  const m = new THREE.MeshLambertMaterial(o);
  m.onBeforeCompile = (sh) => {
    const s = SUN.clone().multiplyScalar(selfless);
    sh.vertexShader = dropEdgeOn(evenLight(sh.vertexShader, even));
    if (selfless) sh.vertexShader = sh.vertexShader.replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        vDirectionalShadowCoord[ 0 ] += directionalShadowMatrix[ 0 ] * vec4( ${s.x.toFixed(4)}, ${s.y.toFixed(4)}, ${s.z.toFixed(4)}, 0.0 );
      #endif`);
  };
  m.customProgramCacheKey = () => `toon ${even} ${selfless}`;
  return m;
};

/** 텍스처들을 한 장에 모은다. 자리는 큰 것부터 줄 세워 잡는다. */
function atlas(images: HTMLImageElement[], colors: Partial<Record<Channel, string>>) {
  const order = images.map((_, i) => i).sort((a, b) => images[b].height - images[a].height), at: [number, number][] = [];
  let size = 128;
  for (; ; size *= 2) {
    let x = 0, y = 0, shelf = 0;
    for (const i of order) {
      const { width: w, height: h } = images[i];
      if (x + w > size) (x = 0), (y += shelf), (shelf = 0);
      at[i] = [x, y];
      x += w;
      shelf = Math.max(shelf, h);
    }
    if (y + shelf <= size && images.every((q) => q.width <= size)) break;
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  images.forEach((im, i) => g.drawImage(im, ...at[i]));
  const data = g.getImageData(0, 0, size, size);
  dye(data.data, colors);
  return { at, size, map: pixelTexture(data) };
}

export class Actor {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private bones = new Map<string, THREE.Bone>();
  private now = "idle";
  private blink = 1.5;
  private id = nextId();
  private time = { value: 0 };
  private made: { dispose(): void }[] = [];
  /** 웃는 얼굴로 고정한다. */
  smile = false;

  /** 부품을 (다시) 입힌다. 첫 부품이 뼈대와 동작을 가진다. hide는 가릴 뼈. */
  async wear(names: string[], colors: Partial<Record<Channel, string>> = {}, hide: string[] = []): Promise<void> {
    const parts = await Promise.all(names.map(part)), sheet = atlas(parts.map((p) => p.image), colors);
    const bones = new Map<string, THREE.Bone>(), list: THREE.Bone[] = [];
    const copy = (o: THREE.Object3D, to: THREE.Object3D) => {
      let next = to;
      if (!(o as THREE.Mesh).isMesh) {
        const b = new THREE.Bone();
        b.name = plain(o.name);
        b.position.copy(o.position), b.quaternion.copy(o.quaternion), b.scale.copy(o.scale);
        to.add(b);
        bones.set(b.name, b);
        list.push(b);
        next = b;
      }
      for (const c of o.children) copy(c, next);
    };
    const root = new THREE.Group();
    copy(parts[0].scene, root);
    root.updateMatrixWorld(true);
    // gel-로 시작하는 부품은 비쳐 보이는 껍질로 따로 모은다
    const solid = { skin: [] as THREE.BufferGeometry[], hull: [] as THREE.BufferGeometry[] }, gel = { skin: [] as THREE.BufferGeometry[], hull: [] as THREE.BufferGeometry[] };
    parts.forEach((p, i) => {
      p.scene.updateMatrixWorld(true);
      const { skin, hull } = names[i].startsWith("gel-") ? gel : solid, [ox, oy] = sheet.at[i], w = p.image.width, h = p.image.height;
      p.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const bone = bones.get(plain(m.parent!.name));
        if (!bone) throw new Error(`${names[i]}: 공용 뼈대에 없는 뼈 ${m.parent!.name}`);
        const n = list.indexOf(bone);
        for (const [src, out] of [[m.geometry, skin], [p.hulls.get(m.geometry)!, hull]] as const) {
          const g = src.clone().applyMatrix4(m.matrixWorld), count = g.attributes.position.count, uv = g.attributes.uv as THREE.BufferAttribute;
          for (let k = 0; k < count; k++) uv.setXY(k, (uv.getX(k) * w + ox) / sheet.size, (uv.getY(k) * h + oy) / sheet.size);
          const idx = new Uint8Array(count * 4), wt = new Float32Array(count * 4);
          for (let k = 0; k < count; k++) (idx[k * 4] = n), (wt[k * 4] = 1);
          g.setAttribute("skinIndex", new THREE.BufferAttribute(idx, 4));
          g.setAttribute("skinWeight", new THREE.BufferAttribute(wt, 4));
          out.push(g);
        }
      });
    });
    const id = this.id, skeleton = new THREE.Skeleton(list);
    const made: { dispose(): void }[] = [sheet.map, skeleton], jelly = gel.skin.length > 0;
    const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number, shadow = false) => {
      const m = new THREE.SkinnedMesh(geo, mat);
      m.renderOrder = order;
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.bind(skeleton, new THREE.Matrix4());
      made.push(geo, mat);
      root.add(m);
      return m;
    };
    const body = toon({ map: sheet.map, ...(jelly ? {} : bodyStencil(id)) }, 0.45, 2.2);
    if (jelly) {
      // 속은 외곽선 없이 껍질과 함께 출렁인다
      const base = body.onBeforeCompile;
      body.onBeforeCompile = (sh, r) => {
        base.call(body, sh, r);
        sh.uniforms.uTime = this.time;
        sh.vertexShader = wobble(sh.vertexShader);
      };
      body.customProgramCacheKey = () => "gel core";
    }
    mesh(mergeGeometries(solid.skin), body, 10, !jelly).receiveShadow = true;
    if (!jelly) mesh(mergeGeometries(solid.hull), new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) }), 10.5);
    else {
      const m = gelMaterials(GREEN, id, this.time), geo = mergeGeometries(gel.skin);
      mesh(geo, m.front, 20, true);
      mesh(geo, m.skin, 20.1).receiveShadow = true;
      mesh(mergeGeometries(gel.hull), m.line, 20.2);
    }
    for (const q of [...solid.skin, ...solid.hull, ...gel.skin, ...gel.hull]) q.dispose();

    // 새 몸이 다 선 뒤에 갈아 끼운다
    const time = this.actions.get(this.now)?.time ?? 0;
    this.group.clear();
    for (const d of this.made) d.dispose();
    this.made = made;
    this.group.add(root);
    this.bones = bones;
    for (const n of hide) bones.get(n)?.scale.setScalar(1e-4);
    this.mixer = new THREE.AnimationMixer(root);
    this.actions.clear();
    for (const clip of parts[0].clips) {
      const c = new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.map((t) => {
        const q = t.clone(), dot = q.name.lastIndexOf(".");
        q.name = plain(q.name.slice(0, dot)) + q.name.slice(dot);
        return q;
      }));
      this.actions.set(clip.name, this.mixer.clipAction(c));
    }
    const a = this.actions.get(this.now);
    if (a) (a.play(), (a.time = time));
    this.update(0);
  }

  get clips(): string[] {
    return [...this.actions.keys()];
  }
  play(name: string, speed = 1): void {
    const a = this.actions.get(name), b = this.actions.get(this.now);
    if (a) a.timeScale = speed;
    if (!a || name === this.now) return;
    a.reset().play();
    if (b) a.crossFadeFrom(b, 0.12, false);
    this.now = name;
  }

  update(dt: number): void {
    this.time.value += dt;
    this.mixer?.update(dt);
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.6 + ((this.blink * 7919) % 1) * -2.4;
    const shut = this.blink < 0;
    for (const [n, show] of [["faceOpen", !shut && !this.smile], ["faceBlink", shut && !this.smile], ["faceSmile", this.smile]] as const) this.bones.get(n)?.scale.setScalar(show ? 1 : 1e-4);
  }
}

/** 움직이지 않는 물건: 여러 개를 한꺼번에 그린다. at은 [x, y, z, 도는 각도, 크기]. */
export async function scatter(name: string, at: [number, number, number, number, number?][], line = true): Promise<THREE.Group> {
  const m = await part(name), g = new THREE.Group(), id = nextId();
  const a: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [];
  m.scene.updateMatrixWorld(true);
  m.scene.traverse((o) => {
    const q = o as THREE.Mesh;
    if (q.isMesh) (a.push(q.geometry.clone().applyMatrix4(q.matrixWorld)), b.push(m.hulls.get(q.geometry)!.clone().applyMatrix4(q.matrixWorld)));
  });
  const map = pixelTexture(pixelsOf(m.image));
  const body = new THREE.InstancedMesh(mergeGeometries(a), toon({ map, ...bodyStencil(id) }, 0.25), at.length);
  body.castShadow = body.receiveShadow = true;
  body.renderOrder = 1;
  const all: THREE.InstancedMesh[] = [body];
  if (line) {
    const hull = new THREE.InstancedMesh(mergeGeometries(b), new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) }), at.length);
    hull.renderOrder = 1.5;
    all.push(hull);
  }
  const o = new THREE.Object3D();
  at.forEach(([x, y, z, r, s], i) => {
    o.position.set(x, y, z);
    o.rotation.y = r;
    o.scale.setScalar(s ?? 1);
    o.updateMatrix();
    for (const q of all) q.setMatrixAt(i, o.matrix);
  });
  g.add(...all);
  return g;
}
