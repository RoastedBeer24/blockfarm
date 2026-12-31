// 닭의 한살이: 아침에 닭장을 나가 풀밭을 쪼고, 비가 오거나 해가 지면 들어와 횃대에서 잔다. 암탉은 둥지에 계란을 낳고,
// 수탉이 있으면 유정란이 된다. 둥지에 남겨 둔 유정란은 암탉이 품고, 며칠 뒤 병아리가 깨어 어미를 따라다니며 자란다 (docs/chickens.md).
// 걷기와 길 찾기는 짐승류의 것(beast.ts)을 그대로 쓰고, 여기서는 무엇을 하러 갈지만 정한다. World에 붙는 함수들이다.
import { become, born } from "./creatures";
import { calm } from "./matter";
import { seasonOf } from "./season";
import { intoOf, isShed, outOf, SHEDS } from "./shed";
import { type Body, KINDS, type Life, type Player, TICK, yawOf } from "./types";
import { COST, isHerd, owned, RACK, ROOM } from "./stock";
import type { World } from "./world";

export interface Hen {
  name: string;
  /** 태어난 날, 사는 닭장의 번호 (없으면 -1). */
  day: number; home: number;
  /** 오늘 배를 채웠는가, 밖에서 쪼아 먹은 시간(초), 오늘 쓰다듬었는가, 친한 정도. */
  fed: boolean; out: number; pet: boolean; love: number;
  /** 오늘 계란을 낳을 시각. 0이면 낳지 않는다. */
  lay: number;
  /** 따라다니는 어미. */
  mum?: number;
  /** 하고 있는 일. */
  goal?: "eating" | "bath" | "sleep" | "";
  /** 올라앉은 자리: 둥지(낳기, 품기)나 횃대. */
  seat?: { why: "lay" | "brood" | "perch"; i: number; t: number };
  /** 마지막으로 운 날. */
  crowed?: number;
}
/** 둥지 하나: 계란마다 낳은 날과 유정란인가, 품고 있는 암탉과 품기 시작한 날. */
export interface Nest { eggs: [day: number, fertile: 0 | 1][]; hen?: number; since?: number }
/** 병아리, 중닭, 다 자란 닭이 되는 나이 (일). */
export const YOUNG = 3, GROWN = 6;
/** 품는 날수, 둥지 하나에 드는 계란, 모이통에 드는 모이, 사서 넣을 수 있는 수와 깨어난 것까지 사는 수. */
export const HATCH = 3, CLUTCH = 4, FEEDER = 20, BUY = 6, CROWD = 10;
/** 밖에서 이만큼(초) 쪼아 먹으면 배가 찬다. */
const FORAGE = 90;
export const PRICE = { hen: 150, cock: 120 };
/** 아침에 나서는 시각과 저녁에 돌아오는 시각. */
const RISE = 380, DUSK = 1110;
/** 자란 정도마다의 크기. */
export const sizeOf = (age: number): number => (age < YOUNG ? 0.5 : age < GROWN ? 0.76 : 1);
const HENS = ["데이지", "루비", "올리브", "클로버", "모카", "페퍼", "허니", "위니", "로티", "노라", "벨라", "피치"], COCKS = ["레오", "맥스", "루퍼스", "찰리", "오토", "브루노"];
/** 둥지, 횃대 앞의 자리 (닭장의 좌표). 맨 끝 둥지는 모이통을 비켜 선다. */
const front = (why: "lay" | "brood" | "perch", i: number): [number, number] => (why === "perch" ? [SHEDS.coop.perch![i][0], -0.2] : [Math.min(1.55, SHEDS.coop.nests![i][0]), -0.5]);

export const poultry = {
  ageOf(this: World, b: Body): number { return b.life?.hen ? Math.max(0, this.day - b.life.hen.day) : 99; },
  /** 그 닭의 집. 없어졌으면 없다. */
  coopOf(this: World, h: Hen): Body | undefined { const s = this.bodies[h.home]; return s && isShed(s) && s.gone <= 0 ? s : undefined; },
  /** 농장에서 기르는 닭들. */
  flock(this: World): Body[] { return this.solid.filter((b) => b.life?.hen && b.gone <= 0); },
  /** 닭 한 마리가 더 들어갈 닭장. most까지 산다. 오기로 한 닭도 셈한다. */
  spare0(this: World, most: number, wait = true): Body | undefined {
    const all = this.flock(), coming = wait ? this.comers.filter((c) => !c.kind).length : 0;
    let left = coming;
    for (const s of this.sheds) {
      if (s.gone > 0 || !s.nests) continue;
      const free = most - all.filter((b) => b.life!.hen!.home === s.id).length;
      if (free > left) return s;
      left -= Math.max(0, free);
    }
    return undefined;
  },
  /** 목장의 동물을 데려올 수 없는 까닭. 빈 글이면 된다. */
  adoptNote(this: World, b: Body): string {
    if (isHerd(b.kind)) { const cost = COST[b.kind][b.life?.male ? 1 : 0]; return !this.sheds.some((s) => s.gone <= 0 && s.fix!.name === "barn") ? "농장에 외양간을 먼저 짓는다" : !this.stall(ROOM) ? `외양간에 자리가 없다. 한 채에 ${ROOM}마리까지 데려온다` : this.money < cost ? `${cost}골드가 필요하다` : ""; }
    const cost = b.life?.male ? PRICE.cock : PRICE.hen;
    return !this.sheds.some((s) => s.gone <= 0 && s.nests) ? "농장에 닭장을 먼저 짓는다" : !this.spare0(BUY) ? `닭장에 자리가 없다. 한 채에 ${BUY}마리까지 데려온다` : this.money < cost ? `${cost}골드가 필요하다` : "";
  },
  /** 목장에서 고른 동물을 산다. 다음 날 아침 닭장이나 외양간에 와 있다. */
  adopt(this: World, p: Player, b: Body): void {
    if (!b.life?.kept || owned(b.life) || b.gone > 0) return;
    const no = this.adoptNote(b);
    if (no) return void this.events.push({ type: "lack", who: p.id, need: no });
    const herd = isHerd(b.kind) ? b.kind : undefined;
    this.money -= herd ? COST[herd][b.life.male ? 1 : 0] : b.life.male ? PRICE.cock : PRICE.hen;
    this.comers.push({ coat: b.life.coat ?? 0, male: !!b.life.male, ...(herd && { kind: herd }) }), (b.gone = 1e9);
    // 빈자리는 다음 날 채워진다
    const z = this.zones[b.life.zone];
    if (z) z.t = 1e9;
    this.events.push({ type: "adopted", who: p.id, target: b.id });
  },
  /** 농장의 닭을 세운다. */
  hatch0(this: World, x: number, z: number, day: number, home: number, coat: number, male: boolean, mum?: number): Body {
    const used = new Set(this.flock().map((b) => b.life!.hen!.name)), names = male ? COCKS : HENS, k = Math.floor(this.dice() * names.length), name = [...names.slice(k), ...names.slice(0, k)].find((n) => !used.has(n)) ?? ["작은", "큰", "어린", "착한"].flatMap((q) => names.map((n) => `${q} ${n}`)).find((n) => !used.has(n)) ?? names[k];
    const b = this.add("chicken", x, z);
    b.life = { ...born(x, z, -1, 0.4 + this.dice(), this.dice() * 6.28), kept: true, coat, male, hen: { name, day, home, fed: false, out: 0, pet: false, love: 0, lay: 0, ...(mum !== undefined && { mum }) } };
    return this.grow0(b), b;
  },
  /** 나이에 맞는 크기와 무게. */
  grow0(this: World, b: Body): void { const k = sizeOf(this.ageOf(b)), q = KINDS.chicken; (b.size = k), (b.r = q.r * (0.4 + 0.6 * k)), (b.h = q.h * k); },
  /** 둥지에서 품고 있는 자리. 없으면 -1. */
  broodAt(this: World, b: Body): number { return this.coopOf(b.life!.hen!)?.nests?.findIndex((n) => n.hen === b.id) ?? -1; },
  /** 어린 병아리를 데리고 있는가. */
  chicksOf(this: World, b: Body): Body[] { return this.flock().filter((o) => o.life!.hen!.mum === b.id && this.ageOf(o) < YOUNG); },
  /** 닭이 밖에 나가기 싫은 날씨인가. */
  foul(this: World): boolean { return this.pouring > 0.2 || this.snow > 0.35 || this.force("blizzard", "snow") > 0.3; },
  /** 1초에 두 번: 밖에서 쪼아 먹기, 수탉의 울음, 덤비는 짐승을 보고 놀라기. */
  henLife(this: World, b: Body, f: Life): void {
    const h = f.hen!;
    if (!f.hen!.seat && this.clock > RISE && this.clock < DUSK && this.snow < 0.35 && !this.housed(b.x, b.z)) h.out += 0.5;
    if (f.male && this.ageOf(b) >= GROWN && h.crowed !== this.day && this.clock > 364 + (b.id % 7) * 4 && this.clock < 700) (h.crowed = this.day), this.events.push({ type: "crows", target: b.id });
    const foe = h.seat ? undefined : this.solid.find((o) => o.life?.raid && o.gone <= 0 && o.kind !== "crow" && Math.hypot(o.x - b.x, o.z - b.z) < 5.5);
    if (foe) this.startle(b, foe.x, foe.z), (h.goal = "");
  },
  /** 자리에 올라앉는다. */
  henSit(this: World, b: Body, f: Life, why: "lay" | "brood" | "perch", i: number): void {
    (f.hen!.seat = { why, i, t: 0 }), (f.hen!.goal = ""), (f.path = []), become(f, "idle", 1e9), (b.vx = b.vy = b.vz = 0);
  },
  /** 내려온다. */
  henRise(this: World, b: Body, f: Life): void {
    const q = f.hen!.seat, s = this.coopOf(f.hen!);
    f.hen!.seat = undefined;
    if (q && !b.by) { if (s) [b.x, b.z] = outOf(s, ...front(q.why, q.i)); (b.y = 0), (b.vx = b.vy = b.vz = 0); }
    become(f, "idle", 0.4);
  },
  /** 올라앉아 있는 한 순간. */
  henSeated(this: World, b: Body, f: Life): void {
    const h = f.hen!, q = h.seat!, s = this.coopOf(h);
    if (!s || b.by || f.mood === "down" || s.state.burn > 0 || b.state.burn > 0) return this.henRise(b, f);
    const [u, v, y] = q.why === "perch" ? SHEDS.coop.perch![q.i] : SHEDS.coop.nests![q.i], [x, z] = outOf(s, u, v), [fx, fz] = outOf({ x: 0, z: 0, turn: s.turn }, 0, 1), k = 0.16;
    (b.x += (x - b.x) * k), (b.z += (z - b.z) * k), (b.y += (y - b.y) * k + Math.max(0, 0.05 - q.t * 0.2)), (b.vx = b.vy = b.vz = 0), (f.yaw = yawOf(fx, fz)), (q.t += TICK);
    const food = !h.fed && (s.feed ?? 0) > 0 && this.clock > RISE + 40 && this.clock < DUSK;
    if (q.why === "lay" && q.t > 12) return this.layEgg(b, f, s, q.i), this.henRise(b, f);
    // 품는 암탉은 하루에 한 번 모이를 먹으러 내려온다
    if (q.why === "brood" && (s.nests![q.i].hen !== b.id || (food && this.clock > 700))) return this.henRise(b, f);
    if (q.why === "perch" && this.clock > RISE + (b.id % 5) * 7 && this.clock < DUSK && q.t > 3 && (food || h.lay > 0 || !this.foul())) this.henRise(b, f);
  },
  layEgg(this: World, b: Body, f: Life, s: Body, i: number): void {
    const h = f.hen!, fertile = this.flock().some((o) => o.life!.male && o.life!.hen!.home === s.id && this.ageOf(o) >= GROWN) ? 1 : 0, n = h.love >= 8 && this.dice() < 0.2 ? 2 : 1;
    h.lay = 0;
    for (let k = 0; k < n && s.nests![i].eggs.length < CLUTCH; k++) s.nests![i].eggs.push([this.day, fertile]);
    this.events.push({ type: "laid0", target: b.id, x: b.x, z: b.z });
  },
  /** 다음에 할 일을 고른다. 갈 길을 잡았거나 할 일을 시작했으면 끝난다. */
  henAct(this: World, b: Body, f: Life): void {
    const h = f.hen!, now = this.clock, dark = now >= DUSK || now < RISE;
    let s = this.coopOf(h);
    // 집이 없으면 빈 닭장을 찾아든다
    if (!s && (s = this.spare0(CROWD, false))) h.home = s.id;
    const rest = (goal: Hen["goal"], wait: number): void => void ((h.goal = goal), become(f, "idle", wait));
    const to = (x: number, z: number, near = 0.3): boolean => {
      const way = this.route(b, x, z, near);
      if (way) (f.path = way), (f.stuck = 0), (h.goal = ""), become(f, "walk");
      return !!way;
    };
    /** 닭장 안의 자리로 간다. 다 왔으면 then을 한다. */
    const at = (u: number, v: number, then: () => void): boolean => { const [x, z] = outOf(s!, u, v); if (Math.hypot(b.x - x, b.z - z) < 0.42) return then(), true; return to(x, z); };
    if (h.goal === "eating") { if (s && (s.feed ?? 0) > 0 && !h.fed) s.feed!--, (h.fed = true); h.goal = ""; }
    const inside = !!s && this.housed(b.x, b.z) === s, chick = this.ageOf(b) < YOUNG;
    // 병아리는 어미 곁을 떠나지 않는다
    const mum = chick && h.mum !== undefined ? this.bodies[h.mum] : undefined;
    if (mum?.life?.hen && mum.gone <= 0) {
      const d = Math.hypot(mum.x - b.x, mum.z - b.z);
      if (d > 0.75) { const a = this.dice() * 6.28; if (to(mum.x + Math.cos(a) * 0.35, mum.z + Math.sin(a) * 0.35, 0.6)) return; }
      if (d < 1.2) { if (mum.life.hen.fed) h.fed = true; return rest(dark ? "sleep" : "", dark ? 3 : 0.5 + this.dice()); }
    }
    if (s) {
      const i = this.broodAt(b), foul = this.foul();
      if (!h.fed && (s.feed ?? 0) > 0 && now > RISE && now < DUSK + 40 && (inside || foul || now > 960 || now < 480)) { const k = b.id % 3; if (at(1.62, -0.25 + k * 0.4, () => rest("eating", 3.5))) return; }
      if (i >= 0 && at(...front("brood", i), () => this.henSit(b, f, "brood", i))) return;
      if (h.lay > 0 && now >= h.lay && i < 0) {
        const taken = new Set(this.flock().map((o) => o.life!.hen!).filter((o) => o.home === s!.id && o.seat && o.seat.why !== "perch").map((o) => o.seat!.i)), k = s.nests!.findIndex((n, j) => !taken.has(j) && n.hen === undefined && n.eggs.length < CLUTCH);
        // 빈 둥지가 없으면 오늘은 낳지 않는다
        if (k < 0) { if (!taken.size) h.lay = 0; }
        else if (at(...front("lay", k), () => this.henSit(b, f, "lay", k))) return;
      }
      if (dark || foul) {
        // 어린 병아리를 거느린 어미는 바닥에서 품고 잔다
        const low = chick || this.chicksOf(b).length > 0, taken = new Set(this.flock().filter((o) => o.life!.hen!.home === s!.id && o.life!.hen!.seat?.why === "perch").map((o) => o.life!.hen!.seat!.i)), k = SHEDS.coop.perch!.findIndex((_, j) => !taken.has((j + b.id) % SHEDS.coop.perch!.length)), i0 = (k + b.id) % SHEDS.coop.perch!.length;
        if (low || k < 0) { if (at(0.7, 0.2, () => rest(dark ? "sleep" : "", 4))) return; }
        else if (at(...front("perch", i0), () => this.henSit(b, f, "perch", i0))) return;
        // 문이 닫혀 들어가지 못하면 문 앞에서 기다린다
        if (!inside) { const [x, z] = this.doorOf(s, 0.7 + (b.id % 3) * 0.25); if (Math.hypot(b.x - x, b.z - z) > 0.8 && to(x, z, 0.6)) return; }
        return rest(dark ? "sleep" : "", 3);
      }
      if (inside) {
        // 문이 열려 있으면 나선다
        if (s.open) { const [x, z] = this.doorOf(s, 1.3 + this.dice() * 2.5); if (to(x + (this.dice() - 0.5) * 2, z + (this.dice() - 0.5) * 2, 0.6)) return; }
        const q = SHEDS.coop; if (to(...outOf(s, (this.dice() - 0.5) * (q.w - 1.4), (this.dice() - 0.3) * 1.2), 0.5)) return;
        return rest("", 2);
      }
    } else if (dark) return rest("sleep", 4);
    // 맑은 한낮에는 흙에 몸을 비빈다
    if (now > 660 && now < 860 && this.dice() < 0.14) return rest("bath", 7);
    const [cx, cz] = s ? this.doorOf(s, 3) : [b.x, b.z], a = this.dice() * 6.28, r = 1 + this.dice() * 2.2, far = Math.hypot(b.x - cx, b.z - cz) > 6.5, k = far ? 0.6 : 0;
    if (to(b.x + Math.cos(a) * r * (1 - k) + (cx - b.x) * k, b.z + Math.sin(a) * r * (1 - k) + (cz - b.z) * k, 0.6)) return;
    rest("", 1);
  },
  /** 하룻밤이 지났다: 미뤄 둔 계란을 낳고, 자라고, 품고, 깨고, 산 닭이 온다. */
  /** 앉은 채 저장했거나 밤을 넘겨 횃대나 둥지 속에 놓인 닭을 그 앞의 바닥으로 옮긴다. */
  unstick(this: World, b: Body): void {
    const s = this.housed(b.x, b.z), [x, z] = this.walls.settle(b.x, b.z, b.r, 0, b.h);
    if (!s?.nests || Math.hypot(x - b.x, z - b.z) < 0.01) return;
    [b.x, b.z] = outOf(s, Math.max(-2, Math.min(1.55, intoOf(s, b.x, b.z)[0])), -0.2);
  },
  henDawn(this: World): void {
    for (const b of this.flock()) {
      const f = b.life!, h = f.hen!, s = this.coopOf(h), home = !!s && (this.housed(b.x, b.z) === s || (!!s.open && !b.by));
      if (home && h.lay > 0) { const i = s!.nests!.findIndex((n) => n.hen === undefined && n.eggs.length < CLUTCH); if (i >= 0) this.layEgg(b, f, s!, i); }
      // 문이 열려 있었으면 밤에 스스로 들어와 잤다
      if (home && this.housed(b.x, b.z) !== s) [b.x, b.z] = outOf(s!, -1.2 + this.dice() * 2.4, 0.1 + this.dice() * 0.5);
      if (h.seat) this.henRise(b, f);
      const ate = h.fed || h.out > FORAGE;
      if (!home && s) { const n = s.nests!.find((q) => q.hen === b.id); if (n) (n.hen = undefined), (n.since = undefined); }
      Object.assign(h, { lay: 0, fed: false, out: 0, pet: false, goal: "", love: Math.max(0, h.love - (h.pet ? 0 : 0.5)) }), (b.state = calm()), (b.y = 0), (b.vx = b.vz = 0), (f.path = []), this.grow0(b), this.unstick(b);
      if (this.ageOf(b) >= YOUNG) h.mum = undefined;
      if (home && ate && !f.male && this.ageOf(b) >= GROWN && this.broodAt(b) < 0 && !this.chicksOf(b).length) h.lay = 400 + this.dice() * 160;
    }
    for (const s of this.sheds) if (s.gone <= 0 && s.nests) {
      const mine = this.flock().filter((b) => b.life!.hen!.home === s.id);
      s.nests.forEach((n) => {
        const hen = n.hen === undefined ? undefined : this.bodies[n.hen];
        if (hen && (hen.gone > 0 || !hen.life?.hen)) (n.hen = undefined), (n.since = undefined);
        if (n.hen !== undefined && this.day - n.since! >= HATCH) {
          const [x, z] = outOf(s, 0.7, 0.1);
          let k = 0;
          for (const [, fertile] of n.eggs) if (fertile && this.dice() < 0.9 && this.flock().filter((b) => b.life!.hen!.home === s.id).length < CROWD) { const coat = this.dice() < 0.5 ? hen!.life!.coat ?? 0 : Math.floor(this.dice() * 3); this.hatch0(x + Math.cos(k * 1.7) * 0.3, z + Math.sin(k * 1.7) * 0.3, this.day, s.id, coat, this.dice() < 0.5, n.hen), k++; }
          this.events.push({ type: "hatched", target: n.hen, n: k });
          Object.assign(hen!, { x, z }), (n.eggs = []), (n.hen = undefined), (n.since = undefined);
        } else if (n.hen === undefined && n.eggs.some((e) => e[1] && e[0] < this.day) && seasonOf(this.day) !== 3 && this.dice() < 0.7) {
          // 하룻밤 남겨 둔 유정란이 있으면 암탉 하나가 품기 시작한다. 겨울에는 품지 않는다
          const b = mine.find((q) => !q.life!.male && this.ageOf(q) >= GROWN && this.housed(q.x, q.z) === s && this.broodAt(q) < 0 && !this.chicksOf(q).length);
          if (b) (n.hen = b.id), (n.since = this.day), (b.life!.hen!.lay = 0), this.events.push({ type: "broods", target: b.id });
        }
      });
    }
    const came = this.comers.filter((c) => !c.kind);
    this.comers = this.comers.filter((c) => c.kind);
    for (const q of came) {
      // 산 것은 새끼가 태어나 좁아졌어도 들어온다
      const s = this.spare0(CROWD);
      if (!s) { this.comers.push(q); continue; }
      const b = this.hatch0(...outOf(s, -1.4 + this.dice() * 2.6, 0.1 + this.dice() * 0.6), this.day - GROWN - 4, s.id, q.coat, q.male);
      this.events.push({ type: "arrived", target: b.id });
    }
  },
  /** 쓰다듬는다. 하루에 한 번 친해진다. */
  petHen(this: World, p: Player, b: Body): void {
    const h = b.life?.hen ?? b.life?.stock;
    if (!h) return;
    if (!h.pet) (h.pet = true), (h.love = Math.min(20, h.love + 1.5));
    if (!b.life!.hen?.seat && b.life!.mood !== "down") become(b.life!, "idle", 1.6), (b.life!.path = []);
    this.events.push({ type: "petted", who: p.id, target: b.id });
  },
  /** 둥지의 계란을 꺼낸다. */
  collect(this: World, p: Player, x: number, z: number): void {
    const s = this.housed(x, z), i = s?.nests ? SHEDS.coop.nests!.findIndex(([u, v]) => { const [a, c] = outOf(s, u, v); return Math.hypot(a - x, c - z) < 0.1; }) : -1, n = s?.nests?.[i];
    if (!n || !n.eggs.length || (n.hen !== undefined && this.bodies[n.hen].life?.hen?.seat?.why === "brood")) return;
    p.bag.egg += n.eggs.length, this.gain(p, "farm", n.eggs.length * 2), this.events.push({ type: "collected", who: p.id, n: n.eggs.length });
    (n.eggs = []), (n.hen = undefined), (n.since = undefined);
  },
  /** 모이통이나 건초통을 채운다. */
  fillFeed(this: World, p: Player, x: number, z: number): void {
    const s = this.housed(x, z), n = s?.feed !== undefined ? Math.min(p.bag[s.nests ? "feed" : "hay"], (s.nests ? FEEDER : RACK) - s.feed) : 0;
    if (n <= 0) return;
    (p.bag[s!.nests ? "feed" : "hay"] -= n), (s!.feed = (s!.feed ?? 0) + n);
  },
};
