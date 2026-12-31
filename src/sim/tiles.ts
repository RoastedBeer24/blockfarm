// 짓기: 칸에 맞춰 놓는 것(울타리, 문, 돌담, 등불 기둥)과 바닥에 까는 길. World에 붙는 함수들이다 (docs/build.md).
// 서 있는 것은 밭처럼 칸마다 몸이 하나씩 있어 불, 물, 부서짐의 규칙을 그대로 따르고, 길은 칸의 목록(floors)뿐이다.
// 새로 지을 것은 TILES에 한 줄, items.ts에 물건 한 줄(tile), craft.ts에 만드는 법 한 줄, 모델 한 벌이면 된다.
import { isItem } from "./jobs";
import { inWood, type Wood, WOODS } from "./woods";
import { type Item, ITEM } from "./items";
import { spreads } from "./manure";
import { calm, type Matter } from "./matter";
import { type Block, pushOut } from "./shape";
import { spine, type Body, fold, type Player } from "./types";
import { isShed, SHEDS, shedBlocks } from "./shed";
import type { World } from "./world";

export interface TileDef {
  /** 나무마다 따로 있는가. */
  woods?: boolean;
  /** 같은 무리끼리 이어진다. */
  joins?: "fence" | "pipe";
  /** 물이 담기는가. 물가에만 세우는가 (물가에서 떨어질 수 있는 거리). */
  holds?: boolean; shore?: number;
  /** 넣은 것이 퇴비가 되는가. 땅에 깔려 아무것도 막지 않는가. */
  rots?: boolean; flat?: boolean;
  mat: Matter; hp: number; mass: number; h: number;
  /** 가운데 기둥과 이웃으로 뻗는 팔의 두께(반). 0이면 팔이 없다. */
  post: number; arm: number;
}
export const TILES: Record<string, TileDef> = {
  rail: { woods: true, joins: "fence", mat: "wood", hp: 30, mass: 6, h: 0.88, post: 0.12, arm: 0.07 },
  gate: { woods: true, joins: "fence", mat: "wood", hp: 34, mass: 9, h: 0.9, post: 0.08, arm: 0.07 },
  dike: { joins: "fence", mat: "stone", hp: 130, mass: 16, h: 0.8, post: 0.25, arm: 0.21 },
  lamp: { mat: "wood", hp: 28, mass: 9, h: 1.7, post: 0.1, arm: 0 },
  // 까마귀를 쫓는 허수아비
  scare: { mat: "straw", hp: 26, mass: 8, h: 1.9, post: 0.12, arm: 0 },
  // 홈통은 낮아서 걸어 넘는다
  trough: { joins: "pipe", holds: true, mat: "wood", hp: 26, mass: 5, h: 0.24, post: 0.2, arm: 0.2 },
  sluice: { joins: "pipe", holds: true, mat: "wood", hp: 26, mass: 6, h: 0.24, post: 0.2, arm: 0.2 },
  pump: { joins: "pipe", shore: 1.6, mat: "wood", hp: 60, mass: 20, h: 1.15, post: 0.2, arm: 0 },
  wheel: { joins: "pipe", shore: 1.25, mat: "wood", hp: 90, mass: 45, h: 1.15, post: 0.4, arm: 0 },
  composter: { rots: true, mat: "wood", hp: 50, mass: 14, h: 0.72, post: 0.36, arm: 0 },
  // 닭장: 다섯 칸에 세 칸. 짜임새는 shed.ts에 있다
  barn: { mat: "wood", hp: 320, mass: 120, h: 3.4, post: 2.5, arm: 0 },
  coop: { mat: "wood", hp: 200, mass: 60, h: 2.6, post: 1.5, arm: 0 },
  // 밭에 깐 짚. 물건은 짚(straw) 그대로다
  mulch: { flat: true, mat: "straw", hp: 6, mass: 1, h: 0.08, post: 0, arm: 0 },
};
export type Floor = "pave" | "gravel";
/** 길 위에서 빨라지는 몫. */
export const BRISK = 1.12;
/** 한 번에 놓는 수, 농장에 둘 수 있는 수, 처음 칸까지 닿는 거리. */
export const LINE = 16, FIELD = 36, MOST_TILES = 700, MOST_FLOORS = 1200, HAND = 6, MOST_SHEDS = 6;
/** 북, 동, 남, 서. 벽의 차례도 이 차례다 (0은 기둥). */
export const SIDES: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const rect = (x0: number, z0: number, x1: number, z1: number, hi: number): Block => ({ p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], lo: 0, hi, off: true });
/** 그 칸의 벽들. 문은 [가로 문짝, 세로 문짝, 가로 기둥 둘, 세로 기둥 둘]이다. */
const blocksOf = (name: string, x: number, z: number): Block[] => {
  const { post: r, arm: a, h } = TILES[name], bar = (dx: number, dz: number, w: number, d: number) => rect(x + dx - w, z + dz - d, x + dx + w, z + dz + d, h);
  if (TILES[name].flat) return [];
  if (name === "gate") return [bar(0, 0, 0.42, a), bar(0, 0, a, 0.42), bar(-0.44, 0, 0.06, r), bar(0.44, 0, 0.06, r), bar(0, -0.44, r, 0.06), bar(0, 0.44, r, 0.06)];
  return [bar(0, 0, r, r), ...(a ? SIDES.map(([dx, dz]) => bar(dx * 0.25, dz * 0.25, dx ? 0.25 : a, dz ? 0.25 : a)) : [])];
};
/** 칸에 맞춰 끌어 놓는 물건인가. */
export const laysOut = (k: Item): boolean => !!(ITEM[k].tile || ITEM[k].floor || ITEM[k].rich);
const cell = (v: number): number => Math.floor(v) + 0.5;
export const isTile = (b: Body): boolean => !!b.fix && b.fix.name in TILES;
/** 그것을 챙기면 되는 물건. */
export const tileItem = (b: Body): Item => (b.fix!.name === "mulch" ? "straw" : TILES[b.fix!.name].woods ? inWood(b.fix!.name as "rail" | "gate", b.wood) : (b.fix!.name as Item));
export const tiles = {
  /** 그 칸에 서 있는 것. */
  tileAt(this: World, x: number, z: number): Body | undefined {
    return this.lawn.get(fold(x, z))?.find((b) => b.gone <= 0 && isTile(b));
  },
  /** 그 둘레에 지은 것이나 깐 길이 있는가. 나무나 나뭇가지는 거기에 다시 나지 않는다. */
  built(this: World, x: number, z: number, r: number): boolean {
    return !!this.floorAt(x, z) || !!this.housed(x, z, r + 0.2) || this.tiles.some((o) => o.gone <= 0 && Math.abs(o.x - x) < r + 0.5 && Math.abs(o.z - z) < r + 0.5);
  },
  floorAt(this: World, x: number, z: number): Floor | undefined {
    return this.floors[`${Math.floor(x)},${Math.floor(z)}`];
  },
  /** 끌어 고른 칸들. 서 있는 것은 긴 쪽으로 한 줄, 길은 네모로 채운다. */
  cellsOf(k: Item, from: [number, number], to: [number, number] | null): [number, number][] {
    if (ITEM[k].tile! in SHEDS) return [[cell(from[0]), cell(from[1])]];
    const [x0, z0] = from.map(cell), [x1, z1] = (to ?? from).map(cell), dx = x1 - x0, dz = z1 - z0, sx = Math.sign(dx), sz = Math.sign(dz), out: [number, number][] = [];
    if (ITEM[k].floor || spreads(k)) {
      for (let j = 0; j <= Math.abs(dz); j++) for (let i = 0; i <= Math.abs(dx); i++) if (out.length < FIELD) out.push([x0 + i * sx, z0 + j * sz]);
      return out;
    }
    const wide = Math.abs(dx) >= Math.abs(dz), n = Math.min(LINE - 1, Math.max(Math.abs(dx), Math.abs(dz)));
    for (let i = 0; i <= n; i++) out.push(wide ? [x0 + i * sx, z0] : [x0, z0 + i * sz]);
    return out;
  },
  /** 그 칸에 놓을 수 있는가. 빈 글이면 된다. */
  canLay(this: World, k: Item, cx: number, cz: number, turn = 0, part = false): string {
    if (spreads(k)) return this.canSpread(k, cx, cz);
    // 건물은 차지할 칸이 모두 비어 있어야 한다
    if (!part && ITEM[k].tile! in SHEDS) {
      if (this.sheds.filter((b) => b.gone <= 0).length >= MOST_SHEDS) return "건물이 너무 많다";
      for (const [x, z] of this.footOf(ITEM[k].tile!, cx, cz, turn)) { const no = this.canLay(k, x, z, turn, true); if (no) return no === "이미 놓여 있다" ? "먼저 치워야 한다" : no; }
      return "";
    }
    if (this.housed(cx, cz)) return "건물이 서 있다";
    const floor = !!ITEM[k].floor;
    if (cx < 1 || cz < 1 || cx > this.wide - 1 || cz > this.deep - 1 || this.beyond(cx, cz) || this.walls.land(cx, cz) > 0) return "농장 안에만 놓는다";
    if (this.pond && this.pond.edge(cx, cz) < 0.45) return "연못에는 놓을 수 없다";
    const near = !floor && TILES[ITEM[k].tile!].shore;
    if (near && !(this.pond && this.pond.edge(cx, cz) < near) && !this.puddles.some((q) => q.spring && !q.pond && q.liquid === "water" && Math.hypot(q.x - cx, q.z - cz) < q.spring + near)) return "물가에 세운다";
    if (this.puddles.some((q) => q.spring && !q.pond && Math.hypot(q.x - cx, q.z - cz) < q.spring + 0.5)) return "물 위에는 놓을 수 없다";
    if (this.plotAt(cx, cz)) return "밭 위에는 놓지 않는다";
    if (this.shaded(cx, cz)) return "큰 작물이 자리를 차지하고 있다";
    if (floor ? this.floorAt(cx, cz) === ITEM[k].floor : this.tileAt(cx, cz)) return "이미 놓여 있다";
    if (this.places.some((q) => Math.hypot(q.x - cx, q.z - cz) < q.r + (floor ? 0.1 : 0.5))) return "여기는 비워 둔다";
    const [bx, bz] = this.walls.settle(cx, cz, floor ? 0.3 : 0.4, 0, 0.8);
    const reach = floor ? 0.4 : 0.42;
    if (!(floor && this.tileAt(cx, cz)) && Math.hypot(bx - cx, bz - cz) > 0.02 && !this.near4(cx, cz, bx, bz)) return "구조물에 막힌다";
    for (const o of this.around(cx, cz, 2)) if (o.fix && !isTile(o) && !this.plots.includes(o) && o.gone <= 0 && Math.abs(o.x - cx) < o.r * 0.7 + reach && Math.abs(o.z - cz) < o.r * 0.7 + reach) return "먼저 치워야 한다";
    if (!floor) {
      if (this.solid.some((o) => o.gone <= 0 && !o.by && o.y < 0.8 && Math.abs(o.x - cx) < o.r + 0.3 && Math.abs(o.z - cz) < o.r + 0.3)) return "다른 물건이 있다";
      if (this.players.some((p) => p.y < 0.8 && Math.abs(p.x - cx) < 0.62 && Math.abs(p.z - cz) < 0.62)) return "사람이 서 있다";
      if (this.tiles.filter((b) => b.gone <= 0).length >= MOST_TILES) return "너무 많이 놓았다";
    } else if (Object.keys(this.floors).length >= MOST_FLOORS) return "너무 많이 깔았다";
    return "";
  },
  /** 막는 것이 이웃한 울타리의 끝뿐인가. 그것과는 이어지므로 막히는 것이 아니다. */
  near4(this: World, cx: number, cz: number, bx: number, bz: number): boolean {
    return Math.hypot(bx - cx, bz - cz) < 0.45 && SIDES.some(([dx, dz]) => !!this.tileAt(cx + dx, cz + dz));
  },
  /** 한 칸에 세운다. 전에 그 자리에 있던 몸이 있으면 도로 쓴다. */
  setTile(this: World, name: string, cx: number, cz: number, wood?: Wood, turn = 0): Body {
    const home = name in SHEDS;
    const d = TILES[name], q = WOODS[wood ?? "oak"];
    let b = this.tiles.find((o) => o.gone > 0 && o.x === cx && o.z === cz && o.fix!.name === name && (!home || o.turn === turn));
    if (!b) {
      const blocks = home ? shedBlocks(name, cx, cz, turn) : blocksOf(name, cx, cz);
      for (const o of blocks) this.walls.add(o);
      b = this.addFixture(cx, cz, 0, Math.max(0.2, d.post), d.h, d.mat, d.hp, { name, blocks, once: true, ...(home && { safe: true, wide: 1, tough: 2.4, fuel: 34 }), ...(d.flat && { safe: true, wide: 0.32 }), ...(d.mat === "wood" && d.arm > 0 && { wide: 0.32 }) });
      this.tiles.push(b);
      if (home) this.sheds.push(b);
    }
    Object.assign(b, { gone: 0, until: undefined, state: calm(), ache: 0, mass: d.mass * (wood ? q.mass : 1), hp: Math.round(d.hp * (wood ? q.hard : 1)), turn, open: false });
    b.left = b.hp;
    d.holds ? (b.fill = { liquid: "water", kg: 0, leak: 0 }) : delete b.fill;
    d.rots ? (b.brew = []) : delete b.brew;
    if (home) (b.feed = 0), SHEDS[name].nests && (b.nests = SHEDS[name].nests!.map(() => ({ eggs: [] }))), SHEDS[name].tank && ((b.water = 0), (b.dung = 0));
    wood ? (b.wood = wood) : delete b.wood;
    this.link(cx, cz);
    return b;
  },
  /** 그 칸과 이웃 넷의 팔을 맞춘다. 문은 이웃을 보고 가로인지 세로인지 정한다. */
  link(this: World, cx: number, cz: number): void {
    for (const [dx, dz] of [[0, 0], ...SIDES]) {
      const b = this.tileAt(cx + dx, cz + dz);
      if (!b) continue;
      if (isShed(b)) { b.fix!.blocks.forEach((q, i) => (q.off = !i && !!b.open)); continue; }
      const on = SIDES.map(([i, j]) => { const o = this.tileAt(b.x + i, b.z + j); return !!o && !!TILES[o.fix!.name].joins && TILES[o.fix!.name].joins === TILES[b.fix!.name].joins; }), l = b.fix!.blocks;
      if (b.fix!.name === "gate") {
        if ((on[1] || on[3]) && !(on[0] || on[2])) b.turn = 0;
        else if ((on[0] || on[2]) && !(on[1] || on[3])) b.turn = 1;
        const up = b.turn === 1;
        l.forEach((q, i) => (q.off = i === 0 ? up || !!b.open : i === 1 ? !up || !!b.open : i < 4 ? up : !up));
      } else if (l.length) (l[0].off = false), on.forEach((v, i) => l[i + 1] && (l[i + 1].off = !v));
    }
  },
  /** 고른 칸들에 놓는다. 막힌 칸은 건너뛴다. */
  layTiles(this: World, p: Player, k: Item, from: [number, number], to: [number, number] | null, turn: number): void {
    const cells: [number, number][] = [], { floor, rich } = ITEM[k];
    let why = "";
    for (const [x, z] of this.cellsOf(k, from, to)) {
      if (p.bag[k] <= 0) break;
      const quarter = Math.round(Math.abs(turn) / (Math.PI / 2)) % 4, no = this.canLay(k, x, z, quarter);
      if (no) { why ||= no; continue; }
      const old = this.floorAt(x, z);
      if (floor) {
        // 다른 길 위에 깔면 있던 것은 가방으로 돌아온다
        if (old) p.bag[old]++;
        this.floors[`${Math.floor(x)},${Math.floor(z)}`] = floor;
        this.floorsN++;
      } else if (rich) this.plotAt(x, z)!.rich = rich;
      else {
        const b = this.setTile(ITEM[k].tile!, x, z, ITEM[k].wood, ITEM[k].tile! in SHEDS ? quarter : quarter % 2), worn = p.worn[k]?.pop();
        if (worn) b.left = Math.min(b.hp, worn[0]);
      }
      if (ITEM[k].tile! in SHEDS) for (const g of [...this.around(x, z, 3)]) if (g.kind === "grass" && g.gone <= 0 && this.housed(g.x, g.z, 0.2)) this.lose(g, "cut");
      for (const g of this.around(x, z, 1)) if (g.kind === "grass" && g.gone <= 0 && Math.abs(g.x - x) < (floor ? 0.54 : 0.3) && Math.abs(g.z - z) < (floor ? 0.54 : 0.3)) this.lose(g, "cut");
      p.bag[k]--, cells.push([x, z]);
    }
    if (!cells.length) return void this.events.push({ type: "lack", who: p.id, need: why || "가진 것이 없다" });
    for (const q of this.players) [q.x, q.z] = this.fit(q, q.x, q.z);
    this.events.push({ type: "laid", who: p.id, item: k, cells });
  },
  /** 길을 걷어 낸다. */
  liftFloor(this: World, p: Player, x: number, z: number): void {
    const k = this.floorAt(x, z);
    if (!k) return;
    this.floorsN++;
    delete this.floors[`${Math.floor(x)},${Math.floor(z)}`];
    p.bag[k]++;
    this.events.push({ type: "got", who: p.id, loot: k });
  },
  /** 뽑아서 가방에 넣는다. */
  pullTile(this: World, p: Player, b: Body): void {
    if (b.gone > 0 || b.state.burn > 0) return;
    const k = tileItem(b);
    if (b.left < b.hp) (p.worn[k] ??= []).push([b.left, 0]);
    p.bag[k]++;
    if (b.brew?.length) this.emptyBin(b, p);
    this.lose(b, "harvest");
    this.events.push({ type: "stowed", who: p.id, target: b.id });
  },
  /** 문을 여닫는다. 사이에 무엇이 있으면 닫지 않는다. */
  swing(this: World, p: Player, b: Body): void {
    if (b.gone > 0) return;
    if (b.fix?.name === "sluice") return (b.open = !b.open), void this.events.push({ type: "swung", target: b.id, open: b.open, x: b.x, z: b.z });
    if (isShed(b)) {
      const l = b.fix!.blocks[0], stuck = (o: { x: number; z: number }, r: number) => !!pushOut(o.x, o.z, r, l.p);
      if (b.open && (this.players.some((q) => stuck(q, 0.32)) || this.solid.some((o) => { const [sx, sz] = spine(o, ...this.doorOf(b, -0.07)); return o.gone <= 0 && !o.by && stuck({ x: sx, z: sz }, o.r); }))) return void this.events.push({ type: "lack", who: p.id, need: "문 사이가 막혀 있다" });
      (b.open = !b.open), this.link(b.x, b.z);
      const [x, z] = this.doorOf(b);
      return void this.events.push({ type: "swung", target: b.id, open: b.open, x, z });
    }
    if (b.fix?.name !== "gate") return;
    const up = b.turn === 1, block = (o: { x: number; z: number; y: number }, r: number) => o.y < 0.9 && Math.abs(o.x - b.x) < (up ? 0.09 : 0.42) + r && Math.abs(o.z - b.z) < (up ? 0.42 : 0.09) + r;
    if (b.open && (this.players.some((q) => block(q, 0.3)) || this.solid.some((o) => o.gone <= 0 && !o.by && block(((q) => ({ x: q[0], y: o.y, z: q[1] }))(spine(o, b.x, b.z)), o.r)))) return void this.events.push({ type: "lack", who: p.id, need: "문 사이가 막혀 있다" });
    b.open = !b.open;
    this.link(b.x, b.z);
    this.events.push({ type: "swung", target: b.id, open: b.open, x: b.x, z: b.z });
  },
  /** 풀이 돋지 않는 자리인가: 길이 깔렸거나 기둥이 섰다. */
  covered(this: World, x: number, z: number): boolean {
    if (this.floorAt(x, z) || this.housed(x, z, 0.1)) return true;
    const b = this.tileAt(x, z);
    return !!b && Math.abs(b.x - x) < 0.3 && Math.abs(b.z - z) < 0.3;
  },
  /** 손에 든 것이 칸에 맞춰 놓는 것인가. */
  layable(p: Player): Item | null {
    return isItem(p.grip) && laysOut(p.grip) && p.bag[p.grip] > 0 ? p.grip : null;
  },
};
