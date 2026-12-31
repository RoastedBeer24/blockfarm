// 하기: 가리킨 것과 고르는 판, 살피기, 누른 것을 입력으로 옮기기(read).
import { addressed } from "./townsfolk";
import { ADULT, COST, type Herd, isHerd, petName, RIPE, WEAN } from "../sim/stock";
import { GROWN, HATCH, PRICE, YOUNG } from "../sim/poultry";
import { isShed, SHEDS } from "../sim/shed";
import { fair, familyOf, speciesOf } from "../sim/creatures";
import { type Deed, type Place, type Body, type Input, World, isBrush, level, yawOf, IDLE, RULES } from "../sim/world";
import type { Grip } from "./input";
import { type Fit, artAt } from "../sim/arts";
import { type Stat, maxHealth } from "../sim/growth";
import { type Item, isCrop, ITEM, CROPS, type Crop } from "../sim/items";
import { LIQUIDS } from "../sim/stuff";
import { isTile, tileItem, laysOut, HAND } from "../sim/tiles";
import { FIXED, high } from "../render/farm";
import { packOf } from "../sim/craft";
import { JOBS, isItem } from "../sim/jobs";
import { stepOf, RICH } from "../sim/manure";
import { ripeOn } from "./calendar";
import { ABOUT } from "../sim/matter";
import { held as storedKinds } from "../sim/chest";
import { about, HUD, DONUT, donut, icon } from "./ui";
import { fed } from "../sim/crops";
import { isPipe } from "../sim/channel";
import * as THREE from "three";
import { RISE } from "../sim/shape";
import { perk } from "../sim/calling";
import { isTool, WIELD } from "./bag";
import { aloft } from "../sim/fowl";
import { TOOLS } from "../sim/weapons";
import { kinOf } from "../sim/species";
import { SHOPS } from "../sim/market";
import { NOTES } from "../village";
import { RANCH_NOTES } from "../ranch";
import { landAt } from "../lands";
import { EVERYONE, ROOM_NOTES } from "../rooms";
import { controls, world, sound, NAMES, kg, keyOf, withEul, withRo, withWa, ray, $, camera, view, plainText, ground, put, at, bag, toWorld, POND, now } from "./core";
import { say, peruse } from "./panel";
import { paused, host, station, shop, store } from "./flow";

controls.onTurn = (by) => {
  // 겹쳐 있을 때 휠로 대상을 바꾼다
  const all = world.now!.targets(world.now!.me), i = Math.max(0, all.findIndex((q) => q.key === ringMark));
  if (all.length > 1) (ringMark = all[(i + by + all.length) % all.length].key), sound.lift();
};

// ---- 상호작용: 누른 채 끌어 고른다. 톡 누르면 지금 가장 알맞은 것을 한다
interface Option { deed: Deed; name: string; note: string; ok: boolean; target: Body | null }
/** 이만큼 누르고 있으면 고르는 판이 뜬다. 끌지 않고 이 안에 떼면 톡 누른 것이다. */
const TAP = 0.17, QUICK = 0.36, PULL = 26;
const tapped = (g: Grip) => g.held < QUICK && Math.hypot(g.dx, g.dy) < 14;
export let usedLast = false;
/** 창에서 고른 일. 고르는 판에서 휠로 고른 대상. 마우스가 가리킨 땅과 방향. */
export let ringMark: string | null = null, pointAt: [number, number] | null = null, aimYaw: number | null = null, aimFar: number | null = null, aimFoe: number | null = null;
/** 겨눈 자리: 방향과 거리. */
export let aiming: { yaw: number; far: number; pour: boolean; foe: number | null } | null = null;
const EMPTY = { soil: "빈 밭", paddy: "빈 논", shore: "빈 물가 밭", log: "빈 버섯 재배목", tree: "빈 나무 자리", pot: "빈 화분" } as const;
function nameOf(b: Body): string {
  if (b.stump) return b.burnt ? "불탄 그루터기" : "나무 그루터기";
  if (b.burnt) return "불탄 나무";
  if (b.life?.soak && b.life.full > 0.15) return `${LIQUIDS[b.life.soak].into.name} 슬라임`;
  if (b.kind === "jar") return b.fill!.kg > 0.5 ? `${LIQUIDS[b.fill!.liquid].name} 항아리` : "항아리";
  if (b.fill) return b.kind === "pail" ? `${b.fill.kg > 0.5 ? LIQUIDS[b.fill.liquid].name + " 든 " : "빈 "}양동이` : b.fill.kg > 0.5 ? `${LIQUIDS[b.fill.liquid].name}통` : "빈 통";
  if (b.fix && isCrop(b.fix.name)) return b.gone > 0 ? EMPTY[b.bed ?? "soil"] : ITEM[CROPS[b.fix.name].item].name;
  if (isTile(b)) return ITEM[tileItem(b)].name;
  return b.fix ? FIXED[b.fix.name].name : b.kind === "bit" ? ITEM[b.form as Item].name : b.kind === "giant" ? `큰 ${ITEM[b.form as Item].name}` : b.wood ? ITEM[packOf(b)!].name : NAMES[b.kind];
}
/** 지금 고른 대상으로 할 수 있는 일. 맨 위에서 시계 방향으로 놓인다. */
export function options0(w: World): Option[] {
  const { list, target, place: q } = w.offers(w.me, undefined, ringMark);
  return list.map((o) => {
    const b = o.target, name = o.deed === "adopt" ? `${sexed(b!)} 데려오기 (${isHerd(b!.kind) ? COST[b!.kind][b!.life!.male ? 1 : 0] : b!.life!.male ? PRICE.cock : PRICE.hen}골드)` : o.deed === "pet" ? `${petName(b!)} 쓰다듬기` : o.deed === "travel" ? (q!.way === "in" ? (q!.name === "집" ? "집에 들어가기" : `${q!.name}에 들어가기`) : q!.way === "out" ? "밖으로 나가기" : `${withRo(q!.name!)} 가기`) : o.deed === "shop" ? `${SHOPS[q!.shop!].name} 물건 보기` : o.deed === "talk" ? `${withWa(q!.name!)} 이야기하기` : o.deed === "look" ? `${q?.name} 살펴보기` : o.deed === "unset" ? `${q?.name} 옮기기` : o.deed === "swing" ? (b?.fix?.name === "sluice" ? (b.open ? "마개 닫기" : "마개 열기") : b?.open ? "문 닫기" : "문 열기") : o.deed === "chop" && b?.mat !== "tree" ? "부수기" : o.deed === "chop" && b?.stump ? "그루터기 제거" : o.deed === "light" && b && b.state.burn > 0 ? "횃불에 불 옮기기" : o.deed === "water" && b && !(b.fix && isCrop(b.fix.name)) ? (b.fill ? "물 붓기" : "물 뿌리기") : JOBS[o.deed].name;
    return { deed: o.deed, name, note: o.ok ? "" : o.note, ok: o.ok, target: b ?? target };
  });
}
/** 물을 줄 날이 며칠 남았는가. 거름까지 셈한다. */
function daysLeft(b: Body): number {
  const c = CROPS[b.fix!.name as Crop];
  let g = b.grown ?? 1, n = 0;
  while (g < 1 - 1e-6 && n < 99) (g += stepOf(c, g, b.rich)), n++;
  return n;
}
/** 철이 아니라 쉬는 과일나무. */
const w0 = (): World => world.now!;
const resting = (b: Body): string => { const d = ripeOn(w0(), b); return d ? `지금은 철이 아니다. 물을 주면 ${d - w0().day}일 뒤에 열린다` : "지금은 철이 아니다"; };
/** 암수를 붙인 이름. */
const sexed = (b: Body): string => { const m = b.life!.male; return b.kind === "goat" ? (m ? "숫염소" : "암염소") : b.kind === "sheep" ? (m ? "숫양" : "암양") : m ? "수탉" : "암탉"; };
/** 기르는 염소와 양: 이름, 나이, 오늘의 형편, 젖과 털. */
function stockNote(b: Body): string[] {
  const w = w0(), h = b.life!.stock!, age = w.oldOf(b), kind = b.kind as Herd, mum = h.mum === undefined ? undefined : w.bodies[h.mum].life?.stock, left = RIPE[kind] - h.grown, gives = age >= ADULT && (kind === "sheep" || !b.life!.male), what = kind === "goat" ? "젖" : "털";
  return [h.name, `${sexed(b)}. ${age < WEAN ? `젖먹이. ${WEAN - age}일 뒤 젖을 뗀다` : age < ADULT ? `${ADULT - age}일 뒤 다 자란다` : "다 자랐다"}`,
    ...(mum ? [`${mum.name}의 새끼`] : []), ...(h.due !== undefined ? [`새끼를 배고 있다. ${Math.max(1, h.due - w.day)}일 뒤에 낳는다`] : []),
    `${h.fed || h.out > 90 ? "배가 부르고" : "배가 고프고"} ${h.drunk ? "물도 마셨다" : "아직 물을 마시지 않았다"}`,
    ...(gives ? [left <= 0 ? `${what}이 다 찼다` : `잘 먹고 마시면 ${left}일 뒤 ${what}이 찬다`] : []), ...(w.barnOf(h) ? [] : ["돌아갈 외양간이 없다"]), h.love >= 8 ? "사람을 아주 잘 따른다" : h.love >= 3 ? "사람을 알아본다" : "아직 낯을 가린다"];
}
/** 기르는 닭: 이름, 암수와 나이, 오늘의 형편. */
function henNote(b: Body): string[] {
  const w = w0(), h = b.life!.hen!, age = w.ageOf(b), i = w.broodAt(b), s = w.coopOf(h), mum = h.mum === undefined ? undefined : w.bodies[h.mum].life?.hen;
  return [h.name, age < YOUNG ? `병아리. ${YOUNG - age}일 뒤 중닭이 된다` : `${b.life!.male ? "수탉" : "암탉"}. ${age < GROWN ? `${GROWN - age}일 뒤 다 자란다` : "다 자랐다"}`,
    ...(mum ? [`${mum.name}의 새끼`] : []), ...(i >= 0 && s ? [`계란 ${s.nests![i].eggs.length}개를 품고 있다. ${Math.max(1, HATCH - (w.day - s.nests![i].since!))}일 뒤 아침에 깬다`] : []),
    h.fed || h.out > 90 ? "배가 부르다" : "아직 배가 고프다", ...(s ? [] : ["돌아갈 닭장이 없다"]), h.love >= 8 ? "사람을 아주 잘 따른다" : h.love >= 3 ? "사람을 알아본다" : "아직 낯을 가린다"];
}
/** 살펴본 것을 말로 옮긴다: 첫 줄은 이름, 나머지는 알아본 것. */
function describe(b: Body): string[] {
  const s = b.state, out = [`${nameOf(b)}${b.fixed ? "" : ` ${kg(b.mass)}`}`];
  if (b.life?.soak && b.life.full > 0.15) out.push(LIQUIDS[b.life.soak].into.about);
  else if (b.life?.hen) out.splice(0, 9, ...henNote(b));
  else if (b.life?.stock) out.splice(0, 9, ...stockNote(b));
  else if (b.life) out.push(speciesOf(b).about, `${familyOf(b).name}. ${familyOf(b).about}`), b.life.mood === "down" && out.push("쓰러져 쉬고 있다. 조금 있으면 일어난다");
  else out.push(ABOUT[b.mat]);
  if (b.gem) out[1] = b.gem === "spark" ? "치면 번개가 튄다. 물을 타고 번지니 젖은 몸으로 가까이 서면 위험하다" : "치면 냉기가 퍼져 불을 끄고 물을 얼린다";
  if (b.store) out.push(storedKinds(b) ? `${storedKinds(b)}가지가 들어 있다` : "비어 있다");
  if ((s.ice ?? 0) > 0) out.push("얼어 있다. 타격에 약하다");
  if (b.fill?.liquid === "oil" && b.fill.kg > 1) out.push("불이 붙으면 터진다");
  if (b.kind === "campfire" || b.kind === "torch") out[1] = s.burn > 0 ? `${about(s.burn)}쯤 더 탄다` : (b.fuel ?? 0) > 0 ? `꺼져 있다. 부싯돌이나 다른 불로 붙인다. ${Math.max(1, Math.round(b.fuel! / 60))}분쯤 탄다` : "땔감이 다 탔다";
  else if (s.burn > 0) out.push("타고 있다");
  if (s.wet > 0 && !b.life) out.push("젖어 있어 불이 붙지 않는다");
  if ((s.oil ?? 0) > 0 && !b.life) out.push("기름이 묻어 불이 쉽게 붙는다");
  if (b.dead) out.push("시들었다. 낫으로 치운다");
  else if (b.fix && isCrop(b.fix.name) && (b.grown ?? 1) < 1) out.push(!w0().grows(b.fix.name) && b.bed !== "pot" ? resting(b) : fed(b.bed) ? `${daysLeft(b)}일 더 자라야 한다` : `물 준 날로 ${daysLeft(b)}일 더 자라야 한다. 땅이 ${b.moist ? "젖어 있다" : "말라 있다"}`);
  const tool = b.mat === "tree" ? "도끼" : b.mat === "stone" && !b.gem ? "곡괭이" : b.fix && isBrush(b.fix.name) ? "낫" : "";
  if (b.stump) out[1] = b.burnt ? "숯이 된 그루터기. 제거하면 숯이 조금 나온다" : "그대로 두면 다시 자란다. 제거하면 자리가 빈다";
  else if (b.burnt) out[1] = "다 타서 숯이 되었다. 베면 숯이 나온다";
  if (b.rich) out.push(RICH[b.rich]);
  if (b.brew) { const q = world.now!.binOf(b); out.push(!q.all ? "비어 있다" : [q.done ? `다 된 퇴비 ${q.done}개` : "", q.all > q.done ? `${q.all - q.done}개가 퇴비가 되는 중이다. ${q.next}일 뒤에 나온다` : ""].filter(Boolean).join(". ")); }
  if (isPipe(b)) out.push(b.fill!.kg > 0.05 ? `${LIQUIDS[b.fill!.liquid].name} ${b.fill!.kg.toFixed(1)}kg` : "비어 있다");
  if (isShed(b)) {
    // 안에 남은 먹이와 물, 계란
    const eggs = b.nests?.reduce((a, n) => a + n.eggs.length, 0) ?? 0;
    out.push(`${b.nests ? "모이" : "건초"} ${b.feed ?? 0}개${b.nests ? `, 계란 ${eggs}개` : `, 물 ${Math.round(b.water ?? 0)}kg${b.frozen ? " (얼어 있다)" : ""}${b.dung ? `, 헌 짚 ${b.dung}개` : ""}`}`);
  }
  if (isShed(b)) out.push("문으로 걸어 들어간다. 안이 비어 있으면 거두어 옮길 수 있다");
  else if (isTile(b)) out.push(`${keyOf("grab")} 키로 뽑아서 가방에 넣는다`);
  else if (tool) out.push(`${withEul(tool)} 들면 이어서 ${b.mat === "tree" ? "벨" : b.mat === "stone" ? "캘" : "베어 낼"} 수 있다`);
  if (b.hp < 1e6 && b.left < b.hp * 0.6 && !b.life) out.push("금이 갔다");
  return out;
}
/** 집중해서 가리킨 것. 표시할 자리와 말. */
export let focused: { x: number; y: number; z: number; r: number } | null = null;
const seg = new THREE.Vector3(), foot = new THREE.Vector3();
/** 눈에서 뻗은 줄이 세워 둔 기둥(x, z, 밑 y, 키 h)에 얼마나 가까이 지나는가. [떨어진 거리, 눈에서의 거리]. */
function past(x: number, z: number, y: number, h: number): [number, number] {
  const o = ray.ray.origin, d = ray.ray.direction;
  foot.set(x, y, z), seg.set(x, y + h, z);
  const near = new THREE.Vector3(), on = new THREE.Vector3(), gap = Math.sqrt(ray.ray.distanceSqToSegment(foot, seg, near, on));
  return [gap, near.sub(o).dot(d)];
}
/** 집중: 누르고 있는 동안 마우스를 올린 것이 무엇인지 그 곁에 띄운다. */
export function focus(w: World): void {
  const tip = $("#tip"), at0 = controls.focusing && !paused() ? controls.mouse : null;
  document.body.classList.toggle("focusing", controls.focusing && !paused());
  focused = null;
  tip.hidden = true;
  if (!at0) return;
  ray.setFromCamera(new THREE.Vector2((at0.x / innerWidth) * 2 - 1, 1 - (at0.y / innerHeight) * 2), camera);
  type Sight = { d: number; b: Body | null; lines: string[]; spot: { x: number; y: number; z: number; r: number } };
  let best = null as Sight | null;
  const see = (x: number, z: number, y: number, h: number, r: number, b: Body | null, lines: () => string[]) => {
    const [gap, d] = past(x, z, y, h);
    if (gap < r && (!best || d < best.d)) best = { d, b, lines: lines(), spot: { x, y, z, r: Math.min(2.2, Math.max(0.34, r + 0.1)) } };
  };
  const p = w.me, far = (x: number, z: number) => Math.hypot(x - view.x, z - view.z) > 15;
  for (const b of w.bodies) {
    if (b.kind === "grass" || far(b.x, b.z) || (b.gone > 0 && !w.plots.includes(b)) || b.by) continue;
    const plot = !!b.fix && isCrop(b.fix.name), tree = b.mat === "tree";
    see(b.x, b.z, b.y, plot && b.gone > 0 ? 0.05 : tree ? 3.4 : b.h * (plot ? 0.4 + 0.6 * (b.grown ?? 1) : 1), plot ? 0.45 : tree ? 0.8 : b.r + 0.1, b, () => (plot && b.gone > 0 ? [EMPTY[b.bed ?? "soil"], ...(fed(b.bed) ? ["물을 주지 않아도 된다"] : [b.moist ? "젖어 있다" : "말라 있다"]), ...(b.rich ? [RICH[b.rich]] : []), "씨앗을 들고 가리키면 심는다"] : describe(b)));
  }
  for (const l of w.loot) if (l.t < 1e8 && !far(l.x, l.z)) see(l.x, l.z, l.y, 0.4, 0.35, null, () => [ITEM[l.kind].name, ITEM[l.kind].about, "가까이 가면 줍는다"]);
  for (const q of w.places) if (q.name && q.kind !== "well" && q.kind !== "seat" && !far(q.x, q.z)) see(q.x, q.z, 0, q.kind === "folk" ? 1.6 : 1.8, q.kind === "folk" ? 0.4 : 0.8, null, () => (q.kind === "folk" ? [q.name!, q.shop ? `${SHOPS[q.shop].name} 주인` : `${landAt(q.x)?.name ?? "마을"} 사람`] : q.kind === "road" ? (q.way === "in" ? [q.name!, "문을 열고 들어간다"] : q.way ? ["문", "밖으로 나간다"] : [`${withRo(q.name!)} 가는 길`, "문을 열고 나간다"]) : q.kind === "door" ? ["침대", "누우면 다음 날 아침이 된다"] : [q.name!, ROOM_NOTES[q.id!]?.[1] ?? "살펴볼 수 있다"]));
  w.gaps.forEach((g, k) => see(g.x + g.dx * 1.3, g.z + g.dz * 1.3, 0, 1, 1, null, () => { const n = w.mendCost(k); return ["농장의 돌담", w.wallLeft(k) <= 0 ? `무너져 있어 야생동물이 넘어온다. 돌 ${n}개로 고친다` : n ? `들이받혀 상했다. 돌 ${n}개로 손본다` : "고쳐서 튼튼하다. 멧돼지와 곰이 들이받으면 상한다"]; }));
  for (const q of w.places) if (q.kind === "well") see(q.x, q.z, 0, 1.6, q.r + 0.1, null, () => [q.name ?? "우물", "물뿌리개를 채우고, 그릇으로 뜨고, 씻을 수 있다"]);
  see(p.x, p.z, p.y, 1.7, 0.4, null, () => [plainText(host.name) || "나", `체력 ${Math.ceil(p.health)}/${maxHealth(p)}`, ...(p.hold >= 0 ? [`${withEul(nameOf(w.bodies[p.hold]))} 들고 있다`] : []), ...(p.state.wet > 0 ? ["젖어 있다"] : []), ...(w.seasons ? [`서 있는 곳은 ${Math.round(p.feels)}도${p.cold >= 0.5 ? ". 몸이 얼어 스태미나가 느리게 찬다" : p.sweat ? ". 더워서 스태미나가 느리게 찬다" : p.snug > 0 ? ". 몸이 따뜻하다" : ""}`] : []), ...((p.state.oil ?? 0) > 0 ? ["기름이 묻었다"] : [])]);
  if (!best) {
    // 아무것도 없으면 바닥의 액체를 본다
    const up = ground(at0.x, at0.y, RISE)?.clone(), top = !!up && w.walls.land(up.x, up.z) > 0, g = top ? up! : ground(at0.x, at0.y, 0), q = g && w.puddles.find((k) => level(k, top ? RISE : 0) && Math.hypot(k.x - g.x, k.z - g.z) < k.r);
    if (q) {
      const oil = q.liquid === "oil", name = oil ? "기름" : (q.ice ?? 0) > 0 ? "얼음" : "물";
      best = { d: 0, b: null, lines: [q.pond ? "연못" : q.spring ? `${name} 샘` : `고인 ${name}`, (q.burn ?? 0) > 0 ? "불타고 있다" : oil ? "미끄럽고 불이 잘 붙는다. 물과 섞이지 않는다" : (q.ice ?? 0) > 0 ? "물이 얼었다" : "불을 끄고 번개를 옮긴다", q.spring ? "마르지 않는다" : oil ? `${about(q.t)}쯤 뒤에 땅에 스민다` : w.fate(q)], spot: { x: g!.x, y: q.y ?? 0, z: g!.z, r: 0.3 } };
    }
  }
  if (!best) return;
  const { lines, spot: s0 } = best;
  focused = s0;
  put(tip, `<b>${lines[0]}</b>${lines.slice(1).map((t) => `<div>${t}</div>`).join("")}`);
  tip.hidden = false;
  const W0 = tip.offsetWidth * HUD.k, H0 = tip.offsetHeight * HUD.k;
  tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - W0 - 8, at0.x + 20))}px, ${Math.max(8, Math.min(innerHeight - H0 - 8, at0.y + 18))}px) scale(${HUD.k})`;
}
/** 판의 가운데: 대상을 둘러싸 구멍으로 보이게 한다. 화면 밖으로는 나가지 않는다. */
function ringAt(w: World): [number, number] {
  const p = w.me, f = w.offers(p, undefined, ringMark), q = f.spot && f.spot.r < 1.5 ? f.spot : { x: p.x, z: p.z }, m = (DONUT.size + 6) * HUD.k, fit = (v: number, max: number) => (max < m * 2 ? max / 2 : Math.max(m, Math.min(max - m, v)));
  at.set(q.x, (f.target?.y ?? 0) + Math.min(0.5, (f.target?.h ?? 1) / 2), q.z).project(camera);
  return [fit(((at.x + 1) / 2) * innerWidth, innerWidth), fit(((1 - at.y) / 2) * innerHeight, innerHeight)];
}
/** 가리킨 조각. 거의 움직이지 않았으면 아직 고르지 않은 것이다. */
function chosen(w: World, o: Option[], g: Grip): Option | null {
  const [cx, cy] = ringAt(w), x = g.x + g.dx - cx, y = g.y + g.dy - cy;
  if (Math.hypot(g.dx, g.dy) < 10 || Math.hypot(x, y) < PULL) return null;
  const step = (Math.PI * 2) / o.length;
  return o[Math.floor(((Math.atan2(x, -y) + Math.PI * 2 + step / 2) % (Math.PI * 2)) / step) % o.length];
}
/** 톡 눌렀을 때 하는 일. */
export const usual = (o: Option[]): Option | null => o.find((q) => q.ok && q.deed !== "stoke") ?? o[0] ?? null;
/** 끼얹을 수 있는 거리. */
const SPLASH = 2.4;
/** 마우스가 가리킨 생물. 화면에 보이는 몸의 크기로 고른다. 하늘의 새도 고를 수 있다. */
function creatureAt(w: World, x: number, y: number): Body | null {
  // 까마귀처럼 작고 빠른 것도 둘레 26픽셀(날고 있으면 52픽셀) 안이면 가리킨 것으로 친다
  let best: Body | null = null, near = 1;
  for (const b of w.solid) if (fair(b) && b.gone <= 0 && !b.by && Math.hypot(b.x - w.me.x, b.z - w.me.z) < 16) {
    at.set(b.x, b.y + b.h / 2, b.z).project(camera);
    const px = ((at.x + 1) / 2) * innerWidth, py = ((1 - at.y) / 2) * innerHeight;
    at.set(b.x, b.y + b.h / 2 + 1, b.z).project(camera);
    const one = Math.abs(((1 - at.y) / 2) * innerHeight - py) * 1.3, d = Math.hypot(px - x, py - y) / Math.max((aloft(b) ? 52 : 26) * HUD.k, one * (Math.max(b.r, b.h / 2) + (b.long ?? 0) + 0.12));
    if (d < near) (near = d), (best = b);
  }
  return best;
}
/** 던질 자리. 생물을 가리키면 그 생물, 아니면 가리킨 땅이다. 제자리로 되돌리면 던지지 않는다. */
function target(w: World, g: Grip): { yaw: number; far: number; pour: boolean; foe: number | null } | null {
  // 들기 단추로는 통째로 던지고, 상호작용 단추로는 담긴 것을 끼얹는다
  const p = w.me, b = w.bodies[p.hold], max = g.lift ? w.castFar(p, b) : SPLASH;
  if (!g.lift && (b.fill?.kg ?? 0) <= 0.5) return null;
  // 모닥불처럼 던지지 못하는 것은 내려놓기만 한다
  if (g.lift && b.fixed) return null;
  const foe = g.lift ? creatureAt(w, g.x + g.dx, g.y + g.dy) : null;
  const made = (yaw: number, far: number) => ({ yaw, far, pour: !g.lift, foe: foe?.id ?? null });
  const q = foe ? foe : ground(g.x + g.dx, g.y + g.dy, p.y), d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 0;
  return q && d > (g.lift ? 0.55 : 0.25) ? made(yawOf(q.x - p.x, q.z - p.z), Math.min(max, d)) : null;
}

/** 몸의 불을 끌 물을 들고 있는가. */
export const douse = (w: World): boolean => { const f = w.me.hold >= 0 ? w.bodies[w.me.hold].fill : undefined; return w.me.state.burn > 0 && !(w.me.hold >= 0 && w.bodies[w.me.hold].state.ice! > 0) && f?.liquid === "water" && f.kg > 0.5; };
export function read(w: World): Input {
  const p = w.me;
  if (paused()) {
    // 창이 열리면 깔거나 던지려던 것은 거둔다
    (now.lining = null), (aiming = null);
    // 함께할 때는 창을 열어도 세상이 멈추지 않는다. 그동안 나는 가만히 서 있는다
    const t = bag.now, still: Input = { ...IDLE, halt: true, item: t && !isTool(t) ? t : t === "can" || !t ? t ?? "bare" : null, trade: now.sales.shift() ?? null, craft: now.making, raise: now.raising, fit: now.fits.shift() ?? null };
    (now.making = null), (now.raising = null);
    return still;
  }
  const c = controls.read(), [mx, mz] = toWorld(c.x, c.y);
  if (c.halt) now.lining = null;
  const out: Input = { mx, mz, run: c.run, use: c.use, roll: c.roll, jump: c.jump, shove: false, grab: false, heat: false, skill: c.skill, high: c.high, ...(c.halt && { halt: true }), deed: null, pour: false, swap: 0, eat: c.eat, item: null, mark: null, at: null, wield: null, trade: null, face: null, aim: null, far: null };
  const at = (x: number, y: number) => {
    const foe = creatureAt(w, x, y), q = foe ?? ground(x, y, 0.7);
    out.foe = foe?.id ?? null;
    if (q && Math.hypot(q.x - p.x, q.z - p.z) > 0.2) (out.aim = yawOf(q.x - p.x, q.z - p.z)), (out.far = Math.hypot(q.x - p.x, q.z - p.z));
  };
  if (controls.mouse) at(controls.mouse.x, controls.mouse.y);
  const g0 = controls.mouse ? ground(controls.mouse.x, controls.mouse.y, p.y) : null;
  (pointAt = g0 ? [g0.x, g0.z] : null), (aimYaw = out.aim), (aimFar = out.far), (aimFoe = out.foe ?? null);

  // 툴바에서 고른 것으로 왼쪽 클릭이 하는 일이 달라진다
  const thing = bag.now, fresh = c.use && !usedLast;
  usedLast = c.use;
  const tool = thing ? WIELD[thing] : undefined;
  if (thing && !isTool(thing)) out.item = thing;
  else if (thing === "can" || !thing) out.item = thing ?? "bare";
  // 스킬을 겨누는 동안 그쪽을 본다
  const armedNow = tool !== undefined && !!TOOLS[tool].arm;
  if (controls.ready >= 0 && armedNow && p.hold < 0 && (controls.ready === 3 || artAt(p, controls.ready))) out.face = out.aim;
  // 밀치기: 누르고 있으면 밀려날 자리를 보이고, 떼면 민다
  if (c.shove && p.hold < 0) (out.shove = true), (out.aim = shoveYaw(w));
  if (controls.guarding) out.guard = true;
  else if (controls.shoving && p.hold < 0) out.face = shoveYaw(w);
  // 종족의 힘은 무엇을 들고 있든 쓴다. 누르는 동안 닿는 자리를 보이고, 떼면 나간다
  if (c.skill === 3) (out.power = p.hold < 0), (c.skill = out.skill = -1);
  if (controls.ready === 3) kinOf(p)?.power && p.hold < 0 ? (out.face = out.aim) : (controls.ready = -1);
  // 스킬이 있는 무기를 들지 않았으면 스킬 키는 아무 일도 하지 않는다
  if (!armedNow || p.hold >= 0) (out.skill = c.skill = -1), controls.ready >= 0 && controls.ready < 3 && (controls.ready = -1);
  if (tool !== undefined) out.wield = tool;
  // 곡괭이로 밭을 가리키면 그 칸을 갈아엎는다
  const dig = thing === "pick" && p.hold < 0 && !p.chore ? razed(w) : null;
  if (dig && c.use) {
    out.use = false;
    if (fresh && p.act === "none") (out.deed = "raze"), (out.at = dig);
  }
  // 낫으로 다 자란 작물을 가리키면 휘두르지 않고 거둔다. 누르고 있으면 가리키는 대로 이어서 거둔다
  const ripe = thing === "sickle" && p.hold < 0 && !p.chore && pointAt ? w.plotAt(...pointAt) : null;
  if (c.use && ripe && ripe.gone <= 0 && (ripe.grown ?? 1) >= 1 && Math.hypot(ripe.x - p.x, ripe.z - p.z) < 1.35) {
    out.use = false;
    if (p.act === "none") (out.deed = "harvest"), (out.mark = `b${ripe.id}`);
  }
  if (tool === undefined || thing === "hoe") {
    if (p.hold < 0 && !p.chore) {
      out.use = false;
      out.skill = -1;
      // 손에 든 물건이 하는 일은 표에서 온다
      const def = thing && !isTool(thing) ? ITEM[thing] : null, deed = thing === "can" ? "water" : thing === "hoe" ? "till" : def?.seed || def?.bed ? "plant" : def?.place || def?.furn ? "place" : thing === "flint" ? "light" : def?.fuel && (!def.tile || thing === "straw") && w.offers(p, "stoke").list.some((q) => q.deed === "stoke") ? "stoke" : null;
      if (c.use && p.act === "none") {
        out.at = pointAt;
        const cell = deed === "plant" && pointAt ? w.canSet(thing as Item, ...w.ahead(p, pointAt)) : null, o = deed && w.offers(p, deed, null, pointAt).list.find((q) => q.deed === deed);
        // 가리킨 곳에 할 수 있으면 하고, 못 하면 처음 누를 때 한 번 까닭을 말한다
        // 누른 채로는 새 땅만 간다. 간 밭을 도로 메우는 것은 새로 눌렀을 때만 한다
        const ok = deed === "till" && !fresh && w.plotAt(...w.ahead(p, pointAt)) ? false : deed === "water" ? p.can > 0 && (!!pointAt || !!o) : cell ? cell.ok : !!o?.ok;
        // 그릇을 고르고 뜰 수 있는 것을 가리키면 놓지 않고 뜬다
        const dip = deed === "place" && w.canDraw(p) && w.offers(p, "draw").spot;
        if (dip && pointAt && Math.hypot(pointAt[0] - dip.x, pointAt[1] - dip.z) < dip.r + 0.35) fresh && (out.deed = "draw");
        else if (deed === "place" || deed === "light") fresh && (out.deed = deed);
        else if (ok) out.deed = deed;
        else if (fresh && def?.drink) out.eat = thing as Item;
        else if (fresh && def?.food) p.health < maxHealth(p) ? (out.eat = thing as Item) : say("체력이 이미 가득하다");
        else if (fresh && deed) say(deed === "water" ? (p.can > 0 ? "물을 줄 대상 앞에서 쓴다" : w.ice > 0 && POND ? "물뿌리개가 비었다. 곡괭이로 연못의 얼음을 깨고 채운다" : `물뿌리개가 비었다. ${POND ? "연못" : "우물이나 샘"}에서 채운다`) : deed === "till" ? "여기는 밭으로 만들 수 없다" : deed === "plant" ? cell?.note || "심을 자리를 가리킨다" : "모닥불 근처에서 쓴다");
        else if (fresh && thing === "straw") !(pointAt && w.plotAt(...pointAt)) && say("밭에 깔거나 모닥불에 넣는다");
        else if (fresh && def?.fuel && !def.tile) say("모닥불 근처에서 쓴다");
      }
    }
  }
  // 칸에 맞춰 놓는 것: 누른 자리에서 뗀 자리까지 한 줄로 놓는다
  // 짚은 밭을 가리킬 때만 깐다. 다른 데서는 땔감이다
  const kit0 = p.hold < 0 && !p.chore ? w.layable(p) ?? (thing && !isTool(thing) && laysOut(thing) && p.bag[thing] > 0 ? thing : null) : null, kit = kit0 === "straw" && !now.lining && !(pointAt && w.plotAt(...pointAt)) ? null : kit0;
  if (!kit) now.lining = null;
  else if (fresh && pointAt) Math.hypot(pointAt[0] - p.x, pointAt[1] - p.z) <= HAND ? (now.lining = pointAt) : say("너무 멀다");
  else if (now.lining && !c.use) (out.deed = "lay"), (out.item = kit), (out.at = now.lining), (out.to = pointAt ?? now.lining), (out.turn = spin), (now.lining = null);
  if (now.order) (out.deed = now.order.deed), (out.item = now.order.item), (out.mark = now.order.mark), (now.order = null);
  if (out.deed === "place") (out.turn = spin), (out.at = laid(w) ?? out.at);
  if (now.making) (out.craft = now.making), (now.making = null);
  if (now.sales.length) out.trade = now.sales.shift()!;
  if (now.fits.length) out.fit = now.fits.shift()!;

  const grip = controls.grip, held = p.hold >= 0;
  if (p.tow && grip?.lift) controls.cancel(), (out.grab = true);
  else if (!held && grip?.lift) {
    // 들기는 누르는 순간 한다. 이어서 누르고 있어도 바로 던지려 들지 않는다
    controls.cancel();
    const slick = w.solid.find((b) => b.slips && b.gone <= 0 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 1);
    const ware = w.nearest(p) ? null : w.targets(p).find((q) => q.place?.piece);
    if (ware) (out.deed = "unset"), (out.mark = ware.key);
    else (w.nearest(p) || palm(w) || w.players.some((q) => q !== p && q.down && Math.hypot(q.x - p.x, q.z - p.z) < 1.3)) ? (out.grab = true) : say(slick ? "미끄러워서 잡히지 않는다" : [...w.solid, ...w.around(p.x, p.z, 1)].some((b) => b.gone <= 0 && b.state.burn > 0 && (b.kind === "campfire" || b.fix) && b.kind !== "grass" && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 0.8) ? "타고 있어서 들 수 없다" : "들 만한 것이 앞에 없다");
  }
  aiming = held && grip && (grip.held > TAP || Math.hypot(grip.dx, grip.dy) > 14) ? target(w, grip) : null;
  if (aiming) out.face = aiming.yaw;
  if (grip && c.roll) controls.cancel();
  // 두 손에 든 동안 왼쪽 클릭은 든 것으로 내려치기다. 던지기는 들기 단추, 끼얹기는 상호작용이다
  if (held) (out.shove = fresh && c.use), (out.use = false);
  const done = controls.taken();
  if (done && held) {
    const bulky = done.lift && w.bodies[p.hold].fixed, t = tapped(done) || bulky ? null : target(w, done);
    if (t) (out.use = true), (out.aim = t.yaw), (out.far = t.far), (out.foe = t.foe), (out.pour = t.pour);
    else if (tapped(done) || bulky) {
      // 가리킨 자리에 놓는다
      if (done.lift) (out.grab = true), (out.at = laid(w));
      // 몸에 불이 붙었으면 든 물을 바로 제게 붓는다
      else if (douse(w)) (out.use = out.pour = true), (out.aim = p.yaw), (out.far = 0.3);
      else if (w.canDraw(p)) out.deed = "draw";
      else if (w.packable(w.bodies[p.hold]) === "") out.deed = "stow";
      else say(`${(w.bodies[p.hold].fill?.kg ?? 0) > 0.5 ? "누른 채 끌면 붓는다. " : ""}내려놓기는 ${keyOf("grab")}`);
    }
  } else if (done && !done.lift) {
    const o = options0(w), pick = !o.length ? null : tapped(done) ? usual(o) : chosen(w, o, done), uses = o.filter((q) => JOBS[q.deed].uses).map((q) => q.deed), b = pick?.target;
    out.mark = ringMark;
    if (!o.length) say("여기서 할 일이 없다");
    else if (pick && !pick.ok) say(pick.note || "할 수 없다");
    else if (pick && JOBS[pick.deed].uses) station.show({ target: b!, name: nameOf(b!), tab: pick.deed, tabs: uses, first: isItem(out.item) ? out.item : null });
    else if (pick?.deed === "craft") shop.show(b!.kind === "campfire" ? "fire" : (b!.kind as "bench" | "saw"));
    else if (pick?.deed === "heat") now.stoke = true;
    else if (pick && (pick.deed === "shop" || pick.deed === "talk" || pick.deed === "look")) meet(w.offers(p, pick.deed, ringMark).place, pick.deed);
    else if (pick?.deed === "read") peruse(w, pick.target);
    else if (pick) out.deed = pick.deed;
  }
  if (!controls.grip) ringMark = null;
  if (now.stoke && (c.use || c.roll || c.jump || c.skill >= 0 || out.shove || Math.hypot(mx, mz) > 0.3 || !w.fireNear(p))) now.stoke = false;
  out.heat = now.stoke;
  return out;
}
const spoken = new Map<string, number>();
/** 마을 사람과 이야기하거나, 가게를 열거나, 문패와 게시판을 읽는다. */
function meet(q: Place | null, deed: Deed): void {
  if (!q) return;
  if (q.kind === "folk") addressed(q.id!);
  if (deed === "shop") return store.show({ id: q.shop!, keeper: q.name! });
  if (deed === "look") {
    const text = NOTES[q.id!] ?? RANCH_NOTES[q.id!] ?? ROOM_NOTES[q.id!] ?? [q.name!];
    if (q.id !== "board" && q.id !== "ranch") return say(text.join(". "), 5);
    controls.drop(), ($("#letter .win").innerHTML = `${text.map((t, i) => (i ? `<p>${t}</p>` : `<h2>${t}</h2>`)).join("")}<button>닫기</button>`), ($("#letter").hidden = false);
    return;
  }
  // 말할 때마다 다음 말을 한다
  const f = EVERYONE.find((k) => k.q.id === q.id)!.q, n = spoken.get(f.id) ?? 0;
  spoken.set(f.id, n + 1), sound.lift(), say(`${f.name}: ${f.lines[n % f.lines.length]}`, 5);
}
/** 손에 고른 것을 꺼내 쥘 수 있는가: 놓는 물건은 힘이 닿아야 하고, 작은 물건은 언제나 된다. 연장은 아니다. */
export const palm = (w: World): Item | null => { const t = bag.now; return t && !isTool(t) && w.me.bag[t] > 0 && (!ITEM[t].place || w.handy(w.me, t)) ? t : null; };
/** 놓을 자리. 올려놓을 만한 것의 윗면을 가리켰으면 그 가운데다. */
export function laid(w: World): [number, number] | null {
  const p = w.me, m = controls.mouse;
  if (!pointAt || !m) return pointAt;
  let best: Body | null = null;
  for (const b of w.solid) if (w.shelf(b) && Math.hypot(b.x - p.x, b.z - p.z) < 2.4 && (!best || b.y > best.y)) {
    const q = ground(m.x, m.y, b.y + b.h);
    if (q && Math.hypot(q.x - b.x, q.z - b.z) < b.r) best = b;
  }
  return best ? [best.x, best.z] : pointAt;
}
/** 곡괭이가 갈아엎을 밭. 가리킨 칸이 손이 닿는 밭일 때만이다. */
export function razed(w: World): [number, number] | null {
  const p = w.me, at = pointAt, q = at && w.plotAt(...at);
  if (at && !q && w.floorAt(...at) && Math.hypot(at[0] - p.x, at[1] - p.z) < 2) return [Math.floor(at[0]) + 0.5, Math.floor(at[1]) + 0.5];
  return q && Math.hypot(q.x - p.x, q.z - p.z) < 2 ? [q.x, q.z] : null;
}
/** 밀칠 쪽: 마우스가 있으면 가리킨 쪽, 없으면 앞이나 곁의 것. */
export function shoveYaw(w: World): number {
  const p = w.me;
  if (aimYaw !== null) return aimYaw;
  const far = (b: Body) => Math.hypot(b.x - p.x, b.z - p.z) - b.r;
  // 앞에 없으면 손이 닿는 가장 가까운 것
  const b = w.shoved(p, p.yaw)[0] ?? w.solid.filter((q) => q.gone <= 0 && !q.by && !q.fixed && q.kind !== "campfire" && Math.abs(q.y - p.y) < 1 && far(q) < RULES.shove.reach).sort((c, d) => far(c) - far(d))[0];
  return b ? yawOf(b.x - p.x, b.z - p.z) : p.yaw;
}
/** 고르는 판을 도넛 모양으로 그린다. 가리킨 일은 hover에 둔다. */
export const ring = $("#ring");
export let hover: Option | null = null;
export function menu(w: World): void {
  const g = controls.grip, p = w.me, open = !!g && !g.lift && !paused() && p.hold < 0 && (g.held > TAP || Math.hypot(g.dx, g.dy) > 14);
  ring.hidden = !open;
  hover = null;
  const o = open ? options0(w) : [];
  if (!open || !o.length) return void (ring.hidden = true);
  const all = w.targets(p), n = o.length, b = o[0]?.target, [cx, cy] = ringAt(w), i = Math.max(0, all.findIndex((q) => q.key === ringMark));
  hover = chosen(w, o, g);
  const what = b ? nameOf(b) : all[i]?.key === "pool" ? ((q) => (q?.pond ? "연못" : q?.liquid === "oil" ? "고인 기름" : "샘"))(w.pool(w.me)) : all[i]?.place?.kind === "well" ? all[i].place!.name ?? "우물" : all[i]?.place?.kind === "gap" ? "무너진 돌담" : all[i]?.place?.name ?? "";
  put(ring, `<div class="disc" style="background-image:${donut(n).replace(/"/g, "'")}"></div>${hover ? `<div class="disc on" style="background-image:${donut(n, o.indexOf(hover)).replace(/"/g, "'")}"></div>` : ""}` + o.map((q, k) => {
    const a = (Math.PI * 2 * k) / n, r = DONUT.mid * 2;
    return `<div class="opt${q.ok ? "" : " no"}" style="transform:translate(${Math.round(Math.sin(a) * r)}px,${Math.round(-Math.cos(a) * r)}px)">${icon(q.deed)}<span>${q.name}</span></div>`;
  }).join("") + `<div class="mid">${what}${hover?.note ? `<small>${hover.note}</small>` : ""}${all.length > 1 ? `<small><b>휠</b>로 다른 것 ${i + 1}/${all.length}</small>` : ""}</div>`);
  ring.style.transform = `translate(${cx}px, ${cy}px) scale(${HUD.k})`;
}
/** 놓을 물건을 돌려 둔 각도. */
export let spin = 0;
export const setting = (): Item | null => { const t = bag.now; return t && !isTool(t) && (ITEM[t].place || ITEM[t].furn) ? t : null; };
export const spinTo = (v: number): void => void (spin = v);
/** 놓을 물건을 들고 있으면 R(세 번째 스킬 키)로 한 번에 45도씩 돌린다. */
export const rotate = () => ((spin = (bag.now && !isTool(bag.now) && ITEM[bag.now].tile! in SHEDS ? (Math.round(spin / (Math.PI / 2)) + 1) * (Math.PI / 2) : spin + Math.PI / 4) % (Math.PI * 2)), sound.lift());
/** 밀려날 길. 셈이 가볍지 않으므로 서 있는 자리가 그대로면 다시 쓴다. */
const ahead = new Map<number, { key: string; path: [number, number, number][] }>();
export function foreseen(w: World, b: Body, yaw: number): [number, number, number][] {
  const key = [yaw, b.x, b.z, b.mass].map((v) => v.toFixed(2)).join(), old = ahead.get(b.id);
  if (old?.key === key) return old.path;
  const path = w.foresee(w.me, b, yaw);
  ahead.set(b.id, { key, path });
  return path;
}
