// 게임의 계산. 화면, 시계, 난수를 쓰지 않는다. 같은 입력이면 언제나 같은 결과가 나온다.
// 나중에 방장의 기기가 이것을 돌리고 결과만 나눈다.
import { callings, perk, type Self, settleSelf } from "./calling";
import { growth, maxHealth, maxStamina, plain, type Stats } from "./growth";
import { calm, type Matter, warm } from "./matter";
import { type Block, Walls } from "./shape";
import { type Bag, type Crop, emptyBag, type Item } from "./items";
import { JOBS, timing } from "./jobs";
import { CAN, DAY, FALL, FLAME_EDGE, type Liquid } from "./stuff";
import { farm } from "./farm";
import { away, flung, level, type Body, dirOf, type Falling, type Stream, type Swing, type Fixture, type Happening, IDLE, type Input, type Kind, KINDS, type Loot, nameOf, type Night, type Place, type Player, type Puddle, RULES, type Save, spine, type Thicket, TICK, turnTo, yawOf, type Zone, fold } from "./types";
import { LONGSWORD, owns, TOOLS } from "./weapons";
import type { Wood } from "./woods";
import { type Pond, WADE } from "./pond";
import { type Hole, season, type Sort, SWIM, type Weather } from "./season";
import { type Film, soaking } from "./soak";
import { channel } from "./channel";
import { manure } from "./manure";
import { climate } from "./climate";
import { combat } from "./combat";
import { elements } from "./elements";
import { liquid } from "./liquid";
import { objects } from "./objects";
import { type ArtId, artAt, arts, freshSets } from "./arts";
import { MANA, maxMana, spells, type Bolt, type Field } from "./spells";
import { archery, type Arrow, BOW, guards } from "./archery";
import { kinOf, POWERS, powers } from "./species";
import { slime } from "./slime";
import { beast } from "./beast";
import { creatures } from "./creatures";
import { route } from "./route";
import { aloft, fowl } from "./fowl";
import { brawl } from "./brawl";
import { market } from "./market";
import { mason } from "./mason";
import { raid } from "./raid";
import { type Gap, type Guest, type Track, visits } from "./visits";
import { chest } from "./chest";
import { craft, RECIPES } from "./craft";
import { hoist, STANDS } from "./hoist";
import { sync } from "./sync";
import { shed } from "./shed";
import { folk, type Resident, type Walker } from "./folk";
import { poultry } from "./poultry";
import { type Herd, owned, stock } from "./stock";
import { furnish, type Home, type Piece } from "./furnish";
import { BRISK, type Floor, tiles } from "./tiles";
import { work } from "./work";
export * from "./types";

/** 갈래마다의 함수를 한 몸으로 모은다. 새 갈래는 파일을 하나 만들어 여기에 더한다. */
const SYSTEMS = { ...folk, ...stock, ...poultry, ...shed, ...furnish, ...archery, ...arts, ...channel, ...chest, ...climate, ...combat, ...craft, ...growth, ...elements, ...farm, ...hoist, ...liquid, ...manure, ...objects, ...season, ...creatures, ...slime, ...beast, ...route, ...fowl, ...raid, ...brawl, ...market, ...mason, ...visits, ...soaking, ...spells, ...callings, ...powers, ...sync, ...tiles, ...work };
type Systems = typeof SYSTEMS;
// eslint-disable-next-line
export interface World extends Systems {}
export class World {
  players: Player[] = [];
  /** 이 화면의 주인. 계산에는 쓰지 않는다. */
  self = 1;
  bodies: Body[] = [];
  puddles: Puddle[] = [];
  /** 쏟아지고 있는 줄기. */
  /** 물건 위에 얹힌 물. */
  films: Film[] = [];
  streams: Stream[] = [];
  events: Happening[] = [];
  loot: Loot[] = [];
  /** 손님마다 나갈 때 남아 있던 시작 화살. */
  quiver: Record<string, number> = {};
  /** 날아가거나 박혀 있는 화살. */
  arrows: Arrow[] = [];
  /** 날아가는 주문과, 자리에 남은 주문. */
  bolts: Bolt[] = []; fields: Field[] = [];
  zones: (Zone & { t: number })[] = [];
  /** 며칠째인가, 지금 몇 분인가, 가진 돈, 출하 상자에 든 것. ordered는 상자로 씨앗을 주문하던 때(75판 앞)의 저장에 남은 것이고, 다음 아침에 온다. */
  day = 1; clock = DAY.from; money = 300;
  shipped: Partial<Bag> = {}; ordered: Partial<Bag> = {};
  /** 출하 상자에 넣은 것 가운데 쓰던 것. 도로 꺼내면 그대로 돌려준다. */
  shelved: Player["worn"] = {};
  /** 넘을 수 없는 둘레 (동쪽과 남쪽의 돌담)와, 둘레가 없던 저장의 붙박이 차례를 옮기는 표. */
  edge: { x1: number; z1: number } | null = null; moved: number[] = [];
  /** 도감: 작물마다 거둔 수. 농장의 것이라 함께하는 사람과 같이 채운다. */
  book: Partial<Record<Crop, number>> = {};
  /** 누가 무엇을 주문했는가. 돈은 함께 쓰지만 온 것은 주문한 사람이 받는다. */
  orders: [number, Item][] = [];
  /** 일군 밭. tillable은 일굴 수 있는 땅인지 알려 준다 (지도가 정한다). */
  plots: Body[] = [];
  tillable: (x: number, z: number) => boolean;
  /** 지도의 이름, 처음 가방에 든 것, 연못. */
  map = "yard"; kit: Partial<Bag> | null = null; pond: Pond | null = null;
  /** 계절이 있는 땅인가, 날씨를 정하는 수, 시험하려고 정해 둔 날씨. */
  seasons = false; luck = 1; forced: Sort | null = null;
  sky: { day: number; luck: number; w: Weather } | null = null;
  /** 연못의 얼음(0..1)과 구멍, 쌓인 눈(0..1), 지금 내리는 비(0..1). */
  ice = 0; holes: Hole[] = []; snow = 0; pouring = 0; /** 비가 그친 뒤 땅에 박힌 것들이 마를 때까지 (초). */ damp = 0;
  thunder = 8; gust = 4; parched = 0;
  wide: number; deep: number;
  /** 시간이 흐르는가 (시험할 때 멈춘다). */
  flowing = true;
  places: Place[] = [];
  bed: { x: number; z: number } | null = null;
  seed = 7;
  /** 모든 지역을 합친 땅의 끝. wide와 deep은 농장만의 넓이다. */
  span: [number, number] = [0, 0];
  drops = 0;
  walls: Walls;
  thick = new Map<number, Thicket[]>();
  n = 0;
  wells = 0;
  /** 물을 긷는 곳. */
  springs: { x: number; z: number; r: number; name?: string }[] = [];
  falls: Falling[] = [];
  /** 막 누가 나갔다. */
  parted = false;
  /** 방금 타고 있던 자리. 슬라임이 피한다. */
  /** 타고 있는 자리. id는 타는 몸의 번호다. */
  flames: { x: number; z: number; r: number; id?: number }[] = [];
  /** 이 순간에 길을 찾은 수. */
  sought = { n: 0, k: 0 };
  /** 담의 틈과, 곧 올 야생동물. 온 날과 피해를 입은 날, 남은 흔적 (visits.ts). */
  gaps: Gap[] = [];
  /** 돌로 고친 틈의 튼튼함 (mason.ts). */
  mended: number[] = [];
  visit: { kind: Guest; t: number; gap: number } | null = null;
  called = 0; spoiled = -9;
  tracks: Track[] = [];
  /** 한 칸보다 큰 붙박이 (집). 칸으로 찾지 않고 늘 본다. */
  big: Body[] = [];
  /** 풀은 많고 움직이지 않으므로 칸마다 나눠 담는다. */
  lawn = new Map<number, Body[]>();
  /** 칸에 맞춰 지은 것들 (없어진 것도 남아 있다가 도로 쓰인다)과, 깐 길. */
  tiles: Body[] = []; floors: Record<string, Floor> = {}; floorsN = 0;
  /** 풀이 아닌 것. */
  solid: Body[] = [];
  /** 시간이 흐르면 달라지는 풀 (타거나, 젖었거나, 다시 자라는). */
  busy = new Set<Body>();

  /** 집 안의 가구와, 바뀐 횟수, 막는 모양, 가구가 아닌 할 일의 자리 (furnish.ts). */
  home: Home | null = null; pieces: Piece[] = []; piecesN = 0; wares: Block[] = []; fixed0: Place[] = [];
  /** 지붕 밑인가 (집과 가게 안). 비와 바람과 추위가 들지 않는다. */
  roofed: (x: number) => boolean = () => false;
  /** 집 앞마당. 갈 수 없는 데 있던 것을 옮겨 둔다. */
  yard: { x: number; z: number } | null = null;
  /** 농장에 지은 건물 (shed.ts). */
  sheds: Body[] = [];
  /** 사서 내일 아침에 올 닭. */
  comers: { coat: number; male: boolean; kind?: Herd }[] = [];
  /** 저절로 닫히는 문. 사람이 다가오면 열리고, 사람이나 동물이 자리에 있는 동안 열려 있다. 저장하지 않지만 함께하기에서는 옮겨 적는다. */
  swings: Swing[] = [];
  /** 마을 사람: 바뀌지 않는 것과 지금 있는 자리 (folk.ts). 저장하지 않는다. */
  crew: Resident[] = [];
  folks: Walker[] = [];
  constructor(map: { home?: Home; roofed?: (x: number) => boolean; /** 다른 지역까지 합친 넓이. w와 h는 농장의 것이다. */ span?: [number, number]; gaps?: Gap[]; edge?: { x1: number; z1: number } | null; moved?: number[]; seasons?: boolean; id?: string; kit?: Partial<Bag>; pond?: Pond | null; w: number; h: number; high: (x: number, z: number) => boolean; blocks: Block[]; thickets?: Thicket[]; swings?: Swing[]; folks?: Resident[]; zones?: Zone[]; tillable?: (x: number, z: number) => boolean; places?: Place[]; wells?: { x: number; z: number; r: number }[]; springs?: { x: number; z: number; r: number; y?: number; liquid: Liquid }[] }) {
    this.tillable = map.tillable ?? (() => true);
    (this.map = map.id ?? "yard"), (this.kit = map.kit ?? null), (this.pond = map.pond ?? null), (this.seasons = !!map.seasons), (this.wide = map.w), (this.deep = map.h), (this.span = map.span ?? [map.w, map.h]);
    this.places = this.fixed0 = map.places ?? [];
    this.springs = [...(map.wells ?? []), ...this.places.filter((q) => q.kind === "well")];
    const door = this.places.find((q) => q.kind === "door");
    if (door) this.bed = { x: door.x, z: door.z + 0.7 };
    if (map.roofed) this.roofed = map.roofed;
    // 침대가 집 안에 있으면 앞마당은 집의 문 앞이다
    const out = map.home && this.places.find((q) => q.way === "out" && Math.abs(q.x - map.home!.door) < 1)?.to;
    this.yard = out ? { x: out[0], z: out[1] } : this.bed;
    for (const q of map.springs ?? []) this.puddles.push({ id: ++this.wells, ...q, t: 1e9, spring: q.r });
    for (const q of this.pond?.rounds ?? []) this.puddles.push({ id: ++this.wells, x: q.x, z: q.z, r: q.r, liquid: "water", t: 1e9, spring: q.r, pond: true });
    this.zones = (map.zones ?? []).map((q) => ({ ...q, t: q.kept ? 0 : 0.5 }));
    this.walls = new Walls(map.blocks, ...this.span, map.high, !!map.edge);
    this.swings = map.swings ?? [];
    if (map.folks) this.settleIn(map.folks);
    if (map.home) (this.home = map.home), (this.pieces = map.home.start.map((q) => ({ ...q }))), this.refurnish();
    (this.gaps = map.gaps ?? []), (this.edge = map.edge ?? null), (this.moved = map.moved ?? []);
    for (const t of map.thickets ?? []) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (Math.floor(t.z) + j) * 1000 + Math.floor(t.x) + i;
      this.thick.set(k, [...(this.thick.get(k) ?? []), t]);
    }
  }
  join(id: number, x: number, z: number, stats: Stats = plain()): Player {
    const p: Player = {
      id, x, y: 0, z, vy: 0, air: false, airV: 0, yaw: Math.PI, speed: 0, gx: 0, gz: 0, ledge: 0, mercy: 0, act: "none", t: 0, blow: 0, move: null, weapon: LONGSWORD, stats, skills: { farm: 0, gather: 0, fight: 0 }, points: 0, sets: freshSets(), taught: [], still: 0,
      health: 100, hurtT: 0, stamina: RULES.stamina, rest: 0, tired: 0, combo: 0, comboT: 0, pick: 0, airCombo: 0,
      want: { use: 0, roll: 0, jump: 0, shove: 0, grab: 0, skill: 0, power: 0 }, dx: 0, dz: 0, struck: [], hold: -1, far: 0, brush: 1, feels: 17, cold: 0, snug: 0, numb: false, sweat: false, state: calm(), blade: calm(), blades: [], bag: { ...emptyBag(), ...this.startKit() }, worn: {}, tool: 0, pouring: false, later: { deed: null, item: null, mark: null, at: null, swap: 0, t: 0 }, grip: null, mark: null, job: null, can: CAN, chore: null,
    };
    (p.health = maxHealth(p)), (p.stamina = maxStamina(p)), (p.mana = maxMana(p));
    p.blades = [p.blade, ...TOOLS.slice(1).map(calm)];
    this.players.push(p);
    return p;
  }
  /** 처음에 가방에 든 것. */
  startKit(): Partial<Bag> {
    return this.kit ?? { seedCarrot: 5, seedTomato: 1, seedCabbage: 2, flint: 1 };
  }
  /** 들어온 사람에게 직업과 출신, 능력치를 준다. 남의 농장에 들어올 때는 짐을 받지 않는다. */
  welcome(p: Player, self: Self, stats: Stats, name = ""): void {
    (p.guest = true), Object.assign(p.bag, emptyBag());
    settleSelf(p, self, stats, false), this.outfit(p, false);
    if (name) (p.tag = `${name}/${p.calling}`), p.tag in this.quiver && (p.bag.arrow = Math.min(p.bag.arrow, this.quiver[p.tag]));
    (p.mana = maxMana(p)), (p.health = maxHealth(p)), (p.stamina = maxStamina(p));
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
  *around(x: number, z: number, n: number): Generator<Body> {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) for (const b of this.lawn.get((cz + j) * 1000 + cx + i) ?? []) if (b.r <= 1) yield b;
    yield* this.big;
  }
  get me(): Player {
    return this.players.find((p) => p.id === this.self) ?? this.players[0];
  }
  /** 밤인가. */
  get dark(): boolean {
    return this.clock > 1200;
  }
  dice(): number {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }

  tick(inputs: Map<number, Input>): void {
    this.events = [];
    this.n++;
    if (this.parted) (this.parted = false), this.gather0();
    if (this.flowing) {
      const was = this.clock;
      this.clock += TICK * DAY.pace;
      if (was < DAY.to - 60 && this.clock >= DAY.to - 60) this.events.push({ type: "late" });
      if (this.clock >= DAY.to) this.dawn("late");
    }
    for (const s of this.swings) this.sway(s);
    for (const p of this.players) this.step(p, inputs.get(p.id) ?? IDLE);
    if (this.crew.length) this.strollAll();
    // 목장의 가축은 가까이에 사람이 없으면 쉰다. 2초에 한 번만 제자리에 있는지 본다
    const idle = (b: Body) => !!b.life?.kept && !owned(b.life) && b.state.burn <= 0 && (this.n + b.id) % 120 !== 0 && !this.players.some((p) => Math.abs(p.x - b.x) < 45);
    for (const b of this.solid) if (!idle(b)) b.life && b.gone <= 0 && (b.by ? this.wriggle(b, b.life) : this.mind(b, b.life)), aloft(b) ? this.hang(b) : b.life?.hen?.seat ? ((b.still = Math.max(0, b.still - TICK)), this.age(b)) : this.drift(b);
    for (const q of this.zones) this.stock(q);
    this.volley();
    if (this.bolts.length) this.bolting();
    if (this.fields.length) this.lingering();
    this.scoop();
    if (this.n % 30 === 0) this.greet();
    for (const f of this.falls) if ((f.t -= TICK) <= 0) f.lying ? this.logs(f) : (this.timber(f), (f.lying = true), (f.t = FALL.lie));
    this.falls = this.falls.filter((f) => f.t > 0);
    this.part();
    for (const b of this.busy) this.age(b);
    for (const p of this.players) this.feel(p);
    this.stream();
    this.runoff();
    this.flow();
    if (this.tiles.length) this.channels();
    if (this.sheds.length && this.n % 15 === 7) this.barnWater();
    // 물은 때가 되면 사라지는 것이 아니라 조금씩 줄어든다 (dry). 기름은 마르지 않고 오래 뒤에 스민다
    if (this.n % 30 === 0) this.dry(TICK * 30);
    this.puddles = this.puddles.filter((q) => (q.liquid !== "oil" ? q.t : (q.t -= TICK)) > 0);
    // 불과 물은 1초에 열 번 번진다
    if (this.n % 6 === 0) this.skies(TICK * 6), this.spread(TICK * 6);
    for (const p of this.players) this.skate(p);
  }

  /** 저절로 닫히는 문: 다가선 사람이 있으면 열리고, 문 자리에 아무도 없으면 닫힌다. */
  sway(s: Swing): void {
    const by = (o: { x: number; z: number; y: number }, r: number) => o.y < 1 && Math.hypot(Math.max(0, Math.abs(o.x - s.x) - 0.8), o.z - s.z) < r;
    const who = this.players.find((p) => !p.bed && by(p, 1));
    if (who && !s.open) s.out = who.z > s.z ? -1 : 1;
    s.open = !!who || (s.open && this.solid.some((b) => b.gone <= 0 && !b.by && by(b, b.r + 0.2)));
    s.block.off = s.open;
  }
  /** 가만히 있어도 흐르는 것: 마나, 보호, 방패의 불. */
  tide(p: Player): void {
    p.mana = Math.min(maxMana(p), (p.mana ?? 0) + MANA.flow * perk(p, "mana") * TICK);
    if (p.ward) p.ward = Math.max(0, p.ward - TICK);
    if (p.blaze) this.smolder(p);
  }

  // ------------------------------------------------------------------ 사람
  step(p: Player, i: Input): void {
    if (p.down) {
      if (p.sit) ([p.x, p.z] = p.sit.back), (p.sit = null);
      p.speed = 0;
      // 뛰다가 쓰러졌으면 땅까지 떨어진다
      const floor = this.under(p.x, p.z, p.y);
      if (p.y > floor + 1e-4) (p.vy = Math.min(0, p.vy) - RULES.jump.gravity * TICK), (p.y = Math.max(floor, p.y + p.vy * TICK));
      else (p.vy = 0), (p.air = false);
      return;
    }
    // 자리에서 일어난다
    if (p.bed && (Math.hypot(i.mx, i.mz) > 0.3 || i.use || i.roll || i.jump || i.grab || i.shove || i.skill >= 0 || i.power || (i.deed && i.deed !== "sleep"))) p.bed = false;
    if (p.sit && this.seated(p, i)) return;
    // 누른 것은 멈춘 동안에도 기억한다
    p.grip = i.item;
    if (i.grab) p.mark = i.mark;
    for (const k of ["use", "roll", "jump", "shove", "grab"] as const) p.want[k] = i[k] ? RULES.buffer : Math.max(0, p.want[k] - TICK);
    p.want.power = i.power ? RULES.buffer : Math.max(0, p.want.power - TICK);
    p.want.skill = i.skill >= 0 ? ((p.pick = i.skill), RULES.buffer) : Math.max(0, p.want.skill - TICK);
    if (i.deed || i.swap) p.later = { deed: i.deed, item: i.item, mark: i.mark, at: i.at, to: i.to, turn: i.turn, swap: i.swap, t: RULES.buffer + 0.2 };
    else if ((p.later.t -= TICK) <= 0) (p.later.deed = null), (p.later.swap = 0);
    // 창에서 시킨 것은 타격으로 멈춘 순간에도 듣는다
    if (i.trade) this.trade(p, i.trade);
    if (i.raise) this.raise1(p, i.raise);
    if (i.fit) this.fitArt(p, i.fit);
    if (i.craft && p.hold >= 0) this.events.push({ type: "lack", who: p.id, need: "손에 든 것을 내려놓고 만든다" });
    else if (i.craft) p.plan = { ...i.craft, t: 1 };
    else if (p.plan && (p.plan.t -= TICK) <= 0) p.plan = null;
    if (p.still > 0) return void (p.still -= TICK);
    p.t += TICK;
    p.mercy = Math.max(0, p.mercy - TICK);
    p.ledge = p.air ? p.ledge - TICK : RULES.coyote;
    p.comboT = Math.max(0, p.comboT - TICK);
    p.tired = Math.max(0, p.tired - TICK);
    const len = Math.hypot(i.mx, i.mz), wish = Math.min(1, len), go = wish > 0.05, wx = go ? i.mx / Math.max(1, len) : 0, wz = go ? i.mz / Math.max(1, len) : 0;
    const held = p.hold >= 0 ? this.bodies[p.hold] : null;

    // 당긴 활에서 손을 떼면 나간다
    // 물건이나 다른 무기를 골랐으면 쏘지 않고 거둔다
    if (p.act === "draw" && (i.halt || i.item || (i.wield !== null && i.wield !== p.tool))) this.end(p), (p.want.use = 0);
    if (p.act === "draw" && !i.use && p.t >= BOW.least) this.release(p, i);
    const m = p.move;
    // 내리꽂는 동안은 땅에 닿을 때까지 동작을 붙들어 둔다
    if (p.act === "blow" && m!.plunge && p.air && p.t > m!.to) p.t = m!.to;
    const span = p.act === "blow" ? m!.time : p.act === "roll" ? RULES.roll.time : p.act === "shove" ? RULES.shove.time : p.act === "throw" ? RULES.throw.time : p.act === "pound" ? RULES.pound.time : p.act === "hurt" ? RULES.hurt.time : p.act === "power" ? POWERS[kinOf(p)!.power!].time : p.act === "job" ? timing(this, p.job!).time : Infinity;
    // 여럿을 만들 때는 움직이지 않는 한 이어진다
    if (p.act === "job" && (p.job!.deed === "craft" || p.job!.deed === "pump") && p.t >= span && p.job!.more! > 0 && !go && !p.want.roll && !p.want.jump && !p.want.use) (p.job!.more!--), (p.job!.done = false), (p.t = 0);
    if (p.t >= span || (p.act === "guard" && !(i.guard && guards(p))) || (p.act === "heat" && !(i.heat && this.fireNear(p)))) this.end(p);
    const loose = p.act === "none" || p.act === "heat" || p.act === "draw" || p.act === "guard" || (p.act === "blow" && p.t >= m!.free) || (p.act === "roll" && p.t >= RULES.roll.free) || (p.act === "shove" && p.t >= RULES.shove.free) || (p.act === "throw" && p.t >= RULES.throw.free) || (p.act === "pound" && p.t >= RULES.pound.free) || (p.act === "power" && p.t >= POWERS[kinOf(p)!.power!].time * 0.75);
    // 구르기는 휘두르기 전의 준비 동작도 끊을 수 있다
    const early = (p.act === "blow" && !p.air && p.t < m!.from * 0.7) || (p.act === "job" && !p.job!.done);

    // 다른 일을 하려 하면 끌던 것을 놓는다
    if (p.tow && (p.want.use > 0 || p.want.roll > 0 || p.want.jump > 0 || p.want.shove > 0 || p.want.grab > 0 || p.later.deed || p.act !== "none")) (p.want.grab = 0), this.untow(p);
    // 베기나 캐기는 끝날 때까지 이어진다. 움직이거나 다른 것을 하면 그친다
    if (p.chore) {
      const b = this.bodies[p.chore.target], stop = b.gone > 0 || !!b.stump !== p.chore.stump || go || held || p.want.roll > 0 || p.want.use > 0 || p.want.jump > 0 || p.act === "hurt" || Math.hypot(b.x - p.x, b.z - p.z) > b.r + 2;
      if (stop && (loose || go)) this.endChore(p);
      if (p.chore && !stop && loose && p.act === "none") {
        const m2 = p.weapon.work ?? p.weapon.blows[0];
        // 숨이 차면 잠깐 고르고 이어 한다
        if (p.stamina > m2.cost * 0.6 + 1 && this.spend(p, m2.cost * 0.6)) this.strike(p, m2, 0, { ...i, aim: yawOf(b.x - p.x, b.z - p.z) }, p.yaw), (p.combo = 0);
      }
    } else if (i.wield !== null && loose && !held && i.wield !== p.tool && owns(p, i.wield)) this.equip(p, i.wield);

    if (p.want.roll > 0 && !p.air && (loose || early) && !(held && held.mass > 3) && this.spend(p, RULES.roll.cost)) {
      this.begin(p, "roll");
      p.combo = 0;
      [p.dx, p.dz] = go ? [wx / Math.hypot(wx, wz), wz / Math.hypot(wx, wz)] : dirOf(p.yaw);
      p.yaw = yawOf(p.dx, p.dz);
      // 굴러서 몸에 붙은 불을 끈다
      if (p.state.burn > 0) (p.state.burn = 0), this.events.push({ type: "change", what: "player", id: p.id, change: "out" });
      this.events.push({ type: "roll", who: p.id });
    } else if (p.want.jump > 0 && (!p.air || (p.ledge > 0 && p.vy <= 0)) && loose && !(held && held.mass > p.stats.str * 2) && this.spend(p, RULES.jump.cost)) {
      this.end(p);
      p.want.jump = 0;
      p.air = true;
      p.ledge = 0;
      // 무거운 것을 들면 낮게 뛴다
      p.vy = RULES.jump.up * (held ? 1 - 0.35 * Math.min(1, held.mass / (p.stats.str * 4)) : 1);
      p.airV = (go && i.run && wish > 0.6 ? RULES.run : RULES.walk) * perk(p, "pace");
      p.airCombo = 0;
      this.events.push({ type: "jump", who: p.id });
    } else if (p.want.grab > 0 && loose && !p.air) {
      p.want.grab = 0;
      held ? this.put(p, held, i.at) : this.pick(p);
    } else if (p.later.swap && loose && !held) {
      this.end(p);
      let to = p.tool;
      do to = (to + p.later.swap + TOOLS.length) % TOOLS.length; while (!owns(p, to));
      this.equip(p, to);
      p.later.swap = 0;
    } else if (i.eat && loose && !p.air && !held && this.eat(p, i.eat)) {
      // 먹기 시작했다
    } else if (p.plan && loose && !p.air && !held && ((q) => ((p.plan = null), this.craft(p, q.make, q.count)))(p.plan)) {
      // 만들기 시작했다
    } else if (p.later.deed && loose && !p.air && this.tryDeed(p)) {
      // 일을 시작했다
    } else if (p.want.use > 0 && loose && held && i.pour && held.state.ice! > 0) {
      // 언 것은 붓지 못한다. 던지지도 않는다
      (p.want.use = 0), this.events.push({ type: "lack", who: p.id, need: "얼어서 나오지 않는다. 불 곁에 두면 녹는다" });
    } else if (p.want.use > 0 && loose && held) {
      if (this.spend(p, Math.min(40, 6 + held.mass * 0.5))) {
        this.begin(p, "throw");
        p.yaw = i.aim ?? this.lean(p, go ? yawOf(wx, wz) : p.yaw, this.castFar(p, held));
        (p.far = i.far ?? Infinity), (p.foe = i.foe ?? null);
        p.pouring = i.pour && (held.fill?.kg ?? 0) > 0;
        this.events.push({ type: "throw", who: p.id });
      }
    } else if (p.want.shove > 0 && loose && held && !p.air && this.spend(p, Math.min(36, 7 + held.mass * 0.32))) {
      p.want.shove = 0;
      this.begin(p, "pound");
      p.yaw = i.aim ?? (go ? yawOf(wx, wz) : p.yaw);
    } else if (p.want.shove > 0 && loose && !held && !p.air && this.spend(p, RULES.shove.cost)) {
      this.begin(p, "shove");
      p.yaw = i.aim ?? this.lean(p, go ? yawOf(wx, wz) : p.yaw, RULES.shove.reach, true);
      this.events.push({ type: "shove", who: p.id });
    } else if (p.want.power > 0 && loose && !held && !p.air && this.invoke(p, i)) {
      p.combo = 0;
    } else if (p.want.skill > 0 && loose && !held && !p.air && artAt(p, p.pick)?.shot && p.bag.arrow < 1) {
      (p.want.skill = 0), this.events.push({ type: "lack", who: p.id, need: "화살이 없다. 나뭇가지와 돌로 만든다" });
    } else if (p.want.skill > 0 && loose && !held && !p.air && artAt(p, p.pick)?.mana! > (p.mana ?? 0)) {
      (p.want.skill = 0), this.events.push({ type: "lack", who: p.id, need: "마나가 모자라다" });
    } else if (p.want.skill > 0 && loose && !held && !p.air && artAt(p, p.pick) && this.spend(p, artAt(p, p.pick)!.cost)) {
      p.combo = 0;
      this.strike(p, artAt(p, p.pick)!, 0, i, go ? yawOf(wx, wz) : p.yaw);
    } else if (p.act === "draw") {
      // 당기는 동안에는 떼기를 기다린다
    } else if (p.want.use > 0 && loose && !held && p.weapon.blows[0].shot) {
      if (!p.air) this.nock(p, p.weapon.blows[0], p.want.use >= RULES.buffer && !p.using);
    } else if (p.want.use > 0 && loose && !held) {
      if (p.air) {
        const next = p.weapon.air[p.airCombo];
        if (next && this.spend(p, next.cost)) this.strike(p, next, p.airCombo++, i, go ? yawOf(wx, wz) : p.yaw);
      } else {
        const n = p.comboT > 0 || p.act === "blow" ? p.combo : 0, next = p.weapon.blows[n];
        if (this.spend(p, next.cost)) this.strike(p, next, n, i, go ? yawOf(wx, wz) : p.yaw), (p.combo = (n + 1) % p.weapon.blows.length);
      }
    } else if (i.guard && p.act === "none" && !p.air && guards(p)) {
      this.begin(p, "guard");
    } else if (i.heat && p.act === "none" && !p.air && !held && !p.weapon.plain) {
      const f = this.fireNear(p);
      if (f) this.begin(p, "heat"), (p.yaw = yawOf(f.x - p.x, f.z - p.z));
    }

    p.using = i.use;
    // 가로 움직임
    let vx = 0, vz = 0;
    if (p.act === "roll") {
      // 처음에 빠르고 끝에 느리다. 다 더하면 far
      const k = p.t / RULES.roll.time, v = (RULES.roll.far / RULES.roll.time) * 1.5 * (1 - k * k);
      (vx = p.dx * v), (vz = p.dz * v);
      // 몸으로 들이받은 가벼운 것은 굴러가거나 엎어진다
      for (const b of this.solid) {
        const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
        if (b.gone > 0 || b.by || b.fixed || b.life || b.mass > p.stats.str * 3 || Math.abs(b.y - p.y) > 0.6 || d > RULES.radius + b.r + 0.1 || dx * p.dx + dz * p.dz < d * 0.4 || p.struck.includes(b.id)) continue;
        p.struck.push(b.id);
        this.kick(b, p.dx + dx * 0.5, p.dz + dz * 0.5, Math.min(6, (v * 9) / (4 + b.mass)), p.id);
        // 던진 것과 달리 몸이 지나치지 못한다
        b.fly = 0;
        this.events.push({ type: "bump", target: b.id, power: 5, x: b.x, y: b.y + 0.3, z: b.z });
      }
      // 굴러서 발밑의 작은 불을 비벼 끈다
      for (const b of this.around(p.x, p.z, 1)) if (b.kind === "grass" && b.state.burn > 0 && Math.hypot(b.x - p.x, b.z - p.z) < 0.7) (b.state.burn = 0), this.events.push({ type: "change", what: "body", id: b.id, change: "out" });
    } else if (p.act === "blow") {
      const q = p.move!, k = p.t > q.from * 0.6 && p.t < q.to ? q.step / (q.to - q.from * 0.6) : 0, ease = p.air ? (q.plunge ? 0.6 : 2) : 0.35;
      (vx = p.dx * k + wx * ease), (vz = p.dz * k + wz * ease);
      if (q.behind && p.round) [vx, vz] = this.circle(p, q);
      if (q.back && p.t >= q.to && p.t < q.free) (vx = (-p.dx * q.back) / (q.free - q.to)), (vz = (-p.dz * q.back) / (q.free - q.to));
      if (q.shot && q.art && p.t >= q.from && !p.struck.includes(-6)) p.struck.push(-6), this.shoot(p, q, p.yaw, p.far, 1);
      // 여러 번 치는 것은 때마다 맞은 것을 잊는다
      if (q.waves?.some((t) => p.t >= t && p.t - TICK < t)) p.struck = [];
      if (q.slam && p.t >= q.from && !p.struck.includes(-8)) p.struck.push(-8), this.events.push({ type: "slam", who: p.id }), this.noise(p.x, p.z);
      // 받아치기는 막아 낸 다음에만 벤다
      if (q.mana && p.t >= q.from && !p.struck.includes(-5)) p.struck.push(-5), (p.mana = Math.max(0, p.mana! - q.mana)), q.spell || this.events.push({ type: "cast", who: p.id, spell: q.art as ArtId });
      if (q.spell && p.t >= q.from) this.conjure(p, q);
      if (!q.shot && !q.spell && p.t >= q.from && (p.t < q.to + TICK || (q.plunge && p.air)) && (!q.guard || p.struck.includes(-9))) this.reach(p, q);
    } else if (p.act === "shove") {
      const q = RULES.shove, k = p.t < q.to ? 0.35 / q.to : 0;
      (vx = p.dx * k), (vz = p.dz * k);
      if (p.t >= q.from && p.t < q.to) this.push(p);
    } else if (p.act === "throw") {
      if (held && p.t >= RULES.throw.at && p.t < RULES.throw.at + TICK * 1.5) p.pouring ? this.tip(p, held) : this.fling(p, held);
    } else if (p.act === "pound") {
      if (held && p.t >= RULES.pound.at && p.t < RULES.pound.at + TICK) this.pound(p, held);
    } else if (p.act === "heat" && p.weapon.blows[0].shot) {
      // 활은 달구지 않고 화살촉에 불을 붙인다
      if ((p.blade.heat += TICK) > 0.7 && p.blade.burn <= 0) (p.blade.heat = 0), (p.blade.burn = FLAME_EDGE.keep), this.events.push({ type: "change", what: "blade", id: p.id, change: "ignite" });
    } else if (p.act === "heat") {
      // 기름 바른 날은 달궈지기 전에 불이 붙는다
      if ((p.blade.oil ?? 0) > 0 && p.blade.heat > 0.25) (p.blade.oil = 0), (p.blade.heat = 0), (p.blade.burn = FLAME_EDGE.keep), this.events.push({ type: "change", what: "blade", id: p.id, change: "ignite" });
      const c = p.blade.burn > 0 ? null : warm(p.blade, "iron", TICK);
      if (c) this.events.push({ type: "change", what: "blade", id: p.id, change: c });
    } else if (p.act === "job") {
      const q = p.job!, near = q.near ?? JOBS[q.deed].near, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      // 손이 닿는 자리로 반걸음 옮긴다. 멀면 끌려가지 않는다
      if (near && !q.still && p.t < 0.22 && d > 0.05 && Math.abs(near - d) < 0.8) (vx = (dx / d) * (near - d) * 9), (vz = (dz / d) * (near - d) * 9);
      const cold = (JOBS[q.deed].fire || (q.deed === "craft" && RECIPES[q.recipe!].at === "fire")) && !q.done && (this.bodies[q.target]?.state.burn ?? 0) <= 0;
      if (cold) this.end(p), this.events.push({ type: "lack", who: p.id, need: "불이 꺼졌다" });
      else if (!q.done && p.t >= timing(this, q).at) this.finish(p, q);
    } else if (p.act === "power") this.wielding(p);
    else if (p.act === "hurt") {
      const k = Math.max(0, 1 - p.t / 0.22);
      (vx = p.dx * k * 5), (vz = p.dz * k * 5);
    } else {
      const slow = perk(p, "pace") * (held ? 1 - (this.strain(p, held) > 0.9 ? 0.72 : 0.55 * this.strain(p, held)) : p.tow ? this.effort(p) : 1) * (p.state.ice ? 0.3 : 1) * (i.face !== null || p.act === "draw" || p.act === "guard" ? 0.55 : 1) * (1 - 0.18 * this.force("blizzard")) * (!p.air && p.y < 0.1 && this.floorAt(p.x, p.z) ? BRISK : 1), v = (p.air ? p.airV : i.run && !p.tow && p.act === "none" && !(held && this.strain(p, held) > 0.5) && wish > 0.6 && i.face === null ? RULES.run : RULES.walk) * slow;
      // 출발과 멈춤이 뚝뚝 끊기지 않게 잠깐에 걸쳐 바뀐다. 공중에서는 더 둔하다
      const slick = !p.air && this.slippery(p.x, p.z, p.y), k = p.air ? 0.1 : slick ? 0.035 : go ? RULES.gain : RULES.slip;
      (p.gx += (wx * v - p.gx) * k), (p.gz += (wz * v - p.gz) * k);
      if (!go && Math.hypot(p.gx, p.gz) < 0.15) p.gx = p.gz = 0;
      (vx = p.gx), (vz = p.gz);
      const face = (p.act === "draw" || p.act === "guard" ? i.aim : null) ?? i.face ?? (go ? yawOf(wx, wz) : null);
      if (face !== null && !p.tow) p.yaw += turnTo(p.yaw, face) * Math.min(1, TICK * (p.air ? 8 : i.face !== null || p.act === "draw" || p.act === "guard" ? 24 : 15));
    }
    // 공중이나 얼음 위에서는 무엇을 하든 가던 힘이 남는다
    const coasts = (p.air || this.slippery(p.x, p.z, p.y)) && (p.act === "throw" || p.act === "shove" || p.act === "pound" || p.act === "heat" || p.act === "job" || (p.act === "blow" && !p.move!.plunge));
    if (coasts) (p.gx *= p.air ? 0.985 : 0.965), (p.gz *= p.air ? 0.985 : 0.965), (vx += p.gx * 0.8), (vz += p.gz * 0.8);
    else if (p.act !== "none" && p.act !== "draw" && p.act !== "guard") (p.gx = vx * 0.5), (p.gz = vz * 0.5);
    p.brush = 1;
    for (const t of this.thick.get(fold(p.x, p.z)) ?? []) if (!t.off && p.y < t.h * 0.7 && Math.hypot(p.x - t.x, p.z - t.z) < t.r + 0.2) p.brush = Math.min(p.brush, t.slow);
    for (const b of this.solid) if (b.kind === "bush" && b.gone <= 0 && !b.by && p.y < b.y + b.h * 0.7 && Math.abs(b.x - p.x) < 1 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 0.15) p.brush = Math.min(p.brush, 0.4);
    // 샘은 발목까지 잠겨 조금 더디다
    if (!p.air && !this.onIce(p) && this.puddles.some((q) => q.spring && !(q.ice! > 0) && level(q, p.y) && Math.hypot(q.x - p.x, q.z - p.z) < q.r * 0.85)) p.brush = Math.min(p.brush, this.pond ? 1 - 0.5 * Math.min(1, Math.max(0, -this.pond.edge(p.x, p.z)) / WADE) : 0.78);
    p.brush = 1 - (1 - p.brush) * perk(p, "wade");
    (vx *= p.brush), (vz *= p.brush);
    const ox = p.x, oz = p.z;
    // 밟고 선 물건이 움직이면 함께 실려 간다
    const under = !p.air && p.y > 0.05 ? this.solid.find((b) => b.gone <= 0 && !b.by && (b.vx || b.vz) && Math.abs(b.y + b.h - p.y) < 0.05 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 0.06) : undefined;
    [p.x, p.z] = this.fit(p, p.x + (vx + (under?.vx ?? 0)) * TICK, p.z + (vz + (under?.vz ?? 0)) * TICK);
    this.clear(p);
    p.speed = Math.hypot(p.x - ox - (under?.vx ?? 0) * TICK, p.z - oz - (under?.vz ?? 0) * TICK) / TICK;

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
        // 항아리 위로 뛰어내리면 깨진다
        const pot = p.vy < -4.5 ? this.solid.find((b) => b.gone <= 0 && !b.by && b.mat === "clay" && Math.abs(b.y + b.h - ground) < 0.03 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + 0.06) : undefined;
        if (pot) this.damage(pot, pot.hp);
        (p.y = ground), (p.vy = 0), (p.air = false);
        if (q?.plunge) (p.t = q.to), (p.still = 0.04), this.reach(p, q), this.events.push({ type: "slam", who: p.id });
        else {
          if (q) this.end(p);
          this.events.push({ type: "land", who: p.id }), this.skate(p, 0.1);
          if (held) this.jostle(p, held);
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

    // 덤불을 옮겨 놓은 자리도 헤치고 지나간다
    if (p.tow) this.leading(p);
    if (held && p.hold >= 0) {
      this.carry(p, held);
      // 힘에 부치는 것은 숨이 차면 내려놓는다
      if (this.strain(p, held) > 0.9 && p.act !== "job") {
        (p.stamina -= 9 * TICK), (p.rest = Math.max(p.rest, 0.2));
        if (p.stamina <= 0) (p.stamina = 0), this.put(p, held, null), this.events.push({ type: "spent", who: p.id });
      }
    }
    p.rest = Math.max(0, p.rest - TICK);
    this.tide(p);
    if (p.rest <= 0) p.stamina = Math.min(maxStamina(p), p.stamina + RULES.regen * (p.act === "guard" ? 0.4 : 1) * this.pant(p) * this.blessed(p, "wind") * TICK);
  }
  /** 사람이 설 수 있는 자리로 맞춘다. */
  fit(p: Player, x: number, z: number): [number, number] {
    const at = this.walls.settle(x, z, RULES.radius, p.y, RULES.tall, RULES.head);
    // 얼음이 있으면 일단 올라선다. 받치지 못하면 깨지는 것은 skate가 정한다
    if (!this.pond || this.frozen(...at) > 0.05) return at;
    // 얕은 데서는 막히고, 얼음이 깨져 깊은 데 빠졌으면 헤엄쳐 나온다
    const safe = this.pond.shore(...at), d = Math.hypot(safe[0] - at[0], safe[1] - at[1]);
    return d < 0.25 ? safe : [at[0] + ((safe[0] - at[0]) / d) * SWIM, at[1] + ((safe[1] - at[1]) / d) * SWIM];
  }
  /** 물건에서 비켜선다. 둘 사이에 끼였을 수 있으므로 몇 번 되풀이한다. */
  clear(p: Player): void {
    // 모닥불은 디딜 수 없으므로, 그 위로 떨어질 때는 닿기 전에 미리 비켜선다
    const x0 = p.x, z0 = p.z;
    for (let round = 0; round < 6; round++) {
      let hit = false;
      for (const b of this.solid) {
        // 울타리를 넘는 동물은 벽만 지나친다. 사람은 옆으로 비켜난다
        if (!(this.blocks(b) || (b.life?.mood === "vault" && b.gone <= 0 && !b.by)) || flung(b, p) || this.topOf(b) + (b.kind === "campfire" && p.air && p.vy < 0 ? 0.7 : 0) <= p.y + 0.26 || b.y > p.y + RULES.tall) continue;
        const [bx, bz] = spine(b, p.x, p.z), dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz), r = (b.y + b.h > p.y + 1.05 ? RULES.head : RULES.radius) + b.r;
        if (d < r - 1e-4) {
          // 가벼운 것은 걸어가는 몸에 밀려 조금씩 움직인다
          if (round === 0 && !b.fixed && !b.life && b.kind !== "torch" && b.mass <= (b.lying && b.rolls ? 35 : 12) && !STANDS.has(b.kind) && !p.air && d > 1e-6 && p.act === "none") {
            const v = (-(p.gx * dx + p.gz * dz) / d) * 0.6 * (1 - b.mass / (b.lying && b.rolls ? 60 : 16)), into = v + (b.vx * dx + b.vz * dz) / d;
            if (v > 0.4 && into > 0) (b.vx -= (dx / d) * into), (b.vz -= (dz / d) * into), (b.thrower = p.id);
          }
          (hit = true), ([p.x, p.z] = this.fit(p, bx + (d > 1e-6 ? dx / d : 1) * r, bz + (d > 1e-6 ? dz / d : 0) * r));
        }
      }
      // 사람끼리도 파고들지 않는다. 움직인 쪽이 비켜선다
      for (const o of this.players) {
        const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), r = RULES.head * 2;
        if (o === p || Math.abs(o.y - p.y) > RULES.tall || d >= r - 1e-4) continue;
        (hit = true), ([p.x, p.z] = this.fit(p, o.x + (d > 1e-6 ? dx / d : 1) * r, o.z + (d > 1e-6 ? dz / d : 0) * r));
      }
      if (!hit) break;
    }
    // 물건이 덮쳐 와도 사람이 한꺼번에 튕기지 않는다. 남은 만큼은 물건이 비킨다 (part)
    const d = Math.hypot(p.x - x0, p.z - z0);
    if (d > 0.16) [p.x, p.z] = this.fit(p, x0 + ((p.x - x0) / d) * 0.16, z0 + ((p.z - z0) / d) * 0.16);
  }
  /** 손이 벽에 막히지 않고 닿는가. 울타리쯤은 넘겨 뻗는다. r은 그것의 굵기. */
  within(p: { x: number; y: number; z: number }, x: number, z: number, r: number, y = p.y): boolean {
    return !this.walls.between(p.x, p.z, x, z, Math.max(p.y, y) + 1, 0, r);
  }
  /** 몸으로 부딪히는 물건인가. 허수아비는 팔과 방패까지 모델의 모양대로 벽이 막는다. */
  blocks(b: Body): boolean {
    return b.gone <= 0 && !b.by && !aloft(b) && !b.life?.hen?.seat && b.kind !== "dummy" && b.kind !== "bush" && b.kind !== "bit";
  }
  /** 디딜 곳: 땅, 놓인 물건, 통이나 바위의 위. */
  under(x: number, z: number, y: number, but?: Body): number {
    let top = this.walls.floor(x, z, y);
    for (const b of this.solid) {
      if (b === but || b.gone > 0 || b.by || b.kind === "dummy" || b.kind === "torch" || b.kind === "sign" || b.kind === "bush" || b.kind === "bit" || b.life || (b.kind === "campfire" && !but)) continue;
      const t = this.topOf(b);
      if (t > top && t <= y + 0.26 && away(b, x, z) < b.r + 0.06) top = t;
    }
    return top;
  }
}
Object.assign(World.prototype, SYSTEMS);
