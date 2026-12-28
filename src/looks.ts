// 플레이어의 외형: 칸마다 부품 하나, 채널마다 색 하나. 저장하고 주고받는 것은 이 자료뿐이다.
import { BASE, type Channel } from "./art/dye";

export type Slot = "face" | "hair" | "top" | "bottom" | "shoes" | "hat" | "extra" | "held";
export interface Look { parts: Record<Slot, string>; colors: Record<Channel, string> }
export const NONE = "";
export const SLOTS: { slot: Slot; name: string; items: [string, string][] }[] = [
  { slot: "hair", name: "머리", items: [["hair-short", "덥수룩"], ["hair-bob", "단발"], ["hair-twin", "양갈래"], ["hair-long", "긴 생머리"], ["hair-pony", "하나로 묶은"], ["hair-braid", "땋은"], ["hair-wave", "물결"], ["hair-curly", "곱슬"], ["hair-spiky", "삐죽"], ["hair-bun", "올린"], ["hair-crop", "짧게 친"], ["hair-part", "옆가르마"]] },
  { slot: "face", name: "눈매", items: [["face-round", "동그란"], ["face-sharp", "올라간"], ["face-sleepy", "처진"], ["face-calm", "차분한"], ["face-bold", "짙은 눈썹"], ["face-lash", "긴 속눈썹"], ["face-slit", "실눈"], ["face-freckle", "주근깨"], ["face-scar", "흉터"]] },
  { slot: "top", name: "윗옷", items: [["top-tunic", "모험가"], ["top-robe", "로브"], ["top-ranger", "사냥꾼"], ["top-sailor", "세일러"], ["top-overall", "멜빵"], ["top-plate", "기사 갑옷"], ["top-coat", "귀족 외투"], ["top-bodice", "마을 옷"], ["top-gambeson", "누비옷"], ["top-smith", "대장장이"], ["top-traveler", "여행자"]] },
  { slot: "bottom", name: "아래옷", items: [["bottom-shorts", "반바지"], ["bottom-skirt", "치마"], ["bottom-pants", "긴바지"], ["bottom-long", "긴 치마"], ["bottom-breeches", "무릎바지"], ["bottom-baggy", "통바지"], ["bottom-plate", "다리 갑옷"]] },
  { slot: "shoes", name: "신발", items: [["shoes-boots", "장화"], ["shoes-leather", "단화"], ["shoes-greaves", "정강이받이"], ["shoes-tall", "긴 장화"], ["shoes-sandals", "샌들"], ["shoes-fur", "털신"]] },
  { slot: "hat", name: "모자", items: [[NONE, "없음"], ["hat-straw", "밀짚모자"], ["hat-witch", "마법사 모자"], ["hat-cat", "고양이 귀"], ["hat-hood", "두건"], ["hat-helm", "투구"], ["hat-feather", "깃털 모자"], ["hat-scarf", "머릿수건"], ["hat-horns", "뿔"], ["hat-flowers", "화관"], ["hat-circlet", "작은 관"]] },
  { slot: "extra", name: "장신구", items: [[NONE, "없음"], ["extra-glasses", "안경"], ["extra-patch", "안대"], ["extra-beard", "수염"], ["extra-scarf", "목도리"], ["extra-cape", "긴 망토"], ["extra-pack", "배낭"], ["extra-earring", "귀걸이"]] },
  { slot: "held", name: "도구", items: [[NONE, "맨손"], ["held-sword", "검"], ["held-hoe", "괭이"]] },
];
export const COLORS: { channel: Channel; name: string; items: string[] }[] = [
  { channel: "skin", name: "피부", items: ["#ffe6d4", "#ffdcc4", "#fbcaa8", "#eeb48c", "#e0a37c", "#b57a58", "#94603f", "#6a4434"] },
  { channel: "hair", name: "머리색", items: ["#f3d27a", "#d99a4e", "#e0705a", "#a8483c", "#8a5a48", "#5f4438", "#4a4260", "#eceaf4", "#b8b4c4", "#f0a6b8", "#b9a4ec", "#8fc7e8", "#5e86c4", "#7fbf8a"] },
  { channel: "eye", name: "눈색", items: ["#3f9fd8", "#5bb36a", "#c98a2e", "#8a5a3c", "#c9506e", "#8a62cc", "#6c7488", "#3fb0a4"] },
  { channel: "top", name: "윗옷", items: ["#4f8fd0", "#3f5f9e", "#5b4f8f", "#c85d74", "#a84040", "#e58a5a", "#f0c75e", "#6fb58a", "#5d8a78", "#5a5676", "#8a6a52", "#e8e2ec"] },
  { channel: "trim", name: "안감", items: ["#f6f2ff", "#f3e6cc", "#d8c4a4", "#b9cbe0", "#f0c8cf", "#c8dcc0", "#5a5676", "#6d4f48"] },
  { channel: "bottom", name: "아래옷", items: ["#46507e", "#4f78a8", "#6d4f48", "#6d5a52", "#8a7460", "#5d8a78", "#a84f5c", "#8c8aa6", "#3f3a50", "#d8cdbb"] },
  { channel: "shoe", name: "신발", items: ["#5a4b46", "#7a4a34", "#a06a44", "#8c8aa6", "#5a4660", "#3f4a5c", "#8a3f3f", "#4f6a50"] },
  { channel: "accent", name: "장식", items: ["#f4b63e", "#ee6f7e", "#c94f56", "#e08a3c", "#58c0b4", "#5aa65e", "#5f8fe0", "#9a7be0"] },
];
export const PRESETS: { name: string; look: Look }[] = [
  { name: "모험가", look: { parts: { face: "face-round", hair: "hair-short", top: "top-tunic", bottom: "bottom-pants", shoes: "shoes-greaves", hat: NONE, extra: NONE, held: "held-sword" }, colors: { ...BASE, hair: "#f3d27a", top: "#4f8fd0", bottom: "#6d5a52", accent: "#c94f56" } } },
  { name: "마법사", look: { parts: { face: "face-sharp", hair: "hair-twin", top: "top-robe", bottom: "bottom-skirt", shoes: "shoes-boots", hat: "hat-witch", extra: NONE, held: NONE }, colors: { ...BASE, hair: "#b9a4ec", eye: "#c9506e", top: "#5b4f8f", bottom: "#5b4f8f", accent: "#f0c75e", shoe: "#5a4660" } } },
  { name: "농부", look: { parts: { face: "face-round", hair: "hair-bob", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-boots", hat: "hat-straw", extra: NONE, held: "held-hoe" }, colors: { ...BASE, hair: "#8a5a48", eye: "#5bb36a", top: "#e58a5a", bottom: "#4f78a8", accent: "#ee6f7e" } } },
  { name: "수인", look: { parts: { face: "face-sleepy", hair: "hair-long", top: "top-ranger", bottom: "bottom-shorts", shoes: "shoes-leather", hat: "hat-cat", extra: NONE, held: "held-sword" }, colors: { ...BASE, skin: "#e0a37c", hair: "#eceaf4", eye: "#c98a2e", top: "#5d8a78", bottom: "#46507e", accent: "#58c0b4", shoe: "#5a4b46" } } },
  { name: "기사", look: { parts: { face: "face-bold", hair: "hair-part", top: "top-plate", bottom: "bottom-plate", shoes: "shoes-greaves", hat: NONE, extra: "extra-cape", held: "held-sword" }, colors: { ...BASE, hair: "#5f4438", eye: "#6c7488", top: "#3f5f9e", bottom: "#3f3a50", accent: "#a84040", shoe: "#5a4b46" } } },
  { name: "대장장이", look: { parts: { face: "face-calm", hair: "hair-crop", top: "top-smith", bottom: "bottom-pants", shoes: "shoes-tall", hat: NONE, extra: "extra-beard", held: "held-sword" }, colors: { ...BASE, skin: "#e0a37c", hair: "#a8483c", eye: "#8a5a3c", top: "#d8c4a4", bottom: "#6d5a52", accent: "#e08a3c", shoe: "#7a4a34" } } },
  { name: "마을 사람", look: { parts: { face: "face-lash", hair: "hair-braid", top: "top-bodice", bottom: "bottom-long", shoes: "shoes-leather", hat: "hat-scarf", extra: NONE, held: "held-sword" }, colors: { ...BASE, hair: "#d99a4e", eye: "#5bb36a", top: "#5d8a78", bottom: "#a84f5c", accent: "#ee6f7e", shoe: "#7a4a34" } } },
  { name: "귀족", look: { parts: { face: "face-sharp", hair: "hair-wave", top: "top-coat", bottom: "bottom-breeches", shoes: "shoes-tall", hat: "hat-circlet", extra: NONE, held: "held-sword" }, colors: { ...BASE, hair: "#eceaf4", eye: "#8a62cc", top: "#5b4f8f", bottom: "#d8cdbb", accent: "#f4b63e", shoe: "#3f4a5c" } } },
];
/** 정수리를 덮는 모자. 윗머리를 숨긴다. */
const COVER = new Set(["hat-straw", "hat-witch", "hat-hood", "hat-helm", "hat-feather", "hat-scarf"]);
/** 외형을 부품 목록으로. 챙 있는 모자를 쓰면 정수리와 윗머리를 숨긴다. */
export const partsOf = (l: Look): string[] => ["body", l.parts.face, l.parts.hair, l.parts.bottom, l.parts.shoes, l.parts.top, l.parts.extra, l.parts.hat, l.parts.held].filter(Boolean);
export const hidden = (l: Look): string[] => (COVER.has(l.parts.hat) ? ["hairTop", "hairCrown"] : []);
