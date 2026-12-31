// 염소와 양의 한살이: 낮에는 외양간을 나가 풀을 뜯고, 비를 싫어하는 염소는 비가 오면, 양은 폭풍이 불면 들어오고, 밤에는 짚 위에 엎드려 잔다.
// 배와 목을 채운 암염소는 이틀마다 젖이 돌고, 양은 이레 만에 털이 다시 자란다. 암수가 함께 살면 새끼를 밴다 (docs/barn.md).
// 걷기와 길 찾기는 beast.ts를 그대로 쓰고, 여기서는 무엇을 하러 갈지만 정한다. World에 붙는 함수들이다.
import { become, born, CREATURES } from "./creatures";
import { calm } from "./matter";
import { isShed, outOf, SHEDS } from "./shed";
import { DASH } from "./stuff";
import { type Body, KINDS, type Life, type Player, yawOf } from "./types";
import type { World } from "./world";

export type Herd = "goat" | "sheep";
export interface Stock {
  name: string;
  /** 태어난 날, 사는 외양간의 번호 (없으면 -1). */
  day: number; home: number;
  /** 오늘 배를 채웠는가, 물을 마셨는가, 밖에서 풀을 뜯은 시간(초), 쓰다듬었는가, 친한 정도. */
  fed: boolean; drunk: boolean; out: number; pet: boolean; love: number;
  /** 젖을 짜거나 털을 깎은 뒤, 잘 먹고 마신 날의 수. */
  grown: number;
  /** 따라다니는 어미, 새끼를 낳을 날. */
  mum?: number; due?: number;
  goal?: "eating" | "drinking" | "sleep" | "";
}
/** 젖먹이, 어린 것, 다 자란 것이 되는 나이 (일). */
export const WEAN = 4, ADULT = 10;
/** 젖이 다시 도는 날과 털이 다 자라는 날. 깎은 뒤 이만큼은 홀쭉해 보인다. */
export const RIPE: Record<Herd, number> = { goat: 2, sheep: 7 }, BARE = 4;
/** 새끼를 배고 있는 날, 사서 넣는 수와 태어난 것까지 사는 수. */
export const CARRY = 5, ROOM = 6, FULL = 8;
/** 건초통과 물통에 드는 양, 한 마리가 하루에 마시는 물 (kg), 헌 짚이 쌓이는 수. */
export const RACK = 30, TANK = 30, DRINK = 2, MUCK = 12;
export const COST: Record<Herd, [female: number, male: number]> = { goat: [300, 240], sheep: [350, 280] };
const FORAGE = 90, RISE = 375, DUSK = 1110;
const EWES = ["클로이", "베티", "몰리", "이비", "소피", "틸리", "헤이즐리", "엠마", "포피", "트리시", "샐리", "카라"], BUCKS = ["토비", "바니", "퍼시", "헨리", "바질리오", "더피"];
export const isHerd = (k: string): k is Herd => k === "goat" || k === "sheep";
/** 기르는 동물인가 (닭, 염소, 양). */
export const owned = (f: Life | null | undefined): boolean => !!f && !!(f.hen || f.stock);
export const petName = (b: Body): string => b.life?.hen?.name ?? b.life?.stock?.name ?? "";
const Q = SHEDS.barn;

export const stock = {
  oldOf(this: World, b: Body): number { return b.life?.stock ? Math.max(0, this.day - b.life.stock.day) : 99; },
  barnOf(this: World, h: Stock): Body | undefined { const s = this.bodies[h.home]; return s && isShed(s) && s.gone <= 0 && s.fix!.name === "barn" ? s : undefined; },
  herds(this: World): Body[] { return this.solid.filter((b) => b.life?.stock && b.gone <= 0); },
  /** 한 마리가 더 들어갈 외양간. */
  stall(this: World, most: number, wait = true): Body | undefined {
    const all = this.herds();
    let left = wait ? this.comers.filter((c) => c.kind).length : 0;
    for (const s of this.sheds) {
      if (s.gone > 0 || s.fix!.name !== "barn") continue;
      const free = most - all.filter((b) => b.life!.stock!.home === s.id).length;
      if (free > left) return s;
      left -= Math.max(0, free);
    }
    return undefined;
  },
  /** 농장의 염소나 양을 세운다. */
  raise0(this: World, kind: Herd, x: number, z: number, day: number, home: number, coat: number, male: boolean, mum?: number): Body {
    const used = new Set(this.herds().map((b) => b.life!.stock!.name)), names = male ? BUCKS : EWES, k = Math.floor(this.dice() * names.length), name = [...names.slice(k), ...names.slice(0, k)].find((n) => !used.has(n)) ?? ["작은", "큰", "어린", "착한"].flatMap((q) => names.map((n) => `${q} ${n}`)).find((n) => !used.has(n)) ?? names[k];
    const b = this.add(kind, x, z);
    b.life = { ...born(x, z, -1, 0.4 + this.dice(), this.dice() * 6.28), kept: true, coat, male, stock: { name, day, home, fed: false, drunk: false, out: 0, pet: false, love: 0, grown: 0, ...(mum !== undefined && { mum }) } };
    return this.grow1(b), b;
  },
  /** 나이에 맞는 크기. */
  grow1(this: World, b: Body): void { const a = this.oldOf(b), k = a < WEAN ? 0.55 : a < ADULT ? 0.78 : 1, q = KINDS[b.kind]; (b.size = k), (b.r = q.r * k), (b.long = q.long! * k), (b.h = q.h * k); },
  /** 젖이나 털이 다 되었는가. */
  ripe(this: World, b: Body): boolean {
    const h = b.life?.stock;
    return !!h && isHerd(b.kind) && this.oldOf(b) >= ADULT && h.grown >= RIPE[b.kind] && (b.kind === "sheep" || !b.life!.male);
  },
  /** 털을 깎은 지 얼마 되지 않았는가. */
  shorn(this: World, b: Body): boolean { const h = b.life?.stock; return !!h && b.kind === "sheep" && this.oldOf(b) >= ADULT && h.grown < BARE; },
  lambsOf(this: World, b: Body): Body[] { return this.herds().filter((o) => o.life!.stock!.mum === b.id && this.oldOf(o) < WEAN); },
  /** 들어와 있고 싶은 날씨인가. 양은 두꺼운 털 덕에 웬만한 비는 맞고 다닌다. */
  shy0(this: World, b: Body): boolean { return this.snow > 0.35 || this.force("blizzard", "snow", "storm") > 0.3 || (b.kind === "goat" && this.pouring > 0.2); },
  /** 1초에 두 번: 풀 뜯기, 울음, 덤비는 짐승에게서 달아나기. */
  stockLife(this: World, b: Body, f: Life): void {
    const h = f.stock!;
    if (this.clock > RISE && this.clock < DUSK && this.snow < 0.35 && !this.housed(b.x, b.z)) h.out += 0.5;
    if (this.clock > 400 && this.clock < DUSK && this.dice() < 0.006) this.events.push({ type: "bleats", target: b.id });
    const foe = this.solid.find((o) => o.life?.raid && o.gone <= 0 && o.kind !== "crow" && Math.hypot(o.x - b.x, o.z - b.z) < 6);
    if (foe) this.startle(b, foe.x, foe.z), (h.goal = "");
  },
  /** 다음에 할 일을 고른다. */
  stockAct(this: World, b: Body, f: Life): void {
    const h = f.stock!, now = this.clock, dark = now >= DUSK || now < RISE;
    let s = this.barnOf(h);
    if (!s && (s = this.stall(FULL, false))) h.home = s.id;
    const rest = (goal: Stock["goal"], wait: number): void => void ((h.goal = goal), become(f, "idle", wait));
    const to = (x: number, z: number, near = 0.4): boolean => {
      const way = this.route(b, x, z, near);
      if (way) (f.path = way), (f.stuck = 0), (h.goal = ""), become(f, "walk");
      return !!way;
    };
    /** 외양간 안의 자리로 간다. 다 왔으면 벽 쪽(back)이나 앞을 보고 then을 한다. */
    const at = (u: number, v: number, back: boolean, then: () => void): boolean => {
      const [x, z] = outOf(s!, u, v);
      if (Math.hypot(b.x - x, b.z - z) > 0.5) return to(x, z);
      const [fx, fz] = outOf({ x: 0, z: 0, turn: s!.turn }, 0, back ? -1 : 1);
      return (f.yaw = yawOf(fx, fz)), then(), true;
    };
    if (h.goal === "eating") { if (s && (s.feed ?? 0) > 0 && !h.fed) s.feed!--, (h.fed = true); }
    else if (h.goal === "drinking" && s && (s.water ?? 0) >= DRINK && !h.drunk) (s.water! -= DRINK), (h.drunk = true);
    h.goal = "";
    const inside = !!s && this.housed(b.x, b.z) === s, baby = this.oldOf(b) < WEAN, foul = this.shy0(b), k = s ? this.herds().filter((o) => o.life!.stock!.home === s!.id).indexOf(b) : 0;
    // 젖먹이는 어미 곁에 붙어 젖을 먹는다
    const mum = baby && h.mum !== undefined ? this.bodies[h.mum] : undefined;
    if (mum?.life?.stock && mum.gone <= 0) {
      const d = Math.hypot(mum.x - b.x, mum.z - b.z);
      if (d > 1.3) { const a = this.dice() * 6.28; if (to(mum.x + Math.cos(a) * 0.8, mum.z + Math.sin(a) * 0.8, 0.8)) return; }
      if (d < 2) { if (mum.life.stock.fed || mum.life.stock.out > FORAGE) (h.fed = true), (h.drunk = true); return rest(dark ? "sleep" : "", dark ? 3 : 0.6 + this.dice() * 1.4); }
    }
    if (s) {
      const open = now > RISE && now < DUSK + 40, near = inside || foul || now > 930 || now < 470;
      /** 통 앞의 빈자리. 다 찼으면 차례를 기다린다. */
      const gap = (from: number, step: number, n: number): number | undefined => {
        const all = this.herds();
        for (let i = 0; i < n; i++) { const u = from + ((i + k) % n) * step, [x, z] = outOf(s!, u, -1.18); if (!all.some((o) => o !== b && (Math.hypot(o.x - x, o.z - z) < 0.7 || (!!o.life!.path?.length && Math.hypot(o.life!.path.at(-1)![0] - x, o.life!.path.at(-1)![1] - z) < 0.6)))) return u; }
        return undefined;
      };
      if (!h.fed && (s.feed ?? 0) > 0 && open && near) { const u = gap(-2.45, 0.95, 3); if (u !== undefined && at(u, -1.18, true, () => rest("eating", 4))) return; }
      if (!h.drunk && (s.water ?? 0) >= DRINK && !s.frozen && open && near) { const u = gap(1.05, 0.95, 2); if (u !== undefined && at(u, -1.18, true, () => rest("drinking", 3))) return; }
      if (dark || foul) {
        const [u, v] = Q.beds![k % Q.beds!.length];
        if (at(u, v, false, () => rest(dark ? "sleep" : "", dark ? 5 : 4))) return;
        // 문이 닫혀 들어가지 못하면 문 앞에서 기다린다
        if (!inside) { const [x, z] = this.doorOf(s, 1.1 + (k % 3) * 0.9); if (Math.hypot(b.x - x, b.z - z) > 1.2 && to(x + (k % 2 ? 0.6 : -0.6), z, 0.9)) return; }
        return rest(dark ? "sleep" : "", 4);
      }
      if (inside) {
        if (s.open) { const [x, z] = this.doorOf(s, 2 + this.dice() * 3); if (to(x + (this.dice() - 0.5) * 3, z + (this.dice() - 0.5) * 2, 0.8)) return; }
        if (to(...outOf(s, (this.dice() - 0.5) * 5, -0.4 + this.dice() * 1.9), 0.6)) return;
        return rest("", 3);
      }
    } else if (dark) return rest("sleep", 4);
    const mates = CREATURES[b.kind as Herd].flock ? this.herds().filter((o) => o !== b && o.kind === b.kind && !this.housed(o.x, o.z) && Math.hypot(o.x - b.x, o.z - b.z) < 14) : [], [cx, cz] = s ? this.doorOf(s, 5) : [b.x, b.z], far = Math.hypot(b.x - cx, b.z - cz) > 8, a = this.dice() * 6.28, r = 1.5 + this.dice() * 3;
    // 양은 무리 쪽으로, 너무 멀리 왔으면 외양간 쪽으로
    const [gx, gz] = far ? [b.x + (cx - b.x) * 0.6, b.z + (cz - b.z) * 0.6] : mates.length && this.dice() < 0.6 ? [mates.reduce((n, o) => n + o.x, 0) / mates.length + (this.dice() - 0.5) * 3, mates.reduce((n, o) => n + o.z, 0) / mates.length + (this.dice() - 0.5) * 3] : [b.x + Math.cos(a) * r, b.z + Math.sin(a) * r];
    if (to(gx, gz, 0.8)) return;
    rest("", 1.2);
  },
  /** 하룻밤이 지났다: 젖과 털, 자라기, 새끼, 헌 짚, 산 동물. */
  stockDawn(this: World): void {
    for (const b of this.herds()) {
      const f = b.life!, h = f.stock!, s = this.barnOf(h), home = !!s && (this.housed(b.x, b.z) === s || (!!s.open && !b.by));
      if (home && this.housed(b.x, b.z) !== s) { const k = this.herds().filter((o) => o.life!.stock!.home === s!.id).indexOf(b), [u, v] = Q.beds![k % Q.beds!.length]; [b.x, b.z] = outOf(s!, u, v); }
      const ate = h.fed || h.out > FORAGE;
      if (home) s!.dung = Math.min(MUCK, (s!.dung ?? 0) + 1);
      if (ate && h.drunk) h.grown++;
      const kids = this.lambsOf(b).length;
      Object.assign(h, { fed: false, drunk: false, out: 0, pet: false, goal: "", love: Math.max(0, h.love - (h.pet ? 0 : 0.5)) }), (b.state = calm()), (b.y = 0), (b.vx = b.vz = 0), (f.path = []), this.grow1(b);
      if (this.oldOf(b) >= WEAN) h.mum = undefined;
      if (f.male || this.oldOf(b) < ADULT || !s) continue;
      const mine = this.herds().filter((o) => o.life!.stock!.home === s.id);
      if (h.due !== undefined && this.day >= h.due) {
        // 새끼는 어미 곁에서 태어난다. 자리가 없으면 다음 날로 미룬다
        const n = Math.min(FULL - mine.length, this.dice() < 0.2 ? 2 : 1);
        if (n < 1) continue;
        h.due = undefined;
        for (let i = 0; i < n; i++) { const [x, z] = this.walls.settle(b.x + (i ? 0.7 : -0.7), b.z + 0.3, 0.3); this.raise0(b.kind as Herd, x, z, this.day, s.id, this.dice() < 0.6 ? f.coat ?? 0 : Math.floor(this.dice() * CREATURES[b.kind as Herd].coats!), this.dice() < 0.5, b.id); }
        this.events.push({ type: "birth", target: b.id, n });
      } else if (h.due === undefined && ate && home && !kids && mine.length < FULL && mine.some((o) => o.kind === b.kind && o.life!.male && this.oldOf(o) >= ADULT) && this.dice() < 0.2) (h.due = this.day + CARRY), this.events.push({ type: "expects", target: b.id });
    }
    const came = this.comers.filter((c) => c.kind);
    this.comers = this.comers.filter((c) => !c.kind);
    for (const c of came) {
      const s = this.stall(FULL);
      if (!s) { this.comers.push(c); continue; }
      const k = this.herds().filter((o) => o.life!.stock!.home === s.id).length, b = this.raise0(c.kind!, ...outOf(s, ...Q.beds![k % Q.beds!.length]), this.day - ADULT - 5, s.id, c.coat, c.male);
      (b.life!.stock!.grown = RIPE[c.kind!]), this.events.push({ type: "arrived", target: b.id });
    }
  },
  /** 물통: 이어진 홈통에서 물이 들고, 몹시 추우면 언다. 1초에 네 번. */
  barnWater(this: World): void {
    for (const s of this.sheds) if (s.gone <= 0 && s.fix!.name === "barn") {
      s.frozen = this.seasons && this.air() < -2 && this.n > (s.thaw ?? 0);
      if ((s.water ?? 0) >= TANK || s.frozen) continue;
      const side = (s.turn ?? 0) % 2 === 1, w = side ? Q.d : Q.w, d = side ? Q.w : Q.d;
      for (const o of this.pipes()) {
        const u = Math.abs(o.x - s.x), v = Math.abs(o.z - s.z), touch = (u === (w + 1) / 2 && v < d / 2) || (v === (d + 1) / 2 && u < w / 2);
        if (!touch || o.fill!.liquid !== "water" || o.fill!.kg < 0.1 || o.state.ice! > 0 || (o.fix!.name === "sluice" && !o.open)) continue;
        const n = Math.min(0.3, o.fill!.kg, TANK - s.water!);
        (o.fill!.kg -= n), (s.water! += n);
      }
    }
  },
  /** 물뿌리개의 물을 물통에 붓는다. */
  fillTank(this: World, p: Player, x: number, z: number): void {
    const s = this.housed(x, z);
    if (s?.water === undefined) return;
    // 갓 부은 물은 1분쯤 얼지 않는다. 얼어 있으면 가득해도 한 번 부어 녹인다
    const n = Math.min(p.can, Math.max(s.frozen ? 1 : 0, Math.ceil((TANK - s.water) / DASH)));
    if (n > 0) (p.can -= n), (s.water = Math.min(TANK, s.water + n * DASH)), (s.frozen = false), (s.thaw = this.n + 3600);
  },
  /** 헌 짚을 걷어 낸다. 퇴비통에 넣으면 퇴비가 된다. */
  muckOut(this: World, p: Player, x: number, z: number): void {
    const s = this.housed(x, z), n = s?.dung ?? 0;
    if (n < 1) return;
    (s!.dung = 0), (p.bag.litter += n), this.events.push({ type: "many", who: p.id, loot: "litter", n, x: p.x, z: p.z });
  },
  /** 젖을 짜거나 털을 깎는다. */
  takeYield(this: World, p: Player, b: Body): void {
    if (!this.ripe(b) || b.by || b.life!.mood === "down" || Math.hypot(p.x - b.x, p.z - b.z) > b.r + (b.long ?? 0) + 1.4) return;
    const h = b.life!.stock!, item = b.kind === "goat" ? "milk" : "wool", n = (b.kind === "goat" ? 1 : 2) + (h.love >= 8 && this.dice() < 0.3 ? 1 : 0);
    (h.grown = 0), (p.bag[item] += n), this.gain(p, "farm", 6), become(b.life!, "idle", 1.5), (b.life!.path = []);
    this.events.push({ type: "yielded", who: p.id, target: b.id, item, n });
  },
};
