// 그림 시안 보기: 캐릭터를 갈아입히고, 농장과 몬스터를 돌려 본다. 게임 본편이 아니다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Channel } from "./art/dye";
import { COLORS, hidden, type Look, partsOf, PRESETS, SLOTS } from "./looks";
import { Actor } from "./render/actor";
import { Farm } from "./render/farm";
import { SUN } from "./render/models";
import { post } from "./render/place";
import "./ui.css";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const renderer = new THREE.WebGLRenderer({ canvas: $("#view") as HTMLCanvasElement, antialias: true, stencil: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#a9dcee");
scene.fog = new THREE.Fog("#a9dcee", 48, 78);
scene.add(new THREE.HemisphereLight("#fff4e6", "#a9a4d8", 2.1));
const sun = new THREE.DirectionalLight("#fff0d2", 2.2);
sun.target.position.set(13, 0, 12);
sun.position.copy(sun.target.position).addScaledVector(SUN, 32);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
sun.shadow.normalBias = 0.05;
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(26, 1, 2, 160);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.maxPolarAngle = 1.45;
orbit.minDistance = 4;
orbit.maxDistance = 40;

const farm = new Farm();
scene.add(farm.group);
const hero = new Actor(), friends = [new Actor(), new Actor(), new Actor()], slimes = [new Actor(), new Actor()];
hero.group.position.set(13.2, 0, 18.4);
scene.add(hero.group, ...friends.map((f) => f.group), ...slimes.map((b) => b.group));
[[15.2, 18.7, 0.6], [16.8, 18.3, 0.35], [11.2, 19.4, 1.1]].forEach(([x, z, r], i) => (friends[i].group.position.set(x, 0, z), (friends[i].group.rotation.y = Math.PI + r)));
slimes[0].group.position.set(22.4, 0, 14.8);
slimes[1].group.position.set(24, 0, 16.4);
slimes.forEach((b, i) => (b.group.rotation.y = Math.PI + 0.7 - i * 0.5));

// ---- 시점
type View = "hero" | "farm" | "slime";
let view: View = "farm";
const AIM: Record<View, { at: [number, number, number]; yaw: number; pitch: number; dist: number }> = {
  farm: { at: [14.2, 0.6, 14.6], yaw: 0.6, pitch: 0.72, dist: 27 },
  hero: { at: [13.2, 0.95, 18.4], yaw: 0.35, pitch: 0.26, dist: 6.2 },
  slime: { at: [23.1, 0.7, 15.5], yaw: 0.6, pitch: 0.42, dist: 8.5 },
};
function look(v: View): void {
  view = v;
  document.body.dataset.view = v;
  size();
  const a = AIM[v], tall = Math.max(1, (v === "farm" ? 1.25 : 0.72) / camera.aspect), d = a.dist * (v === "farm" ? Math.min(1.35, tall) : tall);
  orbit.target.set(...a.at);
  camera.position.set(a.at[0] + Math.sin(a.yaw) * Math.cos(a.pitch) * d, a.at[1] + Math.sin(a.pitch) * d, a.at[2] + Math.cos(a.yaw) * Math.cos(a.pitch) * d);
  hero.group.rotation.y = Math.PI + (v === "farm" ? 0.5 : 0.35);
  friends.forEach((f) => (f.group.visible = v !== "hero"));
  orbit.update();
}

// ---- 외형
let now: Look = structuredClone(PRESETS[0].look), job = Promise.resolve();
const dress = () => (job = job.then(() => hero.wear(partsOf(now), now.colors, hidden(now))));

// ---- 화면 위 단추
const row = (box: HTMLElement, name: string, items: { label?: string; color?: string; on: () => boolean; act: () => void }[]) => {
  const d = document.createElement("div");
  d.className = "row";
  d.innerHTML = `<span>${name}</span>`;
  const list = document.createElement("div");
  for (const it of items) {
    const b = document.createElement("button");
    if (it.color) (b.className = "dot"), b.style.setProperty("--c", it.color), b.setAttribute("aria-label", `${name} ${it.color}`);
    else b.textContent = it.label!;
    b.onclick = () => (it.act(), paintUi());
    marks.push(() => b.setAttribute("aria-pressed", String(it.on())));
    list.append(b);
  }
  d.append(list);
  box.append(d);
};
let marks: (() => void)[] = [];
const paintUi = () => marks.forEach((m) => m());
let move = "idle";
const same = (a: Look, b: Look) => JSON.stringify(a) === JSON.stringify(b);
row($("#views"), "보기", ([["farm", "농장"], ["hero", "캐릭터"], ["slime", "몬스터"]] as const).map(([v, label]) => ({ label, on: () => view === v, act: () => look(v) })));
const heroBox = $("#hero-box");
row(heroBox, "예시", PRESETS.map((p) => ({ label: p.name, on: () => same(p.look, now), act: () => ((now = structuredClone(p.look)), dress()) })));
row(heroBox, "동작", ([["idle", "서기"], ["walk", "걷기"], ["run", "달리기"], ["swing", "휘두르기"], ["smile", "웃기"]] as const).map(([m, label]) => ({ label, on: () => (m === "smile" ? hero.smile : move === m), act: () => (m === "smile" ? (hero.smile = !hero.smile) : hero.play((move = m))) })));
for (const s of SLOTS) row(heroBox, s.name, s.items.map(([id, label]) => ({ label, on: () => now.parts[s.slot] === id, act: () => ((now.parts[s.slot] = id), dress()) })));
for (const c of COLORS) row(heroBox, c.name === "윗옷" || c.name === "아래옷" ? c.name + " 색" : c.name, c.items.map((color) => ({ color, on: () => now.colors[c.channel as Channel] === color, act: () => ((now.colors[c.channel as Channel] = color), dress()) })));
row($("#slime-box"), "동작", ([["idle", "서기"], ["walk", "통통 뛰기"]] as const).map(([m, label]) => ({ label, on: () => hop === m, act: () => slimes[0].play((hop = m)) })));
let hop = "idle";

/** 캔버스는 단추 판이 가리지 않는 자리에만 놓는다. */
function size(): void {
  const p = $("#panel").getBoundingClientRect(), wide = innerWidth > innerHeight, open = !document.body.classList.contains("folded");
  const w = innerWidth - (wide && open ? p.width : 0), h = innerHeight - (wide ? 0 : p.height);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener("resize", () => look(view));

const clock = new THREE.Clock();
let held = false, swung = 0;
function frame(dt: number): void {
  // 휘두르기는 한 번 치고 잠깐 쉰다
  if (move === "swing" && (swung += dt) > 1) (swung = 0), hero.play("idle"), hero.play("swing");
  for (const a of [hero, ...friends, ...slimes]) if (a.group.visible) a.update(dt);
  orbit.update();
  renderer.render(scene, camera);
}
/** 서 있는 이들의 자리. */
const standing = () => [hero, ...friends, ...slimes].map((a, i) => ({ name: i < 4 ? "사람" : "슬라임", x: a.group.position.x, z: a.group.position.z, r: i < 4 ? 0.62 : 0.72, h: i < 4 ? 1.8 : 1 }));
const ready = Promise.all([farm.fill(standing()), dress(), ...friends.map((f, i) => f.wear(partsOf(PRESETS[i + 1].look), PRESETS[i + 1].look.colors, hidden(PRESETS[i + 1].look))), ...slimes.map((b) => b.wear(["slime", "gel-slime"]))]).then(() => {
  slimes[1].play("walk");
  friends[1].smile = true;
  if (location.search.includes("bare")) document.body.classList.add("bare");
  look("farm");
  paintUi();
  $("#wait").remove();
  renderer.setAnimationLoop(() => held || frame(Math.min(0.05, clock.getDelta())));
});
const show = $("#panel").querySelector(".more") as HTMLButtonElement;
show.onclick = () => (document.body.classList.toggle("folded"), look(view));

/** 촬영 도구가 쓰는 손잡이. */
Object.assign(window, { __view: { ready, renderer, look: (v: View) => (look(v), paintUi()), wear: (l: Look) => ((now = l), paintUi(), dress()), PRESETS, standing, clashes: () => farm.clashes(standing().map((a) => post(a.name, a.x, 0, a.z, a.r, a.h))), hero, farm, camera, orbit, scene, slimes, friends, frame, hold: (h: boolean) => (held = h), smile: (s: boolean) => (hero.smile = s) } });
