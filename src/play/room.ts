// 차림과 꾸미는 방: 지금 모습 입히기, 꾸미기의 작은 무대, 설정을 화면에 옮기기.
import { type Look, partsOf, hidden } from "../looks";
import { TOOLS, SHIELD, standWith } from "../sim/weapons";
import { shielded } from "../sim/arts";
import { CLASSES } from "../sim/calling";
import * as THREE from "three";
import { type Near, Booth } from "./booth";
import { TINT } from "./water";
import { options } from "./options";
import { look0, world, me, doll, $, renderer, sound, sun, size, keyOf, bag, now } from "./core";
import { host } from "./flow";

const wearing = (held: string): Look => ({ ...look0, parts: { ...look0.parts, held } });
export let shieldOn = false;
export const dress = () => {
  const l = wearing(TOOLS[world.now?.me.tool ?? 0].model);
  shieldOn = !!world.now && shielded(world.now.me);
  return me.like(l).wear([...partsOf(l), ...(shieldOn ? [SHIELD.model] : [])], l.colors, hidden(l));
};
export const dressDoll = () => {
  // 직업을 골랐으면 그 직업의 장비를 들어 본다
  const gear0: readonly string[] = host.self.calling ? CLASSES[host.self.calling].gear : ["sword"], arm = TOOLS.find((q) => q.arm === gear0[0])?.model ?? "held-sword";
  doll.offhand = true, doll.like(look0), (doll.stance = (now.near0 === "all" && standWith(arm)) || doll.stance), void doll.wear([...partsOf(wearing(now.near0 === "all" ? arm : "")), ...(now.near0 === "all" && gear0.includes("shield") ? [SHIELD.model] : [])], look0.colors, hidden(look0));
};
/** 꾸미는 방: 놀이와 따로 둔 작은 무대. */
export const room = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, 1, 0.5, 40);
room.background = new THREE.Color("#bfe0d8");
{
  const key = new THREE.DirectionalLight("#fff0d2", 2.2), base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 12), new THREE.MeshLambertMaterial({ color: "#c9b48a", flatShading: true }));
  key.position.set(-2, 4, 4);
  base.position.y = -0.09;
  room.add(new THREE.HemisphereLight("#fff4e6", "#a9a4d8", 2.1), key, base, doll.group);
}
/** 꾸미는 방에서 비출 곳: [높이, 거리]. 등은 돌려서 보인다. */
const CLOSE: Record<Near, [number, number]> = { all: [0.95, 7.4], face: [1.4, 3.6], head: [1.42, 4.6], hat: [1.5, 5], back: [1.15, 5.2], chest: [0.95, 4.2], waist: [0.72, 4.2], legs: [0.6, 4.2], feet: [0.35, 3.4], tail: [0.7, 4.6], kin: [1.5, 5] };
export const booth = new Booth(), gaze0 = [...CLOSE.all];
export let spinning: { id: number; x: number } | null = null;
$("#view").addEventListener("pointerdown", (e) => now.studio && (spinning = { id: e.pointerId, x: e.clientX }));
addEventListener("pointermove", (e) => spinning?.id === e.pointerId && ((now.turn += (e.clientX - spinning.x) * 0.012), (spinning.x = e.clientX)));
addEventListener("pointerup", () => (spinning = null));
export function drawRoom(dt: number): void {
  const W0 = innerWidth, H0 = innerHeight, box = $("#menu .win").getBoundingClientRect();
  doll.group.rotation.y = now.turn;
  doll.play(doll.stance);
  doll.update(dt);
  TINT.value.set("#ffffff");
  eye.aspect = W0 / H0;
  // 부위를 바꾸면 부드럽게 다가간다
  CLOSE[now.near0].forEach((v, i) => (gaze0[i] += (v * (i ? 1 : 0.5 + 0.5 * look0.size) - gaze0[i]) * Math.min(1, dt * 9)));
  const far = gaze0[1];
  eye.position.set(0, gaze0[0] + far * 0.08, far), eye.lookAt(0, gaze0[0], 0);
  // 창에 가리지 않은 쪽의 가운데에 세운다
  eye.setViewOffset(W0, H0, box.width / 2, 0, W0, H0);
  eye.updateProjectionMatrix();
  renderer.render(room, eye);
  booth.step(renderer);
}
export function apply(): void {
  sound.volume = options.volume;
  sun.castShadow = options.shadow;
  size();
  $("#power b").textContent = keyOf("skill4");
  document.querySelectorAll("#skills b").forEach((b, i) => (b.textContent = keyOf(`skill${i + 1}` as "skill1")));
  bag.refresh();
}
