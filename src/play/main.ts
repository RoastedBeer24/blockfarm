// 첫 시험판: 농장을 걸어 다니며 구르고, 롱소드로 허수아비를 때린다.
import { maxHealth, maxStamina, plain, type Stat, SKILLS, MOST_STAT } from "../sim/growth";
import { sheet } from "./sheet";
import * as THREE from "three";
import { hidden, type Look, partsOf, PRESETS, SLOTS } from "../looks";
import { Actor, PUSHER, WIND } from "../render/actor";
import { MAP } from "../maps";
import { SURFACE } from "../sim/pond";
import { PondView } from "./pond";
import { Weather } from "./weather";
import { BARE, coatOf, EVER, refill, setFrost, setSeason, tread as snowStep, wipe } from "../render/season";
import { COLD, HOT, rangeOf, skyOf } from "../sim/climate";
import { dateName, dateOf, seasonOf, WEATHER, WINTER } from "../sim/season";
import { Farm, FIELD, FIXED, H, high, onPath, SOFT, W } from "../render/farm";
import { makeStage } from "../render/stage";
import { ALL, CROPS, type Crop, isCrop, type Item, ITEM } from "../sim/items";
import { isItem, JOBS, timing } from "../sim/jobs";
import { MAX_PLOTS } from "../sim/farm";
import { lastOf, toughOf } from "../sim/elements";
import { LAG, RUN } from "../sim/liquid";
import { CAN, DAY, LIQUIDS, POOL, POUR } from "../sim/stuff";
import { Felling } from "../render/felling";
import { Plants, SEAT, type Sprig, stageOf } from "../render/plants";
import { canLift, ABOUT, NATURE, throwFar } from "../sim/matter";
import { type Block, pushOut, RISE } from "../sim/shape";
import { type Body, type Deed, type Foe, type Input, isBrush, type Kind, KINDS, level, type Player, RULES, TICK, World, yawOf, IDLE } from "../sim/world";
import { type Fire, Flames, waver } from "./flames";
import { Fx } from "./fx";
import { Controls, type Grip } from "./input";
import { BagView, freshSlots, isTool, ROW, type Thing, WIELD } from "./bag";
import { Hint, tell } from "./hint";
import { Menu } from "./menu";
import { keyName, options } from "./options";
import { adopt, AUTO, autoOf, copyLook, type Kept, keep, peek } from "./saves";
import { packOf } from "../sim/craft";
import { inWood, type Wood } from "../sim/woods";
import { held as storedKinds } from "../sim/chest";
import { BookView } from "./book";
import { CalendarView, ripeOn } from "./calendar";
import { Guide, GUIDED, LETTER } from "./guide";
import { LANTERN, Works } from "./works";
import { isPipe } from "../sim/channel";
import { draft, heavyItem, sinks } from "../sim/soak";
import { clearFilms, drawFilms } from "../render/film";
import { fed } from "../sim/crops";
import { artAt, shielded, type ArtId, ARTS, type Fit, setOf } from "../sim/arts";
import { GearView } from "./gear";
import { CLASSES, NOBODY, perk, type Self, selfOf, settleSelf } from "../sim/calling";
import { isLit, kinOf, left as leftOf, type Power, POWERS } from "../sim/species";
import { RICH, spreads, stepOf } from "../sim/manure";
import { HAND, isTile, laysOut, tileItem } from "../sim/tiles";
import { Station } from "./station";
import { Workshop } from "./workshop";
import { BREEDS, SHIELD, standWith, TOOLS } from "../sim/weapons";
import { hexed, maxMana, napping } from "../sim/spells";
import { type Arrow, BOW, guards, pulled } from "../sim/archery";
import { DRAWN, SHIELDED } from "../art/model/human/rig";
import { Sky } from "./sky";
import { Sound } from "./sound";
import { about, donut, DONUT, HUD, dressUi, type Icon, icon, photoLater, usePhotos } from "./ui";
import { type Pose, shoot } from "../render/icons";
import { Booth, type Near, type Shot } from "./booth";
import { Net, windows } from "./net";
import { Pools } from "./pools";
import { TINT, Water } from "./water";
import "./play.css";

dressUi();
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const { renderer, scene, camera, follow, sun, hemi } = makeStage($("#view") as HTMLCanvasElement);
const farm = new Farm(true), plants = new Plants(MAX_PLOTS), works = new Works(), felling = new Felling(), pools = new Pools(0, undefined, MAP.pond?.rounds), above = new Pools(RISE, { w: W, h: H, at: (x, z) => high(x, z) > 0 }), fx = new Fx(), weather = new Weather(), sound = new Sound();
scene.add(farm.group, plants.group, works.group, felling.group, pools.mesh, above.mesh, fx.group, weather.group);
const sky = new Sky(scene, sun, hemi), bag = new BagView();
TINT.value = sky.tint.value;

const START = MAP.start, YARD = MAP.loose, ZONES = MAP.zones, SPRINGS = MAP.springs, PLACES = MAP.places, POND = MAP.pond;
/** 연못 바닥은 땅보다 낮다. 계산은 높이 0으로 하고, 그릴 때만 그만큼 내린다. */
const sinkAt = (x: number, z: number, y: number): number => {
  if (!POND || y >= 0.3) return 0;
  const bed = POND.bed(x, z), w = world.now;
  // 언 연못에서는 얼음 위에 선다
  return (w && w.ice > 0 && w.frozen(x, z) > 0.1 ? Math.min(bed, SURFACE) : bed) * (1 - y / 0.3);
};
let me = new Actor();
me.ghost = true;
scene.add(me.group);
interface Prop { actor: Actor; stand: THREE.Group; kind: Kind; turn: number }
const props: Prop[] = (Object.keys(YARD) as (keyof typeof YARD)[]).flatMap((kind) => YARD[kind].map(([, , turn]) => {
  const actor = new Actor(), stand = new THREE.Group();
  actor.group.rotation.y = turn;
  stand.add(actor.group);
  scene.add(stand);
  return { actor, stand, kind, turn };
}));
/** 만들어 놓은 것의 모습. 열쇠는 몸의 번호다. */
const builds = new Map<number, Prop>();
const MODEL: Partial<Record<Kind, string>> = { oil: "water", crate: "box" };
/** 만든 물건의 모습을 세우고, 없어진 것은 걷는다. */
function yard(w: World): void {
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
const VESSEL: Partial<Record<Kind, { lo: number; hi: number; r: number; neck?: [number, number] }>> = { pail: { lo: 0.08, hi: 0.35, r: 0.165 }, jar: { lo: 0.09, hi: 0.51, r: 0.182, neck: [0.38, 0.77] }, water: { lo: 0.09, hi: 0.93, r: 0.285, neck: [0.74, 0.92] }, oil: { lo: 0.09, hi: 0.93, r: 0.285, neck: [0.74, 0.92] } };
const filled = new Map<number, number>();
function bowl(id: number, kind: Kind, stand: THREE.Group): void {
  const b = new Water(VESSEL[kind]?.r ?? 0.262, true, id);
  stand.add(b.mesh);
  bowls.set(id, b);
}
const propOf = (id: number): Prop | undefined => props[id] ?? builds.get(id);
/** 떨어지거나 손에 들었을 때의 모델. 놓는 물건은 놓인 모습 그대로다. */
const OWN = new Set(["seedCarrot", "seedTomato", "seedCabbage", "seedSunflower"]);
/** 나무마다 모습이 따로 있는 물건. */
const GRAINED = new Set<Kind>(["log", "crate", "chest", "bench", "pail"]);
/** 땅에 있던 것은 옮긴 뒤에도 둘레와 같은 계절 빛깔을 띤다. */
const GROWN = new Set<Kind>(["branch", "stone", "rock", "bush", "sign", "mailbox", "bin"]);
/** 놓인 물건의 모델과 크기. */
const shapeOf = (b: Body): string => (b.kind === "bit" || b.kind === "giant" ? modelOf(b.form as Item) : b.form ?? standOf(b.kind, b.wood));
/** 큰 작물은 열매만 크게 키운다. 부딪히는 크기에 꼭 맞춘다. */
const scaleOf = (b: Body, actor: Actor): number => {
  if (b.kind !== "giant") return b.size ?? 1;
  const g = actor.girth();
  return g.x ? Math.min((b.r * 1.05) / Math.max(g.x, g.z), b.h / (g.y * 2)) : 1;
};
const standOf = (k: Kind, wood?: Wood): string => (MODEL[k] ?? k) + (wood && wood !== "oak" && GRAINED.has(k) ? `-${wood}` : "");
const modelOf = (k: Item): string => { const q = ITEM[k].place; return q ? standOf(q, ITEM[k].wood) : ITEM[k].base ? `loot-${ITEM[k].base}${ITEM[k].wood === "oak" ? "" : `-${ITEM[k].wood}`}` : ITEM[k].seed && !OWN.has(k) ? "loot-seed" : `loot-${k}`; };
/** 놓을 자리를 비쳐 보이는 것. */
const ghosts = new Map<Item, Actor>();
/** 슬라임 한 마리의 몸. 번갈아 쓴다. */
const gels = Array.from({ length: 5 }, () => {
  const actor = new Actor();
  actor.group.visible = false;
  scene.add(actor.group);
  return { actor, id: -1, sy: 1, vy: 0, size: 1, pop: 0, bar: null as HTMLElement | null };
});
const lootA = new Map<number, THREE.Object3D>(), lootOf: Record<string, Actor[]> = {};
/** 작물과 씨앗의 그림은 수백 가지라, 처음 보일 때 찍는다. */
const LATER = new Set<string>((Object.keys(CROPS) as Crop[]).flatMap((k) => [k, CROPS[k].seed]).filter((k) => !OWN.has(k) && !["carrot", "tomato", "cabbage", "sunflower", "apple"].includes(k)));
const queue: string[] = [], asked = new Set<string>();
let shooting = false;
photoLater([...LATER], (n) => void (asked.has(n) || (asked.add(n), queue.push(n))));
/** 밀린 그림을 한 번에 몇 장씩 찍는다. */
function develop(): void {
  if (shooting || !queue.length) return;
  shooting = true;
  const list = Object.fromEntries(queue.splice(0, 8).map((k) => { const s = ITEM[k as Item].seed; return [k, s ? { model: "loot-seed", on: `loot-${s}`, yaw: 0.35, pitch: 0.35 } : { model: `loot-${k}`, yaw: 0.35, pitch: 0.4 }]; }));
  void shoot(renderer, list).then(usePhotos, (err) => console.warn("아이콘", err)).then(() => (shooting = false));
}
/** 모델에서 찍을 아이콘. 물건은 떨어진 것과 같은 모델, 연장은 손에 드는 모델이다. */
const PHOTOS: Record<string, Pose> = {
  ...Object.fromEntries(ALL.filter((k) => !LATER.has(k)).map((k) => [k, { model: modelOf(k) }])),
  sunflower: { model: "loot-sunflower", yaw: 0.25, pitch: 0.1 }, roast: { model: "loot-roast", yaw: 0.6, pitch: 0.5 }, kebab: { model: "loot-kebab", yaw: 0.6, pitch: 0.15 }, kebabMush: { model: "loot-kebabMush", yaw: 0.6, pitch: 0.15 }, kebabFruit: { model: "loot-kebabFruit", yaw: 0.6, pitch: 0.15 }, stick: { model: "loot-stick", yaw: 0.4, pitch: 0.6 }, firewood: { model: "loot-firewood", yaw: 0.5, pitch: 0.4 }, carrot: { model: "loot-carrot", pitch: 0.25 },
  sword: { model: "held-sword", long: true }, axe: { model: "held-axe", long: true }, greataxe: { model: "held-greataxe", long: true }, mace: { model: "held-mace", long: true }, ...Object.fromEntries(["wand", "oak", "seal", "orb", "harp"].map((k) => [k, { model: `held-${k}`, long: true }])), tome: { model: "held-tome", yaw: 1.57, pitch: 0 }, dagger: { model: "held-dagger", long: true }, rapier: { model: "held-rapier", long: true }, staff: { model: "held-staff", long: true }, bow: { model: "held-bow", long: true }, arrow: { model: "loot-arrow", yaw: 0.5, pitch: 0.7 }, pick: { model: "held-pick", long: true }, sickle: { model: "held-sickle", long: true }, hoe: { model: "held-hoe", long: true }, can: { model: "can", yaw: 2.2, pitch: 0.35 },
};
/**
 * 사람 하나의 모습: 몸과 손에 드는 것들, 앞 순간의 자리. 그리는 함수들은 지금 그리는 사람(hero)의 것을 쓴다.
 * 손에 드는 것은 처음 들 때 만든다.
 */
interface Hero { id: number; me: Actor; hammer: Actor; saw: Actor; can: Actor; prize: Map<Item, Actor>; ox: number; oy: number; oz: number; /** 앞 순간의 동작과 그 진행. */ ot: number; oact: string; stride: number; scrape: number; wade: number; rustle: number; beat: number; print: number; left: boolean; /** 들고 있거나 막 던진 것이 한 손에 드는 것인가. */ light: boolean; pending: { t: number; go: () => void } | null; tag: HTMLElement | null; wore: string }
function makeHero(id: number, body: Actor): Hero {
  const h: Hero = { id, me: body, hammer: new Actor(), saw: new Actor(), can: new Actor(), prize: new Map(), ox: START.x, oy: 0, oz: START.z, ot: 0, oact: "", stride: 0, scrape: 0, wade: 0, rustle: 0, beat: 0, print: 0, left: false, light: false, pending: null, tag: null, wore: "" };
  body.hands = true;
  void h.hammer.wear(["hammer"]), void h.saw.wear(["handsaw"]), void h.can.wear(["can"]);
  for (const a of [h.hammer, h.saw, h.can]) (a.group.visible = false), scene.add(a.group);
  scene.add(body.group);
  return h;
}
const prizeOf = (k: Item): Actor => {
  let a = hero.prize.get(k);
  if (!a) hero.prize.set(k, (a = new Actor())), void a.wear([modelOf(k)]), scene.add(a.group);
  return a;
};
const myself = makeHero(1, me), others = new Map<number, Hero>();
let hero = myself;
/** 통과 우물에 담긴 물. */
const bowls = new Map<number, Water>(), wellWater = new Water(0.46, true, 9);
const WELL = PLACES.find((q) => q.kind === "well"), pondView = POND && new PondView(POND);
if (WELL) wellWater.mesh.position.set(WELL.x, 0.62, WELL.z), scene.add(wellWater.mesh);
if (pondView) scene.add(pondView.mesh);
/** 불빛 둘. 가까운 큰불을 따라다닌다. 수를 바꾸면 재질을 다시 만들어야 하므로 늘 둘이다. */
const FIRELIGHT = "#ff8a3a", lamps = [0, 1].map(() => {
  const l = new THREE.PointLight(FIRELIGHT, 0, 6.5, 1.4);
  scene.add(l);
  return l;
});
/** 문가의 등불. 어두워지면 켜진다. */
const porch = new THREE.PointLight("#ffc878", 0, 10, 1.3);
porch.position.set(...MAP.porch);
scene.add(porch);
const flames = new Flames();
scene.add(flames.group);

// ---- 카메라: 비스듬히 내려다보는 고정 시점
const YAW = 0.6, PITCH = 0.76, view = new THREE.Vector3(START.x, 0.7, START.z), hand = new THREE.Vector3();
let dist = 17, shake = 0, shakeX = 0, shakeZ = 0;
function look(dt: number, x: number, z: number, y = 0): void {
  const k = 1 - Math.exp(-dt * 7);
  view.x += (x - view.x) * k;
  view.z += (z - view.z) * k;
  // 뛰는 높이는 조금만 따라간다
  view.y += (0.7 + y * 0.45 - view.y) * k;
  shake *= Math.exp(-dt * 16);
  const s = options.shake ? Math.sin(performance.now() / 14) * shake : 0;
  follow(view.x, view.z);
  camera.position.set(view.x + Math.sin(YAW) * Math.cos(PITCH) * dist + shakeX * s, view.y + Math.sin(PITCH) * dist, view.z + Math.cos(YAW) * Math.cos(PITCH) * dist + shakeZ * s);
  camera.lookAt(view.x + shakeX * s, view.y, view.z + shakeZ * s);
}
function size(): void {
  renderer.setPixelRatio(Math.min(devicePixelRatio, options.sharp));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = Math.max(1, innerWidth) / Math.max(1, innerHeight);
  // 세로로 들면 조금 물러나 좌우가 보이게 한다
  dist = camera.aspect < 1 ? 22 : 17;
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

const controls = new Controls($("#view"), [...document.querySelectorAll<HTMLElement>("#skills button"), $("#power")]);
controls.onWake = () => sound.wake();
controls.idle = () => paused();
controls.drawing = () => world.now?.me.act === "draw";
controls.shield = () => !!world.now && guards(world.now.me);
controls.onMenu = () => (!$("#letter").hidden ? ($("#letter").hidden = true) : shop.at && shop.at !== "hand" ? shop.show(null) : station.at ? station.show(null) : bag.open ? bag.show("") : night ? endNight() : front.open ? front.back() : (controls.drop(), front.go("pause", false)));
controls.onTurn = (by) => {
  // 겹쳐 있을 때 휠로 대상을 바꾼다
  const all = world.now!.targets(world.now!.me), i = Math.max(0, all.findIndex((q) => q.key === ringMark));
  if (all.length > 1) (ringMark = all[(i + by + all.length) % all.length].key), sound.lift();
};
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.7), spot = new THREE.Vector3();
const world = { now: null as World | null }, stage = { blocks: [] as Block[] };

/** 화면의 방향을 세계의 방향으로. 화면의 위쪽이 카메라가 보는 쪽이다. */
const toWorld = (x: number, y: number): [number, number] => [x * Math.cos(YAW) + y * Math.sin(YAW), -x * Math.sin(YAW) + y * Math.cos(YAW)];
/** 화면의 한 점이 가리키는 땅. up은 그 땅에서 얼마나 위를 보는가. */
function ground(px: number, py: number, up: number): THREE.Vector3 | null {
  ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera);
  floor.constant = -up;
  return ray.ray.intersectPlane(floor, spot);
}

// ---- 상호작용: 누른 채 끌어 고른다. 톡 누르면 지금 가장 알맞은 것을 한다
interface Option { deed: Deed; name: string; note: string; ok: boolean; target: Body | null }
/** 이만큼 누르고 있으면 고르는 판이 뜬다. 끌지 않고 이 안에 떼면 톡 누른 것이다. */
const TAP = 0.17, QUICK = 0.36, PULL = 26;
const tapped = (g: Grip) => g.held < QUICK && Math.hypot(g.dx, g.dy) < 14;
/** 이어서 검을 달군다. 움직이거나 다른 것을 하면 그친다. */
let stoke = false;
/** 누르고 있던 것과 새로 누른 것을 가린다. 출하하거나 살 것. */
/** 칸에 맞춰 놓으려고 누른 자리. */
let lining: [number, number] | null = null;
let fits: Fit[] = [];
let usedLast = false, sales: NonNullable<Input["trade"]>[] = [], raising: Stat | null = null;
/** 창에서 고른 일. 고르는 판에서 휠로 고른 대상. 마우스가 가리킨 땅과 방향. */
let order: { deed: Deed; item: Item; mark: string } | null = null, ringMark: string | null = null, pointAt: [number, number] | null = null, aimYaw: number | null = null;
/** 겨눈 자리: 방향과 거리. */
let aiming: { yaw: number; far: number; pour: boolean } | null = null;
/** 손으로 적은 이름을 글로만 보이게 한다. */
const plainText = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const kg = (n: number) => `${Math.round(n * 10) / 10}kg`;
const EMPTY = { soil: "빈 밭", paddy: "빈 논", shore: "빈 물가 밭", log: "빈 버섯 재배목", tree: "빈 나무 자리", pot: "빈 화분" } as const;
function nameOf(b: Body): string {
  if (b.stump) return b.burnt ? "불탄 그루터기" : "나무 그루터기";
  if (b.burnt) return "불탄 나무";
  if (b.foe?.soak && b.foe.full > 0.15) return `${LIQUIDS[b.foe.soak].into.name} 슬라임`;
  if (b.kind === "jar") return b.fill!.kg > 0.5 ? `${LIQUIDS[b.fill!.liquid].name} 항아리` : "항아리";
  if (b.fill) return b.kind === "pail" ? `${b.fill.kg > 0.5 ? LIQUIDS[b.fill.liquid].name + " 든 " : "빈 "}양동이` : b.fill.kg > 0.5 ? `${LIQUIDS[b.fill.liquid].name}통` : "빈 통";
  if (b.fix && isCrop(b.fix.name)) return b.gone > 0 ? EMPTY[b.bed ?? "soil"] : ITEM[CROPS[b.fix.name].item].name;
  if (isTile(b)) return ITEM[tileItem(b)].name;
  return b.fix ? FIXED[b.fix.name].name : b.kind === "bit" ? ITEM[b.form as Item].name : b.kind === "giant" ? `큰 ${ITEM[b.form as Item].name}` : b.wood ? ITEM[packOf(b)!].name : NAMES[b.kind];
}
/** 받침에 맞춰 을이나 를을 붙인다. */
const withEul = (t: string): string => t + ((t.charCodeAt(t.length - 1) - 0xac00) % 28 ? "을" : "를");
/** 지금 고른 대상으로 할 수 있는 일. 맨 위에서 시계 방향으로 놓인다. */
function options0(w: World): Option[] {
  const { list, target } = w.offers(w.me, undefined, ringMark);
  return list.map((o) => {
    const b = o.target, name = o.deed === "swing" ? (b?.fix?.name === "sluice" ? (b.open ? "마개 닫기" : "마개 열기") : b?.open ? "문 닫기" : "문 열기") : o.deed === "chop" && b?.mat !== "tree" ? "부수기" : o.deed === "chop" && b?.stump ? "그루터기 제거" : o.deed === "light" && b && b.state.burn > 0 ? "횃불에 불 옮기기" : o.deed === "water" && b && !(b.fix && isCrop(b.fix.name)) ? (b.fill ? "물 붓기" : "물 뿌리기") : JOBS[o.deed].name;
    return { deed: o.deed, name, note: o.ok ? "" : o.note, ok: o.ok, target: b ?? target };
  });
}
/** 물을 줄 날이 며칠 남았는가. 거름까지 셈한다. */
function daysLeft(b: Body): number {
  const c = CROPS[b.fix!.name as Crop];
  let g = b.grown ?? 1, n = 0;
  while (g < 1 - 1e-6 && n < 99) (g += stepOf(c, g, b.rich)), n++;
  return n;
}
/** 철이 아니라 쉬는 과일나무. */
const w0 = (): World => world.now!;
const resting = (b: Body): string => { const d = ripeOn(w0(), b); return d ? `지금은 철이 아니다. 물을 주면 ${d - w0().day}일 뒤에 열린다` : "지금은 철이 아니다"; };
/** 살펴본 것을 말로 옮긴다: 첫 줄은 이름, 나머지는 알아본 것. */
function describe(b: Body): string[] {
  const s = b.state, out = [`${nameOf(b)}${b.fixed ? "" : ` ${kg(b.mass)}`}`];
  if (b.foe?.soak && b.foe.full > 0.15) out.push(LIQUIDS[b.foe.soak].into.about);
  else out.push(ABOUT[b.mat]);
  if (b.gem) out[1] = b.gem === "spark" ? "치면 번개가 튄다. 물을 타고 번지니 젖은 몸으로 가까이 서면 위험하다" : "치면 냉기가 퍼져 불을 끄고 물을 얼린다";
  if (b.store) out.push(storedKinds(b) ? `${storedKinds(b)}가지가 들어 있다` : "비어 있다");
  if ((s.ice ?? 0) > 0) out.push("얼어 있다. 타격에 약하다");
  if (b.fill?.liquid === "oil" && b.fill.kg > 1) out.push("불이 붙으면 터진다");
  if (b.kind === "campfire" || b.kind === "torch") out[1] = s.burn > 0 ? `${about(s.burn)}쯤 더 탄다` : (b.fuel ?? 0) > 0 ? `꺼져 있다. 부싯돌이나 다른 불로 붙인다. ${Math.max(1, Math.round(b.fuel! / 60))}분쯤 탄다` : "땔감이 다 탔다";
  else if (s.burn > 0) out.push("타고 있다");
  if (s.wet > 0 && !b.foe) out.push("젖어 있어 불이 붙지 않는다");
  if ((s.oil ?? 0) > 0 && !b.foe) out.push("기름이 묻어 불이 쉽게 붙는다");
  if (b.dead) out.push("시들었다. 낫으로 치운다");
  else if (b.fix && isCrop(b.fix.name) && (b.grown ?? 1) < 1) out.push(!w0().grows(b.fix.name) && b.bed !== "pot" ? resting(b) : fed(b.bed) ? `${daysLeft(b)}일 더 자라야 한다` : `물 준 날로 ${daysLeft(b)}일 더 자라야 한다. 땅이 ${b.moist ? "젖어 있다" : "말라 있다"}`);
  const tool = b.mat === "tree" ? "도끼" : b.mat === "stone" && !b.gem ? "곡괭이" : b.fix && isBrush(b.fix.name) ? "낫" : "";
  if (b.stump) out[1] = b.burnt ? "숯이 된 그루터기. 제거하면 숯이 조금 나온다" : "그대로 두면 다시 자란다. 제거하면 자리가 빈다";
  else if (b.burnt) out[1] = "다 타서 숯이 되었다. 베면 숯이 나온다";
  if (b.rich) out.push(RICH[b.rich]);
  if (b.brew) { const q = world.now!.binOf(b); out.push(!q.all ? "비어 있다" : [q.done ? `다 된 퇴비 ${q.done}개` : "", q.all > q.done ? `${q.all - q.done}개가 퇴비가 되는 중이다. ${q.next}일 뒤에 나온다` : ""].filter(Boolean).join(". ")); }
  if (isPipe(b)) out.push(b.fill!.kg > 0.05 ? `${LIQUIDS[b.fill!.liquid].name} ${b.fill!.kg.toFixed(1)}kg` : "비어 있다");
  if (isTile(b)) out.push(`${keyOf("grab")} 키로 뽑아서 가방에 넣는다`);
  else if (tool) out.push(`${withEul(tool)} 들면 이어서 ${b.mat === "tree" ? "벨" : b.mat === "stone" ? "캘" : "베어 낼"} 수 있다`);
  if (b.hp < 1e6 && b.left < b.hp * 0.6 && !b.foe) out.push("금이 갔다");
  return out;
}
/** 집중해서 가리킨 것. 표시할 자리와 말. */
let focused: { x: number; y: number; z: number; r: number } | null = null;
const seg = new THREE.Vector3(), foot = new THREE.Vector3();
/** 눈에서 뻗은 줄이 세워 둔 기둥(x, z, 밑 y, 키 h)에 얼마나 가까이 지나는가. [떨어진 거리, 눈에서의 거리]. */
function past(x: number, z: number, y: number, h: number): [number, number] {
  const o = ray.ray.origin, d = ray.ray.direction;
  foot.set(x, y, z), seg.set(x, y + h, z);
  const near = new THREE.Vector3(), on = new THREE.Vector3(), gap = Math.sqrt(ray.ray.distanceSqToSegment(foot, seg, near, on));
  return [gap, near.sub(o).dot(d)];
}
/** 집중: 누르고 있는 동안 마우스를 올린 것이 무엇인지 그 곁에 띄운다. */
function focus(w: World): void {
  const tip = $("#tip"), at0 = controls.focusing && !paused() ? controls.mouse : null;
  document.body.classList.toggle("focusing", controls.focusing && !paused());
  focused = null;
  tip.hidden = true;
  if (!at0) return;
  ray.setFromCamera(new THREE.Vector2((at0.x / innerWidth) * 2 - 1, 1 - (at0.y / innerHeight) * 2), camera);
  type Sight = { d: number; b: Body | null; lines: string[]; spot: { x: number; y: number; z: number; r: number } };
  let best = null as Sight | null;
  const see = (x: number, z: number, y: number, h: number, r: number, b: Body | null, lines: () => string[]) => {
    const [gap, d] = past(x, z, y, h);
    if (gap < r && (!best || d < best.d)) best = { d, b, lines: lines(), spot: { x, y, z, r: Math.min(2.2, Math.max(0.34, r + 0.1)) } };
  };
  const p = w.me, far = (x: number, z: number) => Math.hypot(x - view.x, z - view.z) > 15;
  for (const b of w.bodies) {
    if (b.kind === "grass" || far(b.x, b.z) || (b.gone > 0 && !w.plots.includes(b)) || b.by) continue;
    const plot = !!b.fix && isCrop(b.fix.name), tree = b.mat === "tree";
    see(b.x, b.z, b.y, plot && b.gone > 0 ? 0.05 : tree ? 3.4 : b.h * (plot ? 0.4 + 0.6 * (b.grown ?? 1) : 1), plot ? 0.45 : tree ? 0.8 : b.r + 0.1, b, () => (plot && b.gone > 0 ? [EMPTY[b.bed ?? "soil"], ...(fed(b.bed) ? ["물을 주지 않아도 된다"] : [b.moist ? "젖어 있다" : "말라 있다"]), ...(b.rich ? [RICH[b.rich]] : []), "씨앗을 들고 가리키면 심는다"] : describe(b)));
  }
  for (const l of w.loot) if (l.t < 1e8 && !far(l.x, l.z)) see(l.x, l.z, l.y, 0.4, 0.35, null, () => [ITEM[l.kind].name, ITEM[l.kind].about, "가까이 가면 줍는다"]);
  for (const q of w.places) if (q.kind === "well") see(q.x, q.z, 0, 1.6, q.r + 0.1, null, () => ["우물", "물뿌리개를 채우고, 그릇으로 뜨고, 씻을 수 있다"]);
  see(p.x, p.z, p.y, 1.7, 0.4, null, () => [plainText(host.name) || "나", `체력 ${Math.ceil(p.health)}/${maxHealth(p)}`, ...(p.hold >= 0 ? [`${withEul(nameOf(w.bodies[p.hold]))} 들고 있다`] : []), ...(p.state.wet > 0 ? ["젖어 있다"] : []), ...(w.seasons ? [`서 있는 곳은 ${Math.round(p.feels)}도${p.cold >= 0.5 ? ". 몸이 얼어 스태미나가 느리게 찬다" : p.sweat ? ". 더워서 스태미나가 느리게 찬다" : p.snug > 0 ? ". 몸이 따뜻하다" : ""}`] : []), ...((p.state.oil ?? 0) > 0 ? ["기름이 묻었다"] : [])]);
  if (!best) {
    // 아무것도 없으면 바닥의 액체를 본다
    const up = ground(at0.x, at0.y, RISE)?.clone(), top = !!up && high(up.x, up.z) > 0, g = top ? up! : ground(at0.x, at0.y, 0), q = g && w.puddles.find((k) => level(k, top ? RISE : 0) && Math.hypot(k.x - g.x, k.z - g.z) < k.r);
    if (q) {
      const oil = q.liquid === "oil", name = oil ? "기름" : (q.ice ?? 0) > 0 ? "얼음" : "물";
      best = { d: 0, b: null, lines: [q.pond ? "연못" : q.spring ? `${name} 샘` : `고인 ${name}`, (q.burn ?? 0) > 0 ? "불타고 있다" : oil ? "미끄럽고 불이 잘 붙는다. 물과 섞이지 않는다" : (q.ice ?? 0) > 0 ? "물이 얼었다" : "불을 끄고 번개를 옮긴다", q.spring ? "마르지 않는다" : oil ? `${about(q.t)}쯤 뒤에 땅에 스민다` : w.fate(q)], spot: { x: g!.x, y: q.y ?? 0, z: g!.z, r: 0.3 } };
    }
  }
  if (!best) return;
  const { lines, spot: s0 } = best;
  focused = s0;
  put(tip, `<b>${lines[0]}</b>${lines.slice(1).map((t) => `<div>${t}</div>`).join("")}`);
  tip.hidden = false;
  const W0 = tip.offsetWidth * HUD.k, H0 = tip.offsetHeight * HUD.k;
  tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - W0 - 8, at0.x + 20))}px, ${Math.max(8, Math.min(innerHeight - H0 - 8, at0.y + 18))}px) scale(${HUD.k})`;
}
/** 판의 가운데: 대상을 둘러싸 구멍으로 보이게 한다. 화면 밖으로는 나가지 않는다. */
function ringAt(w: World): [number, number] {
  const p = w.me, f = w.offers(p, undefined, ringMark), q = f.spot && f.spot.r < 1.5 ? f.spot : { x: p.x, z: p.z }, m = (DONUT.size + 6) * HUD.k, fit = (v: number, max: number) => (max < m * 2 ? max / 2 : Math.max(m, Math.min(max - m, v)));
  at.set(q.x, (f.target?.y ?? 0) + Math.min(0.5, (f.target?.h ?? 1) / 2), q.z).project(camera);
  return [fit(((at.x + 1) / 2) * innerWidth, innerWidth), fit(((1 - at.y) / 2) * innerHeight, innerHeight)];
}
/** 가리킨 조각. 거의 움직이지 않았으면 아직 고르지 않은 것이다. */
function chosen(w: World, o: Option[], g: Grip): Option | null {
  const [cx, cy] = ringAt(w), x = g.x + g.dx - cx, y = g.y + g.dy - cy;
  if (Math.hypot(g.dx, g.dy) < 10 || Math.hypot(x, y) < PULL) return null;
  const step = (Math.PI * 2) / o.length;
  return o[Math.floor(((Math.atan2(x, -y) + Math.PI * 2 + step / 2) % (Math.PI * 2)) / step) % o.length];
}
/** 톡 눌렀을 때 하는 일. */
const usual = (o: Option[]): Option | null => o.find((q) => q.ok && q.deed !== "stoke") ?? o[0] ?? null;
/** 끼얹을 수 있는 거리. */
const SPLASH = 2.4;
/** 던질 자리. 가리킨 땅이다. 제자리로 되돌리면 던지지 않는다. */
function target(w: World, g: Grip): { yaw: number; far: number; pour: boolean } | null {
  // 들기 단추로는 통째로 던지고, 상호작용 단추로는 담긴 것을 끼얹는다
  const p = w.me, b = w.bodies[p.hold], max = g.lift ? throwFar(p.stats.str * perk(p, "fling"), b.mass) : SPLASH;
  if (!g.lift && (b.fill?.kg ?? 0) <= 0.5) return null;
  const made = (yaw: number, far: number) => ({ yaw, far, pour: !g.lift });
  const q = ground(g.x + g.dx, g.y + g.dy, p.y), d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 0;
  return q && d > (g.lift ? 0.55 : 0.25) ? made(yawOf(q.x - p.x, q.z - p.z), Math.min(max, d)) : null;
}

/** 몸의 불을 끌 물을 들고 있는가. */
const douse = (w: World): boolean => { const f = w.me.hold >= 0 ? w.bodies[w.me.hold].fill : undefined; return w.me.state.burn > 0 && !(w.me.hold >= 0 && w.bodies[w.me.hold].state.ice! > 0) && f?.liquid === "water" && f.kg > 0.5; };
function read(w: World): Input {
  const p = w.me;
  if (paused()) {
    // 함께할 때는 창을 열어도 세상이 멈추지 않는다. 그동안 나는 가만히 서 있는다
    const t = bag.now, still: Input = { ...IDLE, halt: true, item: t && !isTool(t) ? t : t === "can" || !t ? t ?? "bare" : null, trade: sales.shift() ?? null, craft: making, raise: raising, fit: fits.shift() ?? null };
    (making = null), (raising = null);
    return still;
  }
  const c = controls.read(), [mx, mz] = toWorld(c.x, c.y);
  const out: Input = { mx, mz, run: c.run, use: c.use, roll: c.roll, jump: c.jump, shove: false, grab: false, heat: false, skill: c.skill, high: c.high, ...(c.halt && { halt: true }), deed: null, pour: false, swap: 0, eat: c.eat, item: null, mark: null, at: null, wield: null, trade: null, face: null, aim: null, far: null };
  const at = (x: number, y: number) => {
    const q = ground(x, y, 0.7);
    if (q && Math.hypot(q.x - p.x, q.z - p.z) > 0.2) (out.aim = yawOf(q.x - p.x, q.z - p.z)), (out.far = Math.hypot(q.x - p.x, q.z - p.z));
  };
  if (controls.mouse) at(controls.mouse.x, controls.mouse.y);
  const g0 = controls.mouse ? ground(controls.mouse.x, controls.mouse.y, p.y) : null;
  (pointAt = g0 ? [g0.x, g0.z] : null), (aimYaw = out.aim);

  // 툴바에서 고른 것으로 왼쪽 클릭이 하는 일이 달라진다
  const thing = bag.now, fresh = c.use && !usedLast;
  usedLast = c.use;
  const tool = thing ? WIELD[thing] : undefined;
  if (thing && !isTool(thing)) out.item = thing;
  else if (thing === "can" || !thing) out.item = thing ?? "bare";
  // 스킬을 겨누는 동안 그쪽을 본다
  const armedNow = tool !== undefined && !!TOOLS[tool].arm;
  if (controls.ready >= 0 && armedNow && p.hold < 0 && (controls.ready === 3 || artAt(p, controls.ready))) out.face = out.aim;
  // 밀치기: 누르고 있으면 밀려날 자리를 보이고, 떼면 민다
  if (c.shove && p.hold < 0) (out.shove = true), (out.aim = shoveYaw(w));
  if (controls.guarding) out.guard = true;
  else if (controls.shoving && p.hold < 0) out.face = shoveYaw(w);
  // 종족의 힘은 무엇을 들고 있든 쓴다. 누르는 동안 닿는 자리를 보이고, 떼면 나간다
  if (c.skill === 3) (out.power = p.hold < 0), (c.skill = out.skill = -1);
  if (controls.ready === 3) kinOf(p)?.power && p.hold < 0 ? (out.face = out.aim) : (controls.ready = -1);
  // 스킬이 있는 무기를 들지 않았으면 스킬 키는 아무 일도 하지 않는다
  if (!armedNow || p.hold >= 0) (out.skill = c.skill = -1), controls.ready >= 0 && controls.ready < 3 && (controls.ready = -1);
  if (tool !== undefined) out.wield = tool;
  // 곡괭이로 밭을 가리키면 그 칸을 갈아엎는다
  const dig = thing === "pick" && p.hold < 0 && !p.chore ? razed(w) : null;
  if (dig && c.use) {
    out.use = false;
    if (fresh && p.act === "none") (out.deed = "raze"), (out.at = dig);
  }
  // 낫으로 다 자란 작물을 가리키면 휘두르지 않고 거둔다. 누르고 있으면 가리키는 대로 이어서 거둔다
  const ripe = thing === "sickle" && p.hold < 0 && !p.chore && pointAt ? w.plotAt(...pointAt) : null;
  if (c.use && ripe && ripe.gone <= 0 && (ripe.grown ?? 1) >= 1 && Math.hypot(ripe.x - p.x, ripe.z - p.z) < 1.35) {
    out.use = false;
    if (p.act === "none") (out.deed = "harvest"), (out.mark = `b${ripe.id}`);
  }
  if (tool === undefined || thing === "hoe") {
    if (p.hold < 0 && !p.chore) {
      out.use = false;
      out.skill = -1;
      // 손에 든 물건이 하는 일은 표에서 온다
      const def = thing && !isTool(thing) ? ITEM[thing] : null, deed = thing === "can" ? "water" : thing === "hoe" ? "till" : def?.seed || def?.bed ? "plant" : def?.place ? "place" : thing === "flint" ? "light" : def?.fuel && (!def.tile || thing === "straw") && w.offers(p, "stoke").list.some((q) => q.deed === "stoke") ? "stoke" : null;
      if (c.use && p.act === "none") {
        out.at = pointAt;
        const cell = deed === "plant" && pointAt ? w.canSet(thing as Item, ...w.ahead(p, pointAt)) : null, o = deed && w.offers(p, deed, null, pointAt).list.find((q) => q.deed === deed);
        // 가리킨 곳에 할 수 있으면 하고, 못 하면 처음 누를 때 한 번 까닭을 말한다
        // 누른 채로는 새 땅만 간다. 간 밭을 도로 메우는 것은 새로 눌렀을 때만 한다
        const ok = deed === "till" && !fresh && w.plotAt(...w.ahead(p, pointAt)) ? false : deed === "water" ? p.can > 0 && (!!pointAt || !!o) : cell ? cell.ok : !!o?.ok;
        // 그릇을 고르고 뜰 수 있는 것을 가리키면 놓지 않고 뜬다
        const dip = deed === "place" && w.canDraw(p) && w.offers(p, "draw").spot;
        if (dip && pointAt && Math.hypot(pointAt[0] - dip.x, pointAt[1] - dip.z) < dip.r + 0.35) fresh && (out.deed = "draw");
        else if (deed === "place" || deed === "light") fresh && (out.deed = deed);
        else if (ok) out.deed = deed;
        else if (fresh && def?.food) p.health < maxHealth(p) ? (out.eat = thing as Item) : say("체력이 이미 가득하다");
        else if (fresh && deed) say(deed === "water" ? (p.can > 0 ? "물을 줄 대상 앞에서 쓴다" : w.ice > 0 && POND ? "물뿌리개가 비었다. 곡괭이로 연못의 얼음을 깨고 채운다" : `물뿌리개가 비었다. ${POND ? "연못" : "우물이나 샘"}에서 채운다`) : deed === "till" ? "여기는 밭으로 만들 수 없다" : deed === "plant" ? cell?.note || "심을 자리를 가리킨다" : "모닥불 근처에서 쓴다");
        else if (fresh && thing === "straw") !(pointAt && w.plotAt(...pointAt)) && say("밭에 깔거나 모닥불에 넣는다");
        else if (fresh && def?.fuel && !def.tile) say("모닥불 근처에서 쓴다");
      }
    }
  }
  // 칸에 맞춰 놓는 것: 누른 자리에서 뗀 자리까지 한 줄로 놓는다
  // 짚은 밭을 가리킬 때만 깐다. 다른 데서는 땔감이다
  const kit0 = p.hold < 0 && !p.chore ? w.layable(p) ?? (thing && !isTool(thing) && laysOut(thing) && p.bag[thing] > 0 ? thing : null) : null, kit = kit0 === "straw" && !lining && !(pointAt && w.plotAt(...pointAt)) ? null : kit0;
  if (!kit) lining = null;
  else if (fresh && pointAt) Math.hypot(pointAt[0] - p.x, pointAt[1] - p.z) <= HAND ? (lining = pointAt) : say("너무 멀다");
  else if (lining && !c.use) (out.deed = "lay"), (out.item = kit), (out.at = lining), (out.to = pointAt ?? lining), (out.turn = spin), (lining = null);
  if (order) (out.deed = order.deed), (out.item = order.item), (out.mark = order.mark), (order = null);
  if (out.deed === "place") (out.turn = spin), (out.at = laid(w) ?? out.at);
  if (making) (out.craft = making), (making = null);
  if (sales.length) out.trade = sales.shift()!;
  if (fits.length) out.fit = fits.shift()!;

  const grip = controls.grip, held = p.hold >= 0;
  if (p.tow && grip?.lift) controls.cancel(), (out.grab = true);
  else if (!held && grip?.lift) {
    // 들기는 누르는 순간 한다. 이어서 누르고 있어도 바로 던지려 들지 않는다
    controls.cancel();
    const slick = w.solid.find((b) => b.slips && b.gone <= 0 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 1);
    (w.nearest(p) || palm(w) || w.players.some((q) => q !== p && q.down && Math.hypot(q.x - p.x, q.z - p.z) < 1.3)) ? (out.grab = true) : say(slick ? "미끄러워서 잡히지 않는다" : "들 만한 것이 앞에 없다");
  }
  aiming = held && grip && (grip.held > TAP || Math.hypot(grip.dx, grip.dy) > 14) ? target(w, grip) : null;
  if (aiming) out.face = aiming.yaw;
  if (grip && c.roll) controls.cancel();
  // 두 손에 든 동안 왼쪽 클릭은 든 것으로 내려치기다. 던지기는 들기 단추, 끼얹기는 상호작용이다
  if (held) (out.shove = fresh && c.use), (out.use = false);
  const done = controls.taken();
  if (done && held) {
    const t = tapped(done) ? null : target(w, done);
    if (t) (out.use = true), (out.aim = t.yaw), (out.far = t.far), (out.pour = t.pour);
    else if (tapped(done)) {
      // 가리킨 자리에 놓는다
      if (done.lift) (out.grab = true), (out.at = laid(w));
      // 몸에 불이 붙었으면 든 물을 바로 제게 붓는다
      else if (douse(w)) (out.use = out.pour = true), (out.aim = p.yaw), (out.far = 0.3);
      else if (w.canDraw(p)) out.deed = "draw";
      else if (w.packable(w.bodies[p.hold]) === "") out.deed = "stow";
      else say(`${(w.bodies[p.hold].fill?.kg ?? 0) > 0.5 ? "누른 채 끌면 붓는다. " : ""}내려놓기는 ${keyOf("grab")}`);
    }
  } else if (done && !done.lift) {
    const o = options0(w), pick = !o.length ? null : tapped(done) ? usual(o) : chosen(w, o, done), uses = o.filter((q) => JOBS[q.deed].uses).map((q) => q.deed), b = pick?.target;
    out.mark = ringMark;
    if (!o.length) say("여기서 할 일이 없다");
    else if (pick && !pick.ok) say(pick.note || "할 수 없다");
    else if (pick && JOBS[pick.deed].uses) station.show({ target: b!, name: nameOf(b!), tab: pick.deed, tabs: uses, first: isItem(out.item) ? out.item : null });
    else if (pick?.deed === "craft") shop.show(b!.kind === "campfire" ? "fire" : (b!.kind as "bench" | "saw"));
    else if (pick?.deed === "heat") stoke = true;
    else if (pick?.deed === "read") peruse(w, pick.target);
    else if (pick) out.deed = pick.deed;
  }
  if (!controls.grip) ringMark = null;
  if (stoke && (c.use || c.roll || c.jump || c.skill >= 0 || out.shove || Math.hypot(mx, mz) > 0.3 || !w.fireNear(p))) stoke = false;
  out.heat = stoke;
  return out;
}
/** 마을로 가는 문 앞에 처음 서면 까닭을 말한다. 물러났다 오면 다시 말한다. */
let atGate = false;
function gateway(w: World): void {
  const q = MAP.rim?.set.gate?.[0], near = !!q && Math.hypot(w.me.x - q[0], w.me.z - q[2] - 1.25) < 1.5;
  if (near && !atGate) say("마을로 가는 문이다. 아직 닫혀 있다", 4);
  if (near || !q || Math.hypot(w.me.x - q[0], w.me.z - q[2] - 1.25) > 4) atGate = near;
}
/** 손에 고른 것을 꺼내 쥘 수 있는가: 놓는 물건은 힘이 닿아야 하고, 작은 물건은 언제나 된다. 연장은 아니다. */
const palm = (w: World): Item | null => { const t = bag.now; return t && !isTool(t) && w.me.bag[t] > 0 && (!ITEM[t].place || w.handy(w.me, t)) ? t : null; };
/** 놓을 자리. 올려놓을 만한 것의 윗면을 가리켰으면 그 가운데다. */
function laid(w: World): [number, number] | null {
  const p = w.me, m = controls.mouse;
  if (!pointAt || !m) return pointAt;
  let best: Body | null = null;
  for (const b of w.solid) if (w.shelf(b) && Math.hypot(b.x - p.x, b.z - p.z) < 2.4 && (!best || b.y > best.y)) {
    const q = ground(m.x, m.y, b.y + b.h);
    if (q && Math.hypot(q.x - b.x, q.z - b.z) < b.r) best = b;
  }
  return best ? [best.x, best.z] : pointAt;
}
/** 곡괭이가 갈아엎을 밭. 가리킨 칸이 손이 닿는 밭일 때만이다. */
function razed(w: World): [number, number] | null {
  const p = w.me, at = pointAt, q = at && w.plotAt(...at);
  if (at && !q && w.floorAt(...at) && Math.hypot(at[0] - p.x, at[1] - p.z) < 2) return [Math.floor(at[0]) + 0.5, Math.floor(at[1]) + 0.5];
  return q && Math.hypot(q.x - p.x, q.z - p.z) < 2 ? [q.x, q.z] : null;
}
/** 밀칠 쪽: 마우스가 있으면 가리킨 쪽, 없으면 앞이나 곁의 것. */
function shoveYaw(w: World): number {
  const p = w.me;
  if (aimYaw !== null) return aimYaw;
  const far = (b: Body) => Math.hypot(b.x - p.x, b.z - p.z) - b.r;
  // 앞에 없으면 손이 닿는 가장 가까운 것
  const b = w.shoved(p, p.yaw)[0] ?? w.solid.filter((q) => q.gone <= 0 && !q.by && !q.fixed && q.kind !== "campfire" && Math.abs(q.y - p.y) < 1 && far(q) < RULES.shove.reach).sort((c, d) => far(c) - far(d))[0];
  return b ? yawOf(b.x - p.x, b.z - p.z) : p.yaw;
}
/** 고르는 판을 도넛 모양으로 그린다. 가리킨 일은 hover에 둔다. */
const ring = $("#ring");
let hover: Option | null = null;
function menu(w: World): void {
  const g = controls.grip, p = w.me, open = !!g && !g.lift && !paused() && p.hold < 0 && (g.held > TAP || Math.hypot(g.dx, g.dy) > 14);
  ring.hidden = !open;
  hover = null;
  const o = open ? options0(w) : [];
  if (!open || !o.length) return void (ring.hidden = true);
  const all = w.targets(p), n = o.length, b = o[0]?.target, [cx, cy] = ringAt(w), i = Math.max(0, all.findIndex((q) => q.key === ringMark));
  hover = chosen(w, o, g);
  const what = b ? nameOf(b) : all[i]?.key === "pool" ? ((q) => (q?.pond ? "연못" : q?.liquid === "oil" ? "고인 기름" : "샘"))(w.pool(w.me)) : all[i]?.place?.kind === "well" ? "우물" : "";
  put(ring, `<div class="disc" style="background-image:${donut(n).replace(/"/g, "'")}"></div>${hover ? `<div class="disc on" style="background-image:${donut(n, o.indexOf(hover)).replace(/"/g, "'")}"></div>` : ""}` + o.map((q, k) => {
    const a = (Math.PI * 2 * k) / n, r = DONUT.mid * 2;
    return `<div class="opt${q.ok ? "" : " no"}" style="transform:translate(${Math.round(Math.sin(a) * r)}px,${Math.round(-Math.cos(a) * r)}px)">${icon(q.deed)}<span>${q.name}</span></div>`;
  }).join("") + `<div class="mid">${what}${hover?.note ? `<small>${hover.note}</small>` : ""}${all.length > 1 ? `<small><b>휠</b>로 다른 것 ${i + 1}/${all.length}</small>` : ""}</div>`);
  ring.style.transform = `translate(${cx}px, ${cy}px) scale(${HUD.k})`;
}

// ---- 화면 위: 막대, 피해 숫자
const numbers: { el: HTMLElement; x: number; y: number; z: number; t: number }[] = [];
function number(x: number, z: number, text: string, cls: string, y = 0): void {
  const el = document.createElement("b");
  el.className = `num ${cls}`;
  el.textContent = text;
  $("#nums").append(el);
  numbers.push({ el, x: x + (numbers.length % 3 - 1) * 0.16, y: y + 1.75, z, t: 0 });
}
const at = new THREE.Vector3();
const SPELLS: Record<string, string[]> = { frost: ["#ffffff", "#bfeaff", "#8fd3f0"], volt: ["#fff6c0", "#ffe27a", "#bfeaff"], fire: ["#ffe27a", "#ffb23e", "#f5792a"], dark: ["#8a5cc0", "#5a3a78", "#c9a7ff"], leaf: ["#8cc653", "#63b257", "#c4e08a"], holy: ["#fff3c4", "#ffe08a", "#ffffff"], song: ["#ffd0e0", "#ffe08a", "#c9e8ff"], smoke: ["#8d93a8", "#b7bccd", "#d9dce8"] };
/** 주문마다의 빛깔. */
const HUE: Partial<Record<ArtId, string>> = { frostbolt: "frost", frostring: "frost", lightning: "volt", thorn: "leaf", roots: "leaf", rainfall: "leaf", sacred: "holy", cure: "holy", ward: "holy", smite: "holy", purify: "holy", discord: "song", inspire: "song", lullaby: "song", firebolt: "fire", fireball: "fire", flamejet: "fire", darkbolt: "dark", curse: "dark", drain: "dark", smoke: "smoke" };
function hud(dt: number, stamina: number, tired: boolean, health: number): void {
  $("#stamina").style.setProperty("--k", String(stamina / maxStamina(world.now!.me)));
  const mage = world.now!.me, casting = !!mage.weapon.breed && !!BREEDS[mage.weapon.breed].focus && bag.now === mage.weapon.arm;
  if ($("#mana").hidden === casting) $("#mana").hidden = !casting;
  if (casting) $("#mana").style.setProperty("--k", String((mage.mana ?? 0) / maxMana(mage)));
  $("#stamina").classList.toggle("tired", tired);
  $("#health").style.setProperty("--k", String(health / maxHealth(world.now!.me)));
  for (let i = numbers.length - 1; i >= 0; i--) {
    const n = numbers[i];
    n.t += dt;
    if (n.t > 0.75) {
      n.el.remove();
      numbers.splice(i, 1);
      continue;
    }
    at.set(n.x, n.y + Math.min(0.5, n.t * 2.4) - Math.max(0, n.t - 0.25) * 0.2, n.z).project(camera);
    n.el.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, -50%) scale(${(n.t < 0.08 ? 1.35 : 1) * HUD.k})`;
    n.el.style.opacity = String(Math.min(1, (0.75 - n.t) * 5));
  }
}

// ---- 외형. 무엇을 고르든 지금 든 연장을 든다
const look0: Look = copyLook(PRESETS[0].look), doll = new Actor();
const wearing = (held: string): Look => ({ ...look0, parts: { ...look0.parts, held } });
let shieldOn = false;
const dress = () => {
  const l = wearing(TOOLS[world.now?.me.tool ?? 0].model);
  shieldOn = !!world.now && shielded(world.now.me);
  return me.like(l).wear([...partsOf(l), ...(shieldOn ? [SHIELD.model] : [])], l.colors, hidden(l));
};
const dressDoll = () => {
  // 직업을 골랐으면 그 직업의 장비를 들어 본다
  const gear0: readonly string[] = host.self.calling ? CLASSES[host.self.calling].gear : ["sword"], arm = TOOLS.find((q) => q.arm === gear0[0])?.model ?? "held-sword";
  doll.offhand = true, doll.like(look0), (doll.stance = (near0 === "all" && standWith(arm)) || doll.stance), void doll.wear([...partsOf(wearing(near0 === "all" ? arm : "")), ...(near0 === "all" && gear0.includes("shield") ? [SHIELD.model] : [])], look0.colors, hidden(look0));
};
/** 꾸미는 방: 놀이와 따로 둔 작은 무대. */
const room = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, 1, 0.5, 40);
room.background = new THREE.Color("#bfe0d8");
{
  const key = new THREE.DirectionalLight("#fff0d2", 2.2), base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 12), new THREE.MeshLambertMaterial({ color: "#c9b48a", flatShading: true }));
  key.position.set(-2, 4, 4);
  base.position.y = -0.09;
  room.add(new THREE.HemisphereLight("#fff4e6", "#a9a4d8", 2.1), key, base, doll.group);
}
/** 꾸미는 방에서 비출 곳: [높이, 거리]. 등은 돌려서 보인다. */
const CLOSE: Record<Near, [number, number]> = { all: [0.95, 7.4], face: [1.4, 3.6], head: [1.42, 4.6], hat: [1.5, 5], back: [1.15, 5.2], chest: [0.95, 4.2], waist: [0.72, 4.2], legs: [0.6, 4.2], feet: [0.35, 3.4], tail: [0.7, 4.6], kin: [1.5, 5] };
const booth = new Booth(), gaze0 = [...CLOSE.all];
let near0: Near = "all";
let studio = false, turn = Math.PI - 0.35, spinning: { id: number; x: number } | null = null;
$("#view").addEventListener("pointerdown", (e) => studio && (spinning = { id: e.pointerId, x: e.clientX }));
addEventListener("pointermove", (e) => spinning?.id === e.pointerId && ((turn += (e.clientX - spinning.x) * 0.012), (spinning.x = e.clientX)));
addEventListener("pointerup", () => (spinning = null));
function drawRoom(dt: number): void {
  const W0 = innerWidth, H0 = innerHeight, box = $("#menu .win").getBoundingClientRect();
  doll.group.rotation.y = turn;
  doll.play(doll.stance);
  doll.update(dt);
  TINT.value.set("#ffffff");
  eye.aspect = W0 / H0;
  // 부위를 바꾸면 부드럽게 다가간다
  CLOSE[near0].forEach((v, i) => (gaze0[i] += (v * (i ? 1 : 0.5 + 0.5 * look0.size) - gaze0[i]) * Math.min(1, dt * 9)));
  const far = gaze0[1];
  eye.position.set(0, gaze0[0] + far * 0.08, far), eye.lookAt(0, gaze0[0], 0);
  // 창에 가리지 않은 쪽의 가운데에 세운다
  eye.setViewOffset(W0, H0, box.width / 2, 0, W0, H0);
  eye.updateProjectionMatrix();
  renderer.render(room, eye);
  booth.step(renderer);
}

// ---- 설정과 조작을 화면에 옮긴다
const keyOf = (a: keyof typeof options.bind) => keyName(options.bind[a].find((k) => !k.startsWith("Mouse")) ?? options.bind[a][0]);
function apply(): void {
  sound.volume = options.volume;
  sun.castShadow = options.shadow;
  size();
  $("#power b").textContent = keyOf("skill4");
  document.querySelectorAll("#skills b").forEach((b, i) => (b.textContent = keyOf(`skill${i + 1}` as "skill1")));
  bag.refresh();
}

const NAMES: Record<Kind, string> = { fixture: "", slime: "초록 슬라임", dummy: "허수아비", grass: "풀", barrel: "통", water: "통", oil: "통", pail: "양동이", jar: "항아리", boulder: "바위", torch: "횃불", bench: "작업대", campfire: "모닥불", crate: "나무 상자", chest: "보관 상자", log: "통나무", saw: "톱질대", branch: "나뭇가지", stone: "돌", rock: "바위", bush: "덤불", sign: "팻말", mailbox: "우편함", bin: "출하 상자", giant: "큰 작물", bit: "", spark: "번개 수정", frost: "서리 수정" };
// 불가와 샘에는 풀이 나지 않게 자리를 넓게 잡는다
const clear = [{ name: "사람", ...START, r: 0.6, h: 1.8 }, ...[...YARD.campfire, ...YARD.torch].map(([x, z], i) => ({ name: "모닥불", x, z, r: i < YARD.campfire.length ? 1.25 : 0.8, h: 0.9 })), ...SPRINGS.map((q) => ({ name: "샘", x: q.x, z: q.z, r: q.r, h: 0.9 }))];
// 기름통은 물통과 같은 모델이다
const { oil: tar, ...YARD2 } = YARD;
const extra = Object.fromEntries(Object.entries({ ...YARD2, water: [...YARD.water, ...tar] }).map(([k, v]) => [k, v.map(([x, z, r]) => [x, 0, z, r] as [number, number, number, number])]));
const ready = Promise.all([farm.fill(clear, extra), plants.load(), felling.load(["tree-0", "tree-1", "tree-blossom", "tree-0!", "tree-1!", "tree-blossom!", "tree-1~", "tree-blossom~"]), dress(), ...props.map((d) => d.actor.wear([d.kind === "oil" ? "water" : d.kind])), ...gels.map((g) => g.actor.wear(["slime", "gel-slime"]))]).then(() => {
  adopt();
  // 물건과 연장의 그림은 모델에서 찍는다. 한꺼번에 준비하고, 못 찍으면 그려 둔 그림을 쓴다
  void shoot(renderer, PHOTOS).then((l) => (usePhotos(l), bag.refresh()), (err) => console.warn("아이콘", err));
  // 움직이는 것은 계산이 따로 다룬다. 허수아비는 제자리에 있으므로 팔과 방패까지 모양대로 막는다
  const moving = new Set(["tuft", "flower", "reed", "lily", ...Object.keys(SOFT), ...Object.keys(YARD).filter((k) => k !== "dummy")]);
  // 나무의 잎은 높아서 밑으로 지나다니고, 뛰어 닿아도 막지 않는다
  const solid = new Map(farm.things.filter((t) => !moving.has(t.name)).map((t) => [t, (t.name.startsWith("tree") ? t.solids.filter((q) => q.lo - t.spot[1] < 1) : t.name in (MAP.rim?.set ?? {}) ? t.solids.map((q) => ({ ...q, lo: 0, hi: 99 })) : t.solids) as Block[]]));
  const soft = new Map(farm.things.filter((t) => t.name in SOFT).map((t) => [t, { x: t.x, z: t.z, r: SOFT[t.name].r * (t.spot[4] ?? 1), slow: SOFT[t.name].slow, h: Math.max(...t.solids.map((q) => q.hi)) }]));
  const blocks = [...solid.values()].flat();
  /** 새 세상을 만든다. 화면에 남아 있던 앞 세상의 자국도 걷어 낸다. */
  build = () => {
    for (const b of blocks) b.off = false;
    for (const t of soft.values() as Iterable<{ off?: boolean }>) t.off = false;
    const w = (world.now = new World({ w: W, h: H, high: (x, z) => high(x, z) > 0, blocks, thickets: [...soft.values()], zones: ZONES, id: MAP.id, seasons: MAP.seasons, kit: MAP.kit, pond: POND, edge: MAP.rim ? MAP.inside : null, moved: farm.moved, tillable: (x, z) => (!MAP.rim || (x < MAP.inside.x1 - 0.7 && z < MAP.inside.z1 - 0.7)) && x > 1 && z > 1 && x < W - 1 && z < H - 1 && !high(x, z) && !onPath(x, z, 1.15) && !ZONES.some((q) => x > q.x0 - 1 && z > q.z0 - 1 && x < q.x1 && z < q.z1), places: PLACES, springs: SPRINGS }));
    stage.blocks = blocks;
    w.join(1, START.x, START.z);
    for (const k of Object.keys(YARD) as (keyof typeof YARD)[]) for (const [x, z] of YARD[k]) w.add(k, x, z);
    for (const g of farm.wild) w.add("grass", g.spot[0], g.spot[2], g.spot[1]);
    // 허수아비가 타 없어지면 막던 모양도 없어진다
    farm.things.filter((t) => t.name === "dummy").forEach((t, i) => (w.bodies.filter((b) => b.kind === "dummy")[i].shape = solid.get(t)));
    // 붙박이도 재질의 규칙을 따른다. 굵기는 땅에 닿는 모양에서 잰다
    for (const { thing: t } of farm.fixed) {
      const f = FIXED[t.name], low = t.name.startsWith("tree") ? solid.get(t)! : t.solids, xs = low.flatMap((q) => q.p.map((v) => v[0])), zs = low.flatMap((q) => q.p.map((v) => v[1]));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      w.addFixture((x0 + x1) / 2, (z0 + z1) / 2, t.spot[1], Math.max(x1 - x0, z1 - z0) / 2, Math.max(...t.solids.map((q) => q.hi)) - t.spot[1], f.mat, f.hp, { name: t.name, size: t.spot[4], turn: t.spot[3], blocks: solid.get(t) ?? [], thicket: soft.get(t), safe: f.safe, once: MAP.once.includes(t.name), stump: !!f.stump, wide: f.wide, tough: f.tough, fuel: f.fuel });
    }
    for (const n of scar.keys()) farm.fixed[n].stand.char(farm.fixed[n].i, 0, 0), farm.pose(n, 1);
    felling.clear();
    scar.clear(), leafy.clear(), growing.clear(), works.clear(), clearFilms(), depths.clear(), afloat.clear(), (gusts = []), (darts = []);
    farm.wild.forEach((_, n) => farm.grow(n, 1));
    pools.clear(), above.clear(), fx.clear(), weather.clear(), wipe(), setDown(), endNight();
    (dressed = ""), (stripped = null);
    for (const o of lootA.values()) scene.remove(o), (lootOf[o.name] ??= []).push(o.userData.actor);
    lootA.clear();
    (sooty.length = rolled.length = 0), (left = 0), (myself.pending = null), (stoke = false), (order = null), (making = null), (sales = []), (fits = []), (zone = ""), (fade = 0);
    for (const g of gels) (g.id = -1), (g.actor.group.visible = false);
    for (const d of props) d.stand.rotation.set(0, 0, 0);
    for (const [id, d] of builds) scene.remove(d.stand), d.actor.dispose(), bowls.get(id)?.drop(), bowls.delete(id);
    builds.clear(), filled.clear(), moving.clear(), flames.clear(), trail.clear();
    for (const q of FIELD) w.raise(w.addPlot(q.x + 0.5, q.z + 0.5), q.crop, q.grown);
    w.events = [];
    bag.slots = freshSlots();
    bag.pick(0);
    return w;
  };
  const w = build();
  props.forEach((d, n) => {
    if (!w.bodies[n].cap) return;
    bowl(n, d.kind, d.stand);
  });
  fx.land = (x, z) => (high(x, z) > 0 ? RISE : 0);
  fx.onDrop = (x, y, z) => {
    if (world.now!.puddles.some((q) => level(q, y) && Math.hypot(x - q.x, z - q.z) < q.r)) rippleAt(x, y, z, 0.5);
  };
  look(1, START.x, START.z);
  title();
  apply();
  $("#wait").remove();
});
let build: () => World;
/** 그 높이의 웅덩이에 물결을 일으킨다. */
const ripple = (x: number, y: number, z: number, power: number) => (y > RISE / 2 ? above : pools).ripple(x, z, power), rippleAt = (x: number, y: number, z: number, power: number) => (POND?.wet(x, z) ? pondView!.ripple(x, z, power) : ripple(x, y, z, power));

/** 연못에 손이나 그릇을 담근 자리의 물결. */
const dabble = (x: number, z: number): void => { if (POND && POND.edge(x, z) < 0.2) for (let i = 0; i < 3; i++) rippleAt(x + Math.cos(i * 2.1) * 0.2 * i, 0, z + Math.sin(i * 2.1) * 0.2 * i, 1.6 - i * 0.3); };

// ---- 저장과 시작
const host = {
  look: look0, name: PRESETS[0].name, slot: -1, stats: plain(), self: { ...NOBODY } as Self,
  save: (i: number) => {
    if (net.role === "guest") return;
    const w = world.now!;
    keep(i, { w: w.save(), slots: bag.slots, look: copyLook(look0), name: host.name, at: Date.now(), guide: guide.done, mail: guide.mail });
    host.slot = i;
  },
  load: (i: number) => {
    const q = peek(i);
    if (!q) return say("불러올 것이 없다");
    autosave();
    // 망가져 읽지 못하는 저장이면 하다 만 세상에 남지 않고 메인 화면으로 돌아간다. 저장은 그대로 둔다
    try {
      enter(i >= AUTO ? q.from ?? -1 : i, q);
    } catch (err) {
      console.error("불러오기", err), title(), front.tell("이 저장은 망가져서 읽을 수 없다");
    }
  },
  start: (i: number) => (enter(i, null), i >= 0 && host.save(i)),
  title: () => (autosave(), title()),
  room: () => net.role,
  world: () => world.now,
  mates: () => [...net.mates.values()].map((m) => m.name || PRESETS[0].name),
  open: () => (net.on ? net.stop() : net.host(windows("room"), { name: host.name, look: copyLook(look0), stats: world.now!.me.stats, self: selfOf(world.now!.me) }, () => world.now!)),
  join: () => net.join(windows("room"), { name: host.name, look: copyLook(look0), stats: { ...host.stats }, self: { ...host.self } }),
  quit: () => { if (net.role === "guest") net.stop(); },
  resume: () => controls.drop(),
  become: () => { const p = world.now?.me; if (p) settleSelf(p, host.self, p.stats, false); },
  studio: (on: boolean) => {
    studio = on;
    document.body.classList.toggle("studio", on);
    if (on) (turn = Math.PI - 0.35), (near0 = "all"), void dressDoll();
    else booth.stop(), void dress(), eye.clearViewOffset(), net.wear(copyLook(look0), host.name);
  },
  dress: () => void dressDoll(),
  aim: (near: Near) => {
    const was = near0;
    near0 = near;
    turn = near === "back" || near === "tail" ? 0.75 : Math.PI - (near === "face" ? 0.2 : 0.4);
    if ((was === "all") !== (near === "all")) void dressDoll();
  },
  shots: (list: Shot[]) => booth.ask(list),
  apply: () => apply(),
  guide: () => guide.start(0, guide.mail),
};
/** 함께하기. 방장의 세상에서 놀고, 손님의 세상은 방장이 보내 준다. */
const net = new Net();
net.onWorld = (s, id, again) => {
  // 어긋나 다시 받은 것이면 하던 창과 툴바의 차례를 그대로 둔다
  const had = [...bag.slots], at = bag.at, w = build();
  w.restoreAll(s), (w.self = id), (myself.id = id);
  (playing = false), (host.slot = -1);
  // 방장의 세상에서 이미 없어진 나무와 붙박이는 처음부터 없는 모습이다
  settleScars(w);
  if (again) (bag.slots = had), bag.pick(at);
  else front.go("", false);
  enterView(w), again || say("방에 들어왔다", 4);
};
net.onEnd = (why) => (say(why, 5), title(), front.tell(why));
net.onChange = () => net.role === "host" && front.refresh();
/** 하던 것을 자동 칸에 적는다. 놀이 중일 때만 한다. */
let playing = false, since = 0;
function autosave(): void {
  const w = world.now;
  if (!playing || !w) return;
  since = 0;
  keep(autoOf(host.slot), { w: w.save(), slots: bag.slots, look: copyLook(look0), name: host.name, at: Date.now(), from: host.slot, guide: guide.done, mail: guide.mail });
}
addEventListener("pagehide", () => (autosave(), net.on && net.stop()));
document.addEventListener("visibilitychange", () => document.hidden && autosave());
const front = new Menu(host), station = new Station(), shop = new Workshop(), hint = new Hint(), book = new BookView(), calendar = new CalendarView(), guide = new Guide();
calendar.mail = () => guide.mail;
station.onPick = (deed, item, b) => (order = { deed, item, mark: `b${b.id}` });
/** 놓을 물건을 돌려 둔 각도. */
let spin = 0;
const setting = (): Item | null => { const t = bag.now; return t && !isTool(t) && ITEM[t].place ? t : null; };
/** 놓을 물건을 들고 있으면 R(세 번째 스킬 키)로 한 번에 45도씩 돌린다. */
const rotate = () => ((spin = (spin + Math.PI / 4) % (Math.PI * 2)), sound.lift());
controls.onTwist = () => (!!setting() || (!!bag.now && !isTool(bag.now) && !!ITEM[bag.now].tile)) && !paused() && (rotate(), true);
/** 만들 것. 다음 계산에서 시작한다. */
let making: Input["craft"] = null;
/** 가방 창의 탭: 가방, 손으로 만드는 것, 도감, 인물. */
function page(tab: "bag" | "craft" | "book" | "cal" | "gear" | "who"): void {
  const craft = tab === "craft", about = tab === "who", read = tab === "book", days = tab === "cal", arms = tab === "gear";
  // 상자를 열어 둔 채면 상자부터 닫는다
  if (bag.open !== "bag") bag.show("bag");
  shop.show(craft ? "hand" : null);
  book.show(read, world.now), calendar.show(days, world.now), gear.show(arms, bag.now), guide.did(3);
  $("#about").hidden = tab !== "bag", ($("#tidy").hidden = about || read || days || arms);
  $("#bagwho").hidden = !about, ($("#grid").hidden = about || read || days || arms);
  for (const [id, on] of [["#towho", about], ["#tocraft", craft], ["#tobook", read], ["#tocal", days], ["#togear", arms], ["#bagname", tab === "bag"]] as const) $(id).classList.toggle("on", on);
}
/** 장비 탭. 스킬을 끼우는 것도 입력으로 보내 함께하는 사람과 같게 셈한다. */
const gear = new GearView({
  look: look0, fit: (q) => (fits.push(q), sound.lift(), net.on || tick()), shots: (l) => booth.ask(l),
  // 툴바에 없으면 지금 고른 칸과 바꾼다
  hold: (t) => { const i = bag.slots.indexOf(t); if (i >= ROW) [bag.slots[i], bag.slots[bag.at]] = [bag.slots[bag.at], bag.slots[i]]; bag.pick(i >= ROW || i < 0 ? bag.at : i); },
});
bag.tell = (t) => tell(t, world.now!);
bag.onShow = (what) => {
  $("#towho").hidden = $("#tobook").hidden = $("#tocal").hidden = $("#togear").hidden = what !== "bag";
  if (what === "bag") return page("bag");
  if (shop.at === "hand") shop.show(null);
  $("#about").hidden = $("#grid").hidden = false, ($("#bagwho").hidden = true), book.show(false, null), calendar.show(false, null), gear.show(false, null), $("#togear").classList.remove("on"), $("#tocal").classList.remove("on"), $("#towho").classList.remove("on"), $("#tobook").classList.remove("on");
  $("#bagname").classList.add("on"), $("#tocraft").classList.remove("on");
};
shop.onMake = (make, count) => (bag.open && bag.show(""), (making = { make, count }));
controls.onCraft = () => (front.open || !$("#letter").hidden || night || station.at || (shop.at && shop.at !== "hand") ? 0 : shop.at ? bag.show("") : (controls.drop(), page("craft")));
$("#tocraft").onclick = () => page("craft");
$("#towho").onclick = () => page("who");
$("#togear").onclick = () => page("gear");
$("#tobook").onclick = () => page("book");
$("#tocal").onclick = () => page("cal");
$("#bagwho").addEventListener("click", (e) => {
  const k = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-raise]")?.dataset.raise as Stat | undefined;
  if (k) (raising = k), sound.got(1), net.on || tick();
});
$("#bagname").onclick = () => bag.open === "bag" && page("bag");
/** 메인 화면: 뒤로 농장이 보인다. */
function title(): void {
  net.on && net.stop();
  (playing = false), (myself.id = 1);
  build().clock = 600;
  host.slot = -1;
  Object.assign(look0, copyLook(PRESETS[0].look)), (host.name = PRESETS[0].name);
  front.go("title", false);
}
/** 풀을 계산과 같게 맞춘다. 사건으로 듣지 못한 때(늦게 들어온 손님, 밤사이)에 쓴다. */
function settleGrass(w: World): void {
  growing.clear();
  farm.wild.forEach((_, n) => farm.grow(n, w.bodies[props.length + n].gone > 0 ? 0 : 1));
}
/** 이미 없어진 붙박이를 화면에서도 걷는다. */
function settleScars(w: World): void {
  settleGrass(w);
  farm.fixed.forEach((_, n) => w.bodies[props.length + farm.wild.length + n].gone > 0 ? (scarOf(n).hide = true) : w.bodies[props.length + farm.wild.length + n].stump && (scarOf(n).cut = true));
}
/** 놀이에 들어간다. q가 있으면 이어서, 없으면 처음부터. */
function enter(i: number, q: Kept | null): void {
  const w = build(), p = w.me;
  (playing = true), (since = 0);
  host.slot = i;
  if (q) {
    Object.assign(look0, copyLook(q.look)), (host.name = q.name);
    w.load(q.w);
    bag.slots = Array.from({ length: Math.max(bag.slots.length, q.slots.length) }, (_, k) => q.slots[k] ?? null);
    for (const t of freshSlots()) if (t && !bag.slots.includes(t)) bag.slots[bag.slots.indexOf(null)] = t;
    settleScars(w);
    guide.start(q.guide ?? GUIDED, q.mail ?? 0);
  } else guide.start(options.help && MAP.seasons ? 0 : GUIDED, 0), (w.luck = 1 + Math.floor(Math.random() * 1e6)), settleSelf(p, host.self, host.stats), w.outfit(p, false), (p.mana = maxMana(p)), (p.health = maxHealth(p)), (p.stamina = maxStamina(p));
  enterView(w);
}
/** 들어온 세상을 내 자리에서 보기 시작한다. */
function enterView(w: World): void {
  const p = w.me;
  rest(w);
  view.set(p.x, 0.7, p.z), (me.group.rotation.y = p.yaw);
  void dress();
  controls.drop();
}
controls.onSlot = (i) => bag.pick(i);
controls.onWheel = (by) => bag.pick(bag.at + by);
controls.onBag = () => (front.open ? 0 : !$("#letter").hidden ? ($("#letter").hidden = true) : shop.at && shop.at !== "hand" ? shop.show(null) : station.at ? station.show(null) : night ? endNight() : (controls.drop(), bag.show(bag.open ? "" : "bag")));
$("#menubtn").innerHTML = icon("menu", 2);
$("#menubtn").onclick = () => controls.onMenu();
$("#bagbtn").innerHTML = icon("bag", 2);
$("#bagbtn").onclick = () => (controls.drop(), bag.show(bag.open ? "" : "bag"));
$("#close").onclick = () => bag.show("");
bag.onPick = () => sound.lift();
bag.onTrade = (t) => (sales.push(t), sound.got(1), net.on || tick());
/** 하던 것을 모두 내려놓는다: 연 창, 겨누던 것, 시키려던 일. 밤이 지나거나, 쓰러지거나, 다른 세상으로 갈 때. */
function setDown(): void {
  lining = null;
  $("#letter").hidden = true;
  if (bag.open) bag.show("");
  if (station.at) station.show(null);
  if (shop.at) shop.show(null);
  controls.drop();
  (order = null), (making = null), (sales = []), (raising = null);
}
let wasDown = false;
/** 밤이 지나는 동안의 까만 막과, 아침에 보는 셈. */
let night = false;
function nightfall(e: Extract<World["events"][number], { type: "dawn" }>, merged: Item[] = []): void {
  const why = { sleep: "잘 잤다", late: "길에서 잠들었다", fell: "쓰러져 집으로 옮겨졌다" }[e.why], sum = e.sold.reduce((a, q) => a + q[2], 0);
  night = true;
  setDown();
  const line = (k: Item, n: string, g: string) => `<div>${icon(k)}<span>${ITEM[k].name} ${n}</span><b>${g}</b></div>`;
  $("#nightsum").innerHTML = `<h2>${dateName(e.day)}</h2><p>${why}</p>${e.sold.map(([k, n, g]) => line(k, `${n}개`, `${g}골드`)).join("")}${e.sold.length ? `<div class="sum"><span>모두</span><b>${sum}골드</b></div>` : ""}${e.lost ? `<div><span>잃은 돈</span><b>-${e.lost}골드</b></div>` : ""}${e.came.filter((q) => q[2] === world.now!.self).map(([k, n]) => line(k, "", `${n}개 도착`)).join("")}${merged.map((k) => line(k, "아홉 포기가 큰 작물로 뭉쳤다", "")).join("")}`;
  $("#night").hidden = false;
  if (host.slot >= 0 && net.role !== "guest") host.save(host.slot);
}
function endNight(): void {
  night = false;
  $("#night").hidden = true;
}
$("#night").onclick = endNight;
/** 멈춘 때: 가방을 열었거나 밤이 지나는 중. */
/** 세상이 멈추는가. 함께할 때는 멈추지 않는다. */
const frozen = () => paused() && !net.on;
const paused = () => !!bag.open || !$("#letter").hidden || night || front.open || !!station.at || !!shop.at;

/** 풀의 번호: 놓은 물건 다음부터. */
const wild = (target: number) => (target - props.length < farm.wild.length ? target - props.length : -1);
const growing = new Map<number, number>();
/** 붙박이의 번호: 풀 다음부터. */
const fixAt = (target: number) => target - props.length - farm.wild.length;
/** 붙박이마다: 그을린 정도, 사라진 정도, 흔들림, 다시 자라는 중(0..1). */
const scar = new Map<number, { char: number; gone: number; lift?: number; picked?: boolean; shake: number; sx: number; sz: number; back: number; hide?: boolean; /** 베여 밑동만 남았다. */ cut?: boolean; /** 무너지는 가운데 (초). */ drop?: number }>();
const scarOf = (n: number) => {
  let v = scar.get(n);
  if (!v) scar.set(n, (v = { char: 0, gone: 0, shake: 0, sx: 0, sz: 0, back: 1 }));
  return v;
};
const SOOT = ["#3a3034", "#5a4a4c", "#2a2226"];
const LEAVES: Record<string, string[]> = { "tree-0": ["#63b257", "#4b9a4c", "#8cc653"], "tree-1": ["#8cc653", "#6daa5c", "#c4e08a"], "tree-blossom": ["#f7b3c8", "#fbd3de", "#e88fae"], bush: ["#8cc653", "#6daa5c", "#e2504d"] };
/** 그 자리에 서 있던 나무의 잎 빛깔. */
const treeAt = (x: number, z: number): string[] => LEAVES[farm.fixed.find((f) => f.thing.name.startsWith("tree") && Math.hypot(f.thing.spot[0] - x, f.thing.spot[2] - z) < 0.6)?.thing.name ?? "tree-0"];
let left = 0, fade = 0;
/** 앞 순간의 자리를 적어 둔다. 그 사이를 이어 그린다. */
function rest(w: World): void {
  for (const h of [myself, ...others.values()]) {
    const p = w.players.find((q) => q.id === h.id);
    if (p) (h.ox = p.x), (h.oy = p.y), (h.oz = p.z), (h.ot = p.t), (h.oact = p.act);
  }
  for (const b of w.solid) tread(b.id, b);
  for (const l of w.loot) tread(-1 - l.id, l);
}
/**
 * 계산은 1초에 60번이고 화면은 그보다 잦거나 박자가 어긋난다. 물건, 슬라임, 떨어진 것도 사람처럼 앞 순간과 지금 사이를 이어 그린다.
 * trail은 앞 순간의 자리 (떨어진 것은 음수 번호), tween은 지금 그리는 때가 두 순간 사이의 어디인가 (0..1).
 */
const trail = new Map<number, [number, number, number]>(), glided = new THREE.Vector3();
let tween = 1;
/** 그린 시간 (앞 장과 이번 장, 초). 장마다 내뿜는 물방울 같은 것은 beats로 세어 주사율이 달라도 같은 양이 나오게 한다. */
let drawn: [number, number] = [0, 0];
const beats = (perSecond: number): number => Math.floor(drawn[1] * perSecond) - Math.floor(drawn[0] * perSecond);
const tread = (id: number, q: { x: number; y: number; z: number }): void => {
  const v = trail.get(id);
  v ? ((v[0] = q.x), (v[1] = q.y), (v[2] = q.z)) : trail.set(id, [q.x, q.y, q.z]);
};
/** 물에 떠서 누운 정도 (0..1). */
const afloat = new Map<number, number>();
/** 물에 든 것마다 지금 내려앉은 깊이와 그 빠르기. */
const depths = new Map<number, [number, number]>();
/** deep은 뜬 것이 잠기는 깊이 (칸). null이면 물보다 무거워 바닥까지 가라앉는다. */
function glide(id: number, q: { x: number; y: number; z: number }, deep: number | null, dt = 1 / 60): THREE.Vector3 {
  const at = glide0(id, q), bed = sinkAt(at.x, at.z, at.y), w = world.now, iced = !!w && w.ice > 0 && w.frozen(at.x, at.z) > 0.1;
  if (bed <= SURFACE || iced || at.y > 0.1) return depths.delete(id), (at.y -= bed), at;
  // 무거운 것은 물속을 천천히 가라앉고, 가벼운 것은 잠겼다 떠올라 물결에 흔들린다
  const v = depths.get(id) ?? [SURFACE, deep === null ? 1.6 : 1.2], goal = deep === null ? bed : Math.min(bed, SURFACE + deep + Math.sin(performance.now() / 640 + id) * 0.018), h = Math.min(0.05, dt);
  deep === null ? (v[1] += (1.15 - v[1]) * Math.min(1, h * 4)) : (v[1] += ((goal - v[0]) * 60 - v[1] * 6) * h);
  v[0] = Math.min(bed, Math.max(0, v[0] + v[1] * h));
  depths.set(id, v), (at.y -= v[0]);
  return at;
}
/** 물에 뜨면 눕는 길쭉한 것. */
const slim = (b: Body): boolean => !b.lying && b.h > b.r * 2.4;
/** 못에 든 물건이 잠기는 깊이. 가라앉는 것은 null이다. */
const wade = (b: Body): number | null => (sinks(b) ? null : slim(b) ? 0.1 : draft(b) * b.h);
function glide0(id: number, q: { x: number; y: number; z: number }): THREE.Vector3 {
  const v = trail.get(id);
  glided.set(q.x, q.y, q.z);
  // 제자리로 돌아오거나 옮겨 세운 것은 잇지 않는다
  return v && Math.abs(v[0] - q.x) + Math.abs(v[1] - q.y) + Math.abs(v[2] - q.z) < 0.8 ? glided.set(v[0] + (q.x - v[0]) * tween, v[1] + (q.y - v[1]) * tween, v[2] + (q.z - v[2]) * tween) : glided;
}
/** 다른 사람의 일이라 내 화면의 말과 흔들림은 내지 않는다. */
let muted = false;
const loudness = (x: number, z: number): number => { const p = world.now!.me; return Math.max(0, Math.min(1, 1 - (Math.hypot(x - p.x, z - p.z) - 7) / 15)) ** 1.5; };
const after = { shake: 0, pain: 0 };
/** 한 순간 나아간다. 혼자면 바로, 함께면 모두의 입력이 모인 대로. */
function tick(input?: Partial<Input>): void {
  const w = world.now!, mine = (): Input => ({ ...read(w), ...input });
  if (net.on) net.step(w, mine, (all) => advance(w, all));
  else advance(w, new Map([[w.self, mine()]]));
}
function advance(w: World, inputs: Map<number, Input>): void {
  const p0 = w.me;
  rest(w);
  w.tick(inputs);
  const body = (id: number): Body => w.bodies[id];
  const morning = w.events.find((e) => e.type === "dawn");
  if (morning?.type === "dawn") {
    // 밤사이의 일은 소리와 이펙트 없이 자리만 맞춘다
    for (const e of w.events) if (e.type === "grow" && fixAt(e.target) >= 0) Object.assign(scarOf(fixAt(e.target)), { hide: false, char: 0, gone: 0, back: 1, cut: false, drop: undefined, picked: false });
    settleGrass(w);
    rest(w), (view.x = p0.x), (view.z = p0.z), (fade = 0);
    me.group.rotation.y = p0.yaw;
    return nightfall(morning, w.events.flatMap((q) => (q.type === "giant" ? [q.crop as Item] : [])));
  }
  const gelOf = (id: number) => gels.find((g) => g.id === id);
  // 화면의 실수 하나로 게임이 멈추지 않게, 사건마다 따로 처리하고 오류는 적어만 둔다
  for (const e of w.events) try {
    // 누구의 일인가. 다른 사람의 일이면 그 사람의 자리에서 일어나고, 멀면 듣지도 보지도 못한다
    const whose = "who" in e && typeof e.who === "number" ? e.who : e.type === "change" && e.what !== "body" ? e.id : w.self, p = w.players.find((q) => q.id === whose) ?? p0, was = [shake, pain] as const;
    hero = p === p0 ? myself : others.get(p.id) ?? myself;
    muted = p !== p0;
    (after.shake = was[0]), (after.pain = was[1]);
    if (muted && (e.type === "got" || e.type === "spent" || Math.hypot(p.x - p0.x, p.z - p0.z) > 15)) continue;
    // 어디서 난 일인가: 일곱 칸까지는 그대로 들리고, 멀어질수록 작아져 스물두 칸이면 들리지 않는다. 화면도 그만큼만 흔들린다
    const spot = e.type === "arc" ? { x: e.path[1][0], z: e.path[1][1] } : "x" in e ? e : e.type === "mend" ? w.players.find((q) => q.id === e.target) ?? p : ("target" in e && w.bodies[e.target]) || p;
    sound.near = loudness(spot.x, spot.z);

    const fix = "target" in e && fixAt(e.target) >= 0 && fixAt(e.target) < farm.fixed.length ? fixAt(e.target) : -1;
    if (e.type === "felled") {
      const v = scarOf(fix);
      const { thing } = farm.fixed[fix], [x0, y0, z0, turn0, size0] = thing.spot;
      (v.cut = true), (v.shake = 0);
      felling.start(thing.name + (e.burnt ? "!" : bareNow && BARE.has(thing.name) ? "~" : ""), x0, y0, z0, turn0, size0 ?? 1, e.dx, e.dz);
      fx.shards(e.x, e.y + 0.3, e.z, "wood");
      sound.fall();
      continue;
    }
    if (e.type === "job") {
      jobStart(e.deed);
      continue;
    }
    if (e.type === "work") {
      jobDone(e.deed, e.target, w, p);
      continue;
    }
    const soilBody = "target" in e ? w.bodies[e.target] : null, plant = !!soilBody?.fix && isCrop(soilBody.fix.name);
    if (plant && soilBody) {
      sprigEvent(e, soilBody);
      if (e.type !== "scorch") continue;
    }
    if (soilBody && isTile(soilBody) && "target" in e) {
      const b = soilBody, stone = b.mat === "stone";
      if (e.type === "hit") works.hit(b, p.x, p.z);
      else if (e.type === "broke") { fx.shards(b.x, 0, b.z, stone ? "stone" : "wood"), fx.dust(b.x, b.z, 0), sound.smash(false), (shake = Math.max(shake, 0.04)); continue; }
      else if (e.type === "ash") { fx.scorch(b.x, 0, b.z, 0.5), fx.ash(b.x, 0.3, b.z), fx.smoke(b.x, 0.4, b.z); continue; }
      else if (e.type === "swung") { sound.work(), fx.dust(b.x, b.z, 0); continue; }
      else if (e.type === "pumped") { works.pumped(b), sound.splash(), fx.drip(b.x, 0.5, b.z, 8, 0.6); continue; }
      else if (e.type === "stowed") { sound.tug(), sound.got(0), fx.dust(b.x, b.z, 0), fx.leaves(b.x, 0.1, b.z, 8, ["#7d5240", "#5e3a2e", "#a9744c"]); continue; }
    }
    if (e.type === "soaked") { fx.drip(e.x, 0.12, e.z, 4, 0.5), Math.hypot(e.x - p0.x, e.z - p0.z) < 7 && sound.drip(); continue; }
    if (e.type === "laid") {
      e.cells.forEach(([cx, cz], i) => { const b = w.tileAt(cx, cz); if (b && !ITEM[e.item].floor) works.laid(b, i); if (i < 8) fx.dust(cx, cz, 0); });
      sound.bump(ITEM[e.item].wood || ITEM[e.item].tile === "lamp" ? 5 : 8);
      continue;
    }
    if ((e.type === "cut" || e.type === "broke") && p.act !== "none" && Math.hypot(e.x - p.x, e.z - p.z) < 2.5) guide.did(2);
    if (fix >= 0 && "x" in e && (e.type === "hit" || e.type === "knock" || e.type === "cut" || e.type === "ash" || e.type === "broke" || e.type === "grow")) {
      const b = body(e.target), v = scarOf(fix), name = farm.fixed[fix].thing.name, tree = name.startsWith("tree");
      if (e.type === "hit" || e.type === "knock") {
        const l = Math.hypot(b.x - p.x, b.z - p.z) || 1;
        (v.shake = 1), (v.sx = (b.x - p.x) / l), (v.sz = (b.z - p.z) / l);
        if (e.type === "knock") {
          const rock = b.mat === "stone";
          sound.chop(rock), rock ? fx.sparks(e.x, e.y + 0.6, e.z, 7) : fx.shards(e.x, e.y + 0.5, e.z, "wood");
          if (!rock && v.gone < 0.5 && !v.cut) fx.leaves(b.x, 2.3, b.z, 9, LEAVES[name]);
          continue;
        }
        if (tree && v.gone < 0.5 && !v.cut) fx.leaves(b.x, 2.3, b.z, 7, LEAVES[name]);
      } else if (e.type === "grow") {
        const whole = tree || name === "house";
        (v.back = 0), (v.char = whole ? v.char : 0), (v.hide = false), (v.drop = undefined);
        if (v.cut) (v.cut = false), (v.gone = 1);
        if (!whole) v.gone = 0;
        continue;
      } else {
        if (e.type === "cut") (v.hide = true), fx.leaves(b.x, 0.4, b.z, 16, LEAVES[name] ?? LEAVES.bush), sound.cut();
        else if (e.type === "ash") {
          (v.char = 1), (v.gone = 1);
          fx.scorch(b.x, b.y, b.z, tree ? 1.1 : b.r + 0.35);
          if (name === "house") sound.smash(false), fx.slam(b.x, 0, b.z), fx.shards(b.x, 2, b.z, "wood"), (shake = 0.12);
          for (let k = 0; k < (tree ? 5 : 2); k++) fx.ash(b.x, b.y + (tree ? 1.6 + k * 0.4 : 0.3), b.z);
          fx.smoke(b.x, b.y + (tree ? 1.8 : 0.4), b.z);
        } else {
          // 바위는 주저앉으며 조각나고, 나무로 된 것은 넘어지며 부서진다
          fx.shards(b.x, b.y, b.z, b.mat === "stone" ? "stone" : "wood"), fx.dust(b.x, b.z, b.y), sound.smash(false);
          (v.drop = 0), (v.shake = 0), (shake = Math.max(shake, b.mat === "stone" ? 0.08 : 0.04));
        }
        continue;
      }
    }
    if (e.type === "timber") {
      sound.land(true), sound.smash(false), (shake = 0.12), (shakeX = 0.3), (shakeZ = 1);
      for (let k = 1; k < 4; k++) fx.dust(e.x + e.dx * k - e.dz * 0.7, e.z + e.dz * k + e.dx * 0.7), fx.dust(e.x + e.dx * k + e.dz * 0.7, e.z + e.dz * k - e.dx * 0.7), fx.leaves(e.x + e.dx * (k + 0.6), 0.5, e.z + e.dz * (k + 0.6), e.coal ? 6 : 12, e.coal ? SOOT : treeAt(e.x, e.z));
    } else if (e.type === "logs") {
      sound.smash(false), fx.shards(e.x + e.dx * 1.4, 0.2, e.z + e.dz * 1.4, "wood");
      for (let k = 1; k < 4; k++) fx.leaves(e.x + e.dx * (k + 0.4), 0.3, e.z + e.dz * (k + 0.4), 10, e.coal ? SOOT : treeAt(e.x, e.z));
    } else if (e.type === "cascade") fx.pour(e.x, e.y, e.z, e.x1, e.z1, e.liquid === "oil", e.y > 1 ? 14 : 7, e.y > 1 ? 3 : 0), rippleAt(e.x1, 0, e.z1, 1.4), Math.hypot(e.x - p.x, e.z - p.z) < 9 && sound.drip();
    else if (e.type === "made") sound.got(1), number(p.x, p.z, `${ITEM[e.item].name} +${e.amount}`, "heal", p.y), fx.dust(p.x - Math.sin(p.yaw) * 0.6, p.z - Math.cos(p.yaw) * 0.6, p.y);
    else if (e.type === "built") (sooty[e.target] = 0), sound.bump(5), fx.dust(body(e.target).x, body(e.target).z, body(e.target).y);
    else if (e.type === "stowed") sound.got(0);
    else if (e.type === "lightning") {
      const far = Math.hypot(e.x - p0.x, e.z - p0.z), near = Math.max(0, 1 - far / 34), y = e.target >= 0 ? (e.strong ? 1.2 : 2.9) : 0;
      weather.flash = Math.max(weather.flash, 0.35 + near * 0.65), sound.thunder(near);
      if (e.target >= 0) weather.bolt(e.x, e.z, y, e.strong), fx.sparks(e.x, y, e.z, e.strong ? 26 : 14), (shake = Math.max(shake, (e.strong ? 0.16 : 0.08) * near));
      if (e.target >= 0 && e.strong) {
        // 쪼개진다: 줄기가 터져 나가고 잎이 흩어진다
        const n = fixAt(e.target), v = scarOf(n), name = farm.fixed[n].thing.name;
        (v.cut = true), (v.char = 1), fx.scorch(e.x, 0, e.z, 1);
        for (let k = 0; k < 4; k++) fx.shards(e.x, 0.6 + k * 0.6, e.z, "wood"), fx.smoke(e.x + (k - 1.5) * 0.3, 0.8 + k * 0.5, e.z);
        if (!(bareNow && BARE.has(name))) fx.leaves(e.x, 2.6, e.z, 26, LEAVES[name]);
      }
    } else if (e.type === "parched") say("무더위에 밭이 말랐다", 5);
    else if (e.type === "creak") sound.creak(false), POND && fx.ice(e.x, 0.02, e.z);
    else if (e.type === "crack") sound.creak(true), fx.ice(e.x, 0.1, e.z), fx.plop(e.x, 0, e.z, 3), rippleAt(e.x, 0, e.z, 3), e.deep && say("얼음이 깨져 물에 빠졌다", 4);
    else if (e.type === "chip") sound.creak(e.open), fx.ice(e.x, 0.05, e.z);
    else if (e.type === "level") sound.got(1), fx.sparks(p.x, p.y + 1.2, p.z, 14), say(`${SKILLS.find(([k]) => k === e.skill)![1]} ${e.level}레벨${e.skill === "fight" ? `. 능력치를 1점 올릴 수 있다 (${keyOf("bag")}, 인물)` : ""}${e.arts?.length ? `. 새 스킬: ${e.arts.map((k) => ARTS[k].name).join(", ")} (장비 탭에서 끼운다)` : ""}`, e.arts?.length ? 7 : 5);
    else if (e.type === "wriggle") sound.shove(), say("발버둥 치다 빠져나갔다");
    else if (e.type === "spark") fx.sparks(e.x, 0.3, e.z, 16), sound.ignite(), !e.ok && say("불똥만 튀었다. 마른 풀이나 짚, 모닥불, 횃불, 기름에 붙는다");
    else if (e.type === "power") e.power === "breath" ? sound.roll() : sound.glow();
    else if (e.type === "puff" && e.ice) { fx.motes(e.x, e.y + 0.2, e.z, 16, RIME); for (let k = 0; k < 3; k++) fx.steam(e.x + Math.cos(k * 2.1) * e.r * 0.5, e.y + 0.1, e.z + Math.sin(k * 2.1) * e.r * 0.5); }
    else if (e.type === "puff") gust(e.x, e.y + 0.1, e.z, e.r), sound.flare(), fx.sparks(e.x, e.y + 0.6, e.z, 8);
    else if (e.type === "ember") { darts.push({ ...e, t: 0 }), sound.ignite(); }
    else if (e.type === "lit") fx.motes(body(e.target).x, body(e.target).y + 0.4, body(e.target).z, 16, FAERIE), sound.glow();
    else if (e.type === "mend") { const o = w.players.find((q) => q.id === e.target); if (o) fx.motes(o.x, o.y + 0.5, o.z, 20, HOLY), number(o.x, o.z, `+${e.amount}`, "heal", o.y), sound.got(1); }
    else if (e.type === "endure") { const o = w.players.find((q) => q.id === e.who); if (o) fx.sparks(o.x, o.y + 1, o.z, 14); sound.bump(9), e.who === w.self && say("이를 악물고 버텼다. 오늘은 한 번뿐이다", 5); }
    else if (e.type === "waiting") say("다른 사람이 잠들기를 기다린다. 움직이면 일어난다", 6);
    else if (e.type === "fell") w.players.length > 1 && say("쓰러졌다. 모두 잠들면 아침에 일어난다", 8);
    else if (e.type === "late") say("새벽 1시. 곧 쓰러져 잠든다", 5);
    else if (e.type === "arc") fx.bolt(...e.path[0], ...e.path[1]), sound.zap(), fx.sparks(e.path[1][0], 0.5, e.path[1][1], 5), (shake = Math.max(shake, 0.05));
    else if (e.type === "frost") fx.frost(e.x, e.z, e.r), sound.frost();
    else if (e.type === "boom") fx.boom(e.x, e.z), sound.boom(), (shake = 0.22), (shakeX = 0.6), (shakeZ = 1);
    else if (e.type === "shatter") fx.ice(body(e.target).x, 0.6, body(e.target).z), sound.smash(true);
    else if (e.type === "ate") sound.eat(), number(p.x, p.z, `+${e.amount}`, "heal", p.y);
    else if (e.type === "lack") say(e.need === "씨앗" ? "심을 씨앗이 없다" : e.need);
    else if (e.type === "swap") {
      sound.lift(), muted || void dress();
    } else if (e.type === "pour") sound.splash();
    else if (e.type === "freeze") Math.hypot(e.x - p.x, e.z - p.z) < 9 && (sound.creak(false), fx.ice(e.x, e.y + 0.02, e.z));
    else if (e.type === "feel") e.who === w.self && say(e.what === "cold" ? "몸이 차가워졌다. 불 곁에 서거나 구운 음식을 먹으면 풀린다" : "더워서 땀이 난다. 씻거나 물에 들어가면 시원해진다", 4);
    else if (e.type === "join") {
      // 많을수록 물결이 크다. 물뿌리개처럼 여러 갈래로 떨어지면 잔물결이 여럿 인다
      rippleAt(e.x, e.y, e.z, Math.min(3.2, 0.7 + e.kg * 0.55));
      if (!e.pool && e.kg > 0.3) {
        fx.plop(e.x, POND?.wet(e.x, e.z) ? -0.1 : e.y, e.z, Math.min(3, 0.6 + e.kg * 0.35));
        for (let i = 0; i < 3; i++) rippleAt(e.x + Math.cos(i * 2.1) * 0.34, e.y, e.z + Math.sin(i * 2.1) * 0.34, 0.8);
        Math.hypot(e.x - p.x, e.z - p.z) < 9 && (e.kg > 2 ? sound.splash() : sound.drip());
      }
    }
    else if (e.type === "plop") fx.plop(e.x, e.y, e.z, e.power, e.liquid === "oil"), rippleAt(e.x, e.y, e.z, 1.2 + e.power * 0.4), Math.hypot(e.x - p.x, e.z - p.z) < 9 && (e.power > 1.2 ? sound.splash() : sound.drip());
    else if (e.type === "drip") fx.drip(e.x, e.y + 0.9, e.z, 5, 0.9, 1, e.liquid === "oil");
    else if (e.type === "flare") {
      sound.flare(), fx.sparks(e.x, fx.land(e.x, e.z) + 0.3, e.z, 22), fx.scorch(e.x, fx.land(e.x, e.z), e.z, e.r * 0.9);
      (shake = 0.05), (shakeX = 1), (shakeZ = 0);
    } else if (e.type === "drink") sound.drip(), sound.jelly(0.6);
    else if (e.type === "topple") sound.bump(9), fx.dust(body(e.target).x, body(e.target).z, 0);
    else if (e.type === "swing") {
      const b = e.move, thrust = b.kind === "pierce" && b.clip !== "swing", heavy = 1 / Math.sqrt(p.weapon.mass / 1.6);
      const hew = b.clip === "hew1" || b.clip === "great1" || b.clip === "mace1" ? [0.62, false] as const : b.clip === "hew2" ? [-0.12, true] as const : b.clip === "cleave" || b.clip === "swing" || b.clip === "crush" || b.clip === "leap" || b.clip === "mace3" || b.clip === "quake" || b.clip === "pole4" || b.clip === "great3" ? [1.45, false] as const : b.clip === "rise" ? [1.45, true] as const : b.clip === "sweep" || b.clip === "great2" || b.clip === "trip" || b.clip === "pole2" ? [-0.06, true] as const : b.clip === "pole1" ? [0.06, false] as const : null, own = hero;
      // 막는 동안은 소리도 베는 자국도 없다. 막아 내면 parry가 따로 알린다
      if (b.shot || b.spell) (hero.pending = null), b.spell && (b.mana ? sound.glow() : sound.lift());
      else if (b.guard) (hero.pending = null), sound.lift();
      else if (b.waves) {
        const cutAt = (n: number): Hero["pending"] => ({ t: n ? b.waves![n - 1] - (n > 1 ? b.waves![n - 2] : b.from) : b.from, go: () => {
          thrust ? fx.thrust(p.x, p.y, p.z, p.yaw) : fx.slash(p.x, p.y - 0.05 + n * 0.05, p.z, p.yaw, n === 1), sound.swing(thrust, heavy);
          if (n < b.waves!.length) own.pending = cutAt(n + 1);
        } });
        hero.pending = cutAt(0);
      } else if (b.clip === "spin") {
        hero.pending = { t: b.from, go: () => {
          sound.swing(false);
          for (const [k, t] of [[0, 0.4], [1, 2.4], [2, 4.4]]) fx.slash(p.x, p.y - 0.06 + k * 0.05, p.z, e.yaw, false, t);
        } };
      } else if (hew) {
        // 무거운 연장: 비스듬히, 옆으로, 위에서 아래로. 쪼개기는 땅을 울린다
        const sx = -Math.sin(e.yaw), sz = -Math.cos(e.yaw);
        hero.pending = { t: b.from + 0.005, go: () => {
          sound.swing(false, heavy);
          fx.hew(p.x, p.y, p.z, e.yaw, hew[0], hew[1]);
          (p.blade.hot > 0 || p.blade.burn > 0) && fx.sparks(p.x + sx * 1.2, p.y + 0.8, p.z + sz * 1.2, 4);
          if (b.clip === "sweep" || b.clip === "great2") fx.slash(p.x, p.y - 0.1, p.z, e.yaw, true);
          if (b.clip === "cleave" || b.clip === "crush" || b.clip === "mace3" || b.clip === "pole4" || b.clip === "great3") fx.slam(p.x + sx * 1.25, p.y, p.z + sz * 1.25, 0.5), sound.land(true), p === p0 && ((shake = 0.05), (shakeX = 0.2), (shakeZ = 1));
        } };
      } else if (b.pull) hero.pending = { t: b.from, go: () => (fx.thrust(p.x, p.y, p.z, e.yaw), sound.swing(true, heavy)) };
      else if (b.clip === "pole3") hero.pending = { t: b.from, go: () => (fx.thrust(p.x, p.y, p.z, e.yaw), sound.swing(true, heavy)) };
      else if (b.kind === "blunt") hero.pending = { t: b.from, go: () => sound.shove() };
      else if (!b.plunge) hero.pending = { t: b.from + (thrust ? 0.03 : 0.005), go: () => (thrust ? fx.thrust(p.x, p.y, p.z, e.yaw) : fx.slash(p.x, p.y, p.z, e.yaw, b.clip === "cut2"), sound.swing(thrust, heavy), (p.blade.hot > 0 || p.blade.burn > 0) && fx.sparks(p.x - Math.sin(e.yaw) * 1.2, p.y + 0.8, p.z - Math.cos(e.yaw) * 1.2, 4)) };
      else hero.pending = { t: b.from, go: () => sound.swing(true, heavy) };
    } else if (e.type === "parry") {
      const own = p;
      fx.sparks(p.x - Math.sin(p.yaw) * 0.6, p.y + 1, p.z - Math.cos(p.yaw) * 0.6, 18), sound.bump(12), number(p.x, p.z, "막았다", "crit", p.y);
      hero.pending = { t: TICK * 3, go: () => (fx.slash(own.x, own.y, own.z, own.yaw, false), sound.swing(false)) };
    } else if (e.type === "guarded") {
      fx.sparks(p.x - Math.sin(p.yaw) * 0.6, p.y + 0.9, p.z - Math.cos(p.yaw) * 0.6, e.broke ? 20 : 10), sound.bump(e.broke ? 16 : 11), number(p.x, p.z, e.broke ? "무너졌다" : "막았다", e.broke ? "weak" : "crit", p.y), p === p0 && ((shake = e.broke ? 0.12 : 0.05), (shakeX = 1), (shakeZ = 0));
    } else if (e.type === "board") {
      e.who === w.self && say(e.what === "ignite" ? "방패에 불이 붙었다. 물에 젖으면 꺼진다" : e.what === "broke" ? "방패가 부서졌다. 판자 3개와 끈 1개로 고친다" : "방패를 고쳤다");
      e.what === "broke" ? (sound.smash(false), fx.leaves(p.x, p.y + 0.8, p.z, 12, ["#a9744c", "#7d5240", "#b9cbe0"])) : e.what === "ignite" ? sound.ignite() : sound.work();
    } else if (e.type === "cast") {
      const hue = SPELLS[HUE[e.spell] ?? ""], fx0 = -Math.sin(p.yaw), fz0 = -Math.cos(p.yaw);
      if (hue) fx.motes(p.x + fx0 * 0.7, p.y + 0.8, p.z + fz0 * 0.7, 9, hue);
      e.spell === "thorn" ? (sound.tug(), fx.leaves(p.x + fx0 * 2, p.y + 0.5, p.z + fz0 * 2, 10, SPELLS.leaf)) : e.spell === "roots" ? sound.dig() : e.spell === "smoke" ? sound.shove() : e.spell === "knife" ? sound.swing(true, 1.3) : e.spell === "smite" ? sound.got(1) : e.spell === "roar" ? (sound.boom(), e.who === w.self && ((shake = 0.08), (shakeX = 1), (shakeZ = 0.4))) : HUE[e.spell] === "song" ? (sound.got(0), sound.got(2)) : HUE[e.spell] === "fire" ? sound.ignite() : HUE[e.spell] === "frost" ? sound.frost() : sound.glow();
    } else if (e.type === "fizzle") fx.motes(e.x, e.y, e.z, 10, SPELLS[e.kind === "ball" ? "fire" : e.kind === "knife" ? "smoke" : e.kind]), e.kind === "knife" && sound.bump(3);
    else if (e.type === "ray") rays.push({ x: e.x, y: e.y, z: e.z, t: 0 }), fx.motes(e.x, e.y + 0.3, e.z, 14, SPELLS.holy), sound.got(1);
    else if (e.type === "bless") { const o = w.players.find((q) => q.id === e.who); if (o) fx.motes(o.x, o.y + 0.4, o.z, 20, SPELLS.holy), sound.got(1); }
    else if (e.type === "wave") { const o = w.players.find((q) => q.id === e.who); if (o) for (let k = 0; k < 14; k++) { const a = o.yaw + (k / 13 - 0.5) * Math.min(6.28, e.arc), d = e.r * (0.45 + 0.5 * ((k * 7) % 5) / 5); fx.motes(o.x - Math.sin(a) * d, o.y + 0.5, o.z - Math.cos(a) * d, 2, o.act === "blow" && o.move?.art === "roar" ? ["#ffe08a", "#f5792a"] : SPELLS.song); } }
    else if (e.type === "hexed") fx.motes(body(e.target).x, body(e.target).y + 0.5, body(e.target).z, 20, SPELLS.dark), sound.glow();
    else if (e.type === "leech") { for (let k = 0; k < 8; k++) fx.motes(p.x + (e.x - p.x) * (k / 8), e.y + 0.2, p.z + (e.z - p.z) * (k / 8), 2, ["#e2504d", "#8a5cc0", "#ffaca0"]); sound.jelly(0.7); }
    else if (e.type === "nock") sound.creak(false);
    else if (e.type === "shot") sound.swing(true, 1.25), fx.dust(e.x, e.z, p.y);
    else if (e.type === "thunk") Math.hypot(e.x - p0.x, e.z - p0.z) < 14 && sound.bump(e.hard ? 6 : 3), e.hard && fx.sparks(e.x, e.y, e.z, 5);
    else if (e.type === "snap") fx.leaves(e.x, e.y, e.z, 4, ["#c89a5e", "#a9744c", "#e2504d"]);
    else if (e.type === "roll") (hero.pending = null), sound.roll(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "jump") sound.jump(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "land") (hero.pending = null), sound.land(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "slam") sound.land(true), fx.slam(p.x, p.y, p.z), (shake = 0.09), (shakeX = 0.3), (shakeZ = 1);
    else if (e.type === "shove") sound.shove();
    else if (e.type === "throw") sound.shove();
    else if (e.type === "uproot") {
      // 자리에 있던 모습을 걷고, 같은 자리에서 들려 오르게 한다
      const n = fixAt(e.target);
      if (n >= 0 && n < farm.fixed.length) scarOf(n).hide = true;
      yard(w), propOf(e.body)?.stand.position.set(e.x, e.y, e.z);
      fx.dust(e.x, e.z, e.y), body(e.body).kind === "bush" || body(e.body).kind === "sign" || body(e.body).kind === "mailbox" ? (sound.tug(), fx.leaves(e.x, 0.15, e.z, 14, ["#7d5240", "#5e3a2e", "#a9744c"])) : sound.lift();
    } else if (e.type === "tow") { const o = e.target < 0 ? w.players.find((q) => q.id === -e.target) : body(e.target); sound.tug(), o && fx.dust(o.x, o.z, o.y); }
    else if (e.type === "pound") sound.bump(e.power), fx.dust(e.x, e.z, e.y), e.who === w.self && (shake = Math.max(shake, 0.02 + e.power * 0.005));
    else if (e.type === "lift" || e.type === "put") {
      const d = propOf(e.target);
      if (d?.stand.visible) moving.set(e.target, { t: 0, from: d.stand.position.clone() });
      sound.lift();
    }
    else if (e.type === "full") say("내려놓을 자리가 없다");
    else if (e.type === "bed") sound.work(), fx.dust(e.x, e.z), e.bed === "paddy" && (sound.splash(), fx.drip(e.x, 0.3, e.z, 10, 0.7));
    else if (e.type === "many") number(e.x, e.z, `+${e.n}`, "heal", 0.2);
    else if (e.type === "giant") say(`밤사이 큰 작물로 뭉쳤다: ${ITEM[e.crop as Item].name}`, 6);
    else if (e.type === "heavy") say(`너무 무겁다 (${e.mass}kg, ${e.limit}kg까지)`);
    else if (e.type === "spawn" || e.type === "hop" || e.type === "crouch" || e.type === "leap" || e.type === "splat" || e.type === "slain") {
      const b = body(e.target), g = gelOf(e.target), near = Math.hypot(b.x - p.x, b.z - p.z) < 11;
      if (e.type === "splat") {
        if (near) sound.splat(), (shake = Math.max(shake, 0.05)), (shakeX = 0.2), (shakeZ = 1);
        if (g) g.vy = -7;
        fx.goo(b.x, 0.2, b.z, 0, 0, 16, b.foe!.soak);
      } else if (e.type === "slain") {
        sound.splat(), sound.crit();
        fx.goo(b.x, 0.4, b.z, 0, 0, 34, b.foe!.soak), fx.slam(b.x, 0, b.z);
        if (g) (g.id = -1), (g.actor.group.visible = false);
      } else if (e.type !== "spawn" && near) sound.jelly(e.type === "crouch" ? 0.7 : e.type === "leap" ? 1.3 : 1);
    } else if (e.type === "got") sound.got(e.loot === "core" ? 1 : 0), fx.sparks(p.x, p.y + 0.9, p.z, 3), e.n && number(p.x, p.z, `+${e.n}`, "heal", 0.2);
    else if (e.type === "first") e.who === w.self && say(`도감에 새로 적었다: ${CROPS[e.crop].name}`, 4);
    else if (e.type === "hit") {
      const foe = !!body(e.target).foe, g = gelOf(e.target);
      fx.hit(e.x, e.y, e.z, e.dx, e.dz, e.precise && !e.weak);
      if (foe) fx.goo(e.x, e.y + 0.4, e.z, e.dx, e.dz, e.crit ? 20 : e.weak ? 4 : 10, body(e.target).foe!.soak);
      if (g) (g.vy += e.crit ? -9 : e.weak ? -3 : -6), (g.pop = e.crit ? 1 : 0.4);
      if (e.crit) fx.sparks(e.x, e.y + 0.4, e.z, 16), sound.crit();
      else if (e.weak) sound.dull(), sound.jelly(0.8);
      if (e.fire) fx.sparks(e.x, e.y + 0.9, e.z, 8);
      if (!e.weak && !e.crit) sound.hit(e.precise);
      number(e.x, e.z, String(e.amount), e.crit ? "crit" : e.weak ? "weak" : e.kind, e.y);
      if (p.weapon.tool && fix >= 0) sound.chop(body(e.target).mat === "stone");
      if (e.fire) number(e.x + 0.3, e.z, `+${e.fire}`, "fire", e.y - 0.3);
      (shake = e.crit ? 0.12 : e.weak ? 0.02 : e.precise ? 0.075 : 0.045), (shakeX = e.dx), (shakeZ = e.dz);
      propOf(e.target)?.actor.flash(1);
    } else if (e.type === "bump") sound.bump(e.power), e.power > 5 && fx.dust(e.x, e.z, e.y);
    else if (e.type === "cut") fx.cut(e.x, e.y, e.z, e.x - p.x, e.z - p.z), sound.cut(), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "ash" && wild(e.target) < 0) fx.scorch(e.x, 0, e.z, 0.7), fx.smoke(e.x, e.y + 0.3, e.z), fx.ash(e.x, e.y + 0.3, e.z);
    else if (e.type === "ash") fx.char(e.x, e.y, e.z), fx.ash(e.x, e.y, e.z), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "broke") {
      const m = body(e.target).mat;
      fx.shards(e.x, e.y, e.z, m === "clay" ? "clay" : m === "stone" ? "stone" : "wood");
      sound.smash(m === "clay");
      shake = Math.max(shake, 0.06);
    } else if (e.type === "grow") wild(e.target) >= 0 ? growing.set(wild(e.target), 0) : fx.dust(e.x, e.z, e.y);
    else if (e.type === "scorch") fix < 0 && !plant && number(body(e.target).x, body(e.target).z, String(e.amount), "fire");
    else if (e.type === "hurt") number(p.x, p.z, String(e.amount), "me", p.y), e.amount > 4 && (sound.hurt(), (pain = 1), (shake = 0.08), (shakeX = 1), (shakeZ = 0.3));

    else if (e.type === "spent") sound.spent();
    else if (e.type === "splash") {
      const q = w.puddles.find((r) => r.id === e.puddle);
      if (q) fx.splash(e.x, q.y ?? 0, e.z, q.liquid === "oil");
      sound.splash();
    } else if (e.type === "change") {
      const at = e.what === "body" ? body(e.id) : p, y = at.y + (e.what === "blade" ? 0.6 : 0.2);
      if (e.change === "ignite" && e.what === "blade") (muted || (stoke = false)), sound.flare(), fx.sparks(p.x, p.y + 0.8, p.z, 16), say("날에 불이 붙었다");
      else if (e.change === "ignite") {
        if (e.what === "player") say("몸에 불이 붙었다! 구르거나, 물을 붓거나, 물에 들어가면 꺼진다");
        if (e.what !== "body" || body(e.id).kind !== "grass" || e.id % 4 === 0) Math.hypot(at.x - p.x, at.z - p.z) < 12 && sound.ignite();
      } else if (e.change === "freeze") {
        if (e.what === "player") say("몸이 얼어붙었다");
        fx.ice(at.x, 0.5, at.z);
      } else if (e.change === "melt") fx.steam(at.x, y, at.z);
      else if (e.change === "glow") (muted || (stoke = false)), sound.glow(), fx.sparks(p.x, p.y + 0.7, p.z, 12), say("날이 달궈졌다");
      else if (e.change === "hiss") sound.hiss(), fx.steam(at.x, y, at.z), fx.steam(at.x + 0.3, y + 0.2, at.z);
      else if (e.change === "out") e.what === "body" && body(e.id).kind === "grass" ? 0 : fx.smoke(at.x, y, at.z), sound.cut();
      else if (e.change === "dry") fx.steam(at.x, y, at.z);
    }
  } catch (err) {
    console.error(e.type, err);
  } finally {
    if (muted) (shake = after.shake), (pain = after.pain);
    else if (shake > after.shake) shake = after.shake + (shake - after.shake) * sound.near;
    sound.near = 1;
    muted = false;
  }
  for (const h of [myself, ...others.values()]) {
    const p = w.players.find((q) => q.id === h.id);
    if (!p || p.act !== "blow") h.pending = null;
    else if (h.pending && p.still <= 0 && (h.pending.t -= TICK) <= 0) { const v = h.me.group.position; (sound.near = h === myself ? 1 : loudness(v.x, v.z)), ((q) => ((h.pending = null), q.go()))(h.pending), (sound.near = 1); }
  }
  hero = myself;
}

// ---- 알림과 할 수 있는 일
function say(text: string, time = 2.4): void {
  if (muted) return;
  $("#say").textContent = text;
  fade = time;
}
let zone = "", mark: Parameters<Fx["aim"]>[0][number] | null = null;
const put = (el: HTMLElement, html: string) => el.dataset.now !== html && ((el.dataset.now = html), (el.innerHTML = html));
let forceShown: Power | undefined | null = null;
const skillKeys = [...document.querySelectorAll<HTMLElement>("#skills button")];
const press = (el: Element, on: boolean) => el.classList.toggle("aim", on);
skillKeys.forEach((b) => b.insertAdjacentHTML("afterbegin", "<i></i>"));
/** 지금 손에 든 장비에 끼운 스킬. 다른 것을 고르고 있으면 없다. */
const armed = (p: Player): (ArtId | "")[] => (p.weapon.arm && bag.now === p.weapon.arm ? setOf(p) : []);
/** 안내 상자를 그 자리 위에 띄운다. 내 머리를 덮거나 다른 상자와 겹치면 그 위로 비켜 올린다. */
function pin(el: HTMLElement, x: number, y: number, z: number, other: HTMLElement | null = null): void {
  const px = (v: THREE.Vector3): [number, number] => (v.project(camera), [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]);
  const [cx, bottom] = px(at.set(x, y, z)), W = (el.offsetWidth * HUD.k) / 2, H = el.offsetHeight * HUD.k, me0 = me.group.position;
  const [hx, top] = px(at.set(me0.x, me0.y + 1.95, me0.z)), [, chin] = px(at.set(me0.x, me0.y + 1.05, me0.z)), half = (chin - top) * 0.75;
  let by = bottom;
  if (Math.abs(cx - hx) < W + half && by > top && by - H < chin) by = top - 4;
  if (other) {
    const q = other.getBoundingClientRect();
    if (cx + W > q.left && cx - W < q.right && by > q.top && by - H < q.bottom) by = q.top - 4;
  }
  el.style.transform = `translate(${cx}px, ${by}px) translate(-50%, -100%) scale(${HUD.k})`;
}
function offer(w: World): void {
  const p = w.me, held = p.hold >= 0 ? w.bodies[p.hold] : null, hot = p.blade.hot, act = keyOf("act"), o = held ? null : options0(w), best = o && usual(o);
  let html = "";
  const full = (held?.fill?.kg ?? 0) > 0.5, lift = keyOf("grab"), able = !held && !p.tow && ring.hidden && !p.air && (p.act === "none" || p.act === "heat") ? w.nearest(p) : null, how = able ? w.grasp(p, able) : "", grabs = how ? able : null, verb = able && isTile(able) ? "뽑아서 가방에" : how === "haul" ? "끌기" : how === "pull" ? "뽑아 들기" : "들기";
  if (aiming && held) html = aiming.pour ? `${icon("pour")}떼면 붓는다` : `${icon("throw")}떼면 던진다 <b>${aiming.far.toFixed(1)}칸</b> (${throwFar(p.stats.str * perk(p, "fling"), held.mass).toFixed(0)}칸까지)`;
  else if (held && douse(w)) html = `<b>${act}</b>${icon("pour")}톡 눌러 몸의 불 끄기`;
  else if (held) html = `${w.canDraw(p) ? `<b>${act}</b>${icon("draw")}톡 눌러 뜨기` : w.packable(held) === "" ? `<b>${act}</b>${icon("stow")}톡 눌러 가방에 넣기` : ""}${full ? `<b>${act}</b>${icon("pour")}누른 채 끌어 붓기` : ""}<b>${lift}</b>${icon("put")}톡 눌러 놓기${icon("throw")}누른 채 끌어 던지기${held.mass > 1 && !full ? `<b>${keyName(options.bind.use[0])}</b>${icon("shove")}내려치기` : ""}`;
  else if (p.tow) html = `<b>${lift}</b>${icon("put")}${p.tow.id < 0 ? "동료를 끌고 있다. 놓기" : "끌고 있다. 놓기"}`;
  else if (p.job?.deed === "pump") html = `${icon("pump")}펌프질하는 중. 움직이면 멈춘다`;
  else if (p.job?.deed === "craft") html = `${icon(p.job.item as Icon)}${ITEM[p.job.item!].name} 만드는 중${p.job.more ? `, ${p.job.more}번 더` : ""}`;
  else if (p.act === "heat") html = icon("heat") + (p.weapon.blows[0].shot ? (p.blade.burn > 0 ? "화살촉에 불이 붙었다" : "화살촉에 불을 붙이는 중") : hot > 0 ? "날이 뜨겁게 달아올랐다" : `달구는 중 ${Math.min(99, Math.round((p.blade.heat / 1.5) * 100))}%`);
  put($("#offer"), html);
  $("#offer").hidden = !html || !ring.hidden;
  const mine = armed(p);
  $("#skills").hidden = !mine.some(Boolean) || !!held;
  const kin = kinOf(p), force = kin?.power, stock = leftOf(p);
  if (force !== forceShown) (forceShown = force), ($("#power").hidden = !force), force && (($("#power i").innerHTML = icon(force === "breath" && p.gift === "ice" ? "frostbreath" : force, 1)), ($("#power span").textContent = POWERS[force].name));
  if (force) $("#power").classList.toggle("off", !!held || stock <= 0), press($("#power"), controls.ready === 3), $("#power").classList.toggle("on", p.act === "power"), put($("#power em"), String(stock));
  skillKeys.forEach((b, i) => (b.classList.toggle("off", !!held || p.tired > 0 || p.stamina <= 0 || !artAt(p, i) || (artAt(p, i)!.mana ?? 0) > (p.mana ?? 0)), press(b, controls.ready === i), (b.hidden = !mine[i]), mine[i] && (put(b.querySelector("i")!, icon(mine[i] as ArtId, 1)), put(b.querySelector("span")!, ARTS[mine[i] as ArtId].short), b.classList.toggle("on", p.act === "blow" && p.move === artAt(p, i)))));
  const now = ZONES.find((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1)?.name ?? "";
  if (now !== zone && (zone = now)) say(now);
  const chips = [(p.ward ?? 0) > 0 && `<b>${icon("ward")}${Math.ceil(p.ward!)}</b>`, hot > 0 && `<b>${icon("hot")}${Math.ceil(hot)}</b>`, p.state.burn > 0 && `<b>${icon("burn")}불탐</b>`, p.state.wet > 0 && `<b>${icon("wet")}${Math.ceil(p.state.wet)}</b>`, p.blade.burn > 0 && `<b>${icon("flame")}${Math.ceil(p.blade.burn)}</b>`, (p.blade.oil ?? 0) > 0 && `<b>${icon("coat")}${Math.ceil(p.blade.oil!)}</b>`, (p.state.ice ?? 0) > 0 && `<b>${icon("ice")}</b>`, p.cold >= 0.5 && `<b>${icon("ice")}추움</b>`, p.sweat && `<b>${icon("sun")}더움</b>`, (p.state.oil ?? 0) > 0 && `<b>${icon("tar")}${Math.ceil(p.state.oil!)}</b>`].filter(Boolean).join("");
  put($("#chips"), chips);
  // 앞의 것 위에 할 일을 띄운다
  const f = !held && o && !aiming && ring.hidden && !p.air && (p.act === "none" || p.act === "heat") && best && (best.ok || best.deed === "sleep" || best.deed === "water" || best.deed === "plant" || best.deed === "harvest") ? best : null, spotted = f && w.offers(p, undefined, ringMark);
  $("#focus").hidden = !f;
  mark = null;
  if (f && spotted) {
    const b = spotted.target, q = spotted.place, fx0 = q?.x ?? b?.x ?? p.x, fz0 = q?.z ?? b?.z ?? p.z, high = q ? 2 : b ? Math.min(2.2, b.gone > 0 ? 0.3 : b.h * (b.grown && b.grown < 1 ? b.grown : 1)) : 0.4;
    put($("#focus"), `<b>${keyOf("act")}</b>${icon(f.deed)}${f.name}${f.note ? `<small>${f.note}</small>` : ""}${b && b === grabs ? `<b class="also">${lift}</b>${icon("lift")}${verb}` : ""}`);
    $("#focus").classList.toggle("no", !f.ok);
    pin($("#focus"), fx0, high + 0.35, fz0);
    if (b && b.r < 1) mark = { x: b.x, y: 0, z: b.z, r: Math.max(0.34, b.r + 0.12), kind: "good" };
  }
  // 들 수 있는 것이 상호작용할 것과 다르면 그 위에 따로 띄운다
  const apart = grabs && !(f && spotted?.target === grabs) ? grabs : null;
  $("#grabtag").hidden = !apart;
  if (apart) {
    put($("#grabtag"), `<b>${lift}</b>${icon("lift")}${verb}<small>${kg(w.heft(apart))}${how === "haul" ? (w.heft(apart) > MOST_STAT * 4 ? ", 혼자서는 들 수 없다" : `, 근력 ${Math.ceil(w.heft(apart) / 4)}부터 들 수 있다`) : ""}</small>`);
    pin($("#grabtag"), apart.x, apart.y + Math.min(2.2, apart.h) + 0.3, apart.z, f ? $("#focus") : null);
    mark ??= { x: apart.x, y: apart.y, z: apart.z, r: apart.r + 0.12, kind: "good" };
  }
  const put1 = held ? null : setting();
  const laying = !held && bag.now && !isTool(bag.now) && laysOut(bag.now) && (bag.now !== "straw" || (!!pointAt && !!w.plotAt(...pointAt))) ? bag.now : null;
  if (laying && !html && p.act === "none") put($("#offer"), `<b>${keyName(options.bind.use[0])}</b>${icon("lay")}누른 채 끌면 ${ITEM[laying].floor || spreads(laying) ? "넓게" : "한 줄로"} 놓인다 <small>${p.bag[laying]}개 남음</small>${ITEM[laying].tile === "gate" ? `<b>${keyOf("skill3")}</b>돌리기` : ""}`), ($("#offer").hidden = !ring.hidden);
  const small = !held && !put1 && !able && !laying ? palm(w) : null;
  if (small && !html && p.act === "none" && !ITEM[small].seed) put($("#offer"), `<b>${lift}</b>${icon("lift")}${ITEM[small].name} 쥐기`), ($("#offer").hidden = !ring.hidden);
  if (put1 && !html && p.act === "none") put($("#offer"), `${able || !w.handy(p, put1) ? "" : `<b>${lift}</b>${icon("lift")}꺼내 들기`}<b>${keyOf("skill3")}</b>돌리기`), ($("#offer").hidden = !ring.hidden);
  bag.draw(w), book.draw(w), calendar.draw(w), develop();
  if (!!w.me.down !== wasDown && (wasDown = !!w.me.down)) setDown();
  station.draw(w);
  gateway(w);
  shop.draw(w);
  hint.draw(w);
  if (!$("#bagwho").hidden) put($("#bagwho"), sheet(w));
  if (gear.open) gear.draw(w), booth.step(renderer);
  // 시계
  const m = Math.floor(w.clock / 10) * 10, h = Math.floor(m / 60) % 24, half = h < 12 ? "오전" : "오후", k = (w.clock - DAY.from) / (DAY.to - DAY.from);
  put($("#date"), `${dateName(w.day)} (${"월화수목금토일"[(w.day - 1) % 7]})`);
  put($("#time"), `${half} ${h % 12 || 12}:${String(m % 60).padStart(2, "0")}`);
  put($("#money"), `${icon("coin")}${w.money}`);
  put($("#orb"), icon(w.clock > 1212 ? "moon" : "sun"));
  $("#orb").style.left = `${8 + k * 84}%`;
  $("#orb").style.bottom = `${10 + Math.sin(Math.PI * ((w.clock > 1212 ? (w.clock - 1212) / 400 : (w.clock - 340) / 890))) * 52}%`;
  // 맑은 날은 해와 달의 그림으로 넉넉하다. 흐리면 해가 옅어진다
  $("#orb").style.opacity = `${1 - weather.cloud * 0.65}`;
  put($("#sky"), w.seasons && skyNow(w) !== "sun" ? icon(`w-${skyNow(w)}` as Icon) : "");
  put($("#temp"), w.seasons ? `${Math.round(w.me.feels)}도` : "");
  $("#temp").classList.toggle("cold", w.me.feels < 3), $("#temp").classList.toggle("hot", w.me.feels >= HOT - 2);
  $("#dial").style.background = `#${(scene.background as THREE.Color).getHexString()}`;
}

const sooty: number[] = [], rolled: number[] = [], QX = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0), QZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
let omen = 0, puff = 0, crack = 0, pain = 0;
/** 밭의 작물마다의 모습. 열쇠는 몸의 번호다. */
const leafy = new Map<number, { char: number; gone: number; shake: number; sx: number; sz: number; back: number; lift: number }>();
const sprig = (id: number) => {
  let v = leafy.get(id);
  if (!v) leafy.set(id, (v = { char: 0, gone: 0, shake: 0, sx: 0, sz: 0, back: 1, lift: 0 }));
  return v;
};
function sprigEvent(e: World["events"][number], b: Body): void {
  const v = sprig(b.id), tint = ["#63b257", "#8cc653", "#a5d177"];
  if (e.type === "grow") Object.assign(v, { char: 0, gone: 0, shake: 0, back: 0 });
  else if (e.type === "cut") fx.leaves(b.x, 0.3, b.z, 10, tint), sound.cut();
  else if (e.type === "ash") fx.scorch(b.x, 0, b.z, 0.5), fx.ash(b.x, 0.2, b.z), fx.smoke(b.x, 0.3, b.z, 0.4), Object.assign(v, { char: 0, gone: 0 });
  else if (e.type === "till") sound.dig(), fx.dust(e.x, e.z), fx.leaves(e.x, 0.1, e.z, 12, ["#7d5240", "#5e3a2e", "#a9744c"]);
}
function crops(dt: number, w: World, burning: Fire[]): void {
  const cold = w.seasons ? seasonOf(w.day) : -1, wet = w.plots.filter((b) => b.bed === "paddy"), has = new Set(wet.map((b) => `${b.x},${b.z}`)), list: Sprig[] = [];
  plants.ground(w.plots.filter((b) => !b.bed || b.bed === "paddy").map((b) => ({ x: b.x, z: b.z, moist: !!b.moist || b.bed === "paddy", rich: b.rich })));
  plants.flood(wet, dt, cold === WINTER ? 1 : 0, w.force("rain", "storm"));
  const still = { size: 1, tx: 0, tz: 0, lift: 0, char: 0, gone: 0 };
  for (const b of w.plots) {
    const bed = b.bed ?? "soil";
    if (bed === "log" || bed === "pot") list.push({ ...still, model: `bed-${bed}`, x: b.x, z: b.z, turn: bed === "log" ? (((b.x * 7.7 + b.z * 3.1) % 1) - 0.5) * 0.3 : 0 });
    // 논둑은 이웃한 논이 없는 쪽에만 있다
    if (bed === "paddy") for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) if (!has.has(`${b.x + dx},${b.z + dz}`)) list.push({ ...still, model: "bed-rim", x: b.x + dx * 0.5, z: b.z + dz * 0.5, turn: dx ? Math.PI / 2 : 0 });
    if (b.gone > 0) continue;
    const v = sprig(b.id), id = b.fix!.name as Crop, c = CROPS[id], g = b.grown ?? 1, lit = b.state.burn > 0, tall = b.giant ? 1.3 : b.h;
    if (lit) {
      const k = 1 - b.state.burn / lastOf(b);
      (v.char = Math.max(v.char, Math.min(1, k * 1.7))), (v.gone = Math.max(v.gone, Math.max(0, (k - 0.42) / 0.58) * 0.96));
      for (let q = 0; q < 2; q++) burning.push({ x: b.x + Math.cos(q * 2.4 + b.id) * 0.16, y: tall * (0.2 + 0.35 * q), z: b.z + Math.sin(q * 2.4 + b.id) * 0.16, s: 0.55 * (1 - v.gone * 0.4) });
    } else (v.char = Math.max(0, v.char - dt / 14)), (v.gone = Math.max(0, v.gone - dt / 14));
    v.shake = Math.max(0, v.shake - dt * 2.6);
    v.back = Math.min(1, v.back + dt * 2);
    const q = Math.sin((1 - v.shake) * 26) * v.shake * v.shake * (c.form === "tree" ? 0.03 : 0.09), at = stageOf(id, g), [seat, fit] = SEAT[bed], own = ((b.x * 12.9 + b.z * 78.2) % 1 + 1) % 1;
    // 잎이 지는 나무와 덤불은 겨울에 가지만 남고, 해마다 나는 풀은 겨울에 누렇게 눕는다
    const woody = c.form === "tree" || c.form === "shrub", asleep = cold === WINTER && c.year && bed !== "pot" && !c.when.includes(WINTER), dry = asleep && !woody;
    const size = at.size * fit * (b.giant ? 2.5 : 1) * (0.94 + own * 0.12) * (dry ? 0.7 : 1) * (v.back * (2 - v.back));
    list.push({ model: at.model, x: b.x, z: b.z, turn: (own - 0.5) * (c.trellis || bed === "log" ? 0.12 : woody ? 6 : 1.2), size, tx: v.sx * q, tz: -v.sz * q, lift: v.lift + (bed === "shore" ? -Math.min(id === "waterlily" ? 0.13 : 0.26, POND?.bed(b.x, b.z) ?? 0) : seat), char: b.dead || dry ? -1 : v.char, gone: v.gone > 0 ? v.gone : asleep && woody && !EVER.has(id) ? 1 : at.bare ? -1 : 0 });
    v.lift = 0;
  }
  works.sprigs(w.tiles, dt, sky.night, list, (b) => (b.state.burn > 0 ? Math.max(0.08, 1 - b.state.burn / lastOf(b)) : 0), w.turning(), w.day);
  for (const b of w.tiles) if (b.gone <= 0) {
    if (b.state.burn > 0) for (let q = 0; q < 2; q++) burning.push({ x: b.x + (q - 0.5) * 0.3, y: b.h * (0.25 + 0.4 * q), z: b.z, s: 0.6, key: `t${b.id}${q}` });
    else if (b.fix!.name === "lamp" && sky.night > 0.12) burning.push({ x: b.x + LANTERN[0], y: LANTERN[1] - 0.08, z: b.z, s: 0.4, key: `t${b.id}`, lamp: true });
  }
  plants.pave(w.floors, w.floorsN);
  plants.draw(list);
}

// ---- 일: 시작할 때와 결과가 나는 때의 소리와 이펙트
function jobStart(deed: keyof typeof JOBS): void {
  if (deed === "till") sound.swing(false);
  else if (deed === "cook") sound.crackle(0.6);
}
function jobDone(deed: keyof typeof JOBS, target: number, w: World, p: Player): void {
  const b = w.bodies[target], j = p.job, x = j?.x ?? p.x, z = j?.z ?? p.z, [fx0, fz0] = [p.x + (x - p.x) * 0.6, p.z + (z - p.z) * 0.6];
  if (deed === "harvest") {
    const name = b.fix!.name as keyof typeof CROPS;
    sound.pluck(name);
    const c = CROPS[name];
    if (c.clip === "pull" || c.clip === "dig") fx.dust(b.x, b.z, 0), fx.leaves(b.x, 0.15, b.z, 14, ["#7d5240", "#5e3a2e", "#a9744c"]);
    else if (c.clip === "fish") sound.splash(), fx.drip(b.x, 0.4, b.z, 12, 0.8);
    else fx.leaves(b.x, c.form === "tree" ? 2 : c.h * 0.7, b.z, c.form === "tree" ? 18 : 8, ["#63b257", "#8cc653", c.sort === "flower" ? "#f7b0d0" : "#9fd76c"]);
    if (!c.many && c.form !== "tree" && !b.giant) number(b.x, b.z, "+1", "heal", 0.2);
  } else if (deed === "fill") sound.splash(), dabble(fx0, fz0), fx.drip(fx0, 0.9, fz0, 12, 0.8), say(p.can >= CAN ? "물뿌리개를 가득 채웠다" : `물뿌리개에 ${p.can}번 뿌릴 물을 담았다`);
  else if (deed === "draw") {
    const oil = w.bodies[p.hold]?.fill?.liquid === "oil";
    sound.splash(), fx.drip(fx0, 0.8, fz0, 18, 1, 1, oil);
  } else if (deed === "wash") sound.splash(), dabble(fx0, fz0), fx.drip(p.x, p.y + 1.6, p.z, 16, 0.9);
  else if (deed === "ship") sound.work(), muted || bag.show("ship");
  else if (deed === "open") sound.work(), peeked.set(target, performance.now() + 1400), muted || bag.show("chest", target);
  else if (deed === "read") sound.lift(), peruse(w, w.bodies[p.job?.target ?? -1] ?? null);
  else if (deed === "sleep") sound.work();
  else if (deed === "cook") sound.hiss(), fx.smoke(x, 0.8, z, 0.5);
  else if (deed === "rot" || deed === "dig") sound.dig(), fx.leaves(x, 0.7, z, 10, deed === "dig" ? ["#3d2c23", "#4d3a29", "#61492f"] : ["#7fb04f", "#ecc874", "#4f8a45"]);
  else if (deed === "stoke") sound.crackle(1), fx.sparks(x, 0.5, z, 14);
  else if (deed === "raze") sound.dig(), fx.dust(x, z, 0), fx.leaves(x, 0.15, z, 14, ["#7d5240", "#5e3a2e", "#a9744c"]);
  else if (deed === "snuff") sound.hiss(), fx.smoke(x, 0.4, z, 0.5), fx.dust(x, z, 0);
  else if (deed === "coat") sound.work(), fx.drip(p.x - Math.sin(p.yaw) * 0.4, p.y + 0.8, p.z - Math.cos(p.yaw) * 0.4, 8, 0.6, 1, true);
  else if (deed === "plant") sound.work(), fx.leaves(x, 0.1, z, 6, ["#7d5240", "#a9744c"]);
  else if (deed === "water") sound.drip();
}
/** 거두는 동안: 작물이/** 거두는 동안: 작물이 당겨지고 흔들리며, 낫과 거둔 것이 손에 보인다. */
/** 물에 담그는 길: 앞으로 내밀어 물 위에서 내려 담갔다가 들어 올린다. 우물이면 턱을 넘긴다. u는 0..1, tall은 그릇의 높이. */
const reachAt = new THREE.Vector3();
/** 손에 고른 것. 나는 툴바에서, 다른 사람은 보내 온 입력에서 안다. */
const carried = (p: Player): Thing | null => (hero === myself ? bag.now : p.grip === "bare" ? null : p.grip === null ? BLADES[p.tool] : p.grip);
const BLADES = (Object.entries(WIELD) as [Thing, number][]).sort((a, b) => a[1] - b[1]).map(([k]) => k);
function dipping(p: World["players"][0], u: number, from: THREE.Vector3, tall: number, out: THREE.Vector3): void {
  const { x, y, z } = me.group.position, j = p.job!, sx = -Math.sin(p.yaw), sz = -Math.cos(p.yaw), well = PLACES.some((q) => q.kind === "well" && Math.hypot(q.x - j.x, q.z - j.z) < 0.1);
  const tub = world.now!.solid.find((b) => b.fill && !b.by && b.gone <= 0 && Math.hypot(b.x - j.x, b.z - j.z) < 0.02);
  const reach = tub ? Math.max(0.55, Math.hypot(tub.x - x, tub.z - z)) : well ? Math.max(0.6, Math.hypot(j.x - x, j.z - z) - 0.3) : 0.62, over = tub ? tub.h + 0.12 : well ? 0.92 : 0.45, low = tub ? Math.max(0.05, tub.h - 0.35) : well ? 0.42 : -tall * 0.3;
  const ease = (a: number, c: number) => { const k = Math.max(0, Math.min(1, (u - a) / (c - a))); return k * k * (3 - 2 * k); };
  const down = ease(0.28, 0.46) - ease(0.54, 0.72);
  out.copy(from).lerp(reachAt.set(x + sx * reach, y + over + (low - over) * down, z + sz * reach), Math.min(ease(0, 0.28), 1 - ease(0.72, 1)));
}
/** 하고 있는 일의 동작을 돌리고, 거두는 작물을 흔든다. */
function working(w: World, p: World["players"][0], pt: number): void {
  const j = p.job!, t = timing(w, j), k = pt / t.time;
  me.drive(t.clip, k);
  if (j.deed === "craft") {
    // 두드릴 때마다 소리와 부스러기가 난다
    const n = (t.clip === "saw" ? [0.2, 0.4, 0.6, 0.8] : [0.3, 0.5, 0.7]).filter((q) => k >= q).length;
    if (k < 0.1) hero.beat = 0;
    if (n > hero.beat && t.clip === "saw") (hero.beat = n), sound.rasp(), fx.leaves(j.x, p.y + 0.75, j.z, 5, ["#ecd08c", "#d9ab74", "#f3dcae"]);
    if (n > hero.beat && t.clip === "craft") (hero.beat = n), sound.work(), fx.leaves(p.x - Math.sin(p.yaw) * 0.55, p.y + 0.85, p.z - Math.cos(p.yaw) * 0.55, 3, ["#d9ab74", "#a9744c", "#ecc874"]);
  }
  if (j.deed !== "harvest") return;
  const b = w.bodies[j.target], c = CROPS[b.fix!.name as keyof typeof CROPS], v = sprig(b.id), dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1, n = c.beats.filter((q) => k >= q).length;
  if (k < 0.1) hero.beat = 0;
  if (n > hero.beat) {
    hero.beat = n;
    c.clip === "pull" ? sound.tug() : sound.pluck(b.fix!.name);
    if (c.clip !== "pull") (v.shake = 0.8), (v.sx = dx / d), (v.sz = dz / d), fx.leaves(b.x, 0.3, b.z, 2, ["#63b257", "#9fd76c"]);
  }
  // 뽑는 것은 당길 때마다 조금씩 올라온다
  if (c.clip === "pull" && !j.done) v.lift = Math.max(0, Math.sin(((k - 0.17) / 0.18) * Math.PI)) * 0.05 * (k < 0.53 && k > 0.17 ? 1 : 0) + n * 0.025;
}
/** 손에 든 것: 고른 물건이나, 일에 쓰는 도구와 재료. */
/** 머리 위와 앞자리 사이로 옮기는 길. 몸을 뚫지 않게, 내릴 때는 먼저 앞으로 내밀고 올릴 때는 먼저 들어 올린다. */
function arc(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, k: number): void {
  const ease = (v: number) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
  const first = ease(k / 0.6), last = ease((k - 0.55) / 0.45), down = to.y < from.y, flat = down ? first : last, tall = down ? last : first;
  out.set(from.x + (to.x - from.x) * flat, from.y + (to.y - from.y) * tall, from.z + (to.z - from.z) * flat);
}
/** 머리 위로 든 것의 높이. 키에 맞춰 오르내린다. */
const LIFT = 1.92;
/** 방금 들거나 놓은 물건: 화면에서만 잠깐 이어 옮긴다. 물건마다 떠난 자리와 지난 시간. */
const moving = new Map<number, { t: number; from: THREE.Vector3 }>(), SHIFT = 0.2;
/** 손에 고른, 놓을 수 있는 물건. 들어 올린 것과 똑같은 자세로 든다. 다른 일을 하는 동안은 내려 둔다. */
function gearOf(p: Player): Kind | null {
  const t = carried(p), j = p.job;
  return p.hold < 0 && !p.chore && p.act !== "roll" && t && !isTool(t) && (!j || (j.deed === "place" && !j.done)) && world.now!.handy(p, t) ? ITEM[t].place! : null;
}
/** 손에 든 것이 옆구리와 다리에 겹치지 않으려면 오른쪽으로 얼마나 밀어야 하는가. wide는 든 것의 반너비. 팔을 앞으로 뻗었으면 밀지 않는다. */
const off = new THREE.Vector3();
function aside(p: Player, wide: number, r: THREE.Vector3): THREE.Vector3 {
  const b = me.group.position, rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw), dx = r.x - b.x, dz = r.z - b.z, side = dx * rx + dz * rz, ahead = -dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw);
  const need = Math.max(0, 0.23 + wide - side) * Math.max(0, Math.min(1, (0.2 + wide - ahead) / 0.15));
  return off.set(rx * need, 0, rz * need);
}
function handsFull(p: World["players"][0], w: World, pt: number): void {
  const { hammer, saw, can } = hero, inHand = carried(p), j = p.job, crop = j?.deed === "harvest" ? CROPS[w.bodies[j.target].fix!.name as keyof typeof CROPS] : null, idle = !j && p.hold < 0 && !p.chore && p.act !== "roll";
  // 톱질하는 동안에는 톱질대에 통나무가 걸쳐 있다가, 다 켜면 판자가 된다
  const sawing = j?.deed === "craft" && w.bodies[j.target]?.kind === "saw", sawn = sawing && !j!.done;
  // 두 손으로 드는 것(거둔 작물)과 한 손에 드는 것
  const both: Item | null = crop && crop.form !== "tree" && j!.done && pt < crop.time * 0.97 ? crop.item : null;
  const one: Item | null = j ? (j.deed === "craft" ? (sawn ? inWood("trunk", ITEM[j.item!].wood) : j.item!) : (j.deed === "place" && !j.done) || (j.deed === "light" && !j.done) ? (j.item ?? "flint") : j.deed === "cook" ? (j.done ? "roast" : j.item!) : j.deed === "stoke" && !j.done ? j.item! : j.deed === "eat" && pt < 0.62 ? j.item! : null) : idle && p.act !== "shove" && p.act !== "blow" && inHand && !isTool(inHand) ? inHand : null;
  const what = both ?? one;
  for (const [k, a] of hero.prize) a.group.visible = k === what;
  if (what) prizeOf(what).group.visible = true;
  hammer.group.visible = j?.deed === "craft" && w.bodies[j.target]?.kind === "bench";
  saw.group.visible = sawing;
  can.group.visible = j ? j.deed === "water" || j.deed === "fill" : idle && inHand === "can" && p.act === "none";
  if (!what && !hammer.group.visible && !can.group.visible) return;
  me.group.updateMatrixWorld(true);
  const r = me.spot("foreR", new THREE.Vector3(0, -0.27, 0)), l = me.spot("foreL", new THREE.Vector3(0, -0.27, 0)), sx = -Math.sin(p.yaw), sz = -Math.cos(p.yaw), pg = (what ? prizeOf(what) : hammer).group;
  // 거둔 것은 자란 자리에서 손으로 딸려 온다. 낫으로 벤 것은 왼팔로 받아 안고, 뽑거나 딴 것은 두 손에 든다. 끝에는 가방으로 들어가며 작아진다
  let tuck = 1;
  if (both) {
    const from = w.bodies[j!.target], u = Math.max(0, Math.min(1, (pt - crop!.at) / (crop!.time * 0.2))), k = u * u * (3 - 2 * u);
    if (crop!.sickle) pg.position.copy(l).add(hand.set(sx * 0.2 + sz * 0.05, -0.02, sz * 0.2 - sx * 0.05));
    else pg.position.copy(r).add(l).multiplyScalar(0.5).add(hand.set(sx * 0.12, crop!.clip === "pull" ? -0.42 : -0.12, sz * 0.12));
    if (crop!.clip !== "pull") pg.position.lerp(hand.set(from.x, from.y + (crop!.clip === "snip" ? crop!.h * 0.6 : Math.min(0.3, crop!.h * 0.5)), from.z), 1 - k);
    // 긴 것은 조금 줄이고 낮추어 얼굴을 가리지 않게 든다
    const tall = prizeOf(both).girth().y * 2, fit = Math.min(1, 0.6 / Math.max(0.01, tall)) * Math.min(1, me.size + 0.05);
    if (crop!.clip !== "pull") pg.position.y -= Math.max(0, tall * fit - 0.32) * 0.85 * k, pg.position.add(hand.set(sx, 0, sz).multiplyScalar(Math.max(0, tall * fit - 0.36) * 0.4 * k));
    tuck = Math.min(1, (crop!.time * 0.97 - pt) / (crop!.time * 0.12)) * fit;
  }
  if (!both && one) {
    // 넓은 것일수록 몸에서 떼어 든다: 옆구리와 다리 바깥에 오도록 손에서 오른쪽으로 민다
    const g = prizeOf(one).girth(), k = ITEM[one].place ? 0.42 / Math.max(0.42, KINDS[ITEM[one].place!].h) : 1, wide = Math.max(g.x, g.z) * k;
    pg.position.copy(r).add(aside(p, wide, r)).add(hand.set(sx * 0.1, -0.1, sz * 0.1));
  }
  pg.rotation.set(0, p.yaw + Math.PI, 0);
  const gear = gearOf(p);
  if (gear && what) {
    // 가벼운 것은 왼손에 쥐고, 무거운 것은 두 손으로 머리 위에 든다. 놓는 동안에는 그 자리로 내려간다
    const b = me.group.position;
    pg.scale.setScalar(1);
    KINDS[gear].mass < 3 ? (pg.position.copy(me.spot("foreL", hand.set(0, -0.26, 0))).y -= gear === "torch" ? 0.19 : 0.22) : pg.position.set(b.x, b.y + LIFT * me.size, b.z);
    if (j) pg.rotation.set(0, j.turn ?? 0, 0), arc(pg.position, pg.position, hand.set(j.x, p.y, j.z), Math.min(1, pt / timing(w, j).at));
    else gear === "torch" ? pg.rotation.set(-0.3, me.group.rotation.y, 0.1, "YXZ") : pg.rotation.set(0, 0, 0);
    return;
  }
  // 꼬치는 불 쪽으로 눕혀 돌린다
  if (j?.deed === "cook") {
    pg.rotation.set(j.done ? 0.3 : 1.25, p.yaw, 0, "YXZ");
    if (!j.done) pg.rotateY(pt * 3), pg.position.add(hand.set(sx * 0.55, 0.06, sz * 0.55)), (pg.position.y = Math.min(pg.position.y, p.y + 0.52 * me.size));
  }
  // 먹는 것은 얼굴 속이 아니라 입 앞에 둔다
  if (j?.deed === "eat") pg.position.set(me.group.position.x + sx * 0.54, p.y + 1.36 * me.size, me.group.position.z + sz * 0.54);
  // 큰 세간은 줄여서 든다. 만드는 동안에는 두 손 앞에서 모양이 잡혀 간다
  const large = what && ITEM[what].place ? 0.42 / Math.max(0.42, KINDS[ITEM[what].place!].h) : 1;
  if (sawing) {
    const h = w.bodies[j!.target], turn = h.turn ?? 0, k = pt / timing(w, j!).time;
    pg.visible = true;
    pg.position.set(h.x, h.y + h.h, h.z);
    if (sawn) pg.scale.setScalar(0.62), pg.quaternion.setFromEuler(new THREE.Euler(0, turn, 0)).multiply(QZ), pg.position.add(hand.set(0.29, 0.2, 0).applyAxisAngle(UP, turn));
    else pg.rotation.set(0, turn, 0), pg.scale.setScalar(1 - 0.6 * Math.max(0, (k - 0.92) / 0.08));
    // 톱은 손을 따라 앞뒤로 움직이고, 날은 통나무 쪽을 본다
    saw.group.position.copy(r);
    saw.group.rotation.set(-0.35, p.yaw, 0, "YXZ");
    return;
  }
  if (j?.deed === "craft") {
    const k = pt / timing(w, j).time, fire = w.bodies[j.target]?.kind === "campfire", ahead = Math.max(fire ? 0.62 : 0.56, 0.62 + prizeOf(what!).girth().z * large) + (stout(me) - 1) * 0.6;
    pg.position.set(me.group.position.x + sx * ahead, p.y + (fire ? 0.42 : hammer.group.visible ? 0.8 : 0.72) * Math.min(1, me.size), me.group.position.z + sz * ahead);
    pg.visible = k > 0.12;
    pg.scale.setScalar(large * (0.35 + 0.65 * Math.min(1, k / 0.8)));
    hammer.group.position.copy(r);
    me.bone("foreR")?.getWorldQuaternion(hammer.group.quaternion);
    hammer.group.rotateX(Math.PI / 2);
    return;
  }
  pg.scale.setScalar(large * tuck * (j?.deed === "eat" ? 0.7 - 0.3 * Math.min(1, pt / 0.62) : j?.deed === "cook" || !j ? Math.min(1, me.size + 0.05) : 1));
  can.group.position.copy(r).add(aside(p, 0.16, r));
  if (j?.deed === "fill") dipping(p, pt / JOBS.fill.time!, r, 0.4, can.group.position);
  can.group.rotation.set(j?.deed === "water" ? -0.7 : j?.deed === "fill" && pt < 0.55 ? 0.5 : 0, me.group.rotation.y, 0, "YXZ");
  if (j?.deed === "water" && pt > 0.16 && pt < 0.6 && beats(60)) fx.drip(r.x + (j.x - r.x) * 0.55, r.y - 0.12, r.z + (j.z - r.z) * 0.55, beats(60) * 2, 0.5, 0.75);
}
/** 슬라임의 몸: 용수철처럼 눌리고 늘어난다. 부피는 그대로다. */
function jelly(dt: number, w: World, burning: Fire[], marks: Parameters<Fx["aim"]>[0]): void {
  const foes = w.bodies.filter((b) => b.foe && b.gone <= 0);
  for (const g of gels) if (g.id >= 0 && !foes.some((b) => b.id === g.id)) (g.id = -1), (g.actor.group.visible = false);
  for (const b of foes) {
    const f = b.foe as Foe;
    let g = gels.find((q) => q.id === b.id);
    if (!g) {
      if (!(g = gels.find((q) => q.id < 0))) continue;
      Object.assign(g, { id: b.id, sy: 0.05, vy: 0, size: 0.4, pop: 0 });
      g.actor.group.rotation.y = f.yaw;
      g.actor.group.visible = true;
    }
    const rest = { idle: 1, ready: 0.74, hop: 1 + Math.min(0.28, Math.abs(b.vy) * 0.05), crouch: 0.56, leap: 1.08 + Math.min(0.24, Math.abs(b.vy) * 0.035), splat: 0.44, stun: 0.84 }[f.mood];
    if (b.still <= 0 && !b.state.ice) {
      const n = 4;
      for (let k = 0; k < n; k++) (g.vy += ((rest - g.sy) * 190 - g.vy * 9) * (dt / n)), (g.sy = Math.max(0.28, Math.min(1.6, g.sy + g.vy * (dt / n))));
      g.pop = Math.max(0, g.pop - dt * 3);
    }
    // 상할수록 젤리가 떨어져 나가 작아진다
    b.state.ice ? g.actor.tint("ice", 1) : g.actor.tint(f.soak, f.full);
    g.size += (0.7 + 0.34 * (b.left / 40) - g.size) * Math.min(1, dt * 7);
    const wide = 1 / Math.sqrt(g.sy), jolt = b.still > 0 ? Math.sin(performance.now() / 9) * 0.04 : f.mood === "crouch" && !b.state.ice ? Math.sin(performance.now() / 24) * 0.018 : 0, o = g.actor.group;
    o.position.copy(glide(b.id, b, wade(b), dt)), (o.position.x += jolt);
    const to = f.yaw;
    o.rotation.y += Math.atan2(Math.sin(to - o.rotation.y), Math.cos(to - o.rotation.y)) * Math.min(1, dt * 9);
    o.scale.set(g.size * wide, g.size * g.sy, g.size * wide);
    g.actor.update(b.still > 0 || b.state.ice ? 0 : dt);
    const core = g.actor.bone("core");
    if (core) {
      // 코어의 자리는 계산이 정한 그대로다. 겨눈 곳과 보이는 곳이 같아야 한다
      const c = Math.cos(o.rotation.y), n = Math.sin(o.rotation.y), k = f.mood === "splat" ? 1.45 : f.mood === "stun" ? 1.2 : 1;
      core.position.set((f.cx * c - f.cz * n) / o.scale.x, (5.8 + (f.mood === "splat" ? 1.8 : Math.sin(f.t * 3) * 0.3)) / 16, (f.cx * n + f.cz * c) / o.scale.z);
      core.scale.set((k * g.size) / o.scale.x, (k * g.size) / o.scale.y, (k * g.size) / o.scale.z).multiplyScalar(1 + g.pop * 0.35);
    }
    if (f.mood === "crouch" || f.mood === "leap") marks.push({ x: f.tx, y: 0, z: f.tz, r: f.mood === "leap" ? w.splash(b) : w.splash(b) * Math.min(1, 0.3 + f.t / f.wait), kind: "danger" });
    if (b.state.burn > 0) burning.push({ x: o.position.x + 0.2, y: o.position.y + 0.4, z: o.position.z + 0.2, s: 0.6, key: `s${b.id}` }, { x: o.position.x - 0.2, y: o.position.y + 0.5, z: o.position.z, s: 0.5, key: `s${b.id}a` });
    if (b.left < b.hp) {
      if (!g.bar) $("#foes").append((g.bar = document.createElement("i")));
      at.set(o.position.x, o.position.y + 1.25 * g.size, o.position.z).project(camera);
      g.bar.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, -50%) scale(${HUD.k})`;
      g.bar.style.setProperty("--k", String(Math.max(0, b.left / b.hp)));
    }
    if (g.bar) g.bar.hidden = b.left >= b.hp;
  }
  for (const g of gels) if (g.id < 0 && g.bar) g.bar.hidden = true;
}
/** 날아가고 박힌 화살. */
const quiver = new Map<number, Actor>(), spareArrows: Actor[] = [], aimAt = new THREE.Vector3();
function volley(w: World, burning: Fire[], k: number): void {
  for (const a of w.arrows) {
    let m = quiver.get(a.id);
    if (!m) quiver.set(a.id, (m = spareArrows.pop() ?? new Actor())), m.group.children.length || void m.wear(["arrow"]), scene.add(m.group);
    const v = Math.hypot(a.vx, a.vy, a.vz) || 1, back = a.stuck ? 0.22 : (1 - k) * TICK * v, [x, y, z] = [a.x - (a.vx / v) * back, a.y - (a.vy / v) * back, a.z - (a.vz / v) * back];
    m.group.position.set(x, y, z), m.group.lookAt(aimAt.set(x - a.vx, y - a.vy, z - a.vz));
    if (a.burn) burning.push({ x, y: y - 0.05, z, s: 0.3, key: `a${a.id}` });
  }
  for (const [id, m] of quiver) if (!w.arrows.some((a: Arrow) => a.id === id)) scene.remove(m.group), quiver.delete(id), spareArrows.push(m);
}
/** 날아가는 주문, 내려온 빛기둥, 자리에 남은 뿌리와 비와 연기. */
const rays: { x: number; y: number; z: number; t: number }[] = [], shots = new Map<number, THREE.Object3D>(), grownRoots = new Map<number, Actor>(), spareKnives: THREE.Object3D[] = [], CUBE = new THREE.BoxGeometry(0.2, 0.2, 0.2);
const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 5, 8, 1, true), new THREE.MeshBasicMaterial({ color: "#fff0b8", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
pillar.visible = false, scene.add(pillar);
function magicks(w: World, dt: number, k: number, burning: Fire[]): void {
  for (const o of w.bolts) {
    let m = shots.get(o.id);
    if (!m) {
      // 던진 단검은 돌려 쓴다
      if (o.kind === "knife") { m = spareKnives.pop(); if (!m) { const a = new Actor(); void a.wear(["knife"]), (m = a.group); } }
      else m = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: SPELLS[o.kind === "ball" ? "fire" : o.kind][1] })), m.scale.setScalar(o.kind === "ball" ? 1.7 : 1);
      shots.set(o.id, m), scene.add(m);
    }
    const back = (1 - k) * TICK, x = o.x - o.vx * back, z = o.z - o.vz * back;
    m.position.set(x, o.y, z);
    if (o.kind === "knife") m.lookAt(x - o.vx, o.y, z - o.vz);
    else {
      (m.rotation.x += dt * 9), (m.rotation.y += dt * 13);
      if (!frozen()) fx.motes(x, o.y - 0.25, z, 1, SPELLS[o.kind === "ball" ? "fire" : o.kind]);
      if (o.kind === "fire" || o.kind === "ball") burning.push({ x, y: o.y - 0.18, z, s: o.kind === "ball" ? 0.62 : 0.36, key: `o${o.id}` });
    }
  }
  for (const [id, m] of shots) if (!w.bolts.some((o) => o.id === id)) scene.remove(m), shots.delete(id), m instanceof THREE.Mesh ? (m.material as THREE.Material).dispose() : spareKnives.push(m);
  const ray = rays[0];
  if (ray) {
    (ray.t += dt), (pillar.visible = true), pillar.position.set(ray.x, ray.y + 2.5, ray.z), ((pillar.material as THREE.MeshBasicMaterial).opacity = 0.6 * Math.max(0, 1 - ray.t / 0.4));
    if (ray.t > 0.4) rays.shift(), (pillar.visible = false);
  }
  for (const q of w.fields) {
    const y = w.walls.land(q.x, q.z);
    if (q.kind === "roots") {
      let a = grownRoots.get(q.id);
      if (!a) grownRoots.set(q.id, (a = new Actor())), void a.wear(["roots"]), scene.add(a.group);
      a.group.position.set(q.x, y - 0.35 * Math.max(0, 1 - q.t / 0.5) - 0.35 * Math.max(0, (q.t - 4.25) / 0.25), q.z);
    } else if (!frozen()) {
      const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * q.r, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
      if (q.kind === "rain") { fx.drip(x, y + 2.6, z, 1, 0.2, 0.9); if (Math.random() < dt * 9) fx.motes(x, y + 0.2, z, 1, SPELLS.leaf); }
      else if (Math.random() < dt * 34) fx.smoke(x, y + 0.2 + Math.random() * 0.8, z, 1.1);
    }
  }
  for (const [id, a] of grownRoots) if (!w.fields.some((q) => q.id === id)) scene.remove(a.group), a.dispose(), grownRoots.delete(id);
  if (beats(10)) {
    for (const b of w.solid) if (b.foe && b.gone <= 0) hexed(w, b) ? fx.motes(b.x, b.y + 0.3, b.z, 1, SPELLS.dark) : napping(w, b) && fx.motes(b.x, b.y + 0.7, b.z, 1, ["#c9d0ff", "#ffffff"]);
    for (const q of w.players) if ((q.ward ?? 0) > 0) fx.motes(q.x, q.y + 0.2, q.z, 1, SPELLS.holy);
  }
  for (const q of w.players) if ((q.blaze ?? 0) > 0 && shielded(q)) {
    // 막을 때는 앞에, 아니면 왼쪽 옆에 방패가 있다
    const [f, l] = q.act === "guard" ? [0.45, 0.05] : [0.2, 0.6], sn = Math.sin(q.yaw), cs = Math.cos(q.yaw);
    burning.push({ x: q.x - sn * f - cs * l, y: q.y + 0.5, z: q.z - cs * f + sn * l, s: 0.36, key: `bd${q.id}` });
  }
}
/** 떨어진 것. 돌며 살짝 떠 있다. */
function loot(w: World): void {
  for (const l of w.loot) {
    if (lootA.has(l.id)) continue;
    const a = (lootOf[l.kind] ??= []).pop() ?? new Actor();
    if (!a.group.children.length) void a.wear([modelOf(l.kind)]);
    a.group.name = l.kind;
    lootA.set(l.id, a.group), (a.group.userData.actor = a);
    scene.add(a.group);
  }
  for (const [id, o] of lootA) {
    const l = w.loot.find((q) => q.id === id && q.t < 1e8);
    if (!l) scene.remove(o), trail.delete(-1 - id), lootA.delete(id), lootOf[o.name].push(o.userData.actor);
    else o.visible = Math.hypot(l.x - view.x, l.z - view.z) < 17, o.position.copy(glide(-1 - id, l, heavyItem(l.kind) ? null : 0.05, drawn[1] - drawn[0])), (o.position.y += 0.06 + (l.y < 0.02 ? Math.sin(l.t * 3) * 0.04 + 0.04 : 0)), o.rotation.set(0, l.t * 1.8, 0), o.scale.setScalar(ITEM[l.kind].place === "log" ? 0.55 : 1.25);
  }
}
/** 지금 하늘의 모습. 비가 그친 뒤면 맑음이다. 밤낮은 시계의 그림이 따로 알려 준다. */
const skyNow = (w: World) => { const k = w.today().kind; return w.force(k) > 0 || k === "wind" || k === "heat" ? k : "sun"; };
/** 우편이 와 있으면 우편함 위에 말풍선을 띄운다. 날마다 아침에 내일 날씨가 오고, 첫날에는 편지도 있다. 읽으면 사라진다. */
let popped = 0;
function mailTag(w: World, dt: number): void {
  const el = $("#mailtag"), b = w.seasons && guide.mail !== w.day && !front.open && !night && !paused() ? w.solid.find((q) => q.kind === "mailbox" && q.gone <= 0) ?? w.bodies.find((q) => q.fix?.name === "mailbox" && q.gone <= 0) : undefined, near = b ? Math.hypot(b.x - view.x, b.z - view.z) : 99;
  if (!b || near > 16 || b.by === w.self) return (popped = 0), void (el.hidden = true);
  popped = Math.min(1, popped + dt * 4);
  at.set(b.x, b.y + (near < 2 && !$("#focus").hidden ? 2.3 : 1.62) + Math.max(0, Math.sin(performance.now() / 420)) * 0.07, b.z).project(camera);
  if (at.z > 1 || Math.abs(at.x) > 1.05 || Math.abs(at.y) > 1.1) return void (el.hidden = true);
  el.hidden = false;
  put(el, `${icon("mail")}<span>${guide.mail ? "내일 날씨가 왔다" : "편지가 왔다"}</span>`);
  el.classList.toggle("far", near > 6);
  const k = popped, z = HUD.k * (1 + Math.sin(k * Math.PI) * 0.18) * (0.4 + 0.6 * k);
  el.style.transform = `translate(${(((at.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - at.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -100%) scale(${z.toFixed(3)})`;
}
/** 팻말이나 우편함을 읽는다. 우편함은 처음과, 곧바로 한 번 더 열 때 전 주인의 편지를 보인다. */
let reread = 0;
function peruse(w: World, b: Body | null): void {
  const mail = b?.fix?.name === "mailbox" || b?.kind === "mailbox", letter = mail && (!guide.mail || performance.now() < reread);
  say(told(w, b) + (mail && !letter ? ". 한 번 더 열면 편지를 다시 읽는다" : ""), 6);
  if (!mail) return;
  (guide.mail = w.day), guide.did(1), (reread = letter ? 0 : performance.now() + 6000);
  if (letter && !front.open && !night) controls.drop(), ($("#letter .win").innerHTML = `${LETTER.map((t) => `<p>${t}</p>`).join("")}<button>접어 둔다</button>`), ($("#letter").hidden = false), $("#letter button").focus();
}
addEventListener("keydown", (e) => { if (!$("#letter").hidden && !e.repeat && options.bind.act.includes(e.code)) ($("#letter").hidden = true), e.stopImmediatePropagation(); }, true);
$("#letter").addEventListener("click", (e) => (e.target as HTMLElement).closest("button, .win") !== $("#letter .win") && ($("#letter").hidden = true));
/** 팻말과 우편함에 적힌 글. 우편함에는 내일 날씨가 와 있다. */
function told(w: World, b: Body | null): string {
  if (b?.fix?.name !== "mailbox" && b?.kind !== "mailbox") return MAP.sign;
  const q = w.forced ? { kind: w.forced, from: 0, to: 1600 } : skyOf(w.luck, w.day + 1), when = q.kind === "sun" || q.kind === "wind" || q.kind === "heat" ? "" : q.from > 0 ? "오후부터 " : q.to < 1500 ? "오전에 " : "하루 종일 ";
  const [lo, hi] = rangeOf(w.luck, w.day + 1, q.kind);
  return `내일 날씨: ${when}${WEATHER[q.kind]}, ${lo}도에서 ${hi}도`;
}
/** 계절의 옷을 땅과 나무에 입힌다. 달라졌을 때만 한다. */
let dressed = "", bareNow = false, stripped: boolean | null = null;
function coat(w: World): void {
  const s = w.seasons ? seasonOf(w.day) : 0, snow = Math.round(w.snow * 50) / 50, key = `${s} ${snow} ${w.map}`;
  if (key === dressed) return;
  (dressed = key), (bareNow = s === WINTER), setSeason(s, snow);
  if (snow <= 0) wipe();
  // 잎이 지는 나무는 겨울에 가지만 남는다
  if (stripped !== bareNow) farm.fixed.forEach(({ thing, stand, i }, n) => BARE.has(thing.name) && !scar.has(n) && stand.char(i, 0, bareNow ? 1 : 0)), farm.rim.strip(bareNow);
  stripped = bareNow;
}
/** 붙박이: 그을리고, 사라지고, 흔들리고, 다시 자란다. */
function fixtures(dt: number, w: World, burning: Fire[]): void {
  const first = props.length + farm.wild.length;
  farm.fixed.forEach(({ thing, stand, i }, n) => {
    const b = w.bodies[first + n], lit = b.state.burn > 0 && b.gone <= 0;
    if (!lit && !scar.has(n) && !((b.burnt || b.stump) && b.gone <= 0) && !(b.gone <= 0 && (b.grown ?? 1) < 1)) return;
    const v = scarOf(n), tree = b.mat === "tree";
    // 밑동은 물건의 상태를 그대로 따른다. 불러오거나 도중에 들어와도 맞다
    if (b.stump && b.gone <= 0) v.cut = true;
    if (lit) {
      const k = 1 - b.state.burn / lastOf(b), house = thing.name === "house";
      v.char = Math.max(v.char, Math.min(1, k * 1.7));
      v.gone = Math.max(v.gone, Math.max(0, (k - 0.42) / 0.58) * 0.96);
      const high = b.h * (1 - v.gone * 0.4), m = house ? 12 : tree && !b.stump ? 7 : b.h > 0.7 ? 3 : 2;
      for (let q = 0; q < m; q++) {
        const a = tree ? Math.PI / 2 - YAW + (q - 3) * 0.62 : q * 2.4 + n, d = tree && !b.stump ? 1.25 : b.r * 0.55;
        if (house) {
          // 처마를 따라, 카메라 쪽으로 조금 나와서
          const u = (q % 6) / 5 - 0.5;
          burning.push({ x: b.x + (q < 6 ? u * 4.6 : 2.5), y: q < 6 ? 2.2 + Math.abs(Math.sin(q * 2.3)) * 1.6 * (1 - v.gone) : 1.2 + (q % 3) * 0.8, z: b.z + (q < 6 ? 2.1 : u * 3.6), s: 1.35 * (1 - v.gone * 0.35) });
          continue;
        }
        burning.push({ x: thing.name === "fence" ? b.x + (thing.spot[3] ? 0 : (q - 1) * 0.36) : b.x + Math.cos(a) * d, y: b.y + (tree && !b.stump ? 1.7 + (q % 4) * 0.42 : high * (0.25 + 0.3 * (q % 3))), z: thing.name === "fence" ? b.z + (thing.spot[3] ? (q - 1) * 0.36 : 0.05) : b.z + Math.sin(a) * d, s: (tree && !b.stump ? 1.05 : 0.6) * (1 - v.gone * 0.45) });
      }
    } else if (b.burnt && b.gone <= 0) (v.char = 1), (v.gone = 1);
    else if (b.gone <= 0 && v.back >= 1) (v.char = Math.max(0, v.char - dt / 14)), (v.gone = Math.max(0, v.gone - dt / 14));
  let size = 1;
    if (v.back >= 0 && v.back < 1) {
      v.back = Math.min(1, v.back + dt * (tree ? 0.5 : 1.4));
      if (tree || thing.name === "house") (v.char = Math.min(v.char, 1 - v.back)), (v.gone = Math.min(v.gone, 1 - v.back));
      else size *= v.back * (2 - v.back);
    }
    if (v.hide) size = 0;
    v.shake = Math.max(0, v.shake - dt * 2.6);
    const q = Math.sin((1 - v.shake) * 26) * v.shake * v.shake * (tree ? 0.035 : 0.09);
    let lean = q;
    let sink = 0;
    if (v.drop !== undefined) {
      const stone = b.mat === "stone", u = (v.drop += dt) / (stone ? 0.16 : 0.34);
      if (u >= 1) (v.hide = true), (v.drop = undefined), (size = 0);
      else if (stone) (size = 1 - u * 0.35), (sink = -b.h * u * 0.7);
      else (lean = 1.35 * u * u), (size = 1 - Math.max(0, u - 0.7) * 2.6);
    } else if (b.gone <= 0 && b.left < b.hp * 0.6 && !tree) lean += b.mat === "stone" ? 0.03 : 0.09;
    if (v.picked && ((b.grown ?? 1) >= 1 || b.gone > 0)) v.picked = false;
    stand.char(i, v.char, v.cut ? -2 : v.picked && v.gone <= 0 ? -1 : bareNow && BARE.has(thing.name) ? 1 : v.gone);
    farm.pose(n, size, v.sx * lean, -v.sz * lean, (v.lift ?? 0) + sink);
    v.lift = 0;
    if (b.gone <= 0 && !b.stump && !lit && v.back >= 1 && v.char <= 0 && v.gone <= 0 && v.shake <= 0 && (b.grown ?? 1) >= 1 && b.left >= b.hp * 0.6) scar.delete(n);
  });
}
/** 밀려날 길. 셈이 가볍지 않으므로 서 있는 자리가 그대로면 다시 쓴다. */
const ahead = new Map<number, { key: string; path: [number, number, number][] }>();
function foreseen(w: World, b: Body, yaw: number): [number, number, number][] {
  const key = [yaw, b.x, b.z, b.mass].map((v) => v.toFixed(2)).join(), old = ahead.get(b.id);
  if (old?.key === key) return old.path;
  const path = w.foresee(w.me, b, yaw);
  ahead.set(b.id, { key, path });
  return path;
}
/** 모닥불의 불길: 화면에서 옆으로, 앞으로 떨어진 자리와 크기, 굵기. 여러 갈래가 저마다 솟아 한 불이 된다. */
const TONGUES = [[0, -0.06, 0.86, 0.8], [-0.19, 0.02, 0.68, 0.78], [0.18, 0, 0.63, 0.82], [0.06, 0.16, 0.48, 0.98], [-0.1, 0.18, 0.42, 0.92]] as const;
/** 보관 상자의 뚜껑. 내가 열어 둔 동안, 남이 열었으면 잠깐 들린다. */
const peeked = new Map<number, number>(), lids = new Map<number, number>();
function raise(d: Prop, b: Body, dt: number): void {
  const lid = d.actor.bone("lid"), open = !b.by && ((bag.open === "chest" && bag.box === b.id) || (peeked.get(b.id) ?? 0) > performance.now()), was = lids.get(b.id) ?? 0, now = was + (+open - was) * Math.min(1, dt * (open ? 11 : 15));
  lids.set(b.id, now);
  if (lid) lid.rotation.x = -1.2 * (now < 0.002 ? 0 : now);
}
/** 힘에 부치는 것을 들면 좌우로 흔들리고 조금 처진다. 내려칠 때는 앞으로 내리꽂았다가 도로 든다. */
const sagging = new THREE.Vector3(), stout = (a: Actor): number => Math.max(1, a.size * a.build);
function hefting(p: Player, b: Body): THREE.Vector3 {
  const k = Math.max(0, world.now!.strain(p, b) - 0.5) * 2, t = performance.now() / 1000, [fx, fz] = [-Math.sin(p.yaw), -Math.cos(p.yaw)];
  sagging.set(-fz, 0, fx).multiplyScalar(Math.sin(t * (p.speed > 0.3 ? 5.2 : 2.6)) * 0.045 * k);
  if (p.act === "pound") {
    // 머리를 비켜 먼저 앞으로 내밀고, 그다음 내리꽂는다. 들어 올릴 때는 거꾸로다
    const u = p.t / RULES.pound.time, S = THREE.MathUtils.smoothstep, out = S(u, 0.06, 0.3) * (1 - S(u, 0.76, 1)), down = S(u, 0.24, 0.43) * (1 - S(u, 0.52, 0.82));
    sagging.set(fx * (0.74 * stout(me) + b.r) * out, -(LIFT * me.size - 0.02) * down, fz * (0.74 * stout(me) + b.r) * out);
  }
  return sagging;
}
/** 물건마다 기우뚱한 정도. 화면에서만 쓴다. */
const sways: Record<number, { x: number; z: number; wx: number; wz: number; vx: number; vz: number }> = {};
/** 횃불을 든 왼팔의 각도 (위팔, 아래팔). */
const TORCH: [number, number, number][] = [[58, 0, -10], [34, 0, 0]];
/** 머리 위로 받쳐 든 팔 (rig.ts의 laden과 같다). */
const ALOFT = { armR: [164, 0, -30], armL: [164, 0, 30], foreR: [10, 0, 0], foreL: [10, 0, 0] } satisfies Record<string, [number, number, number]>;
const PAIL: [number, number, number] = [4, 0, -24];
/** 숨결이 지난 자리의 불길과, 날아가는 불씨. 화면에서만 쓴다. */
let gusts: { id: number; x: number; y: number; z: number; r: number; t: number }[] = [], darts: { x: number; y: number; z: number; x1: number; y1: number; z1: number; t: number }[] = [], gustId = 0;
const gust = (x: number, y: number, z: number, r: number): void => void gusts.push({ id: ++gustId, x, y, z, r, t: 0 });
const FAERIE = ["#c9a7ff", "#9a7be0", "#f0d8ff"], RIME = ["#ffffff", "#bfeaff", "#8fd3f0"], HOLY = ["#fff3c4", "#ffe08a", "#ffffff"];
/** 사람마다 지금 그려진 자리. */
const seen = new Map<number, THREE.Vector3>();
/** 한 사람을 제자리에 세우고 하고 있는 동작을 돌린다. */
function pose(h: Hero, w: World, dt: number, k: number): void {
  const p = w.players.find((q) => q.id === h.id);
  if (!p) return;
  (hero = h), (me = h.me);
  const x = h.ox + (p.x - h.ox) * k, y = h.oy + (p.y - h.oy) * k, z = h.oz + (p.z - h.oz) * k, held = p.hold >= 0 ? w.bodies[p.hold] : null, gear = gearOf(p), big = (held?.mass ?? (gear ? KINDS[gear].mass : 0)) >= 3;
  seen.set(p.id, new THREE.Vector3(x, y, z));
  me.group.position.set(x, y - sinkAt(x, z, y), z);
  // 다른 사람의 발소리와 일하는 소리는 떨어진 만큼 작게 들린다
  sound.near = hero === myself ? 1 : loudness(x, z);
  me.group.rotation.y += (((p.yaw - me.group.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * (p.act === "none" ? 18 : 45));
  if (hero === myself) PUSHER.value.set(x, y, z, 0.8);
  // 덤불을 헤치면 잎이 떨어진다
  if (p.brush < 0.65 && p.speed > 0.4 && (hero.rustle += p.speed * dt) > 0.45) (hero.rustle = 0), sound.cut(), fx.cut(x, y + 0.2, z, 0, 0);
  // 동작도 앞 순간과 지금 사이를 잇는다. 막 시작했거나 되감았으면 지금 것을 쓴다
  const pt = p.act === h.oact && p.t >= h.ot ? h.ot + (p.t - h.ot) * k : p.t;
  const reaping = p.job?.deed === "harvest" && !!CROPS[w.bodies[p.job.target].fix!.name as keyof typeof CROPS]?.sickle;
  // 베어 수확할 때는 들고 있던 낫을 그대로 쓴다. 벤 뒤 두 손으로 작물을 들면 낫은 넣어 둔다
  // 던진 것은 곧 손을 떠나므로, 들고 있을 때 가벼운 것이었는지 적어 둔다
  if (held) hero.light = held.mass < 3;
  const digging = p.job?.deed === "harvest" && !!CROPS[w.bodies[p.job.target].fix!.name as Crop]?.hoe;
  me.sheathed = big || !!p.tow || (!p.chore && !p.job && WIELD[carried(p) as Thing] === undefined) || (reaping && p.job!.done && pt / timing(w, p.job!).time > 0.56) || (digging && p.job!.done) || (!!p.job && !reaping && !digging && p.job.deed !== "coat" && p.job.deed !== "till" && p.job.deed !== "raze") || (p.act === "throw" && !hero.light && pt < 0.3);
  me.hot += (Math.max(p.blade.burn > 0 ? 0.9 : 0, p.blade.hot > 0 ? 0.35 + Math.min(0.65, p.blade.hot / 12) : 0, p.act === "heat" ? p.blade.heat / 1.5 : 0) - me.hot) * Math.min(1, dt * 8);
  // 두 손으로 드는 무기를 쥐고 있으면 서고 걷는 자세가 다르다
  const bare = me.sheathed, bowing = !!p.weapon.blows[0].shot, two = !bare && p.weapon.breed && BREEDS[p.weapon.breed].stance ? `-${BREEDS[p.weapon.breed].stance}` : "";
  // 왼손의 것: 활이거나, 한 손 무기와 함께 든 방패. 왼손을 쓰는 동안과 구를 때는 등 뒤로 넣어 둔다
  me.offhand = !bare && !p.job && p.act !== "roll" && !(p.act === "blow" && p.move!.clip === "strum") && !(held && !big) && gear !== "torch" && gear !== "pail";
  const art = p.act === "blow" && p.move!.shot && p.move!.art ? p.move! : null, tight = art ? (pt < art.from ? Math.min(1, pt / (art.from * 0.75)) : 0) : p.act === "draw" ? Math.min(1, pt / BOW.full) : 0;
  (me.pull = tight * tight * (3 - 2 * tight)), (me.nocked = p.act === "draw" || (!!art && pt < art.from));
  if (p.down) me.drive("cook", 0.5);
  else if (p.act === "blow") me.drive(p.move!.clip, pt / p.move!.time);
  else if (p.act === "roll") me.drive("roll", pt / RULES.roll.time);
  else if (p.act === "shove") me.drive("shove", pt / RULES.shove.time);
  else if (p.act === "power") { const k = kinOf(p)!.power!; me.drive(k === "breath" ? "breathe" : k === "spark" ? "lob" : "cast", pt / POWERS[k].time); }
  else if (p.act === "hurt") me.drive("hurt", pt / RULES.hurt.time);
  else if (p.act === "job") working(w, p, pt);
  else if (p.act === "throw") me.drive(hero.light ? "lob" : "throw", pt / RULES.throw.time);
  else if (p.act === "pound") me.drive(hero.light ? "lob" : "throw", pt / RULES.pound.time);
  else if (p.tow) {
    // 잡은 것에서 멀어지면 뒤로 버티며 당기고, 다가가면 몸을 실어 민다
    const toward = -Math.sin(p.yaw) * p.gx - Math.cos(p.yaw) * p.gz;
    if (p.speed < 0.12) me.play("grip");
    else {
      me.play(toward > p.speed * 0.35 ? "push" : "drag", 0.55 + p.speed / RULES.walk * 1.1, 0.18);
      if ((hero.scrape += p.speed * dt) > 0.4) { hero.scrape = 0; const o = w.bodies[p.tow.id] ?? p; fx.dust(o.x, o.z, o.y), sound.step(false); }
    }
  }
  else if (p.act === "heat") me.play("heat");
  else if (p.air) me.drive("jump", 0.5 - p.vy / (RULES.jump.up * 2));
  else if (p.speed > 0.3 && big) me.play("haul", p.speed / RULES.walk * 1.2);
  else if (p.act === "guard" || p.act === "draw") me.play(p.speed > 0.3 ? "walk" : "idle", p.speed > 0.3 ? p.speed / RULES.walk * 1.2 : 1);
  else if (p.speed > 4) me.play(`run${two}`, p.speed / RULES.run * 1.15);
  else if (p.speed > 0.3) me.play(`walk${two}`, p.speed / RULES.walk * 1.2);
  else me.play(big ? "hold" : two ? `idle${two}` : me.stance);
  // 쓰러진 사람은 주저앉아 있고 (누우면 곁의 물건에 파묻힌다), 잠자리에 든 사람은 보이지 않는다
  // 다친 뒤 잠깐은 깜박이며 다치지 않는다
  me.group.visible = !p.bed && !(p.mercy > 0 && p.act !== "hurt" && Math.floor(p.mercy * 14) % 2);
  // 젖은 몸에서는 물이 뚝뚝 떨어진다
  if (p.state.wet > 0 && !p.bed && Math.random() < dt * (1.5 + p.speed * 1.2) * Math.min(1, p.state.wet / 4)) fx.drip(x + (Math.random() - 0.5) * 0.35, y + 0.3 + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.35, 1, 0.25, 0.75);
  // 물을 밟으면 물결이 인다
  const wet = p.speed > 0.2 ? w.puddles.find((q) => Math.abs((q.y ?? 0) - p.y) < 0.2 && Math.hypot(x - q.x, z - q.z) < q.r * 0.9) : undefined;
  if (wet && (hero.wade -= p.speed * dt) < 0) (hero.wade = 0.7), rippleAt(x, p.y, z, 1.2), fx.drip(x, p.y + 0.12, z, p.speed > 4 ? 9 : 5, p.speed > 4 ? 1.4 : 0.9, 0.8, wet.liquid === "oil"), sound.drip();
  // 눈 위에는 발자국이 남는다. 두 발이 번갈아 찍힌다
  if (w.snow > 0.2 && !p.air && p.speed > 0.3 && (hero.print += p.speed * dt) > 0.36 && !(POND && POND.edge(x, z) < 0)) (hero.print = 0), (hero.left = !hero.left), snowStep(x + Math.cos(p.yaw) * (hero.left ? 0.13 : -0.13), z - Math.sin(p.yaw) * (hero.left ? 0.13 : -0.13), p.act === "roll" ? 0.34 : 0.1);
  if (p.act === "none" && !p.air && p.speed > 0.3 && (hero.stride += p.speed * dt) > (p.speed > 4 ? 1.25 : 0.95)) (hero.stride = 0), sound.step(p.speed > 4);
  // 횃불은 왼팔을 앞으로 뻗어 몸에서 떼어 든다
  const torch = (held?.kind ?? (p.job ? null : gear)) === "torch" && p.act !== "roll" && p.act !== "throw";
  // 낫은 안쪽으로 당겨 벤다. 휘두르는 동안에는 손목을 돌려 날이 가는 쪽을 보게 한다
  const reap = p.act === "blow" && p.weapon.tool === "sickle" ? [pt / p.move!.time, 0.16, 0.7] : reaping ? [pt / timing(w, p.job!).time, 0.14, 0.56] : null, turnIn = (v: number) => THREE.MathUtils.smoothstep(v, 0, 1);
  // 휘두를 때는 반 바퀴, 수확할 때는 날을 눕혀 안쪽을 보게 한다
  me.twist = reap ? (reaping ? -Math.PI / 2 : Math.PI) * (turnIn(reap[0] / reap[1]) - turnIn((reap[0] - reap[2]) / 0.2)) : 0;
  // 양동이는 다리에 닿지 않게 팔을 벌려 든다
  const pail = (held?.kind ?? gear) === "pail" && !p.job && p.act !== "roll" && p.act !== "blow" && p.act !== "throw";
  // 머리 위에 든 것은 서거나 뛰거나 두 손으로 받친다
  const aloft = big && p.act === "none" && !p.down;
  me.overName = p.act === "draw" ? "draw" : p.act === "guard" ? "guard" : "";
  if (p.act === "draw") {
    // 오른손은 시위를 따라 앞에서 뺨까지 물러난다
    me.over.clear();
    for (const [n, v] of Object.entries(DRAWN)) me.over.set(n, v as [number, number, number]);
    const k = me.pull; me.over.set("armR", [80, 54 - 54 * k, 0]), me.over.set("foreR", [6, 0, -30 - 62 * k]);
  } else if (p.act === "guard") { me.over.clear(); for (const [n, v] of Object.entries(SHIELDED)) me.over.set(n, v as [number, number, number]); }
  else if (aloft) for (const n of ["armR", "armL", "foreR", "foreL"] as const) me.over.set(n, ALOFT[n]);
  else torch ? (me.over.clear(), me.over.set("armL", TORCH[0]), me.over.set("foreL", TORCH[1])) : pail ? (me.over.clear(), me.over.set("armL", PAIL), me.over.set("foreL", [10, 0, 0])) : me.over.clear();
  me.real = dt;
  me.update(p.still > 0 ? 0 : dt);
  handsFull(p, w, pt);

}
/** 다른 사람의 머리 위에 이름을 띄운다. */
function tags(w: World): void {
  for (const h of others.values()) {
    const p = w.players.find((q) => q.id === h.id), v = seen.get(h.id);
    if (!h.tag) $("#foes").append((h.tag = document.createElement("span"))), (h.tag.className = "tag");
    h.tag.hidden = !p || !v;
    if (!p || !v) continue;
    h.tag.textContent = `${net.mates.get(h.id)?.name || PRESETS[0].name}${p.down ? " (쓰러짐)" : p.bed ? " (잠자리)" : ""}`;
    at.set(v.x, v.y + (p.down ? 1.8 : 2.25), v.z).project(camera);
    h.tag.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, -100%) scale(${HUD.k})`;
  }
}
/** 함께 있는 사람들의 모습을 맞춘다: 들어오면 세우고, 나가면 걷고, 차림이나 연장이 바뀌면 갈아입힌다. */
function crowd(w: World): void {
  for (const [id, h] of others) if (!net.mates.has(id)) {
    for (const a of [h.me, h.hammer, h.saw, h.can, ...h.prize.values()]) scene.remove(a.group), a.dispose();
    h.tag?.remove(), others.delete(id);
  }
  for (const m of net.mates.values()) {
    const p = w.players.find((q) => q.id === m.id);
    if (!p) continue;
    let h = others.get(m.id);
    if (!h) others.set(m.id, (h = makeHero(m.id, new Actor()))), ([h.ox, h.oy, h.oz] = [p.x, p.y, p.z]);
    const look: Look = { ...m.look, parts: { ...m.look.parts, held: TOOLS[p.tool].model } }, board = shielded(p), key = JSON.stringify({ ...look, board });
    if (key !== h.wore) (h.wore = key), void h.me.like(look).wear([...partsOf(look), ...(board ? [SHIELD.model] : [])], look.colors, hidden(look));
  }
}
function draw(dt: number, k: number): void {
  if (studio) return drawRoom(dt);
  const w = world.now!, p = w.me, x = myself.ox + (p.x - myself.ox) * k, y = myself.oy + (p.y - myself.oy) * k, z = myself.oz + (p.z - myself.oz) * k, held = p.hold >= 0 ? w.bodies[p.hold] : null;
  tween = k, (drawn = [drawn[1], drawn[1] + (frozen() ? 0 : dt)]);
  crowd(w);
  if (shielded(p) !== shieldOn) void dress();
  menu(w);
  seen.clear();
  for (const h of [myself, ...others.values()]) pose(h, w, dt, k);
  sound.near = 1;
  (hero = myself), (me = myself.me);
  tags(w);
  const burning: Fire[] = [];
  yard(w);
  const stands: [Prop, number][] = [...props.map((d, i) => [d, i] as [Prop, number]), ...[...builds].map(([i, d]) => [d, i] as [Prop, number])];
  for (const [d, i] of stands) {
    const b = w.bodies[i], jolt = b.still > 0 ? Math.sin(performance.now() / 9) * 0.03 : 0;
    d.stand.visible = b.gone <= 0;
    if (b.made) (d.actor.group.rotation.y = b.turn ?? 0), d.actor.group.scale.setScalar(scaleOf(b, d.actor));
    if (b.gone > 0) continue;
    // 든 사람의 손을 따라간다
    const h = b.by ? [myself, ...others.values()].find((q) => q.id === b.by) ?? myself : myself, by = b.by ? w.players.find((q) => q.id === b.by) ?? p : p, at0 = seen.get(by.id) ?? myself.me.group.position;
    (hero = h), (me = h.me);
    // 작은 사람이 쥔 작은 것은 얼굴에 닿지 않게 몸에 맞춰 줄여 그린다
    if (b.by && b.mass < 3 && me.size < 0.95) d.actor.group.scale.setScalar(scaleOf(b, d.actor) * me.size);
    if (b.by && by.job?.deed === "draw") {
      // 뜨는 동안: 두 손이 그릇을 앞으로 내밀어, 물 위에서 내려 담갔다가 들어 올린다. 우물이면 턱을 넘긴다
      me.group.updateMatrixWorld(true);
      const from = me.spot("foreL", hand.set(0, -0.26, 0)).clone(), full = b.mass >= 3;
      if (by.job.done || full) from.set(at0.x, at0.y + (full ? LIFT * me.size : 0.6), at0.z);
      else from.y -= 0.22;
      dipping(by, by.t / 1.25, from, b.h, d.stand.position);
      d.stand.rotation.set(0, 0, 0);
    } else if (b.by && b.mass < 3) {
      // 가벼운 것은 왼손에 쥔다
      me.group.updateMatrixWorld(true);
      d.stand.position.copy(me.spot("foreL", hand.set(0, -0.26, 0))).y -= b.kind === "torch" ? 0.19 : 0.22;
      // 횃불은 바깥으로 조금 기울여 든다
      // 구르는 동안에는 도는 축과 나란히 왼쪽으로 눕히고, 땅에 닿지 않게 든다
      if (by.act === "roll") {
        const lie = Math.min(1, by.t / 0.08, Math.max(0, (RULES.roll.time - by.t) / 0.08));
        const full = (b.fill?.kg ?? 0) > 0.5;
        // 물이 들었으면 쏟아질 듯 눕히지 않는다
        d.stand.rotation.set(0, me.group.rotation.y, full ? 0 : lie * 1.45, "YXZ");
        d.stand.position.x -= Math.cos(by.yaw) * 0.22 * lie, d.stand.position.z += Math.sin(by.yaw) * 0.22 * lie;
        d.stand.position.y = Math.max(d.stand.position.y + 0.2 * lie, at0.y + (b.kind === "torch" ? 0.12 : full ? 0.02 : b.r) * lie);
      } else b.kind === "torch" ? d.stand.rotation.set(-0.3, me.group.rotation.y, 0.1, "YXZ") : d.stand.rotation.set(0, 0, 0, "XYZ");
    } else {
      b.by ? d.stand.position.set(at0.x, at0.y + LIFT * me.size, at0.z).add(hefting(by, b)) : d.stand.position.copy(glide(b.id, b, wade(b), dt));
      if (b.by && by.bed) d.stand.visible = false;
      // 날아가는 동안은 돈다
      const spin = !b.lying && !b.fixed && !b.by && b.y > 0.3 && Math.hypot(b.vx, b.vz) > 1;
      const long = KINDS[b.kind].h / 2, thick = b.rolls ? 0.36 : b.r;
      d.actor.group.position.y = b.lying ? -long : 0;
      if (b.lying) {
        // 누운 통은 제 축으로 구른다
        d.stand.position.y += thick;
        // 가는 쪽과 구르는 쪽이 맞는다. 누워서 끌리는 횃불과 양동이는 구르지 않는다
        rolled[i] = (rolled[i] ?? 0) - (b.rolls ? ((-Math.sin(b.face ?? 0) * b.vx - Math.cos(b.face ?? 0) * b.vz) * dt) / thick : 0);
        d.stand.quaternion.setFromEuler(new THREE.Euler(0, b.face ?? 0, 0)).multiply(QX.setFromAxisAngle(AX, rolled[i])).multiply(QZ);
      } else if (spin) {
        // 무거운 것은 느리게 돈다
        const k = dt * 2.6 / Math.max(1, b.mass ** 0.3);
        d.stand.rotation.set(d.stand.rotation.x + b.vz * k, 0, d.stand.rotation.z - b.vx * k);
      }
      else if (b.kind === "dummy") d.stand.rotation.set(b.tz * 0.5 + jolt, 0, -b.tx * 0.5 + jolt);
      else {
        // 앞 장에서 눕힌 만큼은 빼고 셈한다
        if (afloat.has(b.id)) d.stand.rotation.x -= 1.42 * afloat.get(b.id)!;
        // 밀리거나 부딪히면 관성으로 기우뚱했다가 가라앉는다. 땅에 닿으면 가까운 쪽으로 바로 선다
        const s = (sways[i] ??= { x: 0, z: 0, wx: 0, wz: 0, vx: 0, vz: 0 }), h = Math.min(1 / 30, dt), near = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
        if (Math.abs(d.stand.rotation.x - s.x) + Math.abs(d.stand.rotation.z - s.z) > 0.3) (s.x = near(d.stand.rotation.x)), (s.z = near(d.stand.rotation.z)), (s.wx = s.wz = 0);
        const loose = 0.16 / Math.max(1, b.mass ** 0.35), top = 0.16;
        (s.wx += (b.vz - s.vz) * -loose * 3 - (s.x * 150 + s.wx * 11) * h), (s.wz += (b.vx - s.vx) * loose * 3 - (s.z * 150 + s.wz * 11) * h);
        (s.x += s.wx * h), (s.z += s.wz * h), (s.vx = b.vx), (s.vz = b.vz);
        const cap = (a: number) => (Math.abs(a) > 0.5 ? a : Math.max(-top, Math.min(top, a)));
        d.stand.rotation.set((s.x = cap(s.x)) + jolt, 0, (s.z = cap(s.z)));
        // 물에 뜬 길쭉한 것은 서 있지 못하고 눕는다
        const deep = !b.by && depths.has(b.id) && !sinks(b) && slim(b) ? 1 : 0, lie = (afloat.get(b.id) ?? 0) + (deep - (afloat.get(b.id) ?? 0)) * Math.min(1, dt * 3);
        lie > 0.01 ? afloat.set(b.id, lie) : afloat.delete(b.id);
        if (lie > 0.01) (d.stand.rotation.x += 1.42 * lie), (d.stand.position.y += b.r * 0.35 * lie);
        // 모서리로 서므로 기운 만큼 들린다
        d.stand.position.y += Math.min(0.12, (Math.abs(Math.sin(s.x)) + Math.abs(Math.sin(s.z))) * b.r);
      }
    }
    const go = moving.get(b.id);
    if (go) {
      const to = d.stand.position.clone();
      (go.t += dt) >= SHIFT || b.gone > 0 || go.from.distanceTo(to) > 3 ? moving.delete(b.id) : arc(d.stand.position, go.from, to, go.t / SHIFT);
      // 큰 것을 들어 올릴 때는 머리 위로 넘어갈 때까지 몸 앞에 떼어 둔다. 기울어 있던 것도 그동안 바로 선다
      if (b.by && b.mass >= 3 && moving.has(b.id)) {
        const s = d.stand.position, low = Math.max(0, Math.min(1, (at0.y + (LIFT - 0.02) * me.size - s.y) / 0.12)), dx = s.x - at0.x, dz = s.z - at0.z, l = Math.hypot(dx, dz), need = (0.4 + b.r) * low;
        if (l < need) l > 0.05 ? ((s.x = at0.x + (dx / l) * need), (s.z = at0.z + (dz / l) * need)) : ((s.x = at0.x - Math.sin(by.yaw) * need), (s.z = at0.z - Math.cos(by.yaw) * need));
        const stand = Math.min(1, dt * 36);
        (d.stand.rotation.x -= Math.atan2(Math.sin(d.stand.rotation.x), Math.cos(d.stand.rotation.x)) * stand), (d.stand.rotation.z -= Math.atan2(Math.sin(d.stand.rotation.z), Math.cos(d.stand.rotation.z)) * stand);
      }
    }
    // 끼얹는 동안: 그릇을 앞으로 기울이고, 주둥이에서 줄기가 뻗는다
    const flow = b.by ? w.streams.find((q) => q.who === b.by) : undefined;
    if (flow) {
      const k = Math.min(1, flow.t / 0.12) * Math.min(1, Math.max(0, (LAG + RUN - flow.t) / 0.1)), px = d.stand.position, u = flow.fx, v = flow.fz, big = b.mass >= 3 || b.h > 0.6;
      px.lerp(hand.set(at0.x + u * (big ? 0.62 : 0.5), at0.y + (big ? 1.15 : 0.95), at0.z + v * (big ? 0.62 : 0.5)), k);
      d.stand.rotation.set(-1.75 * k, yawOf(u, v), 0, "YXZ");
      if (flow.t < RUN && !frozen()) {
        const n = flow.t / RUN, land = fx.land(flow.x1, flow.z1);
        fx.stream(px.x + u * b.h * 0.85, px.y + 0.08, px.z + v * b.h * 0.85, flow.x + (flow.x1 - flow.x) * n, land, flow.z + (flow.z1 - flow.z) * n, LAG + 0.14, beats(420), flow.liquid === "oil");
      }
    } else if (d.stand.rotation.order === "YXZ" && !b.by) d.stand.rotation.set(0, 0, 0, "XYZ");
    d.actor.update(dt);
    if (b.kind === "chest") raise(d, b, dt);
    const total = b.fire ? 0 : lastOf(b);
    sooty[i] = b.state.burn > 0 && total ? Math.max(sooty[i] ?? 0, Math.min(1, b.hp < 1e6 ? 1 - b.left / b.hp : 1 - b.state.burn / total)) : Math.max(0, (sooty[i] ?? 0) - dt / 20);
    // 꺼진 불은 식은 빛깔이다
    d.actor.soot(b.fire && b.state.burn <= 0 ? 0.45 : sooty[i]);
    const s = d.stand.position, bowl = bowls.get(i);
    if (bowl) {
      // 담긴 높이는 부으면 차오르고 쏟으면 내려간다
      const v = VESSEL[b.kind]!, full = b.fill!.kg / b.cap!, was = filled.get(i) ?? full, k = was + (full - was) * Math.min(1, dt * 7);
      filled.set(i, k);
      const y = v.lo + (v.hi - v.lo) * k, slim = v.neck && y > v.neck[0] ? v.neck[1] : 1;
      bowl.update(dt, slim);
      bowl.mesh.visible = k > 0.02 && !b.lying;
      bowl.oil = b.fill!.liquid === "oil";
      bowl.ice = Math.min(1, b.state.ice ?? 0);
      bowl.mesh.position.y = y;
      // 부어서 차오르는 동안 수면이 인다
      if (full - was > 0.02 && beats(30)) bowl.ripple(0, 0, 1);
      const spill = !(b.state.ice! > 0) && bowl.slosh(dt, s.x, s.z);
      if (spill && k > 0.6) fx.drip(s.x, s.y + v.hi + 0.05, s.z, 3, 0.9, 0.8, b.fill!.liquid === "oil");
    }
    if (b.kind === "campfire") {
      // 불가의 눈이 녹는다
      if (b.state.burn > 0 && w.snow > 0 && beats(60)) snowStep(s.x, s.z, 1.3, 1);
      if (b.state.burn > 0) for (const [k, [u, v, q, wide]] of TONGUES.entries()) burning.push({ x: s.x + u * Math.cos(YAW) + v * Math.sin(YAW), y: s.y + 0.1, z: s.z - u * Math.sin(YAW) + v * Math.cos(YAW), s: q, wide, key: `c${b.id},${k}` });
    } else if (b.kind === "torch") {
      // 불꽃은 구르거나 날 때도 횃불 끝에 붙어 있다
      const tip = hand.set(0, 0.58 - (b.lying ? KINDS.torch.h / 2 : 0), 0).applyQuaternion(d.stand.quaternion);
      // 불꽃이 머리를 감싸게 카메라 쪽으로 곧게 당긴다 (화면에서의 자리는 그대로다). 눕는 것은 flames가 움직임에서 셈한다
      if (b.state.burn > 0) {
        const fx0 = s.x + tip.x, fz0 = s.z + tip.z, y = s.y + tip.y - 0.09, to = hand.copy(camera.position).sub(at.set(fx0, y, fz0)).normalize().multiplyScalar(0.34);
        burning.push({ x: fx0 + to.x, y: y + to.y, z: fz0 + to.z, s: 0.56, wide: 0.82, key: `t${b.id}` });
      }
    }
    else if (b.state.burn > 0) {
      // 겉을 타고 오른다. 카메라 쪽 면과 꼭대기에 두어 속에 묻히지 않게 한다. 번질수록 커진다
      const big = 0.5 + 0.45 * (sooty[i] ?? 0), high = b.lying ? 0.7 : Math.min(b.h, 1.5);
      for (const [a, h, k] of [[-0.9, 0.15, 1], [0, 0.35, 0.9], [0.9, 0.2, 1], [0.3, 0.95, 1.15], [2.6, 0.7, 0.8]]) burning.push({ x: s.x + Math.sin(YAW + a) * b.r * 1.08, y: s.y + high * h, z: s.z + Math.cos(YAW + a) * b.r * 1.08, s: big * k * Math.min(1, b.r / 0.3), key: `b${b.id}${a}` });
    }
  }
  (hero = myself), (me = myself.me);
  for (const q of w.players) if (q !== p && q.state.burn > 0) { const v = seen.get(q.id); v && burning.push({ x: v.x, y: v.y + 0.5, z: v.z + 0.15, s: 0.55, key: `p${q.id}` }); }
  if ((p.blade.burn > 0 || (p.act === "blow" && p.move!.shot?.fire && me.nocked)) && !me.sheathed) {
    me.group.updateMatrixWorld(true);
    // 활은 메긴 화살촉에만 불이 붙어 있다. 메기지 않았으면 오른손의 화살촉이다
    if (p.weapon.blows[0].shot) {
      const v = me.nocked ? me.spot("nock", hand.set(0, -0.86, 0)) : me.spot("foreR", hand.set(0, -0.4, 0));
      burning.push({ x: v.x, y: v.y - 0.04, z: v.z, s: 0.24, key: "wbow" });
    } else for (const [k, q] of [[0.45, 0.3], [0.72, 0.34], [0.98, 0.26]]) {
      const v = me.spot("held", hand.set(0, 0, -k));
      burning.push({ x: v.x, y: v.y - 0.06, z: v.z, s: q, key: `w${k}` });
    }
  }
  if (p.state.burn > 0) burning.push({ x: x + 0.12, y: y + 0.3, z: z + 0.25, s: 0.5, key: "me" }, { x: x - 0.16, y: y + 0.7, z: z + 0.15, s: 0.4, key: "me2" });
  farm.wild.forEach((_, n) => {
    const b = w.bodies[n + props.length];
    if (b.state.burn > 0 && b.gone <= 0) burning.push({ x: b.x, y: b.y + 0.02, z: b.z, s: 0.42 + Math.sin(n * 7) * 0.08, key: `g${n}` });
  });
  const marks: Parameters<Fx["aim"]>[0] = [];
  jelly(dt, w, burning, marks);
  fixtures(dt, w, burning);
  loot(w);
  volley(w, burning, k);
  magicks(w, dt, k, burning);
  felling.update(p.still > 0 ? 0 : dt, (a, b, c, burnt) => fx.leaves(a, b, c, 1, burnt ? SOOT : treeAt(a, c)));
  let path: [number, number, number][] = [];
  if (aiming && held) {
    const v = w.preview(p, aiming.yaw, aiming.far), end = v.path.at(-1);
    path = v.path;
    if (end) marks.push({ x: end[0], y: v.blocked ? 0 : end[1], z: end[2], r: aiming.pour ? POOL * Math.sqrt(Math.min(10, held.fill!.kg) / POUR) : held.r + 0.12, kind: v.blocked ? "halt" : "good" });
  }
  if (p.act === "draw" && !paused()) {
    // 지금 놓으면 화살이 날아갈 길
    const far = pointAt ? Math.hypot(pointAt[0] - p.x, pointAt[1] - p.z) : Infinity, q = w.launch(p, aimYaw ?? p.yaw, far, pulled(p));
    for (let n = 0, { x: ax, y: ay, z: az, vx, vy, vz } = q; n < 90 && ay > p.y && !w.walls.solid(ax, az, ay); n++) (vy -= BOW.gravity * TICK), (ax += vx * TICK), (ay += vy * TICK), (az += vz * TICK), n % 3 === 2 && path.push([ax, ay, az]);
    const end = path.at(-1);
    if (end) marks.push({ x: end[0], y: p.y, z: end[2], r: 0.24, kind: "good" });
  }
  if (mark && ring.hidden && !paused()) marks.push(mark);
  // 든 것이 놓일 자리
  if (held && !aiming && !paused() && p.act === "none" && !p.air && held.kind !== "bit" && pointAt) { const q = w.spotFor(p, held, laid(w)); if (q.ok) marks.push({ x: q.x, y: q.y, z: q.z, r: held.r + 0.08, kind: "good" }); }
  // 칸에 맞춰 놓을 자리
  const kit = !paused() && p.hold < 0 && !p.air && !controls.grip && pointAt && bag.now && !isTool(bag.now) && laysOut(bag.now) && (bag.now !== "straw" || lining || w.plotAt(...pointAt)) ? bag.now : null;
  let left = kit ? p.bag[kit] : 0;
  works.preview(kit && (lining || Math.hypot(pointAt![0] - p.x, pointAt![1] - p.z) <= HAND) ? w.cellsOf(kit, lining ?? pointAt!, pointAt).map(([cx, cz]) => { const ok = left > 0 && !w.canLay(kit, cx, cz); return ok && left--, { x: cx, z: cz, ok }; }) : []);
  for (const g of ghosts.values()) g.group.visible = false;
  if (!paused() && p.hold < 0 && p.act === "none" && !p.air && !controls.grip) {
    // 손에 든 것이 닿을 자리. 마우스를 따라온다
    const seed = !!bag.now && !isTool(bag.now) && (!!ITEM[bag.now].seed || !!ITEM[bag.now].bed), set = setting();
    if (set) {
      // 놓을 자리에 비친 모습을 세운다
      const q = w.footing(p, set, laid(w));
      let g = ghosts.get(set);
      if (!g) ghosts.set(set, (g = new Actor())), void g.wear([modelOf(set)]), scene.add(g.group);
      g.group.visible = true;
      g.group.position.set(q.x, q.y, q.z), (g.group.rotation.y = spin), g.phantom(q.ok);
      marks.push({ x: q.x, y: q.y, z: q.z, r: q.r + 0.1, kind: q.ok ? "good" : "halt" });
    }
    const dig = bag.now === "pick" ? razed(w) : null;
    if (dig) marks.push({ x: dig[0], y: 0, z: dig[1], r: 0.5, kind: "danger" });
    if (bag.now === "flint" && pointAt) marks.push({ x: w.reachable(p, pointAt)[0], y: 0, z: w.reachable(p, pointAt)[1], r: 0.3, kind: "good" });
    if (bag.now === "hoe" || (seed && pointAt)) {
      const [hx, hz] = w.ahead(p, pointAt);
      marks.push({ x: hx, y: 0, z: hz, r: 0.5, kind: (seed ? w.canSet(bag.now as Item, hx, hz).ok : w.canTill(hx, hz)) ? "good" : "halt" });
    } else if (bag.now === "can" && pointAt) {
      const [hx, hz] = w.reachable(p, pointAt), b = w.vesselAt(hx, hz);
      marks.push({ x: b?.x ?? hx, y: 0, z: b?.z ?? hz, r: b ? b.r + 0.14 : 0.36, kind: p.can > 0 ? "good" : "halt" });
    }
  }
  let every = 3;
  if (!ring.hidden) {
    // 고르는 동안: 대상과, 밀치기라면 밀려날 길과 멈출 자리까지
    const f = w.offers(p, undefined, ringMark);
    if (f.spot && f.spot.r < 1.5) marks.push({ x: f.spot.x, y: 0, z: f.spot.z, r: Math.max(0.36, f.spot.r + 0.14), kind: !hover || hover.ok ? "good" : "halt" });
  }
  if (!paused() && controls.shoving && !controls.guarding && p.hold < 0) {
    // 밀치기를 겨누는 동안: 밀리는 것마다 밀려날 길과 멈출 자리
    const yaw = shoveYaw(w), hit = w.shoved(p, yaw);
    every = 1;
    for (const b of hit) {
      marks.push({ x: b.x, y: b.y, z: b.z, r: b.r + 0.12, kind: "good" });
      const q = foreseen(w, b, yaw), end = q.at(-1);
      if (!end || Math.hypot(end[0] - b.x, end[2] - b.z) < 0.1) continue;
      path = path.concat(q.filter((_, i) => i % Math.ceil(q.length / 8) === 0).map(([a, , c]) => [a, 0.12, c] as [number, number, number]));
      marks.push({ x: end[0], y: end[1], z: end[2], r: b.r + 0.04, kind: "danger" });
    }
  }
  // 가리킨 자리에 내리는 주문은 그 자리를 보인다
  const plan = !paused() && controls.ready >= 0 && controls.ready < 3 && p.hold < 0 ? artAt(p, controls.ready) : null, wide = plan?.spell ? { roots: 1.5, rainfall: 2, fireball: 1.7 }[plan.art as string] : undefined;
  if (plan && wide && pointAt) { const d = Math.max(0.6, Math.min(plan.reach, Math.hypot(pointAt[0] - p.x, pointAt[1] - p.z))), a = aimYaw ?? p.yaw; marks.push({ x: p.x - Math.sin(a) * d, y: p.y, z: p.z - Math.cos(a) * d, r: wide, kind: plan.art === "rainfall" ? "good" : "danger" }); }
  if (focused) marks.push({ x: focused.x, y: focused.y, z: focused.z, r: focused.r, kind: "good" });
  fx.aim(marks, path, every);
  const aim = !paused() && controls.ready >= 0 && p.hold < 0 && !p.air && armed(p)[controls.ready] ? artAt(p, controls.ready) : null;
  const might = !paused() && controls.ready === 3 ? kinOf(p)?.power : undefined, force = might && POWERS[might];
  fx.zone(force ? { x, y, z, yaw: aimYaw ?? p.yaw, step: 0, reach: force.reach, arc: force.arc } : !paused() && controls.shoving && !controls.guarding && p.hold < 0 ? { x, y, z, yaw: shoveYaw(w), step: 0, reach: RULES.shove.reach, arc: RULES.shove.arc } : aim ? { x, y, z, yaw: aimYaw ?? p.yaw, step: aim.step, reach: aim.reach, arc: aim.arc } : null);
  if (!frozen()) WIND.value.x += dt;
  wellWater.update(dt);
  for (const q of w.puddles) if ((q.burn ?? 0) > 0) for (let k = 0, n = Math.min(18, 2 + Math.round(q.r * 9)); k < n; k++) burning.push({ x: q.x + Math.cos(k * 2.4) * q.r * 0.8 * Math.sqrt((k + 0.5) / n), y: (q.y ?? 0) + 0.03, z: q.z + Math.sin(k * 2.4) * q.r * 0.8 * Math.sqrt((k + 0.5) / n), s: 0.5 + 0.55 * waver(k + 0.5, 3) * (1 - (0.45 * k) / n), wide: 0.95, key: `q${q.id},${k}` });
  // 불이 붙기 전에 먼저 김과 연기가 오른다
  if ((omen -= dt) < 0) {
    omen = 0.22;
    for (const b of w.bodies) {
      const need = NATURE[b.mat].ignite;
      if (b.gone > 0 || b.kind === "grass" || !need || b.state.burn > 0 || b.state.heat < need * 0.25 * toughOf(b) || Math.hypot(b.x - x, b.z - z) > 12) continue;
      fx.smoke(b.x + b.r * 0.4, b.y + Math.min(b.h, 1.4) * 0.7, b.z + b.r * 0.4, 0.3);
    }
  }
  coat(w);
  if (!frozen()) refill(dt, w.force("snow", "blizzard"));
  sky.set(w.clock, w.seasons ? [0, 1, 0, -2][seasonOf(w.day)] : 0, weather.cloud, weather.flash, weather.white, perk(p, "night") / 2);
  sound.weather(paused() && !net.on ? 0 : w.force("rain", "storm"), paused() && !net.on ? 0 : Math.max(w.force("wind"), w.force("blizzard")));
  porch.intensity = sky.night * 9;
  crops(dt, w, burning);
  // 숨결의 불길과 날아가는 불씨
  gusts = gusts.filter((g) => (g.t += frozen() ? 0 : dt) < 0.42);
  for (const g of gusts) for (let k = 0; k < 4; k++) burning.push({ x: g.x + Math.cos(k * 1.7 + g.id) * g.r * 0.5, y: g.y, z: g.z + Math.sin(k * 1.7 + g.id) * g.r * 0.5, s: 0.85 * Math.sin(Math.min(1, g.t / 0.42 + 0.15) * Math.PI), key: `g${g.id}-${k}`, wide: 1.3 });
  darts = darts.filter((d) => (d.t += dt / 0.13) < 1);
  for (const d of darts) fx.sparks(d.x + (d.x1 - d.x) * d.t, d.y + (d.y1 - d.y) * d.t, d.z + (d.z1 - d.z) * d.t, 3);
  // 요정 불이 붙은 몬스터와, 빛나는 몸
  if (beats(8)) for (const b of w.solid) if (b.gone <= 0 && isLit(w, b)) fx.motes(b.x, b.y + 0.2, b.z, 1, FAERIE);
  for (const q of w.players) if (sky.night > 0.12 && !q.bed && perk(q, "glow")) burning.push({ x: q.x, y: q.y + 0.6, z: q.z, s: 0, key: `h${q.id}`, lamp: true });
  flames.update(dt, camera, burning.filter((f) => f.s > 0));
  // 가까운 큰불 둘이 둘레를 밝힌다
  const near = burning.filter((f) => f.s > 0.45 || f.lamp).sort((a, b) => Math.hypot(a.x - x, a.z - z) / (a.s || 0.4) - Math.hypot(b.x - x, b.z - z) / (b.s || 0.4)), one = near[0], two = near.find((f) => Math.hypot(f.x - one.x, f.z - one.z) > 2.5);
  lamps.forEach((l, i) => {
    const f = i ? two : one, t = performance.now() / 1000 + i * 9;
    l.intensity += ((f ? (4 + sky.night * 9) * (f.s === 0 ? 0.55 : f.lamp ? 0.7 : f.s) * (0.76 + 0.24 * waver(t * 7, i) + 0.08 * waver(t * 17, i + 5)) : 0) - l.intensity) * Math.min(1, dt * 9);
    if (f) l.position.set(f.x, f.y + 0.9, f.z), l.color.set(f.s === 0 ? "#fff0c4" : FIRELIGHT);
  });
  // 큰불에서는 연기가 오른다
  if ((puff -= dt) < 0) {
    const big = burning.filter((f) => f.s > 0.55 && f.s !== 0.95), f = big[Math.floor(performance.now() * 0.37) % (big.length || 1)];
    puff = 0.32;
    if (f) fx.smoke(f.x, f.y + f.s * 1.1, f.z, 0.34);
  }
  // 불 곁에서는 타닥거린다
  if ((crack -= dt) < 0) (crack = 0.05 + ((performance.now() * 7919) % 100) / 260), burning.some((f) => !f.lamp && Math.hypot(f.x - x, f.z - z) < 5) && sound.crackle((performance.now() % 100) / 100);
  // 물건이 물을 밀고 지나가면 물결이 인다
  if (beats(7)) for (const b of w.solid) if (b.gone <= 0 && !b.by && Math.hypot(b.vx, b.vz) > 0.6 && w.puddles.some((q) => Math.abs((q.y ?? 0) - b.y) < 0.2 && Math.hypot(b.x - q.x, b.z - q.z) < q.r)) rippleAt(b.x, b.y, b.z, 1);
  // 연못은 저만의 그림이 있다
  const loose = POND ? w.puddles.filter((q) => !q.pond) : w.puddles;
  pondView?.draw(frozen() ? 0 : dt, w.ice, w.holes, w.force("rain", "storm"));
  weather.draw(w, frozen() ? 0 : dt, view.x, view.z, fx.land);
  WIND.value.y = 1 + Math.max(w.force("wind") * 1.5, w.force("blizzard") * 1.8, w.force("storm") * 0.8);
  setFrost(w.seasons && w.snow < 0.2 && w.pouring <= 0 ? Math.max(0, Math.min(1, (3 - w.air()) / 5)) * Math.max(0, Math.min(1, (620 - w.clock) / 120)) : 0);
  // 추우면 입김이 나오고, 더우면 땀이 흐른다
  if (w.seasons) for (const q of w.players) if (!q.down && !q.bed && Math.hypot(q.x - view.x, q.z - view.z) < 12) {
    if (q.feels < COLD + 4 && beats(0.45)) fx.breath(q.x - Math.sin(q.yaw) * 0.5, q.y + 1.12, q.z - Math.cos(q.yaw) * 0.5, -Math.sin(q.yaw), -Math.cos(q.yaw));
    if (q.sweat && q.speed > 3 && beats(1.5)) fx.drip(q.x, q.y + 1.6, q.z, 2, 0.5);
  }
  pools.shore = w.ice <= 0.05;
  drawFilms(w.films, frozen() ? 0 : dt, view.x, view.z);
  above.draw(renderer, loose, frozen() ? 0 : dt, view.x, view.z);
  pools.draw(renderer, loose, frozen() ? 0 : dt, view.x, view.z);
  for (const [n, v] of growing) {
    const q = Math.min(1, v + dt * 1.6);
    farm.grow(n, q * (2 - q));
    q >= 1 ? growing.delete(n) : growing.set(n, q);
  }
  fx.update(p.still > 0 ? 0 : dt, camera);
  // 메인 화면에서는 농장을 천천히 훑는다
  const t0 = performance.now() / 9000;
  document.body.classList.contains("titled") ? look(dt, MAP.view.x + Math.sin(t0) * 5, MAP.view.z + Math.cos(t0 * 0.8) * 2.5) : look(dt, x + p.gx * 0.16, z + p.gz * 0.16, y);
  if (!paused()) (since += dt) > 60 && autosave();
  if (!paused() && !p.job) guide.walk(p.speed * dt);
  guide.draw(w, dt, paused() || !playing || !ring.hidden);
  hud(dt, p.stamina, p.tired > 0, p.health), mailTag(w, dt);
  offer(w);
  focus(w);
  $("#pain").style.opacity = String((pain = Math.max(0, pain - dt * 2.4)) * 0.8);
  $("#say").style.opacity = String(Math.min(1, (fade = Math.max(0, fade - dt)) * 2));
  renderer.render(scene, camera);
  if (!warmed) (warmed = true), farm.settle(), plants.settle();
}
let warmed = false;

const clock = new THREE.Clock();
let held = false;
void ready.then(() =>
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.1, clock.getDelta());
    // 그래픽 연결이 끊긴 동안에는 보이지 않으니, 혼자라면 돌아올 때까지 멈춘다
    if (held || (!net.on && renderer.getContext().isContextLost())) return;
    left += dt;
    if (frozen()) left = 0;
    // 한 번 어긋났다고 화면까지 멈추면 저장도 못 한다. 적어 두고 이어 간다
    try {
      while (left >= TICK && !frozen()) (left -= TICK), tick();
    } catch (err) {
      console.error("계산", err);
    }
    try {
      draw(dt, left / TICK);
    } catch (err) {
      console.error("그리기", err);
    }
  }),
);
// 창이 뒤로 가면 브라우저가 그리기를 멈춘다. 함께할 때는 계산만이라도 이어 가야 남이 기다리지 않는다
let hiddenAt = 0;
steady(() => {
  const now = performance.now();
  if (document.hidden && net.on && hiddenAt) for (let t = Math.min(3, (now - hiddenAt) / 1000); t >= TICK; t -= TICK) tick();
  hiddenAt = now;
});
/** 가려진 창에서도 늦춰지지 않는 시계. 브라우저는 오래 가려진 창의 시계를 1분에 한 번까지 늦추지만 일꾼(Worker)의 시계는 그대로 둔다. */
function steady(f: () => void): void {
  const plain = () => void setInterval(f, 200);
  try {
    const clock = new Worker(new URL("./clock.js", import.meta.url));
    let on = false;
    clock.onmessage = () => ((on = true), f());
    // 일꾼을 막아 둔 곳에서는 보통 시계를 쓴다
    setTimeout(() => on || (clock.terminate(), plain()), 3000);
  } catch {
    plain();
  }
}
/** 시험 도구의 손잡이. */
/** 지금 사람이 벽이나 물건을 가장 깊이 파고든 정도 (칸)와 그 상대. 시험 도구가 잰다. */
function sunk(): [number, string] {
  const w = world.now!, p = w.me;
  let worst = 0, who = "";
  const note = (d: number, name: string) => d > worst && ((worst = d), (who = name));
  for (const b of stage.blocks) if (!b.off && b.hi > p.y + 0.27 && b.lo < p.y + RULES.tall - 0.02 && Math.hypot(b.p[0][0] - p.x, b.p[0][1] - p.z) < 9) note(Math.hypot(...(pushOut(p.x, p.z, b.hi > p.y + 1.05 ? RULES.head : RULES.radius, b.p) ?? [0, 0])), `벽 ${b.p[0].map((v) => v.toFixed(1))}`);
  for (const b of w.bodies) if (b.kind !== "grass" && b.kind !== "dummy" && !b.fix && b.gone <= 0 && !b.by && b.fly <= 0 && b.y + b.h > p.y + 0.27 && b.y < p.y + 1.8) note(RULES.radius + b.r - Math.hypot(b.x - p.x, b.z - p.z), b.kind);
  return [worst, who];
}
Object.assign(window, { __play: { weather, shoot: (list: Record<string, Pose>, out: number) => shoot(renderer, list, out), CROPS, fx, sunk, ready, world, stage, controls, tick, draw, scene, renderer, camera, get me() { return myself.me; }, get mine() { return myself; }, props, builds, net, others, shop, tell, farm, plants, LOOKS: SLOTS, PRESETS, dressRoom: dressDoll, turn: (t: number) => (turn = t), bag, sky, endNight, paused, front, station, host, begin: () => (front.go("", false), host.start(-1), (playing = false)), hold: (h: boolean) => (held = h), WIND, set dist(v: number) { dist = v; }, clashes: () => farm.clashes() } });
