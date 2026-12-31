// 집 안의 가구: 집어서 가방에 넣고, 마음대로 돌려 다시 놓는다. World에 붙는 함수들이다 (docs/rooms.md).
// 모양은 모델의 블록에서 나온다(play/flow.ts가 재어서 준다). 새 가구는 items.ts에 한 줄(furn), craft.ts에 만드는 법 한 줄이면 된다.
import { type Item, ITEM } from "./items";
import { type Block, over } from "./shape";
import { type Place, type Player, RULES } from "./types";
import type { World } from "./world";

/** 가구의 쓰임. stand는 바닥에 서고, rug는 깔고, wall은 벽에 건다. */
export interface Furn { model: string; kind: "stand" | "rug" | "wall"; bed?: boolean; /** 앉는 자리인가. */ seat?: boolean; /** 불이 타는가, 밤에 켜지는 등인가. */ fire?: boolean; lamp?: boolean }
export interface Piece { k: Item; x: number; z: number; turn: number }
/** 모양 하나: 가구의 가운데에서 잰 볼록한 조각과 높이. */
export type Form = { p: [number, number][]; lo: number; hi: number }[];
/** 가구를 놓는 집: 방의 네모, 문이 있는 자리(남쪽 벽의 x), 창(가구를 걸지 못하는 데: 벽, 가운데, 반너비). */
export interface Home { x0: number; z0: number; x1: number; z1: number; door: number; windows: [Wall, number, number][]; forms: Record<string, Form>; start: Piece[] }
export type Wall = "n" | "s" | "w" | "e";
export const MOST_PIECES = 60, HANG = 1.75;
const E = Math.PI / 2, GAP = 0.012;
/** 벽마다 그 벽에 건 것이 보는 각도. */
export const FACE: Record<Wall, number> = { n: 0, s: Math.PI, w: E, e: -E };
export const wallOf = (turn: number): Wall => (Math.abs(Math.sin(turn)) > 0.7 ? (Math.sin(turn) > 0 ? "w" : "e") : Math.cos(turn) > 0 ? "n" : "s");
const put = (f: Form, x: number, z: number, turn: number): Form => { const c = Math.cos(turn), s = Math.sin(turn); return f.map((q) => ({ ...q, p: q.p.map(([a, b]) => [x + a * c + b * s, z + b * c - a * s] as [number, number]) })); };
/** 볼록한 두 모양이 겹치는가. */
function meets(a: [number, number][], b: [number, number][]): boolean {
  for (const s of [a, b]) for (let i = 0; i < s.length; i++) {
    const q = s[(i + 1) % s.length], nx = q[1] - s[i][1], nz = s[i][0] - q[0], l = Math.hypot(nx, nz) || 1, u = a.map((v) => (v[0] * nx + v[1] * nz) / l), w = b.map((v) => (v[0] * nx + v[1] * nz) / l);
    if (Math.max(...u) <= Math.min(...w) + 0.005 || Math.max(...w) <= Math.min(...u) + 0.005) return false;
  }
  return true;
}
const round = (v: number): number => Math.round(v * 1000) / 1000;
export const furnish = {
  form(this: World, k: Item): Form { return this.home?.forms[ITEM[k].furn!.model] ?? [{ p: [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]], lo: 0, hi: 0.8 }]; },
  /** 가구를 놓을 자리. 벽을 넘으면 안으로 밀어 붙이고, 벽에 거는 것은 가장 가까운 벽에 붙인다. */
  furnSpot(this: World, p: Player, k: Item, at: [number, number] | null, spin = 0): { x: number; y: number; z: number; r: number; turn: number; ok: boolean; note: string } {
    const h = this.home, d = ITEM[k].furn!;
    let x = at?.[0] ?? p.x - Math.sin(p.yaw) * 1.2, z = at?.[1] ?? p.z - Math.cos(p.yaw) * 1.2, turn = spin, y = 0;
    const out = (note: string) => ({ x: round(x), y, z: round(z), r: 0.34, turn, ok: !note, note });
    if (!h || p.x < h.x0 || p.x > h.x1 || p.z < h.z0 || p.z > h.z1) return out("집 안에 놓는다");
    (x = Math.max(h.x0, Math.min(h.x1, x))), (z = Math.max(h.z0, Math.min(h.z1, z)));
    const far = Math.hypot(x - p.x, z - p.z) > 4.5, all = this.pieces.map((q) => ({ q, d: ITEM[q.k].furn!, f: put(this.form(q.k), q.x, q.z, q.turn) }));
    if (d.kind === "wall") {
      const side = ([["n", z - h.z0], ["s", h.z1 - z], ["w", x - h.x0], ["e", h.x1 - x]] as [Wall, number][]).sort((a, b) => a[1] - b[1])[0][0], flat = side === "n" || side === "s", wide = Math.max(...this.form(k).flatMap((q) => q.p.map((v) => Math.abs(v[0])))) + 0.04;
      (turn = FACE[side]), (y = HANG);
      flat ? ((z = side === "n" ? h.z0 : h.z1), (x = Math.max(h.x0 + wide, Math.min(h.x1 - wide, x)))) : ((x = side === "w" ? h.x0 : h.x1), (z = Math.max(h.z0 + wide, Math.min(h.z1 - wide, z))));
      const u = flat ? x : z;
      if (far) return out("너무 멀다");
      if (h.windows.some(([w, c, r]) => w === side && Math.abs(c - u) < r + wide)) return out("창이 있다");
      if (side === "s" && Math.abs(h.door - u) < 0.66 + wide) return out("문이 있다");
      if (all.some(({ q, d: o }) => o.kind === "wall" && wallOf(q.turn) === side && Math.abs((flat ? q.x : q.z) - u) < wide + Math.max(...this.form(q.k).flatMap((v) => v.p.map((c) => Math.abs(c[0])))))) return out("다른 것이 걸려 있다");
      return out(this.pieces.length >= MOST_PIECES ? "가구가 너무 많다" : "");
    }
    // 벽을 넘은 만큼 안으로 민다
    let f = put(this.form(k), x, z, turn);
    const xs = f.flatMap((q) => q.p.map((v) => v[0])), zs = f.flatMap((q) => q.p.map((v) => v[1])), dx = Math.max(0, h.x0 + GAP - Math.min(...xs)) - Math.max(0, Math.max(...xs) - h.x1 + GAP), dz = Math.max(0, h.z0 + GAP - Math.min(...zs)) - Math.max(0, Math.max(...zs) - h.z1 + GAP);
    (x += dx), (z += dz), (f = put(this.form(k), x, z, turn));
    if (far) return out("너무 멀다");
    if (all.some(({ d: o, f: g }) => (d.kind === "rug") === (o.kind === "rug") && o.kind !== "wall" && f.some((a) => g.some((b) => a.lo < b.hi - 0.005 && b.lo < a.hi - 0.005 && meets(a.p, b.p))))) return out(d.kind === "rug" ? "깔개끼리는 겹치지 않는다" : "다른 가구가 있다");
    if (d.kind === "stand") {
      const gate: [number, number][] = [[h.door - 0.62, h.z1 - 1.15], [h.door + 0.62, h.z1 - 1.15], [h.door + 0.62, h.z1], [h.door - 0.62, h.z1]];
      if (f.some((q) => meets(q.p, gate))) return out("문 앞은 비워 둔다");
      if (this.players.some((q) => q.y < 1 && f.some((b) => over(q.x, q.z, RULES.radius, b.p)))) return out("사람이 서 있다");
      if (this.solid.some((o) => o.gone <= 0 && !o.by && f.some((b) => b.lo < o.y + o.h && over(o.x, o.z, o.r, b.p)))) return out("다른 물건이 있다");
    }
    return out(this.pieces.length >= MOST_PIECES ? "가구가 너무 많다" : "");
  },
  /** 가방의 가구를 놓는다. */
  setPiece(this: World, p: Player, k: Item, at: [number, number], turn: number): void {
    const q = this.furnSpot(p, k, at, turn);
    if (!(p.bag[k] > 0)) return;
    if (!q.ok) return void this.events.push({ type: "lack", who: p.id, need: q.note });
    p.bag[k]--, this.pieces.push({ k, x: q.x, z: q.z, turn: q.turn }), this.refurnish();
    // 떨어져 있던 것이 가구에 묻히지 않게 비킨다
    for (const l of this.loot) if (this.roofed(l.x) && l.t < 1e8) [l.x, l.z] = this.walls.settle(l.x, l.z, 0.15, l.y, 0.4);
    this.events.push({ type: "furnished", who: p.id, item: k, x: q.x, z: q.z, turn: q.turn, put: true });
  },
  /** 가구를 집어 가방에 넣는다. 누가 앉거나 누워 있으면 두고 본다. */
  takePiece(this: World, p: Player, x: number, z: number): void {
    const i = this.pieceAt(x, z), q = this.pieces[i];
    if (!q) return;
    if (this.players.some((o) => (o.bed && ITEM[q.k].furn!.bed) || (o.sit && Math.hypot(o.sit.x - q.x, o.sit.z - q.z) < 0.2))) return void this.events.push({ type: "lack", who: p.id, need: "누가 쓰고 있다" });
    this.pieces.splice(i, 1), p.bag[q.k]++, this.refurnish();
    this.events.push({ type: "furnished", who: p.id, item: q.k, x: q.x, z: q.z, turn: q.turn, put: false });
  },
  pieceAt(this: World, x: number, z: number): number { return this.pieces.findIndex((q) => Math.hypot(q.x - x, q.z - z) < 0.02); },
  /** 가구가 바뀌었다: 막는 벽과 할 일이 있는 자리를 다시 만든다. */
  refurnish(this: World): void {
    if (!this.home) return;
    this.piecesN++;
    for (const b of this.wares) this.walls.drop(b);
    this.wares = this.pieces.flatMap((q) => (ITEM[q.k].furn!.kind === "stand" ? put(this.form(q.k), q.x, q.z, q.turn).map((b): Block => ({ ...b, off: false })) : []));
    for (const b of this.wares) this.walls.add(b);
    /** 의자에서 일어나 설 자리: 앞, 옆, 비스듬한 앞, 뒤의 차례로 빈 데를 찾는다. 식탁에 바짝 붙인 의자는 옆으로 일어난다. */
    const rise = (x: number, z: number, s: number, c: number): [number, number] => {
      for (const d of [0.72, 0.95, 1.2]) for (const [f, e] of [[1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7], [-1, 0]]) { const a = x + (s * f + c * e) * d, b = z + (c * f - s * e) * d, g = this.walls.settle(a, b, RULES.radius, 0, RULES.tall, RULES.head); if (Math.hypot(g[0] - a, g[1] - b) < 0.05) return [a, b]; }
      return [x + s * 0.72, z + c * 0.72];
    };
    const at = (q: Piece): Place => {
      const d = ITEM[q.k].furn!, s = Math.sin(q.turn), c = Math.cos(q.turn), f = this.form(q.k).flatMap((b) => b.p), r = Math.max(0.2, Math.min(Math.max(...f.map((v) => Math.abs(v[0]))), Math.max(...f.map((v) => Math.abs(v[1]))))), name = ITEM[q.k].name, base = { x: q.x, z: q.z, name, piece: true, tall: Math.min(2, Math.max(...this.form(q.k).map((b) => b.hi))) + (d.kind === "wall" ? HANG : 0) };
      if (d.bed) return { ...base, kind: "door", r: r + 0.1 };
      if (d.seat) return { ...base, kind: "seat", r: 0.28, to: [...rise(q.x, q.z, s, c), Math.atan2(-s, -c)] };
      return { ...base, kind: "furn", r: d.kind === "wall" ? 0.5 : r };
    };
    this.places = [...this.fixed0, ...this.pieces.map(at)];
    const w = this.wakes(1)[0];
    this.bed = { x: w[0], z: w[1] };
  },
  /** 깨어날 자리 n곳: 침대 곁의 빈 데. 침대가 없으면 문 앞이다. */
  wakes(this: World, n: number): [number, number][] {
    const h = this.home!, b = this.pieces.find((q) => ITEM[q.k].furn!.bed), cx = b?.x ?? h.door, cz = b?.z ?? h.z1 - 1.2, out: [number, number][] = [];
    const free = (x: number, z: number) => { const [a, c] = this.walls.settle(x, z, RULES.radius, 0, RULES.tall, RULES.head); return Math.hypot(a - x, c - z) < 0.02 && !out.some((o) => Math.hypot(o[0] - x, o[1] - z) < 0.85); };
    for (let r = b ? 0.8 : 0; r < 9 && out.length < n; r += 0.3) for (let i = 0; i < 16 && out.length < n; i++) { const a = (i / 16) * Math.PI * 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && free(x, z)) out.push([x, z]); }
    while (out.length < n) out.push([h.door, h.z1 - 1]);
    return out;
  },
};
