// 플레이어의 외형: 칸마다 부품 하나, 채널마다 색 하나. 저장하고 주고받는 것은 이 자료뿐이다.
import { BASE, type Channel } from "./art/dye";

export type Slot = "face" | "brow" | "mouth" | "mark" | "hair" | "bang" | "ear" | "beard" | "top" | "bottom" | "shoes" | "hat" | "deco" | "extra" | "held";
export interface Look { parts: Record<Slot, string>; colors: Record<Channel, string>; /** 키 (1이 보통). */ size: number }
export const NONE = "";
/** 키의 폭. 부딪히는 크기는 그대로라 놀이에는 영향이 없다. */
export const SIZE = [0.9, 1.06] as const;
/** near는 꾸미는 화면에서 어디를 비출지, colors는 함께 고르는 색. */
export interface SlotDef { slot: Slot; name: string; near: "head" | "face" | "back" | "chest" | "legs" | "feet" | "all"; colors: Channel[]; items: [string, string][] }
const list = (slot: Slot, name: string, near: SlotDef["near"], colors: Channel[], items: string, none = ""): SlotDef => ({
  slot, name, near, colors, items: [...(none ? [[NONE, none] as [string, string]] : []), ...items.split(",").map((q) => q.trim().split(":")).map(([k, n]) => [`${slot}-${k}`, n] as [string, string])],
});
export const SLOTS: SlotDef[] = [
  list("face", "눈", "face", ["eye", "eye2"], "round:동그란,sharp:올라간,sleepy:처진,calm:차분한,bold:굳센,lash:긴 속눈썹,under:아래 속눈썹,slit:실눈,fierce:매서운,half:반쯤 감은,cat:고양이,small:작은,tired:지친"),
  list("brow", "눈썹", "face", ["hair"], "soft:부드러운,flat:곧은,low:낮은,thick:짙은,arch:둥근,angry:찌푸린,worry:걱정스런,short:짧은,long:긴,split:흉 진", "없음"),
  list("mouth", "입", "face", [], "smile:미소,line:다문,small:작은,grin:활짝,frown:시무룩,open:벌린,cat:고양이,smirk:비웃음,fang:송곳니,pout:도톰한", "없음"),
  list("mark", "표식", "face", ["accent"], "freckle:주근깨,scar:눈의 흉터,cheek:뺨의 흉터,mole:눈물점,beauty:입가의 점,blush:홍조,paint:얼굴 칠,tears:눈물 문양,rune:이마 문양,stripe:코의 흉터,tape:반창고", "없음"),
  list("beard", "수염", "face", ["hair"], "mustache:콧수염,goatee:턱수염,side:구레나룻,full:덥수룩한,long:긴 수염", "없음"),
  list("ear", "귀", "head", ["skin"], "ring:귀걸이,elf:뾰족한,long:긴 귀,fin:지느러미", "보통"),
  list("bang", "앞머리", "head", ["hair"], "short:옆으로 넘긴,bob:가지런한,blunt:일자,twin:내린,long:긴,pony:가벼운,braid:가른,curtain:커튼,wave:굽이친,part:옆가르마,veil:한쪽 눈 덮은,thin:성긴,curly:곱슬,spiky:삐죽,point:세모꼴,choppy:짧게 끊은,bun:동그란,crop:짧은,lock:한 가닥,back:뒤로 넘긴", "없음"),
  list("hair", "뒷머리", "back", ["hair", "accent"], "short:덥수룩,bob:단발,crop:짧게 친,shaved:바짝 깎은,bald:민머리,part:턱선,long:긴 생머리,wave:물결,half:반묶음,pony:높이 묶은,low:낮게 묶은,side:옆으로 묶은,twin:양갈래,ringlet:말아 내린,braid:땋은,braids:양 갈래 땋은,crown:땋아 두른,bun:올린,curly:곱슬,puff:부푼,spiky:삐죽,wolf:늑대 갈기,mohawk:모히칸"),
  list("top", "윗옷", "chest", ["top", "trim", "accent"], "tunic:모험가,robe:로브,ranger:사냥꾼,sailor:세일러,overall:멜빵,plate:기사 갑옷,coat:귀족 외투,bodice:마을 옷,gambeson:누비옷,smith:대장장이,traveler:여행자,vest:조끼,leather:가죽 갑옷,priest:사제복,shirt:셔츠,dress:드레스,knit:털스웨터"),
  list("bottom", "아래옷", "legs", ["bottom", "accent"], "shorts:반바지,skirt:치마,pants:긴바지,long:긴 치마,breeches:무릎바지,baggy:통바지,plate:다리 갑옷,tights:붙는 바지,layer:겹치마,patched:기운 바지"),
  list("shoes", "신발", "feet", ["shoe", "accent"], "boots:장화,leather:단화,greaves:정강이받이,tall:긴 장화,sandals:샌들,fur:털신,pointed:뾰족 신,socks:구두와 양말,cuffed:접은 장화", "맨발"),
  list("hat", "모자", "head", ["hat", "accent"], "straw:밀짚모자,witch:마법사 모자,hood:두건,helm:투구,feather:깃털 모자,beret:베레모,tricorn:삼각모,elf:요정 모자,scarf:머릿수건,band:머리띠,cat:고양이 귀,rabbit:토끼 귀,horns:뿔,flowers:화관,circlet:작은 관,crown:왕관", "없음"),
  list("deco", "얼굴 장식", "face", ["accent"], "glasses:네모 안경,round:둥근 안경,monocle:외알 안경,patch:안대,mask:눈가면,goggles:고글,veil:입가리개", "없음"),
  list("extra", "목과 등", "chest", ["cloak", "accent"], "scarf:목도리,cape:긴 망토,mantle:짧은 망토,fur:털 목도리,necklace:목걸이,pack:배낭,quiver:화살통,shield:등에 멘 방패", "없음"),
  { slot: "held", name: "도구", near: "all", colors: [], items: [[NONE, "맨손"], ["held-sword", "검"], ["held-hoe", "괭이"]] },
];
/** 꾸미는 화면의 갈래. */
export const TABS: { id: string; name: string; slots: Slot[] }[] = [
  { id: "preset", name: "차림", slots: [] }, { id: "body", name: "몸", slots: [] },
  { id: "hair", name: "머리", slots: ["bang", "hair"] }, { id: "face", name: "얼굴", slots: ["face", "brow", "mouth", "mark", "beard", "ear"] },
  { id: "wear", name: "옷", slots: ["top", "bottom", "shoes"] }, { id: "deco", name: "꾸밈", slots: ["deco", "extra"] },
];
/** 꾸미기에서 고르지 않는 칸. 머리에 쓰는 것은 나중에 장비로 들어간다 (모델과 맞춤 규칙은 그대로 둔다). 도구는 손에 든 것을 따른다. */
export const GEAR = new Set<Slot>(["hat", "held"]);
export const COLORS: { channel: Channel; name: string; items: string[] }[] = [
  { channel: "skin", name: "피부", items: ["#ffe6d4", "#ffdcc4", "#fbcaa8", "#eeb48c", "#e0a37c", "#b57a58", "#94603f", "#6a4434"] },
  { channel: "hair", name: "머리", items: ["#f3d27a", "#d99a4e", "#e0705a", "#a8483c", "#8a5a48", "#5f4438", "#4a4260", "#eceaf4", "#b8b4c4", "#f0a6b8", "#b9a4ec", "#8fc7e8", "#5e86c4", "#7fbf8a"] },
  { channel: "eye", name: "눈", items: ["#3f9fd8", "#5bb36a", "#c98a2e", "#8a5a3c", "#c9506e", "#8a62cc", "#6c7488", "#3fb0a4"] },
  { channel: "eye2", name: "왼쪽 눈", items: ["#3f9fd8", "#5bb36a", "#c98a2e", "#8a5a3c", "#c9506e", "#8a62cc", "#6c7488", "#3fb0a4"] },
  { channel: "top", name: "윗옷", items: ["#4f8fd0", "#3f5f9e", "#5b4f8f", "#c85d74", "#a84040", "#e58a5a", "#f0c75e", "#6fb58a", "#5d8a78", "#5a5676", "#8a6a52", "#e8e2ec"] },
  { channel: "trim", name: "안감", items: ["#f6f2ff", "#f3e6cc", "#d8c4a4", "#b9cbe0", "#f0c8cf", "#c8dcc0", "#5a5676", "#6d4f48"] },
  { channel: "bottom", name: "아래옷", items: ["#46507e", "#4f78a8", "#6d4f48", "#6d5a52", "#8a7460", "#5d8a78", "#a84f5c", "#8c8aa6", "#3f3a50", "#d8cdbb"] },
  { channel: "shoe", name: "신발", items: ["#5a4b46", "#7a4a34", "#a06a44", "#8c8aa6", "#5a4660", "#3f4a5c", "#8a3f3f", "#4f6a50"] },
  { channel: "accent", name: "장식", items: ["#f4b63e", "#ee6f7e", "#c94f56", "#e08a3c", "#58c0b4", "#5aa65e", "#5f8fe0", "#9a7be0", "#f6f2ff", "#5a5676"] },
  { channel: "hat", name: "모자", items: ["#5b4f8f", "#3f5f9e", "#4f8fd0", "#a84040", "#c85d74", "#e58a5a", "#f0c75e", "#6fb58a", "#5d8a78", "#6d4f48", "#3f3a50", "#e8e2ec"] },
  { channel: "cloak", name: "망토", items: ["#c94f56", "#a84040", "#5b4f8f", "#3f5f9e", "#4f8fd0", "#5d8a78", "#6fb58a", "#f0c75e", "#e08a3c", "#6d4f48", "#3f3a50", "#e8e2ec"] },
];
const NAKED: Look["parts"] = { face: "face-round", brow: "brow-soft", mouth: "mouth-smile", mark: NONE, hair: "hair-short", bang: "bang-short", ear: NONE, beard: NONE, top: "top-tunic", bottom: "bottom-pants", shoes: "shoes-boots", hat: NONE, deco: NONE, extra: NONE, held: NONE };
/** 나중에 갈라진 색은 갈라지기 전의 색을 따른다. */
export const fillColors = (c: Partial<Look["colors"]>): Look["colors"] => ({ ...BASE, ...c, eye2: c.eye2 ?? c.eye ?? BASE.eye, hat: c.hat ?? c.top ?? BASE.top, cloak: c.cloak ?? c.accent ?? BASE.accent });
/** who는 이름을 적지 않았을 때의 이름. */
const preset = (name: string, who: string, parts: Partial<Look["parts"]>, colors: Partial<Look["colors"]>, size = 1) => ({ name, who, look: { parts: { ...NAKED, ...parts }, colors: fillColors(colors), size } });
export const PRESETS: { name: string; who: string; look: Look }[] = [
  preset("모험가", "레온", { face: "face-round", hair: "hair-short", bang: "bang-short", top: "top-tunic", bottom: "bottom-pants", shoes: "shoes-greaves", held: "held-sword", brow: "brow-soft", mouth: "mouth-smile" }, { hair: "#f3d27a", top: "#4f8fd0", bottom: "#6d5a52", accent: "#c94f56" }),
  preset("마법사", "이리스", { face: "face-sharp", hair: "hair-twin", bang: "bang-twin", top: "top-robe", bottom: "bottom-skirt", shoes: "shoes-boots", brow: "brow-flat", mouth: "mouth-smirk" }, { hair: "#b9a4ec", eye: "#c9506e", top: "#5b4f8f", bottom: "#5b4f8f", accent: "#f0c75e", shoe: "#5a4660" }, 0.95),
  preset("농부", "토비", { face: "face-round", hair: "hair-bob", bang: "bang-bob", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-boots", held: "held-hoe", brow: "brow-soft", mouth: "mouth-open", mark: "mark-freckle" }, { hair: "#8a5a48", eye: "#5bb36a", top: "#e58a5a", bottom: "#4f78a8", accent: "#ee6f7e" }),
  preset("순찰자", "로완", { face: "face-sleepy", hair: "hair-long", bang: "bang-long", top: "top-ranger", bottom: "bottom-shorts", shoes: "shoes-leather", held: "held-sword", brow: "brow-low", mouth: "mouth-cat" }, { skin: "#e0a37c", hair: "#eceaf4", eye: "#c98a2e", top: "#5d8a78", bottom: "#46507e", accent: "#58c0b4", shoe: "#5a4b46" }),
  preset("기사", "에드릭", { face: "face-bold", hair: "hair-part", bang: "bang-part", top: "top-plate", bottom: "bottom-plate", shoes: "shoes-greaves", extra: "extra-cape", held: "held-sword", brow: "brow-thick", mouth: "mouth-line", mark: "mark-scar" }, { hair: "#5f4438", eye: "#6c7488", top: "#3f5f9e", bottom: "#3f3a50", accent: "#a84040", shoe: "#5a4b46" }, 1.04),
  preset("대장장이", "브론", { face: "face-calm", hair: "hair-crop", bang: "bang-crop", top: "top-smith", bottom: "bottom-pants", shoes: "shoes-tall", held: "held-sword", brow: "brow-thick", mouth: "mouth-line", beard: "beard-full" }, { skin: "#e0a37c", hair: "#a8483c", eye: "#8a5a3c", top: "#d8c4a4", bottom: "#6d5a52", accent: "#e08a3c", shoe: "#7a4a34" }, 1.04),
  preset("마을 사람", "마르타", { face: "face-lash", hair: "hair-braid", bang: "bang-braid", top: "top-bodice", bottom: "bottom-long", shoes: "shoes-leather", held: "held-sword", brow: "brow-arch", mouth: "mouth-small" }, { hair: "#d99a4e", eye: "#5bb36a", top: "#5d8a78", bottom: "#a84f5c", accent: "#ee6f7e", shoe: "#7a4a34" }),
  preset("귀족", "세라핀", { face: "face-sharp", hair: "hair-wave", bang: "bang-wave", top: "top-coat", bottom: "bottom-breeches", shoes: "shoes-tall", held: "held-sword", brow: "brow-long", mouth: "mouth-smirk", mark: "mark-beauty" }, { hair: "#eceaf4", eye: "#8a62cc", top: "#5b4f8f", bottom: "#d8cdbb", accent: "#f4b63e", shoe: "#3f4a5c" }),
  preset("요정", "엘윈", { face: "face-calm", brow: "brow-long", mouth: "mouth-small", bang: "bang-curtain", hair: "hair-half", ear: "ear-elf", top: "top-leather", bottom: "bottom-tights", shoes: "shoes-cuffed", extra: "extra-quiver", held: "held-sword" }, { hair: "#d8cdbb", eye: "#5bb36a", top: "#5d8a78", bottom: "#6d5a52", accent: "#f4b63e", shoe: "#7a4a34" }, 1.03),
  preset("사제", "루시안", { face: "face-under", mouth: "mouth-small", bang: "bang-blunt", hair: "hair-low", top: "top-priest", bottom: "bottom-pants", shoes: "shoes-leather", extra: "extra-necklace", held: "held-sword" }, { hair: "#4a4260", eye: "#6c7488", top: "#e8e2ec", trim: "#f3e6cc", bottom: "#8c8aa6", accent: "#f4b63e" }),
  preset("선장", "로크", { face: "face-fierce", brow: "brow-angry", mouth: "mouth-fang", mark: "mark-cheek", bang: "bang-veil", hair: "hair-wolf", ear: "ear-ring", top: "top-coat", bottom: "bottom-baggy", shoes: "shoes-cuffed", deco: "deco-patch", held: "held-sword" }, { hair: "#a8483c", eye: "#c98a2e", top: "#a84040", bottom: "#3f3a50", accent: "#f4b63e", shoe: "#5a4b46" }, 1.04),
  preset("아가씨", "릴리아", { face: "face-lash", brow: "brow-arch", mouth: "mouth-smile", mark: "mark-blush", bang: "bang-blunt", hair: "hair-ringlet", top: "top-dress", bottom: "bottom-skirt", shoes: "shoes-socks", held: "held-sword" }, { hair: "#f3d27a", eye: "#c9506e", top: "#c85d74", bottom: "#f0c8cf", accent: "#f6f2ff", shoe: "#8a3f3f" }, 0.96),
];
/** 앞머리와 어울리지 않는 머리: 살갗이 드러나 앞머리만 판처럼 뜬다. */
export const BARE = new Set(["hair-shaved", "hair-bald", "hair-mohawk"]);
/** 정수리를 덮는 모자. 윗머리를 숨긴다. */
const COVER = new Set(["hat-straw", "hat-witch", "hat-hood", "hat-helm", "hat-feather", "hat-scarf", "hat-beret", "hat-tricorn", "hat-elf"]);
/** 외형을 부품 목록으로. 챙 있는 모자를 쓰면 정수리와 윗머리를 숨긴다. */
export const partsOf = (l: Look): string[] => ["body", ...(["face", "mark", "brow", "mouth", "hair", "bang", "ear", "beard", "bottom", "shoes", "top", "extra", "hat", "deco", "held"] as const).map((k) => (k === "bang" && BARE.has(l.parts.hair) ? "" : l.parts[k]))].filter(Boolean);
/** 옛 저장의 외형을 지금 꼴로 옮긴다. 꾸미기로 쓰던 모자는 벗긴다. 하나였던 머리와 얼굴, 장신구는 갈라진 칸으로 나눈다. */
export function upgrade(q?: { parts?: Partial<Record<Slot, string>>; colors?: Partial<Look["colors"]>; size?: number }): Look {
  const p = { ...q?.parts }, known = (s: SlotDef, k?: string) => k !== undefined && s.items.some(([n]) => n === k);
  if (p.hair && p.bang === undefined) p.bang = p.hair.replace("hair-", "bang-");
  if (p.face === "face-freckle") (p.face = "face-round"), (p.mark = "mark-freckle");
  if (p.face === "face-scar") (p.face = "face-sharp"), (p.mark = "mark-scar");
  if (p.extra === "extra-glasses" || p.extra === "extra-patch") (p.deco = p.extra.replace("extra", "deco")), (p.extra = NONE);
  if (p.extra === "extra-beard") (p.beard = "beard-full"), (p.extra = NONE);
  if (p.extra === "extra-earring") (p.ear = "ear-ring"), (p.extra = NONE);
  const parts = { ...NAKED };
  for (const s of SLOTS) if (s.slot !== "hat" && known(s, p[s.slot])) parts[s.slot] = p[s.slot]!;
  return { parts, colors: fillColors(q?.colors ?? {}), size: Math.min(SIZE[1], Math.max(SIZE[0], q?.size || 1)) };
}
export const hidden = (l: Look): string[] => (COVER.has(l.parts.hat) ? ["hairTop", "hairCrown"] : l.parts.hat === "hat-crown" ? ["hairTop"] : []);
