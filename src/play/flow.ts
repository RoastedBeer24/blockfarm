// 놀이의 흐름: 저장과 시작, 함께하기, 창과 탭, 밤과 아침, 멈추기.
import { ROUTINES } from "../routine";
import { resident } from "../sim/folk";
import { CREATURES } from "../sim/creatures";
import type { Report } from "../sim/visits";
import { adopt, keep, copyLook, peek, AUTO, autoOf, type Kept } from "./saves";
import { shoot } from "../render/icons";
import { usePhotos, icon } from "./ui";
import { SOFT, W, H, high, onPath, FIXED, FIELD } from "../render/farm";
import { MAP } from "../maps";
import { type Block, RISE } from "../sim/shape";
import { World, level } from "../sim/world";
import { clearFilms } from "../render/film";
import { wipe } from "../render/season";
import { freshSlots, ROW } from "./bag";
import { PRESETS } from "../looks";
import { plain, maxHealth, maxStamina } from "../sim/growth";
import { NOBODY, type Self, selfOf, settleSelf } from "../sim/calling";
import { windows, Net } from "./net";
import type { Near, Shot } from "./booth";
import { Menu } from "./menu";
import { Station } from "./station";
import { Workshop } from "./workshop";
import { Store } from "./store";
import { AT, FOUNTAIN, LANE_IN, placesOf } from "../village";
import { landAt, LANDS } from "../lands";
import { RANCH_IN, RANCH_ZONES, ranchPlaces, swingsOf } from "../ranch";
import { EVERYONE, homeOf, LAST, outsideRoom, ROOMS, roofed, roomPlaces, wallsOf, originOf } from "../rooms";
import { Hint } from "./hint";
import { BookView } from "./book";
import { CalendarView } from "./calendar";
import { Guide, GUIDED } from "./guide";
import { GearView } from "./gear";
import { options } from "./options";
import { maxMana } from "../sim/spells";
import { type Item, ITEM } from "../sim/items";
import { dateName } from "../sim/season";
import { controls, homeView, inside, town, lands, $, bag, START, YARD, SPRINGS, farm, plants, felling, props, gels, herd, renderer, world, ZONES, POND, PLACES, stage, works, pools, above, fx, rills, weather, lootA, scene, lootOf, myself, builds, bowls, filled, flames, bowl, look, look0, sound, view, me, now } from "./core";
import { dress, apply, dressDoll, booth, eye } from "./room";
import { PHOTOS, say } from "./panel";
import { rippleAt, tick } from "./happen";
import { scar, leafy, growing, depths, afloat, sooty, rolled, trail, scarOf, rest } from "./field";

/** 세계의 끝인 담과 문. 위로도 넘지 못한다. */
const ENDS = /^(wall-|pillar|gate)/;
controls.idle = () => paused();
controls.onMenu = () => (store.at ? store.show(null) : !$("#letter").hidden ? ($("#letter").hidden = true) : shop.at && shop.at !== "hand" ? shop.show(null) : station.at ? station.show(null) : bag.open ? bag.show("") : night ? endNight() : front.open ? front.back() : (controls.drop(), front.go("pause", false)));
// 불가와 샘에는 풀이 나지 않게 자리를 넓게 잡는다
const clear = [{ name: "사람", ...START, r: 0.6, h: 1.8 }, ...[...YARD.campfire, ...YARD.torch].map(([x, z], i) => ({ name: "모닥불", x, z, r: i < YARD.campfire.length ? 1.25 : 0.8, h: 0.9 })), ...SPRINGS.map((q) => ({ name: "샘", x: q.x, z: q.z, r: q.r, h: 0.9 }))];
// 기름통은 물통과 같은 모델이다
const { oil: tar, ...YARD2 } = YARD;
const extra = Object.fromEntries(Object.entries({ ...YARD2, water: [...YARD.water, ...tar] }).map(([k, v]) => [k, v.map(([x, z, r]) => [x, 0, z, r] as [number, number, number, number])]));
export const ready = Promise.all([farm.fill(clear, extra), ...lands.map((l) => l.farm.fill(l.def.folks.map((q) => ({ name: q.name, x: q.x, z: q.z, r: 0.5, h: 1.8 })))), inside?.measure(), plants.load(), felling.load(["tree-0", "tree-1", "tree-blossom", "tree-0!", "tree-1!", "tree-blossom!", "tree-1~", "tree-blossom~"]), dress(), ...props.map((d) => d.actor.wear([d.kind === "oil" ? "water" : d.kind])), ...gels.map((g) => g.actor.wear(["slime", "gel-slime"]))]).then(() => {
  adopt();
  // 물건과 연장의 그림은 모델에서 찍는다. 한꺼번에 준비하고, 못 찍으면 그려 둔 그림을 쓴다
  void shoot(renderer, PHOTOS).then((l) => (usePhotos(l), bag.refresh()), (err) => console.warn("아이콘", err));
  // 움직이는 것은 계산이 따로 다룬다. 허수아비는 제자리에 있으므로 팔과 방패까지 모양대로 막는다
  const moving = new Set(["tuft", "flower", "reed", "lily", ...Object.keys(SOFT), ...Object.keys(YARD).filter((k) => k !== "dummy")]);
  // 나무의 잎은 높아서 밑으로 지나다니고, 뛰어 닿아도 막지 않는다
  const solid = new Map(farm.things.filter((t) => !moving.has(t.name)).map((t) => [t, (t.name.startsWith("tree") ? t.solids.filter((q) => q.lo - t.spot[1] < 1) : t.name in (MAP.rim?.set ?? {}) ? t.solids.map((q) => ({ ...q, lo: 0, hi: 99 })) : t.solids) as Block[]]));
  const soft = new Map(farm.things.filter((t) => t.name in SOFT).map((t) => [t, { x: t.x, z: t.z, r: SOFT[t.name].r * (t.spot[4] ?? 1), slow: SOFT[t.name].slow, h: Math.max(...t.solids.map((q) => q.hi)) }]));
  // 바깥 지역의 것은 부서지지 않는 벽으로만 넣는다. 자리는 세계의 좌표로 옮긴다
  const pass = new Set(["tuft", "flower"]), swings = town ? swingsOf() : [];
  const streets = lands.flatMap(({ def: { at: [ax, az] }, farm: { things } }) => {
    const shift = (q: Block): Block => ({ ...q, p: q.p.map(([x, z]) => [x + ax, z + az] as [number, number]) });
    for (const t of things) if (t.name in SOFT) soft.set(t, { x: t.x + ax, z: t.z + az, r: SOFT[t.name].r * (t.spot[4] ?? 1), slow: SOFT[t.name].slow, h: Math.max(...t.solids.map((q) => q.hi)) });
    return [...things.filter((t) => !pass.has(t.name) && !(t.name in SOFT)).flatMap((t) => ((t.name.startsWith("tree") ? t.solids.filter((q) => q.lo - t.spot[1] < 1) : ENDS.test(t.name) ? t.solids.map((q) => ({ ...q, lo: 0, hi: 99 })) : t.solids) as Block[]).map(shift))];
  });
  // 방의 벽과 가구. 사람은 걸어 다니므로 따로 넣는다. 바닥에 깐 것은 밟고 다닌다
  const indoors = !inside ? [] : ROOMS.flatMap((q, i) => [...wallsOf(i), ...inside!.things[i].filter((t) => !/^in-(rug|doormat)/.test(t.name)).flatMap((t) => t.solids as Block[])]);
  // 집의 문은 들어가는 문이 되고, 잠자리는 집 안의 침대다
  const gate = MAP.rim?.set.gate?.[0], porch = PLACES.find((q) => q.kind === "door"), places = town && gate ? [...PLACES.filter((q) => q !== porch), ...placesOf({ x: gate[0], z: gate[2] + 1.25 }, RANCH_IN), ...ranchPlaces(LANE_IN), ...roomPlaces(porch ?? null)] : PLACES;
  const folks = town ? EVERYONE.map((k) => resident(k.q.id, [k.at[0] - k.q.x, k.at[1] - k.q.z], ROUTINES[k.q.id] ?? { tasks: [[k.q.x, k.q.z, k.q.yaw, "", 9]] })) : [];
  const blocks = [...[...solid.values()].flat(), ...streets, ...indoors, ...swings.map((q) => q.block)];
  /** 새 세상을 만든다. 화면에 남아 있던 앞 세상의 자국도 걷어 낸다. */
  build = () => {
    for (const b of blocks) b.off = false;
    for (const t of soft.values() as Iterable<{ off?: boolean }>) t.off = false;
    const w = (world.now = new World({ w: W, h: H, ...(town && { span: [LAST, Math.max(H, ...LANDS.map((l) => l.map.h))] as [number, number], roofed, home: homeOf(inside!.forms) }), high: (x, z) => (town && roofed(x) ? outsideRoom(x, z) : town && landAt(x) ? landAt(x)!.map.high(x - landAt(x)!.at[0], z - landAt(x)!.at[1]) : high(x, z) > 0), blocks, thickets: [...soft.values()], zones: town ? [...ZONES, ...RANCH_ZONES] : ZONES, swings, folks, id: MAP.id, seasons: MAP.seasons, kit: MAP.kit, pond: POND, edge: MAP.rim ? MAP.inside : null, gaps: MAP.gaps, moved: farm.moved, tillable: (x, z) => (!MAP.rim || (x < MAP.inside.x1 - 0.7 && z < MAP.inside.z1 - 0.7)) && x > 1 && z > 1 && x < W - 1 && z < H - 1 && !high(x, z) && !onPath(x, z, 1.15) && !ZONES.some((q) => x > q.x0 - 1 && z > q.z0 - 1 && x < q.x1 && z < q.z1), places, springs: town ? [...SPRINGS, { x: AT[0] + FOUNTAIN.x, z: AT[1] + FOUNTAIN.z, r: FOUNTAIN.r - 0.15, y: FOUNTAIN.y - 0.05, liquid: "water" as const }] : SPRINGS }));
    stage.blocks = [...blocks, ...folks.map((q) => q.block)];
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
    scar.clear(), leafy.clear(), growing.clear(), works.clear(), clearFilms(), rills.clear(), depths.clear(), afloat.clear(), (now.gusts = []), (now.darts = []);
    farm.wild.forEach((_, n) => farm.grow(n, 1));
    pools.clear(), above.clear(), fx.clear(), weather.clear(), wipe(), setDown(), endNight();
    (now.dressed = ""), (now.stripped = null);
    for (const o of lootA.values()) scene.remove(o), (lootOf[o.name] ??= []).push(o.userData.actor);
    lootA.clear();
    (sooty.length = rolled.length = 0), (now.left = 0), (myself.pending = null), (now.stoke = false), (now.order = null), (now.making = null), (now.sales = []), (now.fits = []), (now.zone = ""), (now.fade = 0);
    for (const g of gels) (g.id = -1), (g.actor.group.visible = false);
    for (const [id, g] of herd) g.actor.dispose(), g.bar?.remove(), herd.delete(id);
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
  fx.land = (x, z) => world.now!.walls.land(x, z);
  fx.onHit = (b) => rills.strike(b.x, b.y, b.z, b.vx, b.vy, b.vz, b.c.r < 0.4 && b.c.b < 0.2, b.spin ? 0 : 0.24);
  rills.onSplat = (x, y, z, nx, nz, oil) => fx.splat(x, y, z, nx, nz, oil);
  rills.onGround = (x, y, z, oil) => ((y > RISE / 2 ? above : pools).dab(x, z, 0.12, oil), fx.onDrop(x, y, z));
  fx.onDrop = (x, y, z) => {
    (y > RISE / 2 ? above : pools).dab(x, z, 0.09, false);
    if (world.now!.puddles.some((q) => level(q, y) && Math.hypot(x - q.x, z - q.z) < q.r)) rippleAt(x, y, z, 0.5);
  };
  look(1, START.x, START.z);
  title();
  apply();
  $("#wait").remove();
  // 마을의 땅은 메인 화면이 뜬 뒤에 그린다
  const late = [...lands], more = (): void => { if (!late.length) return; late[0].farm.paintSome(1) && late.shift()!.farm.soil(), setTimeout(more, 40); };
  setTimeout(more, 600);
});
export let build: () => World;

// ---- 저장과 시작
export const host = {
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
    now.studio = on;
    document.body.classList.toggle("studio", on);
    if (on) (now.turn = Math.PI - 0.35), (now.near0 = "all"), void dressDoll();
    else booth.stop(), void dress(), eye.clearViewOffset(), net.wear(copyLook(look0), host.name);
  },
  dress: () => void dressDoll(),
  aim: (near: Near) => {
    const was = now.near0;
    now.near0 = near;
    now.turn = near === "back" || near === "tail" ? 0.75 : Math.PI - (near === "face" ? 0.2 : 0.4);
    if ((was === "all") !== (near === "all")) void dressDoll();
  },
  shots: (list: Shot[]) => booth.ask(list),
  apply: () => apply(),
  guide: () => guide.start(0, guide.mail),
};
/** 함께하기. 방장의 세상에서 놀고, 손님의 세상은 방장이 보내 준다. */
export const net = new Net();
net.onChange = () => net.role === "host" && front.refresh();
export function autosave(): void {
  const w = world.now;
  if (!now.playing || !w) return;
  now.since = 0;
  keep(autoOf(host.slot), { w: w.save(), slots: bag.slots, look: copyLook(look0), name: host.name, at: Date.now(), from: host.slot, guide: guide.done, mail: guide.mail });
}
addEventListener("pagehide", () => (autosave(), net.on && net.stop()));
document.addEventListener("visibilitychange", () => document.hidden && autosave());
export const front = new Menu(host), station = new Station(), shop = new Workshop(), store = new Store(), hint = new Hint(), book = new BookView(), calendar = new CalendarView(), guide = new Guide();
calendar.mail = () => guide.mail;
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
export const gear = new GearView({
  look: look0, fit: (q) => (now.fits.push(q), sound.lift(), net.on || tick()), shots: (l) => booth.ask(l),
  // 툴바에 없으면 지금 고른 칸과 바꾼다
  hold: (t) => { const i = bag.slots.indexOf(t); if (i >= ROW) [bag.slots[i], bag.slots[bag.at]] = [bag.slots[bag.at], bag.slots[i]]; bag.pick(i >= ROW || i < 0 ? bag.at : i); },
});
bag.onShow = (what) => {
  $("#towho").hidden = $("#tobook").hidden = $("#tocal").hidden = $("#togear").hidden = what !== "bag";
  if (what === "bag") return page("bag");
  if (shop.at === "hand") shop.show(null);
  $("#about").hidden = $("#grid").hidden = false, ($("#bagwho").hidden = true), book.show(false, null), calendar.show(false, null), gear.show(false, null), $("#togear").classList.remove("on"), $("#tocal").classList.remove("on"), $("#towho").classList.remove("on"), $("#tobook").classList.remove("on");
  $("#bagname").classList.add("on"), $("#tocraft").classList.remove("on");
};
controls.onCraft = () => (store.at || front.open || world.now?.me.down || !$("#letter").hidden || night || station.at || (shop.at && shop.at !== "hand") ? 0 : shop.at ? bag.show("") : (controls.drop(), page("craft")));
$("#tocraft").onclick = () => page("craft");
$("#towho").onclick = () => page("who");
$("#togear").onclick = () => page("gear");
$("#tobook").onclick = () => page("book");
$("#tocal").onclick = () => page("cal");
$("#bagname").onclick = () => bag.open === "bag" && page("bag");
/** 메인 화면: 뒤로 농장이 보인다. */
export function title(): void {
  homeView(true);
  net.on && net.stop();
  (now.playing = false), (myself.id = 1);
  const w = build();
  // 마을이나 방에 있다가 나왔어도 뒤로 농장이 보이게 한다
  (w.clock = 600), rest(w);
  host.slot = -1;
  Object.assign(look0, copyLook(PRESETS[0].look)), (host.name = PRESETS[0].name);
  front.go("title", false);
}
/** 풀을 계산과 같게 맞춘다. 사건으로 듣지 못한 때(늦게 들어온 손님, 밤사이)에 쓴다. */
export function settleGrass(w: World): void {
  growing.clear();
  farm.wild.forEach((_, n) => farm.grow(n, w.bodies[props.length + n].gone > 0 ? 0 : 1));
}
/** 이미 없어진 붙박이를 화면에서도 걷는다. */
export function settleScars(w: World): void {
  settleGrass(w);
  farm.fixed.forEach((_, n) => w.bodies[props.length + farm.wild.length + n].gone > 0 ? (scarOf(n).hide = true) : w.bodies[props.length + farm.wild.length + n].stump && (scarOf(n).cut = true));
}
/** 놀이에 들어간다. q가 있으면 이어서, 없으면 처음부터. */
function enter(i: number, q: Kept | null): void {
  const w = build(), p = w.me;
  (now.playing = true), (now.since = 0);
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
export function enterView(w: World): void {
  const p = w.me;
  rest(w);
  view.set(p.x, 0.7, p.z), (me.group.rotation.y = p.yaw);
  void dress();
  controls.drop();
}
controls.onBag = () => (store.at ? store.show(null) : front.open || (world.now?.me.down && !night && !bag.open) ? 0 : !$("#letter").hidden ? ($("#letter").hidden = true) : shop.at && shop.at !== "hand" ? shop.show(null) : station.at ? station.show(null) : night ? endNight() : (controls.drop(), bag.show(bag.open ? "" : "bag")));
/** 하던 것을 모두 내려놓는다: 연 창, 겨누던 것, 시키려던 일. 밤이 지나거나, 쓰러지거나, 다른 세상으로 갈 때. */
export function setDown(): void {
  now.lining = null;
  $("#letter").hidden = true;
  if (bag.open) bag.show("");
  if (station.at) station.show(null);
  if (shop.at) shop.show(null);
  if (store.at) store.show(null);
  controls.drop();
  (now.order = null), (now.making = null), (now.sales = []), (now.raising = null);
}
/** 밤사이 다녀간 야생동물 한 줄. */
const visitor = (g: Report): string => {
  const who = `${CREATURES[g.kind].name}${g.kind === "bear" ? "이" : "가"}`, lost = g.lost.map(([k, n]) => `${ITEM[k].name} ${n}포기`), more = [...(g.food ? [`먹을 것 ${g.food}개`] : [])];
  if (g.wall === "held") return `<p>밤사이 ${who} 고친 돌담을 들이받다가 돌아갔다. 돌담이 상했으니 돌로 손본다</p>`;
  const what = g.kind === "gorani" && lost.length ? `${lost.join(", ")}의 잎을 뜯어 먹었다` : lost.length || more.length ? `${[...lost, ...more].join(", ")}를 잃었다` : "잃은 것은 없다";
  return `<p>밤사이 ${who} 다녀갔다. ${what}${g.broke ? `. 울타리 ${g.broke}칸이 부서졌다` : ""}${g.wall === "fell" ? ". 고친 돌담이 무너졌다" : ""}</p>`;
};
/** 밤이 지나는 동안의 까만 막과, 아침에 보는 셈. */
export let night = false;
export function nightfall(e: Extract<World["events"][number], { type: "dawn" }>, merged: Item[] = []): void {
  const why = { sleep: "잘 잤다", late: "길에서 잠들었다", fell: "쓰러져 집으로 옮겨졌다" }[e.fallen?.includes(world.now!.self) ? "fell" : e.why], sum = e.sold.reduce((a, q) => a + q[2], 0);
  night = true;
  setDown();
  const line = (k: Item, n: string, g: string) => `<div>${icon(k)}<span>${ITEM[k].name} ${n}</span><b>${g}</b></div>`;
  $("#nightsum").innerHTML = `<h2>${dateName(e.day)}</h2><p>${why}</p>${e.sold.map(([k, n, g]) => line(k, `${n}개`, `${g}골드`)).join("")}${e.sold.length ? `<div class="sum"><span>모두</span><b>${sum}골드</b></div>` : ""}${e.lost ? `<div><span>잃은 돈</span><b>-${e.lost}골드</b></div>` : ""}${e.came.filter((q) => q[2] === world.now!.self).map(([k, n]) => line(k, "", `${n}개 도착`)).join("")}${e.hens ? [e.hens.came.length && `목장에서 온 동물: ${e.hens.came.join(", ")}`, e.hens.waits && `산 동물 ${e.hens.waits}마리가 자리가 없어 목장에서 기다린다. 닭장이나 외양간에 자리를 만들면 온다`, e.hens.hatched && `병아리 ${e.hens.hatched}마리가 깼다`, ...e.hens.broods.map((n) => `${n}가 계란을 품기 시작했다`), ...e.hens.expects.map((n) => `${n}가 새끼를 뱄다`), ...e.hens.births.map(([n, k]) => `${n}가 새끼 ${k}마리를 낳았다`)].filter(Boolean).map((t) => `<p>${t}</p>`).join("") : ""}${e.guest ? visitor(e.guest) : ""}${merged.map((k) => line(k, "아홉 포기가 큰 작물로 뭉쳤다", "")).join("")}`;
  $("#night").hidden = false;
  if (host.slot >= 0 && net.role !== "guest") host.save(host.slot);
}
export function endNight(): void {
  night = false;
  $("#night").hidden = true;
}
$("#night").onclick = endNight;
/** 멈춘 때: 가방을 열었거나 밤이 지나는 중. */
/** 세상이 멈추는가. 함께할 때는 멈추지 않는다. */
export const frozen = () => paused() && !net.on;
export const paused = () => !!bag.open || !$("#letter").hidden || night || front.open || !!station.at || !!shop.at || !!store.at;
