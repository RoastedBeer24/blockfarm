// 화면 틀과 아이콘 (임시판). 모두 pixelfx의 화가로 그려 그림 주소로 굳힌다. 아이콘은 24칸 네모이고 1배나 2배로만 보인다.
import { hex, noise2, type Painter } from "pixelfx";
import { outline, paint, type Pix } from "../art/pix";
import type { Item } from "../sim/items";

const INK = "#43304a", c = (s: string) => hex(s);
const url = (p: Pix): string => {
  const v = document.createElement("canvas");
  (v.width = p.w), (v.height = p.h);
  v.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
  return `url(${v.toDataURL()})`;
};
const STEEL = c("#dfe8f2"), STEEL2 = c("#9fb0c8"), WHITE = c("#ffffff"), GOLD = c("#f4c24a"), RED = c("#d9485a"), WOOD = c("#a9744c"), WOOD2 = c("#7a4a34"), PALE = c("#d9ab74"), SKIN = c("#ffd9b8"), SKIN2 = c("#e8aa84"), SKY = c("#8fd0ec"), LEAF = c("#6fbf4f");

/** 검: 자루 끝(x, y)에서 각도 a로 길이 l만큼. */
const sword = (p: Painter, x: number, y: number, a: number, l: number, blade = STEEL, side = STEEL2) => {
  const u = Math.cos(a), v = Math.sin(a), at = (d: number, s = 0): [number, number] => [x + u * d - v * s, y + v * d + u * s];
  p.beam(...at(5), ...at(l), 4, side);
  p.beam(...at(5, -0.8), ...at(l - 1, -0.8), 2, blade);
  p.beam(...at(0), ...at(5), 2.4, WOOD2);
  p.beam(...at(5, -4), ...at(5, 4), 2.4, GOLD);
  p.circle(...at(0), 1.7, RED);
};
const flame = (p: Painter, a: string, b: string, d: string) => {
  for (const [k, col] of [[1, a], [0.68, b], [0.36, d]] as const) p.shade(-11, -11, 11, 11, (x, y) => {
    const h = (9.5 - y) / (19 * k);
    if (h < 0 || h > 1) return 0;
    const w = 8.2 * k * Math.sin(Math.min(1, h * 1.15 + 0.24) * Math.PI) ** 0.8 * (1 - h * 0.25), s = Math.sin(h * 5 + 0.6) * 2.2 * h * k;
    return Math.abs(x - s) < w ? c(col) : 0;
  });
};
const box = (p: Painter, x: number, y: number, r: number) => {
  p.rect(x - r, y - r, r * 2, r * 2, WOOD);
  p.rect(x - r, y - r, r * 2, 2, PALE);
  p.rect(x - r, y + r - 2, r * 2, 2, WOOD2);
  p.rect(x - 1, y - r, 2, r * 2, WOOD2);
};
const arrow = (p: Painter, x: number, y: number, dx: number, dy: number, s: number, col: number) => {
  p.beam(x - dx * s, y - dy * s, x, y, 3, col);
  p.tri(x + dx * s, y + dy * s, x - dy * s, y + dx * s, x + dy * s, y - dx * s, col);
};
/** 호: 가운데(x, y), 반지름 r, 두께 w. */
const arc = (p: Painter, x: number, y: number, r: number, w: number, from: number, to: number, col: number) => {
  for (let a = from; a <= to; a += 0.06) p.circle(x + Math.cos(a) * r, y + Math.sin(a) * r, w / 2, col);
};
const curl = (p: Painter, r: number, from: number, to: number, w: number, col: number) => {
  arc(p, 0, 0, r, w, from, to, col);
  const x = Math.cos(to) * r, y = Math.sin(to) * r, tx = -Math.sin(to), ty = Math.cos(to), nx = Math.cos(to), ny = Math.sin(to);
  p.tri(x + tx * 6, y + ty * 6, x + nx * 4.6, y + ny * 4.6, x - nx * 4.6, y - ny * 4.6, col);
};
const drop = (p: Painter, col: number, light: number) => {
  p.circle(0, 3.5, 6.4, col);
  p.tri(0, -10, 5.6, 1, -5.6, 1, col);
  p.circle(-2, 4.6, 1.8, light);
};
const horn = (p: Painter) => (p.rect(-9, -3, 4, 6, STEEL2), p.poly([[-5, -3], [1, -8], [1, 8], [-5, 3]], STEEL));

/** 씨앗 봉투. 띠의 빛깔로 무엇의 씨앗인지 안다. */
const packet = (p: Painter, hue: string) => {
  p.rect(-7, -9, 14, 18, c("#f6e8cf"));
  p.rect(-7, -9, 14, 4, PALE);
  p.circle(0, 2, 4.6, c(hue));
  p.rect(-1, -5, 2, 3, LEAF);
  for (const [x, y] of [[-4, 8], [0, 9], [4, 8]]) p.circle(x, y, 1, WOOD2);
};
type Drawn = "shear" | "tank" | "muck" | "adopt" | "pet" | "collect" | "unset" | "sit" | "travel" | "shop" | "talk" | "rebuild" | "bincan" | "binlid" | "w-sun" | "wand" | "oak" | "seal" | "harp" | "orb" | "tome" | "mana" | "frostbolt" | "lightning" | "frostring" | "thorn" | "roots" | "rainfall" | "sacred" | "cure" | "ward" | "smite" | "purify" | "discord" | "inspire" | "lullaby" | "firebolt" | "fireball" | "flamejet" | "darkbolt" | "curse" | "drain" | "knife" | "smoke" | "roar" | "dagger" | "rapier" | "staff" | "bow" | "shield" | "behind" | "retreat" | "quake" | "trip" | "bash" | "longshot" | "fan" | "fireshot" | "w-rain" | "w-storm" | "w-wind" | "w-heat" | "w-snow" | "w-blizzard" | "undo" | "faerie" | "spark" | "heal" | "breath" | "frostbreath" | "sword" | "hot" | "roll" | "jump" | "shove" | "lift" | "put" | "throw" | "heat" | "burn" | "look" | "dash" | "spin" | "pommel" | "greataxe" | "mace" | "sweep" | "rise" | "leap" | "crush" | "hook" | "parry" | "flurry" | "gel" | "core" | "axe" | "pick" | "chop" | "mine" | "mail" | "rot" | "dig" | "clear" | "sickle" | "can" | "water" | "fill" | "shake" | "sleep" | "ship" | "open" | "read" | "bag" | "coin" | "sun" | "moon" | "harvest" | "plant" | "stoke" | "wash" | "draw" | "pour" | "plank" | "coal" | "shard" | "stone" | "straw" | "fiber" | "seed" | "carrot" | "tomato" | "cabbage" | "sunflower" | "apple" | "roast" | "cook" | "coat" | "flame" | "ice" | "eat" | "till" | "raze" | "craft" | "place" | "lay" | "swing" | "pump" | "stow" | "uproot" | "light" | "snuff" | "rope" | "flint" | "torch" | "campfire" | "bench" | "crate" | "pail" | "tub" | "jar" | "hoe" | "seedCarrot" | "seedTomato" | "seedCabbage" | "seedSunflower" | "tar" | "wet" | "heart" | "bolt" | "sound" | "quiet" | "bare" | "shirt" | "gear" | "save" | "load" | "keys" | "home" | "play" | "menu" | "back" | "dice" | "mouse";
export type Icon = Drawn | Item;
const cloudy = (p: Painter, tone = WHITE, low = c("#c3cbe0")) => (p.circle(-4, -2, 4.6, tone), p.circle(3, -3, 5.6, tone), p.rect(-9, -2, 18, 5, tone), p.rect(-9, 1, 18, 2, low));
const DRAW: Record<Drawn, (p: Painter) => void> = {
  shear: (p) => (p.poly([[-8, -9], [-5, -10], [2, 3], [-1, 4]], WHITE), p.poly([[8, -9], [5, -10], [-2, 3], [1, 4]], c("#c3cbe0")), p.circle(-4, 7, 3.4, WOOD), p.circle(4, 7, 3.4, WOOD), p.circle(-4, 7, 1.4, c("#4a3a34")), p.circle(4, 7, 1.4, c("#4a3a34"))),
  tank: (p) => (p.rect(-10, -1, 20, 9, WOOD), p.rect(-10, -1, 20, 2, PALE), p.rect(-8, -3, 16, 3, c("#5fa6dc")), p.rect(-9, 8, 3, 2, WOOD2), p.rect(6, 8, 3, 2, WOOD2), p.circle(0, -8, 2.2, c("#5fa6dc")), p.poly([[-2, -8], [2, -8], [0, -12]], c("#5fa6dc"))),
  muck: (p) => (p.poly([[-10, 8], [-5, 0], [0, -2], [6, 1], [10, 8]], c("#a98c4e")), p.rect(-6, 3, 5, 1, c("#dcb85c")), p.rect(1, 1, 5, 1, c("#dcb85c")), p.rect(-1, 5, 6, 1, c("#7d6538")), p.rect(5, -11, 2, 10, WOOD2)),
  adopt: (p) => (p.circle(0, 2, 6, WHITE), p.circle(4, -4, 3.4, WHITE), p.poly([[7, -5], [11, -4], [7, -3]], GOLD), p.rect(2, -10, 4, 3, c("#d8433f")), p.poly([[-5, 0], [-10, -6], [-7, 3]], c("#d8cbb8")), p.rect(-2, 8, 1, 3, GOLD), p.rect(2, 8, 1, 3, GOLD)),
  pet: (p) => (p.circle(-4, -3, 4.4, c("#ee6f7e")), p.circle(4, -3, 4.4, c("#ee6f7e")), p.poly([[-8, -1], [8, -1], [0, 9]], c("#ee6f7e")), p.rect(-5, -5, 2, 2, WHITE)),
  collect: (p) => (p.circle(0, 2, 6.4, c("#f2dcc0")), p.circle(0, -3, 4.6, c("#f2dcc0")), p.rect(-3, -5, 2, 3, WHITE)),
  unset: (p) => { p.rect(-7, -1, 14, 7, WOOD), p.rect(-7, -1, 14, 2, PALE), p.rect(-6, 6, 3, 4, WOOD2), p.rect(3, 6, 3, 4, WOOD2), arrow(p, 0, -3, 0, -1, 3.2, GOLD); },
  sit: (p) => { p.rect(-9, -9, 18, 4, PALE), p.rect(-9, -4, 18, 3, PALE), p.rect(-10, 2, 20, 4, WOOD), p.rect(-8, 6, 3, 5, WOOD2), p.rect(5, 6, 3, 5, WOOD2), p.rect(-8, -9, 2, 12, WOOD2), p.rect(6, -9, 2, 12, WOOD2); },
  travel: (p) => { p.rect(-9, -10, 12, 20, WOOD2), p.rect(-7, -8, 9, 18, c("#4a3a34")), p.poly([[-7, -8], [-1, -5], [-1, 11], [-7, 10]], PALE), p.circle(-2.6, 2, 1, GOLD), arrow(p, 6, 1, 1, 0, 3.4, LEAF); },
  shop: (p) => { p.rect(-9, -1, 18, 11, PALE), p.rect(-9, 8, 18, 2, WOOD2), p.rect(-3, 2, 6, 8, WOOD); for (let i = 0; i < 4; i++) p.rect(-10 + i * 5, -9, 5, 8, i % 2 ? WHITE : RED); },
  talk: (p) => { p.rect(-9, -9, 18, 12, WHITE), p.tri(-5, 3, 1, 3, -6, 9, WHITE); for (const x of [-5, 0, 5]) p.circle(x, -3, 1.5, c("#6d5a78")); },
  bincan: (p) => { p.poly([[-7, -4], [7, -4], [6, 10], [-6, 10]], STEEL); for (const x of [-4, 0, 4]) p.line(x, -2, x * 0.85, 8, STEEL2); p.rect(-7, -4, 14, 2, STEEL2); },
  binlid: (p) => (p.poly([[-8, -5], [-6, -8], [6, -8], [8, -5]], STEEL), p.rect(-8, -6, 16, 2, STEEL2), p.rect(-2, -10, 4, 2, STEEL2)),
  "w-sun": (p) => DRAW.sun(p),
  "w-rain": (p) => { for (const x of [-6, 0, 6]) p.beam(x + 1, 4, x - 1, 9, 1.8, c("#4f9fcd")); cloudy(p); },
  "w-storm": (p) => (p.poly([[1, 1], [-5, 7], [-1, 7], [-3, 11], [5, 5], [1, 5]], GOLD), cloudy(p, c("#8d93b0"), c("#6d7394"))),
  "w-wind": (p) => { for (const [y, a, b] of [[-6, -9, 4], [-1, -7, 8], [4, -10, 3]]) p.rect(a, y, b - a, 2, c("#8fb4d0")), arc(p, b, y - 1.4, 2.6, 1.8, -1.6, 1.6, c("#8fb4d0")); },
  "w-heat": (p) => { for (let a = 0; a < 6.28; a += 0.785) p.beam(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 10.5, Math.sin(a) * 10.5, 2.4, c("#f5792a")); p.circle(0, 0, 6.4, c("#ff9a3e")), p.circle(0, 0, 3.6, c("#ffe27a")); },
  "w-snow": (p) => { cloudy(p); for (const [x, y] of [[-6, 6], [0, 8], [6, 6]]) p.circle(x, y, 1.7, c("#8fc4ee")); },
  "w-blizzard": (p) => { cloudy(p, c("#b9c3dc"), c("#97a2c2")); for (const [x, y] of [[-7, 5], [-2, 8], [3, 5], [8, 8]]) p.circle(x, y, 1.6, WHITE), p.rect(x - 5, y - 0.5, 4, 1, c("#8fc4ee")); },
  faerie: (p) => { for (const [x, y, r] of [[0, 0, 4.6], [-7, 5, 2.4], [7, 4, 2], [-5, -7, 2], [6, -7, 2.6]]) p.circle(x, y, r, c("#9a7be0")), p.circle(x, y, r * 0.55, c("#f0d8ff")); },
  spark: (p) => { p.beam(-9, 9, -2, 2, 2.2, c("#f5792a")), p.beam(-4, 9, 0, 4, 1.6, c("#ffb23e")); p.circle(3, -3, 6.6, c("#cf4326")), p.circle(3, -3, 4.8, c("#ffb23e")), p.circle(3.6, -3.6, 2.4, c("#fff1a8")); },
  heal: (p) => { p.circle(0, 0, 9, c("#fff3c4")), p.rect(-2.4, -7, 4.8, 14, RED), p.rect(-7, -2.4, 14, 4.8, RED); },
  breath: (p) => (p.poly([[-10, 0], [2, -8], [9, -6], [6, -2], [11, 1], [6, 3], [9, 8], [1, 7]], c("#cf4326")), p.poly([[-7, 0], [2, -4.6], [5, 0], [2, 4.6]], c("#ffb23e")), p.poly([[-5, 0], [0, -2], [0, 2]], c("#fff1a8"))),
  frostbreath: (p) => (p.poly([[-10, 0], [2, -8], [9, -6], [6, -2], [11, 1], [6, 3], [9, 8], [1, 7]], c("#4f9fcd")), p.poly([[-7, 0], [2, -4.6], [5, 0], [2, 4.6]], c("#bfeaff")), p.poly([[-5, 0], [0, -2], [0, 2]], WHITE)),
  sword: (p) => sword(p, -8, 8, -Math.PI / 4, 23),
  hot: (p) => sword(p, -8, 8, -Math.PI / 4, 23, c("#ffe27a"), c("#f5792a")),
  roll: (p) => curl(p, 7, -2.4, 2.1, 3.4, LEAF),
  jump: (p) => (arrow(p, 0, -3, 0, -1, 6, SKY), p.rect(-8, 7, 16, 3, LEAF)),
  shove: (p) => {
    p.rect(-9, -2, 5, 9, RED);
    p.rect(-4, -4, 7, 11, SKIN);
    for (const [y, l] of [[-7, 5], [-4, 7], [-1, 7], [2, 6]]) p.rect(2, y, l - 1, 2.4, SKIN);
    p.rect(-4, 5, 7, 2, SKIN2);
    p.beam(-3, -4, 0, -9, 2.6, SKIN);
    for (const y of [-6, 0, 6]) p.line(9, y, 10.5, y, WHITE);
  },
  lift: (p) => (box(p, 0, 5, 5), arrow(p, 0, -5, 0, -1, 4.4, GOLD)),
  put: (p) => (box(p, 0, 5, 5), arrow(p, 0, -6, 0, 1, 4, GOLD)),
  throw: (p) => {
    box(p, 5, -4, 4.4);
    for (let i = 0; i < 4; i++) p.circle(-9 + i * 3.2, 8 - i * 3.1 + i * i * 0.1, 1.4, GOLD);
  },
  heat: (p) => flame(p, "#cf4326", "#ffb23e", "#fff1a8"),
  burn: (p) => flame(p, "#b52f3a", "#f5792a", "#ffd84a"),
  look: (p) => (p.beam(3, 3, 9, 9, 3.6, WOOD2), p.circle(-2, -2, 7, GOLD), p.circle(-2, -2, 4.8, SKY), p.line(-5, -3, -3, -5, WHITE)),
  dash: (p) => {
    sword(p, -4, 1, -0.02, 15);
    for (const [y, a] of [[-6, -9], [7, -7], [-2, -11]]) p.rect(a, y, 6, 1.6, SKY);
  },
  spin: (p) => (curl(p, 8.4, -3.5, 0.9, 2.6, SKY), sword(p, -4, 4, -Math.PI / 4, 13)),
  pommel: (p) => {
    p.beam(-9, 9, -2, 2, 3.4, STEEL2);
    p.beam(-5, -1, 1, 5, 2.6, GOLD);
    p.beam(-2, 2, 3, -3, 2.8, WOOD2);
    p.circle(4, -4, 2.8, RED);
    for (let i = 0; i < 5; i++) { const a = -0.8 + (i - 2) * 0.72; p.beam(4 + Math.cos(a) * 4.4, -4 + Math.sin(a) * 4.4, 4 + Math.cos(a) * 6.4, -4 + Math.sin(a) * 6.4, 1.6, GOLD); }
  },
  greataxe: (p) => { p.beam(-8, 10, 4, -7, 3, WOOD2); p.poly([[-1, -11], [3, -5], [0, -1], [-7, -3], [-6, -8]], STEEL); p.poly([[5, -10], [11, -5], [9, 3], [5, 0], [3, -5]], STEEL); },
  mace: (p) => { p.beam(-8, 9, 2, -2, 3, STEEL2); p.beam(-8, 9, -5, 6, 3.4, RED); p.circle(4, -4, 5.4, STEEL); for (const [x, y] of [[4, -11], [11, -4], [9, 1], [-1, -9]]) p.beam(4, -4, x, y, 2.6, STEEL2); p.circle(3, -5, 1.8, WHITE); },
  // 촉매와 주문
  wand: (p) => { p.beam(-9, 10, 4, -5, 3, c("#6a4a78")); p.poly([[5, -11], [10, -6], [6, -1], [1, -6]], SKY); p.line(5, -9, 3, -6, WHITE); },
  oak: (p) => { p.beam(-9, 10, 3, -3, 3, WOOD); arc(p, 5, -6, 4.4, 2.6, -3.6, 1.2, WOOD); p.circle(-1, -3, 2.2, LEAF); p.circle(3, 2, 2, LEAF); },
  seal: (p) => { p.beam(-8, 9, -1, 2, 3, WHITE); for (let a = 0; a < 6.2; a += 0.785) p.beam(3, -3, 3 + Math.cos(a) * 8.4, -3 + Math.sin(a) * 8.4, 2, GOLD); p.circle(3, -3, 5, GOLD); p.circle(3, -3, 2.6, WHITE); },
  harp: (p) => { p.beam(-6, 9, -6, -8, 3, WOOD); p.beam(-6, -8, 7, -5, 3, WOOD); p.beam(7, -5, -4, 9, 3, WOOD); for (const x of [-3, 0, 3]) p.beam(x, -6, x, 5 - (x + 3) * 1.3, 1, WHITE); },
  orb: (p) => { p.beam(-8, 10, -3, 5, 3, WOOD2); p.circle(2, -2, 8, RED); p.circle(2, -2, 5, c("#ffb23e")); p.circle(0, -5, 1.8, WHITE); arc(p, 2, -2, 8.6, 1.8, 0.6, 2.4, GOLD); },
  tome: (p) => { p.rect(-8, -9, 15, 18, c("#5a3a78")); p.rect(5, -8, 3, 16, WHITE); p.rect(-8, -9, 2, 18, c("#3b2552")); p.poly([[-1, -5], [3, 0], [-1, 5], [-5, 0]], c("#8fe0a0")); p.rect(4, -2, 5, 4, GOLD); },
  mana: (p) => { p.poly([[0, -11], [6, 0], [0, 10], [-6, 0]], c("#4f8fe0")); p.poly([[0, -11], [1, 0], [0, 10], [-6, 0]], c("#8fc4ff")); p.line(-2, -4, -3, 0, WHITE); },
  frostbolt: (p) => { p.poly([[10, -9], [4, 3], [-3, -4]], SKY); p.beam(-9, 9, 0, 0, 2.6, WHITE); p.beam(-9, 3, -4, -1, 1.8, SKY); p.beam(-3, 9, 1, 4, 1.8, SKY); },
  lightning: (p) => { p.poly([[4, -11], [-6, 1], [-1, 1], [-5, 11], [7, -3], [1, -3]], GOLD); p.line(3, -8, -2, -1, WHITE); },
  frostring: (p) => { arc(p, 0, 0, 8.6, 2.2, 0, 6.28, SKY); for (let a = 0; a < 3.1; a += 1.047) p.beam(-Math.cos(a) * 5, -Math.sin(a) * 5, Math.cos(a) * 5, Math.sin(a) * 5, 1.8, WHITE); },
  thorn: (p) => { arc(p, -2, 6, 12, 2.6, -1.9, -0.1, LEAF); for (const [x, y] of [[-3, -8], [4, -5], [8, 0]]) p.tri(x, y - 3, x + 3, y + 1, x - 1, y + 2, WOOD2); },
  roots: (p) => { arc(p, -4, 9, 7, 2.8, -3.1, 0, WOOD2); arc(p, 4, 9, 6, 2.8, -3.1, 0, WOOD); arc(p, 0, 9, 11, 2.6, -2.3, -0.8, WOOD); p.circle(0, -3, 2, LEAF); p.circle(7, 1, 1.8, LEAF); },
  rainfall: (p) => { for (const [x, y] of [[-6, 4], [0, 6], [6, 4]]) p.beam(x + 1, y - 2, x - 1, y + 4, 2, SKY); cloudy(p); p.rect(-1, -5, 2, 7, LEAF); p.rect(-3.5, -2.5, 7, 2, LEAF); },
  sacred: (p) => { p.poly([[-3, -11], [3, -11], [5, 6], [-5, 6]], GOLD); p.poly([[-1, -11], [1, -11], [2, 6], [-2, 6]], WHITE); p.ellipse(0, 8, 9, 2.6, GOLD); },
  cure: (p) => { p.circle(0, 0, 10, GOLD); p.circle(0, 0, 8, WHITE); p.rect(-2, -6, 4, 12, LEAF); p.rect(-6, -2, 12, 4, LEAF); },
  ward: (p) => { p.poly([[-8, -9], [8, -9], [8, 1], [0, 11], [-8, 1]], GOLD); p.poly([[-5, -6], [5, -6], [5, 0], [0, 7], [-5, 0]], WHITE); },
  smite: (p) => { p.beam(-9, 9, 0, 0, 3, WHITE); p.circle(3, -3, 4.6, GOLD); for (const [x, y] of [[3, -11], [11, -3], [9, 4], [-4, -9]]) p.beam(3, -3, x, y, 2, GOLD); },
  purify: (p) => { p.poly([[0, -11], [6, 2], [0, 9], [-6, 2]], SKY); p.circle(0, 3, 5.4, SKY); p.line(-2, 0, -2, 4, WHITE); for (const [x, y] of [[-8, -6], [8, -5]]) p.rect(x - 1, y - 3, 2, 6, WHITE), p.rect(x - 3, y - 1, 6, 2, WHITE); },
  discord: (p) => { p.circle(-7, 5, 3, WOOD2); p.beam(-4.5, 5, -4.5, -8, 1.8, WOOD2); for (const [r, w] of [[7, 2.2], [11, 2.2]]) arc(p, -4, 0, r, w, -0.8, 0.8, RED); },
  inspire: (p) => { p.circle(-5, 6, 3, GOLD); p.circle(5, 4, 3, GOLD); p.beam(-2.6, 6, -2.6, -8, 1.8, GOLD); p.beam(7.4, 4, 7.4, -10, 1.8, GOLD); p.beam(-2.6, -8, 7.4, -10, 3, GOLD); },
  lullaby: (p) => { p.circle(-3, 1, 8, c("#8f9be0")); p.circle(1, -2, 7, c("#4a4f7a")); for (const [x, y, s] of [[4, -9, 4], [6, -1, 3]]) p.beam(x, y, x + s, y, 1.6, WHITE), p.beam(x + s, y, x, y + s, 1.6, WHITE), p.beam(x, y + s, x + s, y + s, 1.6, WHITE); },
  firebolt: (p) => { p.beam(-10, 9, 0, 0, 3, c("#f5792a")); p.circle(4, -4, 6, RED); p.circle(4, -4, 4, c("#ffb23e")); p.circle(5, -5, 1.8, WHITE); },
  fireball: (p) => { for (let a = 0; a < 6.2; a += 0.785) p.beam(0, 0, Math.cos(a) * 11, Math.sin(a) * 11, 3, RED); p.circle(0, 0, 7.4, c("#f5792a")); p.circle(0, 0, 4.6, GOLD); p.circle(0, 0, 2, WHITE); },
  flamejet: (p) => { p.poly([[-10, 0], [9, -9], [6, -3], [11, 0], [6, 3], [9, 9]], RED); p.poly([[-7, 0], [5, -4], [7, 0], [5, 4]], GOLD); },
  darkbolt: (p) => { p.beam(-10, 9, 0, 0, 2.6, c("#8a5cc0")); p.circle(4, -4, 6, c("#5a3a78")); p.circle(4, -4, 3.4, c("#8a5cc0")); p.circle(5, -5, 1.4, WHITE); },
  curse: (p) => { p.circle(0, -2, 7.4, c("#5a3a78")); arc(p, 0, -2, 9.6, 1.8, 0, 6.28, c("#8a5cc0")); p.beam(-3, -5, 3, 1, 2, c("#8fe0a0")); p.beam(3, -5, -3, 1, 2, c("#8fe0a0")); p.beam(0, 7, 0, 11, 2, c("#8a5cc0")); },
  drain: (p) => { p.poly([[-9, -4], [-6, -8], [-2, -7], [0, -4], [2, -7], [6, -8], [9, -4], [8, 1], [0, 9], [-8, 1]], RED); arrow(p, 0, 1, 0, -1, 4, WHITE); },
  knife: (p) => { p.beam(-3, 3, 8, -8, 3.4, STEEL); p.beam(-6, 1, -1, 6, 2.2, GOLD); p.beam(-7, 7, -4, 4, 2.8, WOOD2); for (const [x, y] of [[-10, 0], [0, 10]]) p.beam(x, y, x + 3, y - 3, 1.6, SKY); },
  smoke: (p) => { for (const [x, y, q, t] of [[-5, 4, 5, "#8d93a8"], [5, 4, 5, "#8d93a8"], [0, -1, 6.4, "#b7bccd"], [-3, -6, 3.6, "#d9dce8"], [5, -5, 3, "#d9dce8"]] as const) p.circle(x, y, q, c(t)); },
  roar: (p) => { p.poly([[-10, -4], [-3, -7], [-3, 7], [-10, 4]], RED); for (const q of [6, 10]) arc(p, -3, 0, q, 2.2, -0.9, 0.9, GOLD); },
  dagger: (p) => { p.beam(-8, 8, -4, 4, 3.4, WOOD2); p.beam(-6, 1, -1, 6, 2.6, GOLD); p.beam(-3, 3, 6, -6, 4, STEEL); p.beam(5, -5, 8, -8, 2.4, WHITE); },
  rapier: (p) => { p.beam(-10, 10, -6, 6, 2.6, WOOD2); arc(p, -5, 5, 4.4, 2, 0, Math.PI * 2, GOLD); p.beam(-4, 4, 10, -10, 2, STEEL); },
  staff: (p) => { p.beam(-10, 10, 10, -10, 3, WOOD); p.beam(-10, 10, -8, 8, 3.8, STEEL2); p.beam(8, -8, 10, -10, 3.8, STEEL2); p.beam(-3, 3, 1, -1, 3.6, WOOD2); },
  bow: (p) => { arc(p, -4, 4, 11, 2.8, -Math.PI * 0.62, Math.PI * 0.12, WOOD); p.beam(-8, -6, 6, 8, 1.2, WHITE); },
  shield: (p) => { p.circle(0, 0, 10, STEEL2); p.circle(0, 0, 8, WOOD); p.beam(-3, -7, -3, 7, 1, WOOD2); p.beam(3, -7, 3, 7, 1, WOOD2); p.circle(0, 0, 3, STEEL); },
  bash: (p) => { p.circle(-3, 0, 8, STEEL2); p.circle(-3, 0, 6.2, WOOD); p.circle(-3, 0, 2.4, STEEL); for (const [y, x] of [[-6, 9], [0, 11], [6, 9]]) p.beam(6, y * 0.8, x, y, 2.2, GOLD); },
  behind: (p) => { curl(p, 8.6, -3.3, 0.2, 2.2, SKY); p.beam(8, 9, 2, 2, 3.4, STEEL); p.beam(9, 5, 5, 9, 2.4, GOLD); },
  retreat: (p) => { p.beam(-2, -3, 10, -8, 2.2, STEEL); p.beam(-3, -6, -1, 0, 2.2, GOLD); arrow(p, -2, 6, -1, 0, 7, SKY); },
  quake: (p) => { p.beam(0, -11, 0, -4, 2.8, STEEL2); p.circle(0, 0, 4.6, STEEL); for (const s of [-1, 1]) p.beam(s * 4, 8, s * 10, 5, 2.2, GOLD), p.beam(s * 2, 10, s * 7, 10, 2, GOLD); },
  trip: (p) => { p.beam(-10, 6, 10, 2, 3, WOOD); curl(p, 9.4, 0.4, 2.6, 2.2, SKY); p.beam(0, -9, 5, -3, 3, LEAF); },
  longshot: (p) => { p.beam(-10, 0, 7, 0, 2, WOOD); p.tri(11, 0, 6, -4, 6, 4, STEEL); for (const x of [-4, 1]) arc(p, x, 0, 6, 1.8, -1.1, 1.1, SKY); },
  fan: (p) => { for (const a of [-0.55, 0, 0.55]) p.beam(-8, 0, -8 + Math.cos(a) * 15, Math.sin(a) * 15, 2, WOOD), p.circle(-8 + Math.cos(a) * 17, Math.sin(a) * 17, 2.2, STEEL); },
  fireshot: (p) => { p.beam(-10, 9, 2, -1, 2, WOOD); p.circle(4, -3, 5.4, RED); p.circle(4, -3, 3.4, GOLD); p.circle(4, -3, 1.4, WHITE); },
  sweep: (p) => { curl(p, 9.6, -3.1, 0, 3, SKY); p.beam(-7, 9, 3, 0, 3, WOOD); p.poly([[0, -5], [8, -3], [8, 5], [3, 3], [0, -1]], STEEL); },
  rise: (p) => { sword(p, -8, 8, -1.05, 14); for (const [x, y] of [[5, 6], [8, 1]]) p.beam(x, y, x, y - 1, 2, SKY); arrow(p, 7, -3, 0, -1, 5.4, SKY); },
  leap: (p) => { p.beam(0, -11, 0, 1, 2.8, WOOD); p.poly([[1, -5], [-9, -3], [-10, 4], [-6, 7], [1, 3]], STEEL); for (const s of [-1, 1]) p.beam(s * 3, 9, s * 10, 7, 2, GOLD); p.beam(-2, 10, 2, 10, 2, GOLD); },
  crush: (p) => { sword(p, 0, -9, Math.PI / 2, 14); for (const s of [-1, 1]) p.beam(s * 4, 8, s * 10, 3, 2.4, GOLD), p.beam(s * 5, 10, s * 10, 10, 2, GOLD); },
  // 갈고리처럼 굽은 날과, 이쪽으로 끌어오는 화살표
  hook: (p) => { p.beam(-10, 7, 1, 7, 2.8, WOOD); p.beam(1, 8, 8, 5, 3, STEEL); p.beam(8, 5, 9, -1, 3, STEEL); p.beam(9, -1, 5, -3, 2.6, STEEL2); arrow(p, 0, -6, -1, 0, 6, GOLD); p.beam(1, -6, 6, -9, 2, GOLD); },
  // 비스듬히 세운 날에 부딪혀 튀는 불똥
  parry: (p) => { sword(p, -5, 9, -1.2, 15); for (const [x, y, u, v] of [[4, -2, 9, -4], [4, 1, 9, 2], [2, -6, 6, -10]]) p.beam(x, y, u, v, 2, GOLD); p.beam(10, -1, 6, -1, 2.4, RED); },
  // 엇갈린 벤 자국 셋
  flurry: (p) => { for (const [x, y, u, v] of [[-8, -7, 5, -10], [9, -3, -7, 1], [-8, 5, 8, 9]]) p.beam(x, y, u, v, 3, SKY), p.beam(x * 0.7, y, u * 0.7, v, 1.2, WHITE); },
  gel: (p) => (p.ellipse(0, 3, 9, 6.5, c("#2fae66")), p.ellipse(-1, 0.6, 6.8, 5.8, c("#58e08a")), p.line(-4, -2, 0, -3, WHITE)),
  core: (p) => (p.poly([[0, -10], [6, -2], [4, 7], [0, 10], [-4, 7], [-6, -2]], c("#b9d234")), p.poly([[0, -10], [1, 1], [-1, 9], [-4, 7], [-6, -2]], c("#eef98a"))),
  axe: (p) => (p.beam(-8, 9, 5, -6, 3, WOOD), p.poly([[1, -10], [10, -3], [8, 3], [4, -1], [0, -5]], STEEL), p.line(9, -3, 7, 2, WHITE)),
  pick: (p) => (p.beam(-8, 9, 4, -5, 3, WOOD), p.beam(-4, -9, 4, -6, 3.4, STEEL2), p.beam(4, -6, 9, 4, 3.4, STEEL), p.circle(4, -6, 2.2, STEEL2)),
  chop: (p) => DRAW.axe(p),
  mine: (p) => DRAW.pick(p),
  clear: (p) => DRAW.sickle(p),
  sickle: (p) => { p.beam(-8, 9, -2, 2, 3.4, WOOD); for (let a = -2.7; a < 0.7; a += 0.05) p.circle(1 + Math.cos(a) * 7, -2 + Math.sin(a) * 6.4, 1.9 - Math.abs(a + 1.2) * 0.45, STEEL); },
  can: (p) => (p.rect(-4, -3, 10, 11, c("#8fa6bd")), p.rect(-4, -3, 10, 2, STEEL), p.beam(-4, 4, -10, -3, 2.4, STEEL2), p.circle(-10, -4, 2, GOLD), arc(p, 3, -4, 5, 1.8, Math.PI * 1.05, Math.PI * 1.95, STEEL2)),
  water: (p) => DRAW.can(p),
  fill: (p) => (DRAW.can(p), p.tri(1, -11, 4, -6, -2, -6, SKY)),
  shake: (p) => (p.rect(-1.5, 1, 3, 9, WOOD2), p.circle(0, -3, 7, LEAF), p.circle(-3, -2, 1.8, RED), p.circle(4, -5, 1.8, RED), p.line(-10, -4, -10, 2, WHITE), p.line(10, -4, 10, 2, WHITE)),
  sleep: (p) => (p.rect(-10, 1, 20, 5, c("#5d7fc0")), p.rect(-10, -2, 6, 4, WHITE), p.rect(-10, 6, 2, 4, WOOD2), p.rect(8, 6, 2, 4, WOOD2), p.beam(2, -9, 8, -9, 1.8, GOLD), p.beam(8, -9, 2, -3, 1.8, GOLD), p.beam(2, -3, 8, -3, 1.8, GOLD)),
  ship: (p) => (p.rect(-9, -2, 18, 11, WOOD), p.rect(-10, -6, 20, 5, PALE), p.circle(0, 2, 3, GOLD)),
  mail: (p) => (p.rect(-10, -7, 20, 14, c("#c9a86a")), p.rect(-9, -6, 18, 12, c("#fff3d8")), p.poly([[-9, -6], [9, -6], [0, 3]], c("#eed9ae")), p.line(-9, -6, 0, 3, WOOD2), p.line(9, -6, 0, 3, WOOD2), p.circle(0, 2, 2.6, RED)),
  read: (p) => (p.rect(-1.5, -2, 3, 12, WOOD2), p.rect(-9, -9, 18, 9, PALE), p.line(-6, -6, 6, -6, WOOD2), p.line(-6, -3, 3, -3, WOOD2)),
  bag: (p) => (p.circle(0, 3, 8, WOOD), p.rect(-6, -7, 12, 5, WOOD), p.rect(-8, -3, 16, 3, PALE), p.rect(-1.5, -2, 3, 5, GOLD), arc(p, 0, -7, 3.4, 1.6, Math.PI, Math.PI * 2, WOOD2)),
  coin: (p) => (p.circle(0, 0, 8.6, c("#c98a34")), p.circle(0, -0.6, 7, GOLD), p.rect(-1.4, -4.4, 2.8, 8, c("#c98a34"))),
  sun: (p) => { for (let a = 0; a < 6.28; a += 0.785) p.beam(Math.cos(a) * 7, Math.sin(a) * 7, Math.cos(a) * 10, Math.sin(a) * 10, 1.8, GOLD); p.circle(0, 0, 6, c("#ffe27a")); },
  moon: (p) => p.shade(-10, -10, 10, 10, (x, y) => (Math.hypot(x, y) < 8.6 && Math.hypot(x - 4.5, y + 3) > 7.4 ? c("#e6ecff") : 0)),
  harvest: (p) => (p.poly([[-3, -2], [5, -2], [2, 10], [0, 10]], c("#f28a3c")), p.beam(1, -2, -4, -9, 2.6, LEAF), p.beam(1, -2, 1, -10, 2.6, LEAF), p.beam(1, -2, 7, -8, 2.6, LEAF)),
  plant: (p) => (p.rect(-8, 6, 16, 4, WOOD2), p.beam(0, 6, 0, -2, 2.4, LEAF), p.ellipse(-4, -4, 4, 2.6, LEAF), p.ellipse(4, -6, 4, 2.6, c("#a7dc55"))),
  stoke: (p) => (p.beam(-9, 8, 8, 4, 3.6, WOOD), p.beam(-8, 4, 9, 8, 3.6, WOOD2), p.circle(0, -2, 4.6, c("#f5792a")), p.tri(0, -11, 4, -2, -4, -2, c("#f5792a")), p.circle(0, -1, 2.4, c("#ffe27a"))),
  wash: (p) => (drop(p, c("#4f9fcd"), c("#d8f4ff")), p.circle(-8, -5, 1.8, SKY), p.circle(8, -4, 1.8, SKY)),
  draw: (p) => (p.poly([[-8, -1], [8, -1], [6, 10], [-6, 10]], WOOD), p.rect(-8, -2, 16, 3, SKY), arc(p, 0, -2, 7, 1.8, Math.PI, Math.PI * 2, STEEL2)),
  pour: (p) => (p.poly([[-9, -4], [1, -9], [5, -1], [-5, 4]], WOOD), p.beam(4, -5, 7, 2, 3, SKY), p.circle(8, 6, 2.6, SKY), p.circle(3, 9, 1.7, SKY)),
  plank: (p) => (p.beam(-9, 5, 8, -3, 4.4, WOOD), p.beam(-8, -3, 9, 5, 4.4, PALE), p.line(-6, -3, 6, 3, WOOD)),
  coal: (p) => (p.circle(-3, 2, 6, c("#4a4250")), p.circle(4, 4, 4.6, c("#6a6074")), p.circle(-4, 0, 1.8, c("#8d84a0"))),
  shard: (p) => (p.poly([[-9, 7], [-5, -6], [0, 2], [-2, 8]], c("#c9764f")), p.poly([[2, 8], [4, -7], [10, 4]], c("#e2966c"))),
  stone: (p) => (p.circle(-2, 2, 7, c("#a7a6b8")), p.circle(5, 5, 4, c("#8a8898")), p.circle(-4, 0, 2, c("#d3d2de"))),
  fiber: (p) => { for (const x of [-6, -3, 0, 3, 6]) p.beam(x * 0.4, 9, x * 1.35, -8 + Math.abs(x) * 0.5, 1.7, x % 2 ? c("#7fb04f") : c("#4f8a45")); p.rect(-3.6, 1.5, 7.2, 2, c("#b9cf74")); },
  straw: (p) => { for (const x of [-6, -3, 0, 3, 6]) p.beam(x * 0.5, 9, x * 1.3, -8, 2, x % 2 ? c("#ecc874") : c("#d9ab54")); p.rect(-4, 1, 8, 2.4, RED); },
  seed: (p) => { for (const [x, y] of [[-5, 3], [3, 5], [0, -4], [6, -3]]) p.ellipse(x, y, 2.6, 3.4, PALE); },
  carrot: (p) => (p.poly([[-4, -3], [5, -3], [1, 10], [0, 10]], c("#f28a3c")), p.beam(0, -3, -3, -9, 2.4, LEAF), p.beam(1, -3, 5, -9, 2.4, LEAF)),
  tomato: (p) => (p.circle(0, 2, 7.4, c("#e2504d")), p.rect(-4, -6, 8, 2.4, LEAF), p.circle(-3, 0, 1.6, c("#ffb9b4"))),
  cabbage: (p) => (p.circle(0, 1, 8, c("#9fd76c")), p.circle(-1, 0, 4.6, c("#c8efa0")), p.line(0, -6, 0, 8, LEAF)),
  sunflower: (p) => (p.circle(0, 0, 9, GOLD), p.circle(0, 0, 4.4, WOOD2)),
  apple: (p) => (p.circle(-2, 2, 6.6, RED), p.circle(3, 2, 6.4, RED), p.beam(0, -4, 2, -10, 2, WOOD2), p.ellipse(5, -7, 3.4, 2, LEAF), p.circle(-4, 0, 1.6, c("#ffb9b4"))),
  roast: (p) => (p.beam(-9, 9, 9, -9, 2, WOOD), p.circle(-3, 3, 5, c("#b5662e")), p.circle(4, -4, 5, c("#d98a3c")), p.circle(-4, 1, 1.4, c("#ffd9a0")), p.circle(3, -6, 1.4, c("#fff1c8"))),
  cook: (p) => (p.beam(-9, 1, 9, -5, 2, WOOD2), p.circle(0, -2, 5, c("#d98a3c")), p.tri(-6, 10, 0, 2, 6, 10, c("#f5792a")), p.tri(-3, 10, 0, 5, 3, 10, c("#ffe27a"))),
  coat: (p) => (sword(p, -9, 9, -Math.PI / 4, 22, c("#c98a34"), c("#5a3614")), p.circle(6, 7, 3, c("#5a3614")), p.tri(6, 0, 9, 6, 3, 6, c("#5a3614"))),
  flame: (p) => (sword(p, -9, 9, -Math.PI / 4, 20, c("#ffe27a"), c("#f5792a")), p.tri(8, -11, 11, -2, 3, -3, c("#f5792a")), p.tri(1, -8, 4, 1, -4, 0, c("#ffb23e"))),
  ice: (p) => { for (const a of [0, 1.047, 2.094]) p.beam(Math.cos(a) * 9.5, Math.sin(a) * 9.5, -Math.cos(a) * 9.5, -Math.sin(a) * 9.5, 2.4, c("#bfeaff")); p.circle(0, 0, 3, WHITE); },
  eat: (p) => (p.circle(-1, 1, 8, RED), p.circle(7, -2, 4.4, c("#fff4d8")), p.beam(-1, -6, 1, -10, 2, WOOD2), p.circle(-4, -1, 1.8, c("#ffb9b4"))),
  till: (p) => DRAW.hoe(p),
  raze: (p) => (DRAW.pick(p), p.circle(-6, 9, 2.4, WOOD2), p.circle(6, 9, 2.8, WOOD2)),
  craft: (p) => (p.beam(-8, 9, 3, -3, 3.2, WOOD), p.beam(-3, -8, 8, 3, 6, STEEL2), p.beam(-3, -9, 8, 2, 2, STEEL)),
  lay: (p) => { for (const x of [-7, 0, 7]) p.rect(x - 1.5, -6, 3, 13, WOOD); p.rect(-10, -3, 20, 2.6, PALE), p.rect(-10, 2, 20, 2.6, PALE); },
  pump: (p) => (p.rect(-4, -4, 7, 13, WOOD), p.beam(-3, -6, 9, -9, 2.6, PALE), p.rect(3, -2, 6, 2.6, WOOD2), p.circle(8, 5, 2.6, c("#6fb8e0"))),
  dig: (p) => (p.beam(-9, -9, 1, 1, 2.8, WOOD), p.poly([[-2, 3], [4, -3], [9, 3], [9, 9], [3, 9]], STEEL), p.circle(-5, 7, 3.4, c("#4d3a29"))),
  rot: (p) => (p.rect(-9, -2, 18, 11, WOOD), p.rect(-9, 1, 18, 1.6, WOOD2), p.rect(-9, 5, 18, 1.6, WOOD2), p.ellipse(0, -4, 7, 3.4, c("#4d3a29")), p.beam(-2, -5, -6, -10, 2.4, LEAF), p.beam(1, -5, 5, -11, 2.4, c("#a7dc55"))),
  swing: (p) => (p.rect(-9, -8, 3, 17, WOOD), p.rect(6, -8, 3, 17, WOOD), p.poly([[-6, -5], [3, -8], [3, 6], [-6, 6]], PALE), p.rect(0, -1, 2, 2, GOLD)),
  place: (p) => (p.rect(-9, 7, 18, 3, LEAF), box(p, 0, 2, 5), arrow(p, 0, -8, 0, 1, 3, GOLD)),
  stow: (p) => (DRAW.bag(p), arrow(p, 0, -9, 0, 1, 3, GOLD)),
  light: (p) => (p.circle(-5, 5, 4.6, c("#8a8898")), p.circle(4, 6, 4, c("#a7a6b8")), p.tri(0, -11, 5, 1, -5, 1, c("#f5792a")), p.circle(0, -1, 2.6, c("#ffe27a"))),
  snuff: (p) => (flame(p, "#b52f3a", "#f5792a", "#ffd84a"), p.beam(-8, -8, 8, 8, 2.6, STEEL2)),
  rope: (p) => (arc(p, 0, 0, 7, 3.4, 0, 6.3, PALE), arc(p, 0, 0, 3, 2.4, 0, 6.3, WOOD), p.beam(6, 4, 10, 9, 2.6, PALE)),
  flint: (p) => (p.poly([[-8, 6], [-4, -6], [3, -8], [8, 2], [3, 8]], c("#6a6074")), p.poly([[-4, -6], [3, -8], [1, 1]], c("#a7a6b8"))),
  torch: (p) => (p.beam(-6, 10, 2, -2, 3.4, WOOD), p.circle(4, -5, 5, c("#f5792a")), p.circle(4, -5, 2.6, c("#ffe27a"))),
  campfire: (p) => DRAW.stoke(p),
  bench: (p) => (p.rect(-10, -5, 20, 5, PALE), p.rect(-8, 0, 3, 9, WOOD2), p.rect(5, 0, 3, 9, WOOD2), p.rect(-8, 4, 16, 2, WOOD)),
  crate: (p) => box(p, 0, 0, 8),
  uproot: (p) => DRAW.lift(p),
  rebuild: (p) => { for (const [x, y, w] of [[-10, 4, 9], [0, 4, 10], [-7, -2, 9], [3, -2, 7], [-10, -8, 8], [-1, -8, 9]]) p.rect(x, y, w, 5, x % 2 ? STEEL : STEEL2); },
  open: (p) => (p.poly([[-9, -3], [-7, -10], [7, -10], [9, -3]], WOOD), p.rect(-9, -3, 18, 3, c("#4a3a34")), p.rect(-9, 0, 18, 9, PALE), p.rect(-9, 0, 18, 2, WOOD2), p.rect(-2, 0, 4, 5, GOLD)),
  pail: (p) => DRAW.draw(p),
  tub: (p) => (p.rect(-7, -8, 14, 17, WOOD), p.rect(-8, -5, 16, 2, STEEL2), p.rect(-8, 4, 16, 2, STEEL2)),
  jar: (p) => (p.circle(0, 2, 7, c("#c9764f")), p.rect(-3, -8, 6, 5, c("#e2966c"))),
  hoe: (p) => (p.beam(-8, 9, 5, -7, 3, WOOD), p.poly([[2, -10], [10, -6], [10, -1], [7, -3], [1, -7]], STEEL), p.line(9, -5, 9, -2, WHITE)),
  seedCarrot: (p) => packet(p, "#f28a3c"),
  seedTomato: (p) => packet(p, "#e2504d"),
  seedCabbage: (p) => packet(p, "#9fd76c"),
  seedSunflower: (p) => packet(p, "#f4c24a"),
  tar: (p) => drop(p, c("#5a3614"), c("#ffd070")),
  wet: (p) => drop(p, c("#4f9fcd"), c("#d8f4ff")),
  heart: (p) => (p.circle(-4, -3, 5, RED), p.circle(4, -3, 5, RED), p.tri(-8.6, -1, 8.6, -1, 0, 9.5, RED), p.circle(-4.5, -4, 1.6, c("#ffb9b4"))),
  bolt: (p) => (p.poly([[2, -10], [-7, 2], [-1, 2], [-3, 10], [7, -3], [1, -3]], c("#a7dc55")), p.line(1, -8, -4, 0, c("#eaffb0"))),
  sound: (p) => (horn(p), arc(p, 1, 0, 5, 2, -0.9, 0.9, GOLD), arc(p, 1, 0, 9, 2, -0.8, 0.8, GOLD)),
  quiet: (p) => (horn(p), p.beam(4, -4, 10, 4, 2, RED), p.beam(10, -4, 4, 4, 2, RED)),
  bare: (p) => (p.rect(-6, -3, 12, 10, SKIN), p.rect(-6, 5, 12, 2, SKIN2), p.rect(-8, -1, 3, 6, SKIN), [-5, -2, 1, 4].forEach((x) => p.rect(x, -6, 2.4, 4, SKIN))),
  gear: (p) => { for (let a = 0; a < 6.28; a += 1.047) p.beam(0, 0, Math.cos(a) * 9.5, Math.sin(a) * 9.5, 4.4, STEEL2); p.circle(0, 0, 7, STEEL); p.circle(0, 0, 3, WOOD2); },
  save: (p) => (p.rect(-8, -9, 16, 18, c("#5d7fc0")), p.rect(-5, -9, 10, 6, STEEL), p.rect(1, -8, 3, 4, WOOD2), p.rect(-5, 1, 10, 8, WHITE), p.line(-3, 4, 3, 4, STEEL2)),
  load: (p) => (p.rect(-9, -5, 18, 13, PALE), p.rect(-9, -8, 8, 4, PALE), p.rect(-9, -2, 18, 10, GOLD), arrow(p, 0, 0, 0, 1, 4, WOOD2)),
  keys: (p) => { for (const [x, y] of [[-4, -7], [-11, 1], [-4, 1], [3, 1]]) p.rect(x, y, 7, 7, STEEL2), p.rect(x + 1, y, 5, 5, WHITE); },
  home: (p) => (p.tri(0, -10, 10, 0, -10, 0, RED), p.rect(-7, 0, 14, 9, PALE), p.rect(-2, 3, 4, 6, WOOD2)),
  play: (p) => p.tri(-5, -9, 9, 0, -5, 9, LEAF),
  menu: (p) => { for (const y of [-7, -1, 5]) p.rect(-9, y, 18, 3.4, WOOD); },
  back: (p) => arrow(p, 0, 0, -1, 0, 7, GOLD),
  undo: (p) => (arc(p, 0, 1, 6, 3, -2.6, 1.6, GOLD), p.tri(-11, -1, -2, -1, -6.5, -8, GOLD)),
  dice: (p) => { p.rect(-8, -8, 16, 16, WHITE), p.rect(-8, 5, 16, 3, STEEL2); for (const [x, y] of [[-4, -4], [4, -4], [0, 0], [-4, 3], [4, 3]]) p.circle(x, y, 1.6, RED); },
  mouse: (p) => (p.ellipse(0, 1, 6.6, 9, WHITE), p.rect(-0.6, -8, 1.4, 7, STEEL2), p.rect(-1.6, -6, 3.4, 4, GOLD)),
  shirt: (p) => (p.poly([[-4, -8], [4, -8], [10, -3], [7, 2], [5, 0], [5, 9], [-5, 9], [-5, 0], [-7, 2], [-10, -3]], c("#5d7fc0")), p.poly([[-3, -8], [3, -8], [0, -3]], SKIN), p.rect(-5, 4, 10, 2, WOOD2)),
};
/** 3D 모델에서 찍은 것이 있는 이름. 매끈하게, 조금 크게 보인다. */
const shot = new Set<string>();
/** 모델에서 찍은 그림으로 바꿔 건다. 물건과 연장이 여기에 든다. */
export function usePhotos(list: Record<string, string>): void {
  for (const [k, v] of Object.entries(list)) shot.add(k), document.documentElement.style.setProperty(`--i-${k}`, `url(${v})`);
}
/** 그림이 늦게 찍히는 것(작물)의 이름과, 찍어 달라고 하는 곳. */
const later = new Set<string>();
let ask: (n: string) => void = () => {};
export const photoLater = (names: string[], f: (n: string) => void): void => (names.forEach((n) => later.add(n)), void (ask = f));
const photo = (n: string): boolean => shot.has(n) || (later.has(n) && (ask(n), true));
/** 아이콘 하나의 글월. 크기는 1배(24)나 2배(48). */
export const icon = (n: Icon, k: 1 | 2 = 1): string => `<i class="ic${k === 2 ? " big" : ""}${photo(n) ? " photo" : ""}" style="background-image:var(--i-${n})"></i>`;

/** 둥근 단추: 나무 테에 양피지. */
const coin = (d: number, on: boolean) => paint(d, d, d / 2, d / 2, (p) => p.shade(-d / 2, -d / 2, d / 2, d / 2, (x, y) => {
  const r = d / 2 - Math.hypot(x, y);
  if (r < 0.3) return 0;
  if (r < 1.4 || (r > 3.6 && r < 4.6)) return c(INK);
  if (r < 3.7) return y < -x * 0.4 ? PALE : WOOD;
  return on ? (r < 6.5 ? c("#e9a94e") : c("#ffd27a")) : y > 0 && r < 6.4 ? c("#e9d5ae") : noise2(x / 3, y / 3, 5) > 0.72 ? c("#f6e6c4") : c("#fff4d8");
}));
/** 네모 판 (가장자리 5칸을 늘리지 않는다). */
const panel = (body: string, low: string, rim: number, rim2: number) => paint(16, 16, 0, 0, (p) => p.shade(0, 0, 16, 16, (x, y) => {
  const u = Math.min(x, 15 - x), v = Math.min(y, 15 - y), e = Math.min(u, v);
  if (u + v < 2) return 0;
  if (e < 1 || u + v < 3) return c(INK);
  if (e < 3) return u + v < 5 ? GOLD : y < 8 && v <= u ? rim : rim2;
  return e < 4 ? c(low) : c(body);
}));
/** 막대의 속: 위는 밝고 아래는 어둡다. */
const fill = (a: string, b: string, d: string) => paint(8, 8, 0, 0, (p) => p.shade(0, 0, 8, 8, (_x, y) => c(y < 2 ? a : y < 5 ? b : d)));

/** 도넛 판: 고른 조각이 없으면(on이 -1) 판 전체, 있으면 그 조각만 그린다. 판은 거의 비치게, 고른 조각만 진하게 겹쳐 쓴다. */
/** 화면 크기에 맞춘 배율 (main.ts의 size가 정한다). 1280x720을 1로 본다. */
export const HUD = { k: 1 };
export const DONUT = { size: 164, out: 81, mid: 61, hole: 41 };
const donuts = new Map<string, string>();
export function donut(n: number, on = -1): string {
  const key = `${n}|${on}`, { size, out, hole } = DONUT, old = donuts.get(key);
  if (old) return old;
  const step = (Math.PI * 2) / n, pix = paint(size, size, size / 2, size / 2, (p) => p.shade(-size / 2, -size / 2, size / 2, size / 2, (x, y) => {
    const r = Math.hypot(x, y);
    if (r > out) return 0;
    if (r < hole) return 0;
    const a = (Math.atan2(x, -y) + Math.PI * 2 + step / 2) % (Math.PI * 2), k = Math.floor(a / step) % n, d = Math.min(a % step, step - (a % step)) * r;
    if (on >= 0 && k !== on) return 0;
    if (r > out - 1.4 || r < hole + 1.2 || (n > 1 && d < 1)) return c(INK);
    if (on >= 0) return r > out - 4 ? c("#e2604f") : c("#ffd27a");
    return r > out - 4 ? WHITE : c("#fff4d8");
  }));
  const made = url(pix);
  donuts.set(key, made);
  return made;
}

/** 그림들을 화면 전체의 변수로 건다. */
export function dressUi(): void {
  const s = document.documentElement.style, set = (k: string, p: Pix) => s.setProperty(`--${k}`, url(p));
  for (const [k, f] of Object.entries(DRAW)) set(`i-${k}`, outline(paint(24, 24, 12, 12, f), c(INK)));
  set("slot", panel("#e9d3a8", "#c9ad7c", c("#8a5a3c"), c("#a9744c")));
  set("slot-on", panel("#fff0c0", "#ffd98a", c("#d9485a"), c("#e2604f")));
  for (const d of [28]) set(`coin${d}`, coin(d, false)), set(`coin${d}on`, coin(d, true));
  set("panel", panel("#fff4d8", "#ead6ae", PALE, WOOD));
  set("panel-on", panel("#ffd98a", "#eeb458", GOLD, c("#c98a34")));
  set("panel-no", panel("#d6cbd0", "#c0b4bc", c("#b4a7b0"), c("#97899a")));
  set("trough", panel("#3a2a40", "#2c2032", PALE, WOOD));
  set("fill-health", fill("#ffaca0", "#e65c64", "#b83a4c"));
  set("fill-stamina", fill("#e6ffa0", "#a7dc55", "#6fae3c"));
  set("fill-foe", fill("#b4ffc4", "#58e08a", "#2fae66"));
}
/** 어림한 시간: 1분 30초가 넘으면 분으로 적는다. */
export const about = (s: number): string => (s > 90 ? `${Math.round(s / 60)}분` : `${Math.ceil(s)}초`);
/** 분류 태그를 화면에 적는 꼴. 첫째가 큰 분류다. */
export const chips = (tags: string[]): string => `<div class="tags">${tags.map((k, i) => `<u${i ? "" : ' class="main"'}>${k}</u>`).join("")}</div>`;
