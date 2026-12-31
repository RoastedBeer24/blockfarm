// 생물의 틀. 생물은 모두 분류(류)에 들고, 분류가 몸의 재질, 움직이는 방법, 타고난 성질을 정한다 (docs/creatures.md).
// 새 생물은 CREATURES와 types.ts의 KINDS에 한 줄씩, 새 분류는 FAMILIES에 한 줄과 움직이는 함수 하나를 더한다.
// 크기, 무게, 재질, 튼튼함은 물건과 똑같이 KINDS에 있다. 밀리고 타고 젖고 어는 규칙도 물건과 같다.
import { perk } from "./calling";
import { maxHealth, mod } from "./growth";
import { calm } from "./matter";
import type { Item } from "./items";
import { type Body, KINDS, type Life, type Mood, type Player, RULES, TICK, yawOf, type Zone } from "./types";
import { napping } from "./spells";
import { aloft } from "./fowl";
import { owned, WEAN } from "./stock";
import type { World } from "./world";

export type Family = "slime" | "beast" | "poultry" | "fowl";
export interface FamilyDef {
  name: string; about: string;
  /** 움직이는 방법: 통통 뛰거나(slime.ts), 네 발로 걷거나(beast.ts), 난다(fowl.ts). */
  gait: "hop" | "walk" | "fly";
  /** 속에 약점인 코어가 떠다닌다. */
  core?: boolean;
  /** 닿은 액체를 빨아들여 힘을 얻는다. */
  soaks?: boolean;
  /** 울타리와 물건을 돌아가는 길을 찾는다. 없으면 막힌 앞에서 아무 데로나 튼다. */
  wits?: boolean;
  /** 불을 무서워해 멀리 달아난다. */
  skittish?: boolean;
}
export const FAMILIES: Record<Family, FamilyDef> = {
  slime: { name: "슬라임류", about: "젤리로 된 몸 속에 코어가 떠다닌다. 액체를 빨아들인다", gait: "hop", core: true, soaks: true },
  beast: { name: "짐승류", about: "네 발로 걷고 풀을 뜯는다. 불을 보면 달아난다", gait: "walk", wits: true, skittish: true },
  poultry: { name: "가금류", about: "두 발로 걸으며 땅을 쫀다. 놀라면 날개를 치며 달아난다", gait: "walk", wits: true, skittish: true },
  fowl: { name: "조류", about: "날개로 난다. 사람이 다가가거나 큰 소리가 나면 날아오른다", gait: "fly", skittish: true },
};
export type Creature = "slime" | "goat" | "sheep" | "chicken" | "crow" | "gorani" | "boar" | "bear";
export interface CreatureDef {
  name: string; about: string; family: Family;
  /** 사람을 덮치고, 사람의 무기에 다친다. 아니면 온순하다: 무기에 닿으면 놀라 달아날 뿐이고, 크게 다치면 쓰러져 쉰다. */
  wild: boolean;
  /** 덤비지는 않지만 잡을 수 있는 사냥감. 맞으면 다치고 달아난다. 이것도 wild도 아니면 온순한 가축이다. */
  game?: boolean;
  /** 사람을 알아채는 거리와, 소리를 들은 뒤의 거리. */
  sight: [number, number];
  /** 보통 때, 쫓거나 달아날 때, 몸에 불이 붙었을 때의 빠르기. */
  pace: [number, number, number];
  /** 쓰러뜨리면 나오는 것과 배우는 것. */
  drops: Item[]; learn: number;
  /** 길들인 것. 잡을 수는 있지만, 저절로 겨누거나 둘레에 거는 공격은 고르지 않는다. */
  tame?: boolean;
  /** 사람이 손에 들고 있으면 따라오는 먹이. */
  likes?: Item[];
  /** 털빛의 가짓수. 첫 빛깔의 모델은 종의 이름이고, 다음부터 이름-1, 이름-2다. */
  coats?: number;
  /** 같은 종끼리 몰려다닌다. */
  flock?: boolean;
}
export const CREATURES: Record<Creature, CreatureDef> = {
  slime: { name: "초록 슬라임", about: "풀밭에 사는 슬라임. 가까이 가면 웅크렸다가 덮친다", family: "slime", wild: true, sight: [7.5, 11], pace: [2.4, 3.6, 4.6], drops: ["gel", "gel", "core"], learn: 15 },
  goat: { name: "염소", about: "풀을 뜯으며 돌아다닌다. 당근이나 사과를 들고 있으면 따라온다", family: "beast", wild: false, game: true, tame: true, sight: [6, 6], pace: [1.1, 3.6, 4.2], drops: ["meat", "meat", "hide"], learn: 0, likes: ["hay", "carrot", "apple", "cabbage"], coats: 2 },
  sheep: { name: "양", about: "여럿이 몰려다니며 풀을 뜯는다. 건초를 들고 있으면 따라온다", family: "beast", wild: false, game: true, tame: true, sight: [6, 6], pace: [0.95, 3.2, 3.8], drops: ["meat", "meat", "hide"], learn: 0, likes: ["hay", "cabbage"], coats: 3, flock: true },
  chicken: { name: "닭", about: "종종걸음으로 다니며 땅을 쫀다. 모이를 들고 있으면 모여든다", family: "poultry", wild: false, game: true, tame: true, sight: [6, 6], pace: [1, 3, 3.4], drops: ["meat"], learn: 0, likes: ["feed"], coats: 3 },
  // 농장에 들어오는 야생동물 (docs/wildlife.md)
  crow: { name: "까마귀", about: "갓 심은 씨앗과 열매를 쪼아 먹는다. 허수아비 둘레에는 내려앉지 않는다", family: "fowl", wild: false, game: true, sight: [4, 6], pace: [1, 5, 5], drops: ["feather", "feather"], learn: 4 },
  gorani: { name: "고라니", about: "잎을 뜯어 먹는다. 나무 울타리를 뛰어넘고, 등불 곁에는 오지 않는다. 밤에 비명 같은 소리를 지른다", family: "beast", wild: false, game: true, sight: [6, 9], pace: [1.6, 6.2, 6.4], drops: ["meat", "meat", "hide", "fang"], learn: 10 },
  boar: { name: "멧돼지", about: "뿌리채소를 찾아 밭을 파헤친다. 나무 울타리는 부수지만 돌담 울타리는 넘지 못한다. 가까이 가면 들이받는다", family: "beast", wild: true, sight: [5, 8], pace: [1.5, 4.6, 5], drops: ["meat", "meat", "meat", "hide", "tusk", "tusk"], learn: 25 },
  bear: { name: "곰", about: "과일나무와 상자의 먹을 것을 노린다. 울타리로는 막지 못하고 불을 무서워한다. 일어서면 물러나는 것이 좋다", family: "beast", wild: true, sight: [5, 8], pace: [1.3, 4.4, 5], drops: ["meat", "meat", "meat", "meat", "pelt", "claw", "claw", "claw"], learn: 60 },
};
export const isCreature = (k: string): k is Creature => k in CREATURES;
export const speciesOf = (b: Body): CreatureDef => CREATURES[b.kind as Creature] ?? CREATURES.slime;
export const familyOf = (b: Body): FamilyDef => FAMILIES[speciesOf(b).family];
/** 사람과 싸우는 생물인가. 저절로 겨누는 것과 몬스터에게만 거는 주문은 이것만 본다. */
export const wild = (b: Body): boolean => !!b.life && speciesOf(b).wild;
/** 잡을 수 있는 생물인가: 싸우는 것과 사냥감. 저절로 겨누기와 넓게 미치는 주문은 이것을 본다. */
/** 길들인 것인가. */
export const tame = (b: Body): boolean => !!b.life && !!speciesOf(b).tame;
export const fair = (b: Body): boolean => !!b.life && !b.life.kept && (speciesOf(b).wild || !!speciesOf(b).game);
/** 걸음을 떼기 앞서 길을 찾을 수 있는가. 한 순간에 몇 마리만 찾고 나머지는 다음 순간으로 미룬다. */
const THINK = 2;
/** 온순한 생물이 크게 다쳤을 때 누워 쉬는 시간 (초). */
export const REST = 30;
export const born = (x: number, z: number, zone: number, wait: number, yaw: number, cool = 0): Life => ({ mood: "idle", t: 0, wait, yaw, prey: 0, tx: x, tz: z, cx: 0, cz: 0, zone, cool, jolt: 0, soak: null, full: 0, alert: 0 });
export const become = (f: Life, m: Mood, wait = 0): void => void ((f.mood = m), (f.t = 0), (f.wait = wait));

/** 가장 적은 빛깔. */
const scarce = (l: number[], n: number): number => Array.from({ length: n }, (_, k) => l.filter((v) => v === k).length).reduce((a, v, k, all) => (v < all[a] ? k : a), 0);
export const creatures = {
  /** 지역에 정해진 수만큼 채운다. */
  stock(this: World, q: Zone & { t: number }): void {
    if ((q.t -= TICK) > 0) return;
    q.t = q.every;
    // 목장의 가축은 한꺼번에 제 풀밭에 있다
    if (q.kept) for (let k = 1; k < q.max; k++) this.settleOne(q);
    this.settleOne(q);
  },
  settleOne(this: World, q: Zone & { t: number }): void {
    const n = this.zones.indexOf(q), make = KINDS[q.foe];
    if (this.solid.filter((b) => b.life?.zone === n && b.gone <= 0).length >= q.max + (this.dark && CREATURES[q.foe].wild ? 2 : 0)) return;
    for (let k = 0; k < 12; k++) {
      const x = q.x0 + 1 + this.dice() * (q.x1 - q.x0 - 2), z = q.z0 + 1 + this.dice() * (q.z1 - q.z0 - 2), [sx, sz] = this.walls.settle(x, z, 0.6, 0, 0.9);
      if (Math.hypot(sx - x, sz - z) > 0.01 || this.players.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
      // 쓰러진 자리를 다시 쓴다
      const old = this.solid.find((b) => b.life && b.kind === q.foe && b.gone > 0);
      // 자리부터 본다. 먼저 세우면 자리가 없을 때 마음 없는 몸만 남는다
      if (this.crowd(old ?? ({ ...make } as Body), x, z, 0)) continue;
      const b = old ?? this.add(q.foe, x, z);
      Object.assign(b, { gone: 0, hp: make.hp, left: make.hp, x, y: 0, z, vx: 0, vy: 0, vz: 0, by: 0, still: 0, hurled: false, state: calm() });
      b.life = born(x, z, n, 0.6 + this.dice(), this.dice() * 6.28, CREATURES[q.foe].wild ? 1.5 : 0);
      if (q.kept) b.life.kept = true;
      // 털빛은 모자란 것부터 채운다
      const mates = this.solid.filter((o) => o !== b && o.life?.zone === n && o.gone <= 0);
      if (CREATURES[q.foe].coats) b.life.coat = scarce(mates.map((o) => o.life!.coat ?? 0), CREATURES[q.foe].coats!);
      // 수탉은 둘, 숫염소와 숫양은 하나다. 팔려 나가면 모자란 쪽으로 다시 온다
      if (q.foe === "chicken" || q.foe === "goat" || q.foe === "sheep") b.life.male = mates.length >= 2 && mates.filter((o) => o.life!.male).length < (q.foe === "chicken" ? 2 : 1);
      this.events.push({ type: "spawn", target: b.id });
      if (!q.kept) q.t = 0.3;
      return;
    }
  },
  /** 소리가 나면 가까운 생물이 돌아본다. 온순한 것은 코앞에서 나면 놀란다. */
  noise(this: World, x: number, z: number): void {
    for (const b of this.solid) if (b.life && b.gone <= 0 && Math.hypot(b.x - x, b.z - z) < 8) {
      const f = b.life;
      f.alert = 4;
      if (!wild(b)) { if (Math.hypot(b.x - x, b.z - z) < 3) this.startle(b, x, z); continue; }
      if (f.mood === "idle" && !f.prey) (f.yaw = yawOf(x - b.x, z - b.z)), (f.wait = Math.min(f.wait, f.t + 0.5));
    }
  },
  /** 이 순간에 길을 찾을 차례인가. */
  thinks(this: World): boolean {
    if (this.sought.n !== this.n) this.sought = { n: this.n, k: 0 };
    return this.sought.k < THINK && !!++this.sought.k;
  },
  /** 사람이 겨눈 공격(무기, 화살, 주문)이 온순한 가축에 닿았다: 다치지 않고 놀라 비켜난다. 잡을 수 있는 생물이나 물건이면 거짓이다. */
  spare(this: World, b: Body, x: number, z: number, push = 1.2): boolean {
    if (!b.life || fair(b)) return false;
    this.startle(b, x, z);
    if (push && !aloft(b)) this.kick(b, b.x - x || 0.01, b.z - z, push, 0);
    return true;
  },
  /** 쓰러져 쉬던 것이 일어난다. */
  rouse(this: World, b: Body, f: Life): void {
    (b.left = Math.max(b.left, Math.ceil(b.hp / 2))), become(f, "idle", 2), this.events.push({ type: "rise", target: b.id });
  },
  /** 그 자리에 불이 있는가. m은 넉넉히 볼 거리다. */
  scorching(this: World, x: number, z: number, m: number): boolean {
    return this.flames.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + m);
  },
  /** 생물 하나의 한 순간: 분류에 상관없이 똑같은 것을 하고, 움직이는 것은 분류에 맡긴다. */
  mind(this: World, b: Body, f: Life): void {
    const kin = familyOf(b), c = speciesOf(b);
    if (kin.soaks) this.steep(b, f);
    f.alert = Math.max(0, f.alert - TICK);
    // 언 동안은 하던 공격이 끊긴다. 뛰어넘던 것은 넘고 나서 언다
    if (b.state.ice && f.mood !== "vault") return void (["warn", "charge", "crouch", "leap", "ram"].includes(f.mood) && ((f.act = undefined), become(f, "stun", 0.4)));
    // 잠든 동안은 꼼짝하지 않는다
    if (napping(this, b) && f.mood !== "leap" && f.mood !== "vault") return become(f, "stun", 0.4), void (f.prey = 0);
    if (kin.core) this.wobble(b, f);
    f.jolt = Math.max(0, f.jolt - TICK * 3);
    if (b.still > 0) return;
    f.t += TICK;
    f.cool -= TICK;
    // 머금은 만큼 무겁다
    b.mass = KINDS[b.kind].mass * (owned(f) ? (b.size ?? 1) ** 2 : 1) + 9 * f.full;
    if (f.hen && (this.n + b.id) % 30 === 0) this.henLife(b, f);
    if (f.stock && (this.n + b.id) % 30 === 0) this.stockLife(b, f);
    if (f.hen?.seat) return this.henSeated(b, f);
    // 젖을 짜거나 털을 깎거나 쓰다듬는 동안은 가만히 서 있는다
    if (owned(f) && f.mood !== "down" && f.mood !== "run" && this.players.some((p) => p.job?.target === b.id)) return (f.path = []), become(f, "idle", 0.5);
    if (kin.gait === "fly") return this.flying(b, f, c);
    if (kin.gait === "walk") return this.walking(b, f, c);
    this.hopping(b, f, c);
  },
  /** 지역 안인가. 지역이 없는 생물은 어디든 간다. */
  roams(this: World, f: Life, x: number, z: number, m = 0): boolean {
    const q = this.zones[f.zone];
    return !q || (x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m);
  },
  /** 알아챈 사람 가운데 가장 가까운 사람과 그 거리. */
  notice(this: World, b: Body, f: Life, c: CreatureDef): [Player | null, number] {
    let prey: Player | null = null, near = Infinity;
    for (const p of this.players) {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      // 몸이 가벼운 사람은 늦게 알아챈다
      if (!p.down && !p.bed && !this.veiled(p) && d < near && d < c.sight[f.alert > 0 ? 1 : 0] - 0.4 * mod(p.stats.dex) - perk(p, "hush") && this.roams(f, p.x, p.z, 1.2)) (near = d), (prey = p);
    }
    return [prey, near];
  },
  stagger(this: World, b: Body, t: number, by: Player | null): void {
    const f = b.life!;
    f.jolt = 1;
    if (f.mood === "down" || aloft(b)) return;
    // 덤비는 야생동물은 얻어맞으면 성을 낸다. 내닫는 동안은 멈추지 않는다
    if (f.raid && by && wild(b)) this.enrage(f, by);
    // 몸이 무거워 한 대로는 움찔하지 않는다. 비틀거림은 맞은 만큼 쌓인다 (brawl.ts의 rattle)
    // 온몸이 굳을 만한 것(고함, 감전)은 크게 쌓인다
    if (f.raid && wild(b)) return void (t >= 1 && this.rattle(b, b.hp * t * 0.06));
    if (f.mood === "charge") return;
    // 맞으면 때린 쪽을 돌아본다. 온순한 것은 정신이 들면 달아난다
    if (by && !wild(b)) this.startle(b, by.x, by.z);
    else if (by && f.mood === "idle") f.wait = Math.min(f.wait, f.t + 0.3);
    if (t <= 0 || ((f.mood === "splat" || f.mood === "stun") && f.wait - f.t > t)) return;
    become(f, f.mood === "splat" ? "splat" : "stun", t);
  },
  /** 붙잡힌 생물이 버둥거린다. 무거울수록, 잡은 사람의 힘이 약할수록 빨리 빠져나간다. */
  wriggle(this: World, b: Body, f: Life): void {
    const p = this.players.find((q) => q.hold === b.id);
    // 쓰러진 것은 들려 가면서도 쉰다
    if (f.mood === "down") return void ((f.t += TICK) >= f.wait && this.rouse(b, f));
    // 기르는 닭은 얌전히 안겨 있다
    if (f.hen) return void ((f.hen.seat = undefined), (f.hen.goal = ""), become(f, "idle", 0.5));
    // 새끼도 안겨 있는 동안 얌전하다
    if (f.stock && this.oldOf(b) < WEAN) return void ((f.stock.goal = ""), become(f, "idle", 0.5));
    (f.mood = "stun"), (f.wait = 9), (f.t += TICK * (0.35 + b.mass / ((p?.stats.str ?? 10) * 4)));
    if (!p || f.t < 3.2) return;
    this.free(p, b);
    (f.t = 0), (f.wait = 0.5), (b.y = p.y + 0.4);
    [b.x, b.z] = this.walls.settle(p.x - Math.sin(p.yaw) * (RULES.radius + b.r + 0.05), p.z - Math.cos(p.yaw) * (RULES.radius + b.r + 0.05), b.r, b.y, b.h);
    this.events.push({ type: "wriggle", who: p.id, target: b.id });
  },
  /** 사람이 갈 수 있는 가장 가까운 자리: 농장 안이고 절벽 위가 아닌 곳. */
  within0(this: World, x0: number, z0: number): [number, number] {
    const e = this.edge ?? { x1: this.wide, z1: this.deep }, cx = this.wide / 2, cz = this.deep / 2, l = Math.hypot(cx - x0, cz - z0) || 1;
    let x = Math.max(0.6, Math.min(e.x1 - 1, x0)), z = Math.max(0.6, Math.min(e.z1 - 1, z0));
    if (this.edge) for (let k = 0; k < 40 && this.walls.land(x, z) > 0; k++) (x += ((cx - x0) / l) * 0.4), (z += ((cz - z0) / l) * 0.4);
    return [x, z];
  },
  slay(this: World, b: Body): void {
    if (b.gone > 0) return;
    const f = b.life!, c = speciesOf(b);
    // 온순한 것은 죽지 않는다. 쓰러져 쉬다가 일어난다
    if (!fair(b)) {
      b.left = 1;
      if (f.mood !== "down") become(f, "down", REST), (f.path = []), (b.state = calm()), this.events.push({ type: "faint", target: b.id });
      return;
    }
    const bearer = b.by ? this.players.find((q) => q.hold === b.id) : undefined;
    if (bearer) this.free(bearer, b);
    // 곁에서 싸운 모두가 똑같이 배운다
    for (const p of this.players) if (!p.down && Math.hypot(p.x - b.x, p.z - b.z) < 14) this.gain(p, "fight", c.learn), (p.health = Math.min(maxHealth(p), p.health + perk(p, "reap")));
    this.events.push({ type: "slain", target: b.id });
    const seared = b.state.burn > 0;
    b.gone = 1e9;
    b.state = calm();
    const q = this.zones[f.zone];
    if (q) q.t = Math.max(q.t, q.every);
    // 담 밖으로 넘던 중이면 안쪽에 떨어뜨린다. 불타 쓰러진 것의 고기는 익어 있다
    const gap = f.raid && this.gaps[f.raid.gap], out = gap && (b.x - gap.x) * gap.dx + (b.z - gap.z) * gap.dz > 0, [x, z] = out ? [gap.x, gap.z] : this.within0(b.x, b.z);
    for (const kind of c.drops) this.drop(seared && kind === "meat" ? "steak" : kind, x, z, Math.min(b.y, 1.5));
    // 머금었던 것을 쏟는다
    if (f.soak && f.full > 0.2) this.spill(b.x, b.z, 9 * f.full, f.soak);
    (f.soak = null), (f.full = 0), (b.hp = KINDS[b.kind].hp);
  },
};
