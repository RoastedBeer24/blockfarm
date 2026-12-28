// 첫 시험판: 농장을 걸어 다니며 구르고, 롱소드로 허수아비를 때린다.
import * as THREE from "three";
import { hidden, partsOf, PRESETS } from "../looks";
import { Actor } from "../render/actor";
import { Farm, H, high, W } from "../render/farm";
import { makeStage } from "../render/stage";
import { type Input, RULES, TICK, World, yawOf } from "../sim/world";
import { Fx } from "./fx";
import { Controls } from "./input";
import { Sound } from "./sound";
import "./play.css";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const { renderer, scene, camera, follow } = makeStage($("#view") as HTMLCanvasElement);
const farm = new Farm(), fx = new Fx(), sound = new Sound();
scene.add(farm.group, fx.group);

const START = { x: 21.4, z: 18.2 }, YARD: [number, number, number, number][] = [[22.6, 0, 14.6, 0.35], [24.4, 0, 15.6, 0.7], [22.2, 0, 16.4, 0.1]];
const me = new Actor();
me.ghost = true;
scene.add(me.group);
const dummies = YARD.map(([x, , z, r]) => {
  const a = new Actor(), stand = new THREE.Group();
  a.group.rotation.y = r;
  stand.position.set(x, 0, z);
  stand.add(a.group);
  scene.add(stand);
  return { actor: a, stand, x, z };
});

// ---- 카메라: 비스듬히 내려다보는 고정 시점
const YAW = 0.6, PITCH = 0.76, view = new THREE.Vector3(START.x, 0.7, START.z);
let dist = 17, shake = 0, shakeX = 0, shakeZ = 0;
function look(dt: number, x: number, z: number): void {
  const k = 1 - Math.exp(-dt * 7);
  view.x += (x - view.x) * k;
  view.z += (z - view.z) * k;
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

const controls = new Controls($("#view"), { use: $("#use"), roll: $("#roll") });
controls.onWake = () => (sound.wake(), document.body.classList.add("played"));
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.7), spot = new THREE.Vector3();
const world = { now: null as World | null };

function read(px: number, pz: number): Input {
  const c = controls.read(), sin = Math.sin(YAW), cos = Math.cos(YAW);
  let aim: number | null = null;
  if (controls.mouse && !controls.touch) {
    ray.setFromCamera(new THREE.Vector2((controls.mouse.x / innerWidth) * 2 - 1, 1 - (controls.mouse.y / innerHeight) * 2), camera);
    if (ray.ray.intersectPlane(floor, spot) && Math.hypot(spot.x - px, spot.z - pz) > 0.2) aim = yawOf(spot.x - px, spot.z - pz);
  }
  // 화면의 위쪽이 카메라가 보는 쪽이다
  return { mx: c.x * cos + c.y * sin, mz: -c.x * sin + c.y * cos, run: c.run, use: c.use, roll: c.roll, aim };
}

// ---- 화면 위: 막대, 피해 숫자
const numbers: { el: HTMLElement; x: number; y: number; z: number; t: number }[] = [];
function number(x: number, z: number, text: string, cls: string): void {
  const el = document.createElement("b");
  el.className = `num ${cls}`;
  el.textContent = text;
  $("#nums").append(el);
  numbers.push({ el, x: x + (numbers.length % 3 - 1) * 0.16, y: 1.75, z, t: 0 });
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

const actors = [{ name: "사람", ...START, r: 0.6, h: 1.8 }];
const ready = Promise.all([farm.fill(actors, { dummy: YARD }), dress(), ...dummies.map((d) => d.actor.wear(["dummy"]))]).then(() => {
  // 작물과 풀은 헤치고 지나간다. 허수아비는 따로 다룬다
  const soft = new Set(["tuft", "flower", "carrot", "cabbage", "tomato", "sprout", "sunflower", "dummy"]);
  const w = (world.now = new World({ w: W, h: H, high: (x, z) => high(x, z) > 0, blocks: farm.things.filter((t) => !soft.has(t.name) && t.spot[1] < 0.1).flatMap((t) => t.solids) }));
  w.join(1, START.x, START.z);
  for (const d of dummies) w.addDummy(d.x, d.z);
  for (const g of farm.wild) w.addGrass(g.spot[0], g.spot[2]);
  size();
  look(1, START.x, START.z);
  $("#wait").remove();
});

/** 풀의 번호: 허수아비 다음부터. */
const wild = (target: number) => target - dummies.length;
const growing = new Map<number, number>();
let left = 0, stride = 0, ox = START.x, oz = START.z;
function tick(input?: Input): void {
  const w = world.now!, p = w.players[0];
  (ox = p.x), (oz = p.z);
  w.tick(new Map([[1, input ?? read(p.x, p.z)]]));
  for (const e of w.events) {
    if (e.type === "swing") {
      const b = p.weapon.blows[e.blow];
      pending = { t: b.from + (b.kind === "pierce" ? 0.03 : 0.005), go: () => (b.kind === "pierce" ? fx.thrust(p.x, p.z, e.yaw) : fx.slash(p.x, p.z, e.yaw, e.blow === 1), sound.swing(b.kind === "pierce")) };
    } else if (e.type === "roll") (pending = null), sound.roll(), fx.dust(p.x, p.z);
    else if (e.type === "hit") {
      fx.hit(e.x, e.z, e.dx, e.dz, e.precise);
      sound.hit(e.precise);
      number(e.x, e.z, String(e.amount), e.precise ? "pierce" : "");
      (shake = e.precise ? 0.075 : 0.045), (shakeX = e.dx), (shakeZ = e.dz);
      dummies[e.target].actor.flash(1);
      if (controls.touch) navigator.vibrate?.(e.precise ? 28 : 14);
    } else if (e.type === "cut") fx.cut(e.x, e.z, e.x - p.x, e.z - p.z), sound.cut(), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "grow") growing.set(wild(e.target), 0);
    else if (e.type === "spent") sound.spent();
  }
  if (pending && p.still <= 0 && (pending.t -= TICK) <= 0) pending.go(), (pending = null);
}
let pending: { t: number; go: () => void } | null = null;

function draw(dt: number, k: number): void {
  const w = world.now!, p = w.players[0], x = ox + (p.x - ox) * k, z = oz + (p.z - oz) * k;
  me.group.position.set(x, 0, z);
  me.group.rotation.y += (((p.yaw - me.group.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * (p.act === "none" ? 18 : 45));
  if (p.act === "blow") {
    const b = p.weapon.blows[p.blow];
    me.drive(b.clip, p.t / b.time);
  } else if (p.act === "roll") me.drive("roll", p.t / RULES.roll.time);
  else if (p.speed > 4) me.play("run", p.speed / RULES.run * 1.15);
  else if (p.speed > 0.3) me.play("walk", p.speed / RULES.walk * 1.2);
  else me.play("idle");
  if (p.act === "none" && p.speed > 0.3 && (stride += p.speed * dt) > (p.speed > 4 ? 1.25 : 0.95)) (stride = 0), sound.step(p.speed > 4);
  me.update(p.still > 0 ? 0 : dt);
  dummies.forEach((d, i) => {
    const t = w.targets[i];
    // 맞은 쪽으로 기운다. 멈춘 동안에는 잘게 떤다
    const jolt = t.still > 0 ? Math.sin(performance.now() / 9) * 0.03 : 0;
    d.stand.rotation.set(t.tz * 0.5 + jolt, 0, -t.tx * 0.5 + jolt);
    d.actor.update(dt);
  });
  for (const [n, v] of growing) {
    const q = Math.min(1, v + dt * 1.6);
    farm.grow(n, q * (2 - q));
    q >= 1 ? growing.delete(n) : growing.set(n, q);
  }
  fx.update(p.still > 0 ? 0 : dt, camera);
  look(dt, x, z);
  hud(dt, p.stamina, p.tired > 0, p.health);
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
Object.assign(window, { __play: { ready, world, controls, tick, draw, scene, renderer, camera, me, dummies, farm, hold: (h: boolean) => (held = h), set dist(v: number) { dist = v; }, clashes: () => farm.clashes() } });
