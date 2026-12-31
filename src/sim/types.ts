// 계산이 다루는 것들의 모양과 숫자. 함수는 두지 않는다.
import type { Attack } from "./brawl";
import type { Guest, Raid, Report, Track } from "./visits";
import type { Creature } from "./creatures";
import type { ClassId, OriginId } from "./calling";
import type { ArtId, Fit, Sets } from "./arts";
import type { Shot } from "./spells";
import type { Power, SpeciesId } from "./species";
import type { Rich } from "./manure";
import type { Skill, Stat, Stats } from "./growth";
import { type Change, type Matter, soak, type State } from "./matter";
import { type Block } from "./shape";
import type { Hen, Nest } from "./poultry";
import type { Herd, Stock } from "./stock";
import type { Bed, Crop } from "./crops";
import type { Bag, Item } from "./items";
import type { Job } from "./jobs";
import type { Liquid } from "./stuff";
import type { Wood } from "./woods";
import type { Floor } from "./tiles";
import { type Blow, type Gain, type Hurt, type Weapon } from "./weapons";

/** 손에 든 것: 물건, 물뿌리개, 빈손. null이면 연장(tool)을 들고 있다. */
export type Grip = Item | "can" | "bare" | null;
/** 한 번 계산하는 시간. */
export const TICK = 1 / 60;
export const RULES = {
  walk: 3.1, run: 5.2,
  /** 몸통의 굵기, 머리의 굵기, 키. */
  radius: 0.3, head: 0.43, tall: 1.88, /** 사람의 무게 (kg). */ mass: 60,
  stamina: 100, regen: 35, rest: 0.6, tired: 1,
  roll: { time: 0.5, far: 3, cost: 18, safe: [0.04, 0.29] as const, free: 0.44 },
  /** 뛰는 힘과 끌어내리는 힘. 1.15칸쯤 뛰어오르고 0.62초쯤 떠 있다. */
  jump: { up: 7.4, gravity: 23.8, cost: 10 },
  shove: { time: 0.5, from: 0.17, to: 0.25, free: 0.38, cost: 12, reach: 1.15, arc: 1.7 },
  pound: { time: 0.62, at: 0.27, free: 0.5 },
  throw: { time: 0.46, at: 0.17, free: 0.38 },
  /** 불에 검을 댈 수 있는 거리. */
  heatReach: 1.45,
  buffer: 0.26, chain: 0.5,
  /** 발이 떨어진 뒤에도 뛸 수 있는 틈, 빨라지고 느려지는 정도. */
  coyote: 0.09, gain: 0.24, slip: 0.3,
  /** 풀이 다시 자라는 시간. 나머지는 아침에 돌아온다. */
  grow: 40,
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
  /** 창을 열었다. 당기던 활은 쏘지 않고 내린다. */
  halt?: boolean;
  /** 누르고 있는 동안 방패로 막는다. */
  guard?: boolean;
  /** 이어지는 동안 검을 불에 댄다. */
  heat: boolean;
  /** 스킬 (0..2). 없으면 -1. */
  skill: number;
  /** 점프 단추를 누르고 있는가. 일찍 떼면 낮게 뛴다. */
  high: boolean;
  /** 그 밖의 상호작용. */
  deed: Deed | null;
  /** 손에 들고 있는 물건 (심을 씨앗이나 넣을 땔감을 고를 때 쓴다). 물뿌리개는 can. */
  item: Grip;
  /** 고른 대상의 열쇠 (offers의 key). 없으면 가장 가까운 것. */
  mark: string | null;
  /** 마우스로 가리킨 땅. 일구고, 심고, 물을 뿌릴 자리다. */
  at: [number, number] | null;
  /** 종족의 힘을 쓴다. */
  power?: boolean;
  /** 담긴 것을 끼얹는다 (use와 함께). */
  pour: boolean;
  /** 가진 음식을 먹는다. 이름을 주면 그것을, true면 알아서 고른다. */
  eat: Item | boolean;
  /** 손에 든 연장 (TOOLS의 차례). null이면 그대로. */
  wield: number | null;
  /** 출하하거나 살 것. */
  /** sell은 상자에 넣고, back은 도로 꺼낸다. buy는 shop의 가게에서 산다. all이면 있는 대로 모두. */
  /** toss는 하나를 바닥에 내던진다. */
  /** trash는 쓰레기통에 버리고(all이면 모두), restore는 마지막에 버린 것을 도로 꺼낸다. */
  trade: { toss?: Item; trash?: Item; restore?: boolean; sell?: Item; back?: Item; buy?: Item; all?: boolean;
    /** 보관 상자(box는 몸의 번호): 넣기, 꺼내기, 같은 것 모두 넣기, 모두 꺼내기. */
    /** 마을 가게에서 바로 사기(n개)와, 진료소에서 치료받기. */
    shop?: ShopId; n?: number; cure?: boolean;
    box?: number; put?: Item; take?: Item; same?: boolean; empty?: boolean } | null;
  /** 연장을 바꾼다: 다음(1)이나 앞(-1). */
  swap: number;
  /** 칸에 맞춰 놓을 때 끌어 간 끝. at에서 여기까지 놓는다. */
  to?: [number, number] | null;
  /** 놓을 물건을 돌린 각도. */
  turn?: number;
  /** 만들 것과 그 횟수. */
  craft?: { make: Item; count: number } | null;
  /** 올릴 능력치. */
  raise?: Stat | null;
  /** 장비의 칸에 스킬을 끼우거나 뺀다. */
  fit?: Fit | null;
  /** 던질 곳을 고르는 동안 바라볼 쪽. */
  face: number | null;
  /** 겨눈 방향과 거리. 없으면 저절로 겨눈다. */
  aim: number | null; far: number | null;
  /** 가리킨 생물의 번호. 있으면 던지기와 활이 그 몸을 겨누고, 없으면 가리킨 땅이다. */
  foe?: number | null;
}
export const IDLE: Input = { mx: 0, mz: 0, run: false, use: false, roll: false, jump: false, shove: false, grab: false, heat: false, skill: -1, high: true, deed: null, item: null, mark: null, at: null, pour: false, eat: false, wield: null, trade: null, swap: 0, face: null, aim: null, far: null };
/** 상호작용 단추로 하는 일. */
export type Deed = "milk" | "shear" | "tank" | "muck" | "adopt" | "pet" | "collect" | "feed" | "unset" | "sit" | "travel" | "shop" | "talk" | "look" | "lift" | "heat" | "harvest" | "plant" | "stoke" | "wash" | "draw" | "cook" | "coat" | "eat" | "chop" | "mine" | "clear" | "shake" | "water" | "fill" | "till" | "raze" | "craft" | "place" | "rebuild" | "stow" | "uproot" | "lay" | "swing" | "pump" | "rot" | "dig" | "light" | "snuff" | "sleep" | "ship" | "open" | "read";
/** 만드는 자리: 맨손, 톱질대, 작업대, 불가. */
export type Bench = "hand" | "saw" | "bench" | "fire";
export interface Offer { deed: Deed; ok: boolean; target: Body | null; note: string }
export type Act = "job" | "none" | "blow" | "roll" | "shove" | "throw" | "pound" | "heat" | "hurt" | "power" | "draw" | "guard";

export interface Player {
  /** 던지거나 쏠 때 겨눈 생물. */
  foe?: number | null;
  /** 쓰레기통에 마지막으로 버린 것. 다음 것을 버리거나 날이 바뀌면 아주 없어진다. */
  trash?: { k: Item; n: number; old: [number, number][] } | null;
  id: number; x: number; y: number; z: number; vy: number; air: boolean; airV: number; yaw: number;
  /** 실제로 움직인 빠르기. */
  speed: number;
  /** 걷는 빠르기 (부드럽게 바뀐다). */
  gx: number; gz: number; ledge: number; mercy: number;
  act: Act; t: number; blow: number; move: Blow | null; weapon: Weapon;
  /** 능력치와 기술 (growth.ts). points는 아직 쓰지 않은 능력치 점수. */
  stats: Stats; skills: Record<Skill, number>; points: number;
  /** 장비마다 끼운 스킬 셋과, 레벨이 아닌 길로 배운 스킬 (arts.ts). */
  sets: Sets; taught?: ArtId[];
  /** 얻은 무기와 방패. 처음부터 있는 것은 적지 않는다. shield는 방패를 들고 다니는가. */
  own?: Gain[]; shield?: boolean;
  /** 뒤로 돌아 들어갈 몬스터와, 멈출 쪽의 각도. */
  round?: { id: number; a: number };
  /** 마나. 수호를 받는 남은 시간. 방패의 튼튼함(100에서)과 타는 시간. */
  mana?: number; ward?: number; board?: number; blaze?: number;
  /** 롱소드 없이 시작한 직업인가, 직업의 시작 장비를 받았는가. */
  unarmed?: boolean; outfitted?: boolean;
  /** 남의 농장에 들어온 사람인가. 빈 가방으로 들어온다. */
  guest?: boolean;
  /** 손님의 이름과 직업. 다시 들어왔을 때 시작 화살을 또 주지 않으려고 적는다. */
  tag?: string;
  /** 막 누른 만들기. 하던 동작이 끝날 때까지 잠깐 기억한다. */
  plan?: { make: Item; count: number; t: number } | null;
  /** 앞 순간에 쓰기를 누르고 있었는가. */
  using?: boolean;
  /** 맞는 순간의 멈춤. */
  still: number;
  health: number; hurtT: number; stamina: number; rest: number; tired: number;
  combo: number; comboT: number; airCombo: number;
  want: Record<"use" | "roll" | "jump" | "shove" | "grab" | "skill" | "power", number>;
  /** 기억해 둔 스킬. */
  pick: number;
  dx: number; dz: number; struck: number[];
  /** 들고 있는 것의 번호 (없으면 -1). */
  hold: number; far: number;
  /** 헤치고 가는 정도: 1이면 막힘이 없고, 덤불 속에서는 작아진다. */
  brush: number;
  /** 서 있는 자리의 온도, 몸이 언 정도(0..1), 몸이 데워진 남은 시간(초), 손이 곱았는가, 땀이 나는가 (climate.ts). */
  feels: number; cold: number; snug: number; numb: boolean; sweat: boolean;
  state: State; blade: State;
  /** 연장마다 따로 뜨겁고 젖는다. blade는 지금 든 것이다. */
  blades: State[];
  bag: Bag;
  /** 챙긴 것 가운데 쓰던 것: [남은 튼튼함, 남은 땔감]. 새것은 적지 않는다. */
  worn: Partial<Record<Item, [number, number][]>>;
  /** 지금 든 연장의 차례. */
  tool: number; pouring: boolean;
  /** 잠깐 기억해 둔 상호작용과 연장 바꾸기. */
  /** 물뿌리개에 남은 물. */
  can: number;
  /** 이어서 하는 일: 나무 베기처럼 끝날 때까지 되풀이한다. back은 들고 있던 연장. */
  chore: { target: number; back: number; /** 밑동을 캐는 중인가. */ stump: boolean } | null;
  /** 하고 있는 일. 끝나거나 끊기면 비운다 (jobs.ts). */
  job: Job | null;
  later: { deed: Deed | null; item: Grip; mark: string | null; at: [number, number] | null; to?: [number, number] | null; turn?: number; swap: number; t: number };
  /** 지금 손에 들고 있는 물건과, 들려고 고른 대상. */
  grip: Grip; mark: string | null;
  /** 잠자리에 들어 다른 사람을 기다린다. 쓰러져 아침을 기다린다. */
  bed?: boolean; down?: boolean;
  /** 끌고 있는 것과, 잡은 자리에서 그것까지의 거리. 번호가 음수면 쓰러진 친구다. */
  /** 직업과 출신 (calling.ts). 비어 있으면 정하지 않았다. */
  calling?: ClassId | ""; origin?: OriginId | ""; spread?: number; species?: SpeciesId | ""; gift?: string;
  /** 오늘 쓴 종족의 힘과, 쓰러질 일을 버텼는가. */
  used?: number; gritted?: boolean;
  tow?: { id: number; dx: number; dz: number } | null;
  /** 앉아 있는 자리와, 일어설 때 설 자리. */
  sit?: { x: number; z: number; back: [number, number] } | null;
  /** 앞 순간의 자리. 물을 얼마나 쓸고 가는지 잰다. */
  ox?: number; oz?: number;
}
export type Kind = "fixture" | "slime" | "goat" | "sheep" | "chicken" | "crow" | "gorani" | "boar" | "bear" | "dummy" | "grass" | "barrel" | "water" | "oil" | "pail" | "jar" | "boulder" | "torch" | "crate" | "campfire" | "bench" | "chest" | "log" | "saw" | "spark" | "frost"
  // 농장에 놓여 있던 것을 든 것과, 손에 쥔 작은 물건
  | "branch" | "stone" | "rock" | "bush" | "sign" | "mailbox" | "bin" | "giant" | "bit";
interface Make { r: number; h: number; mass: number; mat: Matter; hp: number; fixed?: boolean;
  /** 처음부터 타고 있으며, 꺼져도 사라지지 않는다. 땔감은 이만큼(초)이다. */
  fire?: number;
  /** 눕히면 구른다. */
  rolls?: boolean;
  /** 담을 수 있는 무게 (kg). mass는 빈 무게에 담긴 것을 더한 값이다. */
  cap?: number;
  /** 치면 터지는 수정. */
  gem?: "spark" | "frost";
  /** 미끄러워 손에 잡히지 않는다. 이것이 없는 몬스터는 힘이 닿으면 들어서 던질 수 있다. */
  slips?: boolean;
  /** 네발짐승의 앞뒤 길이: 가운데에서 이만큼 앞뒤로 더 사람을 막는다. */
  long?: number;
}
/** 그 사람이 막 던졌거나 민 것이라 잠깐 부딪히지 않는가. 제 발로 선 야생동물은 때려서 밀렸을 뿐이니 그대로 부딪힌다. */
export const flung = (b: Body, p: Player): boolean => p.id === b.thrower && b.fly > 0 && !(b.life?.raid && !b.hurled);
/** 긴 몸이 놓인 방향: 동물은 보는 쪽, 누운 통나무는 구르는 쪽과 직각이다. 서 있는 것은 길지 않다. */
export const axisOf = (b: Body): number | null => (b.life ? b.life.yaw : b.lying && b.long ? (b.face ?? 0) + Math.PI / 2 : null);
/** 누웠을 때의 높이. */
export const lowOf = (b: { kind: Kind; rolls?: boolean; r: number }): number => (b.kind === "log" ? 0.4 : b.rolls ? 0.72 : b.r * 2);
/** 사람에게서 가장 가까운 몸의 가운데 줄 위의 자리. 몸이 긴 네발짐승이 아니면 그냥 가운데다. */
export const spine = (b: Body, x: number, z: number): [number, number] => {
  const a = b.long ? axisOf(b) : null;
  if (a === null || !b.long) return [b.x, b.z];
  const [dx, dz] = dirOf(a), k = Math.max(-b.long, Math.min(b.long, (x - b.x) * dx + (z - b.z) * dz));
  return [b.x + dx * k, b.z + dz * k];
};
/** 그 점에서 몸의 가운데 줄까지의 거리. 긴 몸은 머리와 엉덩이까지 잰다. */
export const away = (b: Body, x: number, z: number): number => { const [sx, sz] = spine(b, x, z); return Math.hypot(sx - x, sz - z); };
/** 두 몸의 가장 가까운 두 점. 긴 몸끼리도 머리와 엉덩이까지 본다. */
export const facingPoints = (a: Body, b: Body): [ax: number, az: number, bx: number, bz: number] => {
  const [ax, az] = spine(a, ...spine(b, a.x, a.z)), [bx, bz] = spine(b, ax, az);
  return [ax, az, bx, bz];
};
/** 물건의 성질. 새 물건은 여기에 한 줄 더한다. */
export const KINDS: Record<Kind, Make> = {
  /** 붙박이: 나무, 울타리, 작물… 성질은 addFixture에서 준다. */
  fixture: { r: 0.4, h: 1, mass: 999, mat: "wood", hp: 40, fixed: true },
  slime: { r: 0.5, h: 0.78, mass: 30, mat: "gel", hp: 40, slips: true },
  crow: { r: 0.18, h: 0.4, mass: 0.7, mat: "flesh", hp: 5, slips: true },
  gorani: { r: 0.32, long: 0.28, h: 0.95, mass: 14, mat: "flesh", hp: 30 },
  boar: { r: 0.42, long: 0.3, h: 0.9, mass: 90, mat: "flesh", hp: 90 },
  bear: { r: 0.82, long: 0.65, h: 2, mass: 420, mat: "flesh", hp: 340 },
  goat: { r: 0.34, long: 0.2, h: 1, mass: 35, mat: "flesh", hp: 40 },
  sheep: { r: 0.38, long: 0.2, h: 0.95, mass: 45, mat: "flesh", hp: 40 },
  chicken: { r: 0.17, h: 0.45, mass: 2.4, mat: "flesh", hp: 8 },
  dummy: { r: 0.36, h: 1.7, mass: 60, mat: "straw", hp: Infinity, fixed: true },
  grass: { r: 0.2, h: 0.3, mass: 0.1, mat: "grass", hp: 1, fixed: true },
  barrel: { r: 0.36, h: 0.95, mass: 20, mat: "wood", hp: 30, rolls: true },
  water: { r: 0.36, h: 0.95, mass: 10, mat: "wood", hp: 24, rolls: true, cap: 24 },
  oil: { r: 0.36, h: 0.95, mass: 10, mat: "wood", hp: 24, rolls: true, cap: 24 },
  pail: { r: 0.22, h: 0.42, mass: 2, mat: "wood", hp: 12, cap: 8 },
  jar: { r: 0.24, h: 0.55, mass: 5, mat: "clay", hp: 4, cap: 3 },
  boulder: { r: 0.42, h: 0.7, mass: 60, mat: "stone", hp: 400 },
  crate: { r: 0.46, h: 0.72, mass: 16, mat: "wood", hp: 34 },
  torch: { r: 0.12, h: 0.7, mass: 1.5, mat: "wood", hp: 40, fire: 480 },
  campfire: { r: 0.42, h: 0.35, mass: 26, mat: "wood", hp: Infinity, fixed: true, fire: 600 },
  bench: { r: 0.5, h: 0.78, mass: 38, mat: "wood", hp: 60 },
  chest: { r: 0.46, h: 0.7, mass: 34, mat: "wood", hp: 70 },
  /** 토막 낸 통나무. 뉘어 놓으면 구른다. 도끼로 치면 장작이 된다. */
  log: { r: 0.22, long: 0.25, h: 0.95, mass: 22, mat: "wood", hp: 60, rolls: true },
  saw: { r: 0.5, h: 0.66, mass: 26, mat: "wood", hp: 50 },
  branch: { r: 0.4, h: 0.24, mass: 3, mat: "wood", hp: 12 },
  stone: { r: 0.3, h: 0.35, mass: 7, mat: "stone", hp: 26 },
  rock: { r: 0.54, h: 0.66, mass: 66, mat: "stone", hp: 90 },
  bush: { r: 0.56, h: 0.8, mass: 12, mat: "leaf", hp: 1 },
  sign: { r: 0.4, h: 1.5, mass: 21, mat: "wood", hp: 34 },
  mailbox: { r: 0.34, h: 1.27, mass: 19, mat: "wood", hp: Infinity },
  bin: { r: 0.55, h: 0.66, mass: 30, mat: "wood", hp: 80 },
  giant: { r: 0.8, h: 1.2, mass: 56, mat: "leaf", hp: 40 },
  bit: { r: 0.14, h: 0.22, mass: 0.5, mat: "clay", hp: Infinity },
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
  /** 닭장의 둥지와 모이통에 든 모이. */
  nests?: Nest[]; feed?: number;
  /** 외양간의 물통에 든 물 (kg)과 얼었는가, 쌓인 헌 짚. */
  water?: number; frozen?: boolean; /** 이때까지는 물이 얼지 않는다. */ thaw?: number; dung?: number;
  /** 사람이 집어 던져 날아가는 몬스터. 부딪히면 다친다. */
  hurled?: boolean;
  by: number; thrower: number; fly: number; homeX: number; homeY: number; homeZ: number;
  state: State; ache: number;
  /** 붙박이의 이름과, 막는 모양과, 헤치고 가는 자리. */
  fix?: Fixture;
  life?: Life;
  /** 다 타서 숯이 된 채 서 있는 나무. 다시 붙지 않고, 베면 숯이 나온다. */
  burnt?: boolean;
  /** 베어 밑동만 남은 나무. 한 번 더 베면 뽑힌다. tall은 베기 전의 키. */
  stump?: boolean; tall?: number;
  /** 사람이 만들어 놓았다. 없어지면 아침에 돌아오지 않는다. */
  made?: boolean;
  /** 끌려가며 앞에서 함께 밀고 있는 것들의 무게. */
  heap?: number;
  /** 놓을 때 돌린 각도. */
  turn?: number;
  /** 홈통에서 스며든 물 (kg). 모이면 밭이 젖는다. */
  wick?: number;
  /** 밭에 섞은 거름과, 짚 덕에 물이 하루 더 남았는가. */
  rich?: Rich; kept?: boolean;
  /** 퇴비통에 넣은 것: [수, 다 되는 날]. */
  brew?: [number, number][];
  /** 열려 있는 문. */
  open?: boolean;
  /** 담긴 것과 그 무게(kg). leak은 흘러넘친 만큼. */
  fill?: { liquid: Liquid; kg: number; leak: number };
  /** 모습의 이름(돌의 두 가지, 큰 작물, 쥔 물건)과 크기. */
  form?: string; size?: number;
  /** 무슨 나무로 만들었는가. 적지 않으면 참나무다. */
  wood?: Wood;
  /** 보관 상자에 든 것과, 그 가운데 쓰던 것. */
  store?: Partial<Bag>; worn?: Player["worn"];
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
  /** 철이 지나 시들었다. */
  dead?: boolean;
  /** 심는 자리의 종류. 적지 않으면 밭이다. */
  bed?: Bed;
  /** 아홉 칸이 하나로 뭉친 큰 작물. */
  giant?: boolean;
  /** 수정이 다시 차거나, 나무에 열매가 다시 열릴 때까지. */
  cool?: number;
}
export const nameOf = (b: Body): string => b.fix?.name ?? (b.kind === "bit" ? b.kind : b.form) ?? b.kind;
/** 낫으로 치우는 것: 덤불과 잡초, 연못의 부들과 연잎. */
export const isBrush = (name: string): boolean => name === "bush" || name === "reed" || name === "lily" || name.startsWith("weed");
export interface Fixture { name: string; /** 놓인 크기와 돌린 각도. */ size?: number; turn?: number; blocks: Block[]; thicket?: Thicket; /** 불이 옮겨붙는 거리를 더한다 (큰 나무). */ wide?: number; /** 무기에 상하지 않는다. */ safe?: boolean; /** 불이 붙는 데 드는 시간의 배수와, 타는 시간. */ tough?: number; fuel?: number; /** 다 타도 밑동은 남는다. */ stump?: boolean; /** 치우면 다시 나지 않는다. */ once?: boolean }
export type Mood = "idle" | "ready" | "hop" | "crouch" | "leap" | "splat" | "stun"
  // 걷는 생물: 걷기, 달아나기, 쓰러져 쉬기
  | "walk" | "run" | "down"
  // 야생동물: 날기, 뛰어넘기, 먹기, 빤히 보기, 예고, 내닫기, 들이받기
  | "fly" | "vault" | "eat" | "stare" | "warn" | "charge" | "ram";
/** 생물의 마음. 무엇인지는 몸의 kind가 정한다 (creatures.ts). */
export interface Life {
  mood: Mood; t: number; wait: number; yaw: number; prey: number;
  /** 덮칠 자리. */
  tx: number; tz: number;
  /** 몸속에서 흔들리는 코어의 자리 (몸의 가운데에서). */
  cx: number; cz: number; zone: number; cool: number; jolt: number;
  /** 빨아들인 액체와 그 정도 (0..1). */
  soak: Liquid | null; full: number;
  /** 요정 불이 붙어 있을 때까지 (셈의 시각). */
  lit?: number;
  /** 저주에 걸려 있을 때까지, 잠들어 있을 때까지 (셈의 시각). */
  hex?: number; nap?: number;
  /** 주인이 있는 가축인가 (목장). 털빛은 0부터 센다. */
  kept?: boolean; coat?: number;
  /** 수컷인가 (닭), 농장에서 기르는 닭의 한살이 (poultry.ts). */
  male?: boolean; hen?: Hen; stock?: Stock;
  /** 소리를 듣고 경계하는 시간. */
  alert: number;
  /** 걷는 생물: 앞으로 지날 자리, 놀라 있는 시간, 막혀 있던 시간과 앞 순간의 자리. */
  path?: [number, number][]; shy?: number; stuck?: number; lx?: number; lz?: number;
  /** 막혔던 까닭에 다른 생물도 비켜 가는 때까지 (셈의 순간). */
  jam?: number;
  /** 농장에 들어온 야생동물의 일 (visits.ts). 뛰어넘는 길, 들이받는 울타리, 마지막 발자국. */
  /** 덤비는 야생동물의 싸움 (brawl.ts): 지금과 지난번의 공격, 이번에 맞힌 사람, 이은 수, 쌓인 비틀거림, 포효한 수. */
  /** 나는 것이 도는 빠르기 (1초에 라디안). 앞질러 겨눌 때 쓴다. */
  spin?: number;
  act?: Attack; last?: Attack; hits?: number[]; chain?: number; poise?: number; roars?: number;
  raid?: Raid; leap?: [number, number, number, number]; block?: number; px?: number; pz?: number;
}
/** 던전 태그가 달린 지역. 몬스터는 여기서만 나오고 밖으로 쫓아 나오지 않는다. 동물의 풀밭도 같은 틀을 쓴다. */
export interface Zone { name: string; x0: number; z0: number; x1: number; z1: number; /** 나오는 생물. */ foe: Creature; max: number; every: number; /** 주인이 있는 가축이다. 다치지 않고, 들고 갈 수 없고, 풀밭을 떠나지 않는다. */ kept?: boolean }
export interface Loot { id: number; kind: Item; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number;
  /** 일부러 떨군 사람. 한 번 물러났다 와야 그 사람에게 도로 끌려온다. */
  shy?: number;
  /** 쓰던 물건이면 남은 튼튼함과 땔감. */
  old?: [number, number];
  /** 불 곁에서 쌓인 열 (초). */
  heat?: number;
  /** 한 묶음에 든 수. 적지 않으면 하나다. */
  n?: number }
/** 헤치고 지나가는 것: 작물과 덤불. slow는 그 안에서 걷는 빠르기의 몫, h는 높이. */
export interface Thicket { x: number; z: number; r: number; h: number; slow: number; off?: boolean }
export interface Puddle { id: number; x: number; z: number; r: number; t: number;
  /** 고인 땅의 높이. 적지 않으면 낮은 땅이다. */
  y?: number;
  /** 적지 않으면 물이다. */
  liquid?: Liquid;
  /** 불타는 기름의 남은 시간. */
  burn?: number;
  /** 얼어 있는 시간. */
  ice?: number;
  /** 마르지 않는 샘. 이 넓이까지 다시 찬다. */
  spring?: number;
  /** 연못의 한 부분이다. 얼지 않고 넘치지 않는다. */
  pond?: boolean;
  /** 얼음에 닿아 식은 정도 (0..1). 차면 함께 언다. */
  cold?: number;
  /** 흐르는 빠르기. */
  vx?: number; vz?: number;
}
export type Happening =
  | { type: "swing"; who: number; move: Blow; yaw: number }
  | { type: "knock"; target: number; x: number; y: number; z: number }
  | { type: "faint" | "rise" | "vault" | "flap" | "reel"; target: number }
  | { type: "charge"; target: number; act: Attack }
  | { type: "sat"; who: number }
  | { type: "travel"; who: number; name: string }
  | { type: "bought"; who: number; item: Item; n: number; gold: number }
  | { type: "cured"; who: number; gold: number }
  | { type: "rebuilt"; x: number; z: number; whole: boolean; all: boolean }
  | { type: "batter"; kind: Guest; x: number; z: number; fell: boolean }
  | { type: "warn"; target: number; kind: Guest; act: Attack }
  /** 야생동물: 숲에서 소리가 났다, 들어왔다, 돌아갔다, 예고, 놀람, 씹기, 앉을 데가 없다, 먹었다, 부딪혔다. */
  | { type: "near"; kind: Guest; x: number; z: number }
  | { type: "guest"; kind: Guest; n: number }
  | { type: "left" | "spook" | "munch" | "cry"; target: number; kind: Guest }
  | { type: "singe"; x: number; y: number; z: number; item: Item; done: boolean }
  | { type: "trashed"; who: number; item: Item; n: number }
  | { type: "balk"; target: number; x: number; z: number }
  | { type: "eaten"; kind: Guest; by: number; x: number; z: number; crop?: Crop }
  | { type: "barge"; target: number; who: number }
  | { type: "crouch" | "leap" | "splat" | "hop" | "slain" | "spawn"; target: number }
  | { type: "got"; who: number; loot: Loot["kind"]; n?: number }
  | { type: "first"; who: number; crop: Crop }
  | { type: "dawn"; day: number; why: Night; /** 닭장의 소식: 온 닭, 깬 병아리, 품기 시작한 암탉. */ hens?: { came: string[]; hatched: number; broods: string[]; expects: string[]; births: [string, number][]; /** 자리가 없어 목장에 남은 수. */ waits: number }; /** 쓰러진 채 아침을 맞은 사람들. */ fallen?: number[]; sold: [Item, number, number][]; lost: number; /** 무엇이 몇 개, 누구에게 왔는가. */ came: [Item, number, number][]; /** 밤사이 다녀간 야생동물. */ guest?: Report | null }
  | { type: "late" }
  /** 종족의 힘: 쓰기 시작했다, 빛이 붙었다, 회복시켰다, 불을 뿜었다, 불씨가 날아갔다, 버텼다. */
  | { type: "power"; who: number; power: Power; ice: boolean }
  | { type: "lit"; target: number }
  | { type: "mend"; who: number; target: number; amount: number }
  | { type: "puff"; x: number; y: number; z: number; r: number; ice: boolean }
  | { type: "ember"; x: number; y: number; z: number; x1: number; y1: number; z1: number }
  | { type: "endure"; who: number }
  | { type: "till"; target: number; x: number; z: number; on: boolean }
  /** 물이 물에 닿았다: 연못에 떨어지거나 흘러들고, pool이면 웅덩이에 더 부어졌다. */
  | { type: "join"; x: number; y: number; z: number; kg: number; pool?: boolean }
  | { type: "freeze"; x: number; y: number; z: number }
  | { type: "feel"; who: number; what: "cold" | "hot" }
  | { type: "soaked"; target: number; x: number; z: number }
  | { type: "pumped"; target: number; x: number; z: number }
  | { type: "laid"; who: number; item: Item; cells: [number, number][] }
  | { type: "swung"; target: number; open: boolean; x: number; z: number }
  | { type: "sheet"; target: number; x: number; y: number; z: number; kg: number; liquid: Liquid }
  /** 턱이나 물건의 윗면(y)에서 물이 흘러내린다. */
  | { type: "cascade"; x: number; y: number; z: number; x1: number; z1: number; liquid: Liquid; /** 물건 위에 얹혔던 물이면 그 몸의 번호. */ film?: number }
  | { type: "made"; who: number; item: Item; amount: number }
  | { type: "built"; target: number }
  | { type: "uproot"; target: number; body: number; x: number; y: number; z: number }
  | { type: "tow"; who: number; target: number }
  | { type: "pound"; who: number; x: number; y: number; z: number; power: number }
  | { type: "stowed"; who: number; target: number }
  | { type: "spark"; who: number; x: number; z: number; ok: boolean }
  | { type: "job"; who: number; deed: Deed; target: number }
  | { type: "work"; who: number; deed: Deed; target: number }
  | { type: "arc"; path: [number, number][] }
  | { type: "frost" | "boom"; x: number; z: number; r: number }
  | { type: "shatter"; target: number }
  | { type: "ate"; who: number; item: Item; amount: number }
  | { type: "felled"; target: number; x: number; y: number; z: number; dx: number; dz: number; burnt?: boolean }
  | { type: "timber" | "logs"; x: number; z: number; dx: number; dz: number; coal: number }
  | { type: "pour"; who: number; liquid: Liquid; x: number; z: number; x1: number; z1: number }
  | { type: "level"; who: number; skill: Skill; level: number; /** 이 레벨에서 배운 스킬. */ arts?: ArtId[] }
  | { type: "parry"; who: number; x: number; z: number }
  /** 방패로 받아 냈다 (broke면 무너졌다). 화살을 메겼다, 쏘았다, 박혔다, 부러졌다. */
  | { type: "guarded"; who: number; x: number; z: number; broke: boolean }
  | { type: "nock"; who: number }
  /** 방패에 불이 붙었다, 부서졌다, 고쳤다. */
  | { type: "board"; who: number; what: "ignite" | "broke" | "mended" }
  /** 주문: 썼다, 사라지거나 닿았다, 빛이 내렸다, 축복했다, 소리가 퍼졌다, 저주했다, 생명을 빼앗았다. */
  | { type: "cast"; who: number; spell: ArtId }
  | { type: "fizzle"; x: number; y: number; z: number; kind: Shot }
  | { type: "ray"; x: number; y: number; z: number }
  | { type: "bless"; who: number; what: "ward" | "purify" }
  | { type: "wave"; who: number; r: number; arc: number }
  | { type: "hexed"; target: number }
  | { type: "leech"; who: number; x: number; y: number; z: number }
  | { type: "shot"; who: number; pull: number; x: number; y: number; z: number }
  | { type: "thunk"; x: number; y: number; z: number; hard: boolean }
  | { type: "snap"; x: number; y: number; z: number }
  | { type: "wriggle"; who: number; target: number }
  | { type: "plop"; x: number; y: number; z: number; power: number; liquid: Liquid }
  | { type: "drip"; x: number; y: number; z: number; liquid: Liquid }
  | { type: "flare"; x: number; z: number; r: number }
  | { type: "drink"; target: number; liquid: Liquid }
  | { type: "topple"; target: number }
  | { type: "lack"; who: number; need: string }
  | { type: "bed"; x: number; z: number; bed: Bed }
  | { type: "many"; who: number; loot: Item; n: number; x: number; z: number }
  | { type: "giant"; x: number; z: number; crop: string }
  | { type: "swap"; who: number }
  | { type: "waiting"; who: number }
  /** 닭: 데려오기로 했다, 왔다, 낳았다, 품는다, 깼다, 울었다, 쓰다듬었다, 계란을 꺼냈다. */
  | { type: "adopted" | "petted"; who: number; target: number } | { type: "arrived" | "broods" | "crows"; target: number }
  /** 염소와 양: 운다, 새끼를 뱄다, 낳았다, 젖이나 털을 얻었다. */
  | { type: "bleats" | "expects"; target: number } | { type: "birth"; target: number; n: number } | { type: "yielded"; who: number; target: number; item: Item; n: number }
  | { type: "laid0"; target: number; x: number; z: number } | { type: "hatched"; target: number; n: number } | { type: "collected"; who: number; n: number }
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
  | { type: "splash"; x: number; z: number; puddle: number }
  | { type: "lightning"; x: number; z: number; target: number; strong: boolean }
  | { type: "furnished"; who: number; item: Item; x: number; z: number; turn: number; put: boolean }
  | { type: "gust" | "parched" }
  | { type: "crack"; x: number; z: number; who: number; deep: boolean }
  | { type: "creak"; x: number; z: number; who: number }
  | { type: "chip"; x: number; z: number; who: number; open: boolean };

/** 하루가 끝난 까닭: 잠, 새벽 2시, 쓰러짐. */
export type Night = "sleep" | "late" | "fell";
/** 할 일이 있는 자리. road는 다른 지역으로 가는 길(to: 나설 자리와 방향), folk는 마을 사람, house는 닫힌 집, board는 읽을 것이다. */
export interface Place { kind: "well" | "door" | "soil" | "pool" | "gap" | "road" | "folk" | "house" | "board" | "seat" | "furn" | "nest" | "feeder" | "tank" | "muck"; /** 옮길 수 있는 가구인가와 그 높이. */ piece?: boolean; tall?: number; x: number; z: number; r: number; name?: string; id?: string; shop?: ShopId; /** 건물로 드나드는 문인가. */ way?: "in" | "out"; to?: [number, number, number] }
export type ShopId = "store" | "clinic" | "ranch";
/** 저절로 닫히는 문: 가운데 자리, 열리는 쪽(+1이면 남쪽. 다가선 사람의 반대쪽이다), 막는 모양. 사람이 다가서면 열린다. */
export interface Swing { x: number; z: number; out: number; open: boolean; block: Block }
/** 그 높이(발이나 바닥)에서 닿는 웅덩이인가. */
export const level = (q: Puddle, y: number): boolean => Math.abs((q.y ?? 0) - y) < 0.5;
/** 방향과 각도: 모델은 -Z를 보므로 yaw가 0이면 -Z를 본다. */
export const dirOf = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
export const turnTo = (a: number, b: number): number => ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
export const fold = (x: number, z: number) => Math.floor(z) * 1000 + Math.floor(x);

export interface Falling { x: number; z: number; dx: number; dz: number; t: number; by: number; lying: boolean; wood?: Wood; /** 토막 넷 가운데 숯이 되는 수. */ coal: number }
export interface Stream { who: number; x: number; z: number; x1: number; z1: number; fx: number; fz: number; kg: number; all: number; liquid: Liquid; t: number }
/** 저장. fixed는 [없는가, 돌아올 날, 남은 튼튼함], plots는 [칸, 칸, 작물, 자란 정도, 젖었는가], props는 놓인 물건의 자리와 상태다. */
export interface Save {
  /** 온순한 생물: 종, 자리, 남은 체력, 지역. */
  herd?: [string, number, number, number, number][];
  /** 야생동물이 온 날과 피해를 입은 날, 남은 흔적. */
  /** 집 안의 가구: [물건, 자리, 자리, 각도]. */
  flock?: { hens: { x: number; z: number; coat: number; male: boolean; left: number; hen: Hen }[]; coops: { x: number; z: number; feed: number; nests: Nest[] }[]; comers: { coat: number; male: boolean; kind?: Herd }[] };
  /** 외양간의 염소와 양, 외양간마다의 건초와 물과 헌 짚. */
  barns?: { herds: { kind: Herd; x: number; z: number; coat: number; male: boolean; left: number; stock: Stock }[]; sheds: { x: number; z: number; feed: number; water: number; dung: number }[] };
  decor?: [string, number, number, number][];
  mended?: number[]; quiver?: Record<string, number>;
  called?: number; spoiled?: number; tracks?: Track[];
  /** 이 농장의 날씨를 정하는 수, 연못의 얼음과 쌓인 눈. */
  luck?: number; ice?: number; snow?: number;
  /** 직업과 출신. */
  self?: { calling: ClassId | ""; origin: OriginId | ""; spread?: number; species?: SpeciesId | ""; gift?: string }; used?: [number, number];
  /** 땅의 판. 1은 돌담이 생긴 뒤의 것이고, 적지 않은 것은 나무 울타리가 있던 때의 것이다. */
  lay?: number;
  v: 2 | 3; /** 어느 지도의 저장인가. 적지 않은 옛 저장은 시험장의 것이다. */ map?: string; day: number; money: number; can: number; bag: Bag; fixed: [number, number, number?, number?][]; plots: [number, number, string, number, number?, Bed?, Rich?][];
  stats?: Stats; skills?: Record<Skill, number>; points?: number; sets?: Sets; taught?: ArtId[]; own?: Gain[]; shield?: boolean; board?: number; unarmed?: boolean; outfitted?: boolean;
  clock?: number; who?: { x: number; y?: number; z: number; yaw: number; health: number }; shipped?: Partial<Bag>; ordered?: Partial<Bag>;
  props?: { gone: number; until: number; x: number; y: number; z: number; left: number; fuel?: number; burn: number; fill?: [Liquid, number]; lying?: boolean; face?: number }[];
  /** 만들어 놓은 물건과, 챙긴 것 가운데 쓰던 것. */
  made?: { kind: Kind; gone?: number; x: number; y: number; z: number; left: number; fuel?: number; fill?: [Liquid, number]; lying?: boolean; face?: number; turn?: number; state: State; wood?: Wood; form?: string; size?: number; store?: Partial<Bag>; worn?: Player["worn"] }[];
  worn?: Player["worn"];
  /** 칸에 맞춰 지은 것 [이름, 칸, 칸, 남은 튼튼함, 나무, 가로세로, 열렸는가, 담긴 양, 기름인가, 퇴비통에 든 것]과 깐 길. */
  tiles?: [string, number, number, number, (Wood | 0)?, number?, number?, number?, number?, [number, number][]?][]; floors?: Record<string, Floor>;
  /** 도감: 작물마다 거둔 수. */
  book?: Partial<Record<Crop, number>>;
  /** 몸과 연장마다의 상태(불, 물, 기름, 얼음), 물건과 붙박이와 밭의 상태 [무리, 차례, 상태, 다시 찰 때까지], 떨어진 것, 웅덩이. */
  /** 넘어가는 나무, 쏟아지는 물, 얼음 구멍, 밭이 마른 날, 추위와 온기, 출하 상자에 든 쓰던 것. */
  rest?: { falls: Falling[]; streams: Stream[]; holes: { x: number; z: number; r: number; k: number }[]; parched: number; cold: number; snug: number; shelved: Player["worn"] };
  body?: State; blades?: State[]; states?: ["r" | "p" | "l" | "t", number, State | null, number][];
  loot?: [Item, number, number, ([number, number] | null)?, number?, number?][]; puddles?: Omit<Puddle, "id">[];
}
/** 앞에 있는 것 하나와 그것으로 할 수 있는 일. key는 골라 둘 때의 열쇠, spot은 표시할 자리. */
export interface Found { key: string; v: number; target: Body | null; place: Place | null; spot: { x: number; z: number; r: number } | null; list: Offer[] }
/** 번개가 지나간 자리. */
export interface Spot { x: number; z: number; from: Spot | null; r?: number }
/** 지금 구르며 피하고 있는가. */
export const safe = (p: Player): boolean => p.act === "roll" && p.t >= RULES.roll.safe[0] && p.t < RULES.roll.safe[1];
