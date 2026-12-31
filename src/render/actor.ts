// 부품을 모아 한 몸으로 세운다. 부품마다 따로 뽑은 모델을 공용 뼈대에 붙이고, 텍스처를 한 장으로 모아 염색한 뒤
// 뼈대 있는 메시 하나로 합친다. 옷을 아무리 겹쳐 입어도 몸과 외곽선, 두 번만 그린다 (넷이 함께 하기 위해서다).

import { filmed } from "./film";
import { BREEZE, FALL } from "../sim/stuff";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Channel, dye } from "../art/dye";
import { dodge, outline } from "./dodge";
import { fit, type Piece } from "./fit";
import { GREEN, gelMaterials, wobble } from "./gel";
import { CROPS, type Form, isCrop } from "../sim/crops";
import FIELD from "../art/model/out/crops/all.pack?raw";
import { type Coat, coatOf, seasonal, shrink, shrinks } from "./season";
import { bodyStencil, dropEdgeOn, evenLight, lineStencil, loadModel, type Model, nextId, OUTLINE_COLOR, pixelsOf, pixelTexture, skipOwnShadow } from "./models";

const FILES = import.meta.glob("../art/model/out/*.gltf", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
/** 작물의 모델은 수가 많아 한데 묶어 눌러 두었다 (tools/pack.ts). 처음 쓸 때 한 번 푼다. */
let field: Promise<Record<string, object>> | null = null;
const unpack = (): Promise<Record<string, object>> => (field ??= (async () => {
  const raw = Uint8Array.from(atob(FIELD), (c) => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
})());
const cache = new Map<string, Promise<Model>>();
export function part(name: string): Promise<Model> {
  let m = cache.get(name);
  const src = FILES[`../art/model/out/${name}.gltf`];
  if (!m) cache.set(name, (m = src ? loadModel(src) : unpack().then((all) => {
    if (!all[name]) throw new Error(`모델이 없다: ${name}`);
    return loadModel(all[name]);
  })));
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
    sh.vertexShader = dropEdgeOn(evenLight(sh.vertexShader, even));
    if (selfless) skipOwnShadow(sh, selfless);
    filmed(sh);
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

/**
 * live를 past 쪽으로 e만큼 섞는다. 처음 장에 가까운 쪽으로 돌기로 했으면 끝까지 그쪽으로 돈다.
 * 목표가 움직여 반 바퀴를 넘어서도 도는 쪽을 뒤집지 않는다 (three의 slerp는 장마다 가까운 쪽을 새로 고른다).
 */
function blend(live: THREE.Quaternion, past: THREE.Quaternion, e: number, last: Map<THREE.Quaternion, THREE.Quaternion>): void {
  const near = last.get(past) ?? past, s = live.dot(near) < 0 ? -1 : 1, x = live.x * s, y = live.y * s, z = live.z * s, w = live.w * s;
  last.set(past, (last.get(past) ?? new THREE.Quaternion()).set(x, y, z, w));
  const cos = Math.max(-1, Math.min(1, x * past.x + y * past.y + z * past.z + w * past.w)), angle = Math.acos(cos), sin = Math.sin(angle);
  const a = sin < 1e-3 ? 1 - e : Math.sin((1 - e) * angle) / sin, b = sin < 1e-3 ? e : Math.sin(e * angle) / sin;
  live.set(x * a + past.x * b, y * a + past.y * b, z * a + past.z * b, w * a + past.w * b).normalize();
}
const SHIFTS = ["tumble", "body"], HALF = new THREE.Vector3();
export class Actor {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private bones = new Map<string, THREE.Bone>();
  private now = "idle";
  private blink = 1.5;
  private glow = 0;
  private ember: THREE.MeshBasicMaterial | null = null;
  /** 달궈진 정도 (0..1). */
  hot = 0;
  /** 젤리의 빛깔을 물들인다. */
  tint: (soak: "water" | "oil" | "ice" | null, k: number) => void = () => {};
  /** 손에 든 무기를 감춘다 (다른 것을 두 손으로 들 때). */
  sheathed = false;
  /** 왼손의 것(방패, 활)이 보이는가. */
  offhand = true;
  /** 활시위를 당긴 정도 (0..1)와, 화살을 메겼는가. */
  pull = 0; nocked = false;
  /** 덧댄 자세의 이름. 적으면 각도가 조금씩 바뀌어도 같은 자세로 본다. */
  overName = "";
  /** 계절 빛깔과 눈을 입는 것 (뽑아 옮긴 덤불과 돌). 사람과 만든 물건은 비워 둔다. */
  coat: Coat | null = null;
  private skin: THREE.MeshLambertMaterial | null = null;
  private id = nextId();
  private time = { value: 0 };
  private made: { dispose(): void }[] = [];
  /** 몇 번째로 입히는 중인가. 잇달아 갈아입으면 마지막 것만 남는다. */
  private turn = 0;
  /** 물건 뒤에 가려진 몸을 비쳐 보인다. */
  ghost = false;
  /** 손에 든 것을 넣고 빼고, 제 몸을 비켜 들게 한다. 놀이에 나오는 사람은 모두 켠다 (꾸미는 창의 인형은 끈다). */
  hands = false;
  /** 키. 다음에 입을 때부터 바뀐다. */
  size = 1;
  /** 성별에 따른 [골반, 어깨]의 너비. */
  private taper: [number, number] = [1, 1];
  /** 몸집: 옆과 앞뒤로만 넓어진다. */
  build = 1;
  /** 가만히 서 있을 때의 동작. */
  stance = "idle";
  /** 외형에 적힌 키와 몸집, 자세를 따른다. */
  like(l: { size: number; build: number; pose: string; sex?: string }): this {
    this.taper = l.sex === "f" ? [1.09, 0.84] : l.sex === "m" ? [0.93, 1.13] : [1, 1];
    (this.size = l.size), (this.build = l.build), (this.stance = l.pose);
    return this;
  }
  /** 웃는 얼굴로 고정한다. */
  smile = false;

  /** 다 쓴 몸을 버린다. 그림과 모양이 차지하던 자리를 돌려준다. */
  dispose(): void {
    this.turn++;
    for (const d of this.made) d.dispose();
    this.made = [];
    this.group.removeFromParent(), this.group.clear();
  }
  /** 부품을 (다시) 입힌다. 첫 부품이 뼈대와 동작을 가진다. hide는 가릴 뼈. */
  async wear(names: string[], colors: Partial<Record<Channel, string>> = {}, hide: string[] = []): Promise<void> {
    const turn = ++this.turn, parts = await Promise.all(names.map(part));
    if (turn !== this.turn) return;
    const sheet = atlas(parts.map((p) => p.image), colors);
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
    // 어깨가 넓거나 좁은 만큼 팔이 붙는 자리도 옮긴다. 몸통의 너비는 골반에서 어깨까지 곧게 바뀌므로 옷의 겹친 차례가 그대로다
    const [hip, chest] = this.taper, shift = (4 * (chest - 1)) / 16;
    if (shift) for (const [n, s] of [["armR", 1], ["armL", -1]] as const) { const b = bones.get(n); if (b) b.position.x += shift * s; }
    root.updateMatrixWorld(true);
    // gel-로 시작하는 부품은 비쳐 보이는 껍질로 따로 모은다
    const solid = { skin: [] as THREE.BufferGeometry[], hull: [] as THREE.BufferGeometry[] }, gel = { skin: [] as THREE.BufferGeometry[], hull: [] as THREE.BufferGeometry[] };
    const pieces: Piece[] = [];
    parts.forEach((p, i) => {
      p.scene.updateMatrixWorld(true);
      const { skin, hull } = names[i].startsWith("gel-") ? gel : solid, [ox, oy] = sheet.at[i], w = p.image.width, h = p.image.height;
      p.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const bone = bones.get(plain(m.parent!.name));
        if (!bone) throw new Error(`${names[i]}: 공용 뼈대에 없는 뼈 ${m.parent!.name}`);
        const n = list.indexOf(bone), pair: THREE.BufferGeometry[] = [];
        /** 이 조각의 옆 자리를 성별에 맞춘다. */
        const widen = (g: THREE.BufferGeometry): void => {
          if (hip === 1 && chest === 1) return;
          const a = g.attributes.position as THREE.BufferAttribute, arm = /^(arm|fore)R$/.test(bone.name) || bone.name === "held" ? shift : /^(arm|fore)L$/.test(bone.name) ? -shift : 0, skirt = bone.name.startsWith("skirt");
          if (!arm && !skirt && bone.name !== "body") return;
          for (let k = 0; k < a.count; k++) a.setX(k, arm ? a.getX(k) + arm : a.getX(k) * (skirt ? hip : hip + ((chest - hip) * (a.getY(k) * 16 - 9.5)) / 8.5));
        };
        for (const [src, out] of [[m.geometry, skin], [p.hulls.get(m.geometry)!, hull]] as const) {
          const g = src.clone().applyMatrix4(m.matrixWorld); widen(g); const count = g.attributes.position.count, uv = g.attributes.uv as THREE.BufferAttribute;
          for (let k = 0; k < count; k++) uv.setXY(k, (uv.getX(k) * w + ox) / sheet.size, (uv.getY(k) * h + oy) / sheet.size);
          const idx = new Uint8Array(count * 4), wt = new Float32Array(count * 4);
          for (let k = 0; k < count; k++) (idx[k * 4] = n), (wt[k * 4] = 1);
          g.setAttribute("skinIndex", new THREE.BufferAttribute(idx, 4));
          g.setAttribute("skinWeight", new THREE.BufferAttribute(wt, 4));
          g.userData.held = names[i].startsWith("held-") || names[i].startsWith("off-");
          g.userData.bone = bone.name;
          out.push(g), pair.push(g);
        }
        pieces.push({ name: names[i], bone: bone.name, skin: pair[0], hull: pair[1] });
      });
    });
    fit(pieces, hide);
    // 옆으로 길게 내려온 머리가 방패를 뚫지 않게, 그만큼 바깥에 멘다
    const board = pieces.filter((q) => q.name === "off-shield");
    if (board.length) {
      let out = 0;
      for (const q of pieces) if (q.bone.startsWith("hair")) {
        const a = q.skin.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < a.count; k++) { const y = a.getY(k) * 16; if (y > 4.5 && y < 14.6 && Math.abs(a.getZ(k) * 16) < 5) out = Math.max(out, -a.getX(k) * 16 - 5.3); }
      }
      if (out > 0) for (const q of board) for (const g of [q.skin, q.hull]) g.translate(-Math.min(2.6, out) / 16, 0, 0);
    }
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
    if (this.coat) seasonal(body, this.coat, false);
    this.skin = body;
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
    if (this.ghost && !jelly) {
      // 다른 물건보다 뒤에 있는 픽셀만, 제 몸이 그려진 자리는 빼고 한 번씩만 칠한다. 손에 든 것과 땅속은 비치지 않는다
      const g = new THREE.MeshBasicMaterial({ color: "#fff3d6", transparent: true, opacity: 0.3, depthFunc: THREE.GreaterDepth, depthWrite: false, stencilWrite: true, stencilRef: id, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
      g.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vHigh;").replace("#include <project_vertex>", "#include <project_vertex>\nvHigh = (modelMatrix * vec4(transformed, 1.0)).y;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHigh;").replace("#include <map_fragment>", "#include <map_fragment>\nif (vHigh < 0.06) discard;");
      };
      mesh(mergeGeometries(solid.skin.filter((q) => !q.userData.held)), g, 15);
    }
    const arm = solid.skin.filter((q) => q.userData.held), hot = arm.filter((q) => q.userData.bone !== "off");
    this.cuff = 0;
    for (const q of pieces) if (q.bone === "foreR") q.skin.computeBoundingBox(), (this.cuff = Math.max(this.cuff, (q.skin.boundingBox!.max.x - q.skin.boundingBox!.min.x) * 8));
    this.spareTool = outline(arm.filter((q) => q.userData.bone === "off"), bones.get("off") ? new THREE.Vector3().setFromMatrixPosition(bones.get("off")!.matrixWorld) : new THREE.Vector3(), true);
    this.tool = outline(arm.filter((q) => q.userData.bone === "held"), bones.get("held") ? new THREE.Vector3().setFromMatrixPosition(bones.get("held")!.matrixWorld) : new THREE.Vector3());
    this.ember = null;
    if (this.hands && hot.length) {
      // 달궈진 날의 빛: 손에 든 것 위에 덧그린다. 손잡이 쪽은 식어 있다
      const g = new THREE.MeshBasicMaterial({ color: "#ff3a08", transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
      g.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vTip;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTip = -position.z;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vTip;").replace("#include <map_fragment>", "#include <map_fragment>\nfloat far = floor(clamp((vTip - 0.28) / 0.5, 0.0, 1.0) * 5.0 + 0.5) / 5.0;\ndiffuseColor.a *= far;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.42, 0.05), far * 0.8);");
      };
      mesh(mergeGeometries(hot), (this.ember = g), 16);
    }
    if (!jelly) mesh(mergeGeometries(solid.hull), new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) }), 10.5);
    else {
      const m = gelMaterials(GREEN, id, this.time), geo = mergeGeometries(gel.skin);
      this.tint = m.tint;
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
    root.scale.set(this.size * this.build, this.size, this.size * this.build);
    this.group.add(root);
    // 도구를 바꿔 새로 입혀도 하던 자세에서 이어진다
    const before = this.bones;
    this.bones = bones;
    if (bones.get("nock")) this.rest.copy(bones.get("nock")!.position);
    this.under.clear(), this.spots.clear(), this.past.clear(), this.gone.clear(), this.last.clear();
    this.bond = before.size ? 1 : 0;
    for (const [n, b] of bones) { const o = before.get(n); if (o) this.past.set(b, o.quaternion.clone()), SHIFTS.includes(n) && this.gone.set(b, o.position.clone()); }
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

  /** 활시위를 당긴다: 두 토막이 당긴 자리에서 만나게 눕히고 늘인다. */
  private string(): void {
    const off = this.bones.get("off"), a = this.bones.get("cordA"), b = this.bones.get("cordB"), n = this.bones.get("nock");
    if (!off || !a || !b || !n) return;
    off.scale.setScalar(this.offhand ? 1 : 1e-4);
    const d = 0.42 * this.pull, half = 9.4 / 16, turn = Math.atan2(d, half), long = Math.hypot(d, half) / half;
    a.rotation.set(-turn, 0, 0), b.rotation.set(turn, 0, 0), a.scale.set(1, 1, long), b.scale.set(1, 1, long);
    (n.position.y = this.rest.y + d), n.scale.setScalar(this.nocked ? 1 : 1e-4);
  }
  private rest = new THREE.Vector3();
  private wagged = { t: 0, x: 0, z: 0, yaw: 0, sway: 0, push: 0 };
  /** 꼬리: 가만히 있으면 천천히 흔들고, 뛰면 뒤로 펴지고, 돌면 늦게 따라온다. 몸을 낮추면 땅에 닿지 않게 든다. */
  private wag(dt: number): void {
    const a = this.bones.get("tail"), b = this.bones.get("tailEnd");
    if (!a || !b) return;
    const w = this.wagged, g = this.group, k = Math.min(1, dt * 6), turn = Math.atan2(Math.sin(g.rotation.y - w.yaw), Math.cos(g.rotation.y - w.yaw)), pace = dt > 0 ? Math.min(6, Math.hypot(g.position.x - w.x, g.position.z - w.z) / dt) : 0;
    w.t += dt * (1 + pace * 0.9);
    if (dt > 0) (w.sway += (Math.max(-0.9, Math.min(0.9, (turn / dt) * 0.12)) - w.sway) * k), (w.push += (pace / 6 - w.push) * k);
    (w.yaw = g.rotation.y), (w.x = g.position.x), (w.z = g.position.z);
    const low = Math.max(0, -(this.bones.get("tumble")!.position.y * 16 - 13)), lean = this.bones.get("body")!.rotation.x, up = w.push * 0.35 + low * 0.13 - Math.max(-0.5, Math.min(0.6, lean)) * 0.5;
    a.rotation.set(-up, Math.sin(w.t * 1.7) * 0.13 - w.sway * 0.6, 0), b.rotation.set(-up * 0.35 + Math.sin(w.t * 1.3 + 1) * 0.07, Math.sin(w.t * 1.7 - 0.9) * 0.24 - w.sway * 0.5, 0);
  }
  /** 뼈의 세계 자리. off는 뼈에서 떨어진 정도(칸). */
  spot(name: string, off: THREE.Vector3): THREE.Vector3 {
    const b = this.bones.get(name);
    return b ? b.localToWorld(off) : off;
  }
  bone(name: string): THREE.Bone | undefined {
    return this.bones.get(name);
  }
  /** 그을린 정도 (0..1). */
  soot(k: number): void {
    this.skin?.color.setRGB(1 - k * 0.86, 1 - k * 0.89, 1 - k * 0.87);
  }
  /** 아직 놓지 않은 것을 비쳐 보인다. ok가 아니면 붉다. */
  phantom(ok: boolean): void {
    if (!this.skin) return;
    this.skin.transparent = true;
    // 외곽선을 함께 그리면 속이 까맣게 찬다
    this.group.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.type === "MeshBasicMaterial" && (o.visible = false));
    this.skin.opacity = 0.62;
    this.skin.color.set(ok ? "#dfffd8" : "#ff8a80");
  }
  /** 맞아서 번쩍인다. 흰빛이 형체를 가리지 않게 약하게. */
  flash(k: number): void {
    this.glow = k;
  }
  get clips(): string[] {
    return [...this.actions.keys()];
  }
  /** 계산의 진행(0..1)에 맞춰 동작을 돌린다. 그림과 판정이 어긋나지 않는다. */
  drive(name: string, k: number): void {
    const a = this.actions.get(name);
    if (!a) return;
    const same = name === this.now;
    if (!same) this.cutTo(name);
    // 같은 동작을 다시 시작하거나 착지하며 건너뛰면, 지금 자세에서 짧게 이어 간다
    else if (a.paused && (k < this.far - 0.2 || k > this.far + 0.05)) this.link();
    this.far = k;
    a.paused = true;
    a.time = Math.min(0.999, k) * a.getClip().duration;
  }
  /** drive로 돌리던 동작의 진행. */
  private far = 0;
  /** 이어 갈 앞 자세와 남은 몫 (1에서 0으로). */
  private past = new Map<THREE.Bone, THREE.Quaternion>();
  private bond = 0;
  /** 섞는 목표가 앞 장에 있던 자세. */
  private last = new Map<THREE.Quaternion, THREE.Quaternion>();
  /** 앞 자세의 몸 높이와, 되돌릴 자리. */
  private gone = new Map<THREE.Bone, THREE.Vector3>();
  private spots = new Map<THREE.Bone, THREE.Vector3>();
  private wornOver = "";
  /** 진짜 흐른 시간. 맞아서 멈춘 동안에도 자세는 마저 이어진다. */
  real = 1 / 60;
  private link(): void {
    // 같은 장에서 두 번 부르면, 이미 동작을 갈아 끼운 뒤의 자세를 적게 된다
    if (this.bond === 1) return;
    this.past.clear(), this.gone.clear(), this.last.clear(), (this.bond = 1);
    for (const b of this.bones.values()) this.past.set(b, b.quaternion.clone());
    for (const n of SHIFTS) { const b = this.bones.get(n); if (b) this.gone.set(b, b.position.clone()); }
  }
  /** 섞지 않고 곧바로 그 동작으로 바꾸되, 지금 보이는 자세에서 이어 간다. 앞의 동작이 무엇이었든, 섞이던 중이었든 튀지 않는다. */
  private cutTo(name: string): void {
    const a = this.actions.get(name);
    if (!a) return;
    this.link();
    a.reset().play();
    this.only(name);
    this.now = name;
  }
  /** 섞이던 다른 동작을 걷어 낸다. 두 가지로 함께 섞으면 팔이 도는 쪽이 도중에 뒤집힌다. */
  private only(name: string): void {
    const a = this.actions.get(name);
    if (!a) return;
    for (const o of this.actions.values()) if (o !== a) o.stop();
    a.stopFading().setEffectiveWeight(1);
  }
  /** 크기의 반 (칸). 든 물건을 몸에서 뗄 때 쓴다. */
  girth(): THREE.Vector3 {
    const m = this.group.children[0]?.children.find((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh | undefined, g = m?.geometry;
    if (!g) return HALF.set(0, 0, 0);
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox!.getSize(HALF).multiplyScalar(0.5);
  }
  /** 사진을 찍으려고 서 있는 자세로 곧바로 선다. */
  pose(): void {
    this.cutTo(this.stance), (this.bond = 0);
    this.update(0);
  }
  play(name: string, speed = 1, fade = 0.12): void {
    const a = this.actions.get(name), b = this.actions.get(this.now);
    if (a) a.timeScale = speed;
    if (!a || name === this.now) return;
    // 아직 사라지는 중이던 동작을 되감으면 자세가 튄다. 지금 자세에서 이어 간다
    if (a.isScheduled() && a.getEffectiveWeight() > 0.1) this.link();
    a.reset().play();
    if (b) a.crossFadeFrom(b, fade, false);
    this.now = name;
  }

  /** 동작 위에 덧대는 자세: 뼈의 이름과 각도(도). 횃불을 앞으로 내미는 팔처럼 무엇을 하든 그대로인 것. */
  /** 고개를 돌린 각도 (왼쪽, 위). */
  glance: [number, number] = [0, 0];
  private nod = new THREE.Quaternion();
  private tilt = new THREE.Euler();
  /** 손에 든 것을 자루를 축으로 돌린 각도 (낫을 안쪽으로 벨 때 날을 앞세운다). */
  twist = 0;
  /** 든 것의 윤곽 (비켜 들 때 잰다). */
  private tool: THREE.Vector3[] = [];
  private spareTool: THREE.Vector3[] = [];
  /** 팔뚝(소매까지) 굵기의 반. 모델 단위. */
  private cuff = 1.15;
  readonly over = new Map<string, [number, number, number]>();
  private under = new Map<THREE.Bone, THREE.Quaternion>();
  update(dt: number): void {
    this.time.value += dt;
    // 덧댄 자세가 생기거나 없어질 때도 툭 바뀌지 않게 잇는다
    const worn = this.overName || [...this.over].join();
    if (worn !== this.wornOver) (this.wornOver = worn), this.link(), this.only(this.now);
    // 덧댄 것을 걷어 낸 뒤에 동작을 돌려야 그만둘 때 제자리로 돌아간다
    for (const [b, q] of this.under) b.quaternion.copy(q);
    for (const [b, v] of this.spots) b.position.copy(v);
    this.under.clear(), this.spots.clear();
    this.mixer?.update(dt);
    for (const [n, [x, y, z]] of this.over) {
      const b = this.bones.get(n);
      if (b) this.under.has(b) || this.under.set(b, b.quaternion.clone()), b.rotation.set(x * THREE.MathUtils.DEG2RAD, y * THREE.MathUtils.DEG2RAD, z * THREE.MathUtils.DEG2RAD, "ZYX");
    }
    if (this.bond > 0) {
      const k = (this.bond = Math.max(0, this.bond - this.real / 0.1)), e = k * k * (3 - 2 * k);
      for (const [b, q] of this.past) this.under.has(b) || this.under.set(b, b.quaternion.clone()), blend(b.quaternion, q, e, this.last);
      for (const [b, v] of this.gone) this.spots.set(b, b.position.clone()), b.position.lerp(v, e);
    }
    // 하던 동작은 그대로 두고 고개만 돌린다
    const face = Math.abs(this.glance[0]) + Math.abs(this.glance[1]) > 0.004 ? this.bones.get("head") : undefined;
    if (face) this.under.has(face) || this.under.set(face, face.quaternion.clone()), face.quaternion.premultiply(this.nod.setFromEuler(this.tilt.set(this.glance[1], this.glance[0], 0, "YXZ")));
    // 손목을 돌려 쥔다
    const grip = this.twist ? this.bones.get("held") : undefined;
    if (grip) this.under.has(grip) || this.under.set(grip, grip.quaternion.clone()), grip.rotateZ(this.twist);
    if (this.glow > 0 && this.skin) this.skin.emissive.setScalar((this.glow = Math.max(0, this.glow - dt * 7)) * 0.2);
    if (this.ember) this.ember.opacity = this.hot * 0.92;
    this.string();
    if (this.hands) this.bones.get("held")?.scale.setScalar(this.sheathed ? 1e-4 : 1), dodge(this.group, this.bones, this.tool, this.spareTool, this.cuff, (b) => void (this.under.has(b) || this.under.set(b, b.quaternion.clone())));
    this.wag(dt);
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.6 + ((this.blink * 7919) % 1) * -2.4;
    const shut = this.blink < 0;
    for (const [n, show] of [["faceOpen", !shut && !this.smile], ["faceBlink", shut && !this.smile], ["faceSmile", this.smile]] as const) this.bones.get(n)?.scale.setScalar(show ? 1 : 1e-4);
  }
}

/** 헤치고 가는 사람의 자리. 풀과 작물이 이것을 피해 옆으로 휜다. w는 얼마나 넓게 밀리는가. */
export const PUSHER = { value: new THREE.Vector4(0, -99, 0, 0.75) };
/** 바람: x는 흐른 시간, y는 세기 (0이면 멎는다). */
export const WIND = { value: new THREE.Vector2(0, 1) };
/** 바람에 눕는 정도와 흔들리는 빠르기. 여기에 없는 것은 단단해서 꿈쩍하지 않는다. 새 풀이나 나무는 한 줄 더한다. */
const SWAY: Record<string, [number, number]> = {
  tuft: [0.3, 2.3], flower: [0.24, 2], bush: [0.045, 1.5], "tree-0": [0.026, 0.95], "tree-1": [0.026, 0.95], "tree-blossom": [0.03, 1.05],
  carrot: [0.12, 2], tomato: [0.05, 1.6], sunflower: [0.075, 1.3], cabbage: [0.03, 1.8], sprout: [0.12, 2.2],
};
/** 작물은 모양마다 다르게 흔들린다. */
const BLOW: Record<Form, [number, number]> = { root: [0.1, 2], tuber: [0.09, 1.9], mud: [0.07, 1.6], leaf: [0.05, 1.8], head: [0.03, 1.8], grain: [0.13, 1.7], fruit: [0.05, 1.6], vine: [0.015, 1.2], gourd: [0.02, 1.6], stalk: [0.09, 1.5], low: [0.12, 2.1], herb: [0.1, 1.9], shrub: [0.04, 1.4], tree: [0.022, 1], mush: [0, 1], water: [0.03, 1.2] };
const swayOf = (name: string): [number, number] => {
  const crop = name.startsWith("crop-") ? name.slice(5).replace(/-mid$/, "") : "";
  return isCrop(crop) ? BLOW[CROPS[crop].form] : SWAY[name.startsWith("sprout-") && name !== "sprout-mush" ? "sprout" : name] ?? [0, 1];
};
/** 셰이더 조각: 사람 곁에서 옆으로 눕고(push), 바람에 흔들린다(sway).
 * 바람은 밑동에서부터 높이에 곧게 비례해 기울인다. 그래야 블록 사이가 벌어지거나 겹친 면이 새지 않는다. 돌풍은 자리마다 차례로 지나간다. 뿌리는 그대로 두고 높은 데일수록 많이 휜다. */
// 눕는 정도(x), 흔들리는 빠르기(y), 사람을 피하는가(z)는 uSway로 받는다. 글월에 숫자로 박으면 물건마다 셰이더를 새로 만들어 느려진다
const bend = (vertexShader: string): string =>
  vertexShader.replace("#include <common>", "#include <common>\nuniform vec4 uPusher;\nuniform vec2 uWind;\nuniform vec3 uSway;").replace("#include <project_vertex>", `
    vec4 stand = instanceMatrix * vec4(transformed, 1.0), foot = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 away = stand.xz - uPusher.xz;
    float gap = length(foot.xz - uPusher.xz), lean = clamp(1.0 - gap / uPusher.w, 0.0, 1.0) * step(abs(foot.y - uPusher.y), 0.7) * uSway.z;
    float tall = max(0.0, stand.y - foot.y);
    stand.xz += normalize(foot.xz - uPusher.xz + vec2(0.001)) * lean * min(tall, 1.2) * 0.62;
    stand.y -= lean * tall * 0.3;
    float ph = dot(foot.xz, vec2(0.34, 0.21)), own = fract(foot.x * 3.7 + foot.z * 5.3) * 6.283, gust = 0.5 + 0.5 * sin(uWind.x * 0.62 - ph);
    float blow = uWind.y * (1.0 - lean) * (0.22 + 0.78 * gust * gust) * (0.5 + 0.5 * sin(uWind.x * uSway.y - ph * 2.0 + own));
    stand.xz += (vec2(${BREEZE.join(", ")}) * blow + vec2(${-BREEZE[1]}, ${BREEZE[0]}) * 0.22 * uWind.y * sin(uWind.x * uSway.y * 0.73 + own)) * tall * uSway.x;
    vec4 mvPosition = modelViewMatrix * stand;
    gl_Position = projectionMatrix * mvPosition;`);
/**
 * 셰이더 조각: 탄 자국. aBurn은 [그을린 정도, 사라진 정도], aLeaf는 타서 사라지는 부분(잎)인가.
 * 그을리면 검어지고, 사라질 때는 픽셀 칸마다 차례로 뚫리며 가장자리가 벌겋게 빛난다.
 */
const CUT_AT = FALL.stump.toFixed(3);
const charred = (mat: THREE.Material, plain = false): THREE.Material => {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    base.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aBurn;\nattribute float aLeaf;\nvarying vec3 vCell;\nvarying vec2 vChar;\nvarying float vCut;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat cut = step(aBurn.y, -1.5);\nvCut = cut * step(" + CUT_AT + ", position.y);\nif (cut > 0.5) transformed.y = min(transformed.y, " + CUT_AT + ");\nvCell = position - normal * 0.012 + floor(instanceMatrix[3].xyz * 7.0);\nvChar = vec2(aBurn.x, aBurn.y < -1.5 ? step(0.2, aLeaf) : aBurn.y < 0.0 ? step(1.5, aLeaf) : aBurn.y * step(0.5, aLeaf));");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCell;\nvarying vec2 vChar;\nvarying float vCut;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        float ash = fract(sin(dot(floor(vCell * 12.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        if (ash < vChar.y) discard;
        ${plain ? "" : "if (vChar.x < -0.5) diffuseColor.rgb = mix(vec3(0.12, 0.07, 0.03), vec3(0.62, 0.46, 0.22), sqrt(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))));"}
        ${plain ? "" : `if (vCut > 0.999) diffuseColor.rgb = mix(vec3(0.72, 0.47, 0.27), vec3(0.9, 0.68, 0.42), step(0.5, fract(max(abs(vCell.x - floor(vCell.x + 0.5)), abs(vCell.z - floor(vCell.z + 0.5))) * 12.0)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.04, 0.045), clamp(vChar.x * 1.35 - ash * 0.4, 0.0, 0.93));
        if (vChar.y > 0.0 && vChar.y < 0.99 && ash < vChar.y + 0.13) diffuseColor.rgb = vec3(1.0, 0.36, 0.06), totalEmissiveRadiance += vec3(0.9, 0.22, 0.02);`}`);
  };
  mat.customProgramCacheKey = () => key + " char" + plain;
  return mat;
};
/** 흩어 놓은 물건 한 벌. 탄 자국과 자리를 하나씩 바꿀 수 있다. */
export class Stand extends THREE.Group {
  meshes: THREE.InstancedMesh[] = [];
  private burn: THREE.InstancedBufferAttribute | null = null;
  private plain: THREE.Material[] = [];
  private burnt: THREE.Material[] = [];
  private depth: THREE.Material | null = null;
  /** 타지 않을 때의 그림자 재질 (바람에 흔들리는 것만). */
  private calm: THREE.Material | null = null;
  /** 탈 수 있게 한다. low는 타도 남는 밑동의 높이 (없으면 전부 사라진다). */
  flammable(leaf: Float32Array[], burnt: THREE.Material[], still: THREE.Material | null = null, moves?: (m: THREE.Material) => void): void {
    this.burn = new THREE.InstancedBufferAttribute(new Float32Array(this.meshes[0].count * 2), 2);
    this.burn.setUsage(THREE.DynamicDrawUsage);
    this.meshes.forEach((m, i) => (m.geometry.setAttribute("aBurn", this.burn!), m.geometry.setAttribute("aLeaf", new THREE.BufferAttribute(leaf[i], 1))));
    this.plain = this.meshes.map((m) => m.material as THREE.Material);
    this.burnt = burnt;
    this.depth = charred(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true);
    moves?.(this.depth);
    this.calm = still;
    this.swap(true);
  }
  /** 불탄 것이 있을 때만 구멍 뚫리는 재질을 쓴다. 평소에는 가벼운 재질이다. */
  private swap(on: boolean): void {
    this.meshes.forEach((m, i) => (m.material = on ? this.burnt[i] : this.plain[i]));
    if (on) this.meshes[0].customDepthMaterial = this.depth!;
    else if (this.calm) this.meshes[0].customDepthMaterial = this.calm;
    else delete this.meshes[0].customDepthMaterial;
  }
  /** gone: 0..1은 타서 사라진 정도, -1은 열매만, -2는 밑동만 남기고 벤 것. */
  char(i: number, char: number, gone: number): void {
    const b = this.burn;
    if (!b || (Math.abs(b.getX(i) - char) < 0.004 && Math.abs(b.getY(i) - gone) < 0.004)) return;
    b.setXY(i, char, gone);
    b.needsUpdate = true;
    this.settle();
  }
  /** 처음 한 번 그린 뒤에 부른다 (그때 탄 재질을 미리 준비해 두어, 불이 붙는 순간 끊기지 않는다). */
  settle(): void {
    if (this.burn) this.swap(this.burn.array.some((v) => Math.abs(v) > 0.004));
  }
  place(i: number, m: THREE.Matrix4): void {
    for (const q of this.meshes) q.setMatrixAt(i, m), (q.instanceMatrix.needsUpdate = true);
  }
}
/** 화면을 돌려 볼 때 나무가 사람을 가리지 않게 뚫는 자리. xyz는 카메라에서 본 사람의 자리, w는 뚫는 정도(처음 각도에서는 0). */
export const PEEK = { value: new THREE.Vector4(0, 0, -17, 0) };
const TALL = (name: string): boolean => name.startsWith("tree-") || name === "bush" || /^bed-(coop|barn)(roof|wall)/.test(name) || (name.startsWith("crop-") && isCrop(name.slice(5).replace(/-mid$/, "")) && CROPS[name.slice(5).replace(/-mid$/, "") as keyof typeof CROPS].form === "tree");
/** 셰이더 조각: 카메라와 사람 사이에 든 점을 사람 둘레로 둥글게 뺀다. 가장자리는 잔 점으로 흐린다. */
const peeked = <T extends THREE.Material>(mat: T): T => {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    base.call(mat, sh, r);
    sh.uniforms.uPeek = PEEK;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPeek;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvPeek = mvPosition.xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vPeek;\nuniform vec4 uPeek;").replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (uPeek.w > 0.0) {
        float farP = length(uPeek.xyz), t = dot(vPeek, uPeek.xyz) / (farP * farP);
        if (t < 1.0 - 0.7 / farP) {
          vec2 dotP = floor(gl_FragCoord.xy / 3.0);
          if (length(vPeek - uPeek.xyz * t) / t < uPeek.w * (1.25 + 0.3 * fract(sin(dot(dotP, vec2(12.99, 78.23))) * 43758.55))) discard;
        }
      }`);
  };
  mat.customProgramCacheKey = () => key + " peek";
  return mat;
};
let wallId = 0;
/** 움직이지 않는 물건: 여러 개를 한꺼번에 그린다. at은 [x, y, z, 도는 각도, 크기]. */
export async function scatter(name: string, at: [number, number, number, number, number?][], line = true, soft = false, burn: null | { stump: number; fruit?: number } = null): Promise<Stand> {
  // 이어 놓는 돌담은 모두 한 몸으로 쳐서 칸마다 테두리가 생기지 않게 한다
  const m = await part(name), g = new Stand(), id = name.startsWith("wall-") ? (wallId ||= nextId()) : nextId();
  const a: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [], leaf: number[] = [];
  m.scene.updateMatrixWorld(true);
  m.scene.traverse((o) => {
    const q = o as THREE.Mesh;
    if (q.isMesh) (a.push(q.geometry.clone().applyMatrix4(q.matrixWorld)), b.push(m.hulls.get(q.geometry)!.clone().applyMatrix4(q.matrixWorld)));
    if (q.isMesh) {
      const at = a.at(-1)!;
      at.computeBoundingBox();
      // 열매: 크기가 정한 만큼인 네모난 블록. 딴 뒤에는 이것만 숨긴다
      const size = at.boundingBox!.getSize(new THREE.Vector3()), fruit = !!burn?.fruit && [size.x, size.y, size.z].every((v) => Math.abs(v - burn.fruit!) < 0.02);
      for (let i = 0; i < at.attributes.position.count; i++) leaf.push(fruit ? 2 : o.name.startsWith("fruit") ? 2 : o.name.startsWith("bough") ? 0.3 : at.boundingBox!.min.y >= (burn?.stump || -9) ? 1 : 0);
    }
  });
  const map = pixelTexture(pixelsOf(m.image));
  const coat = coatOf(name), body = new THREE.InstancedMesh(mergeGeometries(a), seasonal(toon({ map, ...bodyStencil(id) }, 0.25), coat), at.length);
  body.castShadow = body.receiveShadow = true;
  body.renderOrder = 1;
  const all: THREE.InstancedMesh[] = [body];
  const sway = swayOf(name), moves = soft || !!sway[0];
  const lean = { value: new THREE.Vector3(sway[0], sway[1], soft ? 1 : 0) };
  const flexible = (mat: THREE.Material): void => {
    const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (sh, r) => {
      base.call(mat, sh, r);
      sh.uniforms.uPusher = PUSHER;
      sh.uniforms.uWind = WIND;
      sh.uniforms.uSway = lean;
      sh.vertexShader = bend(sh.vertexShader);
    };
    mat.customProgramCacheKey = () => `${key} bend`;
  };
  const tall = TALL(name);
  if (tall) peeked(body.material);
  if (moves) flexible(body.material);
  // 그림자도 같이 흔들린다
  const still = moves || shrinks(coat) ? shrink(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), coat) : null;
  if (still && moves) flexible(still);
  if (still) (body.customDepthMaterial = still);
  if (line) {
    const hull = new THREE.InstancedMesh(mergeGeometries(b), shrink(new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) }), coat), at.length);
    hull.renderOrder = 1.5;
    if (tall) peeked(hull.material);
    if (moves) flexible(hull.material);
    all.push(hull);
  }
  if (burn) {
    const hot = [charred(seasonal(toon({ map, ...bodyStencil(id) }, 0.25), coat)), charred(new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) }), true)].slice(0, all.length);
    if (tall) hot.forEach(peeked);
    if (moves) hot.forEach(flexible);
    g.meshes = all;
    g.flammable(all.map(() => new Float32Array(leaf)), hot, still, moves ? flexible : undefined);
  }
  g.meshes = all;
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
