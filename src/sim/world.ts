// 게임의 계산. 화면, 시계, 난수를 쓰지 않는다. 같은 입력이면 언제나 같은 결과가 나온다.
// 나중에 방장의 기기가 이것을 돌리고 결과만 나눈다.
import { calm, canLift, chill, type Change, flightTime, HOT_EDGE, impact, type Matter, NATURE, pass, shoveFar, smear, soak, type State, THROW, throwFar, warm } from "./matter";
import { type Block, pushOut, Walls } from "./shape";
import { type Blow, CRIT, type Hurt, LONGSWORD, TOOLS, type Weapon } from "./weapons";
import { type Bag, CAN, DAY, emptyBag, FLAME_EDGE, FOOD, FUEL, GEM, GROW, HARVEST, type Item, ITEMS, LEAVE, type Liquid, LIQUIDS, POOL, POUR, PRICE, RAW, SEED_COST } from "./stuff";

/** 한 번 계산하는 시간. */
export const TICK = 1 / 60;
export const RULES = {
  walk: 3.1, run: 5.2,
  /** 몸통의 굵기, 머리의 굵기, 키. */
  radius: 0.3, head: 0.43, tall: 1.88,
  stamina: 100, regen: 35, rest: 0.6, tired: 1,
  roll: { time: 0.5, far: 3, cost: 18, safe: [0.04, 0.29] as const, free: 0.44 },
  /** 뛰는 힘과 끌어내리는 힘. 1.15칸쯤 뛰어오르고 0.62초쯤 떠 있다. */
  jump: { up: 7.4, gravity: 23.8, cost: 10 },
  shove: { time: 0.5, from: 0.17, to: 0.25, free: 0.38, cost: 12, reach: 1.15, arc: 1.7 },
  throw: { time: 0.46, at: 0.17, free: 0.38 },
  /** 불에 검을 댈 수 있는 거리. */
  heatReach: 1.45,
  buffer: 0.26, chain: 0.5,
  /** 발이 떨어진 뒤에도 뛸 수 있는 틈, 빨라지고 느려지는 정도. */
  coyote: 0.09, gain: 0.24, slip: 0.3,
  /** 풀이 다시 자라는 시간. 나머지는 아침에 돌아온다. */
  grow: 40,
  work: 0.4,
  /** 굴러가는 것이 느려지는 힘. */
  roll2: 2.6,
  hurt: { time: 0.36, mercy: 0.9 },
  /** 땅에서 미끄러지다 멈추는 힘. */
  drag: 14,
  /** 한꺼번에 탈 수 있는 수. */
  fires: 70,
};
/** 한 틱의 입력. 방향은 세계 좌표다. */
export interface Input {
  mx: number; mz: number; run: boolean; use: boolean; roll: boolean; jump: boolean; shove: boolean; grab: boolean;
  /** 이어지는 동안 검을 불에 댄다. */
  heat: boolean;
  /** 스킬 (0..2). 없으면 -1. */
  skill: number;
  /** 점프 단추를 누르고 있는가. 일찍 떼면 낮게 뛴다. */
  high: boolean;
  /** 그 밖의 상호작용. */
  deed: Deed | null;
  /** 담긴 것을 끼얹는다 (use와 함께). */
  pour: boolean;
  /** 가진 음식을 먹는다. 이름을 주면 그것을, true면 알아서 고른다. */
  eat: Item | boolean;
  /** 손에 든 연장 (TOOLS의 차례). null이면 그대로. */
  wield: number | null;
  /** 출하하거나 살 것. */
  trade: { sell?: Item; buy?: number } | null;
  /** 연장을 바꾼다: 다음(1)이나 앞(-1). */
  swap: number;
  /** 던질 곳을 고르는 동안 바라볼 쪽. */
  face: number | null;
  /** 겨눈 방향과 거리. 없으면 저절로 겨눈다. */
  aim: number | null; far: number | null;
}
export const IDLE: Input = { mx: 0, mz: 0, run: false, use: false, roll: false, jump: false, shove: false, grab: false, heat: false, skill: -1, high: true, deed: null, pour: false, eat: false, wield: null, trade: null, swap: 0, face: null, aim: null, far: null };
/** 상호작용 단추로 하는 일. */
export type Deed = "shove" | "lift" | "heat" | "look" | "harvest" | "plant" | "stoke" | "wash" | "draw" | "cook" | "coat" | "eat" | "chop" | "mine" | "clear" | "shake" | "water" | "fill" | "sleep" | "ship" | "read";
export interface Offer { deed: Deed; ok: boolean; target: Body | null; note: string }
export type Act = "harvest" | "work" | "none" | "blow" | "roll" | "shove" | "throw" | "heat" | "hurt";

export interface Player {
  id: number; x: number; y: number; z: number; vy: number; air: boolean; airV: number; yaw: number;
  /** 실제로 움직인 빠르기. */
  speed: number;
  /** 걷는 빠르기 (부드럽게 바뀐다). */
  gx: number; gz: number; ledge: number; mercy: number;
  act: Act; t: number; blow: number; move: Blow | null; weapon: Weapon; strength: number;
  /** 맞는 순간의 멈춤. */
  still: number;
  health: number; hurtT: number; stamina: number; rest: number; tired: number;
  combo: number; comboT: number; airCombo: number;
  want: Record<"use" | "roll" | "jump" | "shove" | "grab" | "skill", number>;
  /** 기억해 둔 스킬. */
  pick: number;
  dx: number; dz: number; struck: number[];
  /** 들고 있는 것의 번호 (없으면 -1). */
  hold: number; far: number;
  /** 헤치고 가는 정도: 1이면 막힘이 없고, 덤불 속에서는 작아진다. */
  brush: number;
  state: State; blade: State;
  /** 연장마다 따로 뜨겁고 젖는다. blade는 지금 든 것이다. */
  blades: State[];
  bag: Bag;
  /** 지금 든 연장의 차례. */
  tool: number; pouring: boolean;
  /** 잠깐 기억해 둔 상호작용과 연장 바꾸기. */
  /** 물뿌리개에 남은 물. */
  can: number;
  /** 이어서 하는 일: 나무 베기처럼 끝날 때까지 되풀이한다. back은 들고 있던 연장. */
  chore: { target: number; back: number } | null;
  /** 하고 있는 일과 그 대상. */
  doing: Deed; task: number;
  later: { deed: Deed | null; swap: number; t: number };
}
export type Kind = "fixture" | "slime" | "dummy" | "grass" | "barrel" | "water" | "oil" | "pail" | "jar" | "boulder" | "torch" | "crate" | "campfire" | "spark" | "frost";
interface Make { r: number; h: number; mass: number; mat: Matter; hp: number; fixed?: boolean;
  /** 처음부터 타고 있으며, 꺼져도 사라지지 않는다. 땔감은 이만큼(초)이다. */
  fire?: number;
  /** 눕히면 구른다. */
  rolls?: boolean;
  /** 담을 수 있는 무게 (kg). mass는 빈 무게에 담긴 것을 더한 값이다. */
  cap?: number;
  /** 치면 터지는 수정. */
  gem?: "spark" | "frost";
}
/** 물건의 성질. 새 물건은 여기에 한 줄 더한다. */
export const KINDS: Record<Kind, Make> = {
  /** 붙박이: 나무, 울타리, 작물… 성질은 addFixture에서 준다. */
  fixture: { r: 0.4, h: 1, mass: 999, mat: "wood", hp: 40, fixed: true },
  slime: { r: 0.5, h: 0.78, mass: 30, mat: "gel", hp: 40 },
  dummy: { r: 0.36, h: 1.7, mass: 60, mat: "straw", hp: Infinity, fixed: true },
  grass: { r: 0.2, h: 0.3, mass: 0.1, mat: "grass", hp: 1, fixed: true },
  barrel: { r: 0.36, h: 0.95, mass: 20, mat: "wood", hp: 30, rolls: true },
  water: { r: 0.36, h: 0.95, mass: 10, mat: "wood", hp: 24, rolls: true, cap: 24 },
  oil: { r: 0.36, h: 0.95, mass: 10, mat: "wood", hp: 24, rolls: true, cap: 24 },
  pail: { r: 0.22, h: 0.42, mass: 2, mat: "wood", hp: 12, cap: 8 },
  jar: { r: 0.24, h: 0.55, mass: 5, mat: "clay", hp: 4, cap: 3 },
  boulder: { r: 0.42, h: 0.7, mass: 60, mat: "stone", hp: 400 },
  crate: { r: 0.46, h: 0.72, mass: 16, mat: "wood", hp: 34 },
  torch: { r: 0.12, h: 0.7, mass: 1.5, mat: "wood", hp: 40, fire: 300 },
  campfire: { r: 0.42, h: 0.35, mass: 90, mat: "wood", hp: Infinity, fixed: true, fire: 600 },
  spark: { r: 0.32, h: 0.95, mass: 200, mat: "stone", hp: Infinity, fixed: true, gem: "spark" },
  frost: { r: 0.32, h: 0.95, mass: 200, mat: "stone", hp: Infinity, fixed: true, gem: "frost" },
};
export interface Body extends Make {
  id: number; kind: Kind; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** 기운 정도 (허수아비는 용수철처럼 되돌아온다). */
  tx: number; tz: number; wx: number; wz: number;
  still: number; left: number;
  /** 부서지거나 타서 없어진 뒤 돌아올 때까지. 0이면 있다. */
  gone: number;
  by: number; thrower: number; fly: number; homeX: number; homeY: number; homeZ: number;
  state: State; ache: number;
  /** 붙박이의 이름과, 막는 모양과, 헤치고 가는 자리. */
  fix?: Fixture;
  foe?: Foe;
  /** 담긴 것과 그 무게(kg). leak은 흘러넘친 만큼. */
  fill?: { liquid: Liquid; kg: number; leak: number };
  /** 붙박이가 아닌데 모양대로 벽이 되는 것 (허수아비). */
  shape?: Block[];
  /** 누워서 구르는가, 구르는 쪽. */
  lying?: boolean; face?: number;
  /** 남은 땔감. 다 타면 0이고, 더 넣어야 다시 붙는다. */
  fuel?: number;
  /** 작물이 자란 정도 (0..1). */
  grown?: number;
  /** 오늘 물을 주었는가. 돌아올 날. */
  moist?: boolean; until?: number;
  /** 수정이 다시 차거나, 나무에 열매가 다시 열릴 때까지. */
  cool?: number;
}
export const nameOf = (b: Body): string => b.fix?.name ?? b.kind;
export interface Fixture { name: string; blocks: Block[]; thicket?: Thicket; /** 불이 옮겨붙는 거리를 더한다 (큰 나무). */ wide?: number; /** 무기에 상하지 않는다. */ safe?: boolean; /** 불이 붙는 데 드는 시간의 배수와, 타는 시간. */ tough?: number; fuel?: number; /** 다 타도 밑동은 남는다. */ stump?: boolean }
export type Mood = "idle" | "ready" | "hop" | "crouch" | "leap" | "splat" | "stun";
export interface Foe {
  mood: Mood; t: number; wait: number; yaw: number; prey: number;
  /** 덮칠 자리. */
  tx: number; tz: number;
  /** 몸속에서 흔들리는 코어의 자리 (몸의 가운데에서). */
  cx: number; cz: number; zone: number; cool: number; jolt: number;
  /** 빨아들인 액체와 그 정도 (0..1). */
  soak: Liquid | null; full: number;
  /** 소리를 듣고 경계하는 시간. */
  alert: number;
}
/** 던전 태그가 달린 지역. 몹은 여기서만 나오고 밖으로 쫓아 나오지 않는다. */
export interface Zone { name: string; x0: number; z0: number; x1: number; z1: number; foe: "slime"; max: number; every: number }
export interface Loot { id: number; kind: Item; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
/** 헤치고 지나가는 것: 작물과 덤불. slow는 그 안에서 걷는 빠르기의 몫, h는 높이. */
export interface Thicket { x: number; z: number; r: number; h: number; slow: number; off?: boolean }
export interface Puddle { id: number; x: number; z: number; r: number; t: number;
  /** 적지 않으면 물이다. */
  liquid?: Liquid;
  /** 불타는 기름의 남은 시간. */
  burn?: number;
  /** 얼어 있는 시간. */
  ice?: number;
  /** 마르지 않는 샘. 이 넓이까지 다시 찬다. */
  spring?: number;
}
export type Happening =
  | { type: "swing"; who: number; move: Blow; yaw: number }
  | { type: "knock"; target: number; x: number; y: number; z: number }
  | { type: "crouch" | "leap" | "splat" | "hop" | "slain" | "spawn"; target: number }
  | { type: "got"; who: number; loot: Loot["kind"] }
  | { type: "dawn"; day: number; why: Night; sold: [Item, number, number][]; lost: number; seeds: number }
  | { type: "late" }
  | { type: "work"; who: number; deed: Deed; target: number }
  | { type: "arc"; path: [number, number][] }
  | { type: "frost" | "boom"; x: number; z: number; r: number }
  | { type: "shatter"; target: number }
  | { type: "ate"; who: number; item: Item; amount: number }
  | { type: "felled"; target: number; x: number; y: number; z: number; dx: number; dz: number }
  | { type: "timber"; x: number; z: number; dx: number; dz: number }
  | { type: "pour"; who: number; liquid: Liquid; x: number; z: number; x1: number; z1: number }
  | { type: "drip"; x: number; y: number; z: number; liquid: Liquid }
  | { type: "flare"; x: number; z: number; r: number }
  | { type: "drink"; target: number; liquid: Liquid }
  | { type: "topple"; target: number }
  | { type: "lack"; who: number; need: string }
  | { type: "swap"; who: number }
  | { type: "roll" | "jump" | "land" | "spent" | "slam" | "shove" | "throw" | "full"; who: number }
  | { type: "hit"; who: number; target: number; kind: Hurt; precise: boolean; crit: boolean; weak: boolean; amount: number; fire: number; x: number; y: number; z: number; dx: number; dz: number }
  | { type: "cut" | "grow" | "broke" | "ash"; target: number; x: number; y: number; z: number }
  | { type: "bump"; target: number; power: number; x: number; y: number; z: number }
  | { type: "scorch"; target: number; amount: number }
  | { type: "hurt"; who: number; amount: number }
  | { type: "fell"; who: number }
  | { type: "heavy"; who: number; mass: number; limit: number }
  | { type: "lift" | "put"; who: number; target: number }
  | { type: "change"; what: "body" | "player" | "blade"; id: number; change: Exclude<Change, null> }
  | { type: "splash"; x: number; z: number; puddle: number };

/** 하루가 끝난 까닭: 잠, 새벽 2시, 쓰러짐. */
export type Night = "sleep" | "late" | "fell";
export interface Place { kind: "well" | "door"; x: number; z: number; r: number }
/** 방향과 각도: 모델은 -Z를 보므로 yaw가 0이면 -Z를 본다. */
export const dirOf = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const turnTo = (a: number, b: number): number => ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
const fold = (x: number, z: number) => Math.floor(z) * 1000 + Math.floor(x);

export interface Save { v: 1; day: number; money: number; can: number; bag: Bag; fixed: [number, number, number][] }
/** 번개가 지나간 자리. */
interface Spot { x: number; z: number; from: Spot | null }
export class World {
  players: Player[] = [];
  bodies: Body[] = [];
  puddles: Puddle[] = [];
  events: Happening[] = [];
  loot: Loot[] = [];
  zones: (Zone & { t: number })[] = [];
  /** 며칠째인가, 지금 몇 분인가, 가진 돈, 출하 상자에 든 것, 주문한 씨앗. */
  day = 1; clock = DAY.from; money = 300;
  shipped: Partial<Bag> = {}; ordered = 0;
  /** 시간이 흐르는가 (시험할 때 멈춘다). */
  flowing = true;
  places: Place[] = [];
  private bed: { x: number; z: number } | null = null;
  private seed = 7;
  private drops = 0;
  private walls: Walls;
  private thick = new Map<number, Thicket[]>();
  private n = 0;
  private wells = 0;
  /** 물을 긷는 곳. */
  springs: { x: number; z: number; r: number }[] = [];
  private falls: { x: number; z: number; dx: number; dz: number; t: number; by: number }[] = [];
  /** 방금 타고 있던 자리. 슬라임이 피한다. */
  private flames: { x: number; z: number; r: number }[] = [];
  /** 한 칸보다 큰 붙박이 (집). 칸으로 찾지 않고 늘 본다. */
  private big: Body[] = [];
  /** 풀은 많고 움직이지 않으므로 칸마다 나눠 담는다. */
  private lawn = new Map<number, Body[]>();
  /** 풀이 아닌 것. */
  private solid: Body[] = [];
  /** 시간이 흐르면 달라지는 풀 (타거나, 젖었거나, 다시 자라는). */
  private busy = new Set<Body>();

  constructor(map: { w: number; h: number; high: (x: number, z: number) => boolean; blocks: Block[]; thickets?: Thicket[]; zones?: Zone[]; places?: Place[]; wells?: { x: number; z: number; r: number }[]; springs?: { x: number; z: number; r: number; liquid: Liquid }[] }) {
    this.places = map.places ?? [];
    this.springs = [...(map.wells ?? []), ...this.places.filter((q) => q.kind === "well")];
    const door = this.places.find((q) => q.kind === "door");
    if (door) this.bed = { x: door.x, z: door.z + 0.7 };
    for (const q of map.springs ?? []) this.puddles.push({ id: ++this.wells, ...q, t: 1e9, spring: q.r });
    this.zones = (map.zones ?? []).map((q) => ({ ...q, t: 0.5 }));
    this.walls = new Walls(map.blocks, map.w, map.h, map.high);
    for (const t of map.thickets ?? []) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (Math.floor(t.z) + j) * 1000 + Math.floor(t.x) + i;
      this.thick.set(k, [...(this.thick.get(k) ?? []), t]);
    }
  }
  join(id: number, x: number, z: number): Player {
    const p: Player = {
      id, x, y: 0, z, vy: 0, air: false, airV: 0, yaw: Math.PI, speed: 0, gx: 0, gz: 0, ledge: 0, mercy: 0, act: "none", t: 0, blow: 0, move: null, weapon: LONGSWORD, strength: 10, still: 0,
      health: 100, hurtT: 0, stamina: RULES.stamina, rest: 0, tired: 0, combo: 0, comboT: 0, pick: 0, airCombo: 0,
      want: { use: 0, roll: 0, jump: 0, shove: 0, grab: 0, skill: 0 }, dx: 0, dz: 0, struck: [], hold: -1, far: 0, brush: 1, state: calm(), blade: calm(), blades: [], bag: { ...emptyBag(), seed: 3 }, tool: 0, pouring: false, later: { deed: null, swap: 0, t: 0 }, doing: "look", task: -1, can: CAN, chore: null,
    };
    p.blades = [p.blade, ...TOOLS.slice(1).map(calm)];
    this.players.push(p);
    return p;
  }
  add(kind: Kind, x: number, z: number, y = 0): Body {
    const b: Body = {
      ...KINDS[kind], id: this.bodies.length, kind, x, y, z, vx: 0, vy: 0, vz: 0, tx: 0, tz: 0, wx: 0, wz: 0, still: 0, left: KINDS[kind].hp, gone: 0,
      by: 0, thrower: 0, fly: 0, homeX: x, homeY: y, homeZ: z, state: calm(), ache: 0,
    };
    if (b.fire) (b.fuel = b.fire), (b.state.burn = b.fire);
    if (b.cap) {
      b.fill = { liquid: kind === "oil" ? "oil" : "water", kg: kind === "pail" || kind === "jar" ? 0 : b.cap, leak: 0 };
      b.mass += b.fill.kg;
    }
    this.bodies.push(b);
    if (kind === "grass" || kind === "fixture") {
      const k = fold(x, z);
      this.lawn.set(k, [...(this.lawn.get(k) ?? []), b]);
    } else this.solid.push(b);
    return b;
  }

  /** 붙박이 하나를 재질 규칙에 넣는다. */
  addFixture(x: number, z: number, y: number, r: number, h: number, mat: Matter, hp: number, fix: Fixture): Body {
    const b = this.add("fixture", x, z, y);
    if (r > 1) this.big.push(b);
    return Object.assign(b, { r, h, mat, hp, left: hp, fix, fuel: fix.fuel });
  }
  /** 둘레의 붙박이와 풀. */
  private *around(x: number, z: number, n: number): Generator<Body> {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) for (const b of this.lawn.get((cz + j) * 1000 + cx + i) ?? []) if (b.r <= 1) yield b;
    yield* this.big;
  }
  /** 밤인가. */
  get dark(): boolean {
    return this.clock > 1200;
  }
  /** 밤이 지나 아침이 된다: 판 것은 돈이 되고, 물 준 작물은 자라고, 부서진 것은 돌아온다. */
  dawn(why: Night): void {
    const sold: [Item, number, number][] = (Object.entries(this.shipped) as [Item, number][]).filter((q) => q[1] > 0).map(([k, n]) => [k, n, n * PRICE[k]]);
    const lost = why === "sleep" ? 0 : Math.min(500, Math.floor(this.money * 0.1));
    this.money += sold.reduce((a, q) => a + q[2], 0) - lost;
    this.shipped = {};
    this.day++;
    this.clock = DAY.from;
    for (const b of this.bodies) {
      if (b.foe) {
        b.gone = 1e9;
        continue;
      }
      const leave = LEAVE[nameOf(b)];
      if (b.gone <= 0 && leave?.sown && b.grown !== undefined && b.grown < 1 && b.moist) b.grown = Math.min(1, b.grown + (HARVEST[leave.crop!]?.again ? GROW.again : GROW.step));
      b.moist = false;
      if (b.gone > 1e8 && !leave?.sown && (b.until ?? 0) <= this.day) b.fix || ((b.x = b.homeX), (b.y = b.homeY), (b.z = b.homeZ)), this.restore(b);
      else if (b.gone <= 0 && b.fire) (b.state = calm()), (b.state.burn = b.fuel = b.fire);
      else if (b.gone <= 0) b.state = calm();
    }
    for (const q of this.zones) q.t = 1;
    this.puddles = this.puddles.filter((q) => q.spring);
    for (const q of this.puddles) (q.burn = q.ice = 0), (q.r = q.spring!);
    const seeds = this.ordered;
    this.ordered = 0;
    for (const p of this.players) {
      if (p.hold >= 0) this.free(p, this.bodies[p.hold]);
      this.end(p);
      p.chore = null;
      Object.assign(p, { health: why === "sleep" ? 100 : 60, stamina: RULES.stamina, tired: 0, mercy: 2, y: 0, vy: 0, air: false, gx: 0, gz: 0, yaw: Math.PI, state: calm() });
      p.bag.seed += seeds;
      if (this.bed) (p.x = this.bed.x), (p.z = this.bed.z), this.clear(p);
    }
    this.events.push({ type: "dawn", day: this.day, why, sold, lost, seeds });
  }
  /** 저장할 것만 뽑는다. */
  save(): Save {
    const p = this.players[0];
    return { v: 1, day: this.day, money: this.money, can: p.can, bag: { ...p.bag }, fixed: this.bodies.filter((b) => b.fix).map((b) => [b.gone > 1e8 ? 1 : 0, b.until ?? 0, Math.round((b.grown ?? 1) * 100) / 100]) };
  }
  load(q: Save): void {
    const p = this.players[0];
    (this.day = q.day), (this.money = q.money), (p.can = q.can), Object.assign(p.bag, q.bag);
    this.bodies.filter((b) => b.fix).forEach((b, i) => {
      const [gone, until, grown] = q.fixed[i] ?? [0, 0, 1];
      if (LEAVE[nameOf(b)]?.crop) b.grown = grown;
      if (!gone) return;
      this.lose(b, "harvest");
      b.until = until;
    });
    this.events = [];
  }
  private dice(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }

  tick(inputs: Map<number, Input>): void {
    this.events = [];
    this.n++;
    if (this.flowing) {
      const was = this.clock;
      this.clock += TICK * DAY.pace;
      if (was < DAY.to - 60 && this.clock >= DAY.to - 60) this.events.push({ type: "late" });
      if (this.clock >= DAY.to) this.dawn("late");
    }
    for (const p of this.players) this.step(p, inputs.get(p.id) ?? IDLE);
    for (const b of this.solid) b.foe && b.gone <= 0 && this.mind(b, b.foe), this.drift(b);
    for (const q of this.zones) this.stock(q);
    this.scoop();
    for (const f of this.falls) if ((f.t -= TICK) <= 0) this.timber(f);
    this.falls = this.falls.filter((f) => f.t > 0);
    this.part();
    for (const b of this.busy) this.age(b);
    for (const p of this.players) this.feel(p);
    this.puddles = this.puddles.filter((q) => (q.t -= TICK) > 0);
    // 불과 물은 1초에 열 번 번진다
    if (this.n % 6 === 0) this.spread(TICK * 6);
  }

  // ------------------------------------------------------------------ 사람
  private step(p: Player, i: Input): void {
    // 누른 것은 멈춘 동안에도 기억한다
    for (const k of ["use", "roll", "jump", "shove", "grab"] as const) p.want[k] = i[k] ? RULES.buffer : Math.max(0, p.want[k] - TICK);
    p.want.skill = i.skill >= 0 ? ((p.pick = i.skill), RULES.buffer) : Math.max(0, p.want.skill - TICK);
    if (i.deed || i.swap) p.later = { deed: i.deed, swap: i.swap, t: RULES.buffer + 0.2 };
    else if ((p.later.t -= TICK) <= 0) (p.later.deed = null), (p.later.swap = 0);
    if (p.still > 0) return void (p.still -= TICK);
    p.t += TICK;
    p.mercy = Math.max(0, p.mercy - TICK);
    p.ledge = p.air ? p.ledge - TICK : RULES.coyote;
    p.comboT = Math.max(0, p.comboT - TICK);
    p.tired = Math.max(0, p.tired - TICK);
    const len = Math.hypot(i.mx, i.mz), wish = Math.min(1, len), go = wish > 0.05, wx = go ? i.mx / Math.max(1, len) : 0, wz = go ? i.mz / Math.max(1, len) : 0;
    const held = p.hold >= 0 ? this.bodies[p.hold] : null;

    const m = p.move;
    // 내리꽂는 동안은 땅에 닿을 때까지 동작을 붙들어 둔다
    if (p.act === "blow" && m!.plunge && p.air && p.t > m!.to) p.t = m!.to;
    const span = p.act === "blow" ? m!.time : p.act === "roll" ? RULES.roll.time : p.act === "shove" ? RULES.shove.time : p.act === "throw" ? RULES.throw.time : p.act === "hurt" ? RULES.hurt.time : p.act === "work" ? (p.doing === "plant" ? 0.8 : p.doing === "water" ? 0.75 : RULES.work) : p.act === "harvest" ? this.reaping(p).time : Infinity;
    if (p.t >= span || (p.act === "heat" && !(i.heat && this.fireNear(p)))) this.end(p);
    const loose = p.act === "none" || p.act === "heat" || (p.act === "blow" && p.t >= m!.free) || (p.act === "roll" && p.t >= RULES.roll.free) || (p.act === "shove" && p.t >= RULES.shove.free) || (p.act === "throw" && p.t >= RULES.throw.free);
    // 구르기는 휘두르기 전의 준비 동작도 끊을 수 있다
    const early = (p.act === "blow" && !p.air && p.t < m!.from * 0.7) || (p.act === "harvest" && p.t < this.reaping(p).at);

    if (i.trade) this.trade(p, i.trade);
    // 베기나 캐기는 끝날 때까지 이어진다. 움직이거나 다른 것을 하면 그친다
    if (p.chore) {
      const b = this.bodies[p.chore.target], stop = b.gone > 0 || go || held || p.want.roll > 0 || p.want.use > 0 || p.want.jump > 0 || p.act === "hurt" || p.tired > 0;
      if (loose && stop) {
        const back = p.chore.back;
        p.chore = null;
        if (p.act === "none" || go) this.equip(p, back);
        else p.chore = { target: b.id, back };
      }
      if (p.chore && !stop && loose && p.act === "none") {
        const m2 = p.weapon.blows[0];
        if (this.spend(p, m2.cost * 0.6)) this.strike(p, m2, 0, { ...i, aim: yawOf(b.x - p.x, b.z - p.z) }, p.yaw), (p.combo = 0);
      }
    } else if (i.wield !== null && loose && !held && i.wield !== p.tool) this.equip(p, i.wield);

    if (p.want.roll > 0 && !p.air && (loose || early) && !(held && held.mass > 3) && this.spend(p, RULES.roll.cost)) {
      this.begin(p, "roll");
      p.combo = 0;
      [p.dx, p.dz] = go ? [wx / Math.hypot(wx, wz), wz / Math.hypot(wx, wz)] : dirOf(p.yaw);
      p.yaw = yawOf(p.dx, p.dz);
      // 굴러서 몸에 붙은 불을 끈다
      if (p.state.burn > 0) (p.state.burn = 0), this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
      this.events.push({ type: "roll", who: p.id });
    } else if (p.want.jump > 0 && (!p.air || (p.ledge > 0 && p.vy <= 0)) && loose && !(held && held.mass > p.strength * 2) && this.spend(p, RULES.jump.cost)) {
      this.end(p);
      p.want.jump = 0;
      p.air = true;
      p.ledge = 0;
      // 무거운 것을 들면 낮게 뛴다
      p.vy = RULES.jump.up * (held ? 1 - 0.35 * Math.min(1, held.mass / (p.strength * 4)) : 1);
      p.airV = go ? (i.run && wish > 0.6 ? RULES.run : RULES.walk) : RULES.walk;
      p.airCombo = 0;
      this.events.push({ type: "jump", who: p.id });
    } else if (p.want.grab > 0 && loose && !p.air) {
      p.want.grab = 0;
      held ? this.put(p, held) : this.pick(p);
    } else if (p.later.swap && loose && !held) {
      this.end(p);
      this.equip(p, (p.tool + p.later.swap + TOOLS.length) % TOOLS.length);
      p.later.swap = 0;
    } else if (i.eat && loose && !p.air && !held && this.eat(p, i.eat)) {
      this.begin(p, "work");
    } else if (p.later.deed && loose && !p.air && this.tryDeed(p)) {
      if (!p.chore) this.begin(p, p.doing === "harvest" ? "harvest" : p.doing === "shake" ? "shove" : "work");
    } else if (p.want.use > 0 && loose && held) {
      if (this.spend(p, Math.min(40, 6 + held.mass * 0.5))) {
        this.begin(p, "throw");
        p.yaw = i.aim ?? this.lean(p, go ? yawOf(wx, wz) : p.yaw, throwFar(p.strength, held.mass));
        p.far = i.far ?? Infinity;
        p.pouring = i.pour && (held.fill?.kg ?? 0) > 0;
        this.events.push({ type: "throw", who: p.id });
      }
    } else if (p.want.shove > 0 && loose && !held && !p.air && this.spend(p, RULES.shove.cost)) {
      this.begin(p, "shove");
      p.yaw = i.aim ?? this.lean(p, go ? yawOf(wx, wz) : p.yaw, RULES.shove.reach, true);
      this.events.push({ type: "shove", who: p.id });
    } else if (p.want.skill > 0 && loose && !held && !p.air && p.weapon.skills[p.pick] && this.spend(p, p.weapon.skills[p.pick].cost)) {
      p.combo = 0;
      this.strike(p, p.weapon.skills[p.pick], 0, i, go ? yawOf(wx, wz) : p.yaw);
    } else if (p.want.use > 0 && loose && !held) {
      if (p.air) {
        const next = p.weapon.air[p.airCombo];
        if (next && this.spend(p, next.cost)) this.strike(p, next, p.airCombo++, i, go ? yawOf(wx, wz) : p.yaw);
      } else {
        const n = p.comboT > 0 || p.act === "blow" ? p.combo : 0, next = p.weapon.blows[n];
        if (this.spend(p, next.cost)) this.strike(p, next, n, i, go ? yawOf(wx, wz) : p.yaw), (p.combo = (n + 1) % p.weapon.blows.length);
      }
    } else if (i.heat && p.act === "none" && !p.air && !held) {
      const f = this.fireNear(p);
      if (f) this.begin(p, "heat"), (p.yaw = yawOf(f.x - p.x, f.z - p.z));
    }

    // 가로 움직임
    let vx = 0, vz = 0;
    if (p.act === "roll") {
      // 처음에 빠르고 끝에 느리다. 다 더하면 far
      const k = p.t / RULES.roll.time, v = (RULES.roll.far / RULES.roll.time) * 1.5 * (1 - k * k);
      (vx = p.dx * v), (vz = p.dz * v);
      // 굴러서 발밑의 작은 불을 비벼 끈다
      for (const b of this.around(p.x, p.z, 1)) if (b.kind === "grass" && b.state.burn > 0 && Math.hypot(b.x - p.x, b.z - p.z) < 0.7) (b.state.burn = 0), this.events.push({ type: "change", what: "body", id: b.id, change: "out" });
    } else if (p.act === "blow") {
      const q = p.move!, k = p.t > q.from * 0.6 && p.t < q.to ? q.step / (q.to - q.from * 0.6) : 0, ease = p.air ? (q.plunge ? 0.6 : 2) : 0.35;
      (vx = p.dx * k + wx * ease), (vz = p.dz * k + wz * ease);
      if (p.t >= q.from && (p.t < q.to + TICK || (q.plunge && p.air))) this.reach(p, q);
    } else if (p.act === "shove") {
      const q = RULES.shove, k = p.t < q.to ? 0.35 / q.to : 0;
      (vx = p.dx * k), (vz = p.dz * k);
      if (p.t >= q.from && p.t < q.to) this.push(p);
    } else if (p.act === "throw") {
      if (held && p.t >= RULES.throw.at && p.t < RULES.throw.at + TICK * 1.5) p.pouring ? this.tip(p, held) : this.fling(p, held);
    } else if (p.act === "heat") {
      // 기름 바른 날은 달궈지기 전에 불이 붙는다
      if ((p.blade.oil ?? 0) > 0 && p.blade.heat > 0.25) (p.blade.oil = 0), (p.blade.heat = 0), (p.blade.burn = FLAME_EDGE.keep), this.events.push({ type: "change", what: "blade", id: p.id, change: "ignite" });
      const c = p.blade.burn > 0 ? null : warm(p.blade, "iron", TICK);
      if (c) this.events.push({ type: "change", what: "blade", id: p.id, change: c });
    } else if (p.act === "harvest") {
      const b = this.bodies[p.task], h = this.reaping(p), dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1;
      // 손이 닿는 자리로 반걸음 옮긴다
      if (p.t < 0.2) (vx = (dx / d) * (0.62 - d) * 9), (vz = (dz / d) * (0.62 - d) * 9);
      if (p.t >= h.at && p.t < h.at + TICK * 1.5) this.gather(p, b);
    } else if (p.act === "hurt") {
      const k = Math.max(0, 1 - p.t / 0.22);
      (vx = p.dx * k * 5), (vz = p.dz * k * 5);
    } else {
      const slow = (held ? 1 - 0.55 * Math.min(1, held.mass / (p.strength * 4)) : 1) * (p.state.ice ? 0.3 : 1) * (i.face !== null ? 0.55 : 1), v = (p.air ? p.airV : i.run && wish > 0.6 && i.face === null ? RULES.run : RULES.walk) * slow;
      // 출발과 멈춤이 뚝뚝 끊기지 않게 잠깐에 걸쳐 바뀐다. 공중에서는 더 둔하다
      const slick = !p.air && this.slippery(p.x, p.z), k = p.air ? 0.1 : slick ? 0.035 : go ? RULES.gain : RULES.slip;
      (p.gx += (wx * v - p.gx) * k), (p.gz += (wz * v - p.gz) * k);
      if (!go && Math.hypot(p.gx, p.gz) < 0.15) p.gx = p.gz = 0;
      (vx = p.gx), (vz = p.gz);
      const face = i.face ?? (go ? yawOf(wx, wz) : null);
      if (face !== null) p.yaw += turnTo(p.yaw, face) * Math.min(1, TICK * (p.air ? 8 : i.face !== null ? 24 : 15));
    }
    if (p.act !== "none") (p.gx = vx * 0.5), (p.gz = vz * 0.5);
    p.brush = 1;
    for (const t of this.thick.get(fold(p.x, p.z)) ?? []) if (!t.off && p.y < t.h * 0.7 && Math.hypot(p.x - t.x, p.z - t.z) < t.r + 0.2) p.brush = Math.min(p.brush, t.slow);
    (vx *= p.brush), (vz *= p.brush);
    const ox = p.x, oz = p.z;
    [p.x, p.z] = this.fit(p, p.x + vx * TICK, p.z + vz * TICK);
    this.clear(p);
    p.speed = Math.hypot(p.x - ox, p.z - oz) / TICK;

    // 위아래 움직임
    const ground = this.under(p.x, p.z, p.y);
    if (!p.air && ground < p.y - 0.3) (p.air = true), (p.vy = 0), (p.airV = Math.max(RULES.walk, p.speed)), (p.airCombo = 0);
    if (p.air) {
      const q = p.act === "blow" ? p.move! : null;
      if (q?.plunge) p.vy = p.t < q.from ? 1.6 : -17;
      // 공중에서 베면 오르던 힘이 죽고 잠깐 떠 있는다. 이것으로 더 높이 오르지는 못한다
      else if (q?.hover) p.vy = Math.max(Math.min(p.vy, 1.6) - RULES.jump.gravity * 0.45 * TICK, -2.5);
      // 단추를 일찍 떼면 낮게 뛴다
      else p.vy -= RULES.jump.gravity * (p.vy > 2 && !i.high ? 2.4 : 1) * TICK;
      p.y += p.vy * TICK;
      // 머리가 무엇에 닿으면 더 오르지 못한다
      const roof = p.vy > 0 ? this.walls.roof(p.x, p.z, RULES.head * 0.8, p.y - p.vy * TICK + RULES.tall - 0.05) : Infinity;
      if (p.y + RULES.tall > roof) (p.y = Math.max(0, roof - RULES.tall)), (p.vy = 0);
      if (p.y <= ground && p.vy <= 0) {
        (p.y = ground), (p.vy = 0), (p.air = false);
        if (q?.plunge) (p.t = q.to), (p.still = 0.04), this.reach(p, q), this.events.push({ type: "slam", who: p.id });
        else {
          if (q) this.end(p);
          this.events.push({ type: "land", who: p.id });
        }
      }
      // 떨어지며 옆에 걸린 것에서 비켜선다
      [p.x, p.z] = this.fit(p, p.x, p.z);
      this.clear(p);
    } else if (p.y !== ground) {
      // 낮은 턱을 내려서면 아까는 넘던 것이 이제 옆을 막는다
      const down = ground < p.y;
      p.y = ground;
      if (down) ([p.x, p.z] = this.fit(p, p.x, p.z)), this.clear(p);
    }

    if (held && p.hold >= 0) this.carry(p, held);
    p.rest = Math.max(0, p.rest - TICK);
    if (p.rest <= 0) p.stamina = Math.min(RULES.stamina, p.stamina + RULES.regen * TICK);
  }
  /** 사람이 설 수 있는 자리로 맞춘다. */
  private fit(p: Player, x: number, z: number): [number, number] {
    return this.walls.settle(x, z, RULES.radius, p.y, RULES.tall, RULES.head);
  }
  /** 물건에서 비켜선다. 둘 사이에 끼였을 수 있으므로 몇 번 되풀이한다. */
  private clear(p: Player): void {
    for (let round = 0; round < 6; round++) {
      let hit = false;
      for (const b of this.solid) {
        if (!this.blocks(b) || b.y + b.h <= p.y + 0.26 || b.y > p.y + RULES.tall) continue;
        const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), r = (b.y + b.h > p.y + 1.05 ? RULES.head : RULES.radius) + b.r;
        if (d < r - 1e-4) (hit = true), ([p.x, p.z] = this.fit(p, b.x + (d > 1e-6 ? dx / d : 1) * r, b.z + (d > 1e-6 ? dz / d : 0) * r));
      }
      if (!hit) break;
    }
  }
  /** 몸으로 부딪히는 물건인가. 허수아비는 팔과 방패까지 모델의 모양대로 벽이 막는다. */
  private blocks(b: Body): boolean {
    return b.gone <= 0 && !b.by && b.kind !== "dummy";
  }
  private begin(p: Player, act: Act): void {
    p.act = act;
    p.t = 0;
    p.move = null;
    p.struck = [];
    for (const k in p.want) p.want[k as keyof Player["want"]] = 0;
  }
  private strike(p: Player, move: Blow, n: number, i: Input, face: number): void {
    this.begin(p, "blow");
    p.move = move;
    p.blow = n;
    p.yaw = i.aim ?? this.lean(p, face, move.reach + (move.step > 2 ? 2 : 0), false, !!move.precise);
    [p.dx, p.dz] = dirOf(p.yaw);
    this.events.push({ type: "swing", who: p.id, move, yaw: p.yaw });
  }
  private end(p: Player): void {
    if (p.act === "blow" && !p.air) p.comboT = p.combo ? RULES.chain : 0;
    p.act = "none";
    p.t = 0;
    p.move = null;
  }
  /** 스태미나가 조금이라도 남아 있으면 쓸 수 있다. 바닥나면 잠깐 지친다. */
  private spend(p: Player, cost: number): boolean {
    if (p.tired > 0 || p.stamina <= 0) return false;
    p.stamina -= cost;
    p.rest = RULES.rest;
    if (p.stamina <= 0) (p.stamina = 0), (p.tired = RULES.tired), this.events.push({ type: "spent", who: p.id });
    return true;
  }
  /** 겨눈 곳이 없을 때(터치): 보는 쪽 가까이에 있는 것에게 살짝 붙는다. */
  private lean(p: Player, yaw: number, reach: number, light = false, core = false): number {
    let best = yaw, score = Infinity;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.kind === "campfire" || (!light && b.kind !== "dummy" && !b.foe)) continue;
      const at = core ? b.foe : undefined, dx = b.x + (at?.cx ?? 0) - p.x, dz = b.z + (at?.cz ?? 0) - p.z, d = Math.hypot(dx, dz), a = Math.abs(turnTo(yaw, yawOf(dx, dz)));
      if (d > reach + 1 || a > 1.3) continue;
      if (d + a < score) (score = d + a), (best = yawOf(dx, dz));
    }
    return best;
  }
  /** 디딜 곳: 땅, 놓인 물건, 통이나 바위의 위. */
  private under(x: number, z: number, y: number, but?: Body): number {
    let top = this.walls.floor(x, z, y);
    for (const b of this.solid) {
      if (b === but || b.gone > 0 || b.by || b.kind === "dummy" || b.kind === "torch" || b.foe || (b.kind === "campfire" && !but)) continue;
      const t = b.y + b.h;
      if (t > top && t <= y + 0.26 && Math.hypot(x - b.x, z - b.z) < b.r + 0.06) top = t;
    }
    return top;
  }

  // ------------------------------------------------------------------ 때리기
  private reach(p: Player, m: Blow): void {
    const [fx, fz] = dirOf(p.yaw), cx = Math.floor(p.x), cz = Math.floor(p.z);
    const near: Body[] = this.solid.slice();
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) near.push(...(this.lawn.get((cz + j) * 1000 + cx + i) ?? []));
    const flaming = p.blade.burn > 0, hot = p.blade.hot > 0 || flaming;
    for (const b of near) {
      if (b.gone > 0 || b.by || p.struck.includes(b.id) || b.y > p.y + 1.6 || b.y + b.h < p.y - 0.3) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      if (d > m.reach + b.r) continue;
      // 가까울수록 몸집만큼 각도가 넉넉하다
      if (d > b.r && Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > m.arc / 2 + Math.asin(Math.min(1, b.r / d))) continue;
      if (b.fix?.safe) continue;
      p.struck.push(b.id);
      if (b.gem) {
        this.burst(b, p.id);
        p.still = Math.max(p.still, m.stop);
        continue;
      }
      if (b.kind === "grass" || b.mat === "leaf") {
        // 달궈진 날은 풀에 불을 옮긴다
        if (hot && b.state.wet <= 0) this.kindle(b);
        else this.lose(b, "cut");
        continue;
      }
      const nx = d > 0.01 ? dx / d : fx, nz = d > 0.01 ? dz / d : fz, ux = nx * 0.6 + fx * 0.4, uz = nz * 0.6 + fz * 0.4;
      const bite = p.weapon.tool === "axe" ? b.mat === "tree" || b.mat === "wood" : p.weapon.tool === "pick" ? b.mat === "stone" || b.mat === "clay" : false;
      if (!bite && b.fix && (b.mat === "tree" || b.mat === "stone")) {
        // 산 나무는 도끼로, 바위는 곡괭이로만 상한다. 다른 것은 튕긴다
        p.still = Math.max(p.still, m.stop);
        this.events.push({ type: "knock", target: b.id, x: b.x - nx * b.r, y: p.y, z: b.z - nz * b.r });
        if (hot) this.feed(b, 0.5);
        continue;
      }
      const g = this.guardOf(b), crit = !!m.precise && !!b.foe && this.pierced(p, m, b);
      const amount = Math.max(1, Math.round(crit ? m.power * CRIT : bite ? m.power * 3 : m.power * g[m.kind])), fire = hot ? Math.round(m.power * (flaming ? FLAME_EDGE.share : HOT_EDGE) * g.fire) : 0;
      p.still = Math.max(p.still, crit ? m.stop + 0.07 : m.stop);
      b.still = crit ? m.stop + 0.07 : m.stop;
      this.events.push({ type: "hit", who: p.id, target: b.id, kind: m.kind, precise: !!m.precise, crit, weak: !crit && !bite && g[m.kind] < 0.5, amount, fire, x: b.x - nx * b.r, y: p.y, z: b.z - nz * b.r, dx: nx, dz: nz });
      if (b.fixed) (b.wx += ux * m.push * 7), (b.wz += uz * m.push * 7);
      else this.kick(b, ux, uz, Math.sqrt(2 * RULES.drag * Math.min(1.2, (m.push * 9) / b.mass)), p.id);
      if (b.foe) this.stagger(b, crit ? 0.7 : m.stun ?? (m.kind === "blunt" ? 0.35 : 0), p);
      if (b.state.ice && m.kind === "blunt") this.shatter(b);
      if (hot) {
        // 불붙은 날은 닿는 대로 불을 옮긴다. 달군 날은 두 번쯤 지져야 붙고, 그 자리는 한동안 뜨겁다
        if (flaming ? (this.kindle(b), false) : this.feed(b, 0.7)) continue;
        b.state.fed = 1.5;
      }
      if (fire && b.foe?.soak === "water") b.foe.full = Math.max(0, b.foe.full - 0.2);
      if (b.mat === "tree" && b.left <= amount + fire) this.fell(b, fx, fz, p.id);
      else this.damage(b, amount + fire);
    }
  }
  /** 받는 피해의 비율. 슬라임은 빨아들인 만큼 달라진다. */
  guardOf(b: Body) {
    const g = NATURE[b.mat].guard, f = b.foe;
    // 언 것은 날이 미끄러지고 타격에 깨진다
    if (f && b.state.ice) return { slash: 0.4, pierce: 0.5, blunt: 1.7, fire: 0.8 };
    if (!f?.soak || f.full <= 0) return g;
    const o = LIQUIDS[f.soak].into.guard, k = Math.min(1, f.full);
    return { slash: g.slash + (o.slash - g.slash) * k, pierce: g.pierce + (o.pierce - g.pierce) * k, blunt: g.blunt + (o.blunt - g.blunt) * k, fire: g.fire + (o.fire - g.fire) * k };
  }
  /** 나무가 친 쪽의 반대로 쓰러진다. 쓰러지는 길에 있는 것은 깔린다. */
  private fell(b: Body, dx: number, dz: number, by: number): void {
    this.lose(b, "felled");
    this.events.push({ type: "felled", target: b.id, x: b.x, y: b.y, z: b.z, dx, dz });
    this.falls.push({ x: b.x, z: b.z, dx, dz, t: 0.95, by });
  }
  private timber(f: { x: number; z: number; dx: number; dz: number; by: number }): void {
    const hit = (x: number, z: number, r: number) => {
      const a = (x - f.x) * f.dx + (z - f.z) * f.dz;
      return a > 0.3 && a < 3.6 && Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx) < r + (a > 1.6 ? 0.8 : 0.3);
    };
    this.events.push({ type: "timber", x: f.x, z: f.z, dx: f.dx, dz: f.dz });
    this.noise(f.x, f.z);
    for (const b of [...this.solid, ...this.around(f.x + f.dx * 2, f.z + f.dz * 2, 3)]) if (b.gone <= 0 && !b.by && b.hp < 1e6 && b.mat !== "stone" && b.mat !== "tree" && b.r < 1 && hit(b.x, b.z, b.r)) b.kind === "grass" || b.mat === "leaf" ? this.lose(b, "cut") : this.damage(b, 40);
    for (const p of this.players) if (p.y < 1.2 && hit(p.x, p.z, 0.2)) this.wound(p, 25, f.x, f.z);
    for (let k = 0; k < 4; k++) this.drop("plank", f.x + f.dx * (0.8 + k * 0.7), f.z + f.dz * (0.8 + k * 0.7));
  }
  /** 날 끝이 지나는 곧은 길에 코어가 있는가. 퍼져 있을 때는 코어가 커져 맞히기 쉽다. */
  private pierced(p: Player, m: Blow, b: Body): boolean {
    const f = b.foe!, x = b.x + f.cx - p.x, z = b.z + f.cz - p.z, wide = f.mood === "splat" ? 0.36 : f.mood === "stun" ? 0.28 : 0.19;
    if (m.plunge) return Math.hypot(x, z) < wide + 0.22;
    const [fx, fz] = dirOf(p.yaw), along = x * fx + z * fz;
    return along > 0 && along < m.reach + 0.2 && Math.abs(x * fz - z * fx) < wide;
  }
  private push(p: Player): void {
    const q = RULES.shove, [fx, fz] = dirOf(p.yaw);
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.kind === "campfire" || p.struck.includes(b.id) || Math.abs(b.y - p.y) > 1) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      if (d > q.reach + b.r || (d > b.r && Math.abs(turnTo(p.yaw, yawOf(dx, dz))) > q.arc / 2 + Math.asin(Math.min(1, b.r / d)))) continue;
      p.struck.push(b.id);
      if (b.gem) this.burst(b, p.id);
      p.still = b.still = 0.04;
      this.events.push({ type: "bump", target: b.id, power: 8, x: b.x - fx * b.r, y: b.y + 0.6, z: b.z - fz * b.r });
      if (b.foe) this.stagger(b, 0.6, p);
      if (b.fixed) (b.wx += fx * 9), (b.wz += fz * 9);
      else this.kick(b, fx, fz, Math.sqrt(2 * RULES.drag * shoveFar(p.strength, b.mass)), p.id);
    }
    // 나무를 흔들면 열매가 떨어진다
    for (const b of this.around(p.x, p.z, 1)) if (b.mat === "tree" && b.gone <= 0 && !p.struck.includes(b.id) && Math.hypot(b.x - p.x, b.z - p.z) < q.reach + b.r) {
      p.struck.push(b.id);
      this.shake(b, fx, fz, p.y);
    }
  }
  /** 나무가 흔들려 열매가 떨어진다. */
  private shake(b: Body, fx: number, fz: number, y: number): void {
    this.events.push({ type: "knock", target: b.id, x: b.x - fx * b.r, y, z: b.z - fz * b.r });
    if ((b.cool ?? 0) > this.n * TICK || b.state.burn > 0) return;
    b.cool = this.n * TICK + 60;
    for (let k = 0; k < 2; k++) this.drop("apple", b.x - fx * 0.7, b.z - fz * 0.7, 1.4);
  }
  /** 날거나 구르던 것이 붙박이에 부딪힌다. 막는 벽마다 그 주인을 찾아 상하게 한다. */
  private slamInto(b: Body, x: number, z: number, ux: number, uz: number, into: number): void {
    for (const f of this.around(x, z, 1)) {
      if (f.gone > 0 || !f.fix || !f.fix.blocks.some((q) => !q.off && q.hi > b.y - 0.05 && q.lo < b.y + b.h && pushOut(x, z, b.r + 0.02, q.p))) continue;
      if (b.state.burn > 0) this.feed(f, 1.3 * (f.fix.tough ? 0.4 : 1)), (f.state.fed = 2);
      if (f.mat === "tree") this.shake(f, -ux, -uz, b.y);
      else if (f.mat !== "stone") {
        const n = Math.round(impact(Math.hypot(into, b.vy * 0.5), b.mass) * NATURE[f.mat].guard.blunt);
        if (n <= 0) continue;
        this.events.push({ type: "hit", who: b.thrower, target: f.id, kind: "blunt", precise: false, crit: false, weak: false, amount: n, fire: 0, x: x - ux * b.r, y: Math.max(0, b.y - 0.4), z: z - uz * b.r, dx: -ux, dz: -uz });
        this.damage(f, n);
      }
      return;
    }
  }
  /** 무거운 것이 밀리거나 굴러가며 풀과 덤불과 작물을 짓밟는다. */
  private trample(b: Body): void {
    if (b.foe || b.mass < 9 || b.y > 0.25 || Math.hypot(b.vx, b.vz) < 1.3) return;
    for (const f of this.around(b.x, b.z, 1)) if (f.gone <= 0 && (f.kind === "grass" || f.mat === "leaf") && Math.hypot(f.x - b.x, f.z - b.z) < b.r + f.r * 0.4) {
      if (b.state.burn > 0) this.kindle(f);
      else this.lose(f, "cut");
      // 덤불은 힘을 뺏는다
      if (f.mat === "leaf") (b.vx *= 0.82), (b.vz *= 0.82);
    }
  }

  // ------------------------------------------------------------------ 번개, 얼음, 폭발
  /** 수정이 터진다. */
  burst(b: Body, by = 0): void {
    if ((b.cool ?? 0) > this.n * TICK) return;
    b.cool = this.n * TICK + GEM[b.gem!].cool;
    b.gem === "spark" ? this.zap(b.x, b.z, by) : this.frost(b.x, b.z, GEM.frost.r, by);
  }
  /** 번개: 가까운 것을 치고, 젖은 것과 물을 타고 건너간다. 마른 몸으로 곁에서 친 사람은 괜찮다. */
  zap(x: number, z: number, by = 0): void {
    const seen = new Set<unknown>(), queue: Spot[] = [{ x, z, from: null }];
    const wetAt = (px: number, pz: number) => this.puddles.find((q) => q.liquid !== "oil" && !(q.ice! > 0) && Math.hypot(q.x - px, q.z - pz) < q.r);
    for (let n = 0; n < queue.length && n < 40; n++) {
      const a = queue[n], first = n === 0, reach = first ? GEM.spark.r : 1.5;
      const go = (what: unknown, tx: number, tz: number) => {
        seen.add(what);
        const mid: Spot = { x: tx, z: tz, from: a };
        this.events.push({ type: "arc", path: [[a.x, a.z], [tx, tz]] });
        return mid;
      };
      for (const q of this.puddles) if (!seen.has(q) && !(q.ice! > 0) && Math.hypot(q.x - a.x, q.z - a.z) < q.r + (first ? 0.9 : 0.2)) {
        if (q.liquid === "oil") {
          if (!(q.burn! > 0)) seen.add(q), this.flare(q);
          continue;
        }
        // 물은 통째로 전기가 오른다
        queue.push(go(q, q.x, q.z));
        for (const o of [...this.solid, ...this.players]) if (!seen.has(o) && o.y < 0.4 && Math.hypot(o.x - q.x, o.z - q.z) < q.r + 0.2 && !("gem" in o && o.gem)) this.jolt(o, queue, go(o, o.x, o.z), true);
      }
      for (const b of this.solid) if (!seen.has(b) && b.gone <= 0 && !b.by && !b.gem && (first || b.state.wet > 0) && Math.hypot(b.x - a.x, b.z - a.z) < reach + b.r) this.jolt(b, queue, go(b, b.x, b.z), b.state.wet > 0);
      for (const p of this.players) if (!seen.has(p) && Math.hypot(p.x - a.x, p.z - a.z) < reach) {
        const wet = p.state.wet > 0 || !!wetAt(p.x, p.z);
        if (wet || (first && p.id !== by)) this.jolt(p, queue, go(p, p.x, p.z), wet);
      }
      if (first) for (const b of this.around(a.x, a.z, 2)) if (b.gone <= 0 && b.state.wet <= 0 && (b.kind === "grass" || b.mat === "leaf") && Math.hypot(b.x - a.x, b.z - a.z) < 1.1 + b.r) this.kindle(b);
    }
    this.noise(x, z);
  }
  private jolt(o: Body | Player, queue: Spot[], at: Spot, wet: boolean): void {
    if (wet) queue.push(at);
    if ("health" in o) return this.wound(o, wet ? 22 : 12, at.from!.x, at.from!.z);
    if (o.foe) {
      this.damage(o, wet || o.foe.soak === "water" ? 26 : 12);
      if (o.gone <= 0) this.stagger(o, wet || o.foe.soak === "water" ? 2 : 1, null);
      this.events.push({ type: "scorch", target: o.id, amount: wet || o.foe?.soak === "water" ? 26 : 12 });
    } else if (!wet && (o.mat === "straw" || o.mat === "wood")) this.feed(o, 0.8), (o.state.fed = 2);
    if (o.fill?.liquid === "oil" && o.fill.kg > 1) this.blast(o);
  }
  /** 냉기: 둘레를 얼린다. 물은 얼음판이 된다. */
  frost(x: number, z: number, r: number, by = 0): void {
    this.events.push({ type: "frost", x, z, r });
    const tell = (what: "body" | "player" | "blade", id: number, c: Change) => c && this.events.push({ type: "change", what, id, change: c });
    for (const b of [...this.solid, ...this.around(x, z, 3)]) if (b.gone <= 0 && !b.by && !b.gem && Math.hypot(b.x - x, b.z - z) < r + b.r * 0.5) {
      const was = b.state.burn;
      if (b.foe?.soak === "oil") b.foe.full *= 0.5;
      const c = chill(b.state, b.foe?.soak === "water" ? 7 : 4);
      if (was > 0 && (b.fix || b.fire)) b.fuel = was;
      if (b.kind === "grass" || b.fix) this.busy.add(b);
      if (c !== "freeze" || b.foe) tell("body", b.id, c);
    }
    for (const q of this.puddles) if (Math.hypot(q.x - x, q.z - z) < r + q.r * 0.6) q.liquid === "oil" ? (q.burn = 0) : ((q.ice = 12), (q.t = Math.max(q.t, 14)));
    for (const p of this.players) if (Math.hypot(p.x - x, p.z - z) < r && (p.id !== by || p.state.wet > 0 || p.state.burn > 0)) tell("player", p.id, chill(p.state, 2)), tell("blade", p.id, p.blade.hot > 0 ? chill(p.blade, 0) : null);
    this.noise(x, z);
  }
  /** 언 것이 타격에 깨진다. */
  private shatter(b: Body): void {
    b.state.ice = 0;
    this.events.push({ type: "shatter", target: b.id });
  }
  private flare(q: Puddle): void {
    q.burn = q.spring ? 9 : 3 + q.r * 3;
    this.events.push({ type: "flare", x: q.x, z: q.z, r: q.r });
  }
  /** 기름이 든 통이 터진다. */
  private blast(b: Body): void {
    const r = 1.2 + b.fill!.kg / 16, { x, z } = b, kg = b.fill!.kg;
    this.fillTo(b, 0);
    this.lose(b, "ash");
    this.events.push({ type: "boom", x, z, r });
    this.noise(x, z);
    this.spill(x, z, kg, "oil");
    const q = this.puddles.find((k) => k.liquid === "oil" && Math.hypot(k.x - x, k.z - z) < k.r + 0.2);
    if (q) this.flare(q);
    for (const o of [...this.solid, ...this.around(x, z, 3)]) {
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1;
      if (o.gone > 0 || o.by || d > r + o.r) continue;
      if (o.gem) this.burst(o);
      else if (o.kind === "grass" || o.mat === "leaf") this.kindle(o);
      else {
        if (!o.fixed && !(o.fill?.liquid === "oil" && o.fill.kg > 1)) this.kick(o, dx / d, dz / d, Math.min(8, 160 / o.mass), 0), (o.vy = 3);
        if (o.fill?.liquid === "oil" && o.fill.kg > 1) o.state.burn = 8;
        else if (o.hp < 1e6 && o.mat !== "tree") this.damage(o, 45);
        if (o.gone <= 0) this.feed(o, 1);
      }
    }
    for (const p of this.players) if (Math.hypot(p.x - x, p.z - z) < r) this.wound(p, 30, x, z);
  }
  private eat(p: Player, what: Item | true): boolean {
    const k = what !== true ? (FOOD[what] && p.bag[what] > 0 ? what : undefined) : (Object.keys(FOOD) as Item[]).reverse().find((q) => p.bag[q] > 0);
    if (!k || p.health >= 100) return false;
    p.bag[k]--;
    p.health = Math.min(100, p.health + FOOD[k]!);
    this.events.push({ type: "ate", who: p.id, item: k, amount: FOOD[k]! });
    return true;
  }
  /** 세워 둔 통이 넘어져 구른다. 뚜껑이 없으면 쏟아진다. */
  private topple(b: Body, dx: number, dz: number): void {
    if (!b.rolls || b.lying) return;
    (b.lying = true), (b.h = 0.72), (b.face = yawOf(dx, dz));
    this.events.push({ type: "topple", target: b.id });
    if (b.fill?.kg) this.spill(b.x + dx * 0.9, b.z + dz * 0.9, b.fill.kg, b.fill.liquid), this.fillTo(b, 0);
  }
  private fillTo(b: Body, kg: number, liquid = b.fill!.liquid): void {
    b.mass += kg - b.fill!.kg;
    Object.assign(b.fill!, { kg, liquid });
  }
  private kick(b: Body, dx: number, dz: number, v: number, who: number): void {
    if (b.rolls && v > 3.2) this.topple(b, dx, dz), (v = Math.min(v, 5.4));
    const l = Math.hypot(dx, dz) || 1;
    (b.vx = (dx / l) * v), (b.vz = (dz / l) * v), (b.thrower = who), (b.fly = 0.25);
  }
  private damage(b: Body, n: number): void {
    if ((b.left -= n) <= 0) b.foe ? this.slay(b) : b.state.burn <= 0 ? this.lose(b, "broke") : b.fill?.liquid === "oil" && b.fill.kg > 1 ? this.blast(b) : this.lose(b, "ash");
  }
  /** 사람이 다친다. 구르는 가운데와 막 다친 뒤에는 다치지 않는다. */
  private wound(p: Player, n: number, x: number, z: number): void {
    if (safe(p) || p.mercy > 0) return;
    p.health -= n;
    p.hurtT = 0;
    p.mercy = RULES.hurt.mercy;
    const l = Math.hypot(p.x - x, p.z - z) || 1;
    if (p.hold >= 0) {
      const b = this.bodies[p.hold];
      this.free(p, b);
      (b.thrower = p.id), (b.fly = 0.4);
    }
    this.begin(p, "hurt");
    (p.dx = (p.x - x) / l), (p.dz = (p.z - z) / l);
    this.events.push({ type: "hurt", who: p.id, amount: n });
  }
  /** 사라진다: 베이거나, 부서지거나, 다 탄다. 얼마 뒤 제자리에 돌아온다. */
  private lose(b: Body, how: "cut" | "broke" | "ash" | "felled" | "harvest"): void {
    if (b.gone > 0) return;
    const leave = LEAVE[nameOf(b)];
    if (how === "cut" || how === "broke" || how === "ash") this.events.push({ type: how, target: b.id, x: b.x, y: b.y, z: b.z });
    // 풀은 곧 자란다. 심는 것은 다시 심을 때까지 없고, 나머지는 며칠 뒤 아침에 돌아온다
    b.gone = b.kind === "grass" ? RULES.grow : 1e9;
    b.until = this.day + (leave?.days ?? 1);
    b.state = calm();
    if (b.kind === "grass" || b.fix) b.gone < 1e8 ? this.busy.add(b) : this.busy.delete(b);
    for (const q of b.shape ?? []) q.off = true;
    if (b.fix) {
      if (!b.fix.stump || how !== "ash") for (const q of b.fix.blocks) q.off = true;
      if (b.fix.thicket) b.fix.thicket.off = true;
    }
    if (how === "broke" || how === "ash") for (const it of leave?.[how] ?? []) this.drop(it, b.x, b.z, b.y);
    if (how === "cut" && b.kind === "grass" && this.dice() < 0.2) this.drop("straw", b.x, b.z, b.y);
    if (how === "broke") this.noise(b.x, b.z);
    if (b.fill?.kg) this.spill(b.x, b.z, b.fill.kg, b.fill.liquid), this.fillTo(b, 0);
  }
  private drop(kind: Item, x: number, z: number, y = 0): void {
    const a = this.dice() * 6.28;
    this.loot.push({ id: ++this.drops, kind, x, y: y + 0.4, z, vx: Math.cos(a) * 1.6, vy: 4.4, vz: Math.sin(a) * 1.6, t: 0 });
  }

  // ------------------------------------------------------------------ 액체
  /** 쏟는다. 같은 것이 고여 있으면 넓어지고, 불타는 기름에 물을 부으면 불이 퍼진다. */
  private spill(x: number, z: number, kg: number, liquid: Liquid): void {
    const area = kg / POUR, old = this.puddles.find((q) => (q.liquid ?? "water") === liquid && !q.spring && Math.hypot(q.x - x, q.z - z) < q.r + 0.15);
    if (liquid === "water") for (const q of this.puddles) if ((q.burn ?? 0) > 0 && Math.hypot(q.x - x, q.z - z) < q.r + Math.sqrt(area) * POOL) (q.r = Math.min(3, q.r * 1.35)), this.events.push({ type: "flare", x: q.x, z: q.z, r: q.r });
    if (old) (old.r = POOL * Math.sqrt(Math.min(2.4, (old.r / POOL) ** 2 + area))), (old.t = Math.max(old.t, LIQUIDS[liquid].keep));
    else {
      const loose = this.puddles.filter((q) => !q.spring);
      if (loose.length > 24) this.puddles.splice(this.puddles.indexOf(loose[0]), 1);
      const q: Puddle = { id: ++this.wells, x, z, r: POOL * Math.sqrt(area), t: LIQUIDS[liquid].keep, liquid };
      this.puddles.push(q);
      this.events.push({ type: "splash", x, z, puddle: q.id });
    }
    this.drench(x, z, POOL * Math.sqrt(area) + (kg > 4 ? 0.4 : 0), liquid);
    // 슬라임에게 바로 끼얹으면 그만큼 빨아들인다
    if (kg > 2) for (const b of this.solid) if (b.foe && b.gone <= 0 && Math.hypot(b.x - x, b.z - z) < POOL * Math.sqrt(area) + b.r) this.drink(b, b.foe, liquid, 0.5);
  }
  /** 기름이 고였거나 언 자리는 미끄럽다. */
  private slippery(x: number, z: number): boolean {
    return this.puddles.some((q) => (q.liquid === "oil" || q.ice! > 0) && Math.hypot(q.x - x, q.z - z) < q.r);
  }
  /** 담긴 것을 앞에 끼얹는다. 큰 통은 여러 번 나눠 붓는다. */
  private tip(p: Player, b: Body): void {
    const f = b.fill!, [fx, fz] = dirOf(p.yaw), kg = Math.min(f.kg, 10), far = Math.min(2.4, Math.max(0.8, p.far)), [x, z] = this.walls.settle(p.x + fx * far, p.z + fz * far, 0.2, 0, 0.5);
    this.events.push({ type: "pour", who: p.id, liquid: f.liquid, x: p.x + fx * 0.4, z: p.z + fz * 0.4, x1: x, z1: z });
    this.drench(p.x + fx * far * 0.6, p.z + fz * far * 0.6, 0.45, f.liquid, p.id);
    this.spill(x, z, kg, f.liquid);
    this.fillTo(b, f.kg - kg);
  }

  // ------------------------------------------------------------------ 들고 던지기
  /** 앞에 있는 들 만한 것. */
  nearest(p: Player): Body | null {
    let best: Body | null = null, score = 1.25;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.fixed || b.foe || Math.abs(b.y - p.y) > 0.9) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) - b.r, s = d + Math.abs(turnTo(p.yaw, yawOf(dx, dz))) * 0.22;
      if (d < 0.8 && s < score) (score = s), (best = b);
    }
    return best;
  }
  fireNear(p: Player): Body | null {
    let best: Body | null = null, near = RULES.heatReach;
    for (const b of this.solid) {
      if (b.gone > 0 || b.by || b.state.burn <= 0 || Math.abs(b.y - p.y) > 1) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z) - b.r;
      if (d < near) (near = d), (best = b);
    }
    return best;
  }
  /**
   * 앞에 있는 것과, 그것으로 할 수 있는 일. 첫째가 톡 눌렀을 때 하는 일이다.
   * want를 주면 그 일을 할 수 있는 가장 가까운 것을 고른다.
   */
  offers(p: Player, want?: Deed): { target: Body | null; place: Place | null; list: Offer[] } {
    const [fx, fz] = dirOf(p.yaw), found: { v: number; target: Body | null; place: Place | null; list: Offer[] }[] = [];
    const near = (x: number, z: number, r: number, reach: number): number => {
      const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), d = l - r;
      return d > reach ? Infinity : Math.max(0, d) + (l > 0.05 ? 1 - (dx * fx + dz * fz) / l : 0) * 0.45;
    };
    const put = (v: number, target: Body | null, list: (Offer | false | null | undefined)[], place: Place | null = null) => {
      const l = list.filter(Boolean) as Offer[];
      if (v < Infinity && l.length) found.push({ v, target, place, list: l });
    };
    const o = (deed: Deed, target: Body | null, ok = true, note = ""): Offer => ({ deed, ok, target, note });
    const wood = (Object.keys(FUEL) as Item[]).filter((k) => p.bag[k] > 0), food = RAW.find((k) => p.bag[k] > 0);
    for (const b of [...this.solid, ...this.around(p.x, p.z, 2)]) {
      if (b.by || b.kind === "grass" || b.foe || Math.abs(b.y - p.y) > 1.1) continue;
      const name = nameOf(b), leave = LEAVE[name];
      if (leave?.sown) {
        const v = near(b.x, b.z, 0.25, 1.15), dry = !b.moist && o("water", b, p.can > 0, p.can > 0 ? "" : "물뿌리개가 비었다");
        if (b.gone > 0) put(v + 0.12, b, [o("plant", b, p.bag.seed > 0, `${ITEMS.seed} 1개`), dry]);
        else if (leave.crop && (b.grown ?? 1) >= 1) put(v, b, [o("harvest", b), o("look", b)]);
        // 물까지 준 것은 볼일이 없으니 뒤로 물린다
        else put(v + (dry ? 0.05 : 1.5), b, [dry, o("look", b)]);
        continue;
      }
      if (b.gone > 0) continue;
      const look = o("look", b);
      if (b.kind === "campfire" || b.kind === "torch") {
        const lit = b.state.burn > 0, v = near(b.x, b.z, b.r, b.kind === "torch" ? 0.9 : 1.4);
        if (b.kind === "torch") put(v, b, [o("lift", b), lit && o("heat", b), look]);
        else put(v, b, [lit && food && o("cook", b, true, ITEMS[food]), lit && o("heat", b), wood.length > 0 && o("stoke", b, true, ITEMS[wood[0]]), look]);
      } else if (b.mat === "tree") put(near(b.x, b.z, b.r, 1.15), b, [o("chop", b), o("shake", b), look]);
      else if (name === "rock") put(near(b.x, b.z, b.r, 1), b, [o("mine", b), look]);
      else if (name === "bush") put(near(b.x, b.z, b.r, 0.8) + 0.2, b, [o("clear", b), look]);
      else if (name === "bin") put(near(b.x, b.z, b.r, 1.1), b, [o("ship", b), look]);
      else if (name === "sign") put(near(b.x, b.z, b.r, 1.1), b, [o("read", b), o("chop", b)]);
      else if (b.fix && b.r < 1) put(near(b.x, b.z, b.r, 0.8) + 0.35, b, [o("shove", b), o("chop", b), look]);
      else if (b.gem || b.kind === "dummy") put(near(b.x, b.z, b.r, 0.9) + 0.2, b, [o("shove", b), look]);
      else if (!b.fixed) {
        const heavy = !canLift(p.strength, b.mass);
        put(near(b.x, b.z, b.r, 0.8), b, [!heavy && o("lift", b, true, `${Math.round(b.mass * 10) / 10}kg`), o("shove", b), b.mat === "stone" && o("mine", b), look]);
      }
    }
    for (const q of this.places) {
      const v = near(q.x, q.z, q.r, q.kind === "door" ? 0.8 : 1);
      if (q.kind === "well") put(v, null, [p.can < CAN && o("fill", null), o("wash", null)], q);
      else {
        const house = this.big.find((b) => nameOf(b) === "house"), gone = !!house && house.gone > 0;
        put(v, house ?? null, [o("sleep", null, !gone, gone ? "집이 타 버렸다" : ""), house && o("look", house)], q);
      }
    }
    if (!this.places.length) for (const q of this.springs) put(near(q.x, q.z, q.r, 1), null, [p.can < CAN && o("fill", null), o("wash", null)]);
    const pool = this.pool(p);
    if (pool) put(0.7, null, pool.liquid === "oil" ? [o("coat", null)] : [p.can < CAN && o("fill", null), o("wash", null)]);
    found.sort((a, b) => a.v - b.v);
    const best = want ? found.find((q) => q.list.some((k) => k.deed === want && k.ok)) ?? found.find((q) => q.list.some((k) => k.deed === want)) : found[0];
    return best ?? { target: null, place: null, list: [o("shove", null)] };
  }
  /** 우물이나 고인 물, 기름에서 그릇을 채울 수 있는가. 채울 액체를 준다. */
  canDraw(p: Player): Liquid | null {
    const b = p.hold >= 0 ? this.bodies[p.hold] : null;
    if (!b?.fill || b.fill.kg > b.cap! - 0.5) return null;
    if (this.springs.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 1)) return "water";
    const q = this.pool(p), l = q && (q.liquid ?? "water");
    return l && (b.fill.kg < 0.5 || b.fill.liquid === l) ? l : null;
  }
  private pool(p: Player): Puddle | undefined {
    return this.puddles.find((q) => !(q.burn! > 0) && !(q.ice! > 0) && q.r > 0.4 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.3);
  }
  private reaping(p: Player) {
    return HARVEST[LEAVE[nameOf(this.bodies[p.task])]?.crop ?? "carrot"]!;
  }
  /** 작물이 손에 들어온다. */
  private gather(p: Player, b: Body): void {
    if (b.gone > 0 || (b.grown ?? 1) < 1) return;
    const crop = LEAVE[nameOf(b)].crop!;
    p.bag[crop]++;
    p.bag.seed += 1 + (this.dice() < 0.4 ? 1 : 0);
    if (HARVEST[crop]!.again) (b.grown = 0.3);
    else this.lose(b, "harvest");
    this.events.push({ type: "work", who: p.id, deed: "harvest", target: b.id });
  }
  private equip(p: Player, i: number): void {
    if (p.tool === i) return;
    (p.tool = i), (p.weapon = TOOLS[i]), (p.combo = 0), (p.blade = p.blades[i]);
    this.events.push({ type: "swap", who: p.id });
  }
  private tryDeed(p: Player): boolean {
    const d = p.later.deed!;
    p.later.deed = null;
    return this.doDeed(p, d);
  }
  private doDeed(p: Player, deed: Deed): boolean {
    const done = (target: number) => (this.events.push({ type: "work", who: p.id, deed, target }), true);
    if (deed === "draw") {
      const from = this.canDraw(p);
      if (!from) return false;
      const b = this.bodies[p.hold], full = KINDS[b.kind].mass + b.cap!;
      // 들 수 있는 만큼만 긷는다
      const want = Math.min(b.cap!, b.cap! - Math.max(0, full - p.strength * 4)), q = this.springs.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < k.r + 1) ? undefined : this.pool(p);
      // 웅덩이에서는 고인 만큼만 떠진다
      const got = q ? Math.min(want - b.fill!.kg, (q.r / POOL) ** 2 * POUR) : want - b.fill!.kg;
      if (q) q.r = POOL * Math.sqrt(Math.max(0, (q.r / POOL) ** 2 - got / POUR));
      this.fillTo(b, b.fill!.kg + got, from);
      return done(b.id);
    }
    if (p.hold >= 0) return false;
    const o = this.offers(p, deed).list.find((q) => q.deed === deed), b = o?.target;
    if (!o) return false;
    if (!o.ok) return this.events.push({ type: "lack", who: p.id, need: o.note }), false;
    if (deed === "chop" || deed === "mine" || deed === "clear") {
      // 알맞은 연장을 꺼내 끝날 때까지 한다. 끝나면 들고 있던 것으로 돌아간다
      p.chore = { target: b!.id, back: p.tool };
      p.doing = deed;
      this.equip(p, deed === "chop" ? 1 : deed === "mine" ? 2 : 3);
      return true;
    }
    if (deed === "shake") {
      p.doing = deed;
      p.yaw = yawOf(b!.x - p.x, b!.z - p.z);
      return true;
    }
    if (deed === "sleep") return this.dawn("sleep"), false;
    if (deed === "ship" || deed === "read") return done(b!.id), false;
    if (deed === "water") {
      p.can--;
      this.drench(b!.x, b!.z, 0.25, "water", p.id);
      b!.moist = true;
    } else if (deed === "fill") p.can = CAN;
    else if (deed === "wash") {
      if (soak(p.state, 6)) this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
      if (soak(p.blade, 3)) this.events.push({ type: "change", what: "blade", id: p.id, change: "hiss" });
    } else if (deed === "coat") {
      p.blade.wet = 0;
      if (p.blade.hot > 0) (p.blade.hot = 0), (p.blade.burn = FLAME_EDGE.keep), this.events.push({ type: "change", what: "blade", id: p.id, change: "ignite" });
      else p.blade.oil = 40;
    } else if (deed === "cook") {
      p.bag[RAW.find((k) => p.bag[k] > 0)!]--;
      p.bag.roast++;
    } else if (deed === "harvest") {
      // 거두는 것은 동작 가운데 손에 들어온다
      (p.doing = deed), (p.task = b!.id), (p.yaw = yawOf(b!.x - p.x, b!.z - p.z));
      return true;
    } else if (deed === "stoke") {
      const k = (Object.keys(FUEL) as Item[]).find((q) => p.bag[q] > 0)!;
      p.bag[k]--;
      if (b!.state.burn > 0) b!.state.burn = Math.min(900, b!.state.burn + FUEL[k]!);
      else b!.fuel = Math.min(900, (b!.fuel ?? 0) + FUEL[k]!);
    } else if (deed === "plant") {
      if (this.crowd(b!, b!.x, b!.z, b!.y)) return this.events.push({ type: "full", who: p.id }), false;
      p.bag.seed--;
      this.restore(b!);
      (b!.grown = 0.1);
      this.clear(p);
      [p.x, p.z] = this.fit(p, p.x, p.z);
    } else return false;
    (p.doing = deed), (p.task = b?.id ?? -1);
    if (b) p.yaw = yawOf(b.x - p.x, b.z - p.z);
    return done(b?.id ?? -1);
  }
  /** 출하 상자에 넣거나 씨앗을 주문한다. 값은 다음 날 아침에 셈한다. */
  private trade(p: Player, t: { sell?: Item; buy?: number }): void {
    if (t.sell && p.bag[t.sell] > 0) (this.shipped[t.sell] = (this.shipped[t.sell] ?? 0) + p.bag[t.sell]), (p.bag[t.sell] = 0);
    if (t.buy && this.money >= SEED_COST * t.buy) (this.money -= SEED_COST * t.buy), (this.ordered += t.buy);
  }
  private pick(p: Player): void {
    const b = this.nearest(p);
    if (!b) return;
    this.pickUp(p, b);
  }
  private pickUp(p: Player, b: Body): void {
    if (!canLift(p.strength, b.mass)) return void this.events.push({ type: "heavy", who: p.id, mass: b.mass, limit: p.strength * 4 });
    this.end(p);
    p.hold = b.id;
    if (b.lying) (b.lying = false), (b.h = KINDS[b.kind].h);
    b.by = p.id;
    b.vx = b.vy = b.vz = 0;
    this.events.push({ type: "lift", who: p.id, target: b.id });
  }
  /** 앞에서부터 둘레를 돌며 빈자리를 찾아 내려놓는다. 놓을 데가 없으면 그대로 든다. */
  private put(p: Player, b: Body): void {
    const far = RULES.radius + b.r + 0.1;
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5, Math.PI]) {
      const [fx, fz] = dirOf(p.yaw + turn), x = p.x + fx * far, z = p.z + fz * far, [sx, sz] = this.walls.settle(x, z, b.r, p.y, b.h);
      if (Math.hypot(sx - x, sz - z) > 0.06 || this.crowd(b, sx, sz, p.y)) continue;
      this.free(p, b);
      (b.x = sx), (b.z = sz), (b.y = p.y + 0.1);
      return void this.events.push({ type: "put", who: p.id, target: b.id });
    }
    this.events.push({ type: "full", who: p.id });
  }
  /** 그 자리에 다른 물건이 있는가. */
  private crowd(b: Body, x: number, z: number, y: number): boolean {
    return this.solid.some((o) => o !== b && o.gone <= 0 && !o.by && o.y < y + b.h && o.y + o.h > y + 0.05 && Math.hypot(o.x - x, o.z - z) < o.r + b.r);
  }
  private free(p: Player, b: Body): void {
    p.hold = -1;
    b.by = 0;
  }
  private carry(p: Player, b: Body): void {
    const [fx, fz] = dirOf(p.yaw), small = b.mass < 3;
    b.x = p.x + (small ? fx * 0.35 + fz * 0.3 : 0);
    b.z = p.z + (small ? fz * 0.35 - fx * 0.3 : 0);
    b.y = p.y + (small ? 0.6 : 1.92);
    // 달리면 넘쳐흐른다. 기름이면 불길이 따라올 자국이 남는다
    const f = b.fill;
    if (f && f.kg > b.cap! * 0.25 && p.speed > 4 && !p.air) {
      f.leak += TICK * 1.3;
      if (f.leak >= 0.8) (f.leak = 0), this.fillTo(b, f.kg - 0.8), this.spill(p.x, p.z, 0.8, f.liquid), this.events.push({ type: "drip", x: p.x, y: b.y, z: p.z, liquid: f.liquid });
    }
  }
  private fling(p: Player, b: Body): void {
    const [fx, fz] = dirOf(p.yaw), { up, high } = THROW, t = flightTime;
    const far = Math.max(0.8, Math.min(throwFar(p.strength, b.mass), p.far));
    this.free(p, b);
    (b.y = p.y + high), ([b.x, b.z] = this.walls.settle(p.x + fx * 0.3, p.z + fz * 0.3, b.r, b.y, b.h));
    (b.vx = (fx * far) / t), (b.vz = (fz * far) / t), (b.vy = up), (b.thrower = p.id), (b.fly = 0.3);
  }

  /** 던지면 지나갈 길. 벽에 막히면 거기서 끝난다. 화면이 겨눌 때 쓴다. */
  preview(p: Player, yaw: number, far: number): { path: [number, number, number][]; blocked: boolean } {
    const b = this.bodies[p.hold], path: [number, number, number][] = [];
    if (!b) return { path, blocked: false };
    const [fx, fz] = dirOf(yaw), v = Math.max(0.8, Math.min(throwFar(p.strength, b.mass), far)) / flightTime;
    let y = p.y + THROW.high, vy = THROW.up, [x, z] = this.walls.settle(p.x + fx * 0.3, p.z + fz * 0.3, b.r, y, b.h);
    for (let n = 0; n < 60; n++) {
      vy -= THROW.gravity * TICK;
      const nx = x + fx * v * TICK, nz = z + fz * v * TICK, [sx, sz] = this.walls.settle(nx, nz, b.r, y, b.h);
      if (Math.hypot(sx - nx, sz - nz) > 1e-3) return path.push([sx, y, sz]), { path, blocked: true };
      (x = nx), (z = nz);
      const floor = this.under(x, z, y, b);
      y += vy * TICK;
      if (y <= floor && vy < 0) return path.push([x, floor, z]), { path, blocked: false };
      path.push([x, y, z]);
    }
    return { path, blocked: false };
  }

  // ------------------------------------------------------------------ 물건의 움직임
  private drift(b: Body): void {
    if (b.gone > 0) return this.back(b);
    if (b.by) return void (pass(b.state, TICK) === "out" && ((b.fuel = 0), this.events.push({ type: "change", what: "body", id: b.id, change: "out" })));
    if (b.still > 0) return void (b.still -= TICK);
    if (b.kind === "dummy") {
      // 용수철처럼 기울었다 돌아온다
      b.wx += (-b.tx * 190 - b.wx * 7) * TICK;
      b.wz += (-b.tz * 190 - b.wz * 7) * TICK;
      b.tx += b.wx * TICK;
      b.tz += b.wz * TICK;
    }
    this.age(b);
    if (b.fixed || b.gone > 0) return;
    b.fly = Math.max(0, b.fly - TICK);
    const ground = this.under(b.x, b.z, b.y, b), v = Math.hypot(b.vx, b.vz);
    if (b.y > ground + 1e-4 || b.vy > 0) b.vy -= RULES.jump.gravity * TICK;
    else if (v > 0) {
      const drag = b.lying && b.rolls ? RULES.roll2 : (b.foe?.soak === "oil" && b.foe.full > 0.3) || this.slippery(b.x, b.z) ? 3 : RULES.drag, k = Math.max(0, v - drag * TICK) / v;
      if (b.lying && v > 0.6) b.face = yawOf(b.vx, b.vz);
      (b.vx *= k), (b.vz *= k);
    }
    if (!b.vx && !b.vz && !b.vy) return;
    const nx = b.x + b.vx * TICK, nz = b.z + b.vz * TICK;
    const [sx, sz] = this.walls.settle(nx, nz, b.r, b.y, b.h), hx = sx - nx, hz = sz - nz, hit = Math.hypot(hx, hz);
    (b.x = sx), (b.z = sz);
    if (hit > 1e-4) {
      // 벽에 부딪혔다: 벽 쪽으로 가던 몫을 튕긴다
      const ux = hx / hit, uz = hz / hit, into = -(b.vx * ux + b.vz * uz);
      if (into > 0) {
        if (into > 1.2 && !b.foe) this.slamInto(b, nx, nz, ux, uz, into);
        (b.vx += ux * into * 1.3), (b.vz += uz * into * 1.3);
        this.crash(b, into);
        if (b.gone > 0) return;
      }
    }
    this.trample(b);
    for (const o of this.solid) {
      if (o === b || o.gone > 0 || o.by || o.y > b.y + b.h || o.y + o.h < b.y + 0.02) continue;
      const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), r = o.r + b.r;
      if (d >= r || d < 1e-6) continue;
      const ux = dx / d, uz = dz / d, into = b.vx * ux + b.vz * uz - (o.vx * ux + o.vz * uz);
      [b.x, b.z] = this.walls.settle(o.x - ux * r, o.z - uz * r, b.r, b.y, b.h);
      if (into <= 0) continue;
      // 덮치던 슬라임이 서로 부딪히면 튕기기만 한다
      // 불타는 것이 날아와 부딪히면 불똥이 옮는다
      if (b.state.burn > 0 && into > 1.2) this.feed(o, 1.3);
      if (o.gone > 0) continue;
      const m = o.fixed ? 1 : o.mass / (o.mass + b.mass), n = impact(Math.hypot(into, b.vy * 0.5), b.mass);
      (b.vx -= ux * into * m * 1.3), (b.vz -= uz * into * m * 1.3);
      if (o.fixed) (o.wx += ux * into * Math.min(1.4, b.mass / 16)), (o.wz += uz * into * Math.min(1.4, b.mass / 16));
      else (o.vx += (ux * into * b.mass * 1.1) / (o.mass + b.mass)), (o.vz += (uz * into * b.mass * 1.1) / (o.mass + b.mass)), (o.thrower = b.thrower), (o.fly = 0.2);
      if (o.foe && !b.foe && into > 1.5) this.stagger(o, 0.5, null);
      if (n > 0 && !(o.foe && b.foe)) {
        const got = Math.max(1, Math.round(n * NATURE[o.mat].guard.blunt));
        o.still = 0.05;
        if (o.gem) {
          this.burst(o, b.thrower);
          this.crash(b, into);
          if (b.gone > 0) return;
          continue;
        }
        if (o.state.ice) this.shatter(o);
        this.events.push({ type: "hit", who: b.thrower, target: o.id, kind: "blunt", precise: false, crit: false, weak: false, amount: got, fire: 0, x: b.x + ux * b.r, y: Math.max(0, b.y - 0.4), z: b.z + uz * b.r, dx: ux, dz: uz });
        this.damage(o, got);
        this.crash(b, into);
        if (b.gone > 0) return;
      }
    }
    // 사람에게 닿으면 멈춘다. 막 던진 사람은 잠깐 빼 준다
    for (const p of this.players) {
      // 위에서 떨어진 것에 머리를 맞는다
      const hx = b.x - p.x, hz = b.z - p.z, hd = Math.hypot(hx, hz);
      if (b.vy < -4 && !b.foe && b.fly <= 0 && hd < b.r + RULES.radius && b.y > p.y + 0.9 && b.y + b.vy * TICK < p.y + RULES.tall) {
        this.wound(p, Math.round(impact(-b.vy, b.mass) * 0.6), b.x + 0.01, b.z);
        (b.vy *= -0.15), (b.vx += (hd > 0.05 ? hx / hd : 1) * 2.4), (b.vz += hd > 0.05 ? (hz / hd) * 2.4 : 0);
        continue;
      }
      if ((p.id === b.thrower && b.fly > 0) || b.y > p.y + RULES.tall || b.y + b.h < p.y + 0.05) continue;
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), r = RULES.radius + b.r, into = d > 1e-6 ? (b.vx * dx + b.vz * dz) / d : 0;
      if (d >= r || into <= 0) continue;
      (b.vx -= (dx / d) * into * 1.2), (b.vz -= (dz / d) * into * 1.2);
      // 던지거나 굴린 것에 맞으면 사람도 다친다
      const n = b.foe ? 0 : Math.round(impact(Math.hypot(into, b.vy * 0.5), b.mass) * 0.6);
      if (n > 2) this.wound(p, n, b.x, b.z);
      if (into > 2) this.events.push({ type: "bump", target: b.id, power: into * 2, x: b.x, y: b.y, z: b.z });
    }
    b.y += b.vy * TICK;
    const floor = this.under(b.x, b.z, b.y - b.vy * TICK, b);
    if (b.y <= floor && b.vy <= 0) {
      const v2 = -b.vy;
      b.y = floor;
      b.vy = v2 > 4 && b.mass < 40 ? v2 * 0.22 : 0;
      if (v2 > 0) (b.vx *= 0.75), (b.vz *= 0.75);
      if (v2 > 3 && b.fill?.kg && !b.rolls) this.spill(b.x, b.z, b.fill.kg, b.fill.liquid), this.fillTo(b, 0);
      // 울타리처럼 좁은 것 위에는 얹히지 않고, 상하게 하며 굴러떨어진다
      if (v2 > 2.5 && floor > 0.3 && !b.foe) {
        const d = Math.hypot(b.vx, b.vz) || 1, ux = b.vx / d, uz = b.vz / d;
        this.slamInto(b, b.x, b.z, -ux, -uz, v2);
        if (this.walls.floor(b.x + ux * b.r, b.z + uz * b.r, b.y) < floor - 0.2) (b.vx = ux * 1.8), (b.vz = uz * 1.8), (b.vy = 1.6);
      }
      if (v2 > 2 && (b.kind === "torch" || b.kind === "pail") && !b.lying) (b.lying = true), (b.h = b.r * 2), (b.face = yawOf(b.vx, b.vz)), (b.vx *= 0.35), (b.vz *= 0.35), (b.vy = 0);
      if (v2 > 3 && b.rolls) this.topple(b, b.vx / (v || 1), b.vz / (v || 1)), (b.vx *= 0.6), (b.vz *= 0.6);
      if (v2 > 1.5) this.crash(b, v2);
    }
  }
  /** 겹친 물건을 떼어 놓는다. 무거운 것은 덜 움직이고, 벽에 막히면 상대가 더 물러난다. */
  private part(): void {
    for (let i = 0; i < this.solid.length; i++) for (let j = i + 1; j < this.solid.length; j++) {
      const a = this.solid[i], b = this.solid[j];
      if (a.gone > 0 || b.gone > 0 || a.by || b.by || (a.fixed && b.fixed) || a.y + a.h <= b.y + 0.05 || b.y + b.h <= a.y + 0.05) continue;
      let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      const r = a.r + b.r;
      if (d >= r - 1e-4) continue;
      if (d < 1e-6) (dx = 1), (dz = 0), (d = 1);
      const gap = r - (dx === 1 && dz === 0 && d === 1 ? 0 : d), k = a.fixed ? 0 : b.fixed ? 1 : b.mass / (a.mass + b.mass);
      const move = (o: Body, m: number) => {
        const x = o.x + (dx / d) * m, z = o.z + (dz / d) * m;
        [o.x, o.z] = this.walls.settle(x, z, o.r, o.y, o.h);
      };
      if (k > 0) move(a, -gap * k);
      if (k < 1) move(b, gap * (1 - k));
    }
    // 사람과 겹쳤으면 물건이 비킨다. 비킬 데가 없으면 다음 순간 사람이 밀려난다
    for (const p of this.players) for (const b of this.solid) {
      if (!this.blocks(b) || b.fixed || (p.id === b.thrower && b.fly > 0) || b.y + b.h <= p.y + 0.26 || b.y > p.y + RULES.tall) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), r = RULES.radius + b.r;
      if (d < r - 0.002 && d > 1e-6) [b.x, b.z] = this.walls.settle(p.x + (dx / d) * r, p.z + (dz / d) * r, b.r, b.y, b.h);
    }
  }
  /** 부딪힌 물건 스스로도 상한다. */
  private crash(b: Body, speed: number): void {
    if (b.foe) return;
    if (speed > 3) this.noise(b.x, b.z);
    const n = impact(speed, b.mass);
    if (speed > 2) this.events.push({ type: "bump", target: b.id, power: Math.min(20, speed * Math.sqrt(b.mass) * 0.35), x: b.x, y: b.y, z: b.z });
    if (n > 0) this.damage(b, n * NATURE[b.mat].guard.blunt);
  }
  private back(b: Body): void {
    if (b.gone > 1e8 || (b.gone -= TICK) > 0) return;
    // 놓인 물건은 처음 자리로 돌아온다. 누가 그 자리에 서 있으면 기다린다
    if (!b.fix && b.kind !== "grass") (b.x = b.homeX), (b.y = b.homeY), (b.z = b.homeZ);
    if (b.kind !== "grass" && (this.players.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < b.r + 0.7) || this.crowd(b, b.x, b.z, b.y))) return void (b.gone = 0.5);
    this.restore(b);
  }
  /** 다시 세운다: 돌아오거나 심었을 때. */
  private restore(b: Body): void {
    for (const q of b.shape ?? []) q.off = false;
    if (b.fix) {
      for (const q of b.fix.blocks) q.off = false;
      if (b.fix.thicket) b.fix.thicket.off = false;
    }
    Object.assign(b, { gone: 0, left: b.hp, vx: 0, vy: 0, vz: 0, state: calm(), fuel: b.fix?.fuel ?? b.fire, lying: false, h: b.kind === "fixture" ? b.h : KINDS[b.kind].h });
    if (b.fire) b.state.burn = b.fire;
    if (b.cap && (b.kind === "water" || b.kind === "oil")) this.fillTo(b, b.cap, b.kind);
    this.busy.delete(b);
    this.events.push({ type: "grow", target: b.id, x: b.x, y: b.y, z: b.z });
  }

  // ------------------------------------------------------------------ 불과 물
  /** 상태가 흐른다. 타는 것은 상하고, 다 타면 재가 된다. */
  private age(b: Body): void {
    if (b.gone > 0) return this.back(b);
    // 불붙은 기름통은 잠깐 끓다가 터진다
    if (b.fill?.liquid === "oil" && b.fill.kg > 1 && b.state.burn > 0 && b.state.burn < 7.4) return this.blast(b);
    const n = NATURE[b.mat], was = b.state.burn > 0;
    if (was && n.hurt && !b.fire) {
      b.ache += n.hurt * TICK;
      if (b.ache >= n.hurt / 2) {
        const got = Math.round(b.ache);
        b.ache = 0;
        this.events.push({ type: "scorch", target: b.id, amount: got });
        // 불에 타 무너진 것은 널빤지가 아니라 재가 된다
        !b.foe && b.left <= got ? this.lose(b, "ash") : this.damage(b, got);
        if (b.gone > 0) return;
      }
    }
    if (pass(b.state, TICK) === "out") n.ash || b.fix || (!b.fire && !b.foe) || b.kind === "torch" ? this.lose(b, "ash") : (b.fuel = b.fire ? 0 : b.fuel), b.gone <= 0 && b.state.burn <= 0 && was && this.events.push({ type: "change", what: "body", id: b.id, change: "out" });
    if ((b.kind === "grass" || b.fix) && b.gone <= 0 && !b.state.burn && !b.state.wet && !b.state.heat && !b.state.oil && !b.state.ice) this.busy.delete(b);
  }
  private feel(p: Player): void {
    const was = p.state.burn > 0;
    for (const b of p.blades) pass(b, b === p.blade && p.act === "heat" ? 0 : TICK);
    if (pass(p.state, TICK) === "out") this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
    p.hurtT += TICK;
    if (was) {
      const got = NATURE.flesh.hurt! * TICK;
      p.health -= got;
      p.hurtT = 0;
      if (this.n % 30 === 0) this.events.push({ type: "hurt", who: p.id, amount: Math.round(NATURE.flesh.hurt! / 2) });
    } else if (p.hurtT > 5) p.health = Math.min(100, p.health + 2 * TICK);
    if (p.health <= 0) {
      this.events.push({ type: "fell", who: p.id });
      // 함께 할 때는 모두 쓰러져야 날이 넘어간다. 지금은 혼자다
      if (this.bed) this.dawn("fell");
      else (p.health = 100), (p.mercy = 3), (p.state = calm());
    }
  }
  private feed(b: Body, t: number): boolean {
    if (b.state.burn <= 0 && this.blazing() >= RULES.fires) return false;
    // 땔감이 다 된 것은 더 넣어야 붙는다
    if (b.fuel === 0) return false;
    if (b.gem) return false;
    if (b.foe?.soak === "water") b.foe.full = Math.max(0, b.foe.full - t * 0.25);
    // 물이 든 통은 속이 식혀 주어 더디게 붙는다
    const c = warm(b.state, b.mat, t / (b.fix?.tough ?? (b.fill?.liquid === "water" && b.fill.kg > b.cap! * 0.3 ? 2 : 1)));
    if (c === "ignite" && b.fuel) b.state.burn = b.fuel;
    if (b.kind === "grass" || b.fix) this.busy.add(b);
    if (c) this.events.push({ type: "change", what: "body", id: b.id, change: c });
    return b.gone > 0;
  }
  private kindle(b: Body): void {
    this.feed(b, (NATURE[b.mat].ignite ?? 0) * (b.fix?.tough ?? 2) + 1e-6);
  }
  private blazing(): number {
    let n = 0;
    for (const b of this.busy) if (b.state.burn > 0) n++;
    return n;
  }
  private spread(dt: number): void {
    const fires: { x: number; y: number; z: number; r: number; far: number; me: unknown; k: number; low?: boolean }[] = [];
    // 들고 있는 불은 손 높이에 떠 있다. 발밑의 풀에는 닿지 않는다
    const lit = (b: Body) => fires.push({ x: b.x, y: b.y + (b.by ? 0.5 : 0), z: b.z, r: b.r + (b.fix?.wide ?? 0), far: b.kind === "grass" || b.mat === "leaf" ? 0.5 : 0.45, me: b, k: b.fix ? 0.85 : b.kind === "grass" ? 0.6 : 1, low: !b.by });
    for (const b of this.solid) if (b.gone <= 0 && b.state.burn > 0) lit(b);
    for (const b of this.busy) if (b.state.burn > 0) lit(b);
    for (const p of this.players) if (p.state.burn > 0) fires.push({ x: p.x, y: p.y, z: p.z, r: 0.25, far: 0.2, me: p, k: 0.8, low: true });
    for (const q of this.puddles) if ((q.burn ?? 0) > 0) fires.push({ x: q.x, y: 0, z: q.z, r: q.r * 0.9, far: 0.4, me: q, k: 1.6, low: true });
    /** 가까울수록 빨리 데워진다. */
    const heat = (gap: number, reach: number) => (gap >= reach ? 0 : gap <= 0 ? 1 : 1 - (0.7 * gap) / reach);
    for (const f of fires) {
      const me = f.me as Body, t = dt * f.k;
      for (const b of this.solid) if (b !== me && b.gone <= 0 && f.y < b.y + b.h + 0.75 && b.y < f.y + (f.r > 1 ? 2 : 1.1)) {
        const k = heat(Math.hypot(b.x - f.x, b.z - f.z) - b.r - f.r, 0.36);
        if (k) this.feed(b, t * k);
      }
      for (const b of this.around(f.x, f.z, f.r > 1 ? 3 : 2)) {
        if (b === me || b.gone > 0 || f.y > b.y + b.h + (b.kind === "grass" ? 0.35 : 0.75) || b.y > f.y + 1.6 || (b.kind === "grass" && !f.low)) continue;
        const k = heat(Math.hypot(b.x - f.x, b.z - f.z) - b.r - f.r, f.far);
        if (k) this.feed(b, (b.kind === "grass" ? dt : t) * k);
      }
      for (const q of this.puddles) if (q.liquid === "oil" && !(q.burn! > 0) && q.r > 0.25 && f.low && f.y < 0.6 && Math.hypot(q.x - f.x, q.z - f.z) < q.r + f.r + 0.05) this.flare(q);
      for (const q of this.puddles) if (q.ice! > 0 && f.low && Math.hypot(q.x - f.x, q.z - f.z) < q.r + f.r + 0.2) q.ice! -= dt * 5;
      for (const p of this.players) {
        // 횃불은 들고 다니라고 만든 것이다. 다른 불타는 것을 들고 있으면 옮는다
        if (me.by === p.id && me.kind !== "torch") {
          const c = warm(p.state, "flesh", dt * 0.35);
          if (c) this.events.push({ type: "change", what: "player", id: p.id, change: c });
          continue;
        }
        if (f.me === p || me.by === p.id || safe(p) || p.y > f.y + 0.6 || f.y > p.y + 1.2) continue;
        const k = heat(Math.hypot(p.x - f.x, p.z - f.z) - (me.fix ? me.r : f.r), 0.26), c = k ? warm(p.state, "flesh", dt * k) : null;
        if (c) this.events.push({ type: "change", what: "player", id: p.id, change: c });
      }
    }
    this.flames = fires.map(({ x, z, r }) => ({ x, z, r }));
    for (const q of this.puddles) {
      if (q.ice! > 0) {
        q.ice! -= dt;
        continue;
      }
      if ((q.burn ?? 0) > 0) {
        if ((q.burn! -= dt) <= 0) q.spring ? (q.r = 0.3) : (q.t = 0);
      } else {
        this.drench(q.x, q.z, q.r, q.liquid);
        if (q.spring && q.r < q.spring) q.r = Math.min(q.spring, q.r + dt * 0.12);
      }
    }
    this.puddles = this.puddles.filter((q) => q.t > 0 && (q.spring || q.r > 0.12));
  }
  /** 둘레를 적시거나 기름을 묻힌다. */
  private drench(x: number, z: number, r: number, liquid: Liquid = "water", but = 0): void {
    const tell = (what: "body" | "player" | "blade", id: number, c: Change) => c && this.events.push({ type: "change", what, id, change: c });
    const wet = (b: Body) => {
      if (liquid === "oil") return b.state.burn > 0 ? void 0 : smear(b.state, 15);
      // 꺼지면 남은 땔감은 그대로다
      const was = b.state.burn, c = soak(b.state, 8);
      if (was > 0 && (b.fix || b.fire)) b.fuel = was;
      tell("body", b.id, c);
    };
    // 물이 닿은 밭은 그날 젖어 있다
    if (liquid === "water") for (const b of this.around(x, z, 2)) if (LEAVE[nameOf(b)]?.sown && Math.hypot(b.x - x, b.z - z) < r + 0.3) b.moist = true;
    for (const b of this.solid) if (b.gone <= 0 && !b.by && b.y < 0.5 && Math.hypot(b.x - x, b.z - z) < r + b.r * 0.5) wet(b);
    for (const b of this.around(x, z, 2)) if (b.gone <= 0 && Math.hypot(b.x - x, b.z - z) < r + (b.fix ? b.r * 0.7 : 0)) wet(b), this.busy.add(b);
    for (const p of this.players) if (p.id !== but && p.y < 0.4 && Math.hypot(p.x - x, p.z - z) < r) {
      if (liquid === "oil") p.state.burn > 0 || smear(p.state, 10);
      else tell("player", p.id, soak(p.state, 6)), tell("blade", p.id, soak(p.blade, 3));
    }
  }

  // ------------------------------------------------------------------ 슬라임
  /** 지역에 정해진 수만큼 몹을 채운다. */
  private stock(q: Zone & { t: number }): void {
    if ((q.t -= TICK) > 0) return;
    q.t = q.every;
    const n = this.zones.indexOf(q);
    if (this.solid.filter((b) => b.foe?.zone === n && b.gone <= 0).length >= q.max + (this.dark ? 2 : 0)) return;
    for (let k = 0; k < 12; k++) {
      const x = q.x0 + 1 + this.dice() * (q.x1 - q.x0 - 2), z = q.z0 + 1 + this.dice() * (q.z1 - q.z0 - 2), [sx, sz] = this.walls.settle(x, z, 0.6, 0, 0.9);
      if (Math.hypot(sx - x, sz - z) > 0.01 || this.players.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
      // 쓰러진 자리를 다시 쓴다
      const old = this.solid.find((b) => b.foe && b.gone > 0), b = old ?? this.add(q.foe, x, z);
      if (this.crowd(b, x, z, 0)) continue;
      Object.assign(b, { gone: 0, hp: KINDS.slime.hp, left: KINDS.slime.hp, x, y: 0, z, vx: 0, vy: 0, vz: 0, state: calm() });
      b.foe = { mood: "idle", t: 0, wait: 0.6 + this.dice(), yaw: this.dice() * 6.28, prey: 0, tx: x, tz: z, cx: 0, cz: 0, zone: n, cool: 1.5, jolt: 0, soak: null, full: 0, alert: 0 };
      this.events.push({ type: "spawn", target: b.id });
      q.t = 0.3;
      return;
    }
  }
  /** 소리가 나면 가까운 몹이 돌아본다. */
  private noise(x: number, z: number): void {
    for (const b of this.solid) if (b.foe && b.gone <= 0 && Math.hypot(b.x - x, b.z - z) < 8) {
      b.foe.alert = 4;
      if (b.foe.mood === "idle" && !b.foe.prey) (b.foe.yaw = yawOf(x - b.x, z - b.z)), (b.foe.wait = Math.min(b.foe.wait, b.foe.t + 0.5));
    }
  }
  /** 액체를 빨아들인다. 다른 것을 머금고 있으면 먼저 그것을 밀어낸다. */
  private drink(b: Body, f: Foe, liquid: Liquid, k: number): void {
    if (f.soak && f.soak !== liquid && f.full > 0) {
      f.full = Math.max(0, f.full - k);
      if (f.full > 0) return;
    }
    if (f.soak !== liquid || f.full < 0.05) this.events.push({ type: "drink", target: b.id, liquid });
    f.soak = liquid;
    f.full = Math.min(1, f.full + k);
    const life = KINDS.slime.hp + LIQUIDS[liquid].into.life * f.full;
    b.left = Math.min(life, b.left + Math.max(0, life - b.hp) + (liquid === "water" ? k * 12 : 0));
    b.hp = life;
  }
  private scorching(x: number, z: number, m: number): boolean {
    return this.flames.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + m);
  }
  private mind(b: Body, f: Foe): void {
    const into = f.soak && f.full > 0 ? LIQUIDS[f.soak].into : null, glide = !!into?.glide && f.full > 0.3, burning = b.state.burn > 0;
    if (into) {
      // 불타는 기름은 빨리 닳는다. 물은 불을 막는다
      f.full = Math.max(0, f.full - TICK * (burning && f.soak === "oil" ? 0.22 : 1 / into.keep));
      const life = KINDS.slime.hp + into.life * f.full;
      (b.hp = life), (b.left = Math.min(b.left, life));
      if (f.soak === "water" && f.full > 0.1 && !burning) b.state.wet = Math.max(b.state.wet, 1);
      if (f.soak === "oil" && !burning) b.state.oil = 1;
      if (f.full <= 0) f.soak = null;
    }
    f.alert = Math.max(0, f.alert - TICK);
    if (b.state.ice) return;
    // 코어는 몸속을 떠돈다. 퍼져 있을 때는 가운데에 떠올라 멈춘다
    const s = this.n * TICK, calmly = f.mood === "splat" || f.mood === "stun", wx = calmly ? 0 : Math.sin(s * 1.9 + b.id) * 0.2, wz = calmly ? 0 : Math.cos(s * 1.4 + b.id * 2) * 0.2;
    (f.cx += (wx - f.cx) * 0.12), (f.cz += (wz - f.cz) * 0.12);
    f.jolt = Math.max(0, f.jolt - TICK * 3);
    if (b.still > 0) return;
    f.t += TICK;
    f.cool -= TICK;
    const q = this.zones[f.zone], inside = (x: number, z: number, m = 0) => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m;
    let prey: Player | null = null, near = f.alert > 0 ? 11 : 7.5;
    for (const p of this.players) {
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d < near && inside(p.x, p.z, 1.2)) (near = d), (prey = p);
    }
    f.prey = prey?.id ?? 0;
    const go = (m: Mood, wait = 0) => ((f.mood = m), (f.t = 0), (f.wait = wait));
    // 고인 액체에 닿으면 빨아들인다. 웅덩이는 그만큼 줄어든다
    let pool: Puddle | null = null, dry = 7;
    for (const k of this.puddles) {
      const d = Math.hypot(k.x - b.x, k.z - b.z), l = k.liquid ?? "water";
      if (k.burn! > 0 || k.ice! > 0 || k.r < 0.3) continue;
      if (d < k.r + b.r * 0.4 && b.y < 0.2 && f.mood !== "leap" && (f.soak !== l || f.full < 1) && !burning) {
        this.drink(b, f, l, TICK * 0.4);
        k.r = POOL * Math.sqrt(Math.max(0, (k.r / POOL) ** 2 - TICK * 0.12));
      }
      if (d < dry && inside(k.x, k.z) && (burning ? l === "water" : f.full < 0.35)) (dry = d), (pool = k);
    }
    const landed = b.vy <= 0 && b.y <= this.under(b.x, b.z, b.y, b) + 1e-3;
    if (f.mood === "idle") {
      if (prey) f.yaw += turnTo(f.yaw, yawOf(prey.x - b.x, prey.z - b.z)) * 0.08;
      if (f.t < f.wait && !burning) return;
      const wary = glide ? 1.25 : 0.9;
      if (prey && near < 3.4 && f.cool <= 0 && !burning && !(pool && dry < 1.5) && !this.scorching(prey.x, prey.z, wary - 0.5) && !this.scorching((prey.x + b.x) / 2, (prey.z + b.z) / 2, wary - 0.4)) (f.tx = prey.x), (f.tz = prey.z), go("crouch", 0.62), this.events.push({ type: "crouch", target: b.id });
      else {
        const goal = pool as Puddle | null, home = goal && dry > goal.r * 0.5 && (burning || !prey || dry < near) ? yawOf(goal.x - b.x, goal.z - b.z) : null;
        let a = home ?? (burning ? this.dice() * 6.28 : prey ? yawOf(prey.x - b.x, prey.z - b.z) + (near < 2.2 ? 2.2 : (this.dice() - 0.5) * 0.7) : this.dice() * 6.28);
        // 불을 꺼린다: 뛰어내릴 자리나 가는 길이 뜨거우면 옆으로 돌린다
        for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
          const [ax, az] = dirOf(a + turn);
          if (this.scorching(b.x + ax * 1.5, b.z + az * 1.5, wary) || this.scorching(b.x + ax * 0.8, b.z + az * 0.8, wary)) continue;
          a += turn;
          break;
        }
        f.yaw = a;
        go("ready", burning ? 0.06 : glide ? 0.12 : 0.2);
      }
    } else if (f.mood === "ready" && f.t >= f.wait) {
      let [dx, dz] = dirOf(f.yaw);
      // 지역 밖으로는 나가지 않는다
      if (!inside(b.x + dx * 1.4, b.z + dz * 1.4)) (dx = (q.x0 + q.x1) / 2 - b.x), (dz = (q.z0 + q.z1) / 2 - b.z), (f.yaw = yawOf(dx, dz)), ([dx, dz] = dirOf(f.yaw));
      const v = (burning ? 4.6 : prey ? 3.6 : 2.4) * (into?.pace ?? 1);
      // 기름진 것은 낮게 미끄러져 간다
      (b.vx = dx * v), (b.vz = dz * v), (b.vy = glide ? 1.8 : 4.9), (b.fly = 0), (b.thrower = 0);
      go("hop");
      this.events.push({ type: "hop", target: b.id });
    } else if (f.mood === "hop" && f.t > 0.1 && landed) (b.vx *= glide ? 0.9 : 0.2), (b.vz *= glide ? 0.9 : 0.2), go("idle", glide ? 0.35 : prey ? 0.25 + this.dice() * 0.3 : 1 + this.dice() * 2);
    else if (f.mood === "crouch") {
      // 웅크린 처음에만 따라 겨눈다. 끝에는 자리가 굳어 피할 틈이 있다
      if (prey && f.t < 0.34) (f.tx = Math.max(q.x0, Math.min(q.x1, prey.x))), (f.tz = Math.max(q.z0, Math.min(q.z1, prey.z)));
      f.yaw = yawOf(f.tx - b.x, f.tz - b.z);
      if (f.t < f.wait) return;
      const up = 7.6, air = (up * 2) / RULES.jump.gravity, d = Math.hypot(f.tx - b.x, f.tz - b.z) || 1, v = Math.min(d, 4) / air;
      (b.vx = ((f.tx - b.x) / d) * v), (b.vz = ((f.tz - b.z) / d) * v), (b.vy = up), (b.fly = 0), (b.thrower = 0);
      go("leap");
      this.events.push({ type: "leap", target: b.id });
    } else if (f.mood === "leap" && f.t > 0.15 && landed) {
      b.vx = b.vz = b.vy = 0;
      go("splat", 1.05);
      f.cool = 1.6 + this.dice();
      this.events.push({ type: "splat", target: b.id });
      for (const p of this.players) if (Math.hypot(p.x - b.x, p.z - b.z) < this.splash(b) && p.y < 0.75) this.wound(p, 14, b.x, b.z);
    } else if ((f.mood === "splat" || f.mood === "stun") && f.t >= f.wait) go("idle", 0.25);
  }
  /** 덮쳤을 때 퍼지는 넓이. */
  splash(b: Body): number {
    const f = b.foe!;
    return 1.05 + (f.soak ? LIQUIDS[f.soak].into.wide * f.full : 0);
  }
  private stagger(b: Body, t: number, by: Player | null): void {
    const f = b.foe!;
    f.jolt = 1;
    // 맞으면 때린 쪽을 돌아본다
    if (by && f.mood === "idle") f.wait = Math.min(f.wait, f.t + 0.3);
    if (t <= 0 || (f.mood === "splat" && f.wait - f.t > t)) return;
    (f.mood = f.mood === "splat" ? "splat" : "stun"), (f.t = 0), (f.wait = t);
  }
  private slay(b: Body): void {
    if (b.gone > 0) return;
    this.events.push({ type: "slain", target: b.id });
    b.gone = 1e9;
    b.state = calm();
    const n = b.foe!.zone;
    this.zones[n].t = Math.max(this.zones[n].t, this.zones[n].every);
    for (const kind of ["gel", "gel", "core"] as const) this.drop(kind, b.x, b.z);
    // 머금었던 것을 쏟는다
    const f = b.foe!;
    if (f.soak && f.full > 0.2) this.spill(b.x, b.z, 9 * f.full, f.soak);
    (f.soak = null), (f.full = 0), (b.hp = KINDS.slime.hp);
  }
  /** 떨어진 것은 튀었다가, 가까이 가면 끌려온다. */
  private scoop(): void {
    for (const l of this.loot) {
      l.t += TICK;
      if (l.y > 0 || l.vy > 0) {
        l.vy -= RULES.jump.gravity * 0.7 * TICK;
        [l.x, l.z] = this.walls.settle(l.x + l.vx * TICK, l.z + l.vz * TICK, 0.15, 0, 0.4);
        if ((l.y += l.vy * TICK) < 0) (l.y = 0), (l.vy = l.vy < -2 ? -l.vy * 0.35 : 0), (l.vx *= 0.5), (l.vz *= 0.5);
      }
      if (l.t < 0.6) continue;
      for (const p of this.players) {
        const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz);
        if (d < 1.5 && d > 0.3) (l.x += (dx / d) * 6 * TICK), (l.z += (dz / d) * 6 * TICK);
        if (d <= 0.4 && l.t < 1e8) (l.t = 1e9), p.bag[l.kind]++, this.events.push({ type: "got", who: p.id, loot: l.kind });
      }
    }
    if (this.loot.some((l) => l.t > 90)) this.loot = this.loot.filter((l) => l.t <= 90);
  }
}
/** 지금 구르며 피하고 있는가. */
export const safe = (p: Player): boolean => p.act === "roll" && p.t >= RULES.roll.safe[0] && p.t < RULES.roll.safe[1];
