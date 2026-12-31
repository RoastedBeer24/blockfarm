// 함께하기의 계산 쪽: 들어오고 나가기, 세상을 통째로 옮겨 적기, 서로 같은지 견주기. World에 붙는 함수들이다.
// 모두가 같은 입력으로 같은 계산을 돌린다. 그래서 오가는 것은 입력뿐이고, 처음 들어올 때와 어긋났을 때만 세상을 통째로 보낸다.
import { isShed } from "./shed";
import { CLASSES } from "./calling";
import type { Arrow } from "./archery";
import type { Block } from "./shape";
import { isCrop, type Item } from "./items";
import type { Body, Player } from "./types";
import { isTile, TILES } from "./tiles";
import { type Blow, TOOLS } from "./weapons";
import { ART_LIST, blowOf } from "./arts";
import type { World } from "./world";

const FLAT = ["comers", "folks", "pieces", "day", "clock", "money", "flowing", "seed", "drops", "n", "wells", "shipped", "ordered", "orders", "book", "luck", "forced", "ice", "holes", "floors", "floorsN", "snow", "pouring", "damp", "sky", "quiver", "thunder", "gust", "parched", "loot", "arrows", "bolts", "fields", "puddles", "streams", "films", "zones", "falls", "flames", "shelved", "visit", "called", "spoiled", "tracks", "mended"] as const;
type Edge = Pick<Block, "off" | "hi" | "full">;
/** 세상을 옮겨 적은 것. 그대로 보내거나(structuredClone) 다른 세상에 덮어쓸 수 있다. */
export interface Snapshot { gates?: [boolean, number][]; flat: Record<string, unknown>; players: Player[]; bodies: (Omit<Body, "fix" | "shape"> & { fix?: { name: string; edges: Edge[]; soft?: { r: number; h: number; slow: number; off?: boolean } }; shape?: Edge[] })[]; plots: number[]; busy: number[] }

const edges = (l: Block[]): Edge[] => l.map(({ off, hi, full }) => ({ off, hi, full }));
/** 동작 하나하나는 표에 있는 것이어야 한다. 이름과 몸짓으로 되찾는다. */
const MOVES = TOOLS.flatMap((w, t) => [...w.blows, ...w.air, ...(w.arm ? ART_LIST.filter(([, a]) => a.fits.includes(w.breed!)).map(([k]) => blowOf(k, t)) : []), ...(w.work ? [w.work] : [])].map((m) => [t, m] as [number, Blow]));
export const sync = {
  leave(this: World, id: number): void {
    const p = this.players.find((q) => q.id === id);
    if (!p) return;
    this.setdown(p);
    // 가방에 모은 것은 두고 간다. 들어올 때 받은 것만 도로 가져간다
    for (const [k, n] of this.spares(p)) {
      // 쓰던 것은 쓰던 채로 하나씩 놓는다
      const old = (p.worn[k] ?? []).slice(0, n);
      for (const v of old) this.drop(k, p.x, p.z, p.y), (this.loot.at(-1)!.old = [...v]);
      if (n > old.length) this.drop(k, p.x, p.z, p.y, n - old.length), (this.loot.at(-1)!.n = n - old.length);
    }
    // 받은 화살을 남에게 주고 나갔으면 다시 들어와도 그만큼 적게 가진다
    const rest = this.quivered(p);
    if (rest !== null) this.quiver[p.tag!] = rest;
    this.players = this.players.filter((q) => q !== p);
    // 제 화살을 받고 들어왔으므로 모자란 만큼은 쏜 것에서 가지고 나간다. 농장에서 얻은 몫은 땅에 남는다
    const own = new Set(this.takes(p));
    (this.arrows = this.arrows.filter((a) => !own.has(a))), this.arrows.forEach((a) => a.who === id && (a.who = 0));
    // 주문한 것은 농장 주인이 받는다. 그 번호로 새로 들어온 사람의 것이 되지 않게 한다
    const host = this.players[0];
    if (host) this.orders = this.orders.map((q) => (q[0] === id ? [host.id, q[1]] : q));
    // 남은 사람이 모두 누워 있으면 다음 순간에 날이 넘어간다. 여기서 넘기면 화면이 모른다
    this.parted = true;
  },
  /** 손님에게 남은 시작 화살: 가방의 것과, 쏘아서 아직 땅에 박혀 있는 것. */
  quivered(this: World, p: Player): number | null {
    if (!p.guest || !p.tag || !p.outfitted || !p.calling || !(CLASSES[p.calling].gear as string[]).includes("bow")) return null;
    return Math.min(20, p.bag.arrow + this.arrows.filter((a) => a.who === p.id).length);
  },
  /** 손님이 나갈 때 가지고 갈, 쏘아 둔 화살. */
  takes(this: World, p: Player): Arrow[] {
    return this.quivered(p) === null ? [] : this.arrows.filter((a) => a.who === p.id).slice(0, Math.max(0, 20 - p.bag.arrow));
  },
  /** 그 사람의 가방에서 들어올 때 받은 것을 뺀 나머지. */
  spares(this: World, p: Player): [Item, number][] {
    const kit: Partial<Record<Item, number>> = { ...(p.guest ? {} : this.startKit()), ...(p.outfitted && p.calling && (CLASSES[p.calling].gear as string[]).includes("bow") && { arrow: 20 }) };
    return (Object.keys(p.bag) as Item[]).map((k) => [k, p.bag[k] - (kit[k] ?? 0)] as [Item, number]).filter(([, n]) => n > 0);
  },
  /** 모두 자리에 누웠거나 쓰러졌으면 날이 넘어간다. */
  gather0(this: World): void {
    if (this.players.length && this.players.every((q) => q.bed || q.down)) this.dawn(this.players.some((q) => q.bed) ? "sleep" : "fell");
  },
  /** 잠자리에 든다. 여럿이면 모두 누울 때까지 기다린다. */
  rest(this: World, p: Player): void {
    p.bed = true;
    this.gather0();
    if (p.bed) this.events.push({ type: "waiting", who: p.id });
  },
  /** 쓰러진다. 남은 사람이 있으면 그 자리에 누워 기다린다. */
  fall(this: World, p: Player): void {
    this.setdown(p);
    p.tow = null;
    this.endChore(p), this.end(p);
    (p.down = true), (p.health = 0), (p.bed = false), (p.gx = p.gz = 0);
    this.gather0();
  },
  snapshot(this: World): Snapshot {
    const flat = Object.fromEntries(FLAT.map((k) => [k, this[k]]));
    return structuredClone({
      flat, gates: this.swings.map((s) => [s.open, s.out]), players: this.players, plots: this.plots.map((b) => b.id), busy: [...this.busy].map((b) => b.id),
      bodies: this.bodies.map(({ fix, shape, ...b }) => ({ ...b, shape: shape && edges(shape), fix: fix && { name: fix.name, edges: edges(fix.blocks), soft: fix.thicket && { r: fix.thicket.r, h: fix.thicket.h, slow: fix.thicket.slow, off: fix.thicket.off } } })),
    }) as Snapshot;
  },
  /** 갓 지은 세상에 옮겨 적은 것을 덮어쓴다. 벽과 덤불은 이 세상의 것을 그대로 쓰고 상태만 맞춘다. */
  restoreAll(this: World, s: Snapshot): void {
    const q = structuredClone(s);
    // 없는 몸을 모두 세운 다음에 상태를 맞춘다. 함께 하면 나중에 세운 울타리가 앞서 맞춘 이웃의 팔을 도로 켠다
    q.bodies.forEach(({ fix, ...o }, i) => void (this.bodies[i] ?? (fix && isCrop(fix.name) ? this.addPlot(o.x, o.z, o.bed) : fix && fix.name in TILES ? this.setTile(fix.name, o.x, o.z, o.wood, o.turn) : this.add(o.kind, o.x, o.z, o.y))));
    q.bodies.forEach((o, i) => {
      const { fix, shape, ...plain } = o, b = this.bodies[i];
      if (b.id !== i) throw new Error(`몸의 차례가 어긋난다: ${i} ${o.kind}`);
      for (const k of Object.keys(b) as (keyof Body)[]) if (k !== "fix" && k !== "shape" && !(k in plain)) delete b[k];
      Object.assign(b, plain);
      if (fix && b.fix) {
        b.fix.name = fix.name;
        fix.edges.forEach((e, k) => Object.assign(b.fix!.blocks[k], e));
        if (fix.soft && b.fix.thicket) Object.assign(b.fix.thicket, fix.soft);
      }
      shape?.forEach((e, k) => b.shape && Object.assign(b.shape[k], e));
    });
    Object.assign(this, q.flat);
    this.plots = q.plots.map((i) => this.bodies[i]);
    (this.tiles = this.bodies.filter(isTile)), (this.sheds = this.tiles.filter(isShed));
    q.gates?.forEach(([open, out], i) => { const s = this.swings[i]; if (s) (s.open = s.block.off = open), (s.out = out); });
    this.refurnish(), this.seatFolks();
    this.busy = new Set(q.busy.map((i) => this.bodies[i]));
    this.players = q.players;
    for (const p of this.players) {
      p.weapon = TOOLS[p.tool];
      p.move = p.move && (MOVES.find(([t, m]) => t === p.tool && m.clip === p.move!.clip && m.name === p.move!.name && m.cost === p.move!.cost && m.step === p.move!.step && m.from === p.move!.from)?.[1] ?? p.move);
    }
    this.events = [];
  },
  /** 세상의 지문. 같은 계산을 했으면 같다. */
  print(this: World): string {
    let h = 2166136261;
    const put = (v: number) => {
      const n = Math.round(v * 1e5) | 0;
      h = Math.imul(h ^ (n & 0xffff), 16777619), (h = Math.imul(h ^ (n >>> 16), 16777619));
    };
    [this.n, this.seed, this.clock, this.money, this.puddles.length, this.loot.length, this.arrows.length, this.bolts.length, this.fields.length, Object.keys(this.floors).length, ...this.mended].forEach(put);
    for (const p of this.players) [p.id, p.x, p.y, p.z, p.health, p.hold, p.stamina, p.mana ?? 0, p.board ?? 0].forEach(put);
    for (const b of this.bodies) if (b.kind !== "grass" || b.gone > 0 || b.state.burn > 0) [b.id, b.x, b.y, b.z, b.left === Infinity ? 0 : b.left, b.gone > 1e8 ? 1 : b.gone, b.state.burn].forEach(put), b.store && Object.values(b.store).forEach(put);
    for (const q of this.folks) [q.x, q.z, q.at].forEach(put);
    for (const q of this.pieces) [q.x, q.z, q.turn].forEach(put);
    for (const q of this.puddles) [q.x, q.z, q.r].forEach(put);
    return (h >>> 0).toString(36);
  },
};
