// 첫 시험판: 농장을 걸어 다니며 구르고, 롱소드로 허수아비를 때린다.
import * as THREE from "three";
import { hidden, partsOf, PRESETS } from "../looks";
import { Actor, PUSHER } from "../render/actor";
import { Farm, H, high, SOFT, W } from "../render/farm";
import { makeStage } from "../render/stage";
import { throwFar } from "../sim/matter";
import { type Block, pushOut } from "../sim/shape";
import { type Body, type Input, type Kind, RULES, TICK, World, yawOf } from "../sim/world";
import { Flames, Fx } from "./fx";
import { Controls } from "./input";
import { Sound } from "./sound";
import "./play.css";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const { renderer, scene, camera, follow } = makeStage($("#view") as HTMLCanvasElement);
const farm = new Farm(), fx = new Fx(), sound = new Sound();
scene.add(farm.group, fx.group);

const START = { x: 22.6, z: 19 };
/** 훈련장에 놓는 것: x, z, 도는 각도. */
const YARD: Record<Exclude<Kind, "grass">, [number, number, number][]> = {
  dummy: [[22.6, 14.6, 0.35], [24.4, 15.8, 0.7], [21.6, 16.6, 0.1]],
  barrel: [[25.3, 18.3, 0.2], [26.2, 18.7, 0.9], [27.4, 21.8, 0.4]],
  water: [[29.6, 16, 0.3], [24.6, 13, 1]],
  jar: [[20.8, 18.2, 0], [21.4, 18, 0.5], [21, 18.8, 1], [26.7, 16.2, 0.2]],
  boulder: [[27.4, 16.9, 0.5], [30.6, 17.6, 1.4]],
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

const controls = new Controls($("#view"), { use: $("#use"), roll: $("#roll"), jump: $("#jump"), shove: $("#shove"), grab: $("#grab"), heat: $("#heat") });
controls.onWake = () => (sound.wake(), document.body.classList.add("played"));
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.7), spot = new THREE.Vector3();
const world = { now: null as World | null }, stage = { blocks: [] as Block[] };

function read(px: number, pz: number): Input {
  const c = controls.read(), sin = Math.sin(YAW), cos = Math.cos(YAW);
  let aim: number | null = null, far: number | null = null;
  if (controls.mouse && !controls.touch) {
    ray.setFromCamera(new THREE.Vector2((controls.mouse.x / innerWidth) * 2 - 1, 1 - (controls.mouse.y / innerHeight) * 2), camera);
    if (ray.ray.intersectPlane(floor, spot) && Math.hypot(spot.x - px, spot.z - pz) > 0.2) (aim = yawOf(spot.x - px, spot.z - pz)), (far = Math.hypot(spot.x - px, spot.z - pz));
  }
  // 화면의 위쪽이 카메라가 보는 쪽이다
  return { mx: c.x * cos + c.y * sin, mz: -c.x * sin + c.y * cos, run: c.run, use: c.use, roll: c.roll, jump: c.jump, shove: c.shove, grab: c.grab, heat: c.heat, aim, far };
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
  $("#look").textContent = `외형: ${PRESETS[look0].name}`;
  void dress();
};
// 이 단계의 무기는 롱소드 하나다. 누구를 고르든 검을 든다
for (const p of PRESETS) p.look.parts.held = "held-sword";
$("#look").textContent = `외형: ${PRESETS[0].name}`;
$("#mute").onclick = () => {
  sound.on = !sound.on;
  $("#mute").textContent = sound.on ? "소리 켬" : "소리 끔";
};

const NAMES: Record<Kind, string> = { dummy: "허수아비", grass: "풀", barrel: "통", water: "물통", jar: "항아리", boulder: "바위", torch: "횃불", campfire: "모닥불" };
// 불가에는 풀이 나지 않게 자리를 넓게 잡는다
const clear = [{ name: "사람", ...START, r: 0.6, h: 1.8 }, ...[...YARD.campfire, ...YARD.torch].map(([x, z], i) => ({ name: "불가", x, z, r: i < YARD.campfire.length ? 1.25 : 0.8, h: 0.9 }))];
const extra = Object.fromEntries(Object.entries(YARD).map(([k, v]) => [k, v.map(([x, z, r]) => [x, 0, z, r] as [number, number, number, number])]));
const ready = Promise.all([farm.fill(clear, extra), dress(), ...props.map((d) => d.actor.wear([d.kind]))]).then(() => {
  // 움직이는 것은 계산이 따로 다룬다. 허수아비는 제자리에 있으므로 팔과 방패까지 모양대로 막는다
  const moving = new Set(["tuft", "flower", ...Object.keys(SOFT), ...Object.keys(YARD).filter((k) => k !== "dummy")]);
  // 나무의 잎은 높아서 밑으로 지나다니고, 뛰어 닿아도 막지 않는다
  const blocks = farm.things.filter((t) => !moving.has(t.name)).flatMap((t) => (t.name.startsWith("tree") ? t.solids.filter((q) => q.lo - t.spot[1] < 1) : t.solids));
  const thickets = farm.things.filter((t) => t.name in SOFT).map((t) => ({ x: t.x, z: t.z, r: SOFT[t.name].r * (t.spot[4] ?? 1), slow: SOFT[t.name].slow, h: Math.max(...t.solids.map((q) => q.hi)) }));
  const w = (world.now = new World({ w: W, h: H, high: (x, z) => high(x, z) > 0, blocks, thickets }));
  stage.blocks = blocks;
  w.join(1, START.x, START.z);
  for (const k of Object.keys(YARD) as (keyof typeof YARD)[]) for (const [x, z] of YARD[k]) w.add(k, x, z);
  for (const g of farm.wild) w.add("grass", g.spot[0], g.spot[2], g.spot[1]);
  size();
  look(1, START.x, START.z);
  $("#wait").remove();
});

/** 풀의 번호: 놓은 물건 다음부터. */
const wild = (target: number) => target - props.length;
const growing = new Map<number, number>(), pools = new Map<number, ReturnType<Fx["pool"]>>();
let left = 0, stride = 0, ox = START.x, oy = 0, oz = START.z, fade = 0;
let pending: { t: number; go: () => void } | null = null;
function tick(input?: Partial<Input>): void {
  const w = world.now!, p = w.players[0];
  (ox = p.x), (oy = p.y), (oz = p.z);
  w.tick(new Map([[1, { ...read(p.x, p.z), ...input }]]));
  const body = (id: number): Body => w.bodies[id];
  for (const e of w.events) {
    if (e.type === "swing") {
      const b = e.move, thrust = b.kind === "pierce";
      if (!b.plunge) pending = { t: b.from + (thrust ? 0.03 : 0.005), go: () => (thrust ? fx.thrust(p.x, p.y, p.z, e.yaw) : fx.slash(p.x, p.y, p.z, e.yaw, b.clip === "cut2"), sound.swing(thrust), p.blade.hot > 0 && fx.sparks(p.x - Math.sin(e.yaw) * 1.2, p.y + 0.8, p.z - Math.cos(e.yaw) * 1.2, 4)) };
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
    else if (e.type === "hit") {
      fx.hit(e.x, e.y, e.z, e.dx, e.dz, e.precise);
      if (e.fire) fx.sparks(e.x, e.y + 0.9, e.z, 8);
      sound.hit(e.precise);
      number(e.x, e.z, String(e.amount), e.kind, e.y);
      if (e.fire) number(e.x + 0.3, e.z, `+${e.fire}`, "fire", e.y - 0.3);
      (shake = e.precise ? 0.075 : 0.045), (shakeX = e.dx), (shakeZ = e.dz);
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
    else if (e.type === "scorch") number(body(e.target).x, body(e.target).z, String(e.amount), "fire");
    else if (e.type === "hurt") number(p.x, p.z, String(e.amount), "me", p.y);
    else if (e.type === "fell") say("쓰러졌다. 시험판이라 바로 일어난다");
    else if (e.type === "spent") sound.spent();
    else if (e.type === "splash") {
      const q = w.puddles.find((r) => r.id === e.puddle)!;
      pools.set(q.id, fx.pool(q.x, q.z, q.r));
      fx.drops(e.x, e.z);
      sound.splash();
    } else if (e.type === "change") {
      const at = e.what === "body" ? body(e.id) : p, y = at.y + (e.what === "blade" ? 0.6 : 0.2);
      if (e.change === "ignite") {
        if (e.what === "player") say("몸에 불이 붙었다! 구르거나 물에 들어가면 꺼진다");
        if (e.what !== "body" || body(e.id).kind !== "grass" || e.id % 4 === 0) sound.ignite();
      } else if (e.change === "glow") sound.glow(), fx.sparks(p.x, p.y + 0.7, p.z, 12), say("검이 달궈졌다");
      else if (e.change === "hiss") sound.hiss(), fx.steam(at.x, y, at.z), fx.steam(at.x + 0.3, y + 0.2, at.z);
      else if (e.change === "out") e.what === "body" && body(e.id).kind === "grass" ? 0 : fx.smoke(at.x, y, at.z), sound.cut();
      else if (e.change === "dry") fx.steam(at.x, y, at.z);
    }
  }
  if (p.act !== "blow") pending = null;
  if (pending && p.still <= 0 && (pending.t -= TICK) <= 0) pending.go(), (pending = null);
}

// ---- 알림과 할 수 있는 일
function say(text: string): void {
  $("#say").textContent = text;
  fade = 2.4;
}
const kg = (b: Body) => `${NAMES[b.kind]} ${b.mass}kg`;
function offer(w: World): void {
  const p = w.players[0], held = p.hold >= 0 ? w.bodies[p.hold] : null, near = !held && !p.air ? w.nearest(p) : null, fire = !held && !p.air ? w.fireNear(p) : null, hot = p.blade.hot;
  const lines: string[] = [];
  if (held) lines.push(`<b>${controls.touch ? "공격" : "왼쪽 클릭"}</b> 던지기 (${kg(held)}, ${throwFar(p.strength, held.mass).toFixed(0)}칸까지)`, `<b>${controls.touch ? "놓기" : "F"}</b> 내려놓기`);
  else {
    if (near) lines.push(`<b>${controls.touch ? "들기" : "F"}</b> ${near.mass > p.strength * 4 ? "들 수 없음" : "들기"} (${kg(near)})`);
    if (fire && p.act !== "heat") lines.push(`<b>${controls.touch ? "달구기" : "E"}</b> 누르고 있으면 검 달구기`);
    if (p.act === "heat") lines.push(hot > 0 ? "검이 벌겋게 달아올랐다" : `달구는 중 ${Math.min(99, Math.round((p.blade.heat / 1.5) * 100))}%`);
  }
  const html = lines.join("<i></i>");
  if ($("#offer").innerHTML !== html) $("#offer").innerHTML = html;
  $("#offer").hidden = !lines.length;
  $("#grab").hidden = !held && !near;
  $("#grab").textContent = held ? "놓기" : "들기";
  $("#heat").hidden = !fire;
  $("#use").textContent = held ? "던지기" : "공격";
  const chips = [hot > 0 && `<b class="hot">달궈진 검 ${Math.ceil(hot)}</b>`, p.state.burn > 0 && `<b class="burn">불탐</b>`, p.state.wet > 0 && `<b class="wet">젖음 ${Math.ceil(p.state.wet)}</b>`].filter(Boolean).join("");
  if ($("#chips").innerHTML !== chips) $("#chips").innerHTML = chips;
}

let crack = 0, rustle = 0;
function draw(dt: number, k: number): void {
  const w = world.now!, p = w.players[0], x = ox + (p.x - ox) * k, y = oy + (p.y - oy) * k, z = oz + (p.z - oz) * k, held = p.hold >= 0 ? w.bodies[p.hold] : null, big = !!held && held.mass >= 3;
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
  else if (p.act === "throw") me.drive("throw", p.t / RULES.throw.time);
  else if (p.act === "heat") me.play("heat");
  else if (p.air) me.drive("jump", 0.5 - p.vy / (RULES.jump.up * 2));
  else if (p.speed > 0.3 && big) me.play("haul", p.speed / RULES.walk * 1.2);
  else if (p.speed > 4) me.play("run", p.speed / RULES.run * 1.15);
  else if (p.speed > 0.3) me.play("walk", p.speed / RULES.walk * 1.2);
  else me.play(big ? "hold" : "idle");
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
    const s = d.stand.position;
    if (b.kind === "campfire") burning.push({ x: s.x, y: 0.12, z: s.z, s: 0.95 }, { x: s.x + 0.16, y: 0.1, z: s.z + 0.14, s: 0.6 });
    else if (b.kind === "torch" && b.state.wet <= 0) burning.push({ x: s.x, y: s.y + 0.52, z: s.z, s: 0.46 });
    else if (b.state.burn > 0) burning.push({ x: s.x + 0.1, y: s.y + b.h * 0.3, z: s.z + b.r, s: 0.6 }, { x: s.x - 0.18, y: s.y + b.h * 0.55, z: s.z + b.r * 0.5, s: 0.5 }, { x: s.x + 0.05, y: s.y + b.h * 0.85, z: s.z, s: 0.42 });
  });
  if (p.state.burn > 0) burning.push({ x: x + 0.12, y: y + 0.3, z: z + 0.25, s: 0.5 }, { x: x - 0.16, y: y + 0.7, z: z + 0.15, s: 0.4 });
  farm.wild.forEach((_, n) => {
    const b = w.bodies[n + props.length];
    if (b.state.burn > 0 && b.gone <= 0) burning.push({ x: b.x, y: b.y + 0.02, z: b.z, s: 0.42 + Math.sin(n * 7) * 0.08 });
  });
  flames.update(dt, camera, burning);
  // 불 곁에서는 타닥거린다
  if ((crack -= dt) < 0) (crack = 0.05 + ((performance.now() * 7919) % 100) / 260), burning.some((f) => Math.hypot(f.x - x, f.z - z) < 5) && sound.crackle((performance.now() % 100) / 100);
  for (const [id, m] of pools) {
    const q = w.puddles.find((r) => r.id === id);
    if (q) m.material.opacity = Math.min(1, q.t / 3);
    else fx.group.remove(m), m.geometry.dispose(), m.material.dispose(), pools.delete(id);
  }
  for (const [n, v] of growing) {
    const q = Math.min(1, v + dt * 1.6);
    farm.grow(n, q * (2 - q));
    q >= 1 ? growing.delete(n) : growing.set(n, q);
  }
  fx.update(p.still > 0 ? 0 : dt, camera);
  look(dt, x, z, y);
  hud(dt, p.stamina, p.tired > 0, p.health);
  offer(w);
  $("#say").style.opacity = String(Math.min(1, (fade = Math.max(0, fade - dt)) * 2));
  renderer.render(scene, camera);
}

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
  for (const b of stage.blocks) if (b.hi > p.y + 0.27 && b.lo < p.y + RULES.tall - 0.02 && Math.hypot(b.p[0][0] - p.x, b.p[0][1] - p.z) < 9) note(Math.hypot(...(pushOut(p.x, p.z, b.hi > p.y + 1.05 ? RULES.head : RULES.radius, b.p) ?? [0, 0])), `벽 ${b.p[0].map((v) => v.toFixed(1))}`);
  for (const b of w.bodies) if (b.kind !== "grass" && b.kind !== "dummy" && b.gone <= 0 && !b.by && b.fly <= 0 && b.y + b.h > p.y + 0.27 && b.y < p.y + 1.8) note(RULES.radius + b.r - Math.hypot(b.x - p.x, b.z - p.z), b.kind);
  return [worst, who];
}
Object.assign(window, { __play: { sunk, ready, world, stage, controls, tick, draw, scene, renderer, camera, me, props, farm, hold: (h: boolean) => (held = h), set dist(v: number) { dist = v; }, clashes: () => farm.clashes() } });
