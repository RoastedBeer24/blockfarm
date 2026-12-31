// 농장에 들어오는 야생동물: 오는 날과 때, 담의 틈, 자는 동안의 셈, 남는 흔적 (docs/wildlife.md). World에 붙는 함수들이다.
// 들어온 다음의 행동은 걷는 것은 raid.ts, 나는 것은 fowl.ts에 있다.
import { become, born, type Creature } from "./creatures";
import { NIGHT } from "./craft";
import { type Crop, CROPS, isCrop, type Item, ITEM } from "./items";
import { reachOf } from "./raid";
import type { Path } from "./route";
import { seasonOf } from "./season";
import { type Body, KINDS, nameOf, yawOf } from "./types";
import type { World } from "./world";

export type Guest = "crow" | "gorani" | "boar" | "bear";
export const GUESTS: Guest[] = ["crow", "gorani", "boar", "bear"];
/** 담의 틈: 안쪽에 내려서는 자리와, 바깥을 보는 방향. */
export interface Gap { x: number; z: number; dx: number; dz: number }
/** 농장에 온 동물의 마음. t는 머무는 시간, full은 더 먹을 수, scares는 놀란 수. */
export interface Raid { t: number; full: number; scares: number; gap: number; leave?: boolean; /** 뛰어넘을 자리가 없어 물러선 수. */ balks?: number; /** 먹을 것을 못 찾아 둘러보았는가. */ looked?: boolean; /** 배가 찼는가. */ sated?: boolean; goal?: Goal; phase?: "circle" | "land" | "away"; hx?: number; hz?: number; angry?: number }
/** 노리는 것: 심은 것, 떨어진 먹이, 상자. rest는 까마귀가 쉬려고 고른 자리다. */
export type Goal = { what: "plot" | "loot" | "chest" | "rest"; id: number; x: number; z: number };
/** 남은 흔적. */
export interface Track { x: number; z: number; a: number; k: Guest | "dirt"; day: number }
/** 밤사이 다녀간 것: 누가, 무엇을 몇 포기, 먹을 것을 몇 개, 부순 울타리. */
export interface Report { kind: Guest; lost: [Crop, number][]; food: number; broke: number; /** 고친 담이 버텼는가(held), 무너졌는가(fell). */ wall?: "held" | "fell" }

/** 철마다 하루에 올 확률 (봄, 여름, 가을, 겨울). 하루에 한 무리만 온다. */
export const CHANCE: Record<Guest, [number, number, number, number]> = { crow: [0.18, 0.14, 0.22, 0.06], gorani: [0.1, 0.08, 0.1, 0.06], boar: [0.03, 0.06, 0.12, 0.03], bear: [0.03, 0.02, 0.04, 0] };
/** 깨어 있을 때 오는 때(분)와, 자는 동안 오는 몫. */
const HOURS: Record<Guest, [number, number, number]> = { crow: [365, 720, 0], gorani: [1080, 1400, 0.55], boar: [1110, 1440, 0.6], bear: [1110, 1400, 0.5] };
/** 처음 이만큼의 날에는 까마귀만 온다. */
const GENTLE = 7;
/** 허수아비, 등불, 불이 지키는 거리. */
export const SCARE = 6, LIT = 5, HOT = 4;
/** 머무는 시간 (초. 게임으로 세 시간쯤), 배가 찬 뒤 더 어슬렁거리는 시간, 소리가 난 뒤 나타날 때까지. */
export const STAY = 130, LINGER = 30, WARN = 8;
const ASLEEP = 9999;
const roll = (luck: number, day: number, s: number): number => { const v = Math.sin((luck % 9973) * 12.9898 + day * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };
/** 그날 올 동물과 때. 농장의 씨앗이 정하므로 불러와도 바뀌지 않는다. 때가 9999면 자는 동안이다. */
export function guestOf(luck: number, day: number): { kind: Guest; at: number } | null {
  let r = roll(luck, day, 1);
  for (const kind of GUESTS) {
    const p = CHANCE[kind][seasonOf(day)];
    if (r < p) {
      if (day <= GENTLE && kind !== "crow") return null;
      const [from, to, late] = HOURS[kind];
      return { kind, at: roll(luck, day, 2) < late ? ASLEEP : from + (to - from) * roll(luck, day, 3) };
    }
    r -= p;
  }
  return null;
}
/** 먹이로 치는 물건. */
export const edible = (k: Item): boolean => !!ITEM[k].food;
/** 뿌리채소: 멧돼지가 먼저 찾는다. */
export const isRoot = (b: Body): boolean => ["root", "tuber", "mud"].includes(CROPS[nameOf(b) as Crop]?.form);

export const visits = {
  /** 밭에 살아 있는 심은 것들. 나무와 물가의 것은 뺀다. */
  sown(this: World): Body[] {
    return this.plots.filter((b) => b.gone <= 0 && !b.dead && !b.giant && isCrop(nameOf(b)) && b.bed !== "tree" && b.bed !== "shore" && b.bed !== "log");
  },
  /** 그 자리를 무엇이 지키는가: 까마귀에게는 허수아비, 고라니에게는 불빛, 멧돼지와 곰에게는 불. night면 밤새 가는 것만 본다. */
  watched(this: World, kind: Guest, x: number, z: number, night = false): boolean {
    const near = (o: { x: number; z: number }, r: number) => Math.hypot(o.x - x, o.z - z) < r;
    if (kind === "crow") return this.tiles.some((b) => b.gone <= 0 && b.fix!.name === "scare" && b.state.burn <= 0 && near(b, SCARE));
    if (kind === "gorani" && (night || this.dark) && this.tiles.some((b) => b.gone <= 0 && b.fix!.name === "lamp" && near(b, LIT))) return true;
    return night ? this.solid.some((b) => b.gone <= 0 && b.fire && b.state.burn > NIGHT / 2 && near(b, HOT)) : this.flames.some((q) => q.r > 0.12 && near(q, HOT));
  },
  /** 올 만한 날인가. 심은 것이 없어도 온다. */
  tempting(this: World, kind: Guest): boolean {
    return this.spoiled !== this.day - 1 && !(kind === "crow" && (this.pouring > 0.2 || this.force("wind", "blizzard") > 0.3)) && (kind === "crow" || (kind === "gorani" ? this.openGaps().length : this.gaps.length) > 0);
  },
  /** 때가 되었는지 본다. 반 초에 한 번. */
  greet(this: World): void {
    if (this.visit) {
      if ((this.visit.t -= 0.5) <= 0) { const { kind, gap } = this.visit; (this.visit = null), this.arrive(kind, gap); }
      return;
    }
    if (!this.seasons || !this.flowing || this.called === this.day) return;
    const g = guestOf(this.luck, this.day);
    if (!g || this.clock < g.at) return;
    this.called = this.day;
    if (this.tempting(g.kind)) this.summon(g.kind);
  },
  /** 부른다: 먼저 소리가 나고, 조금 뒤에 나타난다. */
  summon(this: World, kind: Guest): void {
    const gap = this.way(kind, Math.floor(this.dice() * Math.max(1, this.gaps.length))), g = this.gaps[gap];
    this.visit = { kind, t: WARN, gap };
    this.events.push({ type: "near", kind, x: g ? g.x + g.dx * 3 : this.wide / 2, z: g ? g.z + g.dz * 3 : 0 });
  },
  /** 들어올 틈: 고른 틈의 앞이 막혔거나 거기서 먹을 것까지 길이 없으면 다른 틈으로 온다. */
  way(this: World, kind: Guest, first: number): number {
    if (kind === "crow") return first;
    // 고친 틈으로는 오지 않는다. 모두 막혔으면 하나를 골라 들이받는다
    const free = this.openGaps(), at = this.gaps.map((_, k) => (first + k) % this.gaps.length).filter((k) => !free.length || free.includes(k)), me = (k: number) => ({ ...KINDS[kind], id: -1, kind, x: this.gaps[k].x, y: 0, z: this.gaps[k].z }) as Body;
    const open = at.filter((k) => this.passable(me(k))(this.gaps[k].x, this.gaps[k].z));
    return open.find((k) => { const g = this.gaps[k], q = this.lures(kind, g.x, g.z)[0]; return q && this.trespass(kind, () => this.route(me(k), q.x, q.z, reachOf(kind, q), 5000, 70)); }) ?? open[0] ?? at[0] ?? first;
  },
  arrive(this: World, kind: Guest, gap: number): void {
    const n = kind === "crow" ? 2 + Math.floor(this.dice() * 2) : kind === "gorani" ? 1 + Math.floor(this.dice() * 1.6) : 1, g = this.gaps[gap], make = KINDS[kind];
    if (!g && kind !== "crow") return;
    // 오는 사이에 그 틈을 고쳤으면 열린 틈으로 온다
    if (kind !== "crow" && this.wallLeft(gap) > 0 && this.openGaps().length) return this.arrive(kind, this.way(kind, gap));
    // 고친 담은 들이받아 보고, 버티면 돌아간다
    if (kind !== "crow" && this.wallLeft(gap) > 0 && (kind === "gorani" || !this.batter(kind, gap))) return;
    // 먼저 가 볼 데: 밭이 있으면 밭, 없으면 사람이 있는 쪽
    const field = this.sown(), someone = this.players[Math.floor(this.dice() * this.players.length)] ?? { x: this.wide / 2, z: this.deep / 2 }, hub = field.length ? field[Math.floor(this.dice() * field.length)] : { x: Math.max(6, Math.min(this.wide - 8, someone.x)), z: Math.max(6, Math.min(this.deep - 8, someone.z + 3)) };
    for (let i = 0; i < n; i++) {
      const old = this.solid.find((b) => b.kind === kind && b.life && b.gone > 0), side = i * 0.9 * (i % 2 ? 1 : -1);
      const [x, z] = kind === "crow" ? [hub.x - 16 + i * 1.5, hub.z - 9 - i] : [g.x + g.dx * 3.2 + g.dz * side, g.z + g.dz * 3.2 + g.dx * side];
      const b = old ?? this.add(kind as Creature, x, z);
      Object.assign(b, { gone: 0, hp: make.hp, left: make.hp, x, z, y: kind === "crow" ? 6 + i * 0.6 : 0, vx: 0, vy: 0, vz: 0, by: 0, hurled: false, state: { burn: 0, hot: 0, wet: 0, heat: 0, oil: 0, fed: 0 } });
      const f = (b.life = born(x, z, -1, 0, kind === "crow" ? yawOf(1, 0.6) : yawOf(-g.dx, -g.dz)));
      f.raid = { t: STAY, full: kind === "crow" ? 1 : kind === "gorani" ? 2 : 3, scares: 0, gap, hx: hub.x, hz: hub.z };
      if (kind === "crow") become(f, "fly"), (f.raid.phase = "circle"), (f.wait = 3 + i * 1.6);
      else this.vault(b, f, g.x + g.dz * side * 0.7, g.z + g.dx * side * 0.7, 0.8 + i * 0.35);
    }
    this.events.push({ type: "guest", kind, n });
  },
  /** 나무 울타리(곰은 돌담 울타리까지)가 없는 셈 치고 길을 찾는다. 뛰어넘거나 부수며 지나갈 것이기 때문이다. */
  trespass<T>(this: World, kind: Guest, find: () => T): T {
    const open = this.tiles.filter((b) => b.gone <= 0 && (b.fix!.name === "rail" || b.fix!.name === "gate" || (kind === "bear" && b.fix!.name === "dike"))).flatMap((b) => b.fix!.blocks.filter((q) => !q.off));
    for (const q of open) q.off = true;
    const got = find();
    for (const q of open) q.off = false;
    return got;
  },
  /** 노릴 만한 것을 가까운 것부터. 떨어진 먹이가 있으면 그것이 먼저다. */
  lures(this: World, kind: Guest, x: number, z: number, night = false): Goal[] {
    const far = (o: { x: number; z: number }) => Math.hypot(o.x - x, o.z - z), safe = (o: { x: number; z: number }) => !this.watched(kind, o.x, o.z, night), out: [number, Goal][] = [];
    if (kind !== "crow") for (const l of this.loot) if (l.t < 1e8 && edible(l.kind) && safe(l)) out.push([far(l) - 14, { what: "loot", id: l.id, x: l.x, z: l.z }]);
    if (kind === "bear") {
      for (const b of this.plots) if (b.gone <= 0 && !b.dead && b.bed === "tree" && (b.grown ?? 0) >= 1 && safe(b)) out.push([far(b), { what: "plot", id: b.id, x: b.x, z: b.z }]);
      for (const b of this.solid) if (b.kind === "chest" && b.gone <= 0 && !b.by && b.store && (Object.keys(b.store) as Item[]).some((k) => edible(k) && b.store![k]! > 0) && safe(b)) out.push([far(b) - 4, { what: "chest", id: b.id, x: b.x, z: b.z }]);
    } else for (const b of this.sown()) {
      const g = b.grown ?? 1;
      // 까마귀는 갓 심은 것과 열매를, 고라니는 잎이 난 것을 고른다
      if ((kind === "crow" && g > 0.35 && g < 1) || (kind === "gorani" && g < 0.2) || !safe(b)) continue;
      out.push([far(b) - (kind === "boar" && isRoot(b) ? 8 : 0), { what: "plot", id: b.id, x: b.x, z: b.z }]);
    }
    return out.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).map((q) => q[1]);
  },
  /** 집처럼 높은 것의 속이거나 나뭇잎 밑인가. 새가 내려앉으면 파묻힌다. */
  lofty(this: World, x: number, z: number): boolean {
    const [sx, sz] = this.walls.settle(x, z, 0.3, 3, 9);
    return Math.hypot(sx - x, sz - z) > 1e-3 || [...this.around(x, z, 2)].some((b) => b.gone <= 0 && b.mat === "tree" && Math.hypot(b.x - x, b.z - z) < 2);
  },
  /** 어슬렁거리다 갈 자리: 농장 안의 아무 데나. 지키는 것의 둘레는 피한다. */
  haunt(this: World, kind: Guest, x: number, z: number, far: number): [number, number] | null {
    const e = this.edge ?? { x1: this.wide, z1: this.deep };
    for (let i = 0; i < 8; i++) {
      const a = this.dice() * 6.28, d = far * (0.4 + 0.6 * this.dice()), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (px > 3 && pz > 3 && px < e.x1 - 2 && pz < e.z1 - 2 && this.walls.land(px, pz) === 0 && !(this.pond && this.pond.edge(px, pz) < 0.6) && !this.watched(kind, px, pz) && !(kind === "crow" && this.lofty(px, pz))) return [px, pz];
    }
    return null;
  },
  /** 먹은 것을 셈한다: 심은 것은 없어지거나 덜 자란 데로 돌아간다. */
  devour(this: World, kind: Guest, q: Goal, by = -1): Crop | Item | null {
    if (q.what === "loot") {
      const l = this.loot.find((o) => o.id === q.id);
      if (!l || l.t > 1e8) return null;
      if ((l.n ?? 1) > 1) l.n!--;
      else l.t = 1e9, (this.loot = this.loot.filter((o) => o !== l));
      return this.events.push({ type: "eaten", kind, by, x: q.x, z: q.z }), l.kind;
    }
    const b = this.bodies[q.id];
    if (b.gone > 0) return null;
    if (q.what === "chest") {
      const k = (Object.keys(b.store ?? {}) as Item[]).find((i) => edible(i) && b.store![i]! > 0);
      if (!k) return null;
      if (--b.store![k]! <= 0) delete b.store![k];
      this.weighChest(b);
      return this.events.push({ type: "eaten", kind, by, x: b.x, z: b.z }), k;
    }
    const crop = nameOf(b) as Crop;
    this.spoiled = this.day;
    if (kind === "bear") {
      // 과일나무를 흔들어 떨어뜨린다. 떨어진 것은 곰도 사람도 주울 수 있다
      b.grown = 1 - (CROPS[crop].again ?? 1) / CROPS[crop].days;
      for (let i = 0; i < 3; i++) this.drop(CROPS[crop].item, b.x + (this.dice() - 0.5) * 1.6, b.z + 0.6 + this.dice() * 0.5, 1.2);
    } else if (kind === "gorani") b.grown = Math.max(0.05, (b.grown ?? 1) - 0.35);
    else {
      this.lose(b, "harvest");
      if (kind === "boar") {
        const m = this.mulchOf(b);
        if (m) this.lose(m, "harvest");
        (b.moist = false), this.mark(b.x, b.z, this.dice() * 6.28, "dirt");
      }
    }
    this.events.push({ type: "eaten", kind, by, x: b.x, z: b.z, crop });
    return crop;
  },
  mark(this: World, x: number, z: number, a: number, k: Track["k"]): void {
    if (this.tracks.length >= 120) this.tracks.shift();
    this.tracks.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, a: Math.round(a * 100) / 100, k, day: this.day });
  },
  /** 자는 동안 다녀간 것. 볼 때와 같은 규칙으로 길과 지키는 것을 보고, 많아야 세 포기를 잃는다. 날이 바뀌기 전에 부른다. */
  nightly(this: World): Report | null {
    // 소리가 난 뒤 나타나기 전에 잠들었으면 그 동물이 자는 동안 온다
    const due = this.visit;
    if (!this.seasons || (this.called === this.day && !due)) return null;
    const g = due ?? guestOf(this.luck, this.day);
    // 까마귀는 낮에만 온다. 일찍 잠들었으면 저녁에 올 것도 자는 동안 온다
    if (!g || g.kind === "crow" || !this.tempting(g.kind)) return null;
    const { kind } = g, out: Report = { kind, lost: [], food: 0, broke: 0 }, lost = new Map<Crop, number>(), first = due?.gap ?? Math.floor(this.dice() * this.gaps.length);
    this.called = this.day;
    // 틈이 모두 막혔으면 하나를 들이받는다
    if (!this.openGaps().length) {
      if (!this.batter(kind, first)) return (out.wall = "held"), out;
      out.wall = "fell";
    }
    let left = 1 + Math.floor(this.dice() * 3), marked = 0;
    for (let k = 0; k < this.gaps.length && left > 0 && !lost.size && !out.food; k++) {
      if (this.wallLeft((first + k) % this.gaps.length) > 0) continue;
      const gap = this.gaps[(first + k) % this.gaps.length], me = { ...KINDS[kind], id: -1, kind, x: gap.x, y: 0, z: gap.z } as Body;
      if (!marked) for (let i = (marked = 1) - 1; i < 4; i++) this.mark(gap.x - gap.dx * i * 0.9 + (i % 2) * 0.3, gap.z - gap.dz * i * 0.9 + (i % 2) * 0.3, yawOf(-gap.dx, -gap.dz), kind);
      for (const q of this.lures(kind, gap.x, gap.z, true).slice(0, 8)) {
        if (left <= 0) break;
        const way = this.trespass(kind, () => this.route(me, q.x, q.z, reachOf(kind, q) + 0.15, 5000, 70));
        if (!way) continue;
        out.broke += this.smashed(kind, me, way), this.trail0(kind, me, way);
        const end = way.at(-1)!;
        (me.x = end[0]), (me.z = end[1]);
        const got = this.devour(kind, q);
        if (!got) continue;
        left--;
        q.what === "plot" ? lost.set(got as Crop, (lost.get(got as Crop) ?? 0) + 1) : out.food++;
      }
    }
    out.lost = [...lost];
    return out;
  },
  /** 그 길에서 부수고 지나간 나무 울타리의 수. */
  smashed(this: World, kind: Guest, b: Body, way: Path): number {
    if (kind === "gorani") return 0;
    let n = 0, [x, z] = [b.x, b.z];
    for (const [x1, z1] of way) {
      const l = Math.hypot(x1 - x, z1 - z);
      for (let d = 0; d <= l; d += 0.25) { const t = this.tileAt(x + ((x1 - x) * d) / (l || 1), z + ((z1 - z) * d) / (l || 1)); if (t && (t.fix!.name === "rail" || (t.fix!.name === "gate" && !t.open))) this.lose(t, "broke"), n++; }
      (x = x1), (z = z1);
    }
    return n;
  },
  /** 그 길에 발자국을 남긴다. 밭에 가까운 쪽부터 몇 걸음이면 된다. */
  trail0(this: World, kind: Guest, b: Body, way: Path): void {
    const all: [number, number, number][] = [];
    let [x, z] = [b.x, b.z];
    for (const [x1, z1] of way) { const l = Math.hypot(x1 - x, z1 - z), a = yawOf(x1 - x, z1 - z); for (let d = 0.4; d < l; d += 1.1) all.push([x + ((x1 - x) * d) / l, z + ((z1 - z) * d) / l, a]); (x = x1), (z = z1); }
    for (const [px, pz, a] of all.slice(-22)) this.mark(px, pz, a, kind);
  },
};
