// 무대: 화면과 농장, 사람, 가방, 조작처럼 놀이 화면의 모든 조각이 함께 쓰는 것. 다른 조각을 부르지 않는다.
// 여러 조각이 바꾸는 값은 now에 모은다.
import { dressUi, HUD, icon } from "./ui";
import { makeStage } from "../render/stage";
import { Farm, W, H, high } from "../render/farm";
import { Rills } from "./rills";
import { Plants } from "../render/plants";
import { MAX_PLOTS } from "../sim/farm";
import { Works } from "./works";
import { Felling } from "../render/felling";
import { Pools } from "./pools";
import { MAP } from "../maps";
import { landAt, landOf, LANDS } from "../lands";
import { swingsOf } from "../ranch";
import { Pens } from "./pens";
import { originOf, roofed, roomAt } from "../rooms";
import { Inside } from "../render/inside";
import { FROM } from "../render/region";
import { Fountain } from "./fountain";
import { Streetlamps } from "./streetlamps";
import { wipe } from "../render/season";
import { RISE, type Block } from "../sim/shape";
import { Fx } from "./fx";
import { Weather } from "./weather";
import { Sound } from "./sound";
import { Sky } from "./sky";
import { BagView } from "./bag";
import { TINT, Water } from "./water";
import { SURFACE } from "../sim/pond";
import { Actor, PEEK } from "../render/actor";
import * as THREE from "three";
import { type Kind, World, type Body, type Deed, type Input } from "../sim/world";
import { coatOf } from "../render/season";
import { type Item, ITEM } from "../sim/items";
import type { Wood } from "../sim/woods";
import { PondView } from "./pond";
import { Flames } from "./flames";
import { options, keyName } from "./options";
import { Controls } from "./input";
import { guards } from "../sim/archery";
import { type Look, PRESETS } from "../looks";
import { copyLook } from "./saves";
import { tell } from "./hint";
import type { Fit } from "../sim/arts";
import type { Near } from "./booth";
import { CREATURES } from "../sim/creatures";
import type { Stat } from "../sim/growth";

dressUi();
/** 여러 조각이 함께 바꾸는 값. 한 조각만 바꾸는 것은 그 조각에 둔다. */
export const now = {
  /** 숨결이 지난 자리의 불길. 화면에서만 쓴다. */
  gusts: [] as { id: number; x: number; y: number; z: number; r: number; t: number }[],
  /** 날아가는 불씨. */
  darts: [] as { x: number; y: number; z: number; x1: number; y1: number; z1: number; t: number }[],
  /** 지금 입힌 계절의 옷, 잎이 진 나무인가. */
  dressed: "",
  stripped: null as (boolean | null),
  /** 아직 셈하지 않은 시간 (초). */
  left: 0,
  /** 이어서 검을 달군다. 움직이거나 다른 것을 하면 그친다. */
  stoke: false,
  /** 창에서 고른 일. 다음 순간에 한다. */
  order: null as ({ deed: Deed; item: Item; mark: string } | null),
  /** 만들 것. 다음 계산에서 시작한다. */
  making: null as Input["craft"],
  /** 출하하거나 살 것. */
  sales: [] as NonNullable<Input["trade"]>[],
  /** 끼울 스킬. */
  fits: [] as Fit[],
  /** 지금 선 지역의 이름. */
  zone: "",
  /** 알림이 남은 시간. */
  fade: 0,
  /** 꾸미는 방이 열려 있는가, 인형이 돈 각도, 비출 곳. */
  studio: false,
  turn: Math.PI - 0.35,
  near0: "all" as Near,
  /** 놀이 중인가. 자동 저장은 이때만 한다. */
  playing: false,
  /** 올릴 능력치. */
  raising: null as (Stat | null),
  /** 칸에 맞춰 놓으려고 누른 자리. */
  lining: null as ([number, number] | null),
  /** 화면이 흔들리는 세기와 쏠림. */
  shake: 0,
  shakeX: 0,
  shakeZ: 0,
  /** 다쳐서 붉어진 정도. */
  pain: 0,
  /** 앞 장에 쓰러져 있었는가. */
  wasDown: false,
  /** 두 순간 사이의 어디를 그리는가 (0..1). */
  tween: 1,
  /** 그린 시간 (앞 장과 이번 장, 초). beats가 센다. */
  drawn: [0, 0] as [number, number],
  /** 예고, 연기, 타는 소리를 다시 낼 때까지. */
  omen: 0,
  puff: 0,
  crack: 0,
  /** 마지막 자동 저장 뒤로 지난 시간. */
  since: 0,
  /** 카메라의 거리. */
  dist: 17,
  /** 다른 지역으로 나설 때의 어둠 (0..1). */
  veil: 0,
};
export const $ = (s: string) => document.querySelector(s) as HTMLElement;
export const { renderer, scene, camera, follow, sun, hemi } = makeStage($("#view") as HTMLCanvasElement);
export const farm = new Farm(true), plants = new Plants(MAX_PLOTS), works = new Works(), felling = new Felling(), pools = new Pools(0, undefined, MAP.pond?.rounds), above = new Pools(RISE, { w: W, h: H, at: (x, z) => high(x, z) > 0 }), fx = new Fx(), rills = new Rills(), weather = new Weather(), sound = new Sound();
scene.add(farm.group, plants.group, works.group, felling.group, pools.mesh, above.mesh, fx.group, rills.group, weather.group);
/** 농장 밖의 지역: 마을, 목장. 농장과 같은 세상의 먼 자리에 있다 (lands.ts). 시험장에는 없다. */
export const lands = MAP.id === "farm" ? LANDS.map((def) => ({ def, farm: new Farm(true, def.map, true) })) : [];
for (const { def, farm: f } of lands) f.group.position.set(def.at[0], 0, def.at[1]), (f.group.visible = false), scene.add(f.group);
export const town = lands[0]?.farm ?? null;
/** 집과 가게의 안. */
export const inside = town ? new Inside() : null;
if (inside) scene.add(inside.group);
/** 보고 있는 지역: 농장(-1), 바깥 지역(lands.ts의 번호), 방의 번호. 바뀌면 그릴 것과 젖은 자국의 자리를 바꾼다. */
export let area = -1;
export function region(x: number): number {
  const to = !town ? -1 : roofed(x) ? roomAt(x) : landAt(x)?.id ?? -1;
  if (!town || to === area) return area;
  area = to;
  for (const { def, farm: f } of lands) (f.group.visible = def.id === to), def.id === to && f.soil();
  (farm.group.visible = plants.group.visible = works.group.visible = felling.group.visible = to === -1), inside!.show(to);
  const [ox, oz] = to >= 0 ? originOf(to) : landOf(to)?.at ?? [0, 0];
  FROM.value.set(ox, oz), pools.clear(), above.clear(), wipe(), rills.clear();
  const there = landOf(to)?.map;
  above.terrain(to >= 0 ? null : there ? { w: there.w, h: there.h, at: there.high } : { w: W, h: H, at: (a, b) => high(a, b) > 0 });
  return area;
}
export const sky = new Sky(scene, sun, hemi), bag = new BagView();
TINT.value = sky.tint.value;

export const START = MAP.start, YARD = MAP.loose, ZONES = MAP.zones, SPRINGS = MAP.springs, PLACES = MAP.places, POND = MAP.pond;
/** 연못 바닥은 땅보다 낮다. 계산은 높이 0으로 하고, 그릴 때만 그만큼 내린다. */
export const sinkAt = (x: number, z: number, y: number): number => {
  if (!POND || y >= 0.3) return 0;
  const bed = POND.bed(x, z), w = world.now;
  // 언 연못에서는 얼음 위에 선다
  return (w && w.ice > 0 && w.frozen(x, z) > 0.1 ? Math.min(bed, SURFACE) : bed) * (1 - y / 0.3);
};
export let me = new Actor();
me.ghost = true;
scene.add(me.group);
export interface Prop { actor: Actor; stand: THREE.Group; kind: Kind; turn: number }
export const props: Prop[] = (Object.keys(YARD) as (keyof typeof YARD)[]).flatMap((kind) => YARD[kind].map(([, , turn]) => {
  const actor = new Actor(), stand = new THREE.Group();
  actor.group.rotation.y = turn;
  stand.add(actor.group);
  scene.add(stand);
  return { actor, stand, kind, turn };
}));
/** 만들어 놓은 것의 모습. 열쇠는 몸의 번호다. */
export const builds = new Map<number, Prop>();
const MODEL: Partial<Record<Kind, string>> = { oil: "water", crate: "box" };
/** 만든 물건의 모습을 세우고, 없어진 것은 걷는다. */
export function yard(w: World): void {
  for (const b of w.solid) if (b.made && !builds.has(b.id)) {
    const actor = new Actor(), stand = new THREE.Group(), turn = b.turn ?? 0;
    actor.group.rotation.y = turn;
    stand.add(actor.group), scene.add(stand);
    stand.position.set(b.homeX, b.homeY, b.homeZ);
    if (GROWN.has(b.kind)) actor.coat = coatOf(shapeOf(b));
    void actor.wear([shapeOf(b)]);
    builds.set(b.id, { actor, stand, kind: b.kind, turn });
    if (b.cap) bowl(b.id, b.kind, stand);
  }
}
/** 그릇마다 물이 놓이는 바닥과 가득 찼을 때의 높이, 수면의 반지름, 높이에 따라 좁아지는 몫. */
export const VESSEL: Partial<Record<Kind, { lo: number; hi: number; r: number; neck?: [number, number] }>> = { pail: { lo: 0.08, hi: 0.35, r: 0.165 }, jar: { lo: 0.09, hi: 0.51, r: 0.182, neck: [0.38, 0.77] }, water: { lo: 0.09, hi: 0.93, r: 0.285, neck: [0.74, 0.92] }, oil: { lo: 0.09, hi: 0.93, r: 0.285, neck: [0.74, 0.92] } };
export const filled = new Map<number, number>();
export function bowl(id: number, kind: Kind, stand: THREE.Group): void {
  const b = new Water(VESSEL[kind]?.r ?? 0.262, true, id);
  stand.add(b.mesh);
  bowls.set(id, b);
}
export const propOf = (id: number): Prop | undefined => props[id] ?? builds.get(id);
/** 떨어지거나 손에 들었을 때의 모델. 놓는 물건은 놓인 모습 그대로다. */
export const OWN = new Set(["seedCarrot", "seedTomato", "seedCabbage", "seedSunflower"]);
/** 나무마다 모습이 따로 있는 물건. */
const GRAINED = new Set<Kind>(["log", "crate", "chest", "bench", "pail"]);
/** 땅에 있던 것은 옮긴 뒤에도 둘레와 같은 계절 빛깔을 띤다. */
const GROWN = new Set<Kind>(["branch", "stone", "rock", "bush", "sign", "mailbox", "bin"]);
/** 놓인 물건의 모델과 크기. */
const shapeOf = (b: Body): string => (b.kind === "bit" || b.kind === "giant" ? modelOf(b.form as Item) : b.form ?? standOf(b.kind, b.wood));
/** 큰 작물은 열매만 크게 키운다. 부딪히는 크기에 꼭 맞춘다. */
export const scaleOf = (b: Body, actor: Actor): number => {
  if (b.kind !== "giant") return b.size ?? 1;
  const g = actor.girth();
  return g.x ? Math.min((b.r * 1.05) / Math.max(g.x, g.z), b.h / (g.y * 2)) : 1;
};
const standOf = (k: Kind, wood?: Wood): string => (MODEL[k] ?? k) + (wood && wood !== "oak" && GRAINED.has(k) ? `-${wood}` : "");
export const modelOf = (k: Item): string => { const q = ITEM[k].place, f = ITEM[k].furn; return f ? f.model : q ? standOf(q, ITEM[k].wood) : ITEM[k].base ? `loot-${ITEM[k].base}${ITEM[k].wood === "oak" ? "" : `-${ITEM[k].wood}`}` : ITEM[k].seed && !OWN.has(k) ? "loot-seed" : `loot-${k}`; };
/** 놓을 자리를 비쳐 보이는 것. */
export const ghosts = new Map<Item, Actor>();
/** 슬라임 한 마리의 몸. 번갈아 쓴다. */
export const gels = Array.from({ length: 5 }, () => {
  const actor = new Actor();
  actor.group.visible = false;
  scene.add(actor.group);
  return { actor, id: -1, sy: 1, vy: 0, size: 1, pop: 0, bar: null as HTMLElement | null };
});
/** 걷는 생물의 몸. 열쇠는 몸의 번호다. */
/** 네발짐승과 새의 그림. fell은 쓰러진 뒤 지난 시간이다 (사라지기 전에 잠깐 누워 있다). */
export const herd = new Map<number, { actor: Actor; bar: HTMLElement | null; fell?: number; /** 입은 모델, 우는 동작이 끝나는 때. */ look?: string; crow?: number }>();
export const lootA = new Map<number, THREE.Object3D>(), lootOf: Record<string, Actor[]> = {};
/**
 * 사람 하나의 모습: 몸과 손에 드는 것들, 앞 순간의 자리. 그리는 함수들은 지금 그리는 사람(hero)의 것을 쓴다.
 * 손에 드는 것은 처음 들 때 만든다.
 */
export interface Hero { id: number; /** 맞은 뒤인가. 다치지 않는 동안 깜박인다. */ sore?: boolean; me: Actor; hammer: Actor; saw: Actor; can: Actor; prize: Map<Item, Actor>; ox: number; oy: number; oz: number; /** 앞 순간의 동작과 그 진행. */ ot: number; oact: string; stride: number; scrape: number; wade: number; rustle: number; beat: number; print: number; left: boolean; /** 들고 있거나 막 던진 것이 한 손에 드는 것인가. */ light: boolean; pending: { t: number; go: () => void } | null; tag: HTMLElement | null; wore: string }
export function makeHero(id: number, body: Actor): Hero {
  const h: Hero = { id, me: body, hammer: new Actor(), saw: new Actor(), can: new Actor(), prize: new Map(), ox: START.x, oy: 0, oz: START.z, ot: 0, oact: "", stride: 0, scrape: 0, wade: 0, rustle: 0, beat: 0, print: 0, left: false, light: false, pending: null, tag: null, wore: "" };
  body.hands = true;
  void h.hammer.wear(["hammer"]), void h.saw.wear(["handsaw"]), void h.can.wear(["can"]);
  for (const a of [h.hammer, h.saw, h.can]) (a.group.visible = false), scene.add(a.group);
  scene.add(body.group);
  return h;
}
export const myself = makeHero(1, me), others = new Map<number, Hero>();
export const fountain = town ? new Fountain() : null;
if (fountain) scene.add(fountain.group);
export const streetlamps = lands.map((l) => new Streetlamps(l.def));
export const pens = town ? new Pens(swingsOf()) : null;
if (pens) scene.add(pens.group);
for (const q of streetlamps) scene.add(q.group);
export let hero = myself;
/** 지금 다루는 사람을 바꾼다. acting은 몸은 그대로 두고 사람만 바꾼다. */
export const enact = (h: Hero): void => void ((hero = h), (me = h.me)), acting = (h: Hero): void => void (hero = h);
/** 통과 우물에 담긴 물. */
export const bowls = new Map<number, Water>(), wellWater = new Water(0.46, true, 9);
export const WELL = PLACES.find((q) => q.kind === "well"), pondView = POND && new PondView(POND);
if (WELL) wellWater.mesh.position.set(WELL.x, 0.62, WELL.z), scene.add(wellWater.mesh);
if (pondView) scene.add(pondView.mesh);
/** 불빛 둘. 가까운 큰불을 따라다닌다. 수를 바꾸면 재질을 다시 만들어야 하므로 늘 둘이다. */
export const FIRELIGHT = "#ff8a3a", lamps = [0, 1].map(() => {
  const l = new THREE.PointLight(FIRELIGHT, 0, 6.5, 1.4);
  scene.add(l);
  return l;
});
/** 문가의 등불. 어두워지면 켜진다. */
export const porch = new THREE.PointLight("#ffc878", 0, 10, 1.3);
porch.position.set(...MAP.porch);
scene.add(porch);
export const flames = new Flames();
scene.add(flames.group);

// ---- 카메라: 비스듬히 내려다본다. 화면 돌리기 키를 누른 채 마우스를 움직이면 돌고, 톡 치면 처음 각도로 돌아온다
const YAW = 0.6, PITCH = 0.76;
/** 지금 보는 각도. home이면 처음 각도로 돌아가는 중이다. 각도는 화면에만 쓰고 게임 셈에는 넣지 않는다. */
export const gaze = { yaw: YAW, pitch: PITCH, home: false };
/** 마우스가 움직인 만큼(픽셀) 화면을 돌린다. 하늘 끝이 보이거나 머리 위에서 뒤집히기 전에 멈춘다. */
export function turnView(dx: number, dy: number): void {
  (gaze.home = false), (gaze.yaw -= dx * 0.0055), (gaze.pitch = Math.max(0.52, Math.min(1.36, gaze.pitch + dy * 0.004)));
}
/** 처음 각도로. quick이면 바로, 아니면 가까운 쪽으로 부드럽게 돈다. */
export function homeView(quick = false): void {
  gaze.yaw = YAW + Math.atan2(Math.sin(gaze.yaw - YAW), Math.cos(gaze.yaw - YAW));
  quick ? ((gaze.yaw = YAW), (gaze.pitch = PITCH), (gaze.home = false)) : (gaze.home = true);
}
export const view = new THREE.Vector3(START.x, 0.7, START.z), hand = new THREE.Vector3();
export function look(dt: number, x: number, z: number, y = 0): void {
  const k = 1 - Math.exp(-dt * 7);
  view.x += (x - view.x) * k;
  view.z += (z - view.z) * k;
  // 뛰는 높이는 조금만 따라간다
  view.y += (0.7 + y * 0.45 - view.y) * k;
  now.shake *= Math.exp(-dt * 16);
  const s = options.shake ? Math.sin(performance.now() / 14) * now.shake : 0;
  if (gaze.home) {
    const q = 1 - Math.exp(-dt * 12);
    (gaze.yaw += (YAW - gaze.yaw) * q), (gaze.pitch += (PITCH - gaze.pitch) * q);
    if (Math.abs(gaze.yaw - YAW) + Math.abs(gaze.pitch - PITCH) < 0.002) homeView(true);
  }
  follow(view.x, view.z);
  const { yaw, pitch } = gaze;
  camera.position.set(view.x + Math.sin(yaw) * Math.cos(pitch) * now.dist + now.shakeX * s, view.y + Math.sin(pitch) * now.dist, view.z + Math.cos(yaw) * Math.cos(pitch) * now.dist + now.shakeZ * s);
  camera.lookAt(view.x + now.shakeX * s, view.y, view.z + now.shakeZ * s);
  // 처음 각도에서 벗어난 만큼 앞을 가린 나무를 뚫어 보인다
  camera.updateMatrixWorld();
  const off = Math.hypot(Math.sin((yaw - YAW) / 2) * 2, pitch - PITCH), p = hand.set(x, y + 0.75, z).applyMatrix4(camera.matrixWorldInverse);
  PEEK.value.set(p.x, p.y, p.z, Math.min(1, Math.max(0, off - 0.04) * 5));
}
export function size(): void {
  renderer.setPixelRatio(Math.min(devicePixelRatio, options.sharp));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = Math.max(1, innerWidth) / Math.max(1, innerHeight);
  // 세로로 들면 조금 물러나 좌우가 보이게 한다
  now.dist = camera.aspect < 1 ? 22 : 17;
  camera.updateProjectionMatrix();
  // 툴바와 시계, 안내, 메뉴도 큰 화면에서는 함께 커진다
  HUD.k = Math.max(1, Math.min(2.5, Math.floor(Math.min(innerWidth / 1280, innerHeight / 720) * 4) / 4));
  document.body.style.setProperty("--hud", String(HUD.k));
  // 보관 상자의 창은 조금 더 높다
  document.body.style.setProperty("--ui2", String(Math.max(1, Math.min(2.5, Math.floor(Math.min(innerWidth / 672, innerHeight / 572) * 4) / 4))));
  // 창(가방, 만들기, 인물, 불가)은 화면에 맞춰 키운다. 가방 창(640x520)이 들어가는 만큼, 0.25배씩
  document.body.style.setProperty("--ui", String(Math.max(1, Math.min(2.5, Math.floor(Math.min(innerWidth / 672, innerHeight / 536) * 4) / 4))));
}
addEventListener("resize", size);

export const controls = new Controls($("#view"), [...document.querySelectorAll<HTMLElement>("#skills button"), $("#power")]);
controls.onWake = () => sound.wake();
(controls.onGaze = turnView), (controls.onHome = () => homeView());
controls.drawing = () => world.now?.me.act === "draw";
controls.shield = () => !!world.now && guards(world.now.me);
export const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.7), spot = new THREE.Vector3();
export const world = { now: null as World | null }, stage = { blocks: [] as Block[] };

/** 화면의 방향을 세계의 방향으로. 화면의 위쪽이 카메라가 보는 쪽이다. */
export const toWorld = (x: number, y: number): [number, number] => [x * Math.cos(gaze.yaw) + y * Math.sin(gaze.yaw), -x * Math.sin(gaze.yaw) + y * Math.cos(gaze.yaw)];
/** 화면의 한 점이 가리키는 땅. up은 그 땅에서 얼마나 위를 보는가. */
export function ground(px: number, py: number, up: number): THREE.Vector3 | null {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera);
  floor.constant = -up;
  return ray.ray.intersectPlane(floor, spot);
}
/** 손으로 적은 이름을 글로만 보이게 한다. */
export const plainText = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const kg = (n: number) => `${Math.round(n * 10) / 10}kg`;
/** 받침에 맞춰 로나 으로, 와나 과를 붙인다. */
const tailOf = (t: string): number => (t.charCodeAt(t.length - 1) - 0xac00) % 28;
export const withRo = (t: string): string => t + (tailOf(t) % 28 === 0 || tailOf(t) === 8 ? "로" : "으로"), withWa = (t: string): string => t + (tailOf(t) ? "과" : "와");
/** 받침에 맞춰 을이나 를을 붙인다. */
export const withEul = (t: string): string => t + ((t.charCodeAt(t.length - 1) - 0xac00) % 28 ? "을" : "를");
export const at = new THREE.Vector3();

// ---- 외형. 무엇을 고르든 지금 든 연장을 든다
export const look0: Look = copyLook(PRESETS[0].look), doll = new Actor();

// ---- 설정과 조작을 화면에 옮긴다
export const keyOf = (a: keyof typeof options.bind) => keyName(options.bind[a].find((k) => !k.startsWith("Mouse")) ?? options.bind[a][0]);

export const NAMES: Record<Kind, string> = { fixture: "", slime: CREATURES.slime.name, goat: CREATURES.goat.name, sheep: CREATURES.sheep.name, chicken: CREATURES.chicken.name, crow: CREATURES.crow.name, gorani: CREATURES.gorani.name, boar: CREATURES.boar.name, bear: CREATURES.bear.name, dummy: "허수아비", grass: "풀", barrel: "통", water: "통", oil: "통", pail: "양동이", jar: "항아리", boulder: "바위", torch: "횃불", bench: "작업대", campfire: "모닥불", crate: "나무 상자", chest: "보관 상자", log: "통나무", saw: "톱질대", branch: "나뭇가지", stone: "돌", rock: "바위", bush: "덤불", sign: "팻말", mailbox: "우편함", bin: "출하 상자", giant: "큰 작물", bit: "", spark: "번개 수정", frost: "서리 수정" };
bag.tell = (t) => tell(t, world.now!);
controls.onSlot = (i) => bag.pick(i);
controls.onWheel = (by) => bag.pick(bag.at + by);
$("#menubtn").innerHTML = icon("menu", 2);
$("#menubtn").onclick = () => controls.onMenu();
$("#bagbtn").innerHTML = icon("bag", 2);
$("#bagbtn").onclick = () => (controls.drop(), bag.show(bag.open ? "" : "bag"));
$("#close").onclick = () => bag.show("");
bag.onPick = () => sound.lift();
export const beats = (perSecond: number): number => Math.floor(now.drawn[1] * perSecond) - Math.floor(now.drawn[0] * perSecond);
export const put = (el: HTMLElement, html: string) => el.dataset.now !== html && ((el.dataset.now = html), (el.innerHTML = html));
addEventListener("keydown", (e) => { if (!$("#letter").hidden && !e.repeat && options.bind.act.includes(e.code)) ($("#letter").hidden = true), e.stopImmediatePropagation(); }, true);
$("#letter").addEventListener("click", (e) => (e.target as HTMLElement).closest("button, .win") !== $("#letter .win") && ($("#letter").hidden = true));
