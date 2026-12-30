// 물건의 툴팁: 툴바, 가방, 출하 상자, 만들기 창 어디서든 물건 위에 마우스를 올리면 무엇인지 곁에 띄운다.
// 화면의 어느 요소든 data-thing에 이름을 적으면 저절로 된다.
import { BOW } from "../sim/archery";
import { perk } from "../sim/calling";
import { RECIPES } from "../sim/craft";
import { cooked, CROPS, isTag, type Item, ITEM, TAGS } from "../sim/items";
import { WOODS } from "../sim/woods";
import { CAN } from "../sim/stuff";
import { TOOLS as WEAPONS } from "../sim/weapons";
import type { World } from "../sim/world";
import { isTool, type Thing, TOOLS, WIELD } from "./bag";
import { seasonsOf, traits } from "./book";
import { HUD } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const span = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ""}` : `${s}초`);
const KIND = { slash: "참격", pierce: "관통", blunt: "타격", fire: "화염" };
const MAT: Record<string, string> = { tree: "나무", wood: "나무 물건", stone: "바위", clay: "항아리", straw: "짚과 풀" };
/** 물건 하나의 설명: 이름, 한 줄 설명, 알아 둘 숫자들. */
export function tell(t: Thing, w: World): { name: string; about: string; facts: [string, string][] } {
  const p = w.me, facts: [string, string][] = [];
  if (isTool(t)) {
    const n = WIELD[t];
    if (t === "can") facts.push(["남은 물", `${p.can} / ${CAN}`]);
    if (n !== undefined) {
      const q = WEAPONS[n], hits = [...new Set(q.blows.map((b) => KIND[b.kind]))].join(", ");
      facts.push(["피해", `${hits} ${[...new Set(q.blows.map((b) => b.power))].join(", ")}`]);
      const one = q.blows[0], pace = one.free + (one.shot ? BOW.full : 0);
      facts.push(["무게", `${q.mass}kg`], ["공격 속도", `${pace < 0.45 ? "빠르다" : pace < 0.6 ? "보통" : pace < 0.72 ? "느리다" : "매우 느리다"} (1초에 ${(1 / pace).toFixed(1)}번)`], ["스태미나", `한 번에 ${one.cost}`]);
      for (const [m, k] of Object.entries(q.bite ?? {})) facts.push([MAT[m] ?? m, `${k}배`]);
      const s = p.blades[n];
      if (s.burn > 0) facts.push(["상태", "날이 불타고 있다"]);
      else if (s.hot > 0) facts.push(["상태", "날이 달궈졌다"]);
      else if ((s.oil ?? 0) > 0) facts.push(["상태", "기름을 발랐다"]);
    }
    return { name: TOOLS[t][0], about: TOOLS[t][1], facts };
  }
  const heals = (n: number) => Math.round(n * perk(p, "feast")), d = ITEM[t], used = [...new Set(RECIPES.filter((r) => Object.keys(r.needs).some((k) => k === t || (isTag(k) && TAGS[k].includes(t)))).map((r) => ITEM[r.make].name))];
  facts.push(["가진 것", `${p.bag[t]}개`]);
  if (d.food) facts.push(["먹으면", `체력 +${heals(d.food)}`]);
  if (d.raw) facts.push(["구우면", `${ITEM[cooked(t as Item)].name}, 체력 +${heals(ITEM[cooked(t as Item)].food!)}`]);
  if (d.fuel) facts.push(["땔감", span(d.fuel)]);
  if (d.seed) {
    const c = CROPS[d.seed], own = traits(d.seed);
    facts.push(["심는 곳", { soil: "밭", paddy: "논", shore: "물가", log: "버섯 재배목", tree: "빈 땅", pot: "화분" }[c.bed]], ["심는 계절", seasonsOf(d.seed)], ["성장 기간", `${c.days}일${c.again && c.again !== c.days ? `, 그 뒤 ${c.again}일마다` : ""}`], ["주문", `${d.cost}골드`]);
    if (own.length) facts.push(["특징", own.join(", ")]);
  }
  if (d.bed) facts.push(["쓰기", d.bed === "paddy" ? "빈 밭을 가리켜 놓는다" : "빈 땅을 가리켜 놓는다"]);
  if (d.wood && d.wood !== "oak") {
    const q = WOODS[d.wood], pct = (v: number) => `${v < 1 ? "-" : "+"}${Math.round(Math.abs(v - 1) * 100)}%`;
    facts.push(["참나무와 비교하면", `무게 ${pct(q.mass)}, 튼튼함 ${pct(q.hard)}`]);
  }
  if (d.wood) facts.push([WOODS[d.wood].name, WOODS[d.wood].about]);
  if (d.place) facts.push(["쓰기", "땅을 가리켜 놓는다"]);
  if (p.worn[t]?.length) facts.push(["사용하던 것", `${p.worn[t]!.length}개`]);
  if (used.length) facts.push(["재료", used.join(", ")]);
  facts.push(["가격", `${w.worth(t)}골드`]);
  return { name: d.name, about: d.about, facts };
}
export class Hint {
  private el = $("#card");
  private at: { x: number; y: number } | null = null;
  private last = "";
  constructor() {
    addEventListener("pointermove", (e) => (this.at = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null));
    addEventListener("pointerdown", (e) => e.pointerType !== "mouse" && (this.at = null));
    document.documentElement.addEventListener("pointerleave", () => (this.at = null));
  }
  draw(w: World): void {
    // 끌고 있는 동안은 가린다
    const box = this.at && !$("#drag") ? document.elementFromPoint(this.at.x, this.at.y)?.closest<HTMLElement>("[data-thing]") : null, t = box?.dataset.thing as Thing | undefined;
    this.el.hidden = !t;
    if (!t || !box) return void (this.last = "");
    const q = tell(t, w), html = `<b>${q.name}</b><p>${q.about}</p>${q.facts.map(([k, v]) => `<div><span>${k}</span><i>${v}</i></div>`).join("")}`;
    if (html !== this.last) this.el.innerHTML = this.last = html;
    // 가리킨 칸을 가리지 않게 위나 아래에 띄운다
    const r = box.getBoundingClientRect(), W = this.el.offsetWidth * HUD.k, H = this.el.offsetHeight * HUD.k, up = r.top - H - 8;
    // 재료 줄은 곁의 단추와 글을 가리지 않게 옆에 띄운다
    if (box.classList.contains("need") && r.right + W + 30 < innerWidth) return void (this.el.style.transform = `translate(${Math.round(r.right + 26)}px, ${Math.round(Math.max(8, Math.min(innerHeight - H - 8, r.top - 12)))}px) scale(${HUD.k})`);
    this.el.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - W - 8, r.left + r.width / 2 - W / 2)))}px, ${Math.round(up > 8 ? up : Math.min(innerHeight - H - 8, r.bottom + 8))}px) scale(${HUD.k})`;
  }
}
