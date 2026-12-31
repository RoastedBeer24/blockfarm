// 일어난 일: 한 순간 나아가고, 계산이 알려 준 사건을 소리와 이펙트로 옮긴다.
import { YOUNG } from "../sim/poultry";
import { isShed, outOf } from "../sim/shed";
import { familyOf } from "../sim/creatures";
import { RISE } from "../sim/shape";
import { type Input, World, type Body, dirOf, TICK, type Player } from "../sim/world";
import { type Item, isCrop, ITEM, CROPS } from "../sim/items";
import { BARE } from "../render/season";
import { isTile, tileItem } from "../sim/tiles";
import { SKILLS } from "../sim/growth";
import { ARTS } from "../sim/arts";
import { JOBS } from "../sim/jobs";
import { CAN } from "../sim/stuff";
import { area, controls, fountain, herd, NAMES, above, pools, POND, pondView, world, view, me, gels, acting, myself, others, sound, farm, felling, fx, rills, works, weather, keyOf, hero, type Hero, yard, propOf, bag, now, withEul } from "./core";
import { read, spinTo } from "./acts";
import { dress } from "./room";
import { number, say, peruse } from "./panel";
import { autosave, net, settleGrass, nightfall, guide, paused } from "./flow";
import { moving } from "./folk";
import { rest, fixAt, scarOf, bareNow, LEAVES, SOOT, treeAt, sooty, RIME, gust, FAERIE, HOLY, SPELLS, HUE, rays, growing, wild, sprig, peeked } from "./field";

/** 그 높이의 웅덩이에 물결을 일으킨다. */
export const ripple = (x: number, y: number, z: number, power: number) => (fountain?.ripple(x, y, z, power) ? void 0 : (y > RISE / 2 ? above : pools).ripple(x, z, power)), rippleAt = (x: number, y: number, z: number, power: number) => (POND?.wet(x, z) ? pondView!.ripple(x, z, power) : ripple(x, y, z, power));

/** 연못에 손이나 그릇을 담근 자리의 물결. */
const dabble = (x: number, z: number): void => { if (POND && POND.edge(x, z) < 0.2) for (let i = 0; i < 3; i++) rippleAt(x + Math.cos(i * 2.1) * 0.2 * i, 0, z + Math.sin(i * 2.1) * 0.2 * i, 1.6 - i * 0.3); };
/** 다른 사람의 일이라 내 화면의 말과 흔들림은 내지 않는다. */
export let muted = false;
export const loudness = (x: number, z: number): number => { const p = world.now!.me; return Math.max(0, Math.min(1, 1 - (Math.hypot(x - p.x, z - p.z) - 7) / 15)) ** 1.5; };
const after = { shake: 0, pain: 0 };
/** 같은 동물의 같은 말은 한 번만 한다. */
const told = new Set<string>(), once = (id: number, what: string): boolean => { const k = `${world.now!.day} ${id} ${what}`; return !told.has(k) && !!told.add(k); };
/** 한 순간 나아간다. 혼자면 바로, 함께면 모두의 입력이 모인 대로. */
export function tick(input?: Partial<Input>): void {
  const w = world.now!, mine = (): Input => ({ ...read(w), ...input });
  if (net.on) net.step(w, mine, (all) => advance(w, all));
  else advance(w, new Map([[w.self, mine()]]));
}
function advance(w: World, inputs: Map<number, Input>): void {
  const p0 = w.me;
  rest(w);
  w.tick(inputs);
  const body = (id: number): Body => w.bodies[id];
  const morning = w.events.find((e) => e.type === "dawn");
  if (morning?.type === "dawn") {
    // 밤사이의 일은 소리와 이펙트 없이 자리만 맞춘다
    for (const e of w.events) if (e.type === "grow" && fixAt(e.target) >= 0) Object.assign(scarOf(fixAt(e.target)), { hide: false, char: 0, gone: 0, back: 1, cut: false, drop: undefined, picked: false });
    settleGrass(w);
    rest(w), (view.x = p0.x), (view.z = p0.z), (now.fade = 0);
    me.group.rotation.y = p0.yaw;
    return nightfall(morning, w.events.flatMap((q) => (q.type === "giant" ? [q.crop as Item] : [])));
  }
  const gelOf = (id: number) => gels.find((g) => g.id === id);
  // 화면의 실수 하나로 게임이 멈추지 않게, 사건마다 따로 처리하고 오류는 적어만 둔다
  for (const e of w.events) try {
    // 누구의 일인가. 다른 사람의 일이면 그 사람의 자리에서 일어나고, 멀면 듣지도 보지도 못한다
    const whose = "who" in e && typeof e.who === "number" ? e.who : e.type === "change" && e.what !== "body" ? e.id : w.self, p = w.players.find((q) => q.id === whose) ?? p0, was = [now.shake, now.pain] as const;
    acting(p === p0 ? myself : others.get(p.id) ?? myself);
    muted = p !== p0;
    (after.shake = was[0]), (after.pain = was[1]);
    if (muted && (e.type === "got" || e.type === "spent" || (e.type !== "travel" && Math.hypot(p.x - p0.x, p.z - p0.z) > 15))) continue;
    // 어디서 난 일인가: 일곱 칸까지는 그대로 들리고, 멀어질수록 작아져 스물두 칸이면 들리지 않는다. 화면도 그만큼만 흔들린다
    const spot = e.type === "arc" ? { x: e.path[1][0], z: e.path[1][1] } : "x" in e ? e : e.type === "mend" ? w.players.find((q) => q.id === e.target) ?? p : ("target" in e && w.bodies[e.target]) || p;
    sound.near = loudness(spot.x, spot.z);

    const fix = "target" in e && fixAt(e.target) >= 0 && fixAt(e.target) < farm.fixed.length ? fixAt(e.target) : -1;
    if (e.type === "felled") {
      const v = scarOf(fix);
      const { thing } = farm.fixed[fix], [x0, y0, z0, turn0, size0] = thing.spot;
      (v.cut = true), (v.shake = 0);
      felling.start(thing.name + (e.burnt ? "!" : bareNow && BARE.has(thing.name) ? "~" : ""), x0, y0, z0, turn0, size0 ?? 1, e.dx, e.dz);
      fx.shards(e.x, e.y + 0.3, e.z, "wood");
      sound.fall();
      continue;
    }
    if (e.type === "job") {
      jobStart(e.deed);
      continue;
    }
    if (e.type === "work") {
      jobDone(e.deed, e.target, w, p);
      continue;
    }
    const soilBody = "target" in e ? w.bodies[e.target] : null, plant = !!soilBody?.fix && isCrop(soilBody.fix.name);
    if (plant && soilBody) {
      sprigEvent(e, soilBody);
      if (e.type !== "scorch") continue;
    }
    if (soilBody && isTile(soilBody) && "target" in e) {
      const b = soilBody, stone = b.mat === "stone";
      if (e.type === "hit") works.hit(b, p.x, p.z);
      else if (e.type === "broke") { stone || !isShed(b) || fx.slam(b.x, 0, b.z), fx.shards(b.x, 0, b.z, stone ? "stone" : "wood"), fx.dust(b.x, b.z, 0), sound.smash(false), (now.shake = Math.max(now.shake, 0.04)); continue; }
      else if (e.type === "ash" && isShed(b)) { for (let k = -1; k <= 1; k++) { const [x, z] = outOf(b, k * 1.5, 0); fx.scorch(x, 0, z, 1.4), fx.ash(x, 1, z), fx.smoke(x, 1.4, z), fx.shards(x, 1.2, z, "wood"); } sound.smash(false), fx.slam(b.x, 0, b.z), (now.shake = 0.12), say(`${ITEM[tileItem(b)].name}이 다 타서 무너졌다. 재료가 절반쯤 남았다`, 5); continue; }
      else if (e.type === "ash") { fx.scorch(b.x, 0, b.z, 0.5), fx.ash(b.x, 0.3, b.z), fx.smoke(b.x, 0.4, b.z); continue; }
      else if (e.type === "swung") { sound.work(), fx.dust(e.x, e.z, 0); continue; }
      else if (e.type === "pumped") { works.pumped(b), sound.splash(), fx.drip(b.x, 0.5, b.z, 8, 0.6); continue; }
      else if (e.type === "stowed") { sound.tug(), sound.got(0), fx.dust(b.x, b.z, 0), fx.leaves(b.x, 0.1, b.z, 8, ["#7d5240", "#5e3a2e", "#a9744c"]); continue; }
    }
    if (e.type === "soaked") { fx.drip(e.x, 0.12, e.z, 4, 0.5), Math.hypot(e.x - p0.x, e.z - p0.z) < 7 && sound.drip(); continue; }
    if (e.type === "laid") {
      e.cells.forEach(([cx, cz], i) => { const b = w.tileAt(cx, cz); if (b && !ITEM[e.item].floor) works.laid(b, i); if (i < 8) fx.dust(cx, cz, 0); });
      sound.bump(ITEM[e.item].wood || ITEM[e.item].tile === "lamp" ? 5 : 8);
      continue;
    }
    if ((e.type === "cut" || e.type === "broke") && p.act !== "none" && Math.hypot(e.x - p.x, e.z - p.z) < 2.5) guide.did(2);
    if (fix >= 0 && "x" in e && (e.type === "hit" || e.type === "knock" || e.type === "cut" || e.type === "ash" || e.type === "broke" || e.type === "grow")) {
      const b = body(e.target), v = scarOf(fix), name = farm.fixed[fix].thing.name, tree = name.startsWith("tree");
      if (e.type === "hit" || e.type === "knock") {
        const l = Math.hypot(b.x - p.x, b.z - p.z) || 1;
        (v.shake = 1), (v.sx = (b.x - p.x) / l), (v.sz = (b.z - p.z) / l);
        if (e.type === "knock") {
          const rock = b.mat === "stone";
          sound.chop(rock), rock ? fx.sparks(e.x, e.y + 0.6, e.z, 7) : fx.shards(e.x, e.y + 0.5, e.z, "wood");
          if (!rock && v.gone < 0.5 && !v.cut) fx.leaves(b.x, 2.3, b.z, 9, LEAVES[name]);
          continue;
        }
        if (tree && v.gone < 0.5 && !v.cut) fx.leaves(b.x, 2.3, b.z, 7, LEAVES[name]);
      } else if (e.type === "grow") {
        const whole = tree || name === "house";
        (v.back = 0), (v.char = whole ? v.char : 0), (v.hide = false), (v.drop = undefined);
        if (v.cut) (v.cut = false), (v.gone = 1);
        if (!whole) v.gone = 0;
        continue;
      } else {
        if (e.type === "cut") (v.hide = true), fx.leaves(b.x, 0.4, b.z, 16, LEAVES[name] ?? LEAVES.bush), sound.cut();
        else if (e.type === "ash") {
          (v.char = 1), (v.gone = 1);
          fx.scorch(b.x, b.y, b.z, tree ? 1.1 : b.r + 0.35);
          if (name === "house") sound.smash(false), fx.slam(b.x, 0, b.z), fx.shards(b.x, 2, b.z, "wood"), (now.shake = 0.12);
          for (let k = 0; k < (tree ? 5 : 2); k++) fx.ash(b.x, b.y + (tree ? 1.6 + k * 0.4 : 0.3), b.z);
          fx.smoke(b.x, b.y + (tree ? 1.8 : 0.4), b.z);
        } else {
          // 바위는 주저앉으며 조각나고, 나무로 된 것은 넘어지며 부서진다
          fx.shards(b.x, b.y, b.z, b.mat === "stone" ? "stone" : "wood"), fx.dust(b.x, b.z, b.y), sound.smash(false);
          (v.drop = 0), (v.shake = 0), (now.shake = Math.max(now.shake, b.mat === "stone" ? 0.08 : 0.04));
        }
        continue;
      }
    }
    if (e.type === "timber") {
      sound.land(true), sound.smash(false), (now.shake = 0.12), (now.shakeX = 0.3), (now.shakeZ = 1);
      for (let k = 1; k < 4; k++) fx.dust(e.x + e.dx * k - e.dz * 0.7, e.z + e.dz * k + e.dx * 0.7), fx.dust(e.x + e.dx * k + e.dz * 0.7, e.z + e.dz * k - e.dx * 0.7), fx.leaves(e.x + e.dx * (k + 0.6), 0.5, e.z + e.dz * (k + 0.6), e.coal ? 6 : 12, e.coal ? SOOT : treeAt(e.x, e.z));
    } else if (e.type === "logs") {
      sound.smash(false), fx.shards(e.x + e.dx * 1.4, 0.2, e.z + e.dz * 1.4, "wood");
      for (let k = 1; k < 4; k++) fx.leaves(e.x + e.dx * (k + 0.4), 0.3, e.z + e.dz * (k + 0.4), 10, e.coal ? SOOT : treeAt(e.x, e.z));
    } else if (e.type === "cascade") e.film === undefined ? fx.pour(e.x, e.y, e.z, e.x1, e.z1, e.liquid === "oil", e.y > 1 ? 14 : 7, e.y > 1 ? 3 : 0) : rills.shed(w.bodies[e.film], e.x, e.y, e.z, e.x1, e.z1, e.liquid === "oil"), rippleAt(e.x1, 0, e.z1, 1.4), Math.hypot(e.x - p.x, e.z - p.z) < 9 && sound.drip();
    else if (e.type === "made") sound.got(1), number(p.x, p.z, `${ITEM[e.item].name} +${e.amount}`, "heal", p.y), fx.dust(p.x - Math.sin(p.yaw) * 0.6, p.z - Math.cos(p.yaw) * 0.6, p.y);
    else if (e.type === "built") (sooty[e.target] = 0), sound.bump(5), fx.dust(body(e.target).x, body(e.target).z, body(e.target).y);
    else if (e.type === "stowed") sound.got(0);
    else if (e.type === "lightning") {
      const far = Math.hypot(e.x - p0.x, e.z - p0.z), near = Math.max(0, 1 - far / 34), y = e.target >= 0 ? (e.strong ? 1.2 : 2.9) : 0;
      weather.flash = Math.max(weather.flash, 0.35 + near * 0.65), sound.thunder(near);
      if (e.target >= 0) weather.bolt(e.x, e.z, y, e.strong), fx.sparks(e.x, y, e.z, e.strong ? 26 : 14), (now.shake = Math.max(now.shake, (e.strong ? 0.16 : 0.08) * near));
      if (e.target >= 0 && e.strong) {
        // 쪼개진다: 줄기가 터져 나가고 잎이 흩어진다
        const n = fixAt(e.target), v = scarOf(n), name = farm.fixed[n].thing.name;
        (v.cut = true), (v.char = 1), fx.scorch(e.x, 0, e.z, 1);
        for (let k = 0; k < 4; k++) fx.shards(e.x, 0.6 + k * 0.6, e.z, "wood"), fx.smoke(e.x + (k - 1.5) * 0.3, 0.8 + k * 0.5, e.z);
        if (!(bareNow && BARE.has(name))) fx.leaves(e.x, 2.6, e.z, 26, LEAVES[name]);
      }
    } else if (e.type === "parched") say("무더위에 밭이 말랐다", 5);
    else if (e.type === "creak") sound.creak(false), POND && fx.ice(e.x, 0.02, e.z);
    else if (e.type === "crack") sound.creak(true), fx.ice(e.x, 0.1, e.z), fx.plop(e.x, 0, e.z, 3), rippleAt(e.x, 0, e.z, 3), e.deep && say("얼음이 깨져 물에 빠졌다", 4);
    else if (e.type === "chip") sound.creak(e.open), fx.ice(e.x, 0.05, e.z);
    else if (e.type === "level") sound.got(1), fx.sparks(p.x, p.y + 1.2, p.z, 14), say(`${SKILLS.find(([k]) => k === e.skill)![1]} ${e.level}레벨${e.skill === "fight" ? `. 능력치를 1점 올릴 수 있다 (${keyOf("bag")}, 인물)` : ""}${e.arts?.length ? `. 새 스킬: ${e.arts.map((k) => ARTS[k].name).join(", ")} (장비 탭에서 끼운다)` : ""}`, e.arts?.length ? 7 : 5);
    else if (e.type === "wriggle") sound.shove(), say("발버둥 치다 빠져나갔다");
    else if (e.type === "spark") fx.sparks(e.x, 0.3, e.z, 16), sound.ignite(), !e.ok && say(w.damp > 0 ? "비에 젖어 있어 붙지 않는다. 마르기를 기다린다" : "불똥만 튀었다. 마른 풀이나 짚, 모닥불, 횃불, 기름에 붙는다");
    else if (e.type === "power") e.power === "breath" ? sound.roll() : sound.glow();
    else if (e.type === "puff" && e.ice) { fx.motes(e.x, e.y + 0.2, e.z, 16, RIME); for (let k = 0; k < 3; k++) fx.steam(e.x + Math.cos(k * 2.1) * e.r * 0.5, e.y + 0.1, e.z + Math.sin(k * 2.1) * e.r * 0.5); }
    else if (e.type === "puff") gust(e.x, e.y + 0.1, e.z, e.r), sound.flare(), fx.sparks(e.x, e.y + 0.6, e.z, 8);
    else if (e.type === "ember") { now.darts.push({ ...e, t: 0 }), sound.ignite(); }
    else if (e.type === "lit") fx.motes(body(e.target).x, body(e.target).y + 0.4, body(e.target).z, 16, FAERIE), sound.glow();
    else if (e.type === "mend") { const o = w.players.find((q) => q.id === e.target); if (o) fx.motes(o.x, o.y + 0.5, o.z, 20, HOLY), number(o.x, o.z, `+${e.amount}`, "heal", o.y), sound.got(1); }
    else if (e.type === "endure") { const o = w.players.find((q) => q.id === e.who); if (o) fx.sparks(o.x, o.y + 1, o.z, 14); sound.bump(9), e.who === w.self && say("이를 악물고 버텼다. 오늘은 한 번뿐이다", 5); }
    else if (e.type === "waiting") say("다른 사람이 잠들기를 기다린다. 움직이면 일어난다", 6);
    else if (e.type === "fell") w.players.length > 1 && say("쓰러졌다. 모두 잠들면 아침에 일어난다", 8);
    else if (e.type === "late") say("새벽 1시. 곧 쓰러져 잠든다", 5);
    else if (e.type === "arc") fx.bolt(...e.path[0], ...e.path[1]), sound.zap(), fx.sparks(e.path[1][0], 0.5, e.path[1][1], 5), (now.shake = Math.max(now.shake, 0.05));
    else if (e.type === "frost") fx.frost(e.x, e.z, e.r), sound.frost();
    else if (e.type === "boom") fx.boom(e.x, e.z), sound.boom(), (now.shake = 0.22), (now.shakeX = 0.6), (now.shakeZ = 1);
    else if (e.type === "shatter") fx.ice(body(e.target).x, 0.6, body(e.target).z), sound.smash(true);
    else if (e.type === "ate") sound.eat(), (e.amount || ITEM[e.item].mana) && number(p.x, p.z, `+${e.amount || ITEM[e.item].mana}`, "heal", p.y);
    else if (e.type === "lack") say(e.need === "씨앗" ? "심을 씨앗이 없다" : e.need);
    else if (e.type === "swap") {
      sound.lift(), muted || void dress();
    } else if (e.type === "pour") sound.splash();
    else if (e.type === "freeze") Math.hypot(e.x - p.x, e.z - p.z) < 9 && (sound.creak(false), fx.ice(e.x, e.y + 0.02, e.z));
    else if (e.type === "feel") e.who === w.self && say(e.what === "cold" ? "몸이 차가워졌다. 불 곁에 서거나 구운 음식을 먹으면 풀린다" : "더워서 땀이 난다. 씻거나 물에 들어가면 시원해진다", 4);
    else if (e.type === "join") {
      // 많을수록 물결이 크다. 물뿌리개처럼 여러 갈래로 떨어지면 잔물결이 여럿 인다
      rippleAt(e.x, e.y, e.z, Math.min(3.2, 0.7 + e.kg * 0.55));
      if (!e.pool && e.kg > 0.3) {
        fx.plop(e.x, POND?.wet(e.x, e.z) ? -0.1 : e.y, e.z, Math.min(3, 0.6 + e.kg * 0.35));
        for (let i = 0; i < 3; i++) rippleAt(e.x + Math.cos(i * 2.1) * 0.34, e.y, e.z + Math.sin(i * 2.1) * 0.34, 0.8);
        Math.hypot(e.x - p.x, e.z - p.z) < 9 && (e.kg > 2 ? sound.splash() : sound.drip());
      }
    }
    else if (e.type === "plop") fx.plop(e.x, e.y, e.z, e.power, e.liquid === "oil"), rippleAt(e.x, e.y, e.z, 1.2 + e.power * 0.4), Math.hypot(e.x - p.x, e.z - p.z) < 9 && (e.power > 1.2 ? sound.splash() : sound.drip());
    else if (e.type === "drip") fx.drip(e.x, e.y + 0.9, e.z, 5, 0.9, 1, e.liquid === "oil");
    else if (e.type === "flare") {
      sound.flare(), fx.sparks(e.x, fx.land(e.x, e.z) + 0.3, e.z, 22), fx.scorch(e.x, fx.land(e.x, e.z), e.z, e.r * 0.9);
      (now.shake = 0.05), (now.shakeX = 1), (now.shakeZ = 0);
    } else if (e.type === "drink") sound.drip(), sound.jelly(0.6);
    else if (e.type === "topple") sound.bump(9), fx.dust(body(e.target).x, body(e.target).z, 0);
    else if (e.type === "swing") {
      const b = e.move, thrust = b.kind === "pierce" && b.clip !== "swing", heavy = 1 / Math.sqrt(p.weapon.mass / 1.6);
      const hew = b.clip === "hew1" || b.clip === "great1" || b.clip === "mace1" ? [0.62, false] as const : b.clip === "hew2" ? [-0.12, true] as const : b.clip === "cleave" || b.clip === "swing" || b.clip === "crush" || b.clip === "leap" || b.clip === "mace3" || b.clip === "quake" || b.clip === "pole4" || b.clip === "great3" ? [1.45, false] as const : b.clip === "rise" ? [1.45, true] as const : b.clip === "sweep" || b.clip === "great2" || b.clip === "trip" || b.clip === "pole2" ? [-0.06, true] as const : b.clip === "pole1" ? [0.06, false] as const : null, own = hero;
      // 막는 동안은 소리도 베는 자국도 없다. 막아 내면 parry가 따로 알린다
      if (b.shot || b.spell) (hero.pending = null), b.spell && (b.mana ? sound.glow() : sound.lift());
      else if (b.guard) (hero.pending = null), sound.lift();
      else if (b.waves) {
        const cutAt = (n: number): Hero["pending"] => ({ t: n ? b.waves![n - 1] - (n > 1 ? b.waves![n - 2] : b.from) : b.from, go: () => {
          thrust ? fx.thrust(p.x, p.y, p.z, p.yaw) : fx.slash(p.x, p.y - 0.05 + n * 0.05, p.z, p.yaw, n === 1), sound.swing(thrust, heavy);
          if (n < b.waves!.length) own.pending = cutAt(n + 1);
        } });
        hero.pending = cutAt(0);
      } else if (b.clip === "spin") {
        hero.pending = { t: b.from, go: () => {
          sound.swing(false);
          for (const [k, t] of [[0, 0.4], [1, 2.4], [2, 4.4]]) fx.slash(p.x, p.y - 0.06 + k * 0.05, p.z, e.yaw, false, t);
        } };
      } else if (hew) {
        // 무거운 연장: 비스듬히, 옆으로, 위에서 아래로. 쪼개기는 땅을 울린다
        const sx = -Math.sin(e.yaw), sz = -Math.cos(e.yaw);
        hero.pending = { t: b.from + 0.005, go: () => {
          sound.swing(false, heavy);
          fx.hew(p.x, p.y, p.z, e.yaw, hew[0], hew[1]);
          (p.blade.hot > 0 || p.blade.burn > 0) && fx.sparks(p.x + sx * 1.2, p.y + 0.8, p.z + sz * 1.2, 4);
          if (b.clip === "sweep" || b.clip === "great2") fx.slash(p.x, p.y - 0.1, p.z, e.yaw, true);
          if (b.clip === "cleave" || b.clip === "crush" || b.clip === "mace3" || b.clip === "pole4" || b.clip === "great3") fx.slam(p.x + sx * 1.25, p.y, p.z + sz * 1.25, 0.5), sound.land(true), p === p0 && ((now.shake = 0.05), (now.shakeX = 0.2), (now.shakeZ = 1));
        } };
      } else if (b.pull) hero.pending = { t: b.from, go: () => (fx.thrust(p.x, p.y, p.z, e.yaw), sound.swing(true, heavy)) };
      else if (b.clip === "pole3") hero.pending = { t: b.from, go: () => (fx.thrust(p.x, p.y, p.z, e.yaw), sound.swing(true, heavy)) };
      else if (b.kind === "blunt") hero.pending = { t: b.from, go: () => sound.shove() };
      else if (!b.plunge) hero.pending = { t: b.from + (thrust ? 0.03 : 0.005), go: () => (thrust ? fx.thrust(p.x, p.y, p.z, e.yaw) : fx.slash(p.x, p.y, p.z, e.yaw, b.clip === "cut2"), sound.swing(thrust, heavy), (p.blade.hot > 0 || p.blade.burn > 0) && fx.sparks(p.x - Math.sin(e.yaw) * 1.2, p.y + 0.8, p.z - Math.cos(e.yaw) * 1.2, 4)) };
      else hero.pending = { t: b.from, go: () => sound.swing(true, heavy) };
    } else if (e.type === "parry") {
      const own = p;
      fx.sparks(p.x - Math.sin(p.yaw) * 0.6, p.y + 1, p.z - Math.cos(p.yaw) * 0.6, 18), sound.bump(12), number(p.x, p.z, "막았다", "crit", p.y);
      hero.pending = { t: TICK * 3, go: () => (fx.slash(own.x, own.y, own.z, own.yaw, false), sound.swing(false)) };
    } else if (e.type === "guarded") {
      fx.sparks(p.x - Math.sin(p.yaw) * 0.6, p.y + 0.9, p.z - Math.cos(p.yaw) * 0.6, e.broke ? 20 : 10), sound.bump(e.broke ? 16 : 11), number(p.x, p.z, e.broke ? "무너졌다" : "막았다", e.broke ? "weak" : "crit", p.y), p === p0 && ((now.shake = e.broke ? 0.12 : 0.05), (now.shakeX = 1), (now.shakeZ = 0));
    } else if (e.type === "board") {
      e.who === w.self && say(e.what === "ignite" ? "방패에 불이 붙었다. 물에 젖으면 꺼진다" : e.what === "broke" ? "방패가 부서졌다. 판자 3개와 끈 1개로 고친다" : "방패를 고쳤다");
      e.what === "broke" ? (sound.smash(false), fx.leaves(p.x, p.y + 0.8, p.z, 12, ["#a9744c", "#7d5240", "#b9cbe0"])) : e.what === "ignite" ? sound.ignite() : sound.work();
    } else if (e.type === "cast") {
      const hue = SPELLS[HUE[e.spell] ?? ""], fx0 = -Math.sin(p.yaw), fz0 = -Math.cos(p.yaw);
      if (hue) fx.motes(p.x + fx0 * 0.7, p.y + 0.8, p.z + fz0 * 0.7, 9, hue);
      e.spell === "thorn" ? (sound.tug(), fx.leaves(p.x + fx0 * 2, p.y + 0.5, p.z + fz0 * 2, 10, SPELLS.leaf)) : e.spell === "roots" ? sound.dig() : e.spell === "smoke" ? sound.shove() : e.spell === "knife" ? sound.swing(true, 1.3) : e.spell === "smite" ? sound.got(1) : e.spell === "roar" ? (sound.boom(), e.who === w.self && ((now.shake = 0.08), (now.shakeX = 1), (now.shakeZ = 0.4))) : HUE[e.spell] === "song" ? (sound.got(0), sound.got(2)) : HUE[e.spell] === "fire" ? sound.ignite() : HUE[e.spell] === "frost" ? sound.frost() : sound.glow();
    } else if (e.type === "fizzle") fx.motes(e.x, e.y, e.z, 10, SPELLS[e.kind === "ball" ? "fire" : e.kind === "knife" ? "smoke" : e.kind]), e.kind === "knife" && sound.bump(3);
    else if (e.type === "ray") rays.push({ x: e.x, y: e.y, z: e.z, t: 0 }), fx.motes(e.x, e.y + 0.3, e.z, 14, SPELLS.holy), sound.got(1);
    else if (e.type === "bless") { const o = w.players.find((q) => q.id === e.who); if (o) fx.motes(o.x, o.y + 0.4, o.z, 20, SPELLS.holy), sound.got(1); }
    else if (e.type === "wave") { const o = w.players.find((q) => q.id === e.who); if (o) for (let k = 0; k < 14; k++) { const a = o.yaw + (k / 13 - 0.5) * Math.min(6.28, e.arc), d = e.r * (0.45 + 0.5 * ((k * 7) % 5) / 5); fx.motes(o.x - Math.sin(a) * d, o.y + 0.5, o.z - Math.cos(a) * d, 2, o.act === "blow" && o.move?.art === "roar" ? ["#ffe08a", "#f5792a"] : SPELLS.song); } }
    else if (e.type === "hexed") fx.motes(body(e.target).x, body(e.target).y + 0.5, body(e.target).z, 20, SPELLS.dark), sound.glow();
    else if (e.type === "leech") { for (let k = 0; k < 8; k++) fx.motes(p.x + (e.x - p.x) * (k / 8), e.y + 0.2, p.z + (e.z - p.z) * (k / 8), 2, ["#e2504d", "#8a5cc0", "#ffaca0"]); sound.jelly(0.7); }
    else if (e.type === "nock") sound.creak(false);
    else if (e.type === "shot") sound.swing(true, 1.25), fx.dust(e.x, e.z, p.y);
    else if (e.type === "thunk") Math.hypot(e.x - p0.x, e.z - p0.z) < 14 && sound.bump(e.hard ? 6 : 3), e.hard && fx.sparks(e.x, e.y, e.z, 5);
    else if (e.type === "snap") fx.leaves(e.x, e.y, e.z, 4, ["#c89a5e", "#a9744c", "#e2504d"]);
    else if (e.type === "roll") (hero.pending = null), sound.roll(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "jump") sound.jump(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "land") (hero.pending = null), sound.land(), fx.dust(p.x, p.z, p.y);
    else if (e.type === "slam") sound.land(true), fx.slam(p.x, p.y, p.z), (now.shake = 0.09), (now.shakeX = 0.3), (now.shakeZ = 1);
    else if (e.type === "shove") sound.shove();
    else if (e.type === "throw") sound.shove();
    else if (e.type === "uproot") {
      // 자리에 있던 모습을 걷고, 같은 자리에서 들려 오르게 한다
      const n = fixAt(e.target);
      if (n >= 0 && n < farm.fixed.length) scarOf(n).hide = true;
      yard(w), propOf(e.body)?.stand.position.set(e.x, e.y, e.z);
      fx.dust(e.x, e.z, e.y), body(e.body).kind === "bush" || body(e.body).kind === "sign" || body(e.body).kind === "mailbox" ? (sound.tug(), fx.leaves(e.x, 0.15, e.z, 14, ["#7d5240", "#5e3a2e", "#a9744c"])) : sound.lift();
    } else if (e.type === "tow") { const o = e.target < 0 ? w.players.find((q) => q.id === -e.target) : body(e.target); sound.tug(), o && fx.dust(o.x, o.z, o.y); }
    else if (e.type === "pound") sound.bump(e.power), fx.dust(e.x, e.z, e.y), e.who === w.self && (now.shake = Math.max(now.shake, 0.02 + e.power * 0.005));
    else if (e.type === "lift" || e.type === "put") {
      const d = propOf(e.target);
      if (d?.stand.visible) moving.set(e.target, { t: 0, from: d.stand.position.clone() });
      sound.lift();
    }
    else if (e.type === "full") say("내려놓을 자리가 없다");
    else if (e.type === "bed") sound.work(), fx.dust(e.x, e.z), e.bed === "paddy" && (sound.splash(), fx.drip(e.x, 0.3, e.z, 10, 0.7));
    else if (e.type === "many") number(e.x, e.z, `+${e.n}`, "heal", 0.2);
    else if (e.type === "giant") say(`밤사이 큰 작물로 뭉쳤다: ${ITEM[e.crop as Item].name}`, 6);
    else if (e.type === "heavy") say(`너무 무겁다 (${e.mass}kg, ${e.limit}kg까지)`);
    else if (e.type === "near") area === -1 && (sound.cry(e.kind, 0.45), say({ crow: "까마귀 소리가 들린다", gorani: "숲에서 비명 같은 소리가 들린다", boar: "숲에서 거친 콧김 소리가 들린다", bear: "숲에서 낮게 으르렁거리는 소리가 들린다. 불을 피워 두는 것이 좋다" }[e.kind], 5));
    else if (e.type === "cry") { const b = body(e.target); sound.cry(e.kind, Math.max(0.3, loudness(b.x, b.z))); }
    else if (e.type === "warn") {
      const b = body(e.target), near = loudness(b.x, b.z);
      // 크게 우는 것은 일어설 때와 포효할 때만이다. 나머지는 짧게 으르렁거린다
      e.act === "roar" ? 0 : e.act === "maul" || e.kind === "boar" ? sound.cry(e.kind, near) : sound.growl(near);
      const hint = { charge: "멧돼지가 땅을 긁는다. 달려오면 옆으로 피한다", gore: "", maul: "곰이 일어섰다. 뒤로 물러난다", swipe: "곰이 앞발을 든다. 두 번 휘두른다", roar: "곰이 성났다", pounce: "곰이 몸을 낮춘다. 달려와 덮친다" }[e.act];
      if (hint && Math.hypot(b.x - p.x, b.z - p.z) < 8) once(e.target, e.act) && say(hint, 3);
    }
    else if (e.type === "furnished") {
      sound.work(), sound.bump(e.put ? 6 : 3), fx.dust(e.x, e.z, 0);
      // 집어 든 가구는 바로 손에 잡혀, 가리키는 데에 놓인다. 놓여 있던 방향을 이어 간다
      if (e.who === w.self && !e.put) spinTo(e.turn), bag.hold(e.item, w.me);
    }
    else if (e.type === "sat") { const who = w.players.find((q) => q.id === e.who); if (who) sound.lift(); if (e.who === w.self) say("움직이면 일어난다", 2.5); }
    else if (e.type === "travel") {
      // 먼 데로 옮겨 갔으니 그 사이를 이어 그리지 않는다
      const who = w.players.find((q) => q.id === e.who), h = e.who === w.self ? myself : others.get(e.who);
      if (who && h) (h.ox = who.x), (h.oy = who.y), (h.oz = who.z);
      if (e.who === w.self) (now.veil = 1), view.set(p.x, 0.7, p.z), controls.drop(), sound.creak(true), say(e.name, 3), autosave();
    }
    else if (e.type === "bought") { if (e.who === w.self) sound.got(2), say(`${ITEM[e.item].name} ${e.n}개를 샀다. ${e.gold}골드`, 2.5); }
    else if (e.type === "cured") { if (e.who === w.self) sound.got(2), fx.motes(p.x, p.y + 0.6, p.z, 10, ["#9fe08a", "#d8f5b0"]), say(`말끔히 나았다. ${e.gold}골드`, 3); }
    else if (e.type === "rebuilt") { sound.work(), sound.bump(8); for (let k = -2; k <= 2; k++) fx.dust(e.x + k * 0.3, e.z + k * 0.1, 0); if (Math.hypot(e.x - p.x, e.z - p.z) < 8) say(!e.whole ? "상한 돌담을 손봤다" : e.all ? "무너진 돌담을 모두 막았다. 이제 멧돼지와 곰만 들이받으러 온다" : "무너진 돌담을 고쳤다. 이쪽으로는 들어오지 못한다", 5); }
    else if (e.type === "batter") { sound.cry(e.kind, Math.max(0.3, loudness(e.x, e.z))), sound.bump(16); for (let k = -2; k <= 2; k++) fx.dust(e.x + k * 0.3, e.z + k * 0.1, 0); say(`${NAMES[e.kind]}${e.kind === "bear" ? "이" : "가"} 고친 돌담을 ${e.fell ? "들이받아 무너뜨렸다" : "들이받다가 돌아갔다. 돌담이 상했다"}`, 6); }
    else if (e.type === "reel") { const b = body(e.target); fx.motes(b.x, b.y + b.h, b.z, 12, ["#ffe08a", "#fff4cf"]), fx.dust(b.x, b.z, b.y), sound.dull(); if (Math.hypot(b.x - p.x, b.z - p.z) < 9 && once(e.target, "reel")) say(`${NAMES[b.kind]}${b.kind === "bear" ? "이" : "가"} 비틀거린다. 지금이 칠 때다`, 3); }
    else if (e.type === "spook") { const b = body(e.target); fx.dust(b.x, b.z, b.y); }
    else if (e.type === "vault") { const b = body(e.target); fx.dust(b.x, b.z, 0); }
    else if (e.type === "charge") {
      const b = body(e.target), act = e.act;
      // 치는 때마다의 소리와 먼지. 그사이 쓰러지거나 비틀거리면 나지 않는다
      const then = (t: number, f: (x: number, z: number) => void) => setTimeout(() => { const l = b.life; if (b.gone > 0 || l?.mood !== "charge" || l.act !== act) return; const [dx, dz] = dirOf(l.yaw); f(b.x + dx * (b.r + 0.6), b.z + dz * (b.r + 0.6)); }, t * 1000);
      const quake = (n: number) => { if (Math.hypot(b.x - p.x, b.z - p.z) < 7) (now.shake = Math.max(now.shake, n)), (now.shakeX = 0.3), (now.shakeZ = 1); };
      if (act !== "roar" && act !== "gore") fx.dust(b.x, b.z, b.y);
      if (act === "charge") sound.shove();
      else if (act === "gore") sound.swing(true, 0.8);
      else if (act === "swipe") for (const [t, flip] of [[0.12, false], [0.6, true]] as const) then(t, () => { sound.swing(false, 0.6); fx.slash(b.x, b.y + 0.9, b.z, b.life!.yaw, flip); });
      else if (act === "roar") sound.cry("bear", Math.max(0.35, loudness(b.x, b.z))), then(0.28, () => { quake(0.09); for (let k = 0; k < 10; k++) fx.dust(b.x + Math.cos(k * 0.63) * 1.9, b.z + Math.sin(k * 0.63) * 1.9, b.y); });
      else then(act === "maul" ? 0.28 : 0.54, (x, z) => { fx.slam(x, b.y, z), sound.land(true), quake(0.12); });
    }
    else if (e.type === "flap") { const b = body(e.target); sound.near = loudness(b.x, b.z), sound.flap(), (sound.near = 1), fx.leaves(b.x, b.y + 0.3, b.z, 5, ["#4a4763", "#6a6390"]); }
    else if (e.type === "munch") { const b = body(e.target); e.kind === "boar" ? (fx.dust(b.x - Math.sin(b.life!.yaw) * 0.6, b.z - Math.cos(b.life!.yaw) * 0.6, 0), Math.hypot(b.x - p.x, b.z - p.z) < 9 && sound.dig()) : fx.leaves(b.x - Math.sin(b.life!.yaw) * 0.5, 0.25, b.z - Math.cos(b.life!.yaw) * 0.5, 4, ["#5fa84f", "#7cc25e"]); }
    else if (e.type === "eaten") { fx.leaves(e.x, 0.3, e.z, 12, e.kind === "boar" ? ["#5b4334", "#7a5b43"] : ["#5fa84f", "#7cc25e"]); if (e.crop) Math.hypot(e.x - p.x, e.z - p.z) < 14 && say(`${NAMES[e.kind]}${e.kind === "bear" ? "이" : "가"} ${e.kind === "bear" ? `${CROPS[e.crop].name} 나무를 흔들었다` : `${withEul(CROPS[e.crop].name)} ${e.kind === "gorani" ? "뜯어 먹었다" : "먹어 치웠다"}`}`, 3); }
    else if (e.type === "singe") e.done ? (fx.sparks(e.x, e.y + 0.1, e.z, 8), Math.hypot(e.x - p.x, e.z - p.z) < 7 && say(`${ITEM[e.item].name}${withEul(ITEM[e.item].name).endsWith("을") ? "이" : "가"} 불에 탔다`, 3)) : fx.sparks(e.x, e.y + 0.1, e.z, 2);
    else if (e.type === "trashed") e.who === w.self && (sound.bump(4), say(`${ITEM[e.item].name} ${e.n}개를 버렸다. 쓰레기통을 누르면 되찾는다`, 3));
    else if (e.type === "balk") Math.hypot(e.x - p.x, e.z - p.z) < 18 && say("까마귀가 밭에 내려앉지 못한다", 3);
    else if (e.type === "barge") fx.dust(p.x, p.z, p.y), sound.shove(), e.who === w.self && say("고라니가 밀치고 지나갔다", 3);
    else if (e.type === "adopted") e.who === w.self && (sound.got(1), say("값을 치렀다. 내일 아침 농장에 와 있다", 5));
    else if (e.type === "crows") { const b = body(e.target), g = herd.get(b.id), d = Math.hypot(b.x - p.x, b.z - p.z); if (g) g.crow = performance.now() + 1700; if (area === -1 && d < 40) sound.cry("cock", Math.max(0.12, 1 - d / 34)); }
    else if (e.type === "laid0") { const b = body(e.target), d = Math.hypot(b.x - p.x, b.z - p.z); if (area === -1 && d < 14) sound.cry("cackle", 1 - d / 16), fx.leaves(e.x, 0.4, e.z, 5, ["#ecc874", "#f3ece0"]), d < 7 && say(`${b.life!.hen!.name}가 계란을 낳았다`, 3); }
    else if (e.type === "petted") { const b = body(e.target); fx.motes(b.x, b.y + b.h, b.z, 9, ["#f7b3c8", "#e2504d", "#ffd9e4"]), sound.cry(b.kind === "goat" ? "goat" : b.kind === "sheep" ? "sheep" : w.ageOf(b) < YOUNG ? "chick" : "cluck", 0.8, b.size); }
    else if (e.type === "bleats") { const b = body(e.target), d = Math.hypot(b.x - p.x, b.z - p.z); if (area === -1 && d < 16) sound.cry(b.kind === "goat" ? "goat" : "sheep", 0.7 * (1 - d / 18), b.size); }
    else if (e.type === "yielded") { const b = body(e.target), wool = e.item === "wool"; fx.leaves(b.x, b.y + 0.6, b.z, wool ? 16 : 6, wool ? ["#f1eadb", "#ffffff", "#d8cbb8"] : ["#ffffff", "#e8f0ff"]), e.who === w.self && (sound.got(0), number(p.x, p.z, `${ITEM[e.item].name} +${e.n}`, "heal", 0.2)); }
    else if (e.type === "collected") e.who === w.self && (sound.got(0), number(p.x, p.z, `계란 +${e.n}`, "heal", 0.2));
    else if (e.type === "faint") { const b = body(e.target); fx.dust(b.x, b.z, b.y), sound.bump(6), Math.hypot(b.x - p.x, b.z - p.z) < 11 && say(`${NAMES[b.kind]}${b.kind === "bear" ? "이" : "가"} 쓰러졌다. 조금 쉬면 일어난다`, 4); }
    else if (e.type === "rise") { const b = body(e.target); fx.motes(b.x, b.y + 0.6, b.z, 8, HOLY); }
    else if (e.type === "spawn" || e.type === "hop" || e.type === "crouch" || e.type === "leap" || e.type === "splat" || e.type === "slain") {
      const b = body(e.target), g = gelOf(e.target), near = Math.hypot(b.x - p.x, b.z - p.z) < 11;
      if (e.type === "splat") {
        if (near) sound.splat(), (now.shake = Math.max(now.shake, 0.05)), (now.shakeX = 0.2), (now.shakeZ = 1);
        if (g) g.vy = -7;
        fx.goo(b.x, 0.2, b.z, 0, 0, 16, b.life!.soak);
      } else if (e.type === "slain" && !g && b.kind !== "slime") {
        const q = herd.get(b.id);
        if (q) q.fell = 0;
        fx.dust(b.x, b.z, b.y), fx.slam(b.x, b.y, b.z, 0.5), sound.bump(b.kind === "bear" ? 16 : b.kind === "crow" ? 3 : 10), sound.crit(), b.kind === "crow" ? fx.leaves(b.x, b.y + 0.4, b.z, 14, ["#4a4763", "#6a6390"]) : 0;
        if (near) say(`${NAMES[b.kind]}${b.kind === "bear" ? "을" : "를"} 쓰러뜨렸다`, 3);
      } else if (e.type === "slain") {
        sound.splat(), sound.crit();
        fx.goo(b.x, 0.4, b.z, 0, 0, 34, b.life!.soak), fx.slam(b.x, 0, b.z);
        if (g) (g.id = -1), (g.actor.group.visible = false);
      } else if (e.type !== "spawn" && near) sound.jelly(e.type === "crouch" ? 0.7 : e.type === "leap" ? 1.3 : 1);
    } else if (e.type === "got") sound.got(e.loot === "core" ? 1 : 0), fx.sparks(p.x, p.y + 0.9, p.z, 3), e.n && number(p.x, p.z, `+${e.n}`, "heal", 0.2);
    else if (e.type === "first") e.who === w.self && say(`도감에 새로 적었다: ${CROPS[e.crop].name}`, 4);
    else if (e.type === "hit") {
      const foe = !!body(e.target).life && familyOf(body(e.target)).soaks, g = gelOf(e.target);
      fx.hit(e.x, e.y, e.z, e.dx, e.dz, e.precise && !e.weak);
      if (foe) fx.goo(e.x, e.y + 0.4, e.z, e.dx, e.dz, e.crit ? 20 : e.weak ? 4 : 10, body(e.target).life!.soak);
      if (g) (g.vy += e.crit ? -9 : e.weak ? -3 : -6), (g.pop = e.crit ? 1 : 0.4);
      if (e.crit) fx.sparks(e.x, e.y + 0.4, e.z, 16), sound.crit();
      else if (e.weak) sound.dull(), sound.jelly(0.8);
      if (e.fire) fx.sparks(e.x, e.y + 0.9, e.z, 8);
      if (!e.weak && !e.crit) sound.hit(e.precise);
      number(e.x, e.z, String(e.amount), e.crit ? "crit" : e.weak ? "weak" : e.kind, e.y);
      if (p.weapon.tool && fix >= 0) sound.chop(body(e.target).mat === "stone");
      if (e.fire) number(e.x + 0.3, e.z, `+${e.fire}`, "fire", e.y - 0.3);
      (now.shake = e.crit ? 0.12 : e.weak ? 0.02 : e.precise ? 0.075 : 0.045), (now.shakeX = e.dx), (now.shakeZ = e.dz);
      propOf(e.target)?.actor.flash(1);
    } else if (e.type === "bump") sound.bump(e.power), e.power > 5 && fx.dust(e.x, e.z, e.y);
    else if (e.type === "cut") fx.cut(e.x, e.y, e.z, e.x - p.x, e.z - p.z), sound.cut(), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "ash" && wild(e.target) < 0) fx.scorch(e.x, 0, e.z, 0.7), fx.smoke(e.x, e.y + 0.3, e.z), fx.ash(e.x, e.y + 0.3, e.z);
    else if (e.type === "ash") fx.char(e.x, e.y, e.z), fx.ash(e.x, e.y, e.z), growing.delete(wild(e.target)), farm.grow(wild(e.target), 0);
    else if (e.type === "broke") {
      const m = body(e.target).mat;
      fx.shards(e.x, e.y, e.z, m === "clay" ? "clay" : m === "stone" ? "stone" : "wood");
      sound.smash(m === "clay");
      now.shake = Math.max(now.shake, 0.06);
    } else if (e.type === "grow") wild(e.target) >= 0 ? growing.set(wild(e.target), 0) : fx.dust(e.x, e.z, e.y);
    else if (e.type === "scorch") fix < 0 && !plant && number(body(e.target).x, body(e.target).z, String(e.amount), "fire");
    else if (e.type === "hurt") number(p.x, p.z, String(e.amount), "me", p.y), e.amount > 4 && (sound.hurt(), (now.pain = 1), (now.shake = 0.08), (now.shakeX = 1), (now.shakeZ = 0.3));

    else if (e.type === "spent") sound.spent();
    else if (e.type === "splash") {
      const q = w.puddles.find((r) => r.id === e.puddle);
      if (q) fx.splash(e.x, q.y ?? 0, e.z, q.liquid === "oil");
      sound.splash();
    } else if (e.type === "change") {
      const at = e.what === "body" ? body(e.id) : p, y = at.y + (e.what === "blade" ? 0.6 : 0.2);
      if (e.change === "ignite" && e.what === "blade") (muted || (now.stoke = false)), sound.flare(), fx.sparks(p.x, p.y + 0.8, p.z, 16), say("날에 불이 붙었다");
      else if (e.change === "ignite") {
        if (e.what === "player") say("몸에 불이 붙었다! 구르거나, 물을 붓거나, 물에 들어가면 꺼진다");
        if (e.what !== "body" || body(e.id).kind !== "grass" || e.id % 4 === 0) Math.hypot(at.x - p.x, at.z - p.z) < 12 && sound.ignite();
      } else if (e.change === "freeze") {
        if (e.what === "player") say("몸이 얼어붙었다");
        fx.ice(at.x, 0.5, at.z);
      } else if (e.change === "melt") fx.steam(at.x, y, at.z);
      else if (e.change === "glow") (muted || (now.stoke = false)), sound.glow(), fx.sparks(p.x, p.y + 0.7, p.z, 12), say("날이 달궈졌다");
      else if (e.change === "hiss") sound.hiss(), fx.steam(at.x, y, at.z), fx.steam(at.x + 0.3, y + 0.2, at.z);
      else if (e.change === "out") e.what === "body" && body(e.id).kind === "grass" ? 0 : fx.smoke(at.x, y, at.z), sound.cut();
      else if (e.change === "dry") fx.steam(at.x, y, at.z);
    }
  } catch (err) {
    console.error(e.type, err);
  } finally {
    if (muted) (now.shake = after.shake), (now.pain = after.pain);
    else if (now.shake > after.shake) now.shake = after.shake + (now.shake - after.shake) * sound.near;
    sound.near = 1;
    muted = false;
  }
  for (const h of [myself, ...others.values()]) {
    const p = w.players.find((q) => q.id === h.id);
    if (!p || p.act !== "blow") h.pending = null;
    else if (h.pending && p.still <= 0 && (h.pending.t -= TICK) <= 0) { const v = h.me.group.position; (sound.near = h === myself ? 1 : loudness(v.x, v.z)), ((q) => ((h.pending = null), q.go()))(h.pending), (sound.near = 1); }
  }
  acting(myself);
}
function sprigEvent(e: World["events"][number], b: Body): void {
  const v = sprig(b.id), tint = ["#63b257", "#8cc653", "#a5d177"];
  if (e.type === "grow") Object.assign(v, { char: 0, gone: 0, shake: 0, back: 0 });
  else if (e.type === "cut") fx.leaves(b.x, 0.3, b.z, 10, tint), sound.cut();
  else if (e.type === "ash") fx.scorch(b.x, 0, b.z, 0.5), fx.ash(b.x, 0.2, b.z), fx.smoke(b.x, 0.3, b.z, 0.4), Object.assign(v, { char: 0, gone: 0 });
  else if (e.type === "till") sound.dig(), fx.dust(e.x, e.z), fx.leaves(e.x, 0.1, e.z, 12, ["#7d5240", "#5e3a2e", "#a9744c"]);
}

// ---- 일: 시작할 때와 결과가 나는 때의 소리와 이펙트
function jobStart(deed: keyof typeof JOBS): void {
  if (deed === "till") sound.swing(false);
  else if (deed === "cook") sound.crackle(0.6);
}
function jobDone(deed: keyof typeof JOBS, target: number, w: World, p: Player): void {
  const b = w.bodies[target], j = p.job, x = j?.x ?? p.x, z = j?.z ?? p.z, [fx0, fz0] = [p.x + (x - p.x) * 0.6, p.z + (z - p.z) * 0.6];
  if (deed === "harvest") {
    const name = b.fix!.name as keyof typeof CROPS;
    sound.pluck(name);
    const c = CROPS[name];
    if (c.clip === "pull" || c.clip === "dig") fx.dust(b.x, b.z, 0), fx.leaves(b.x, 0.15, b.z, 14, ["#7d5240", "#5e3a2e", "#a9744c"]);
    else if (c.clip === "fish") sound.splash(), fx.drip(b.x, 0.4, b.z, 12, 0.8);
    else fx.leaves(b.x, c.form === "tree" ? 2 : c.h * 0.7, b.z, c.form === "tree" ? 18 : 8, ["#63b257", "#8cc653", c.sort === "flower" ? "#f7b0d0" : "#9fd76c"]);
    if (!c.many && c.form !== "tree" && !b.giant) number(b.x, b.z, "+1", "heal", 0.2);
  } else if (deed === "fill") sound.splash(), dabble(fx0, fz0), fx.drip(fx0, 0.9, fz0, 12, 0.8), say(p.can >= CAN ? "물뿌리개를 가득 채웠다" : `물뿌리개에 ${p.can}번 뿌릴 물을 담았다`);
  else if (deed === "draw") {
    const oil = w.bodies[p.hold]?.fill?.liquid === "oil";
    sound.splash(), fx.drip(fx0, 0.8, fz0, 18, 1, 1, oil);
  } else if (deed === "wash") sound.splash(), dabble(fx0, fz0), fx.drip(p.x, p.y + 1.6, p.z, 16, 0.9);
  else if (deed === "ship") sound.work(), muted || paused() || bag.show("ship");
  else if (deed === "open") sound.work(), peeked.set(target, performance.now() + 1400), muted || paused() || bag.show("chest", target);
  else if (deed === "read") sound.lift(), peruse(w, w.bodies[p.job?.target ?? -1] ?? null);
  else if (deed === "sleep") sound.work();
  else if (deed === "cook") sound.hiss(), fx.smoke(x, 0.8, z, 0.5);
  else if (deed === "rot" || deed === "dig") sound.dig(), fx.leaves(x, 0.7, z, 10, deed === "dig" ? ["#3d2c23", "#4d3a29", "#61492f"] : ["#7fb04f", "#ecc874", "#4f8a45"]);
  else if (deed === "stoke") sound.crackle(1), fx.sparks(x, 0.5, z, 14);
  else if (deed === "raze") sound.dig(), fx.dust(x, z, 0), fx.leaves(x, 0.15, z, 14, ["#7d5240", "#5e3a2e", "#a9744c"]);
  else if (deed === "snuff") sound.hiss(), fx.smoke(x, 0.4, z, 0.5), fx.dust(x, z, 0);
  else if (deed === "coat") sound.work(), fx.drip(p.x - Math.sin(p.yaw) * 0.4, p.y + 0.8, p.z - Math.cos(p.yaw) * 0.4, 8, 0.6, 1, true);
  else if (deed === "plant") sound.work(), fx.leaves(x, 0.1, z, 6, ["#7d5240", "#a9744c"]);
  else if (deed === "water") sound.drip();
}
