// 물건 그리기: 슬라임, 화살, 주문, 떨어진 것, 작물, 붙박이, 계절의 옷.
import { ADULT, isHerd, owned, WEAN } from "../sim/stock";
import { GROWN, YOUNG } from "../sim/poultry";
import { isShed, outOf, SHEDS } from "../sim/shed";
import { PRINT } from "./prints";
import type { Track } from "../sim/visits";
import type { Mood } from "../sim/types";
import { PATTERNS } from "../sim/brawl";
import { familyOf } from "../sim/creatures";
import { type ArtId, shielded } from "../sim/arts";
import { World, type Body, type Life, dirOf, KINDS, TICK } from "../sim/world";
import * as THREE from "three";
import { SURFACE } from "../sim/pond";
import { sinks, draft, heavyItem } from "../sim/soak";
import type { Fire } from "./flames";
import { seasonOf, WINTER } from "../sim/season";
import { type Sprig, stageOf, SEAT } from "../render/plants";
import { type Crop, CROPS, ITEM } from "../sim/items";
import { lastOf } from "../sim/elements";
import { EVER, setSeason, wipe, BARE } from "../render/season";
import { LANTERN } from "./works";
import { Fx } from "./fx";
import { HUD } from "./ui";
import { Actor } from "../render/actor";
import type { Arrow } from "../sim/archery";
import { hexed, napping } from "../sim/spells";
import { landAt } from "../lands";
import { area, lands, props, farm, myself, others, sinkAt, world, plants, POND, works, sky, gels, herd, $, at, camera, scene, fx, beats, lootA, lootOf, modelOf, view, gaze, type Prop, bag, now } from "./core";
import { frozen } from "./flow";

export const SPELLS: Record<string, string[]> = { frost: ["#ffffff", "#bfeaff", "#8fd3f0"], volt: ["#fff6c0", "#ffe27a", "#bfeaff"], fire: ["#ffe27a", "#ffb23e", "#f5792a"], dark: ["#8a5cc0", "#5a3a78", "#c9a7ff"], leaf: ["#8cc653", "#63b257", "#c4e08a"], holy: ["#fff3c4", "#ffe08a", "#ffffff"], song: ["#ffd0e0", "#ffe08a", "#c9e8ff"], smoke: ["#8d93a8", "#b7bccd", "#d9dce8"] };
/** 주문마다의 빛깔. */
export const HUE: Partial<Record<ArtId, string>> = { frostbolt: "frost", frostring: "frost", lightning: "volt", thorn: "leaf", roots: "leaf", rainfall: "leaf", sacred: "holy", cure: "holy", ward: "holy", smite: "holy", purify: "holy", discord: "song", inspire: "song", lullaby: "song", firebolt: "fire", fireball: "fire", flamejet: "fire", darkbolt: "dark", curse: "dark", drain: "dark", smoke: "smoke" };

/** 풀의 번호: 놓은 물건 다음부터. */
export const wild = (target: number) => (target - props.length < farm.wild.length ? target - props.length : -1);
export const growing = new Map<number, number>();
/** 붙박이의 번호: 풀 다음부터. */
export const fixAt = (target: number) => target - props.length - farm.wild.length;
/** 붙박이마다: 그을린 정도, 사라진 정도, 흔들림, 다시 자라는 중(0..1). */
export const scar = new Map<number, { char: number; gone: number; lift?: number; picked?: boolean; shake: number; sx: number; sz: number; back: number; hide?: boolean; /** 베여 밑동만 남았다. */ cut?: boolean; /** 무너지는 가운데 (초). */ drop?: number }>();
export const scarOf = (n: number) => {
  let v = scar.get(n);
  if (!v) scar.set(n, (v = { char: 0, gone: 0, shake: 0, sx: 0, sz: 0, back: 1 }));
  return v;
};
export const SOOT = ["#3a3034", "#5a4a4c", "#2a2226"];
export const LEAVES: Record<string, string[]> = { "tree-0": ["#63b257", "#4b9a4c", "#8cc653"], "tree-1": ["#8cc653", "#6daa5c", "#c4e08a"], "tree-blossom": ["#f7b3c8", "#fbd3de", "#e88fae"], bush: ["#8cc653", "#6daa5c", "#e2504d"] };
/** 그 자리에 서 있던 나무의 잎 빛깔. */
export const treeAt = (x: number, z: number): string[] => LEAVES[farm.fixed.find((f) => f.thing.name.startsWith("tree") && Math.hypot(f.thing.spot[0] - x, f.thing.spot[2] - z) < 0.6)?.thing.name ?? "tree-0"];
/** 앞 순간의 자리를 적어 둔다. 그 사이를 이어 그린다. */
export function rest(w: World): void {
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
export const trail = new Map<number, [number, number, number]>(), glided = new THREE.Vector3();
const tread = (id: number, q: { x: number; y: number; z: number }): void => {
  const v = trail.get(id);
  v ? ((v[0] = q.x), (v[1] = q.y), (v[2] = q.z)) : trail.set(id, [q.x, q.y, q.z]);
};
/** 물에 떠서 누운 정도 (0..1). */
export const afloat = new Map<number, number>();
/** 물에 든 것마다 지금 내려앉은 깊이와 그 빠르기. */
export const depths = new Map<number, [number, number]>();
/** deep은 뜬 것이 잠기는 깊이 (칸). null이면 물보다 무거워 바닥까지 가라앉는다. */
export function glide(id: number, q: { x: number; y: number; z: number }, deep: number | null, dt = 1 / 60): THREE.Vector3 {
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
export const slim = (b: Body): boolean => !b.lying && b.h > b.r * 2.4;
/** 못에 든 물건이 잠기는 깊이. 가라앉는 것은 null이다. */
export const wade = (b: Body): number | null => (sinks(b) ? null : slim(b) ? 0.1 : draft(b) * b.h);
function glide0(id: number, q: { x: number; y: number; z: number }): THREE.Vector3 {
  const v = trail.get(id);
  glided.set(q.x, q.y, q.z);
  // 제자리로 돌아오거나 옮겨 세운 것은 잇지 않는다
  return v && Math.abs(v[0] - q.x) + Math.abs(v[1] - q.y) + Math.abs(v[2] - q.z) < 0.8 ? glided.set(v[0] + (q.x - v[0]) * now.tween, v[1] + (q.y - v[1]) * now.tween, v[2] + (q.z - v[2]) * now.tween) : glided;
}

export const sooty: number[] = [], rolled: number[] = [], QX = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(1, 0, 0), QZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
/** 밭의 작물마다의 모습. 열쇠는 몸의 번호다. */
export const leafy = new Map<number, { char: number; gone: number; shake: number; sx: number; sz: number; back: number; lift: number }>();
export const sprig = (id: number) => {
  let v = leafy.get(id);
  if (!v) leafy.set(id, (v = { char: 0, gone: 0, shake: 0, sx: 0, sz: 0, back: 1, lift: 0 }));
  return v;
};
export function crops(dt: number, w: World, burning: Fire[]): void {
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
  works.sprigs(w.tiles, dt, sky.night, list, (b) => (b.state.burn > 0 ? Math.max(0.08, 1 - b.state.burn / lastOf(b)) : 0), w.turning(), w.day, { inside: w.sheds.length ? w.housed(w.me.x, w.me.z, 0.05) : undefined, yaw: gaze.yaw });
  for (const b of w.tiles) if (b.gone <= 0) {
    // 건물이 타면 지붕과 벽을 따라 불길이 여럿 오른다
    if (b.state.burn > 0 && isShed(b)) for (let q = 0; q < 12; q++) {
      // 앞의 여섯은 지붕 위, 나머지는 앞뒤 벽이다
      const d = SHEDS[b.fix!.name], up = q < 6, side = q % 2 ? 1 : -1, k = ((Math.floor(q / 2) % 3) - 1) * 0.36 + side * 0.07, [fx1, fz1] = outOf(b, k * d.w, side * (up ? 0.55 : d.d / 2 + 0.02));
      burning.push({ x: fx1, y: up ? d.roof + 0.75 : 0.5 + (q % 3) * 0.35, z: fz1, s: up ? 1.3 : 0.95, key: `t${b.id}${q}` });
    }
    else if (b.state.burn > 0) for (let q = 0; q < 2; q++) burning.push({ x: b.x + (q - 0.5) * 0.3, y: b.h * (0.25 + 0.4 * q), z: b.z, s: 0.6, key: `t${b.id}${q}` });
    else if (b.fix!.name === "lamp" && sky.night > 0.12) burning.push({ x: b.x + LANTERN[0], y: LANTERN[1] - 0.08, z: b.z, s: 0.4, key: `t${b.id}`, lamp: true });
  }
  plants.pave(w.floors, w.floorsN);
  plants.draw(list);
}
const drawnAt = (): number => now.drawn[1];
/** 다친 생물의 머리 위에 남은 체력을 띄운다. */
function vital(g: { bar: HTMLElement | null }, b: Body, p: THREE.Vector3, high: number): void {
  if (b.left < b.hp) {
    if (!g.bar) $("#foes").append((g.bar = document.createElement("i")));
    at.set(p.x, p.y + high, p.z).project(camera);
    g.bar.style.transform = `translate(${((at.x + 1) / 2) * innerWidth}px, ${((1 - at.y) / 2) * innerHeight}px) translate(-50%, -50%) scale(${HUD.k})`;
    g.bar.style.setProperty("--k", String(Math.max(0, b.left / b.hp)));
  }
  if (g.bar) g.bar.hidden = b.left >= b.hp;
}
/** 걷는 생물: 하는 일에 맞는 동작을 돌린다. 발은 실제로 나아가는 빠르기에 맞춘다. */
/** 덤비는 동물이 칠 자리. 예고하는 동안 점점 커지고, 치는 동안 그대로 있다. */
function menace(b: Body, f: Life, w: World, marks: Parameters<Fx["aim"]>[0]): void {
  const q = f.act && PATTERNS[b.kind as "bear"]?.[f.act], last = q?.hits.at(-1);
  // 포효는 다치게 하지 않으니 표시하지 않는다
  if (!q || !last?.hurt || (f.mood !== "warn" && (f.mood !== "charge" || f.t > last.to))) return;
  const k = f.mood === "warn" ? 0.4 + 0.6 * Math.min(1, f.t / f.wait) : 1, [dx, dz] = dirOf(f.yaw), nose = b.r + KINDS[b.kind].long!, y = b.y, p = w.players.find((o) => o.id === f.prey), put = (d: number, r: number): void => void marks.push({ x: b.x + dx * d, y, z: b.z + dz * d, r: r * k, kind: "danger" });
  // 돌진: 앞으로 달려갈 길을 줄로 보인다. 벽 너머는 보이지 않는다
  if (f.act === "charge") { for (let i = 0; i < 5; i++) { const d = nose + 0.35 + i * 1.05; if (w.walls.between(b.x, b.z, b.x + dx * d, b.z + dz * d, y + 0.5)) break; put(d, 0.5 - i * 0.03); } return; }
  // 내달려 덮치는 것은 멈출 자리에, 제자리에서 치는 것은 코앞에
  const far = q.lunge && f.act !== "swipe" && f.mood === "warn" && p ? Math.max(0, Math.min((q.lunge.to - q.lunge.from) * q.lunge.pace, w.gapTo(b, p))) : 0;
  put(nose + far + last.reach * 0.45, last.reach * 0.75 + 0.45);
}
/** 그 동물의 모델 이름. 닭은 나이와 암수에 따라 다르다. */
const lookOf = (b: Body, w: World): string => { const f = b.life!, tail = f.coat ? `-${f.coat}` : ""; if (isHerd(b.kind) && f.kept) { const sheep = b.kind === "sheep", age = w.oldOf(b), ram = f.male && age >= ADULT; return (age < WEAN ? (sheep ? "lamb" : "kid") : !sheep ? (ram ? "billy" : "goat") : w.shorn(b) ? (ram ? "shornram" : "shorn") : ram ? "ram" : "sheep") + tail; } return b.kind !== "chicken" ? b.kind + tail : f.hen && w.ageOf(b) < YOUNG ? `chick${tail}` : f.male && (!f.hen || w.ageOf(b) >= GROWN) ? `rooster${tail}` : `chicken${tail}`; };
export function beasts(dt: number, w: World, burning: Fire[], marks: Parameters<Fx["aim"]>[0]): void {
  const list = w.bodies.filter((b) => b.life && b.gone <= 0 && familyOf(b).gait !== "hop" && (!b.life.kept || (landAt(b.x)?.id ?? -1) === area));
  for (const [id, g] of herd) if (!list.some((b) => b.id === id)) {
    // 쓰러뜨린 것은 옆으로 넘어가 잠깐 누웠다가 땅으로 꺼진다
    if (g.fell !== undefined && (g.fell += dt) < 1.5) {
      const o = g.actor.group, k = Math.min(1, g.fell / 0.32), land = w.walls.land(o.position.x, o.position.z), sink = Math.max(0, g.fell - 1) / 0.5;
      g.bar?.remove(), (g.bar = null), g.actor.update(0);
      (o.rotation.z = 1.35 * k * k), (o.position.y = sink > 0 ? land - sink * sink * 2 : Math.max(land, o.position.y - dt * 7));
      continue;
    }
    g.actor.dispose(), g.bar?.remove(), herd.delete(id);
  }
  for (const b of list) {
    const f = b.life!;
    let g = herd.get(b.id);
    // 쓰러져 있던 몸이 새 동물로 다시 나왔다
    if (g?.fell !== undefined) g.actor.dispose(), g.bar?.remove(), herd.delete(b.id), (g = undefined);
    if (!g) herd.set(b.id, (g = { actor: new Actor(), bar: null })), (g.actor.ghost = !f.kept), void g.actor.wear([lookOf(b, w)]), (g.look = lookOf(b, w)), (g.actor.group.rotation.y = f.yaw), scene.add(g.actor.group);
    // 자라면 모습이 바뀐다
    if (owned(f) && g.look !== lookOf(b, w)) (g.look = lookOf(b, w)), void g.actor.wear([g.look]);
    // 새끼 염소와 양은 따로 그린 모습이라 조금 크게 보인다
    if (owned(f)) g.actor.group.scale.setScalar(f.stock && w.oldOf(b) < WEAN ? 0.62 : b.size ?? 1);
    const o = g.actor.group, v = Math.hypot(b.vx, b.vz), held = !!b.by;
    o.position.copy(glide(b.id, b, wade(b), dt));
    if (b.still > 0) o.position.x += Math.sin(performance.now() / 9) * 0.03;
    o.rotation.y += Math.atan2(Math.sin(f.yaw - o.rotation.y), Math.cos(f.yaw - o.rotation.y)) * Math.min(1, dt * 12);
    // 붙잡히면 버둥거리고, 쉬는 동안은 풀을 뜯다가 가끔 고개를 든다. 사람을 보고 있을 때는 뜯지 않는다
    const r = f.raid, wild0: Partial<Record<Mood, string>> = { down: "down", fly: r?.phase === "circle" && Math.sin(drawnAt() * 1.3 + b.id) > 0.2 ? "glide" : "fly", vault: "run", eat: b.kind === "bear" && r?.goal?.what === "plot" ? "shake" : "graze", stare: "stare", warn: { charge: "warn", gore: "dip", maul: "warn", swipe: "windup", roar: "brace", pounce: "crouch" }[f.act ?? "maul"], charge: { charge: "run", gore: "gore", maul: "maul", swipe: "swipe", roar: "roar", pounce: "pounce" }[f.act ?? "maul"], ...(PATTERNS[b.kind as "bear"] && { stun: "dizzy" }), ram: b.kind === "bear" ? "shake" : "warn" };
    const h = f.hen, night = w.clock > 1110 || w.clock < 380, calm0 = v < 0.25 && f.mood !== "down" && f.mood !== "stun";
    const pen = calm0 && !held ? f.stock?.goal : "", go = pen ? (pen === "sleep" ? "down" : "munch") : f.stock && calm0 && !held && w.housed(b.x, b.z) ? "idle" : h && (g.crow ?? 0) > performance.now() && calm0 ? "crow" : h && held ? "idle" : h?.seat ? (h.seat.why === "perch" ? (night ? "sleep" : "idle") : night ? "sleep" : "sit") : h && calm0 && h.goal ? { eating: "graze", bath: "bath", sleep: "sleep" }[h.goal] : held ? "run" : r && wild0[f.mood] ? wild0[f.mood]! : f.mood === "down" ? "down" : v > 2 ? "run" : v > 0.25 && f.mood !== "stun" ? "walk" : f.mood === "idle" && !f.prey && (!r || (f.wait > 1.2 && f.t > 0.5)) && (Math.floor(drawnAt() / 4) + b.id) % 3 ? "graze" : "idle";
    g.actor.play(go, go === "run" ? (held ? 0.8 : f.mood === "vault" ? 0.55 : v / 3.4) : go === "walk" ? v / 1.05 : 1, 0.2);
    if (go === "bath" && beats(5)) fx.dust(o.position.x + (Math.random() - 0.5) * 0.4, o.position.z + (Math.random() - 0.5) * 0.4, o.position.y);
    g.actor.tint(b.state.ice ? "ice" : null, 1);
    g.actor.update(b.still > 0 || b.state.ice ? 0 : dt);
    if (b.state.burn > 0) for (const k of [-1, 1]) burning.push({ x: o.position.x + Math.sin(f.yaw) * 0.25 * k, y: o.position.y + 0.6, z: o.position.z + Math.cos(f.yaw) * 0.25 * k, s: 0.55, key: `b${b.id}${k}` });
    menace(b, f, w, marks);
    vital(g, b, o.position, b.h + 0.4);
  }
}
/** 야생동물이 남긴 흔적: 깃털, 발자국, 파헤친 흙. 땅에 붙은 그림이라 하루가 지나면 없어진다. */
const PRINTS = Object.fromEntries((Object.keys(PRINT) as Track["k"][]).map((k, i) => {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: PRINT[k], transparent: true, alphaTest: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - i, polygonOffsetUnits: -4 }), 120);
  (m.count = 0), (m.receiveShadow = true), (m.frustumCulled = false), (m.renderOrder = 2), scene.add(m);
  return [k, m];
})) as unknown as Record<Track["k"], THREE.InstancedMesh>;
let printed = "";
export function prints(w: World): void {
  const key = `${w.tracks.length} ${w.day} ${w.tracks.at(-1)?.x ?? 0}`;
  if (key === printed) return;
  printed = key;
  const o = new THREE.Object3D();
  for (const k of Object.keys(PRINTS) as Track["k"][]) {
    const m = PRINTS[k], list = w.tracks.filter((t) => t.k === k);
    list.forEach((t, i) => { const s = { crow: 0.42, gorani: 0.34, boar: 0.44, bear: 0.92, dirt: 1.05 }[k]; o.position.set(t.x, w.walls.land(t.x, t.z) + 0.018 + i * 2e-5, t.z), o.rotation.set(0, t.a, 0), o.scale.set(s, 1, s), o.updateMatrix(), m.setMatrixAt(i, o.matrix); });
    (m.count = list.length), (m.instanceMatrix.needsUpdate = true);
  }
}
/** 슬라임의 몸: 용수철처럼 눌리고 늘어난다. 부피는 그대로다. */
export function jelly(dt: number, w: World, burning: Fire[], marks: Parameters<Fx["aim"]>[0]): void {
  const foes = w.bodies.filter((b) => b.life && b.gone <= 0 && familyOf(b).gait === "hop");
  for (const g of gels) if (g.id >= 0 && !foes.some((b) => b.id === g.id)) (g.id = -1), (g.actor.group.visible = false);
  for (const b of foes) {
    const f = b.life as Life;
    let g = gels.find((q) => q.id === b.id);
    if (!g) {
      if (!(g = gels.find((q) => q.id < 0))) continue;
      Object.assign(g, { id: b.id, sy: 0.05, vy: 0, size: 0.4, pop: 0 });
      g.actor.group.rotation.y = f.yaw;
      g.actor.group.visible = true;
    }
    const rest = { idle: 1, ready: 0.74, hop: 1 + Math.min(0.28, Math.abs(b.vy) * 0.05), crouch: 0.56, leap: 1.08 + Math.min(0.24, Math.abs(b.vy) * 0.035), splat: 0.44, stun: 0.84, walk: 1, run: 1, down: 0.44 }[f.mood as "idle"] ?? 1;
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
    vital(g, b, o.position, 1.25 * g.size);
  }
  for (const g of gels) if (g.id < 0 && g.bar) g.bar.hidden = true;
}
/** 날아가고 박힌 화살. */
const quiver = new Map<number, Actor>(), spareArrows: Actor[] = [], aimAt = new THREE.Vector3();
export function volley(w: World, burning: Fire[], k: number): void {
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
export const rays: { x: number; y: number; z: number; t: number }[] = [], shots = new Map<number, THREE.Object3D>(), grownRoots = new Map<number, Actor>(), spareKnives: THREE.Object3D[] = [], CUBE = new THREE.BoxGeometry(0.2, 0.2, 0.2);
const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 5, 8, 1, true), new THREE.MeshBasicMaterial({ color: "#fff0b8", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
pillar.visible = false, scene.add(pillar);
export function magicks(w: World, dt: number, k: number, burning: Fire[]): void {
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
    for (const b of w.solid) if (b.life && b.gone <= 0) hexed(w, b) ? fx.motes(b.x, b.y + 0.3, b.z, 1, SPELLS.dark) : napping(w, b) && fx.motes(b.x, b.y + 0.7, b.z, 1, ["#c9d0ff", "#ffffff"]);
    for (const q of w.players) if ((q.ward ?? 0) > 0) fx.motes(q.x, q.y + 0.2, q.z, 1, SPELLS.holy);
  }
  for (const q of w.players) if ((q.blaze ?? 0) > 0 && shielded(q)) {
    // 막을 때는 앞에, 아니면 왼쪽 옆에 방패가 있다
    const [f, l] = q.act === "guard" ? [0.45, 0.05] : [0.2, 0.6], sn = Math.sin(q.yaw), cs = Math.cos(q.yaw);
    burning.push({ x: q.x - sn * f - cs * l, y: q.y + 0.5, z: q.z - cs * f + sn * l, s: 0.36, key: `bd${q.id}` });
  }
}
/** 떨어진 것. 돌며 살짝 떠 있다. */
export function loot(w: World): void {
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
    else o.visible = Math.hypot(l.x - view.x, l.z - view.z) < 17, o.position.copy(glide(-1 - id, l, heavyItem(l.kind) ? null : 0.05, now.drawn[1] - now.drawn[0])), (o.position.y += 0.06 + (l.y < 0.02 ? Math.sin(l.t * 3) * 0.04 + 0.04 : 0)), o.rotation.set(0, l.t * 1.8, 0), o.scale.setScalar(ITEM[l.kind].place === "log" ? 0.55 : ITEM[l.kind].furn ? 0.32 : 1.25);
  }
}
/** 계절의 옷을 땅과 나무에 입힌다. 달라졌을 때만 한다. */
export let bareNow = false;
export function coat(w: World): void {
  const s = w.seasons ? seasonOf(w.day) : 0, snow = area >= 0 ? 0 : Math.round(w.snow * 50) / 50, key = `${s} ${snow} ${w.map}`;
  if (key === now.dressed) return;
  (now.dressed = key), (bareNow = s === WINTER), setSeason(s, snow);
  if (snow <= 0) wipe();
  // 잎이 지는 나무는 겨울에 가지만 남는다
  if (now.stripped !== bareNow) farm.fixed.forEach(({ thing, stand, i }, n) => BARE.has(thing.name) && !scar.has(n) && stand.char(i, 0, bareNow ? 1 : 0)), farm.rim.strip(bareNow), lands.forEach(({ farm: f }) => (f.fixed.forEach(({ thing, stand, i }) => BARE.has(thing.name) && stand.char(i, 0, bareNow ? 1 : 0)), f.rim.strip(bareNow)));
  now.stripped = bareNow;
}
/** 붙박이: 그을리고, 사라지고, 흔들리고, 다시 자란다. */
export function fixtures(dt: number, w: World, burning: Fire[]): void {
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
        const a = tree ? Math.PI / 2 - gaze.yaw + (q - 3) * 0.62 : q * 2.4 + n, d = tree && !b.stump ? 1.25 : b.r * 0.55;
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
/** 모닥불의 불길: 화면에서 옆으로, 앞으로 떨어진 자리와 크기, 굵기. 여러 갈래가 저마다 솟아 한 불이 된다. */
export const TONGUES = [[0, -0.06, 0.86, 0.8], [-0.19, 0.02, 0.68, 0.78], [0.18, 0, 0.63, 0.82], [0.06, 0.16, 0.48, 0.98], [-0.1, 0.18, 0.42, 0.92]] as const;
/** 보관 상자의 뚜껑. 내가 열어 둔 동안, 남이 열었으면 잠깐 들린다. */
export const peeked = new Map<number, number>(), lids = new Map<number, number>();
export function raise(d: Prop, b: Body, dt: number): void {
  const lid = d.actor.bone("lid"), open = !b.by && ((bag.open === "chest" && bag.box === b.id) || (peeked.get(b.id) ?? 0) > performance.now()), was = lids.get(b.id) ?? 0, now = was + (+open - was) * Math.min(1, dt * (open ? 11 : 15));
  lids.set(b.id, now);
  if (lid) lid.rotation.x = -1.2 * (now < 0.002 ? 0 : now);
}
/** 물건마다 기우뚱한 정도. 화면에서만 쓴다. */
export const sways: Record<number, { x: number; z: number; wx: number; wz: number; vx: number; vz: number }> = {};
/** 숨결이 지난 자리의 불길과, 날아가는 불씨. 화면에서만 쓴다. */
export let gustId = 0;
export const gust = (x: number, y: number, z: number, r: number): void => void now.gusts.push({ id: ++gustId, x, y, z, r, t: 0 });
export const FAERIE = ["#c9a7ff", "#9a7be0", "#f0d8ff"], RIME = ["#ffffff", "#bfeaff", "#8fd3f0"], HOLY = ["#fff3c4", "#ffe08a", "#ffffff"];
