// 물건과 작물의 표. 새 물건은 ITEMS에 한 줄, 새 작물은 crops.ts에 한 줄을 더하면 가방, 출하, 먹기, 땔감, 저장에 저절로 들어간다.
import { type Bed, type Crop, type CropDef, CROPS, fed, isCrop, type Seed, worthOf } from "./crops";
import type { Furn } from "./furnish";
import type { Kind } from "./types";
import { inWood, WOOD_KEYS, type Wood, type Wooden, WOODS } from "./woods";
import type { Floor } from "./tiles";
import type { Rich } from "./manure";
export { type Crop, type CropDef, CROPS, isCrop };

export interface ItemDef {
  name: string;
  /** 출하 상자의 값 (골드). */
  price: number;
  about: string;
  /** 먹으면 되찾는 체력. raw면 구울 수 있다. */
  food?: number; raw?: boolean;
  /** 마시는 약. 되찾는 마나와, 몸을 데우는가. 배고플 때 저절로 먹는 것에는 들지 않는다. */
  drink?: boolean; mana?: number; warm?: boolean;
  /** 땔감으로 더 타는 시간 (초). */
  fuel?: number;
  /** 땅에 놓으면 되는 물건의 종류. */
  place?: Kind;
  /** 놓으면 작물을 심는 자리가 된다. */
  bed?: Bed;
  /** 칸에 맞춰 놓는 것의 이름(tiles.ts의 TILES)과, 바닥에 까는 길. */
  tile?: string; floor?: Floor;
  /** 집 안에 놓는 가구. */
  furn?: Furn;
  /** 밭에 섞는 거름. */
  rich?: Rich;
  /** 무슨 나무인가와, 나무를 뺀 물건의 이름. */
  wood?: Wood; base?: WoodenBase;
  /** 심으면 자라는 작물과, 주문할 때의 값. */
  seed?: Crop; cost?: number;
}
const item = <T extends Record<string, ItemDef>>(t: T): { [K in keyof T]: ItemDef } => t;
const GOODS = item({
  roast: { name: "구운 음식", price: 50, food: 45, about: "모닥불에 구웠다" },
  kebab: { name: "채소 꼬치구이", price: 85, food: 70, about: "채소 셋을 꿰어 노릇하게 구웠다" },
  kebabMush: { name: "버섯 꼬치구이", price: 95, food: 75, about: "버섯 셋을 꿰어 구웠다. 향이 짙다" },
  kebabFruit: { name: "과일 꼬치구이", price: 90, food: 65, about: "과일 셋을 꿰어 구웠다. 달고 따뜻하다" },
  meat: { name: "생고기", price: 18, raw: true, about: "야생동물에게서 얻은 고기. 모닥불에 굽는다" },
  potion: { name: "회복 물약", price: 20, food: 60, drink: true, about: "약초를 달인 붉은 물약. 마시면 상처가 아문다" },
  manaPotion: { name: "마나 물약", price: 20, mana: 50, drink: true, about: "푸른 별꽃을 우린 물약. 마시면 마나가 찬다" },
  warmPotion: { name: "온기 물약", price: 15, food: 10, warm: true, drink: true, about: "생강과 꿀을 넣은 물약. 마시면 몸이 한동안 따뜻하다" },
  steak: { name: "고기 구이", price: 60, food: 65, about: "모닥불에 구운 두툼한 고기" },
  feather: { name: "검은 깃털", price: 4, about: "까마귀의 깃털. 가볍고 윤이 난다" },
  hide: { name: "가죽", price: 24, about: "고라니나 멧돼지의 털가죽" },
  fang: { name: "고라니 송곳니", price: 20, about: "뿔 대신 길게 자란 송곳니" },
  tusk: { name: "멧돼지 엄니", price: 22, about: "휘어 올라간 단단한 엄니" },
  pelt: { name: "곰 가죽", price: 120, about: "두껍고 무거운 곰의 털가죽" },
  claw: { name: "곰 발톱", price: 26, about: "손가락보다 긴 발톱" },
  gel: { name: "젤리", price: 8, about: "슬라임이 남긴 끈적한 덩어리" },
  core: { name: "코어", price: 45, about: "슬라임의 속에 있던 결정" },
  coal: { name: "숯", price: 10, fuel: 300, about: "오래 타는 땔감" },
  stick: { name: "나뭇가지", price: 2, fuel: 40, about: "꼬치를 깎거나 횃불과 모닥불을 만든다" },
  firewood: { name: "장작", price: 5, fuel: 160, about: "통나무를 도끼로 쪼갠 것. 땔감으로 쓴다" },
  skewer: { name: "꼬치", price: 2, about: "나뭇가지를 깎아 만들었다. 모닥불에서 재료를 꿰어 굽는다" },
  straw: { name: "짚", price: 2, fuel: 30, tile: "mulch", about: "밀이나 벼 같은 곡식의 마른 줄기. 밭에 깔면 물이 이틀 가고 무더위에도 마르지 않는다. 대신 불이 쉽게 번진다" },
  coop: { name: "닭장", price: 60, tile: "coop", about: "문으로 걸어 들어가는 닭의 집. 다섯 칸에 세 칸을 차지한다. 비어 있으면 거두어 다른 데로 옮긴다" },
  barn: { name: "외양간", price: 120, tile: "barn", about: "염소와 양의 집. 일곱 칸에 다섯 칸을 차지한다. 건초통과 물통이 있다. 비어 있으면 거두어 다른 데로 옮긴다" },
  barnPlan: { name: "외양간 설계도", price: 80, about: "작업대에서 외양간 하나를 만들 때 쓴다" },
  shears: { name: "양털 가위", price: 25, about: "털이 다 자란 양의 털을 깎는다. 가지고 있으면 된다" },
  milk: { name: "염소젖", price: 45, food: 25, about: "갓 짠 염소젖. 그대로 마신다" },
  wool: { name: "양털", price: 60, about: "막 깎은 폭신한 털" },
  litter: { name: "헌 짚", price: 1, about: "외양간 바닥에서 걷어 낸 짚. 퇴비통에 넣는다" },
  coopPlan: { name: "닭장 설계도", price: 40, about: "작업대에서 닭장 하나를 만들 때 쓴다" },
  egg: { name: "계란", price: 25, raw: true, about: "갓 낳은 계란. 모닥불에 굽는다. 둥지에 두고 나오면 암탉이 품기도 한다" },
  friedEgg: { name: "구운 계란", price: 45, food: 50, about: "노른자가 살짝 익은 계란" },
  hay: { name: "건초", price: 3, fuel: 30, about: "말린 풀. 염소와 양이 좋아한다. 손에 들고 있으면 따라온다" },
  feed: { name: "모이", price: 2, about: "곡식 낟알을 섞은 닭의 먹이. 손에 들고 있으면 닭이 모여든다" },
  fiber: { name: "섬유", price: 1, fuel: 24, about: "잡초와 부들에서 얻는 질긴 풀잎. 끈과 횃불을 만들고, 퇴비통에 넣는다" },
  compost: { name: "퇴비", price: 6, rich: "compost", about: "밭에 섞으면 자라는 날이 4분의 1쯤, 적어도 하루 줄어든다. 한 칸에 하나를 쓰고, 수확하면 사라진다" },
  ash: { name: "재", price: 1, rich: "ash", about: "풀이 타고 남은 것. 밭에 섞으면 추가 수확이 나올 가능성이 커진다. 수확하면 사라진다" },
  composter: { name: "퇴비통", price: 20, tile: "composter", about: "섬유, 짚, 헌 짚, 남는 작물을 넣으면 3일 뒤 같은 수의 퇴비가 된다. 30개까지 들어간다" },
  stone: { name: "돌", price: 3, about: "바위에서 캔 돌" },
  shard: { name: "항아리 조각", price: 1, about: "깨진 항아리에서 나온 조각. 다시 구우면 항아리가 된다" },
  arrow: { name: "화살", price: 2, about: "활로 쏜다. 박힌 것은 가까이 가면 도로 줍는다. 불길을 지나면 불이 붙는다" },
  rope: { name: "끈", price: 6, about: "섬유나 짚을 꼬아 만든 끈" },
  flint: { name: "부싯돌", price: 8, about: "모닥불, 횃불, 마른 풀과 짚, 기름에 불을 붙인다. 닳지 않는다" },
  torch: { name: "횃불", price: 6, place: "torch", about: "땅에 놓고 불을 붙인다. 끄면 남은 만큼 다시 쓴다" },
  campfire: { name: "모닥불", price: 14, place: "campfire", about: "땅에 놓고 불을 붙인다. 굽고, 숯을 만든다. 땔감을 넣으면 오래 간다" },
  dike: { name: "낮은 돌담", price: 8, tile: "dike", about: "칸에 맞춰 놓고, 끌면 한 줄로 놓는다. 타지 않고 튼튼하며 물도 막는다" },
  scare: { name: "허수아비", price: 14, tile: "scare", about: "세우면 둘레 6칸의 밭에 까마귀가 내려앉지 않는다. 불에 잘 탄다" },
  lamp: { name: "등불 기둥", price: 18, tile: "lamp", about: "밤이 되면 저절로 켜져 둘레를 밝힌다. 비에 꺼지지 않는다" },
  trough: { name: "홈통", price: 5, fuel: 50, tile: "trough", about: "이으면 물이 흐르고, 옆에 붙은 밭을 적신다. 양동이로 붓거나 손펌프에 잇는다. 밟고 넘어갈 수 있다" },
  sluice: { name: "홈통 마개", price: 9, fuel: 60, tile: "sluice", about: "홈통 사이에 두고 여닫는다. 끝에 달고 열면 물이 땅으로 쏟아진다" },
  pump: { name: "손펌프", price: 40, tile: "pump", about: "연못가에 세우고 펌프질한다. 이어진 홈통이나 곁에 둔 그릇에 물이 담긴다" },
  wheel: { name: "물레방아", price: 120, tile: "wheel", about: "연못가에 세우면 아침마다 저절로 돌아 이어진 홈통에 물을 올린다. 연못이 얼면 멈춘다" },
  pave: { name: "돌길", price: 3, floor: "pave", about: "바닥에 깐다. 끌면 넓게 깔린다. 풀이 나지 않아 불이 건너오지 못하고, 걸음이 조금 빨라진다" },
  gravel: { name: "자갈길", price: 1, floor: "gravel", about: "돌 하나로 넉넉히 깐다. 돌길처럼 풀이 나지 않고 걸음이 조금 빨라진다" },
  saw: { name: "톱질대", price: 24, place: "saw", about: "가까이 서면 통나무를 잘라 판자로 만들 수 있다" },
  tub: { name: "큰 통", price: 28, place: "water", about: "참나무로만 만든다. 물이나 기름을 24kg까지 담는다" },
  jar: { name: "항아리", price: 10, place: "jar", about: "담아서 던지면 깨지며 쏟아진다" },
  paddy: { name: "논둑", price: 4, bed: "paddy", about: "갈아 둔 빈 밭에 놓으면 물이 고여 논이 된다. 물을 주지 않아도 된다" },
  log: { name: "버섯 재배목", price: 12, bed: "log", about: "빈 땅에 놓고 버섯을 심는다. 물을 주지 않아도 된다" },
  bed: { name: "침대", price: 40, furn: { model: "in-bed", kind: "stand", bed: true }, about: "누우면 다음 날 아침이 된다" },
  bedRed: { name: "붉은 이불 침대", price: 44, furn: { model: "in-bed-red", kind: "stand", bed: true }, about: "누우면 다음 날 아침이 된다" },
  table: { name: "식탁", price: 24, furn: { model: "in-table-plain", kind: "stand" }, about: "넷이 둘러앉을 만한 나무 식탁" },
  chair: { name: "의자", price: 12, furn: { model: "in-chair", kind: "stand", seat: true }, about: "앉으면 스태미나가 빨리 찬다" },
  stool: { name: "걸상", price: 8, furn: { model: "in-stool", kind: "stand", seat: true }, about: "등받이가 없는 작은 의자" },
  dresser: { name: "서랍장", price: 28, furn: { model: "in-drawers", kind: "stand" }, about: "서랍 셋에 꽃병을 올려 두었다" },
  wardrobe: { name: "옷장", price: 40, furn: { model: "in-wardrobe", kind: "stand" }, about: "키보다 높은 두 짝 문의 옷장" },
  bookcase: { name: "책장", price: 36, furn: { model: "in-books", kind: "stand" }, about: "네 칸에 책이 가득하다" },
  counter: { name: "조리대", price: 38, furn: { model: "in-kitchen", kind: "stand" }, about: "돌 상판에 냄비와 도마가 놓여 있다" },
  hearth: { name: "벽난로", price: 60, furn: { model: "in-hearth", kind: "stand", fire: true }, about: "늘 불이 타며 방을 밝힌다" },
  houseplant: { name: "화초", price: 14, furn: { model: "in-plant", kind: "stand" }, about: "잎이 길게 뻗은 화초. 물을 주지 않아도 된다" },
  rug: { name: "붉은 깔개", price: 26, furn: { model: "in-rug", kind: "rug" }, about: "바닥에 깐다. 위에 가구를 놓아도 된다" },
  rugBlue: { name: "푸른 깔개", price: 26, furn: { model: "in-rug-blue", kind: "rug" }, about: "바닥에 깐다. 위에 가구를 놓아도 된다" },
  rugGreen: { name: "초록 깔개", price: 26, furn: { model: "in-rug-green", kind: "rug" }, about: "바닥에 깐다. 위에 가구를 놓아도 된다" },
  picture: { name: "들판 그림", price: 18, furn: { model: "in-picture-0", kind: "wall" }, about: "벽에 거는 그림" },
  pictureSea: { name: "바다 그림", price: 18, furn: { model: "in-picture-1", kind: "wall" }, about: "벽에 거는 그림" },
  sconce: { name: "벽 등잔", price: 12, furn: { model: "in-lamp", kind: "wall", lamp: true }, about: "벽에 걸면 밤마다 저절로 켜진다" },
  pot: { name: "화분", price: 8, bed: "pot", about: "빈 땅에 놓고 추위에 약한 작물을 심는다. 어느 계절에나 자란다" },
});
/** 나무마다 따로 있는 것: 이름, 값, 쓰임. */
const WOODEN = item({
  trunk: { name: "통나무", price: 10, fuel: 260, place: "log", about: "톱질대에서 자르면 판자 3개가 된다. 땅에 놓고 도끼로 치면 장작이 된다" },
  plank: { name: "판자", price: 4, fuel: 90, about: "작업대에서 물건을 만드는 재료" },
  bench: { name: "작업대", price: 30, place: "bench", about: "가까이 서면 나무로 된 물건을 만들 수 있다" },
  crate: { name: "상자", price: 15, place: "crate", about: "쌓거나 밟고 올라설 수 있다" },
  chest: { name: "보관 상자", price: 34, place: "chest", about: "가방의 물건을 넣어 둔다. 48칸이고, 한 칸에 같은 것이 몇 개든 들어간다" },
  rail: { name: "울타리", price: 4, fuel: 60, tile: "rail", about: "칸에 맞춰 놓고, 끌면 한 줄로 놓는다. 이웃한 것끼리 이어진다" },
  gate: { name: "울타리 문", price: 10, fuel: 80, tile: "gate", about: "울타리 사이에 놓는다. 여닫을 수 있다" },
  pail: { name: "양동이", price: 12, place: "pail", about: "물이나 기름을 담아 옮긴다" },
});
export type WoodenBase = keyof typeof WOODEN;
export const WOODEN_KEYS = Object.keys(WOODEN) as WoodenBase[];
const woods = Object.fromEntries(WOODEN_KEYS.flatMap((k) => WOOD_KEYS.map((w) => [inWood(k, w), { ...WOODEN[k], name: `${WOODS[w].name} ${WOODEN[k].name}`, wood: w, base: k, ...(WOODEN[k].fuel && { fuel: Math.round((WOODEN[k].fuel! * WOODS[w].last) / 10) * 10 }) }]))) as Record<Wooden<WoodenBase>, ItemDef>;
/** 여러 물건을 한데 부르는 이름. 제작 재료에 쓰면 그 가운데 아무것이나 된다. */
export type Tag = "#trunk" | "#plank" | "#veg" | "#mush" | "#fruit" | "#fiber";
export const TAG_NAMES: Record<Tag, string> = { "#trunk": "아무 통나무", "#plank": "아무 판자", "#veg": "아무 채소", "#mush": "아무 버섯", "#fruit": "아무 과일", "#fiber": "섬유나 짚" };
type Goods = keyof typeof GOODS;
export type Item = Goods | Wooden<WoodenBase> | Crop | Seed;
const span = (c: CropDef): string => `${fed(c.bed) ? "" : "물을 주면 "}${c.days}일 만에 다 자란다${c.again && c.again !== c.days ? `. 그 뒤 ${c.again}일마다 다시 수확한다` : ""}`;
const grown = Object.fromEntries((Object.keys(CROPS) as Crop[]).flatMap((k) => {
  const c = CROPS[k], { cost, ...worth } = worthOf(k);
  return [
    [c.seed, { name: `${c.name} ${c.form === "tree" || c.form === "shrub" ? "묘목" : "씨앗"}`, price: Math.round(cost * 0.4), cost, seed: k, about: span(c) }],
    [k, { name: c.name, ...worth, about: c.about }],
  ] as [string, ItemDef][];
})) as Record<Crop | Seed, ItemDef>;
export const ITEM: Record<Item, ItemDef> = { ...grown, ...woods, ...GOODS };
export const ALL = Object.keys(ITEM) as Item[];
export type Bag = Record<Item, number>;
export const emptyBag = (): Bag => Object.fromEntries(ALL.map((k) => [k, 0])) as Bag;
export const SEEDS = ALL.filter((k) => ITEM[k].seed);
/** 구우면 되는 것. */
export const cooked = (k: Item): Item => (k === "meat" ? "steak" : k === "egg" ? "friedEgg" : "roast");
export const RAW = ALL.filter((k) => ITEM[k].raw);
export const FUELS = ALL.filter((k) => ITEM[k].fuel).sort((a, b) => ITEM[a].fuel! - ITEM[b].fuel!);
/** 알아서 먹을 때의 차례: 많이 채우는 것부터. */
/** 먹으면 몸이 데워지는 것: 갓 구운 음식. */
export const warming = (k: Item): boolean => k === "roast" || k === "steak" || k === "friedEgg" || !!ITEM[k].warm || k.startsWith("kebab");
export const MEALS = ALL.filter((k) => ITEM[k].food && !ITEM[k].drink).sort((a, b) => ITEM[b].food! - ITEM[a].food!);
/** 태그에 드는 물건. */
const veg = new Set(["root", "leaf", "fruit", "bean"]);
export const TAGS: Record<Tag, Item[]> = {
  "#trunk": WOOD_KEYS.map((w) => inWood("trunk", w)), "#plank": WOOD_KEYS.map((w) => inWood("plank", w)),
  "#fiber": ["fiber", "straw"],
  "#veg": (Object.keys(CROPS) as Crop[]).filter((k) => veg.has(CROPS[k].sort) && ITEM[k].raw), "#mush": (Object.keys(CROPS) as Crop[]).filter((k) => CROPS[k].sort === "mushroom"), "#fruit": (Object.keys(CROPS) as Crop[]).filter((k) => CROPS[k].sort === "orchard"),
};
export const isTag = (k: string): k is Tag => k in TAGS;
/** 재료 하나로 쓸 수 있는 물건들. 태그면 싼 것부터다: 귀한 것을 모르는 사이에 쓰지 않는다. */
export const anyOf = (k: Item | Tag): Item[] => (isTag(k) ? [...TAGS[k]].sort((a, b) => ITEM[a].price - ITEM[b].price) : [k]);
