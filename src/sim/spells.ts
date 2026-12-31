// 주문: 촉매(지팡이, 성인, 하프, 수정구, 책)의 스킬이 하는 일. World에 붙는 함수들이다 (docs/gear.md 2장).
// 새 규칙은 되도록 만들지 않는다. 불, 냉기, 번개, 물은 이미 있는 것(scald, frost, zap, drench)을 부른다.
// 주문의 이름, 마나, 때는 arts.ts의 ARTS에 있다. 새 주문은 거기에 한 줄, CAST에 한 줄을 더한다.
import type { ArtId } from "./arts";
import { perk } from "./calling";
import { maxHealth, maxStamina, mod, type Stat } from "./growth";
import { calm } from "./matter";
import { away, type Body, dirOf, level, type Player, TICK, turnTo, yawOf } from "./types";
import { isLit } from "./species";
import { type Blow, type BreedId, CRIT } from "./weapons";
import { fair, tame } from "./creatures";
import { aloft } from "./fowl";
import type { World } from "./world";

/** 날아가는 주문과 던진 단검. */
export type Shot = "frost" | "volt" | "fire" | "ball" | "dark" | "knife";
export interface Bolt { id: number; who: number; kind: Shot; x: number; y: number; z: number; vx: number; vz: number; /** 하늘이나 낮은 것을 겨눴을 때 오르내리는 빠르기. */ vy?: number; left: number; power: number; /** 높은 데서 낮은 곳을 겨눴다. */ dip?: boolean }
/** 자리에 남는 주문: 뿌리, 비, 연기. */
export interface Field { id: number; kind: "roots" | "rain" | "smoke"; who: number; x: number; z: number; r: number; t: number }
const SPEED: Record<Shot, number> = { frost: 11, volt: 22, fire: 12, ball: 9, dark: 10, knife: 15 };

/** 촉매마다 주문이 따르는 능력치. 둘이면 높은 쪽이다. */
export const FOCUS: Partial<Record<BreedId, Stat[]>> = { wand: ["int"], oak: ["wis"], seal: ["wis", "cha"], harp: ["cha"], orb: ["cha"], tome: ["cha"] };
/** 주문의 세기에 곱하는 몫. */
export const magic = (p: Player): number => { const l = p.weapon.breed && FOCUS[p.weapon.breed]; return (1 + 0.08 * (l ? Math.max(...l.map((k) => mod(p.stats[k]))) : 0)) * perk(p, "spell"); };
export const maxMana = (p: Player): number => 100 + 8 * Math.max(0, mod(p.stats.int), mod(p.stats.wis), mod(p.stats.cha));
/** 1초에 차는 마나와, 촉매로 때렸을 때 차는 마나. */
export const MANA = { flow: 1.5, hit: 4 };
/** 저주에 걸렸는가, 잠들었는가. */
export const hexed = (w: World, b: Body): boolean => (b.life?.hex ?? 0) > w.n * TICK;
export const napping = (w: World, b: Body): boolean => (b.life?.nap ?? 0) > w.n * TICK;

/** 저주에 걸린 몬스터는 이만큼 더 아프다 (combat.ts의 damage가 곱한다). */
export const SORE = 1.3;
/** 약점을 맞혔을 때 곱하는 몫: 민첩, 붙은 빛, 직업의 특기까지. */
export const critical = (w: World, p: Player | null, b: Body): number => (CRIT + 0.1 * mod(p?.stats.dex ?? 10) + (isLit(w, b) ? 0.5 : 0)) * (1 + (p ? perk(p, "crit") : 0));
/** 쓸 대상이 없으면 마나를 돌려준다. */
const vain = (w: World, p: Player, m: Blow, need: string): void => void ((p.mana = (p.mana ?? 0) + (m.mana ?? 0)), w.events.push({ type: "lack", who: p.id, need }));
/** 주문마다 하는 일. n은 여러 번 나오는 주문의 차례다. */
export const CAST: Partial<Record<ArtId, (w: World, p: Player, m: Blow, n: number) => void>> = {
  frostbolt: (w, p, m) => w.hurl(p, "frost", m),
  lightning: (w, p, m) => w.hurl(p, "volt", m),
  firebolt: (w, p, m) => w.hurl(p, "fire", m),
  fireball: (w, p, m) => w.hurl(p, "ball", m, true),
  darkbolt: (w, p, m) => w.hurl(p, "dark", m),
  knife: (w, p, m) => w.hurl(p, "knife", m),
  frostring: (w, p, m) => {
    w.frost(p.x, p.z, m.reach, p.id);
    for (const b of w.foesBy(p, m.reach)) w.smite(p, b, m.power * magic(p)), b.gone <= 0 && w.stagger(b, 0.6, p);
  },
  flamejet: (w, p, m, n) => w.puff(p, 0.95 + n * 0.95, 0.5 + n * 0.22, n, m.power * magic(p) * perk(p, "fire")),
  roots: (w, p, m) => { const [x, z] = w.aimed(p, m.reach); w.plant0(p, "roots", x, z, 1.5, 4.5); for (const b of w.foesNear(x, z, 1.5)) if (w.rooted0(x, z, b)) w.smite(p, b, m.power * magic(p)); },
  rainfall: (w, p, m) => { const [x, z] = w.aimed(p, m.reach); w.plant0(p, "rain", x, z, 2, 6); },
  smoke: (w, p) => { w.plant0(p, "smoke", p.x, p.z, 2, 6); for (const b of w.foesNear(p.x, p.z, 7)) (b.life!.alert = 0), (b.life!.prey = 0); },
  sacred: (w, p, m) => {
    // 하늘에서 내려오므로 벽 너머가 아니면 몸집이나 저항을 가리지 않는다
    const up = w.sighted(p, p.yaw, p.foe), b = up && aloft(up) && Math.hypot(up.x - p.x, up.z - p.z) < m.reach ? up : w.chosen(p, m.reach), [x, z] = b ? [b.x, b.z] : w.aimed(p, m.reach);
    w.events.push({ type: "ray", x, y: b?.y ?? w.walls.land(x, z), z });
    if (b) w.smite(p, b, m.power * magic(p)), b.gone <= 0 && w.stagger(b, 0.3, p);
  },
  cure: (w, p, m) => {
    const o = w.players.filter((q) => (q === p || Math.hypot(q.x - p.x, q.z - p.z) < m.reach) && !q.bed).sort((a, b) => Number(!!b.down) - Number(!!a.down) || a.health / maxHealth(a) - b.health / maxHealth(b) || a.id - b.id)[0];
    if (!o.down && o.health >= maxHealth(o)) return vain(w, p, m, "다친 사람이 없다");
    if (o.down) (o.down = false), (o.state = { ...o.state, burn: 0 }), (o.mercy = 2);
    w.soothe(p, o, 35 * magic(p));
  },
  ward: (w, p, m) => { for (const q of w.allies(p, m.reach)) (q.ward = 10), w.events.push({ type: "bless", who: q.id, what: "ward" }); },
  purify: (w, p, m) => {
    for (const q of w.allies(p, m.reach)) (q.state = calm()), (q.blaze = 0), (q.cold = 0), (q.numb = q.sweat = false), w.events.push({ type: "bless", who: q.id, what: "purify" });
    // 둘레의 불과 얼음도 걷힌다. 일부러 피운 불은 그대로 둔다
    for (const b of [...w.solid, ...w.around(p.x, p.z, 3)]) if (b.gone <= 0 && !b.fire && Math.hypot(b.x - p.x, b.z - p.z) < m.reach + b.r && (b.state.burn > 0 || b.state.ice! > 0)) { const was = b.state.burn > 0; (b.state.burn = b.state.heat = b.state.ice = 0), was && w.events.push({ type: "change", what: "body", id: b.id, change: "out" }); }
    for (const q of w.puddles) if (!q.pond && Math.hypot(q.x - p.x, q.z - p.z) < m.reach + q.r) (q.burn = 0), q.ice! > 0 && (q.ice = 0.01);
  },
  inspire: (w, p, m) => { for (const q of w.allies(p, m.reach)) (q.stamina = Math.min(maxStamina(q), q.stamina + 60)), (q.tired = 0), w.soothe(p, q, 10 * magic(p)); },
  discord: (w, p, m) => {
    w.events.push({ type: "wave", who: p.id, r: m.reach, arc: m.arc });
    const [fx, fz] = dirOf(p.yaw);
    for (const b of w.solid) {
      const dx = b.x - p.x, dz = b.z - p.z, d = away(b, p.x, p.z) || 1;
      if (b.gone > 0 || b.by || Math.abs(b.y - p.y) > 1.2 || d > m.reach + b.r || Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > m.arc / 2 + 0.2 || w.walls.between(p.x, p.z, b.x, b.z, p.y + 0.9, 0, b.r)) continue;
      // 소리에 언 것과 도자기는 깨지고, 몬스터는 비틀거린다
      if (b.state.ice! > 0) w.shatter(b);
      if (w.spare(b, p.x, p.z)) continue;
      if (b.life) w.smite(p, b, m.power * magic(p)), b.gone <= 0 && w.stagger(b, 1, p);
      else if (b.mat === "clay") w.damage(b, 8);
      if (!b.fixed && b.gone <= 0) w.kick(b, fx, fz, Math.min(2.4, 40 / b.mass), p.id);
    }
  },
  lullaby: (w, p, m) => { w.events.push({ type: "wave", who: p.id, r: m.reach, arc: 7 }); for (const b of w.foesBy(p, m.reach)) (b.life!.nap = w.n * TICK + 7), aloft(b) || Object.assign(b.life!, { mood: "stun", t: 0, wait: 7, alert: 0, prey: 0 }); },
  curse: (w, p, m) => { const b = w.chosen(p, m.reach); if (b) (b.life!.hex = w.n * TICK + 12), w.events.push({ type: "hexed", target: b.id }); else vain(w, p, m, "저주할 몬스터가 앞에 없다"); },
  drain: (w, p, m) => {
    const b = w.chosen(p, m.reach);
    if (!b) return vain(w, p, m, "생명을 빼앗을 몬스터가 앞에 없다");
    const got = Math.min(b.left, Math.round(m.power * magic(p)));
    w.events.push({ type: "leech", who: p.id, x: b.x, y: b.y + 0.4, z: b.z }), w.smite(p, b, got), w.soothe(p, p, got * 0.6);
  },
  roar: (w, p, m) => { w.events.push({ type: "wave", who: p.id, r: m.reach, arc: 7 }); for (const b of w.foesBy(p, m.reach)) w.stagger(b, 1.4, p), w.kick(b, b.x - p.x, b.z - p.z, 6, p.id); w.noise(p.x, p.z); },
};
/** 여러 번 나오는 주문: 몇 번, 얼마나 사이를 두고. */
const PULSES: Partial<Record<ArtId, [number, number]>> = { flamejet: [3, 0.1] };

export const spells = {
  /** 주문을 쓰는 동안. 때가 되면 마나를 쓰고 일이 난다. 그 전에 끊기면 마나는 그대로다. */
  conjure(this: World, p: Player, m: Blow): void {
    const id = m.art as ArtId, [n, gap] = PULSES[id] ?? [1, 0];
    for (let k = 0; k < n; k++) if (p.t >= m.from + k * gap && !p.struck.includes(-20 - k)) {
      p.struck.push(-20 - k);
      if (!k) this.events.push({ type: "cast", who: p.id, spell: id });
      CAST[id]?.(this, p, m, k);
      if (p.act !== "blow") return;
    }
  },
  allies(this: World, p: Player, r: number): Player[] {
    return this.players.filter((q) => !q.down && !q.bed && (q === p || (Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < 2)));
  },
  foesNear(this: World, x: number, z: number, r: number): Body[] {
    return this.solid.filter((b) => fair(b) && !tame(b) && b.gone <= 0 && !b.by && away(b, x, z) < r + b.r);
  },
  /** 뿌리는 높은 벽을 지나 뻗지 못한다. */
  rooted0(this: World, x: number, z: number, b: Body): boolean { return !this.walls.between(x, z, b.x, b.z, this.walls.land(x, z) + 0.9, 0, b.r); },
  /** 벽에 가리지 않은 둘레의 몬스터. */
  foesBy(this: World, p: Player, r: number): Body[] {
    return this.foesNear(p.x, p.z, r).filter((b) => Math.abs(b.y - p.y) < 1.5 && !this.walls.between(p.x, p.z, b.x, b.z, p.y + 0.9, 0, b.r));
  },
  /** 겨눈 쪽에서 가리킨 자리에 가장 가까운 몬스터. */
  chosen(this: World, p: Player, r: number): Body | null {
    // 가리킨 것이 닿는 데 있으면 그것이 먼저다. 가축도 직접 가리키면 고른다
    const up = this.sighted(p, p.yaw, p.foe), [x, z] = this.aimed(p, r);
    if (up && Math.abs(up.y - p.y) < 1.5 && away(up, p.x, p.z) < r + up.r && !this.walls.between(p.x, p.z, up.x, up.z, p.y + 0.9, 0, up.r)) return up;
    return this.foesBy(p, r).filter((b) => Math.abs(turnTo(p.yaw, yawOf(b.x - p.x, b.z - p.z))) < 0.9).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z) || a.id - b.id)[0] ?? null;
  },
  /** 가리킨 자리. 벽 너머로는 가지 않는다. */
  aimed(this: World, p: Player, r: number, yaw = p.yaw, want = p.far): [number, number] {
    const [fx, fz] = dirOf(yaw), far = Math.max(0.6, Math.min(r, want));
    let d = 0.4;
    while (d < far && !this.walls.between(p.x, p.z, p.x + fx * (d + 0.2), p.z + fz * (d + 0.2), p.y + 0.9)) d += 0.2;
    d = Math.min(d, far);
    return [Math.max(0.1, Math.min(this.span[0] - 0.1, p.x + fx * d)), Math.max(0.1, Math.min(this.span[1] - 0.1, p.z + fz * d))];
  },
  /** 주문이 몬스터를 다치게 한다. */
  smite(this: World, p: Player | null, b: Body, power: number): void {
    if (this.spare(b, p?.x ?? b.x, p?.z ?? b.z, 0)) return;
    const n = Math.max(1, Math.round(power * (b.life && p ? perk(p, "hunt") : 1)));
    this.events.push({ type: "scorch", target: b.id, amount: n }), this.damage(b, n);
  },
  soothe(this: World, p: Player, o: Player, n: number): void {
    const was = o.health;
    o.health = Math.min(maxHealth(o), o.health + n);
    this.events.push({ type: "mend", who: p.id, target: o.id, amount: Math.round(o.health - was) });
  },
  plant0(this: World, p: Player, kind: Field["kind"], x: number, z: number, r: number, t: number): void {
    this.fields.push({ id: ++this.drops, kind, who: p.id, x, z, r, t });
  },
  hurl(this: World, p: Player, kind: Shot, m: Blow, near = false): void {
    const foe = this.sighted(p, p.yaw, p.foe);
    // 시전하는 사이에 옮겨 간 새를 따라 돌아선다
    if (foe && aloft(foe)) p.yaw = yawOf(foe.x - p.x, foe.z - p.z);
    const [fx, fz] = dirOf(p.yaw), v = SPEED[kind], far = near ? Math.max(1.2, Math.min(m.reach, p.far)) : m.reach, high = 0.72;
    // 가리킨 생물이 있으면 그 몸을 향해 난다. 하늘의 까마귀도 맞힌다
    const q = foe && Math.hypot(foe.x - p.x, foe.z - p.z) <= m.reach + 0.5 && Math.abs(foe.y + foe.h * 0.55 - p.y - high) > 0.25 ? this.ahead0(p, foe, v, 0.3) : null, aim = q && { vx: (q.x - p.x - fx * 0.3) / q.t, vz: (q.z - p.z - fz * 0.3) / q.t, vy: (q.y - p.y - high) / q.t };
    const d = Math.min(m.reach, p.far), dip = this.walls.land(p.x + fx * d, p.z + fz * d) < p.y - 0.3;
    this.bolts.push({ ...(dip && !aim && { dip }), id: ++this.drops, who: p.id, kind, x: p.x + fx * 0.3, y: p.y + 0.72, z: p.z + fz * 0.3, vx: fx * v, vz: fz * v, ...aim, left: aim ? Math.min(m.reach + 1, Math.hypot(aim.vx, aim.vz) * q!.t + 0.6) : far, power: m.power * (kind === "knife" ? 1 + 0.06 * mod(p.stats.dex) : magic(p) * (kind === "fire" || kind === "ball" ? perk(p, "fire") : 1)) });
  },
  bolting(this: World): void {
    for (const o of this.bolts) {
      const v = Math.hypot(o.vx, o.vz), floor = this.walls.land(o.x, o.z);
      for (let n = 0; n < 4 && o.left > 0; n++) {
        const x = o.x + (o.vx * TICK) / 4, z = o.z + (o.vz * TICK) / 4;
        if (x < 0.1 || z < 0.1 || x > this.span[0] - 0.1 || z > this.span[1] - 0.1 || this.walls.solid(x, z, o.y) || this.walls.land(x, z) > o.y) { this.strikeAt(o, null, true), (o.left = -1); break; }
        (o.x = x), (o.z = z), (o.left -= (v * TICK) / 4);
        if (o.vy) o.y += (o.vy * TICK) / 4;
        // 언덕에서 아래를 겨눴으면 턱을 지나 내려가고, 서리는 지나는 물을 얼린다
        if (o.dip) o.y = Math.max(o.y - 0.07, Math.min(o.y, this.walls.land(x, z) + 0.72));
        if (o.kind === "frost") for (const q of this.puddles) if (!q.pond && !q.spring && q.liquid !== "oil" && !(q.ice! > 0) && Math.abs((q.y ?? 0) - this.walls.land(x, z)) < 0.5 && Math.hypot(q.x - x, q.z - z) < q.r) (q.ice = 12), (q.t = Math.max(q.t, 14)), (q.vx = q.vz = 0), this.events.push({ type: "freeze", x: q.x, y: q.y ?? 0, z: q.z });
        // 불의 주문은 덤불에 닿아도 터진다
        if ((o.kind === "fire" || o.kind === "ball") && this.shrubs(x, o.y - 0.1, z).some((q) => q.kind !== "grass")) { this.strikeAt(o, null, false), (o.left = -1); break; }
        const b = this.solid.find((q) => q.gone <= 0 && !q.by && q.kind !== "bush" && q.kind !== "bit" && q.y - (aloft(q) ? 0.3 : 0) < o.y && q.y + q.h + (aloft(q) ? 0.3 : q.life ? 0.2 : 0) > o.y - 0.1 && away(q, x, z) < q.r + (aloft(q) ? 0.32 : 0.1));
        if (b) { this.strikeAt(o, b, false), (o.left = -1); break; }
      }
      if (o.left <= 0 && o.left > -1) o.kind === "ball" ? this.strikeAt(o, null, false) : this.events.push({ type: "fizzle", x: o.x, y: floor < o.y ? o.y : floor, z: o.z, kind: o.kind }), (o.left = -1);
    }
    this.bolts = this.bolts.filter((o) => o.left > -1);
  },
  /** 주문이 닿았다. */
  strikeAt(this: World, o: Bolt, b: Body | null, wall: boolean): void {
    const p = this.players.find((q) => q.id === o.who) ?? null, [x, z] = [o.x, o.z], y = Math.max(this.walls.land(x, z), o.vy ? o.y - 0.72 : 0);
    this.events.push({ type: "fizzle", x, y: o.y, z, kind: o.kind });
    this.noise(x, z);
    if (b?.gem) return this.burst(b, o.who);
    // 하늘에서 맞힌 번개와 서리는 아래의 밭과 사람에게 내려가지 않는다
    const above = !!o.vy && y - this.walls.land(x, z) > 1.3;
    if (o.kind === "ball") {
      this.events.push({ type: "flare", x, z, r: 1.7 });
      // 벽 너머와 높이가 다른 데까지는 미치지 않는다
      const open = (q: { x: number; y: number; z: number }, w: number): boolean => Math.abs(q.y - y) < 1.3 && !this.walls.between(x, z, q.x, q.z, y + 0.9, 0, w);
      // 가축은 곁에서 터진 것에는 다치지 않고, 바로 맞았을 때만 다친다
      for (const q of [...this.foesNear(x, z, 1.7), ...(b?.life && tame(b) ? [b] : [])]) if (open(q, q.r)) this.smite(p, q, o.power * this.guardOf(q).fire), q.gone <= 0 && (this.stagger(q, 0.7, p), this.kick(q, q.x - x, q.z - z, 3, o.who));
      for (const q of this.solid) if (!q.life && q.gone <= 0 && !q.by && !q.fixed && Math.hypot(q.x - x, q.z - z) < 1.7 + q.r && open(q, q.r)) this.kick(q, q.x - x || 0.01, q.z - z, Math.min(4, 60 / q.mass), o.who);
      for (const q of this.players) if (Math.hypot(q.x - x, q.z - z) < 1.3 && open(q, 0)) this.wound(q, 10, x, z);
      return this.scald(x, z, 1.7, y);
    }
    if (o.kind === "volt") { if (b?.life) this.smite(p, b, o.power); return above ? void 0 : this.zap(x, z, o.who); }
    if (o.kind === "frost") { above || this.frost(x, z, 0.75, o.who); if (b?.life && b.gone <= 0) this.smite(p, b, o.power), b.gone <= 0 && this.stagger(b, 0.4, p); return; }
    if (o.kind === "fire") { if (b?.life) this.smite(p, b, o.power * this.guardOf(b).fire), b.gone <= 0 && this.feed(b, 1.1); return this.scald(x, z, 0.35, y); }
    if (!b || wall) return;
    if (o.kind === "dark") return b.life ? (this.smite(p, b, o.power), void (b.gone <= 0 && this.stagger(b, 0.25, p))) : this.damage(b, 6);
    if (this.spare(b, x - o.vx, z - o.vz)) return;
    // 던진 단검: 굳었거나 잠든 적에게는 치명타다
    const crit = !!b.life && (b.life.mood === "stun" || b.life.mood === "splat"), n = Math.max(1, Math.round(o.power * (crit ? critical(this, p, b) : this.guardOf(b).pierce) * (b.life && p ? perk(p, "hunt") : 1)));
    this.events.push({ type: "hit", who: o.who, target: b.id, kind: "pierce", precise: true, crit, weak: false, amount: n, fire: 0, x, y: Math.max(0, o.y - 0.9), z, dx: o.vx / 15, dz: o.vz / 15 });
    if (b.life) this.stagger(b, 0.2, p);
    this.damage(b, n);
  },
  /** 자리에 남은 주문을 한 순간씩 돌린다. */
  lingering(this: World): void {
    for (const q of this.fields) {
      q.t -= TICK;
      const y = this.walls.land(q.x, q.z);
      if (q.kind === "roots") {
        // 뿌리도 나무다. 불길이 닿으면 붙들린 것과 함께 탄다
        if (this.flames.some((f) => Math.hypot(f.x - q.x, f.z - q.z) < f.r + q.r * 0.8)) { this.scald(q.x, q.z, q.r, y), this.events.push({ type: "flare", x: q.x, z: q.z, r: q.r * 0.8 }), (q.t = 0); continue; }
        for (const b of this.foesNear(q.x, q.z, q.r)) if (b.y < y + 0.6 && this.rooted0(q.x, q.z, b) && b.life!.mood !== "leap") (b.vx = b.vz = 0), b.life!.mood !== "splat" && Object.assign(b.life!, { mood: "stun", t: 0, wait: Math.max(0.2, Math.min(q.t, 0.4)) });
      } else if (q.kind === "rain" && this.n % 20 === 0) {
        this.drench(q.x, q.z, q.r, "water", 0, 1.3);
        if (this.n % 60 === 0) for (const p of this.players) if (!p.down && Math.abs(p.y - y) < 1.3 && Math.hypot(p.x - q.x, p.z - q.z) < q.r) this.soothe(p, p, 6);
        for (const o of this.puddles) if (o.burn! > 0 && level(o, y) && Math.hypot(o.x - q.x, o.z - q.z) < q.r) o.burn = 0;
      }
    }
    this.fields = this.fields.filter((q) => q.t > 0);
  },
  /** 연기 속에 있어 보이지 않는가. */
  veiled(this: World, p: Player): boolean {
    return this.fields.some((q) => q.kind === "smoke" && Math.hypot(q.x - p.x, q.z - p.z) < q.r);
  },
};
