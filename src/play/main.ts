// 놀이 화면이 시작되는 곳: 조각을 잇고, 장마다 그리고, 시계를 돌린다. 하는 일은 저마다의 파일에 있다 (core, acts, room, panel, flow, happen, folk, field).
import { faceOf, SHEDS } from "../sim/shed";
import { isTool } from "./bag";
import { BREEDS } from "../sim/weapons";
import { ITEM, type Item, CROPS } from "../sim/items";
import type { Stat } from "../sim/growth";
import { shielded, artAt } from "../sim/arts";
import { type Fire, waver } from "./flames";
import { RULES, KINDS, lowOf, yawOf, TICK } from "../sim/world";
import * as THREE from "three";
import { sinks } from "../sim/soak";
import { LAG, RUN } from "../sim/liquid";
import { lastOf, toughOf } from "../sim/elements";
import { tread as snowStep, refill, setFrost } from "../render/season";
import { Fx } from "./fx";
import { POOL, POUR } from "../sim/stuff";
import { pulled, BOW } from "../sim/archery";
import { laysOut, HAND } from "../sim/tiles";
import { Actor, WIND } from "../render/actor";
import { kinOf, POWERS, isLit } from "../sim/species";
import { NATURE } from "../sim/matter";
import { seasonOf } from "../sim/season";
import { perk } from "../sim/calling";
import { COLD } from "../sim/climate";
import { drawFilms } from "../render/film";
import { MAP } from "../maps";
import { pushOut } from "../sim/shape";
import { type Pose, shoot } from "../render/icons";
import { tell } from "./hint";
import { SLOTS, PRESETS } from "../looks";
import { originOf, ROOMS } from "../rooms";
import { inside, fountain, streetlamps, pens, lands, region, town, bag, myself, controls, $, sound, world, others, enact, yard, type Prop, props, builds, scaleOf, me, hand, fx, rills, beats, bowls, VESSEL, filled, gaze, camera, at, farm, felling, works, ghosts, modelOf, scene, wellWater, sky, weather, porch, flames, lamps, FIRELIGHT, POND, pondView, view, pools, above, renderer, look, plants, stage, now } from "./core";
import { net, build, host, settleScars, front, enterView, title, station, paused, shop, store, frozen, autosave, guide, ready, endNight } from "./flow";
import { setting, rotate, menu, aiming, pointAt, aimFar, aimFoe, aimYaw, ring, laid, spin, razed, ringMark, hover, shoveYaw, foreseen, focused, focus } from "./acts";
import { folkOf, townsfolk } from "./townsfolk";
import { landOf } from "../lands";
import { drawRoom, shieldOn, dress, dressDoll } from "./room";
import { say, mark, armed, hud, mailTag, offer } from "./panel";
import { tick, rippleAt } from "./happen";
import { crowd, seen, pose, tags, LIFT, dipping, hefting, moving, SHIFT, arc } from "./folk";
import { glide, wade, rolled, QX, AX, QZ, afloat, sways, depths, slim, raise, sooty, TONGUES, jelly, beasts, prints, fixtures, loot, volley, magicks, SOOT, treeAt, coat, crops, FAERIE, growing } from "./field";
import { GUIDED } from "./guide";
import "./play.css";

net.onWorld = (s, id, again) => {
  // 어긋나 다시 받은 것이면 하던 창과 툴바의 차례를 그대로 둔다
  const had = [...bag.slots], at = bag.at, w = build();
  w.restoreAll(s), (w.self = id), (myself.id = id);
  (now.playing = false), (host.slot = -1);
  // 방장의 세상에서 이미 없어진 나무와 붙박이는 처음부터 없는 모습이다
  settleScars(w);
  if (again) (bag.slots = had), bag.pick(at);
  // 제 농장에서 읽은 우편은 남의 농장과 상관없다
  else guide.start(GUIDED, 0), front.go("", false);
  enterView(w), again || say("방에 들어왔다", 4);
};
net.onEnd = (why) => (say(why, 5), title(), front.tell(why));
store.onTrade = (t) => (now.sales.push(t), net.on || tick());
station.onPick = (deed, item, b) => (now.order = { deed, item, mark: `b${b.id}` });
controls.onTwist = () => (!!setting() || (!!bag.now && !isTool(bag.now) && !!ITEM[bag.now].tile)) && !paused() && (rotate(), true);
shop.onMake = (make, count) => (bag.open && bag.show(""), (now.making = { make, count }));
$("#bagwho").addEventListener("click", (e) => {
  const k = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-raise]")?.dataset.raise as Stat | undefined;
  if (k) (now.raising = k), sound.got(1), net.on || tick();
});
bag.onRefuse = () => (sound.bump(3), say("연장은 버릴 수 없다"));
bag.onTrade = (t) => (now.sales.push(t), sound.got(1), net.on || tick());
function draw(dt: number, k: number): void {
  if (now.studio) return drawRoom(dt);
  const w = world.now!, p = w.me, x = myself.ox + (p.x - myself.ox) * k, y = myself.oy + (p.y - myself.oy) * k, z = myself.oz + (p.z - myself.oz) * k, held = p.hold >= 0 ? w.bodies[p.hold] : null;
  now.tween = k, (now.drawn = [now.drawn[1], now.drawn[1] + (frozen() ? 0 : dt)]);
  crowd(w);
  if (shielded(p) !== shieldOn) void dress();
  menu(w);
  seen.clear();
  for (const h of [myself, ...others.values()]) pose(h, w, dt, k);
  sound.near = 1;
  enact(myself);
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
    enact(h);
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
      const long = KINDS[b.kind].h / 2, thick = b.rolls ? lowOf(b) / 2 : b.r;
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
        rills.watch(flow.x + (flow.x1 - flow.x) * n, flow.z + (flow.z1 - flow.z) * n);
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
      if (b.state.burn > 0 && w.snow > 0 && !w.roofed(b.x) && beats(60)) snowStep(s.x, s.z, 1.3, 1);
      if (b.state.burn > 0) for (const [k, [u, v, q, wide]] of TONGUES.entries()) burning.push({ x: s.x + u * Math.cos(gaze.yaw) + v * Math.sin(gaze.yaw), y: s.y + 0.1, z: s.z - u * Math.sin(gaze.yaw) + v * Math.cos(gaze.yaw), s: q, wide, key: `c${b.id},${k}` });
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
      for (const [a, h, k] of [[-0.9, 0.15, 1], [0, 0.35, 0.9], [0.9, 0.2, 1], [0.3, 0.95, 1.15], [2.6, 0.7, 0.8]]) burning.push({ x: s.x + Math.sin(gaze.yaw + a) * b.r * 1.08, y: s.y + high * h, z: s.z + Math.cos(gaze.yaw + a) * b.r * 1.08, s: big * k * Math.min(1, b.r / 0.3), key: `b${b.id}${a}` });
    }
  }
  enact(myself);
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
  jelly(dt, w, burning, marks), beasts(dt, w, burning, marks), prints(w), farm.patch(w.mended);
  fixtures(dt, w, burning);
  loot(w);
  volley(w, burning, k);
  magicks(w, dt, k, burning);
  felling.update(p.still > 0 ? 0 : dt, (a, b, c, burnt) => fx.leaves(a, b, c, 1, burnt ? SOOT : treeAt(a, c)));
  let path: [number, number, number][] = [];
  if (aiming && held) {
    const v = w.preview(p, aiming.yaw, aiming.far, aiming.foe), end = v.path.at(-1);
    path = v.path;
    if (end) marks.push({ x: end[0], y: v.blocked ? 0 : end[1], z: end[2], r: aiming.pour ? POOL * Math.sqrt(Math.min(10, held.fill!.kg) / POUR) : held.r + 0.12, kind: v.blocked ? "halt" : "good" });
  }
  if (p.act === "draw" && !paused()) {
    // 지금 놓으면 화살이 날아갈 길
    const far = aimFar ?? Infinity, q = w.launch(p, aimYaw ?? p.yaw, far, pulled(p), aimFoe);
    for (let n = 0, { x: ax, y: ay, z: az, vx, vy, vz } = q; n < 90 && ay > p.y && !w.walls.solid(ax, az, ay); n++) (vy -= BOW.gravity * TICK), (ax += vx * TICK), (ay += vy * TICK), (az += vz * TICK), n % 3 === 2 && path.push([ax, ay, az]);
    const end = path.at(-1);
    if (end) marks.push({ x: end[0], y: p.y, z: end[2], r: 0.24, kind: "good" });
  }
  // 활이나 주문, 던질 것을 들고 생물을 가리키면 겨눈 것을 표시한다
  const prey = !paused() && aimFoe !== null && ((p.hold < 0 && armed(p).length && bag.now && isTool(bag.now) && (p.weapon.blows[0].shot || BREEDS[p.weapon.breed ?? "straight"].focus)) || aiming?.foe) ? w.bodies[aiming?.foe ?? aimFoe] : null;
  if (prey && prey.gone <= 0) marks.push({ x: prey.x, y: prey.y, z: prey.z, r: prey.r + (prey.long ?? 0) + 0.18, kind: "danger" });
  if (mark && ring.hidden && !paused()) marks.push(mark);
  // 든 것이 놓일 자리
  if (held && !aiming && !paused() && p.act === "none" && !p.air && held.kind !== "bit" && pointAt) { const q = w.spotFor(p, held, laid(w)); if (q.ok) marks.push({ x: q.x, y: q.y, z: q.z, r: held.r + 0.08, kind: "good" }); }
  // 칸에 맞춰 놓을 자리
  const kit = !paused() && p.hold < 0 && !p.air && !controls.grip && pointAt && bag.now && !isTool(bag.now) && laysOut(bag.now) && (bag.now !== "straw" || now.lining || w.plotAt(...pointAt)) ? bag.now : null;
  let left = kit ? p.bag[kit] : 0;
  // 건물은 차지할 칸을 모두 비추고, 놓일 모습을 함께 세운다
  const raise0 = kit && ITEM[kit].tile! in SHEDS ? kit : null, quarter = Math.round(spin / (Math.PI / 2)) % 4;
  const at0 = now.lining ?? pointAt, spot0 = raise0 && at0 && Math.hypot(at0[0] - p.x, at0[1] - p.z) <= HAND ? w.cellsOf(raise0, at0, null)[0] : null;
  works.preview(raise0 ? (spot0 ? w.footOf(ITEM[raise0].tile!, ...spot0, quarter).map(([x, z]) => ({ x, z, ok: !w.canLay(raise0, x, z, quarter, true) })) : []) : kit && (now.lining || Math.hypot(pointAt![0] - p.x, pointAt![1] - p.z) <= HAND) ? w.cellsOf(kit, now.lining ?? pointAt!, pointAt).map(([cx, cz]) => { const ok = left > 0 && !w.canLay(kit, cx, cz); return ok && left--, { x: cx, z: cz, ok }; }) : []);
  for (const g of ghosts.values()) g.group.visible = false;
  if (raise0 && spot0 && p.act === "none") {
    let g = ghosts.get(raise0);
    if (!g) ghosts.set(raise0, (g = new Actor())), void g.wear(["", "wall-n", "wall-s", "wall-w", "wall-e", "roof"].map((k) => `bed-${ITEM[raise0].tile}${k}`)), scene.add(g.group);
    (g.group.visible = true), g.group.position.set(spot0[0], 0, spot0[1]), (g.group.rotation.y = faceOf(quarter)), g.phantom(!w.canLay(raise0, ...spot0, quarter));
  }
  if (!paused() && p.hold < 0 && p.act === "none" && !p.air && !controls.grip) {
    // 손에 든 것이 닿을 자리. 마우스를 따라온다
    const seed = !!bag.now && !isTool(bag.now) && (!!ITEM[bag.now].seed || !!ITEM[bag.now].bed), set = setting();
    if (set) {
      // 놓을 자리에 비친 모습을 세운다
      const q = w.footing(p, set, laid(w), spin);
      let g = ghosts.get(set);
      if (!g) ghosts.set(set, (g = new Actor())), void g.wear([modelOf(set)]), scene.add(g.group);
      g.group.visible = true;
      g.group.position.set(q.x, q.y, q.z), (g.group.rotation.y = q.turn ?? spin), g.phantom(q.ok);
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
      marks.push({ x: b?.x ?? hx, y: b?.y ?? 0, z: b?.z ?? hz, r: b ? b.r + 0.14 : 0.36, kind: p.can > 0 ? "good" : "halt" });
    }
  }
  let every = 3;
  if (!ring.hidden) {
    // 고르는 동안: 대상과, 밀치기라면 밀려날 길과 멈출 자리까지
    const f = w.offers(p, undefined, ringMark);
    if (f.spot && f.spot.r < 1.5) marks.push({ x: f.spot.x, y: f.target?.y ?? 0, z: f.spot.z, r: Math.max(0.36, f.spot.r + 0.14), kind: !hover || hover.ok ? "good" : "halt" });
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
  if (plan && wide && pointAt) { const [ax, az] = w.aimed(p, plan.reach, aimYaw ?? p.yaw, Math.hypot(pointAt[0] - p.x, pointAt[1] - p.z)); marks.push({ x: ax, y: p.y, z: az, r: wide, kind: plan.art === "rainfall" ? "good" : "danger" }); }
  if (focused) marks.push({ x: focused.x, y: focused.y, z: focused.z, r: focused.r, kind: "good" });
  fx.aim(marks, path, every);
  const aim = !paused() && controls.ready >= 0 && p.hold < 0 && !p.air && armed(p)[controls.ready] ? artAt(p, controls.ready) : null;
  const might = !paused() && controls.ready === 3 ? kinOf(p)?.power : undefined, force = might && POWERS[might];
  // 멀리 닿는 것은 벽 앞까지만 보인다
  const cut = (reach: number, arc: number) => { if (reach < 3 || arc > 2) return reach; const [ax, az] = w.aimed(p, reach, aimYaw ?? p.yaw, reach); return Math.hypot(ax - p.x, az - p.z); };
  fx.zone(force ? { x, y, z, yaw: aimYaw ?? p.yaw, step: 0, reach: cut(force.reach, force.arc), arc: force.arc } : !paused() && controls.shoving && !controls.guarding && p.hold < 0 ? { x, y, z, yaw: shoveYaw(w), step: 0, reach: RULES.shove.reach, arc: RULES.shove.arc } : aim ? { x, y, z, yaw: aimYaw ?? p.yaw, step: aim.step, reach: cut(aim.reach, aim.arc), arc: aim.arc } : null);
  if (!frozen()) WIND.value.x += dt;
  wellWater.update(dt);
  for (const q of w.puddles) if ((q.burn ?? 0) > 0) for (let k = 0, n = Math.min(18, 2 + Math.round(q.r * 9)); k < n; k++) burning.push({ x: q.x + Math.cos(k * 2.4) * q.r * 0.8 * Math.sqrt((k + 0.5) / n), y: (q.y ?? 0) + 0.03, z: q.z + Math.sin(k * 2.4) * q.r * 0.8 * Math.sqrt((k + 0.5) / n), s: 0.5 + 0.55 * waver(k + 0.5, 3) * (1 - (0.45 * k) / n), wide: 0.95, key: `q${q.id},${k}` });
  // 불이 붙기 전에 먼저 김과 연기가 오른다
  if ((now.omen -= dt) < 0) {
    now.omen = 0.22;
    for (const b of w.bodies) {
      const need = NATURE[b.mat].ignite;
      if (b.gone > 0 || b.kind === "grass" || !need || b.state.burn > 0 || b.state.heat < need * 0.25 * toughOf(b) || Math.hypot(b.x - x, b.z - z) > 12) continue;
      fx.smoke(b.x + b.r * 0.4, b.y + Math.min(b.h, 1.4) * 0.7, b.z + b.r * 0.4, 0.3);
    }
  }
  coat(w);
  if (!frozen()) refill(dt, w.force("snow", "blizzard"));
  sky.set(w.clock, w.seasons ? [0, 1, 0, -2][seasonOf(w.day)] : 0, weather.cloud, weather.flash, weather.white, perk(p, "night") / 2);
  // 집 안에서는 빗소리와 바람 소리가 멀게 들린다
  const hush = w.roofed(x) ? 0.3 : 1;
  sound.weather(paused() && !net.on ? 0 : hush * w.force("rain", "storm"), paused() && !net.on ? 0 : hush * Math.max(w.force("wind"), w.force("blizzard")));
  // 창밖의 빛깔은 바깥의 하늘을 따르고, 방 안은 제 빛으로 비춘다
  const area = region(x), visiting = area === -2, home = area === -1, room = area >= 0;
  if (room) inside!.furnish(w), inside!.draw(dt, gaze.yaw, sky.night, sky.out, weather.cloud), sky.indoors();
  if (inside && room) for (const [key, fx1, fy1, fz1, s] of inside.fires(sky.night)) burning.push({ x: fx1, y: fy1, z: fz1, s, key, calm: true });
  weather.group.visible = !room;
  townsfolk(w, frozen() ? 0 : dt, area);
  if (fountain && (fountain.group.visible = visiting)) fountain.draw(frozen() ? 0 : dt, Math.min(1, Math.max(w.ice * 2.5, (w.puddles.find((q) => q.spring && q.y)?.ice ?? 0) / 3)), (a, b, c) => fx.drip(a, b, c, 2, 0.55, 0.6));
  porch.intensity = home ? sky.night * 9 : 0;
  // 바깥 지역의 가로등. 가까운 둘은 사람과 건물도 비춘다
  for (const q of streetlamps) q.draw(q.land.id === area, sky.night);
  if (pens && (pens.group.visible = area === -3)) pens.draw(frozen() ? 0 : dt, w.swings, (x, z, open) => Math.hypot(x - w.me.x, z - w.me.z) < 9 && sound.creak(open));
  const land = landOf(area);
  if (land && sky.night > 0.15) for (const q of land.map.set["town-lamp"]) burning.push({ x: land.at[0] + q[0], y: 1.1, z: land.at[1] + q[2], s: 0, key: `t${q[0]},${q[2]}`, lamp: true });
  // 문을 여는 동안 어두워졌다가, 나선 뒤에 밝아진다
  now.veil = p.job?.deed === "travel" ? Math.min(1, now.veil + dt * 2.6) : Math.max(0, now.veil - dt * 1.9);
  // 방의 가구가 다 준비될 때까지는 어둡게 둔다
  if (room && inside!.busy) now.veil = 1;
  $("#veil").style.opacity = String(now.veil);
  crops(dt, w, burning);
  // 숨결의 불길과 날아가는 불씨
  now.gusts = now.gusts.filter((g) => (g.t += frozen() ? 0 : dt) < 0.42);
  for (const g of now.gusts) for (let k = 0; k < 4; k++) burning.push({ x: g.x + Math.cos(k * 1.7 + g.id) * g.r * 0.5, y: g.y, z: g.z + Math.sin(k * 1.7 + g.id) * g.r * 0.5, s: 0.85 * Math.sin(Math.min(1, g.t / 0.42 + 0.15) * Math.PI), key: `g${g.id}-${k}`, wide: 1.3 });
  now.darts = now.darts.filter((d) => (d.t += dt / 0.13) < 1);
  for (const d of now.darts) fx.sparks(d.x + (d.x1 - d.x) * d.t, d.y + (d.y1 - d.y) * d.t, d.z + (d.z1 - d.z) * d.t, 3);
  // 요정 불이 붙은 몬스터와, 빛나는 몸
  if (beats(8)) for (const b of w.solid) if (b.gone <= 0 && isLit(w, b)) fx.motes(b.x, b.y + 0.2, b.z, 1, FAERIE);
  for (const q of w.players) if (sky.night > 0.12 && !q.bed && perk(q, "glow")) burning.push({ x: q.x, y: q.y + 0.6, z: q.z, s: 0, key: `h${q.id}`, lamp: true });
  flames.update(dt, camera, burning.filter((f) => f.s > 0));
  // 가까운 큰불 둘이 둘레를 밝힌다
  const near = burning.filter((f) => f.s > 0.45 || f.lamp).sort((a, b) => Math.hypot(a.x - x, a.z - z) / (a.s || 0.4) - Math.hypot(b.x - x, b.z - z) / (b.s || 0.4)), one = near[0], two = near.find((f) => Math.hypot(f.x - one.x, f.z - one.z) > 2.5);
  // 등불이 비추는 데를 옮길 때는 먼저 사그라들었다가 새 자리에서 켜진다. 그대로 건너뛰면 화면이 번쩍인다
  const lit = [one, two].filter(Boolean) as Fire[], tag = (f: Fire) => f.key ?? `${f.x.toFixed(1)},${f.z.toFixed(1)}`, kept = lamps.map((l) => lit.find((f) => tag(f) === l.userData.at));
  lamps.forEach((l, i) => {
    const f = kept[i] ?? lit.find((q) => !kept.includes(q) && (kept[1 - i] || lit.indexOf(q) === i || lit.length === 1)), t = performance.now() / 1000 + i * 9, go = f && (tag(f) === l.userData.at || l.intensity < 0.3);
    if (go) (l.userData.at = tag(f)), l.position.set(f.x, f.y + 0.9, f.z), l.color.set(f.s === 0 ? "#fff0c4" : FIRELIGHT);
    l.intensity += ((go ? (4 + sky.night * 9) * (f.s === 0 ? 0.55 : f.lamp ? 0.7 : f.s) * (0.76 + 0.24 * waver(t * 7, i) + 0.08 * waver(t * 17, i + 5)) : 0) - l.intensity) * Math.min(1, dt * (go ? 9 : 14));
  });
  // 큰불에서는 연기가 오른다
  if ((now.puff -= dt) < 0) {
    const big = burning.filter((f) => f.s > 0.55 && f.s !== 0.95 && !f.calm), f = big[Math.floor(performance.now() * 0.37) % (big.length || 1)];
    now.puff = 0.32;
    if (f) fx.smoke(f.x, f.y + f.s * 1.1, f.z, 0.34);
  }
  // 불 곁에서는 타닥거린다
  if ((now.crack -= dt) < 0) (now.crack = 0.05 + ((performance.now() * 7919) % 100) / 260), burning.some((f) => !f.lamp && Math.hypot(f.x - x, f.z - z) < 5) && sound.crackle((performance.now() % 100) / 100);
  // 물건이 물을 밀고 지나가면 물결이 인다
  if (beats(7)) for (const b of w.solid) if (b.gone <= 0 && !b.by && Math.hypot(b.vx, b.vz) > 0.6 && w.puddles.some((q) => Math.abs((q.y ?? 0) - b.y) < 0.2 && Math.hypot(b.x - q.x, b.z - q.z) < q.r)) rippleAt(b.x, b.y, b.z, 1);
  // 연못은 저만의 그림이 있다
  const loose = w.puddles.filter((q) => !q.pond && !(q.spring && q.y));
  pondView?.draw(frozen() ? 0 : dt, w.ice, w.holes, w.force("rain", "storm"));
  weather.draw(w, frozen() ? 0 : dt, view.x, view.z, w.sheds.length ? (a, b) => (w.housed(a, b, 0.1) ? -50 : fx.land(a, b)) : fx.land);
  WIND.value.y = 1 + Math.max(w.force("wind") * 1.5, w.force("blizzard") * 1.8, w.force("storm") * 0.8);
  setFrost(!room && w.seasons && w.snow < 0.2 && w.pouring <= 0 ? Math.max(0, Math.min(1, (3 - w.air()) / 5)) * Math.max(0, Math.min(1, (620 - w.clock) / 120)) : 0);
  // 추우면 입김이 나오고, 더우면 땀이 흐른다
  if (w.seasons) for (const q of w.players) if (!q.down && !q.bed && Math.hypot(q.x - view.x, q.z - view.z) < 12) {
    if (q.feels < COLD + 4 && beats(0.45)) fx.breath(q.x - Math.sin(q.yaw) * 0.5, q.y + 1.12, q.z - Math.cos(q.yaw) * 0.5, -Math.sin(q.yaw), -Math.cos(q.yaw));
    if (q.sweat && q.speed > 3 && beats(1.5)) fx.drip(q.x, q.y + 1.6, q.z, 2, 0.5);
  }
  pools.shore = w.ice <= 0.05;
  drawFilms(w.films, frozen() ? 0 : dt, view.x, view.z, w.force("rain", "storm"), room);
  // 비가 오면 물건마다 빗물이 흘러내린다
  if (!frozen() && !room && w.force("rain", "storm") > 0.1 && beats(40)) rills.watch(view.x, view.z), rills.rain(beats(40), fx.land);
  rills.draw(w, frozen() ? 0 : dt, fx.land);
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
  // 방에서는 방의 가운데로 조금 쏠려 안쪽까지 보인다
  const [ox, oz] = room ? originOf(area) : [0, 0], lean = room ? [(ox + ROOMS[area].w / 2 - x) * 0.4, (oz + ROOMS[area].d / 2 - z) * 0.4] : [0, 0];
  document.body.classList.contains("titled") ? look(dt, MAP.view.x + Math.sin(t0) * 5, MAP.view.z + Math.cos(t0 * 0.8) * 2.5) : look(dt, x + p.gx * 0.16 + lean[0], z + p.gz * 0.16 + lean[1], y);
  if (!paused()) (now.since += dt) > 60 && autosave();
  if (!paused() && !p.job) guide.walk(p.speed * dt);
  guide.draw(w, dt, paused() || !now.playing || !ring.hidden);
  hud(dt, p.stamina, p.tired > 0, p.health), mailTag(w, dt);
  offer(w);
  focus(w);
  $("#pain").style.opacity = String((now.pain = Math.max(0, now.pain - dt * 2.4)) * 0.8);
  $("#say").style.opacity = String(Math.min(1, (now.fade = Math.max(0, now.fade - dt)) * 2));
  renderer.render(scene, camera);
  if (!warmed) (warmed = true), farm.settle(), lands.forEach((l) => l.farm.settle()), plants.settle();
}
let warmed = false;

const clock = new THREE.Clock();
let held = false;
void ready.then(() =>
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.1, clock.getDelta());
    // 그래픽 연결이 끊긴 동안에는 보이지 않으니, 혼자라면 돌아올 때까지 멈춘다
    if (held || (!net.on && renderer.getContext().isContextLost())) return;
    now.left += dt;
    if (frozen()) now.left = 0;
    // 한 번 어긋났다고 화면까지 멈추면 저장도 못 한다. 적어 두고 이어 간다
    try {
      while (now.left >= TICK && !frozen()) (now.left -= TICK), tick();
    } catch (err) {
      console.error("계산", err);
    }
    try {
      draw(dt, now.left / TICK);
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
  for (const b of w.bodies) if (b.kind !== "grass" && b.kind !== "dummy" && /* 옮겨 심은 덤불은 헤치고 지나간다 */ b.kind !== "bush" && !b.fix && b.gone <= 0 && !b.by && b.fly <= 0 && b.y + b.h > p.y + 0.27 && b.y < p.y + 1.8) note(RULES.radius + b.r - Math.hypot(b.x - p.x, b.z - p.z), b.kind);
  return [worst, who];
}
Object.assign(window, { __play: { folkOf, weather, shoot: (list: Record<string, Pose>, out: number) => shoot(renderer, list, out), CROPS, fx, sunk, ready, world, stage, controls, gaze, town, lands, inside, store, tick, draw, scene, renderer, camera, get me() { return myself.me; }, get mine() { return myself; }, props, builds, net, others, shop, tell, farm, plants, LOOKS: SLOTS, PRESETS, dressRoom: dressDoll, turn: (t: number) => (now.turn = t), bag, sky, endNight, paused, front, station, host, begin: () => (front.go("", false), host.start(-1), (now.playing = false)), hold: (h: boolean) => (held = h), WIND, set dist(v: number) { now.dist = v; }, clashes: () => farm.clashes() } });
