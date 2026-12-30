// 플레이어의 외형: 칸마다 부품 하나, 채널마다 색 하나. 저장하고 주고받는 것은 이 자료뿐이다.
import { BASE, type Channel } from "./art/dye";
import type { SpeciesId } from "./sim/species";

export type Slot = "face" | "brow" | "mouth" | "mark" | "hair" | "bang" | "ear" | "beard" | "top" | "bottom" | "shoes" | "hat" | "deco" | "extra" | "back" | "hand" | "waist" | "held" | "lock" | "pin" | "horn" | "tail" | "sign";
export interface Look { parts: Record<Slot, string>; colors: Record<Channel, string>; /** 키와 몸집 (1이 보통). */ size: number; build: number; /** 가만히 서 있는 자세 (POSES). */ pose: string; /** 성별: 어깨와 골반의 너비. 옷과 머리는 누구나 고른다. */ sex: Sex }
export type Sex = "" | "m" | "f";
export const SEXES: [Sex, string][] = [["m", "남성"], ["f", "여성"], ["", "정하지 않음"]];
export const NONE = "";
/** 키의 폭. 부딪히는 크기는 그대로라 놀이에는 영향이 없다. */
export const SIZE = [0.8, 1.06] as const, BUILD = [0.92, 1.16] as const;
/** 서 있는 자세: 동작의 이름과 부르는 말 (rig.ts). */
export const POSES: [string, string][] = [["idle", "보통"], ["stand-proud", "당당한"], ["stand-calm", "얌전한"], ["stand-easy", "느긋한"], ["stand-wary", "경계하는"], ["stand-shy", "수줍은"]];
/** near는 꾸미는 화면에서 어디를 비출지, colors는 함께 고르는 색. */
export interface SlotDef { slot: Slot; name: string; near: "head" | "face" | "back" | "chest" | "waist" | "legs" | "feet" | "tail" | "all"; colors: Channel[]; items: [string, string][] }
const list = (slot: Slot, name: string, near: SlotDef["near"], colors: Channel[], items: string, none = "", kind: string = slot): SlotDef => ({
  slot, name, near, colors, items: [...(none ? [[NONE, none] as [string, string]] : []), ...items.split(",").map((q) => q.trim().split(":")).map(([k, n]) => [`${kind}-${k}`, n] as [string, string])],
});
export const SLOTS: SlotDef[] = [
  list("face", "눈", "face", ["eye", "eye2"], "round:동그란,sharp:올라간,sleepy:처진,calm:차분한,bold:굳센,lash:긴 속눈썹,under:아래 속눈썹,slit:실눈,fierce:매서운,half:반쯤 감은,cat:고양이,small:작은,tired:지친,gentle:온화한,down:내리깐,keen:또렷한,pale:빈 듯한,smoky:짙게 칠한"),
  list("brow", "눈썹", "face", ["hair"], "soft:부드러운,flat:곧은,low:낮은,thick:짙은,arch:둥근,angry:찌푸린,worry:걱정스러운,short:짧은,long:긴,split:흉 진", "없음"),
  list("mouth", "입", "face", [], "smile:미소,line:다문,small:작은,grin:활짝,frown:시무룩,open:벌린,cat:고양이,smirk:비웃음,fang:송곳니,pout:도톰한,teeth:이를 보인,round:오므린,wry:삐죽인,calm:차분한", "없음"),
  list("mark", "표식", "face", ["accent"], "freckle:주근깨,scar:눈의 흉터,cheek:뺨의 흉터,mole:눈물점,beauty:입가의 점,blush:홍조,paint:얼굴 칠,tears:눈물 문양,rune:이마 문양,stripe:코의 흉터,tape:반창고,star:별,moon:초승달,leaf:나뭇잎,claw:발톱 자국,dots:이마의 점,shade:눈 밑 그늘,band:가로로 그은 칠,drop:눈물 칠", "없음"),
  list("beard", "수염", "face", ["hair"], "mustache:콧수염,goatee:턱수염,side:구레나룻,full:덥수룩한,long:긴 수염,stubble:까칠한,braided:땋은 수염", "없음"),
  list("ear", "귀", "head", ["skin", "accent"], "ring:귀걸이,stud:작은 귀걸이,cuff:귀 장식,half:짧고 뾰족한,round:둥근,elf:뾰족한,long:긴 귀,gnome:큰 귀,fin:지느러미", "보통"),
  list("bang", "앞머리", "head", ["hair", "streak"], "short:옆으로 넘긴,bob:가지런한,blunt:일자,twin:내린,long:긴,pony:가벼운,braid:가른,curtain:커튼,wave:물결,part:옆가르마,veil:한쪽 눈 덮은,thin:숱 적은,curly:곱슬,spiky:삐죽,point:삼각,choppy:짧게 끊은,bun:동그란,crop:짧은,lock:한 가닥,back:뒤로 넘긴,sweep:크게 넘긴,strands:두 가닥,arch:둥근,slant:비스듬한,heavy:숱 많은,hime:옆만 긴,cross:엇갈린,rise:위로 세운,mini:아주 짧은,fluffy:부푼,oneside:한쪽으로 긴,split:갈라진,wet:축 처진", "없음"),
  list("hair", "뒷머리", "back", ["hair", "tip", "accent"], "short:덥수룩,bob:단발,crop:짧게 친,shaved:바짝 깎은,undercut:옆을 민,swept:뒤로 넘긴,bald:민머리,part:턱선,layered:층진,flip:바깥으로 뻗친,long:긴 생머리,verylong:아주 긴,wave:물결,half:반묶음,pony:높이 묶은,low:낮게 묶은,side:옆으로 묶은,lowbun:낮게 올린,twin:양갈래,lowtwin:낮은 양갈래,ringlet:말아 내린,braid:땋은,braids:양 갈래 땋은,highbraid:높이 땋은,crown:땋아 두른,bun:올린,curly:곱슬,puff:부푼,spiky:삐죽,wolf:늑대 갈기,mohawk:모히칸,bunstail:말고 늘어뜨린,topknot:정수리에 묶은,sidebraid:옆으로 땋은,dread:굵게 꼰,pixie:가볍게 친,bowl:둥글게 자른,messy:헝클어진,slick:딱 붙여 넘긴,bigpony:풍성하게 묶은,longhalf:긴 반묶음,mane:뒤로 뻗친 긴,shortpony:짧게 묶은,shag:층진 긴,princess:층을 낸 긴 생머리"),
  list("top", "윗옷", "chest", ["top", "trim", "accent"], "tunic:모험가,robe:로브,ranger:사냥꾼,sailor:세일러,overall:멜빵,plate:기사 갑옷,coat:귀족 외투,bodice:마을 옷,gambeson:누빔 갑옷,smith:대장장이,traveler:여행자,vest:조끼,leather:가죽 갑옷,priest:사제복,shirt:셔츠,dress:드레스,knit:털스웨터,sleeveless:민소매,corset:코르셋,poncho:판초,chain:사슬 갑옷,bard:음유시인,tabard:문장 겉옷"),
  list("bottom", "아래옷", "legs", ["bottom", "accent"], "shorts:반바지,skirt:치마,pants:긴바지,long:긴 치마,breeches:무릎바지,baggy:통바지,plate:다리 갑옷,tights:붙는 바지,layer:겹치마,patched:덧댄 바지,plaid:격자 치마,slit:트인 치마,cargo:주머니 바지,bloomer:부푼 반바지,striped:줄무늬 바지"),
  list("shoes", "신발", "feet", ["shoe", "accent"], "boots:장화,leather:단화,greaves:정강이 보호대,tall:긴 장화,sandals:샌들,fur:털신,pointed:뾰족 신,socks:구두와 양말,cuffed:접은 장화,laced:끈 장화,plate:강철 장화,clogs:나무 신,heels:굽 있는 구두,stocking:긴 양말", "맨발"),
  list("hat", "모자", "head", ["hat", "accent"], "straw:밀짚모자,witch:마법사 모자,hood:두건,helm:투구,feather:깃털 모자,beret:베레모,tricorn:삼각모,elf:요정 모자,scarf:머릿수건,band:머리띠,cat:고양이 귀,rabbit:토끼 귀,horns:뿔,flowers:화관,circlet:작은 관,crown:왕관", "없음"),
  list("deco", "얼굴 장식", "face", ["accent"], "glasses:네모 안경,round:둥근 안경,monocle:외알 안경,patch:안대,mask:눈가면,goggles:고글,veil:입가리개,half:반쪽 가면,bandage:붕대,wide:큰 안경", "없음"),
  list("extra", "목", "chest", ["cloak", "accent", "trim"], "scarf:목도리,fur:털 목도리,necklace:목걸이,ribbon:리본,bandana:목수건,collar:세운 깃,cravat:주름 목장식,beads:구슬 목걸이", "없음"),
  list("back", "등", "back", ["cloak", "accent"], "cape:긴 망토,mantle:짧은 망토,halfcape:한쪽 망토,torn:찢긴 망토,pack:배낭,quiver:화살통,shield:방패,lute:류트,bedroll:침낭,basket:바구니", "없음", "extra"),
  list("hand", "손", "waist", ["glove", "accent"], "short:짧은 장갑,long:긴 장갑,half:손가락 장갑,lace:레이스 장갑,gauntlet:강철 장갑,bracer:팔 보호대,wrap:감은 천,bangle:팔찌", "맨손"),
  list("waist", "허리", "waist", ["belt", "accent"], "belt:넓은 허리띠,pouch:주머니 허리띠,potion:물약 허리띠,sash:묶은 천,cloth:긴 허리천,chain:사슬,apron:앞치마,bow:큰 리본", "없음"),
  list("lock", "옆머리", "head", ["hair", "accent"], "long:길게 내린,short:뾰족한,braid:땋은,curl:말린,wavy:굽이치는,thick:두꺼운,tied:끈으로 묶은,bead:구슬을 꿴", "없음"),
  list("pin", "머리 장식", "head", ["accent", "trim"], "ribbon:큰 리본,bow:옆 리본,clip:머리핀,flower:꽃,feather:깃털,band:머리띠,comb:빗 장식,star:별,leaf:잎사귀,braidband:땋은 띠", "없음"),
  // 종족의 것. 어느 종족이 무엇을 고르는지는 KIN에 있다
  list("horn", "뿔", "head", ["horn"], "sweep:뒤로 휜,curl:말린,short:짧게 솟은,straight:곧게 뻗은,branch:갈라진,double:두 쌍,halo:빛의 고리,wing:작은 날개", "없음"),
  list("tail", "꼬리", "tail", ["scale", "horn"], "spade:끝이 뾰족한,tuft:털 달린,scale:비늘 덮인,spike:돌기 돋은", "없음"),
  list("sign", "종족 무늬", "face", ["scale", "horn"], "tusk:엄니,tusks:큰 엄니,scale:뺨의 비늘,scales:뺨과 팔의 비늘,glow:빛의 무늬,glows:팔까지 이어진 무늬,nose:큰 코,longnose:긴 코,feet:털 난 발", "없음"),
  { slot: "held", name: "도구", near: "all", colors: [], items: [[NONE, "맨손"], ["held-sword", "검"], ["held-hoe", "괭이"]] },
];
/** 꾸미는 화면의 갈래. */
export const TABS: { id: string; name: string; slots: Slot[] }[] = [
  { id: "preset", name: "차림", slots: [] }, { id: "body", name: "몸", slots: [] },
  { id: "hair", name: "머리", slots: ["bang", "lock", "hair", "pin"] }, { id: "face", name: "얼굴", slots: ["face", "brow", "mouth", "mark", "beard", "ear"] },
  { id: "wear", name: "옷", slots: ["top", "bottom", "shoes", "hand", "waist"] }, { id: "deco", name: "꾸밈", slots: ["deco", "extra", "back", "horn", "tail", "sign"] },
];
/** 꾸미기에서 고르지 않는 칸. 머리에 쓰는 것은 나중에 장비로 들어간다 (모델과 맞춤 규칙은 그대로 둔다). 도구는 손에 든 것을 따른다. */
export const GEAR = new Set<Slot>(["hat", "held"]);
export const COLORS: { channel: Channel; name: string; items: string[] }[] = [
  { channel: "skin", name: "피부", items: ["#ffe6d4", "#ffdcc4", "#fbcaa8", "#eeb48c", "#e0a37c", "#b57a58", "#94603f", "#6a4434", "#4e332a", "#f3c6b4", "#c98f6a"] },
  { channel: "hair", name: "머리", items: ["#f3d27a", "#d99a4e", "#e0705a", "#a8483c", "#8a5a48", "#5f4438", "#4a4260", "#eceaf4", "#b8b4c4", "#f0a6b8", "#b9a4ec", "#8fc7e8", "#5e86c4", "#7fbf8a", "#c94f56", "#e08a3c", "#58c0b4", "#2f2a3a"] },
  { channel: "tip", name: "머리 끝", items: ["#c94f56", "#e0705a", "#e08a3c", "#f0c75e", "#7fbf8a", "#58c0b4", "#8fc7e8", "#5e86c4", "#8a62cc", "#b9a4ec", "#f0a6b8", "#eceaf4", "#3f3a50"] },
  { channel: "streak", name: "앞머리 한 가닥", items: ["#c94f56", "#e0705a", "#e08a3c", "#f0c75e", "#7fbf8a", "#58c0b4", "#8fc7e8", "#5e86c4", "#8a62cc", "#b9a4ec", "#f0a6b8", "#eceaf4", "#3f3a50"] },
  { channel: "eye", name: "눈", items: ["#3f9fd8", "#5bb36a", "#c98a2e", "#d0a040", "#f0c75e", "#8a5a3c", "#c9506e", "#8a62cc", "#8fc7e8", "#6c7488", "#3fb0a4"] },
  { channel: "eye2", name: "왼쪽 눈", items: ["#3f9fd8", "#5bb36a", "#c98a2e", "#d0a040", "#f0c75e", "#8a5a3c", "#c9506e", "#8a62cc", "#8fc7e8", "#6c7488", "#3fb0a4"] },
  { channel: "top", name: "윗옷", items: ["#4f8fd0", "#3f5f9e", "#5b4f8f", "#c85d74", "#a84040", "#e58a5a", "#f0c75e", "#6fb58a", "#5d8a78", "#5a5676", "#8a6a52", "#e8e2ec", "#3f3a50", "#4f6a50", "#b9a4ec"] },
  { channel: "trim", name: "안감", items: ["#f6f2ff", "#f3e6cc", "#d8c4a4", "#b9cbe0", "#f0c8cf", "#c8dcc0", "#5a5676", "#6d4f48"] },
  { channel: "bottom", name: "아래옷", items: ["#46507e", "#4f78a8", "#6d4f48", "#6d5a52", "#8a7460", "#5d8a78", "#a84f5c", "#8c8aa6", "#3f3a50", "#d8cdbb", "#5b4f8f", "#c85d74", "#4f6a50"] },
  { channel: "shoe", name: "신발", items: ["#5a4b46", "#7a4a34", "#a06a44", "#8c8aa6", "#5a4660", "#3f4a5c", "#8a3f3f", "#4f6a50"] },
  { channel: "accent", name: "장식", items: ["#f4b63e", "#ee6f7e", "#c94f56", "#e08a3c", "#58c0b4", "#5aa65e", "#5f8fe0", "#9a7be0", "#f6f2ff", "#5a5676"] },
  { channel: "glove", name: "손", items: ["#8a6a52", "#5a4b46", "#7a4a34", "#a06a44", "#3f3a50", "#8c8aa6", "#e8e2ec", "#a84040", "#3f5f9e", "#5d8a78", "#5b4f8f", "#f0c75e"] },
  { channel: "belt", name: "허리", items: ["#8a6a52", "#5a4b46", "#7a4a34", "#a06a44", "#3f3a50", "#8c8aa6", "#e8e2ec", "#a84040", "#3f5f9e", "#5d8a78", "#5b4f8f", "#f0c75e"] },
  { channel: "hat", name: "모자", items: ["#5b4f8f", "#3f5f9e", "#4f8fd0", "#a84040", "#c85d74", "#e58a5a", "#f0c75e", "#6fb58a", "#5d8a78", "#6d4f48", "#3f3a50", "#e8e2ec"] },
  { channel: "horn", name: "뿔과 엄니", items: ["#cdbb9c", "#efe6d2", "#8f7a66", "#5a4a4c", "#3a3444", "#a8605a", "#b08a4a", "#8fa0b4"] },
  { channel: "scale", name: "비늘과 무늬", items: ["#5a9fa8", "#b8504a", "#4f8a5c", "#3f5f9e", "#d0a040", "#4a4458", "#d8dce8", "#eeb23c", "#7fc4ea"] },
  { channel: "cloak", name: "망토", items: ["#c94f56", "#a84040", "#5b4f8f", "#3f5f9e", "#4f8fd0", "#5d8a78", "#6fb58a", "#f0c75e", "#e08a3c", "#6d4f48", "#3f3a50", "#e8e2ec"] },
];
const NAKED: Look["parts"] = { face: "face-round", brow: "brow-soft", mouth: "mouth-smile", mark: NONE, hair: "hair-short", bang: "bang-short", ear: NONE, beard: NONE, top: "top-tunic", bottom: "bottom-pants", shoes: "shoes-boots", hat: NONE, deco: NONE, extra: NONE, back: NONE, hand: NONE, waist: NONE, held: NONE, lock: NONE, pin: NONE, horn: NONE, tail: NONE, sign: NONE };
/** 나중에 갈라진 색은 갈라지기 전의 색을 따른다. */
export const fillColors = (c: Partial<Look["colors"]>): Look["colors"] => ({ ...BASE, ...c, eye2: c.eye2 ?? c.eye ?? BASE.eye, hat: c.hat ?? c.top ?? BASE.top, cloak: c.cloak ?? c.accent ?? BASE.accent, tip: c.tip ?? c.hair ?? BASE.hair, streak: c.streak ?? c.hair ?? BASE.hair, glove: c.glove ?? "#8a6a52", belt: c.belt ?? "#7a4a34" });
/** 차림은 사람 이름으로 부른다. 이름을 적지 않으면 그대로 주인공의 이름이 된다. */
const preset = (name: string, parts: Partial<Look["parts"]>, colors: Partial<Look["colors"]>, size = 1, build = 1, pose = "idle", sex: Sex = "") => ({ name, look: { parts: { ...NAKED, ...parts }, colors: fillColors(colors), size, build, pose, sex } });
export const PRESETS: { name: string; look: Look }[] = [
  preset("레온", { face: "face-round", hair: "hair-short", bang: "bang-short", top: "top-tunic", bottom: "bottom-pants", shoes: "shoes-greaves", hand: "hand-half", held: "held-sword", brow: "brow-soft", mouth: "mouth-smile" }, { hair: "#f3d27a", top: "#4f8fd0", bottom: "#6d5a52", accent: "#c94f56" }),
  preset("이리스", { face: "face-sharp", hair: "hair-twin", bang: "bang-twin", top: "top-robe", bottom: "bottom-skirt", shoes: "shoes-boots", brow: "brow-flat", mouth: "mouth-smirk" }, { hair: "#b9a4ec", eye: "#c9506e", top: "#5b4f8f", bottom: "#5b4f8f", accent: "#f0c75e", shoe: "#5a4660", tip: "#f0a6b8" }, 0.95, 0.95),
  preset("토비", { face: "face-round", hair: "hair-bob", bang: "bang-bob", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-boots", held: "held-hoe", brow: "brow-soft", mouth: "mouth-open", mark: "mark-freckle" }, { hair: "#8a5a48", eye: "#5bb36a", top: "#e58a5a", bottom: "#4f78a8", accent: "#ee6f7e" }),
  preset("로완", { face: "face-sleepy", hair: "hair-long", bang: "bang-long", top: "top-ranger", bottom: "bottom-shorts", shoes: "shoes-leather", held: "held-sword", brow: "brow-low", mouth: "mouth-cat" }, { skin: "#e0a37c", hair: "#eceaf4", eye: "#c98a2e", top: "#5d8a78", bottom: "#46507e", accent: "#58c0b4", shoe: "#5a4b46" }),
  preset("에드릭", { face: "face-bold", hair: "hair-part", bang: "bang-part", top: "top-plate", bottom: "bottom-plate", shoes: "shoes-greaves", back: "extra-cape", hand: "hand-gauntlet", held: "held-sword", brow: "brow-thick", mouth: "mouth-line", mark: "mark-scar" }, { hair: "#5f4438", eye: "#6c7488", top: "#3f5f9e", bottom: "#3f3a50", accent: "#a84040", shoe: "#5a4b46" }, 1.04, 1.05, "stand-proud"),
  preset("브론", { face: "face-calm", hair: "hair-crop", bang: "bang-crop", top: "top-smith", bottom: "bottom-pants", shoes: "shoes-tall", held: "held-sword", brow: "brow-thick", mouth: "mouth-line", beard: "beard-full", sign: "sign-nose", hand: "hand-bracer", waist: "waist-belt" }, { skin: "#e0a37c", hair: "#a8483c", eye: "#8a5a3c", top: "#d8c4a4", bottom: "#6d5a52", accent: "#e08a3c", shoe: "#7a4a34" }, 0.85, 1.14),
  preset("마르타", { face: "face-lash", hair: "hair-braid", bang: "bang-braid", top: "top-bodice", bottom: "bottom-long", shoes: "shoes-leather", held: "held-sword", brow: "brow-arch", mouth: "mouth-small", waist: "waist-apron" }, { hair: "#d99a4e", eye: "#5bb36a", top: "#5d8a78", bottom: "#a84f5c", accent: "#ee6f7e", shoe: "#7a4a34" }),
  preset("세라핀", { face: "face-sharp", hair: "hair-wave", bang: "bang-wave", top: "top-coat", bottom: "bottom-breeches", shoes: "shoes-tall", held: "held-sword", brow: "brow-long", mouth: "mouth-smirk", mark: "mark-beauty" }, { hair: "#eceaf4", eye: "#8a62cc", top: "#5b4f8f", bottom: "#d8cdbb", accent: "#f4b63e", shoe: "#3f4a5c" }),
  preset("엘윈", { face: "face-calm", brow: "brow-long", mouth: "mouth-small", bang: "bang-curtain", hair: "hair-half", ear: "ear-elf", top: "top-leather", bottom: "bottom-tights", shoes: "shoes-cuffed", back: "extra-quiver", hand: "hand-bracer", held: "held-sword" }, { hair: "#d8cdbb", eye: "#5bb36a", top: "#5d8a78", bottom: "#6d5a52", accent: "#f4b63e", shoe: "#7a4a34" }, 1.03, 0.96),
  preset("루시안", { face: "face-under", mouth: "mouth-small", bang: "bang-blunt", hair: "hair-low", top: "top-priest", bottom: "bottom-pants", shoes: "shoes-leather", extra: "extra-necklace", held: "held-sword" }, { hair: "#4a4260", eye: "#6c7488", top: "#e8e2ec", trim: "#f3e6cc", bottom: "#8c8aa6", accent: "#f4b63e" }, 1, 1, "stand-calm"),
  preset("로크", { face: "face-fierce", brow: "brow-angry", mouth: "mouth-fang", mark: "mark-cheek", bang: "bang-veil", hair: "hair-wolf", ear: "ear-ring", top: "top-coat", bottom: "bottom-baggy", shoes: "shoes-cuffed", deco: "deco-patch", held: "held-sword" }, { hair: "#a8483c", eye: "#c98a2e", top: "#a84040", bottom: "#3f3a50", accent: "#f4b63e", shoe: "#5a4b46", streak: "#eceaf4" }, 1.04, 1, "stand-easy"),
  preset("릴리아", { face: "face-lash", brow: "brow-arch", mouth: "mouth-smile", mark: "mark-blush", bang: "bang-blunt", hair: "hair-ringlet", top: "top-dress", bottom: "bottom-skirt", shoes: "shoes-socks", held: "held-sword" }, { hair: "#f3d27a", eye: "#c9506e", top: "#c85d74", bottom: "#f0c8cf", accent: "#f6f2ff", shoe: "#8a3f3f" }, 0.96),
  preset("카일", { face: "face-keen", brow: "brow-flat", mouth: "mouth-wry", bang: "bang-slant", hair: "hair-undercut", ear: "ear-cuff", top: "top-tabard", bottom: "bottom-cargo", shoes: "shoes-plate", hand: "hand-gauntlet", back: "extra-halfcape", held: "held-sword" }, { hair: "#4a4260", eye: "#3fb0a4", top: "#3f5f9e", trim: "#f3e6cc", bottom: "#3f3a50", accent: "#f4b63e", cloak: "#3f5f9e", streak: "#8fc7e8" }, 1.05, 1.02, "stand-wary"),
  preset("노라", { face: "face-gentle", brow: "brow-soft", mouth: "mouth-calm", bang: "bang-arch", hair: "hair-lowtwin", top: "top-corset", bottom: "bottom-plaid", shoes: "shoes-laced", hand: "hand-short", waist: "waist-pouch", held: "held-sword" }, { hair: "#a8483c", eye: "#5bb36a", top: "#4f6a50", trim: "#f6f2ff", bottom: "#8a3f3f", accent: "#f0c75e", shoe: "#5a4b46", glove: "#5a4b46" }, 0.97, 1, "stand-calm"),
  preset("펠릭스", { face: "face-half", brow: "brow-arch", mouth: "mouth-smirk", bang: "bang-sweep", hair: "hair-swept", top: "top-bard", bottom: "bottom-striped", shoes: "shoes-pointed", waist: "waist-sash", back: "extra-lute", extra: "extra-ribbon", held: "held-sword" }, { hair: "#d99a4e", eye: "#8a62cc", top: "#5b4f8f", bottom: "#5b4f8f", accent: "#c94f56", belt: "#c94f56", shoe: "#5a4660" }, 1.02, 0.95, "stand-easy"),
  preset("위니", { face: "face-down", brow: "brow-worry", mouth: "mouth-round", mark: "mark-star", bang: "bang-heavy", hair: "hair-verylong", top: "top-poncho", bottom: "bottom-bloomer", shoes: "shoes-stocking", back: "extra-bedroll", extra: "extra-beads", held: "held-sword" }, { hair: "#eceaf4", tip: "#8fc7e8", eye: "#5b4f8f", top: "#5d8a78", bottom: "#d8cdbb", accent: "#e08a3c", cloak: "#5d8a78", shoe: "#7a4a34" }, 0.92, 0.95, "stand-shy"),
  preset("에이바", { face: "face-cat", brow: "brow-flat", mouth: "mouth-smirk", bang: "bang-oneside", hair: "hair-pixie", ear: "ear-stud", top: "top-leather", bottom: "bottom-tights", shoes: "shoes-cuffed", hand: "hand-half", waist: "waist-pouch", extra: "extra-bandana", held: "held-sword" }, { hair: "#2f2a3a", eye: "#c98a2e", top: "#5a5676", bottom: "#3f3a50", accent: "#c94f56", shoe: "#5a4b46", streak: "#c94f56" }, 0.98, 0.96, "stand-wary"),
  preset("가렛", { face: "face-keen", brow: "brow-thick", mouth: "mouth-line", beard: "beard-stubble", bang: "bang-back", hair: "hair-dread", top: "top-ranger", bottom: "bottom-patched", shoes: "shoes-laced", hand: "hand-wrap", back: "extra-quiver", held: "held-sword" }, { skin: "#94603f", hair: "#5f4438", eye: "#8a5a3c", top: "#4f6a50", bottom: "#6d4f48", accent: "#e08a3c", shoe: "#5a4b46" }, 1.05, 1.06, "stand-easy"),
  preset("엘레나", { face: "face-gentle", brow: "brow-long", mouth: "mouth-calm", bang: "bang-hime", hair: "hair-princess", pin: "pin-flower", top: "top-robe", bottom: "bottom-long", shoes: "shoes-leather", extra: "extra-necklace", held: "held-sword" }, { hair: "#4a4260", eye: "#8a62cc", top: "#3f5f9e", bottom: "#3f5f9e", accent: "#f0a6b8", tip: "#8a62cc" }, 0.98, 0.95, "stand-calm"),
  preset("핀", { face: "face-round", brow: "brow-short", mouth: "mouth-grin", mark: "mark-tape", bang: "bang-split", hair: "hair-messy", top: "top-smith", bottom: "bottom-cargo", shoes: "shoes-tall", hand: "hand-bracer", held: "held-sword" }, { hair: "#e0705a", eye: "#5bb36a", top: "#d8c4a4", bottom: "#46507e", accent: "#f4b63e", shoe: "#7a4a34" }, 0.94, 1.02, "stand-proud"),
  // ---- 종족마다 하나씩
  preset("셀레네", { face: "face-sharp", brow: "brow-long", mouth: "mouth-calm", bang: "bang-curtain", hair: "hair-long", ear: "ear-long", top: "top-leather", bottom: "bottom-tights", shoes: "shoes-cuffed", back: "extra-halfcape", hand: "hand-bracer", held: "held-sword" }, { skin: "#6f6a86", hair: "#eceaf4", eye: "#c9506e", top: "#3f3a50", bottom: "#3f3a50", accent: "#9a7be0", cloak: "#5b4f8f", shoe: "#3f4a5c" }, 0.98, 0.95, "stand-calm", "f"),
  preset("리안", { face: "face-gentle", brow: "brow-soft", mouth: "mouth-smile", bang: "bang-part", hair: "hair-layered", ear: "ear-half", top: "top-vest", bottom: "bottom-breeches", shoes: "shoes-laced", waist: "waist-sash", held: "held-sword" }, { hair: "#8a5a48", eye: "#3fb0a4", top: "#5d8a78", bottom: "#d8cdbb", accent: "#f4b63e", shoe: "#7a4a34", belt: "#c94f56" }, 1, 0.98, "stand-easy", "m"),
  preset("퍼넬", { face: "face-round", brow: "brow-short", mouth: "mouth-open", mark: "mark-blush", bang: "bang-curly", hair: "hair-curly", ear: "ear-round", sign: "sign-feet", top: "top-overall", bottom: "bottom-shorts", shoes: "", waist: "waist-pouch", held: "held-sword" }, { hair: "#d99a4e", eye: "#8a5a3c", top: "#6fb58a", bottom: "#8a7460", accent: "#ee6f7e" }, 0.82, 1, "stand-easy", "f"),
  preset("핍", { face: "face-keen", brow: "brow-arch", mouth: "mouth-grin", bang: "bang-rise", hair: "hair-messy", ear: "ear-gnome", sign: "sign-longnose", deco: "deco-goggles", top: "top-smith", bottom: "bottom-cargo", shoes: "shoes-tall", hand: "hand-half", held: "held-sword" }, { hair: "#f0a6b8", eye: "#3f9fd8", top: "#f0c75e", bottom: "#4f78a8", accent: "#58c0b4", shoe: "#7a4a34" }, 0.81, 0.96, "stand-proud", "m"),
  preset("토르가", { face: "face-bold", brow: "brow-thick", mouth: "mouth-line", bang: "bang-back", hair: "hair-mane", ear: "ear-half", sign: "sign-tusk", top: "top-ranger", bottom: "bottom-patched", shoes: "shoes-fur", hand: "hand-wrap", extra: "extra-fur", waist: "waist-belt", held: "held-sword" }, { skin: "#9aa883", hair: "#2f2a3a", eye: "#c98a2e", top: "#6d4f48", trim: "#d8c4a4", bottom: "#6d5a52", accent: "#a84040", cloak: "#8a6a52", shoe: "#5a4b46", horn: "#efe6d2" }, 1.05, 1.1, "stand-proud", "m"),
  preset("모르비안", { face: "face-lash", brow: "brow-arch", mouth: "mouth-smirk", bang: "bang-sweep", hair: "hair-wave", horn: "horn-sweep", tail: "tail-spade", top: "top-coat", bottom: "bottom-tights", shoes: "shoes-tall", extra: "extra-collar", held: "held-sword" }, { skin: "#d9705f", hair: "#3f3a50", eye: "#f0c75e", top: "#5b4f8f", bottom: "#3f3a50", accent: "#f4b63e", shoe: "#3f4a5c", horn: "#5a4a4c" }, 1, 0.97, "stand-easy", "f"),
  preset("아우렐", { face: "face-gentle", brow: "brow-flat", mouth: "mouth-calm", bang: "bang-wave", hair: "hair-half", horn: "horn-halo", sign: "sign-glow", top: "top-priest", bottom: "bottom-pants", shoes: "shoes-leather", hand: "hand-bangle", held: "held-sword" }, { skin: "#ffe6d4", hair: "#f3d27a", eye: "#8fc7e8", top: "#f6f2ff", trim: "#f0c75e", bottom: "#d8cdbb", accent: "#f4b63e", scale: "#eeb23c" }, 1.03, 1, "stand-calm", "m"),
  preset("류드", { face: "face-cat", brow: "brow-angry", mouth: "mouth-fang", bang: "bang-choppy", hair: "hair-short", horn: "horn-straight", tail: "tail-scale", sign: "sign-scales", top: "top-sleeveless", bottom: "bottom-baggy", shoes: "shoes-cuffed", waist: "waist-sash", held: "held-sword" }, { hair: "#4a4260", eye: "#d0a040", top: "#3f5f9e", bottom: "#3f3a50", accent: "#c94f56", belt: "#c94f56", shoe: "#5a4b46", scale: "#5a9fa8", horn: "#8f7a66" }, 1.03, 1.02, "stand-proud", "m"),
];
for (const [i, sex] of [..."mfm-mmffmmmfmfmffmfm"].entries()) PRESETS[i].look.sex = sex === "-" ? "" : (sex as Sex);
/** 앞머리와 어울리지 않는 머리: 살갗이 드러나 앞머리만 판처럼 뜬다. */
export const BARE = new Set(["hair-shaved", "hair-bald", "hair-mohawk"]);
/** 정수리를 덮는 모자. 윗머리를 숨긴다. */
const COVER = new Set(["hat-straw", "hat-witch", "hat-hood", "hat-helm", "hat-feather", "hat-scarf", "hat-beret", "hat-tricorn", "hat-elf"]);
/** 외형을 부품 목록으로. 챙 있는 모자를 쓰면 정수리와 윗머리를 숨긴다. */
export const partsOf = (l: Look): string[] => ["body", ...(["face", "mark", "brow", "mouth", "hair", "bang", "lock", "pin", "ear", "horn", "sign", "beard", "bottom", "shoes", "top", "hand", "waist", "tail", "back", "extra", "hat", "deco", "held"] as const).map((k) => (k === "bang" && BARE.has(l.parts.hair)) || (l.parts[k] === "sign-feet" && l.parts.shoes && l.parts.shoes !== "shoes-sandals") ? "" : l.parts[k])].filter(Boolean);
/** 옛 저장의 외형을 지금 꼴로 옮긴다. 꾸미기로 쓰던 모자는 벗긴다. 하나였던 머리와 얼굴, 장신구는 갈라진 칸으로 나눈다. */
export function upgrade(q?: { parts?: Partial<Record<Slot, string>>; colors?: Partial<Look["colors"]>; size?: number; build?: number; pose?: string; sex?: unknown }): Look {
  const p = { ...q?.parts }, known = (s: SlotDef, k?: string) => k !== undefined && s.items.some(([n]) => n === k);
  for (const k of Object.keys(p) as Slot[]) if (typeof p[k] !== "string") delete p[k];
  if (p.hair && p.bang === undefined) p.bang = p.hair.replace("hair-", "bang-");
  if (p.face === "face-freckle") (p.face = "face-round"), (p.mark = "mark-freckle");
  if (p.face === "face-scar") (p.face = "face-sharp"), (p.mark = "mark-scar");
  if (p.extra === "extra-glasses" || p.extra === "extra-patch") (p.deco = p.extra.replace("extra", "deco")), (p.extra = NONE);
  if (p.extra === "extra-beard") (p.beard = "beard-full"), (p.extra = NONE);
  if (p.extra === "extra-earring") (p.ear = "ear-ring"), (p.extra = NONE);
  // 목과 등이 한 칸이던 때의 망토와 배낭은 등으로 옮긴다
  if (p.back === undefined && SLOTS.find((s) => s.slot === "back")!.items.some(([k]) => k && k === p.extra)) (p.back = p.extra), (p.extra = NONE);
  // 망가진 저장: 색이 아닌 색과 수가 아닌 크기는 처음 값으로 한다
  const good = Object.fromEntries(Object.entries(q?.colors ?? {}).filter(([, v]) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v))) as Partial<Look["colors"]>;
  const within = (v: unknown, [lo, hi]: readonly number[]) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 1);
  const parts = { ...NAKED };
  for (const s of SLOTS) if (s.slot !== "hat" && known(s, p[s.slot])) parts[s.slot] = p[s.slot]!;
  return { parts, colors: fillColors(good), size: within(q?.size, SIZE), build: within(q?.build, BUILD), pose: POSES.some(([k]) => k === q?.pose) ? q!.pose! : "idle", sex: q?.sex === "m" || q?.sex === "f" ? q.sex : "" };
}
export const hidden = (l: Look): string[] => (COVER.has(l.parts.hat) ? ["hairTop", "hairCrown"] : l.parts.hat === "hat-crown" ? ["hairTop"] : []);

// ---- 종족의 겉모습. 뿔, 꼬리, 무늬는 그 종족만 고르고, 귀와 머리와 옷은 누구나 고른다
interface Shape { /** 이 종족의 피부색. only면 다른 색은 권하지 않는다. */ skins?: string[]; only?: boolean; size: [number, number, number]; build: [number, number, number]; ear?: string; horn?: string[]; tail?: string[]; sign?: string[]; /** 처음 고를 때 함께 바뀌는 색과 부품. */ tint?: Partial<Look["colors"]>; parts?: Partial<Look["parts"]> }
const TALL: [number, number, number] = [0.9, 1.06, 1], WIDE: [number, number, number] = [0.92, 1.1, 1];
/** size와 build는 [가장 작게, 가장 크게, 처음]. 부딪히는 크기는 모두 같다. */
export const KIN: Record<SpeciesId, Shape> = {
  human: { size: TALL, build: WIDE },
  elf: { size: [0.94, 1.06, 1.03], build: [0.92, 1.04, 0.95], ear: "ear-elf" },
  halfelf: { size: TALL, build: WIDE, ear: "ear-half" },
  drow: { skins: ["#6f6a86", "#575270", "#7c6f97", "#4a4a66", "#8a86a0"], only: true, size: [0.92, 1.04, 0.98], build: [0.92, 1.04, 0.95], ear: "ear-long", tint: { hair: "#eceaf4", tip: "#eceaf4", streak: "#eceaf4" } },
  dwarf: { size: [0.8, 0.9, 0.85], build: [1.02, 1.16, 1.14], sign: ["sign-nose"] },
  halfling: { size: [0.8, 0.88, 0.82], build: [0.94, 1.1, 1], ear: "ear-round", sign: ["sign-feet"], parts: { shoes: "shoes-sandals" } },
  gnome: { size: [0.8, 0.88, 0.81], build: [0.92, 1.06, 0.96], ear: "ear-gnome", sign: ["sign-longnose", "sign-nose"] },
  halforc: { skins: ["#9aa883", "#7f9470", "#8f8f80", "#a3a08a", "#6f8468"], size: [0.98, 1.06, 1.05], build: [1.02, 1.12, 1.1], ear: "ear-half", sign: ["sign-tusk", "sign-tusks"], tint: { horn: "#efe6d2" } },
  tiefling: { skins: ["#d9705f", "#b5484a", "#9a6bb0", "#6f7fc4", "#c77a9a", "#7a4a6a"], size: TALL, build: WIDE, horn: ["horn-sweep", "horn-curl", "horn-short"], tail: ["tail-spade", "tail-tuft"], tint: { horn: "#5a4a4c" } },
  aasimar: { size: TALL, build: WIDE, horn: ["horn-halo", "horn-wing"], sign: ["sign-glow", "sign-glows"], tint: { scale: "#eeb23c", eye: "#8fc7e8", eye2: "#8fc7e8" } },
  dragonkin: { size: [0.94, 1.06, 1.03], build: WIDE, horn: ["horn-straight", "horn-branch", "horn-double"], tail: ["tail-scale", "tail-spike"], sign: ["sign-scale", "sign-scales"], tint: { scale: "#5a9fa8", horn: "#8f7a66" }, parts: { face: "face-cat" } },
};
/** 종족만의 칸. */
export const OWN = ["horn", "tail", "sign"] as const;
const EARS = new Set(Object.values(KIN).map((q) => q.ear)), SKINS = new Set(Object.values(KIN).flatMap((q) => q.skins ?? []));
const shapeOf = (s: SpeciesId | ""): Shape => KIN[s || "human"];
/** 그 종족이 칸에서 고를 수 있는 것. 종족만의 칸인데 고를 것이 없으면 빈 줄이다. */
export function itemsOf(slot: SlotDef, s: SpeciesId | ""): [string, string][] {
  const own = (OWN as readonly string[]).includes(slot.slot) ? shapeOf(s)[slot.slot as "horn"] ?? [] : null;
  return !own ? slot.items : own.length ? slot.items.filter(([k]) => k === NONE || own.includes(k)) : [];
}
/** 색의 목록. 피부는 종족의 것을 앞에 둔다. */
export const colorsOf = (ch: Channel, s: SpeciesId | ""): string[] => {
  const all = COLORS.find((q) => q.channel === ch)!.items, k = shapeOf(s);
  return ch !== "skin" || !k.skins ? all : k.only ? k.skins : [...k.skins, ...all];
};
/** 칸에서 함께 고르는 색. 티플링의 꼬리는 살빛이고, 엄니에는 비늘 색이 쓰이지 않는다. */
export const tintsOf = (slot: SlotDef, s: SpeciesId | ""): Channel[] => (slot.slot === "tail" ? (s === "dragonkin" ? ["scale", "horn"] : ["skin"]) : slot.slot === "sign" ? ({ halforc: ["horn"], dragonkin: ["scale"], aasimar: ["scale"], halfling: ["hair"] } as Partial<Record<string, Channel[]>>)[s] ?? ["skin"] : slot.slot === "horn" && s === "aasimar" ? ["scale", "trim"] : slot.colors);
const clamp = (v: number, [lo, hi]: readonly number[]): number => Math.min(hi, Math.max(lo, v));
/** 다른 차림을 입어도 종족에 맞지 않는 것이 남지 않게 한다. */
export function fitKin(l: Look, s: SpeciesId | "", was: Look = l): Look {
  const k = shapeOf(s);
  for (const slot of OWN) { const ok = (v: string) => v === NONE || !!k[slot]?.includes(v); l.parts[slot] = ok(l.parts[slot]) && l.parts[slot] ? l.parts[slot] : ok(was.parts[slot]) ? was.parts[slot] : k[slot]?.[0] ?? NONE; }
  if (k.ear && !EARS.has(l.parts.ear) && EARS.has(was.parts.ear)) l.parts.ear = was.parts.ear;
  if (!k.ear && EARS.has(l.parts.ear) && l !== was) l.parts.ear = EARS.has(was.parts.ear) ? NONE : was.parts.ear;
  if (k.skins ? !k.skins.includes(l.colors.skin) && (k.only || SKINS.has(was.colors.skin)) : SKINS.has(l.colors.skin)) l.colors.skin = k.skins ? (k.skins.includes(was.colors.skin) ? was.colors.skin : k.skins[0]) : SKINS.has(was.colors.skin) ? "#ffdcc4" : was.colors.skin;
  if (l !== was) for (const c of ["horn", "scale"] as const) l.colors[c] = was.colors[c];
  (l.size = clamp(l.size, k.size)), (l.build = clamp(l.build, k.build));
  return l;
}
/** 종족을 고른다: 어울리는 귀, 뿔, 꼬리, 피부색, 키가 한 번에 바뀐다. 머리 모양과 옷은 그대로다. */
export function becomeKin(l: Look, s: SpeciesId): Look {
  const k = KIN[s];
  l.parts.ear = k.ear ?? (EARS.has(l.parts.ear) ? NONE : l.parts.ear);
  for (const slot of OWN) l.parts[slot] = k[slot]?.[0] ?? NONE;
  if (k.skins) l.colors.skin = k.skins[0];
  else if (SKINS.has(l.colors.skin)) l.colors.skin = "#ffdcc4";
  Object.assign(l.colors, k.tint), Object.assign(l.parts, k.parts);
  // 수염이 없는 남자 드워프에게는 수염을 권한다
  if (s === "dwarf" && l.sex === "m" && !l.parts.beard) l.parts.beard = "beard-full";
  (l.size = k.size[2]), (l.build = k.build[2]);
  return l;
}

/** 종족이 바꿔 놓은 것 가운데 그 뒤로 손대지 않은 것을 되돌린다. 종족을 이것저것 눌러 보아도 처음 모습을 잃지 않는다. */
export function undoKin(l: Look, before: Look, after: Look): Look {
  for (const k of ["parts", "colors"] as const) { const [now, a, b] = [l[k], before[k], after[k]] as Record<string, string>[]; for (const q of Object.keys(a)) if (now[q] === b[q]) now[q] = a[q]; }
  if (l.size === after.size) l.size = before.size;
  if (l.build === after.build) l.build = before.build;
  return l;
}
