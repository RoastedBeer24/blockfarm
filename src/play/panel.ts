// 화면 위의 알림: 막대, 숫자, 할 수 있는 일, 스킬 칸, 우편함의 말풍선과 글.
import { SHEDS } from "../sim/shed";
import { CROPS, type Crop, ITEM, type Item, ALL } from "../sim/items";
import { photoLater, usePhotos, HUD, icon, type Icon } from "./ui";
import { shoot, type Pose } from "../render/icons";
import { maxStamina, maxHealth, MOST_STAT } from "../sim/growth";
import { BREEDS } from "../sim/weapons";
import { maxMana } from "../sim/spells";
import { Fx } from "./fx";
import { type Power, kinOf, left as leftOf, POWERS } from "../sim/species";
import { type Player, World, type Body } from "../sim/world";
import { type ArtId, setOf, artAt, ARTS } from "../sim/arts";
import * as THREE from "three";
import { isTile, laysOut } from "../sim/tiles";
import { perk } from "../sim/calling";
import { keyName, options } from "./options";
import { isTool } from "./bag";
import { spreads } from "../sim/manure";
import { sheet } from "./sheet";
import { DAY } from "../sim/stuff";
import { dateName, WEATHER } from "../sim/season";
import { HOT, skyOf, rangeOf } from "../sim/climate";
import { LETTER } from "./guide";
import { MAP } from "../maps";
import { sky, OWN, renderer, modelOf, $, world, bag, at, camera, me, keyOf, put, controls, ZONES, kg, weather, scene, view, now } from "./core";
import { options0, usual, ring, aiming, douse, ringMark, setting, pointAt, palm } from "./acts";
import { booth } from "./room";
import { book, calendar, setDown, station, shop, store, hint, gear, guide, front, night, paused } from "./flow";
import { muted } from "./happen";

/** 작물과 씨앗의 그림은 수백 가지라, 처음 보일 때 찍는다. */
const LATER = new Set<string>([...ALL.filter((k) => ITEM[k].furn), ...(Object.keys(CROPS) as Crop[]).flatMap((k) => [k, CROPS[k].seed]).filter((k) => !OWN.has(k) && !["carrot", "tomato", "cabbage", "sunflower", "apple"].includes(k))]);
const queue: string[] = [], asked = new Set<string>();
let shooting = false;
photoLater([...LATER], (n) => void (asked.has(n) || (asked.add(n), queue.push(n))));
/** 밀린 그림을 한 번에 몇 장씩 찍는다. */
function develop(): void {
  if (shooting || !queue.length) return;
  shooting = true;
  const list = Object.fromEntries(queue.splice(0, 8).map((k) => { const s = ITEM[k as Item].seed; return [k, s ? { model: "loot-seed", on: `loot-${s}`, yaw: 0.35, pitch: 0.35 } : ITEM[k as Item].furn ? { model: modelOf(k as Item) } : { model: `loot-${k}`, yaw: 0.35, pitch: 0.4 }]; }));
  void shoot(renderer, list).then(usePhotos, (err) => console.warn("아이콘", err)).then(() => (shooting = false));
}
/** 모델에서 찍을 아이콘. 물건은 떨어진 것과 같은 모델, 연장은 손에 드는 모델이다. */
export const PHOTOS: Record<string, Pose> = {
  ...Object.fromEntries(ALL.filter((k) => !LATER.has(k)).map((k) => [k, { model: modelOf(k) }])),
  sunflower: { model: "loot-sunflower", yaw: 0.25, pitch: 0.1 }, roast: { model: "loot-roast", yaw: 0.6, pitch: 0.5 }, kebab: { model: "loot-kebab", yaw: 0.6, pitch: 0.15 }, kebabMush: { model: "loot-kebabMush", yaw: 0.6, pitch: 0.15 }, kebabFruit: { model: "loot-kebabFruit", yaw: 0.6, pitch: 0.15 }, stick: { model: "loot-stick", yaw: 0.4, pitch: 0.6 }, firewood: { model: "loot-firewood", yaw: 0.5, pitch: 0.4 }, carrot: { model: "loot-carrot", pitch: 0.25 },
  sword: { model: "held-sword", long: true }, axe: { model: "held-axe", long: true }, greataxe: { model: "held-greataxe", long: true }, mace: { model: "held-mace", long: true }, ...Object.fromEntries(["wand", "oak", "seal", "orb", "harp"].map((k) => [k, { model: `held-${k}`, long: true }])), tome: { model: "held-tome", yaw: 1.57, pitch: 0 }, dagger: { model: "held-dagger", long: true }, rapier: { model: "held-rapier", long: true }, staff: { model: "held-staff", long: true }, bow: { model: "held-bow", long: true }, arrow: { model: "loot-arrow", yaw: 0.5, pitch: 0.7 }, pick: { model: "held-pick", long: true }, sickle: { model: "held-sickle", long: true }, hoe: { model: "held-hoe", long: true }, can: { model: "can", yaw: 2.2, pitch: 0.35 },
};

// ---- 화면 위: 막대, 피해 숫자
const numbers: { el: HTMLElement; x: number; y: number; z: number; t: number }[] = [];
export function number(x: number, z: number, text: string, cls: string, y = 0): void {
  const el = document.createElement("b");
  el.className = `num ${cls}`;
  el.textContent = text;
  $("#nums").append(el);
  numbers.push({ el, x: x + (numbers.length % 3 - 1) * 0.16, y: y + 1.75, z, t: 0 });
}
export function hud(dt: number, stamina: number, tired: boolean, health: number): void {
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

// ---- 알림과 할 수 있는 일
export function say(text: string, time = 2.4): void {
  if (muted) return;
  $("#say").textContent = text;
  now.fade = time;
}
export let mark: Parameters<Fx["aim"]>[0][number] | null = null;
let forceShown: Power | undefined | null = null;
const skillKeys = [...document.querySelectorAll<HTMLElement>("#skills button")];
const press = (el: Element, on: boolean) => el.classList.toggle("aim", on);
skillKeys.forEach((b) => b.insertAdjacentHTML("afterbegin", "<i></i>"));
/** 지금 손에 든 장비에 끼운 스킬. 다른 것을 고르고 있으면 없다. */
export const armed = (p: Player): (ArtId | "")[] => (p.weapon.arm && bag.now === p.weapon.arm ? setOf(p) : []);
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
export function offer(w: World): void {
  const p = w.me, held = p.hold >= 0 ? w.bodies[p.hold] : null, out = !!p.down || !!p.bed, hot = p.blade.hot, act = keyOf("act"), o = held || out ? null : options0(w), best = o && usual(o);
  let html = "";
  const full = (held?.fill?.kg ?? 0) > 0.5, lift = keyOf("grab"), able = !held && !out && !p.tow && ring.hidden && !p.air && (p.act === "none" || p.act === "heat") ? w.nearest(p) : null, how = able ? w.grasp(p, able) : "", grabs = how ? able : null, verb = able && isTile(able) ? "뽑아서 가방에" : how === "haul" ? "끌기" : how === "pull" ? "뽑아 들기" : "들기";
  if (aiming && held) html = aiming.pour ? `${icon("pour")}떼면 붓는다` : `${icon("throw")}떼면 던진다 <b>${aiming.far.toFixed(1)}칸</b> (${w.castFar(p, held).toFixed(0)}칸까지)`;
  else if (held && douse(w)) html = `<b>${act}</b>${icon("pour")}톡 눌러 몸의 불 끄기`;
  else if (held) html = `${w.canDraw(p) ? `<b>${act}</b>${icon("draw")}톡 눌러 뜨기` : w.packable(held) === "" ? `<b>${act}</b>${icon("stow")}톡 눌러 가방에 넣기` : ""}${full ? `<b>${act}</b>${icon("pour")}누른 채 끌어 붓기` : ""}<b>${lift}</b>${icon("put")}톡 눌러 놓기${held.fixed ? "" : `${icon("throw")}누른 채 끌어 던지기`}${held.mass > 1 && !full ? `<b>${keyName(options.bind.use[0])}</b>${icon("shove")}내려치기` : ""}`;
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
  const here = ZONES.find((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1)?.name ?? "";
  if (here !== now.zone && (now.zone = here)) say(here);
  const chips = [(p.ward ?? 0) > 0 && `<b>${icon("ward")}${Math.ceil(p.ward!)}</b>`, hot > 0 && `<b>${icon("hot")}${Math.ceil(hot)}</b>`, p.state.burn > 0 && `<b>${icon("burn")}불탐</b>`, p.state.wet > 0 && `<b>${icon("wet")}${Math.ceil(p.state.wet)}</b>`, p.blade.burn > 0 && `<b>${icon("flame")}${Math.ceil(p.blade.burn)}</b>`, (p.blade.oil ?? 0) > 0 && `<b>${icon("coat")}${Math.ceil(p.blade.oil!)}</b>`, (p.state.ice ?? 0) > 0 && `<b>${icon("ice")}</b>`, p.cold >= 0.5 && `<b>${icon("ice")}추움</b>`, p.sweat && `<b>${icon("sun")}더움</b>`, (p.state.oil ?? 0) > 0 && `<b>${icon("tar")}${Math.ceil(p.state.oil!)}</b>`].filter(Boolean).join("");
  put($("#chips"), chips);
  // 앞의 것 위에 할 일을 띄운다
  const f = !held && o && !aiming && ring.hidden && !p.air && (p.act === "none" || p.act === "heat") && best && (best.ok || best.deed === "sleep" || best.deed === "rebuild" || best.deed === "water" || best.deed === "plant" || best.deed === "harvest" || best.deed === "adopt" || best.deed === "collect" || best.deed === "feed" || best.deed === "milk" || best.deed === "shear" || best.deed === "tank") ? best : null, spotted = f && w.offers(p, undefined, ringMark);
  $("#focus").hidden = !f;
  mark = null;
  if (f && spotted) {
    const b = spotted.target, q = spotted.place, fx0 = q?.x ?? b?.x ?? p.x, fz0 = q?.z ?? b?.z ?? p.z, high = q ? (q.kind === "gap" ? 1.1 : q.kind === "seat" || q.kind === "nest" || q.kind === "feeder" || q.kind === "tank" ? 0.9 : q.kind === "muck" ? 0.4 : q.kind === "furn" ? q.tall! : 2) : b ? Math.min(2.2, b.gone > 0 ? 0.3 : b.h * (b.grown && b.grown < 1 ? b.grown : 1)) : 0.4;
    put($("#focus"), `<b>${keyOf("act")}</b>${icon(f.deed)}${f.name}${f.note ? `<small>${f.note}</small>` : ""}${b && b === grabs ? `<b class="also">${lift}</b>${icon("lift")}${verb}` : q?.piece && f.deed !== "unset" ? `<b class="also">${lift}</b>${icon("unset")}옮기기` : ""}`);
    $("#focus").classList.toggle("no", !f.ok);
    pin($("#focus"), fx0, (q ? 0 : b?.y ?? 0) + high + 0.35, fz0);
    if (b && b.r < 1) mark = { x: b.x, y: b.y, z: b.z, r: Math.max(0.34, b.r + 0.12), kind: "good" };
  }
  // 들 수 있는 것이 상호작용할 것과 다르면 그 위에 따로 띄운다
  const apart = grabs && !(f && spotted?.target === grabs) ? grabs : null;
  $("#grabtag").hidden = !apart;
  if (apart) {
    // 위에 얹힌 것의 무게까지 들어야 한다
    const load = w.topload(apart), all = w.heft(apart) + load;
    put($("#grabtag"), `<b>${lift}</b>${icon("lift")}${verb}<small>${kg(all)}${load ? " (얹힌 것까지)" : ""}${how === "haul" ? (all > MOST_STAT * 4 ? ", 혼자서는 들 수 없다" : `, 근력 ${Math.ceil(all / 4)}부터 들 수 있다`) : ""}</small>`);
    pin($("#grabtag"), apart.x, apart.y + Math.min(2.2, apart.h) + 0.3, apart.z, f ? $("#focus") : null);
    mark ??= { x: apart.x, y: apart.y, z: apart.z, r: apart.r + 0.12, kind: "good" };
  }
  const put1 = held ? null : setting();
  const laying = !held && bag.now && !isTool(bag.now) && laysOut(bag.now) && (bag.now !== "straw" || (!!pointAt && !!w.plotAt(...pointAt))) ? bag.now : null;
  if (laying && !html && p.act === "none") put($("#offer"), ITEM[laying].tile! in SHEDS ? `<b>${keyName(options.bind.use[0])}</b>${icon("lay")}${ITEM[laying].name} 세우기 <b>${keyOf("skill3")}</b>돌리기` : `<b>${keyName(options.bind.use[0])}</b>${icon("lay")}누른 채 끌면 ${ITEM[laying].floor || spreads(laying) ? "넓게" : "한 줄로"} 놓인다 <small>${p.bag[laying]}개 남음</small>${ITEM[laying].tile === "gate" ? `<b>${keyOf("skill3")}</b>돌리기` : ""}`), ($("#offer").hidden = !ring.hidden);
  const small = !held && !put1 && !able && !laying ? palm(w) : null;
  if (small && !html && p.act === "none" && !ITEM[small].seed) put($("#offer"), `<b>${lift}</b>${icon("lift")}${ITEM[small].name} 쥐기`), ($("#offer").hidden = !ring.hidden);
  if (put1 && !html && p.act === "none") put($("#offer"), `${able || !w.handy(p, put1) ? "" : `<b>${lift}</b>${icon("lift")}꺼내 들기`}${ITEM[put1].furn ? `<b>${keyName(options.bind.use[0])}</b>${icon("place")}놓기` : ""}${ITEM[put1].furn?.kind === "wall" ? "" : `<b>${keyOf("skill3")}</b>돌리기`}`), ($("#offer").hidden = !ring.hidden);
  bag.draw(w), book.draw(w), calendar.draw(w), develop();
  // 쓰러졌거나 누워 있으면 할 수 있는 일이 없다. 시계와 창은 그대로 흐른다
  if (out) { mark = null; for (const q of ["#offer", "#focus", "#grabtag"]) $(q).hidden = true; }
  if (!!w.me.down !== now.wasDown && (now.wasDown = !!w.me.down)) setDown();
  station.draw(w);
  store.draw(w);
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
  $("#dial").style.background = `#${sky.out.getHexString()}`;
}
/** 지금 하늘의 모습. 비가 그친 뒤면 맑음이다. 밤낮은 시계의 그림이 따로 알려 준다. */
const skyNow = (w: World) => { const k = w.today().kind; return w.force(k) > 0 || k === "wind" || k === "heat" ? k : "sun"; };
/** 우편이 와 있으면 우편함 위에 말풍선을 띄운다. 날마다 아침에 내일 날씨가 오고, 첫날에는 편지도 있다. 읽으면 사라진다. */
let popped = 0;
export function mailTag(w: World, dt: number): void {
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
export function peruse(w: World, b: Body | null): void {
  const mail = b?.fix?.name === "mailbox" || b?.kind === "mailbox", letter = mail && (!guide.mail || performance.now() < reread);
  say(told(w, b) + (mail && !letter ? ". 한 번 더 열면 편지를 다시 읽는다" : ""), 6);
  if (!mail) return;
  (guide.mail = w.day), guide.did(1), (reread = letter ? 0 : performance.now() + 6000);
  if (letter && !front.open && !night) controls.drop(), ($("#letter .win").innerHTML = `${LETTER.map((t) => `<p>${t}</p>`).join("")}<button>접어 둔다</button>`), ($("#letter").hidden = false), $("#letter button").focus();
}
/** 팻말과 우편함에 적힌 글. 우편함에는 내일 날씨가 와 있다. */
function told(w: World, b: Body | null): string {
  if (b?.fix?.name !== "mailbox" && b?.kind !== "mailbox") return MAP.sign;
  const q = w.forced ? { kind: w.forced, from: 0, to: 1600 } : skyOf(w.luck, w.day + 1), when = q.kind === "sun" || q.kind === "wind" || q.kind === "heat" ? "" : q.from > 0 ? "오후부터 " : q.to < 1500 ? "오전에 " : "하루 종일 ";
  const [lo, hi] = rangeOf(w.luck, w.day + 1, q.kind);
  return `내일 날씨: ${when}${WEATHER[q.kind]}, ${lo}도에서 ${hi}도`;
}
