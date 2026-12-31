// 사람 그리기: 자세와 동작, 손에 든 것, 이름표, 함께 있는 사람.
import { cooked, type Item, CROPS, ITEM, type Crop } from "../sim/items";
import { Actor, PUSHER } from "../render/actor";
import { FROM } from "../render/region";
import * as THREE from "three";
import { type Player, World, type Kind, KINDS, type Body, RULES } from "../sim/world";
import { type Thing, WIELD, isTool } from "./bag";
import { timing, JOBS } from "../sim/jobs";
import { inWood } from "../sim/woods";
import { BREEDS, TOOLS, SHIELD } from "../sim/weapons";
import { BOW } from "../sim/archery";
import { kinOf, POWERS } from "../sim/species";
import { tread as snowStep } from "../render/season";
import { DRAWN, SHIELDED } from "../art/model/human/rig";
import { PRESETS, type Look, partsOf, hidden } from "../looks";
import { HUD } from "./ui";
import { shielded } from "../sim/arts";
import { hero, modelOf, scene, myself, bag, me, PLACES, world, sound, fx, rills, hand, beats, type Hero, enact, sinkAt, POND, others, $, at, camera, makeHero } from "./core";
import { net } from "./flow";
import { loudness, rippleAt } from "./happen";
import { sprig, QZ, UP } from "./field";

const prizeOf = (k: Item): Actor => {
  let a = hero.prize.get(k);
  if (!a) hero.prize.set(k, (a = new Actor())), void a.wear([modelOf(k)]), scene.add(a.group);
  return a;
};
/** 거두는 동안: 작물이/** 거두는 동안: 작물이 당겨지고 흔들리며, 낫과 거둔 것이 손에 보인다. */
/** 물에 담그는 길: 앞으로 내밀어 물 위에서 내려 담갔다가 들어 올린다. 우물이면 턱을 넘긴다. u는 0..1, tall은 그릇의 높이. */
const reachAt = new THREE.Vector3();
/** 손에 고른 것. 나는 툴바에서, 다른 사람은 보내 온 입력에서 안다. */
const carried = (p: Player): Thing | null => (hero === myself ? bag.now : p.grip === "bare" ? null : p.grip === null ? BLADES[p.tool] : p.grip);
const BLADES = (Object.entries(WIELD) as [Thing, number][]).sort((a, b) => a[1] - b[1]).map(([k]) => k);
export function dipping(p: World["players"][0], u: number, from: THREE.Vector3, tall: number, out: THREE.Vector3): void {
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
export function arc(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, k: number): void {
  const ease = (v: number) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
  const first = ease(k / 0.6), last = ease((k - 0.55) / 0.45), down = to.y < from.y, flat = down ? first : last, tall = down ? last : first;
  out.set(from.x + (to.x - from.x) * flat, from.y + (to.y - from.y) * tall, from.z + (to.z - from.z) * flat);
}
/** 머리 위로 든 것의 높이. 키에 맞춰 오르내린다. */
export const LIFT = 1.92;
/** 방금 들거나 놓은 물건: 화면에서만 잠깐 이어 옮긴다. 물건마다 떠난 자리와 지난 시간. */
export const moving = new Map<number, { t: number; from: THREE.Vector3 }>(), SHIFT = 0.2;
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
  const one: Item | null = j ? (j.deed === "craft" ? (sawn ? inWood("trunk", ITEM[j.item!].wood) : j.item!) : (j.deed === "place" && !j.done && !(j.item && ITEM[j.item].furn)) || (j.deed === "light" && !j.done) ? (j.item ?? "flint") : j.deed === "cook" ? (j.done ? cooked(j.item!) : j.item!) : j.deed === "stoke" && !j.done ? j.item! : j.deed === "eat" && pt < 0.62 ? j.item! : null) : idle && p.act !== "shove" && p.act !== "blow" && inHand && !isTool(inHand) ? inHand : null;
  // 가구는 크니 손에 들지 않는다. 만드는 동안에는 재료를 다듬고, 놓을 때는 놓을 자리에 비쳐 보인다
  const what: Item | null = both ?? (one && ITEM[one]?.furn ? (j?.deed === "craft" ? (one === "hearth" ? "stone" : "plank") : null) : one);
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
  if (j?.deed === "water" && p.can >= 0 && pt > 0.2 && pt < 0.66) {
    // 주둥이의 꼭지에서 줄기들이 뻗어 나간다. 물건이 있으면 그 윗면을 겨눈다
    can.group.updateMatrixWorld(), rose.set(0, -0.03, -0.43).applyMatrix4(can.group.matrixWorld), rills.watch(j.x, j.z);
    const on = w.perch(j.x, j.z, w.walls.land(j.x, j.z));
    beats(150) && fx.shower(rose.x, rose.y, rose.z, j.x, on?.y ?? w.walls.land(j.x, j.z), j.z, beats(150)), beats(11) && sound.sprinkle();
  }
}
/** 힘에 부치는 것을 들면 좌우로 흔들리고 조금 처진다. 내려칠 때는 앞으로 내리꽂았다가 도로 든다. */
const rose = new THREE.Vector3();
const sagging = new THREE.Vector3(), stout = (a: Actor): number => Math.max(1, a.size * a.build);
export function hefting(p: Player, b: Body): THREE.Vector3 {
  const k = Math.max(0, world.now!.strain(p, b) - 0.5) * 2, t = performance.now() / 1000, [fx, fz] = [-Math.sin(p.yaw), -Math.cos(p.yaw)];
  sagging.set(-fz, 0, fx).multiplyScalar(Math.sin(t * (p.speed > 0.3 ? 5.2 : 2.6)) * 0.045 * k);
  if (p.act === "pound") {
    // 머리를 비켜 먼저 앞으로 내밀고, 그다음 내리꽂는다. 들어 올릴 때는 거꾸로다
    const u = p.t / RULES.pound.time, S = THREE.MathUtils.smoothstep, out = S(u, 0.06, 0.3) * (1 - S(u, 0.76, 1)), down = S(u, 0.24, 0.43) * (1 - S(u, 0.52, 0.82));
    sagging.set(fx * (0.74 * stout(me) + b.r) * out, -(LIFT * me.size - 0.02) * down, fz * (0.74 * stout(me) + b.r) * out);
  }
  return sagging;
}
/** 횃불을 든 왼팔의 각도 (위팔, 아래팔). */
const TORCH: [number, number, number][] = [[58, 0, -10], [34, 0, 0]];
/** 머리 위로 받쳐 든 팔 (rig.ts의 laden과 같다). */
const ALOFT = { armR: [164, 0, -30], armL: [164, 0, 30], foreR: [10, 0, 0], foreL: [10, 0, 0] } satisfies Record<string, [number, number, number]>;
const PAIL: [number, number, number] = [4, 0, -24];
/** 사람마다 지금 그려진 자리. */
export const seen = new Map<number, THREE.Vector3>();
/** 한 사람을 제자리에 세우고 하고 있는 동작을 돌린다. */
export function pose(h: Hero, w: World, dt: number, k: number): void {
  const p = w.players.find((q) => q.id === h.id);
  if (!p) return;
  enact(h);
  const x = h.ox + (p.x - h.ox) * k, y = h.oy + (p.y - h.oy) * k, z = h.oz + (p.z - h.oz) * k, held = p.hold >= 0 ? w.bodies[p.hold] : null, gear = gearOf(p), big = (held?.mass ?? (gear ? KINDS[gear].mass : 0)) >= 3;
  seen.set(p.id, new THREE.Vector3(x, y, z));
  me.group.position.set(x, y - sinkAt(x, z, y), z);
  // 다른 사람의 발소리와 일하는 소리는 떨어진 만큼 작게 들린다
  sound.near = hero === myself ? 1 : loudness(x, z);
  me.group.rotation.y += (((p.yaw - me.group.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * (p.act === "none" ? 18 : 45));
  if (hero === myself) PUSHER.value.set(x - FROM.value.x, y, z - FROM.value.y, 0.8);
  // 덤불을 헤치면 잎이 떨어진다
  if (p.brush < 0.65 && p.speed > 0.4 && (hero.rustle += p.speed * dt) > 0.45) (hero.rustle = 0), sound.cut(), fx.cut(x, y + 0.2, z, 0, 0);
  // 동작도 앞 순간과 지금 사이를 잇는다. 막 시작했거나 되감았으면 지금 것을 쓴다
  const pt = p.act === h.oact && p.t >= h.ot ? h.ot + (p.t - h.ot) * k : p.t;
  const reaping = p.job?.deed === "harvest" && !!CROPS[w.bodies[p.job.target].fix!.name as keyof typeof CROPS]?.sickle;
  // 베어 수확할 때는 들고 있던 낫을 그대로 쓴다. 벤 뒤 두 손으로 작물을 들면 낫은 넣어 둔다
  // 던진 것은 곧 손을 떠나므로, 들고 있을 때 가벼운 것이었는지 적어 둔다
  if (held) hero.light = held.mass < 3;
  const digging = p.job?.deed === "harvest" && !!CROPS[w.bodies[p.job.target].fix!.name as Crop]?.hoe;
  me.sheathed = !!p.sit || big || !!p.tow || (!p.chore && !p.job && WIELD[carried(p) as Thing] === undefined) || (reaping && p.job!.done && pt / timing(w, p.job!).time > 0.56) || (digging && p.job!.done) || (!!p.job && !reaping && !digging && p.job.deed !== "coat" && p.job.deed !== "till" && p.job.deed !== "raze") || (p.act === "throw" && !hero.light && pt < 0.3);
  me.hot += (Math.max(p.blade.burn > 0 ? 0.9 : 0, p.blade.hot > 0 ? 0.35 + Math.min(0.65, p.blade.hot / 12) : 0, p.act === "heat" ? p.blade.heat / 1.5 : 0) - me.hot) * Math.min(1, dt * 8);
  // 두 손으로 드는 무기를 쥐고 있으면 서고 걷는 자세가 다르다
  const bare = me.sheathed, bowing = !!p.weapon.blows[0].shot, two = !bare && p.weapon.breed && BREEDS[p.weapon.breed].stance ? `-${BREEDS[p.weapon.breed].stance}` : "";
  // 왼손의 것: 활이거나, 한 손 무기와 함께 든 방패. 왼손을 쓰는 동안과 구를 때는 등 뒤로 넣어 둔다
  me.offhand = !bare && !p.job && p.act !== "roll" && !(p.act === "blow" && p.move!.clip === "strum") && !(held && !big) && gear !== "torch" && gear !== "pail";
  const art = p.act === "blow" && p.move!.shot && p.move!.art ? p.move! : null, tight = art ? (pt < art.from ? Math.min(1, pt / (art.from * 0.75)) : 0) : p.act === "draw" ? Math.min(1, pt / BOW.full) : 0;
  (me.pull = tight * tight * (3 - 2 * tight)), (me.nocked = p.act === "draw" || (!!art && pt < art.from));
  if (p.down) me.drive("cook", 0.5);
  else if (p.sit) me.play("sit", 1, 0.2);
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
  if (p.act === "hurt") hero.sore = true;
  else if (p.mercy <= 0) hero.sore = false;
  me.group.visible = !p.bed && !(hero.sore && p.act !== "hurt" && Math.floor(p.mercy * 14) % 2);
  // 젖은 몸에서는 물이 뚝뚝 떨어진다
  if (p.state.wet > 0 && !p.bed && Math.random() < dt * (1.5 + p.speed * 1.2) * Math.min(1, p.state.wet / 4)) fx.drip(x + (Math.random() - 0.5) * 0.35, y + 0.3 + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.35, 1, 0.25, 0.75);
  // 물을 밟으면 물결이 인다
  const wet = p.speed > 0.2 ? w.puddles.find((q) => Math.abs((q.y ?? 0) - p.y) < 0.2 && Math.hypot(x - q.x, z - q.z) < q.r * 0.9) : undefined;
  if (wet && (hero.wade -= p.speed * dt) < 0) (hero.wade = 0.7), rippleAt(x, p.y, z, 1.2), fx.drip(x, p.y + 0.12, z, p.speed > 4 ? 9 : 5, p.speed > 4 ? 1.4 : 0.9, 0.8, wet.liquid === "oil"), sound.drip();
  // 눈 위에는 발자국이 남는다. 두 발이 번갈아 찍힌다
  if (w.snow > 0.2 && !w.roofed(x) && !p.air && p.speed > 0.3 && (hero.print += p.speed * dt) > 0.36 && !(POND && POND.edge(x, z) < 0)) (hero.print = 0), (hero.left = !hero.left), snowStep(x + Math.cos(p.yaw) * (hero.left ? 0.13 : -0.13), z - Math.sin(p.yaw) * (hero.left ? 0.13 : -0.13), p.act === "roll" ? 0.34 : 0.1);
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
export function tags(w: World): void {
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
export function crowd(w: World): void {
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
