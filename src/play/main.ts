// 첫 시험판: 농장을 걸어 다니며 구르고, 롱소드로 허수아비를 때린다.
import * as THREE from "three";
import { hidden, partsOf, PRESETS } from "../looks";
import { Actor, PUSHER } from "../render/actor";
import { Farm, FIXED, H, high, SOFT, W } from "../render/farm";
import { makeStage } from "../render/stage";
import { ABOUT, NATURE, throwFar } from "../sim/matter";
import { type Block, pushOut } from "../sim/shape";
import { type Body, type Foe, type Input, type Kind, RULES, TICK, World, yawOf } from "../sim/world";
import { Flames, Fx } from "./fx";
import { Controls, type Grip } from "./input";
import { Sound } from "./sound";
import { dressUi, type Icon, icon } from "./ui";
import { Water } from "./water";
import "./play.css";

dressUi();
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const { renderer, scene, camera, follow } = makeStage($("#view") as HTMLCanvasElement);
const farm = new Farm(), fx = new Fx(), sound = new Sound();
scene.add(farm.group, fx.group);

const START = { x: 22.6, z: 19 };
/** 훈련장에 놓는 것: x, z, 도는 각도. */
const YARD: Record<Exclude<Kind, "grass" | "fixture" | "slime">, [number, number, number][]> = {
  dummy: [[22.6, 14.6, 0.35], [24.4, 15.8, 0.7], [21.6, 16.6, 0.1]],
  barrel: [[25.3, 18.3, 0.2], [26.2, 18.7, 0.9], [27.4, 21.8, 0.4]],
  water: [[29.6, 16, 0.3], [24.6, 13, 1]],
  jar: [[20.8, 18.2, 0], [21.4, 18, 0.5], [21, 18.8, 1], [26.7, 16.2, 0.2]],
  boulder: [[29.6, 22, 0.5], [30.6, 17.6, 1.4]],
  torch: [[26.8, 19.2, 0], [29.6, 19, 0]],
  campfire: [[28.4, 17.8, 0]],
};
const me = new Actor();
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
/** 던전 태그가 달린 지역. */
const ZONES = [{ name: "슬라임 풀밭", x0: 29, z0: 25.6, x1: 39.5, z1: 36, foe: "slime" as const, max: 3, every: 14 }];
/** 슬라임 한 마리의 몸. 번갈아 쓴다. */
const gels = Array.from({ length: 3 }, () => {
  const actor = new Actor();
  actor.group.visible = false;
  scene.add(actor.group);
  return { actor, id: -1, sy: 1, vy: 0, size: 1, pop: 0, bar: null as HTMLElement | null };
});
const lootA = new Map<number, THREE.Object3D>(), lootOf: Record<string, Actor[]> = { gel: [], core: [] };
/** 통과 우물에 담긴 물. */
const bowls = new Map<number, Water>(), wellWater = new Water(0.46, true, 9);
wellWater.mesh.position.set(4.2, 0.62, 11.6);
scene.add(wellWater.mesh);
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
  const s = Math.sin(performance.now() / 14) * shake;
  follow(view.x, view.z);
  camera.position.set(view.x + Math.sin(YAW) * Math.cos(PITCH) * dist + shakeX * s, view.y + Math.sin(PITCH) * dist, view.z + Math.cos(YAW) * Math.cos(PITCH) * dist + shakeZ * s);
  camera.lookAt(view.x + shakeX * s, view.y, view.z + shakeZ * s);
}
function size(): void {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // 세로로 들면 조금 물러나 좌우가 보이게 한다
  dist = camera.aspect < 1 ? 22 : 17;
  camera.updateProjectionMatrix();
}
addEventListener("resize", size);

const controls = new Controls($("#view"), { use: $("#use"), roll: $("#roll"), jump: $("#jump"), act: $("#act") }, [...document.querySelectorAll<HTMLElement>("#skills button")]);
controls.onWake = () => (sound.wake(), document.body.classList.add("played"));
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
type Deed = "shove" | "lift" | "heat" | "look";
interface Option { deed: Deed; name: string; note: string; ok: boolean; x: number; y: number }
/** 이만큼 누르고 있으면 고르는 판이 뜬다. 끌지 않고 이 안에 떼면 톡 누른 것이다. */
const TAP = 0.17, QUICK = 0.36, PULL = 26;
const tapped = (g: Grip) => g.held < QUICK && Math.hypot(g.dx, g.dy) < 14;
/** 이어서 검을 달군다. 움직이거나 다른 것을 하면 그친다. */
let stoke = false;
/** 겨눈 자리: 방향과 거리. */
let aiming: { yaw: number; far: number } | null = null;
/** 살필 만한 가장 가까운 것. */
function subject(w: World): Body | null {
  const p = w.players[0];
  let best: Body | null = null, score = 2.6;
  for (const b of w.bodies) {
    if (b.gone > 0 || b.by || b.kind === "grass") continue;
    const dx = b.x - p.x, dz = b.z - p.z, turn = Math.abs(Math.atan2(Math.sin(yawOf(dx, dz) - p.yaw), Math.cos(yawOf(dx, dz) - p.yaw))), d = Math.hypot(dx, dz) - b.r + turn * 0.5;
    if (d < score) (score = d), (best = b);
  }
  return best;
}
const nameOf = (b: Body) => (b.fix ? FIXED[b.fix.name].name : NAMES[b.kind]);
function options(w: World): Option[] {
  const p = w.players[0], near = w.nearest(p), fire = w.fireNear(p), seen = subject(w), heavy = !!near && near.mass > p.strength * 4;
  return [
    { deed: "shove", name: "밀치기", note: "", ok: true, x: 0, y: -1 },
    { deed: "lift", name: "들기", note: near ? `${NAMES[near.kind]} ${near.mass}kg${heavy ? " 너무 무겁다" : ""}` : "들 것이 없다", ok: !!near && !heavy, x: -1, y: 0 },
    { deed: "heat", name: "검 달구기", note: fire ? "" : "불이 없다", ok: !!fire, x: 1, y: 0 },
    { deed: "look", name: "살피기", note: seen ? nameOf(seen) : "", ok: !!seen, x: 0, y: 1 },
  ];
}
/** 끌어 고른 것. 조금만 끌었으면 아직 고르지 않은 것이다. */
const chosen = (o: Option[], g: Grip) => (Math.hypot(g.dx, g.dy) < PULL ? null : o.reduce((a, b) => (b.x * g.dx + b.y * g.dy > a.x * g.dx + a.y * g.dy ? b : a)));
/** 톡 눌렀을 때 하는 일. */
const usual = (o: Option[]) => (o[1].ok ? o[1] : o[2].ok ? o[2] : o[0]);
/** 던질 자리. 손가락은 끈 만큼, 마우스는 가리킨 땅. 제자리로 되돌리면 던지지 않는다. */
function target(w: World, g: Grip): { yaw: number; far: number } | null {
  const p = w.players[0], max = throwFar(p.strength, w.bodies[p.hold].mass);
  if (g.touch) {
    const l = Math.hypot(g.dx, g.dy);
    if (l < 14) return null;
    const [x, z] = toWorld(g.dx, g.dy);
    return { yaw: yawOf(x, z), far: Math.max(0.8, Math.min(1, (l - 10) / 84) * max) };
  }
  const q = ground(g.x + g.dx, g.y + g.dy, p.y), d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 0;
  return q && d > 0.55 ? { yaw: yawOf(q.x - p.x, q.z - p.z), far: Math.min(max, d) } : null;
}

function read(w: World): Input {
  const p = w.players[0], c = controls.read(), [mx, mz] = toWorld(c.x, c.y);
  const out: Input = { mx, mz, run: c.run, use: c.use, roll: c.roll, jump: c.jump, shove: false, grab: false, heat: false, skill: c.skill, high: c.high, face: null, aim: null, far: null };
  const at = (x: number, y: number) => {
    const q = ground(x, y, 0.7);
    if (q && Math.hypot(q.x - p.x, q.z - p.z) > 0.2) (out.aim = yawOf(q.x - p.x, q.z - p.z)), (out.far = Math.hypot(q.x - p.x, q.z - p.z));
  };
  if (c.pull) out.aim = yawOf(...toWorld(c.pull.x, c.pull.y));
  else if (controls.mouse && !controls.touch) at(controls.mouse.x, controls.mouse.y);

  const grip = controls.grip, held = p.hold >= 0;
  aiming = held && grip && (grip.held > TAP || Math.hypot(grip.dx, grip.dy) > 14) ? target(w, grip) : null;
  if (aiming) out.face = aiming.yaw;
  if (grip && c.roll) controls.cancel();
  // 겨누는 동안의 공격 단추는 바로 던진다
  if (held && aiming && c.use) (out.aim = aiming.yaw), (out.far = aiming.far), controls.cancel();
  const done = controls.taken();
  if (done && held) {
    const t = tapped(done) ? null : target(w, done);
    if (t) (out.use = true), (out.aim = t.yaw), (out.far = t.far);
    else if (tapped(done)) out.grab = true;
  } else if (done) {
    const o = options(w), pick = chosen(o, done) ?? (tapped(done) ? usual(o) : null);
    if (pick && !pick.ok) say(pick.note || "할 수 없다");
    else if (pick?.deed === "shove") {
      out.shove = true;
      // 고르느라 움직인 만큼은 겨눈 것으로 치지 않는다
      out.aim = null;
      if (!done.touch && controls.mouse) at(done.x, done.y);
    } else if (pick?.deed === "lift") out.grab = true;
    else if (pick?.deed === "heat") stoke = true;
    else if (pick?.deed === "look") {
      const b = subject(w)!, s = b.state;
      say(`${nameOf(b)}${b.fixed ? "" : ` ${b.mass}kg`}. ${ABOUT[b.mat]}${s.burn > 0 ? ". 타고 있다" : s.wet > 0 ? ". 젖어 있어 불이 붙지 않는다" : ""}`, 4);
    }
  }
  if (stoke && (c.use || c.roll || c.jump || c.skill >= 0 || out.shove || Math.hypot(mx, mz) > 0.3 || !w.fireNear(p))) stoke = false;
  out.heat = stoke;
  return out;
}
/** 고르는 판을 그린다. */
const ring = $("#ring");
function menu(w: World): void {
  const g = controls.grip, p = w.players[0], open = !!g && p.hold < 0 && (g.held > TAP || Math.hypot(g.dx, g.dy) > 14);
  ring.hidden = !open;
  if (!open) return;
  const o = options(w), on = chosen(o, g), html = "<i></i>" + o.map((q) => `<div class="opt${q.ok ? "" : " no"}${q === on ? " on" : ""}" style="transform:translate(${q.x * 46}px,${q.y * 60}px) translate(${q.x * 50 - 50}%,-50%)">${icon(q.deed)}<div>${q.name}${q.note ? `<small>${q.note}</small>` : ""}</div></div>`).join("");
  put(ring, html);
  ring.style.transform = `translate(${Math.max(170, Math.min(innerWidth - 150, g.x))}px, ${Math.max(100, Math.min(innerHeight - 90, g.y))}px)`;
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
function hud(dt: number, stamina: number, tired: boolean, health: number): void {
  $("#stamina i").style.transform = `scaleX(${stamina / RULES.stamina})`;
  $("#stamina").classList.toggle("tired", tired);
  $("#health i").style.transform = `scaleX(${health / 100})`;
  for (let i = numbers.length - 1; i >= 0; i--) {
    const n = numbers[i];
    n.t += dt;
    if (n.t > 0.75) {
      n.el.remove();
      numbers.splice(i, 1);
      continue;
    }
    at.set(n.x, n.y + Math.min(0.5, n.t * 2.4) - Math.max(0, n.t - 0.25) * 0.2, n.z).project(camera);
    n.el.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, -50%) scale(${n.t < 0.08 ? 1.35 : 1})`;
    n.el.style.opacity = String(Math.min(1, (0.75 - n.t) * 5));
  }
}

// ---- 외형 바꾸기
let look0 = 0;
const dress = () => me.wear(partsOf(PRESETS[look0].look), PRESETS[look0].look.colors, hidden(PRESETS[look0].look));
$("#look").onclick = () => {
  look0 = (look0 + 1) % PRESETS.length;
  $("#look").innerHTML = `${icon("shirt")}${PRESETS[look0].name}`;
  void dress();
};
// 이 단계의 무기는 롱소드 하나다. 누구를 고르든 검을 든다
for (const p of PRESETS) p.look.parts.held = "held-sword";
$("#look").innerHTML = `${icon("shirt")}${PRESETS[0].name}`;
const voice = () => {
  $("#mute").innerHTML = icon(sound.on ? "sound" : "quiet");
  $("#mute").setAttribute("aria-label", sound.on ? "소리 끄기" : "소리 켜기");
};
voice();
$("#mute").onclick = () => {
  sound.on = !sound.on;
  voice();
};

const NAMES: Record<Kind, string> = { fixture: "", slime: "초록 슬라임", dummy: "허수아비", grass: "풀", barrel: "통", water: "물통", jar: "항아리", boulder: "바위", torch: "횃불", campfire: "모닥불" };
// 불가에는 풀이 나지 않게 자리를 넓게 잡는다
const clear = [{ name: "사람", ...START, r: 0.6, h: 1.8 }, ...[...YARD.campfire, ...YARD.torch].map(([x, z], i) => ({ name: "불가", x, z, r: i < YARD.campfire.length ? 1.25 : 0.8, h: 0.9 }))];
const extra = Object.fromEntries(Object.entries(YARD).map(([k, v]) => [k, v.map(([x, z, r]) => [x, 0, z, r] as [number, number, number, number])]));
const ready = Promise.all([farm.fill(clear, extra), dress(), ...props.map((d) => d.actor.wear([d.kind])), ...gels.map((g) => g.actor.wear(["slime", "gel-slime"]))]).then(() => {
  // 움직이는 것은 계산이 따로 다룬다. 허수아비는 제자리에 있으므로 팔과 방패까지 모양대로 막는다
  const moving = new Set(["tuft", "flower", ...Object.keys(SOFT), ...Object.keys(YARD).filter((k) => k !== "dummy")]);
  // 나무의 잎은 높아서 밑으로 지나다니고, 뛰어 닿아도 막지 않는다
  const solid = new Map(farm.things.filter((t) => !moving.has(t.name)).map((t) => [t, (t.name.startsWith("tree") ? t.solids.filter((q) => q.lo - t.spot[1] < 1) : t.solids) as Block[]]));
  const soft = new Map(farm.things.filter((t) => t.name in SOFT).map((t) => [t, { x: t.x, z: t.z, r: SOFT[t.name].r * (t.spot[4] ?? 1), slow: SOFT[t.name].slow, h: Math.max(...t.solids.map((q) => q.hi)) }]));
  const blocks = [...solid.values()].flat();
  const w = (world.now = new World({ w: W, h: H, high: (x, z) => high(x, z) > 0, blocks, thickets: [...soft.values()], zones: ZONES }));
  stage.blocks = blocks;
  w.join(1, START.x, START.z);
  for (const k of Object.keys(YARD) as (keyof typeof YARD)[]) for (const [x, z] of YARD[k]) w.add(k, x, z);
  for (const g of farm.wild) w.add("grass", g.spot[0], g.spot[2], g.spot[1]);
  // 붙박이도 재질의 규칙을 따른다. 굵기는 땅에 닿는 모양에서 잰다
  for (const { thing: t } of farm.fixed) {
    const f = FIXED[t.name], low = t.name.startsWith("tree") ? solid.get(t)! : t.solids, xs = low.flatMap((q) => q.p.map((v) => v[0])), zs = low.flatMap((q) => q.p.map((v) => v[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    w.addFixture((x0 + x1) / 2, (z0 + z1) / 2, t.spot[1], Math.max(x1 - x0, z1 - z0) / 2, Math.max(...t.solids.map((q) => q.hi)) - t.spot[1], f.mat, f.hp, { name: t.name, blocks: solid.get(t) ?? [], thicket: soft.get(t), safe: f.safe, stump: !!f.stump, wide: f.wide });
  }
  props.forEach((d, n) => {
    if (d.kind !== "water") return;
    const b = new Water(0.262, true, n);
    b.mesh.position.y = 0.87;
    d.stand.add(b.mesh);
    bowls.set(n, b);
  });
  fx.onDrop = (x, z) => {
    for (const [id, m] of pools) {
      const q = w.puddles.find((v) => v.id === id);
      if (q && Math.hypot(x - q.x, z - q.z) < q.r) m.water.ripple(x - q.x, z - q.z, 0.5);
    }
  };
  size();
  look(1, START.x, START.z);
  $("#wait").remove();
});

/** 풀의 번호: 놓은 물건 다음부터. */
const wild = (target: number) => target - props.length;
const growing = new Map<number, number>(), pools = new Map<number, { water: Water; t: number }>();
/** 붙박이의 번호: 풀 다음부터. */
const fixAt = (target: number) => target - props.length - farm.wild.length;
/** 붙박이마다: 그을린 정도, 사라진 정도, 흔들림, 다시 자라는 중(0..1). */
const scar = new Map<number, { char: number; gone: number; shake: number; sx: number; sz: number; back: number }>();
const scarOf = (n: number) => {
  let v = scar.get(n);
  if (!v) scar.set(n, (v = { char: 0, gone: 0, shake: 0, sx: 0, sz: 0, back: 1 }));
  return v;
};
const LEAVES: Record<string, string[]> = { "tree-0": ["#63b257", "#4b9a4c", "#8cc653"], "tree-1": ["#8cc653", "#6daa5c", "#c4e08a"], "tree-blossom": ["#f7b3c8", "#fbd3de", "#e88fae"], bush: ["#8cc653", "#6daa5c", "#e2504d"] };
let left = 0, stride = 0, ox = START.x, oy = 0, oz = START.z, fade = 0;
let pending: { t: number; go: () => void } | null = null;
function tick(input?: Partial<Input>): void {
  const w = world.now!, p = w.players[0];
  (ox = p.x), (oy = p.y), (oz = p.z);
  w.tick(new Map([[1, { ...read(w), ...input }]]));
  const body = (id: number): Body => w.bodies[id];
  const gelOf = (id: number) => gels.find((g) => g.id === id);
  for (const e of w.events) {
    const fix = "target" in e && fixAt(e.target) >= 0 && fixAt(e.target) < farm.fixed.length ? fixAt(e.target) : -1;
    if (fix >= 0 && "x" in e && (e.type === "hit" || e.type === "knock" || e.type === "cut" || e.type === "ash" || e.type === "broke" || e.type === "grow")) {
      const b = body(e.target), v = scarOf(fix), name = farm.fixed[fix].thing.name, tree = name.startsWith("tree");
      if (e.type === "hit" || e.type === "knock") {
        const l = Math.hypot(b.x - p.x, b.z - p.z) || 1;
        (v.shake = 1), (v.sx = (b.x - p.x) / l), (v.sz = (b.z - p.z) / l);
        if (e.type === "knock") {
          sound.bump(7), fx.shards(e.x, e.y + 0.5, e.z, "wood");
          if (v.gone < 0.5) fx.leaves(b.x, 2.3, b.z, 9, LEAVES[name]);
          continue;
        }
      } else if (e.type === "grow") {
        (v.back = 0), (v.char = tree ? v.char : 0);
        if (!tree) v.gone = 0;
        continue;
      } else {
        v.back = -1;
        if (e.type === "cut") fx.leaves(b.x, 0.4, b.z, 16, LEAVES[name]), sound.cut();
        else if (e.type === "ash") {
          (v.char = 1), (v.gone = 1);
          fx.scorch(b.x, b.y, b.z, tree ? 1.1 : b.r + 0.35);
          for (let k = 0; k < (tree ? 5 : 2); k++) fx.ash(b.x, b.y + (tree ? 1.6 + k * 0.4 : 0.3), b.z);
          fx.smoke(b.x, b.y + (tree ? 1.8 : 0.4), b.z);
        } else fx.shards(b.x, b.y, b.z, "wood"), sound.smash(false), (v.gone = 1);
        continue;
      }
    }
    if (e.type === "swing") {
      const b = e.move, thrust = b.kind === "pierce";
      if (b.clip === "spin") {
        pending = { t: b.from, go: () => {
          sound.swing(false);
          for (const [k, t] of [[0, 0.4], [1, 2.4], [2, 4.4]]) fx.slash(p.x, p.y - 0.06 + k * 0.05, p.z, e.yaw, false, t);
        } };
      } else if (b.kind === "blunt") pending = { t: b.from, go: () => sound.shove() };
      else if (!b.plunge) pending = { t: b.from + (thrust ? 0.03 : 0.005), go: () => (thrust ? fx.thrust(p.x, p.y, p.z, e.yaw) : fx.slash(p.x, p.y, p.z, e.yaw, b.clip === "cut2"), sound.swing(thrust), p.blade.hot > 0 && fx.sparks(p.x - Math.sin(e.yaw) * 1.2, p.y + 0.8, p.z - Math.cos(e.yaw) * 1.2, 4)) };
      else pending = { t: b.from, go: () => sound.swing(true) };
    } else if (e.type === "roll") (pending = null), sound.roll(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "jump") sound.jump(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "land") (pending = null), sound.land(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "slam") sound.land(true), fx.slam(p.x, p.y, p.z), (shake = 0.09), (shakeX = 0.3), (shakeZ = 1);
    else if (e.type === "shove") sound.shove();
    else if (e.type === "throw") sound.shove();
    else if (e.type === "lift" || e.type === "put") sound.lift();
    else if (e.type === "full") say("내려놓을 자리가 없다");
    else if (e.type === "heavy") say(`너무 무겁다 (${e.mass}kg, ${e.limit}kg까지)`);
    else if (e.type === "spawn" || e.type === "hop" || e.type === "crouch" || e.type === "leap" || e.type === "splat" || e.type === "slain") {
      const b = body(e.target), g = gelOf(e.target), near = Math.hypot(b.x - p.x, b.z - p.z) < 11;
      if (e.type === "splat") {
        if (near) sound.splat(), (shake = Math.max(shake, 0.05)), (shakeX = 0.2), (shakeZ = 1);
        if (g) g.vy = -7;
        fx.goo(b.x, 0.2, b.z, 0, 0, 16);
      } else if (e.type === "slain") {
        sound.splat(), sound.crit();
        fx.goo(b.x, 0.4, b.z, 0, 0, 34), fx.slam(b.x, 0, b.z);
        if (g) (g.id = -1), (g.actor.group.visible = false);
      } else if (e.type !== "spawn" && near) sound.jelly(e.type === "crouch" ? 0.7 : e.type === "leap" ? 1.3 : 1);
    } else if (e.type === "got") sound.got(e.loot === "core" ? 1 : 0), fx.sparks(p.x, p.y + 0.9, p.z, 3);
    else if (e.type === "hit") {
      const foe = !!body(e.target).foe, g = gelOf(e.target);
      fx.hit(e.x, e.y, e.z, e.dx, e.dz, e.precise && !e.weak);
      if (foe) fx.goo(e.x, e.y + 0.4, e.z, e.dx, e.dz, e.crit ? 20 : e.weak ? 4 : 10);
      if (g) (g.vy += e.crit ? -9 : e.weak ? -3 : -6), (g.pop = e.crit ? 1 : 0.4);
      if (e.crit) fx.sparks(e.x, e.y + 0.4, e.z, 16), sound.crit();
      else if (e.weak) sound.dull(), sound.jelly(0.8);
      if (e.fire) fx.sparks(e.x, e.y + 0.9, e.z, 8);
      if (!e.weak && !e.crit) sound.hit(e.precise);
      number(e.x, e.z, String(e.amount), e.crit ? "crit" : e.weak ? "weak" : e.kind, e.y);
      if (e.fire) number(e.x + 0.3, e.z, `+${e.fire}`, "fire", e.y - 0.3);
      (shake = e.crit ? 0.12 : e.weak ? 0.02 : e.precise ? 0.075 : 0.045), (shakeX = e.dx), (shakeZ = e.dz);
      props[e.target]?.actor.flash(1);
      if (controls.touch) navigator.vibrate?.(e.precise ? 28 : 14);
    } else if (e.type === "bump") sound.bump(e.power), e.power > 5 && fx.dust(e.x, e.z, e.y);
    else if (e.type === "cut") fx.cut(e.x, e.y, e.z, e.x - p.x, e.z - p.z), sound.cut(), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "ash") fx.ash(e.x, e.y, e.z), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "broke") {
      const m = body(e.target).mat;
      fx.shards(e.x, e.y, e.z, m === "clay" ? "clay" : m === "stone" ? "stone" : "wood");
      sound.smash(m === "clay");
      shake = Math.max(shake, 0.06);
    } else if (e.type === "grow") wild(e.target) >= 0 ? growing.set(wild(e.target), 0) : fx.dust(e.x, e.z, e.y);
    else if (e.type === "scorch") fixAt(e.target) < 0 && number(body(e.target).x, body(e.target).z, String(e.amount), "fire");
    else if (e.type === "hurt") number(p.x, p.z, String(e.amount), "me", p.y), e.amount > 4 && (sound.hurt(), (pain = 1), (shake = 0.08), (shakeX = 1), (shakeZ = 0.3));
    else if (e.type === "fell") say("쓰러졌다. 시험판이라 바로 일어난다");
    else if (e.type === "spent") sound.spent();
    else if (e.type === "splash") {
      const q = w.puddles.find((r) => r.id === e.puddle)!;
      const water = new Water(q.r, false, q.id);
      water.mesh.position.set(q.x, 0.03 + (q.id % 5) * 0.002, q.z);
      scene.add(water.mesh);
      pools.set(q.id, { water, t: 0 });
      fx.splash(e.x, 0, e.z);
      sound.splash();
    } else if (e.type === "change") {
      const at = e.what === "body" ? body(e.id) : p, y = at.y + (e.what === "blade" ? 0.6 : 0.2);
      if (e.change === "ignite") {
        if (e.what === "player") say("몸에 불이 붙었다! 구르거나 물에 들어가면 꺼진다");
        if (e.what !== "body" || body(e.id).kind !== "grass" || e.id % 4 === 0) Math.hypot(at.x - p.x, at.z - p.z) < 12 && sound.ignite();
      } else if (e.change === "glow") (stoke = false), sound.glow(), fx.sparks(p.x, p.y + 0.7, p.z, 12), say("검이 달궈졌다");
      else if (e.change === "hiss") sound.hiss(), fx.steam(at.x, y, at.z), fx.steam(at.x + 0.3, y + 0.2, at.z);
      else if (e.change === "out") e.what === "body" && body(e.id).kind === "grass" ? 0 : fx.smoke(at.x, y, at.z), sound.cut();
      else if (e.change === "dry") fx.steam(at.x, y, at.z);
    }
  }
  if (p.act !== "blow") pending = null;
  if (pending && p.still <= 0 && (pending.t -= TICK) <= 0) pending.go(), (pending = null);
}

// ---- 알림과 할 수 있는 일
function say(text: string, time = 2.4): void {
  $("#say").textContent = text;
  fade = time;
}
let zone = "";
const put = (el: HTMLElement, html: string) => el.dataset.now !== html && ((el.dataset.now = html), (el.innerHTML = html));
for (const [k, n] of [["#roll", "구르기"], ["#jump", "점프"]]) put($(k), icon(k.slice(1) as Icon, 2)), $(k).setAttribute("aria-label", n);
const skillKeys = [...document.querySelectorAll<HTMLElement>("#skills button")], SHORT = ["돌진", "회전", "자루"];
skillKeys.forEach((b, i) => (b.insertAdjacentHTML("afterbegin", icon((["dash", "spin", "pommel"] as const)[i], 1)), (b.querySelector("span")!.textContent = SHORT[i])));
function offer(w: World): void {
  const p = w.players[0], held = p.hold >= 0 ? w.bodies[p.hold] : null, hot = p.blade.hot, act = controls.touch ? "행동" : "오른쪽 클릭", o = held ? null : options(w), best = o && usual(o);
  let html = "";
  if (aiming && held) html = `${icon("throw")}떼면 던진다 <b>${aiming.far.toFixed(1)}칸</b> (${throwFar(p.strength, held.mass).toFixed(0)}칸까지)`;
  else if (held) html = `<b>${act}</b>${icon("throw")}누른 채 끌어 던지기${icon("put")}톡 눌러 놓기`;
  else if (p.act === "heat") html = icon("heat") + (hot > 0 ? "검이 벌겋게 달아올랐다" : `달구는 중 ${Math.min(99, Math.round((p.blade.heat / 1.5) * 100))}%`);
  else if (best && best.deed !== "shove" && !p.air) html = `<b>${act}</b>${icon(best.deed)}${best.name}${best.note ? ` (${best.note})` : ""}`;
  put($("#offer"), html);
  $("#offer").hidden = !html || !ring.hidden;
  put($("#act"), icon(held ? "put" : best!.deed, 2) + "<span>행동</span>");
  $("#act").setAttribute("aria-label", held ? "놓기, 끌어서 던지기" : best!.name);
  put($("#use"), icon(held ? "throw" : "sword", 2));
  $("#use").setAttribute("aria-label", held ? "던지기" : "공격");
  skillKeys.forEach((b, i) => (b.classList.toggle("off", !!held || p.tired > 0 || p.stamina <= 0), b.classList.toggle("on", p.act === "blow" && p.move === p.weapon.skills[i])));
  const now = ZONES.find((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1)?.name ?? "";
  if (now !== zone && (zone = now)) say(now);
  const chips = [hot > 0 && `<b>${icon("hot")}${Math.ceil(hot)}</b>`, p.state.burn > 0 && `<b>${icon("burn")}불탐</b>`, p.state.wet > 0 && `<b>${icon("wet")}${Math.ceil(p.state.wet)}</b>`, p.bag.gel + p.bag.core > 0 && `<b>${icon("gel")}${p.bag.gel}${icon("core")}${p.bag.core}</b>`].filter(Boolean).join("");
  put($("#chips"), chips);
}

let crack = 0, rustle = 0, pain = 0, wade = 0;
/** 슬라임의 몸: 용수철처럼 눌리고 늘어난다. 부피는 그대로다. */
function jelly(dt: number, w: World, burning: { x: number; y: number; z: number; s: number }[], marks: Parameters<Fx["aim"]>[0]): void {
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
    if (b.still <= 0) {
      const n = 4;
      for (let k = 0; k < n; k++) (g.vy += ((rest - g.sy) * 190 - g.vy * 9) * (dt / n)), (g.sy = Math.max(0.28, Math.min(1.6, g.sy + g.vy * (dt / n))));
      g.pop = Math.max(0, g.pop - dt * 3);
    }
    // 상할수록 젤리가 떨어져 나가 작아진다
    g.size += (0.7 + 0.34 * (b.left / b.hp) - g.size) * Math.min(1, dt * 7);
    const wide = 1 / Math.sqrt(g.sy), jolt = b.still > 0 ? Math.sin(performance.now() / 9) * 0.04 : f.mood === "crouch" ? Math.sin(performance.now() / 24) * 0.018 : 0, o = g.actor.group;
    o.position.set(b.x + jolt, b.y, b.z);
    const to = f.yaw;
    o.rotation.y += Math.atan2(Math.sin(to - o.rotation.y), Math.cos(to - o.rotation.y)) * Math.min(1, dt * 9);
    o.scale.set(g.size * wide, g.size * g.sy, g.size * wide);
    g.actor.update(b.still > 0 ? 0 : dt);
    const core = g.actor.bone("core");
    if (core) {
      // 코어의 자리는 계산이 정한 그대로다. 겨눈 곳과 보이는 곳이 같아야 한다
      const c = Math.cos(o.rotation.y), n = Math.sin(o.rotation.y), k = f.mood === "splat" ? 1.45 : f.mood === "stun" ? 1.2 : 1;
      core.position.set((f.cx * c - f.cz * n) / o.scale.x, (5.8 + (f.mood === "splat" ? 1.8 : Math.sin(f.t * 3) * 0.3)) / 16, (f.cx * n + f.cz * c) / o.scale.z);
      core.scale.set((k * g.size) / o.scale.x, (k * g.size) / o.scale.y, (k * g.size) / o.scale.z).multiplyScalar(1 + g.pop * 0.35);
    }
    if (f.mood === "crouch" || f.mood === "leap") marks.push({ x: f.tx, y: 0, z: f.tz, r: f.mood === "leap" ? 1.05 : 1.05 * Math.min(1, 0.3 + f.t / f.wait), kind: "danger" });
    if (b.state.burn > 0) burning.push({ x: b.x + 0.2, y: b.y + 0.4, z: b.z + 0.2, s: 0.6 }, { x: b.x - 0.2, y: b.y + 0.5, z: b.z, s: 0.5 });
    if (b.left < b.hp) {
      if (!g.bar) $("#foes").append((g.bar = document.createElement("i")));
      at.set(b.x, b.y + 1.25 * g.size, b.z).project(camera);
      g.bar.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, -50%)`;
      g.bar.style.setProperty("--k", String(Math.max(0, b.left / b.hp)));
    }
    if (g.bar) g.bar.hidden = b.left >= b.hp;
  }
  for (const g of gels) if (g.id < 0 && g.bar) g.bar.hidden = true;
}
/** 떨어진 것. 돌며 살짝 떠 있다. */
function loot(w: World): void {
  for (const l of w.loot) {
    if (lootA.has(l.id)) continue;
    const a = lootOf[l.kind].pop() ?? new Actor();
    if (!a.group.children.length) void a.wear([`loot-${l.kind}`]);
    a.group.name = l.kind;
    lootA.set(l.id, a.group), (a.group.userData.actor = a);
    scene.add(a.group);
  }
  for (const [id, o] of lootA) {
    const l = w.loot.find((q) => q.id === id && q.t < 1e8);
    if (!l) scene.remove(o), lootA.delete(id), lootOf[o.name].push(o.userData.actor);
    else o.position.set(l.x, l.y + 0.06 + (l.y < 0.02 ? Math.sin(l.t * 3) * 0.04 + 0.04 : 0), l.z), o.rotation.set(0, l.t * 1.8, 0), o.scale.setScalar(1.25);
  }
}
/** 붙박이: 그을리고, 사라지고, 흔들리고, 다시 자란다. */
function fixtures(dt: number, w: World, burning: { x: number; y: number; z: number; s: number }[]): void {
  const first = props.length + farm.wild.length;
  farm.fixed.forEach(({ thing, stand, i }, n) => {
    const b = w.bodies[first + n], lit = b.state.burn > 0 && b.gone <= 0;
    if (!lit && !scar.has(n)) return;
    const v = scarOf(n), tree = b.mat === "tree";
    if (lit) {
      const k = 1 - b.state.burn / NATURE[b.mat].burn!;
      v.char = Math.max(v.char, Math.min(1, k * 1.7));
      v.gone = Math.max(v.gone, Math.max(0, (k - 0.42) / 0.58) * 0.96);
      const high = b.h * (1 - v.gone * 0.4), m = tree ? 7 : b.h > 0.7 ? 3 : 2;
      for (let q = 0; q < m; q++) {
        const a = tree ? Math.PI / 2 - YAW + (q - 3) * 0.62 : q * 2.4 + n, d = tree ? 1.25 : b.r * 0.55;
        burning.push({ x: thing.name === "fence" ? b.x + (thing.spot[3] ? 0 : (q - 1) * 0.36) : b.x + Math.cos(a) * d, y: b.y + (tree ? 1.7 + (q % 4) * 0.42 : high * (0.25 + 0.3 * (q % 3))), z: thing.name === "fence" ? b.z + (thing.spot[3] ? (q - 1) * 0.36 : 0.05) : b.z + Math.sin(a) * d, s: (tree ? 1.05 : 0.6) * (1 - v.gone * 0.45) });
      }
    } else if (b.gone <= 0 && v.back >= 1) (v.char = Math.max(0, v.char - dt / 14)), (v.gone = Math.max(0, v.gone - dt / 14));
    let size = 1;
    if (v.back >= 0 && v.back < 1) {
      v.back = Math.min(1, v.back + dt * (tree ? 0.5 : 1.4));
      if (tree) (v.char = Math.min(v.char, 1 - v.back)), (v.gone = Math.min(v.gone, 1 - v.back));
      else size = v.back * (2 - v.back);
    }
    if (v.back < 0 && !tree) size = v.gone >= 1 && v.char >= 1 ? 1 : 0;
    v.shake = Math.max(0, v.shake - dt * 2.6);
    const q = Math.sin((1 - v.shake) * 26) * v.shake * v.shake * (tree ? 0.035 : 0.09);
    stand.char(i, v.char, v.gone);
    farm.pose(n, size, v.sx * q, -v.sz * q);
    if (b.gone <= 0 && !lit && v.back >= 1 && v.char <= 0 && v.gone <= 0 && v.shake <= 0) scar.delete(n);
  });
}
function draw(dt: number, k: number): void {
  const w = world.now!, p = w.players[0], x = ox + (p.x - ox) * k, y = oy + (p.y - oy) * k, z = oz + (p.z - oz) * k, held = p.hold >= 0 ? w.bodies[p.hold] : null, big = !!held && held.mass >= 3;
  menu(w);
  me.group.position.set(x, y, z);
  me.group.rotation.y += (((p.yaw - me.group.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * (p.act === "none" ? 18 : 45));
  PUSHER.value.set(x, y, z, 0.8);
  // 덤불을 헤치면 잎이 떨어진다
  if (p.brush < 0.65 && p.speed > 0.4 && (rustle += p.speed * dt) > 0.45) (rustle = 0), sound.cut(), fx.cut(x, y + 0.2, z, 0, 0);
  me.sheathed = big || (p.act === "throw" && p.t < 0.3);
  me.hot += (Math.max(p.blade.hot > 0 ? 0.35 + Math.min(0.65, p.blade.hot / 12) : 0, p.act === "heat" ? p.blade.heat / 1.5 : 0) - me.hot) * Math.min(1, dt * 8);
  if (p.act === "blow") me.drive(p.move!.clip, p.t / p.move!.time);
  else if (p.act === "roll") me.drive("roll", p.t / RULES.roll.time);
  else if (p.act === "shove") me.drive("shove", p.t / RULES.shove.time);
  else if (p.act === "hurt") me.drive("hurt", p.t / RULES.hurt.time);
  else if (p.act === "throw") me.drive("throw", p.t / RULES.throw.time);
  else if (p.act === "heat") me.play("heat");
  else if (p.air) me.drive("jump", 0.5 - p.vy / (RULES.jump.up * 2));
  else if (p.speed > 0.3 && big) me.play("haul", p.speed / RULES.walk * 1.2);
  else if (p.speed > 4) me.play("run", p.speed / RULES.run * 1.15);
  else if (p.speed > 0.3) me.play("walk", p.speed / RULES.walk * 1.2);
  else me.play(big ? "hold" : "idle");
  // 다친 뒤 잠깐은 깜박이며 다치지 않는다
  me.group.visible = !(p.mercy > 0 && p.act !== "hurt" && Math.floor(p.mercy * 14) % 2);
  // 물을 밟으면 물결이 인다
  for (const [id, m] of pools) {
    const q = w.puddles.find((v) => v.id === id);
    if (q && p.y < 0.2 && Math.hypot(x - q.x, z - q.z) < q.r && (wade -= p.speed * dt) < 0) (wade = 0.7), m.water.ripple(x - q.x, z - q.z, 1.2), fx.drip(x, 0.12, z, 5, 0.9, 0.8), sound.drip();
  }
  if (p.act === "none" && !p.air && p.speed > 0.3 && (stride += p.speed * dt) > (p.speed > 4 ? 1.25 : 0.95)) (stride = 0), sound.step(p.speed > 4);
  me.update(p.still > 0 ? 0 : dt);

  const burning: { x: number; y: number; z: number; s: number }[] = [];
  props.forEach((d, i) => {
    const b = w.bodies[i], jolt = b.still > 0 ? Math.sin(performance.now() / 9) * 0.03 : 0;
    d.stand.visible = b.gone <= 0;
    if (b.gone > 0) return;
    if (b.by && b.mass < 3) {
      // 가벼운 것은 왼손에 쥔다
      me.group.updateMatrixWorld(true);
      d.stand.position.copy(me.spot("foreL", hand.set(0, -0.26, 0))).y -= 0.22;
      d.stand.rotation.set(0, 0, 0);
    } else {
      d.stand.position.set(b.by ? x : b.x, b.by ? y + 1.92 : b.y, b.by ? z : b.z);
      // 날아가는 동안은 돈다
      const spin = !b.fixed && !b.by && b.y > 0.3 && Math.hypot(b.vx, b.vz) > 1;
      if (spin) d.stand.rotation.set(d.stand.rotation.x + b.vz * dt * 1.6, 0, d.stand.rotation.z - b.vx * dt * 1.6);
      else if (b.kind === "dummy") d.stand.rotation.set(b.tz * 0.5 + jolt, 0, -b.tx * 0.5 + jolt);
      else {
        const q = Math.min(1, dt * 18);
        d.stand.rotation.set(d.stand.rotation.x * (1 - q) + jolt, 0, d.stand.rotation.z * (1 - q));
      }
    }
    d.actor.update(dt);
    const s = d.stand.position, bowl = bowls.get(i);
    if (bowl) {
      bowl.update(dt);
      if (bowl.slosh(dt, s.x, s.z)) fx.drip(s.x, s.y + 1, s.z, 2, 0.8, 0.8);
    }
    if (b.kind === "campfire") burning.push({ x: s.x, y: 0.12, z: s.z, s: 0.95 }, { x: s.x + 0.16, y: 0.1, z: s.z + 0.14, s: 0.6 });
    else if (b.kind === "torch" && b.state.wet <= 0) burning.push({ x: s.x, y: s.y + 0.52, z: s.z, s: 0.46 });
    else if (b.state.burn > 0) burning.push({ x: s.x + 0.1, y: s.y + b.h * 0.3, z: s.z + b.r, s: 0.6 }, { x: s.x - 0.18, y: s.y + b.h * 0.55, z: s.z + b.r * 0.5, s: 0.5 }, { x: s.x + 0.05, y: s.y + b.h * 0.85, z: s.z, s: 0.42 });
  });
  if (p.state.burn > 0) burning.push({ x: x + 0.12, y: y + 0.3, z: z + 0.25, s: 0.5 }, { x: x - 0.16, y: y + 0.7, z: z + 0.15, s: 0.4 });
  farm.wild.forEach((_, n) => {
    const b = w.bodies[n + props.length];
    if (b.state.burn > 0 && b.gone <= 0) burning.push({ x: b.x, y: b.y + 0.02, z: b.z, s: 0.42 + Math.sin(n * 7) * 0.08 });
  });
  const marks: Parameters<Fx["aim"]>[0] = [];
  jelly(dt, w, burning, marks);
  fixtures(dt, w, burning);
  loot(w);
  let path: [number, number, number][] = [];
  if (aiming && held) {
    const v = w.preview(p, aiming.yaw, aiming.far), end = v.path.at(-1);
    path = v.path;
    if (end) marks.push({ x: end[0], y: v.blocked ? 0 : end[1], z: end[2], r: held.r + 0.12, kind: v.blocked ? "halt" : "good" });
  }
  fx.aim(marks, path);
  wellWater.update(dt);
  flames.update(dt, camera, burning);
  // 불 곁에서는 타닥거린다
  if ((crack -= dt) < 0) (crack = 0.05 + ((performance.now() * 7919) % 100) / 260), burning.some((f) => Math.hypot(f.x - x, f.z - z) < 5) && sound.crackle((performance.now() % 100) / 100);
  for (const [id, m] of pools) {
    const q = w.puddles.find((r) => r.id === id);
    m.t += dt;
    // 쏟아지면 빠르게 퍼지고, 마를 때는 가장자리부터 줄어든다
    if (q) m.water.update(dt, (1 - Math.exp(-m.t * 6) * 0.85) * (0.35 + 0.65 * Math.min(1, q.t / 5)), Math.min(1, q.t / 1.5));
    else m.water.drop(), pools.delete(id);
  }
  for (const [n, v] of growing) {
    const q = Math.min(1, v + dt * 1.6);
    farm.grow(n, q * (2 - q));
    q >= 1 ? growing.delete(n) : growing.set(n, q);
  }
  fx.update(p.still > 0 ? 0 : dt, camera);
  look(dt, x + p.gx * 0.16, z + p.gz * 0.16, y);
  hud(dt, p.stamina, p.tired > 0, p.health);
  offer(w);
  $("#pain").style.opacity = String((pain = Math.max(0, pain - dt * 2.4)) * 0.8);
  $("#say").style.opacity = String(Math.min(1, (fade = Math.max(0, fade - dt)) * 2));
  renderer.render(scene, camera);
  if (!warmed) (warmed = true), farm.settle();
}
let warmed = false;

const clock = new THREE.Clock();
let held = false;
void ready.then(() =>
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.1, clock.getDelta());
    if (held) return;
    left += dt;
    while (left >= TICK) (left -= TICK), tick();
    draw(dt, left / TICK);
  }),
);
/** 시험 도구의 손잡이. */
/** 지금 사람이 벽이나 물건을 가장 깊이 파고든 정도 (칸)와 그 상대. 시험 도구가 잰다. */
function sunk(): [number, string] {
  const w = world.now!, p = w.players[0];
  let worst = 0, who = "";
  const note = (d: number, name: string) => d > worst && ((worst = d), (who = name));
  for (const b of stage.blocks) if (!b.off && b.hi > p.y + 0.27 && b.lo < p.y + RULES.tall - 0.02 && Math.hypot(b.p[0][0] - p.x, b.p[0][1] - p.z) < 9) note(Math.hypot(...(pushOut(p.x, p.z, b.hi > p.y + 1.05 ? RULES.head : RULES.radius, b.p) ?? [0, 0])), `벽 ${b.p[0].map((v) => v.toFixed(1))}`);
  for (const b of w.bodies) if (b.kind !== "grass" && b.kind !== "dummy" && !b.fix && b.gone <= 0 && !b.by && b.fly <= 0 && b.y + b.h > p.y + 0.27 && b.y < p.y + 1.8) note(RULES.radius + b.r - Math.hypot(b.x - p.x, b.z - p.z), b.kind);
  return [worst, who];
}
Object.assign(window, { __play: { sunk, ready, world, stage, controls, tick, draw, scene, renderer, camera, me, props, farm, hold: (h: boolean) => (held = h), set dist(v: number) { dist = v; }, clashes: () => farm.clashes() } });
