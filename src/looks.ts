// 플레이어의 외형: 칸마다 부품 하나, 채널마다 색 하나. 저장하고 주고받는 것은 이 자료뿐이다.
import { BASE, type Channel } from "./art/dye";

export type Slot = "face" | "hair" | "top" | "bottom" | "shoes" | "hat" | "held";
export interface Look { parts: Record<Slot, string>; colors: Record<Channel, string> }
export const NONE = "";
export const SLOTS: { slot: Slot; name: string; items: [string, string][] }[] = [
  { slot: "hair", name: "머리", items: [["hair-short", "덥수룩"], ["hair-bob", "단발"], ["hair-twin", "양갈래"], ["hair-long", "긴 생머리"]] },
  { slot: "face", name: "눈매", items: [["face-round", "동그란"], ["face-sharp", "올라간"], ["face-sleepy", "처진"]] },
  { slot: "top", name: "윗옷", items: [["top-tunic", "모험가"], ["top-robe", "로브"], ["top-ranger", "사냥꾼"], ["top-sailor", "세일러"], ["top-overall", "멜빵"]] },
  { slot: "bottom", name: "아래옷", items: [["bottom-shorts", "반바지"], ["bottom-skirt", "치마"], ["bottom-pants", "긴바지"]] },
  { slot: "shoes", name: "신발", items: [["shoes-boots", "장화"], ["shoes-leather", "단화"], ["shoes-greaves", "정강이받이"]] },
  { slot: "hat", name: "모자", items: [[NONE, "없음"], ["hat-straw", "밀짚모자"], ["hat-witch", "마법사 모자"], ["hat-cat", "고양이 귀"]] },
  { slot: "held", name: "도구", items: [[NONE, "맨손"], ["held-sword", "검"], ["held-hoe", "괭이"]] },
];
export const COLORS: { channel: Channel; name: string; items: string[] }[] = [
  { channel: "skin", name: "피부", items: ["#ffdcc4", "#fbcaa8", "#e0a37c", "#b57a58", "#80533f"] },
  { channel: "hair", name: "머리색", items: ["#f0a6b8", "#f3d27a", "#8a5a48", "#4a4260", "#8fc7e8", "#b9a4ec", "#eceaf4", "#e0705a"] },
  { channel: "eye", name: "눈색", items: ["#3f9fd8", "#5bb36a", "#c98a2e", "#c9506e", "#8a62cc"] },
  { channel: "top", name: "윗옷", items: ["#4f8fd0", "#e58a5a", "#6fb58a", "#c85d74", "#5a5676", "#f0c75e"] },
  { channel: "bottom", name: "아래옷", items: ["#46507e", "#6d4f48", "#5d8a78", "#a84f5c", "#8c8aa6"] },
  { channel: "shoe", name: "신발", items: ["#5a4b46", "#7a4a34", "#8c8aa6", "#5a4660", "#3f4a5c"] },
  { channel: "accent", name: "장식", items: ["#f4b63e", "#ee6f7e", "#58c0b4", "#9a7be0"] },
];
export const PRESETS: { name: string; look: Look }[] = [
  { name: "모험가", look: { parts: { face: "face-round", hair: "hair-short", top: "top-tunic", bottom: "bottom-pants", shoes: "shoes-greaves", hat: NONE, held: "held-sword" }, colors: { ...BASE, hair: "#f3d27a", top: "#4f8fd0", bottom: "#6d5a52", accent: "#c94f56" } } },
  { name: "마법사", look: { parts: { face: "face-sharp", hair: "hair-twin", top: "top-robe", bottom: "bottom-skirt", shoes: "shoes-boots", hat: "hat-witch", held: NONE }, colors: { ...BASE, hair: "#b9a4ec", eye: "#c9506e", top: "#5b4f8f", bottom: "#5b4f8f", accent: "#f0c75e", shoe: "#5a4660" } } },
  { name: "농부", look: { parts: { face: "face-round", hair: "hair-bob", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-boots", hat: "hat-straw", held: "held-hoe" }, colors: { ...BASE, hair: "#8a5a48", eye: "#5bb36a", top: "#e58a5a", bottom: "#4f78a8", accent: "#ee6f7e" } } },
  { name: "수인", look: { parts: { face: "face-sleepy", hair: "hair-long", top: "top-ranger", bottom: "bottom-shorts", shoes: "shoes-leather", hat: "hat-cat", held: "held-sword" }, colors: { ...BASE, skin: "#e0a37c", hair: "#eceaf4", eye: "#c98a2e", top: "#5d8a78", bottom: "#46507e", accent: "#58c0b4", shoe: "#5a4b46" } } },
];
/** 외형을 부품 목록으로. 챙 있는 모자를 쓰면 정수리와 윗머리를 숨긴다. */
export const partsOf = (l: Look): string[] => ["body", l.parts.face, l.parts.hair, l.parts.bottom, l.parts.shoes, l.parts.top, l.parts.hat, l.parts.held].filter(Boolean);
export const hidden = (l: Look): string[] => (l.parts.hat === "hat-straw" || l.parts.hat === "hat-witch" ? ["hairTop", "hairCrown"] : []);
