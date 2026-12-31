// 마을 가게의 창: 왼쪽에 파는 것, 오른쪽에 고른 것의 설명과 사기 단추. 진료소는 위에 치료가 있다. 값과 물건은 sim/market.ts가 정한다.
import { CROPS, KINDS_OF, type Sort } from "../sim/crops";
import { type Item, ITEM } from "../sim/items";
import { SHOPS } from "../sim/market";
import type { Input, ShopId } from "../sim/types";
import type { World } from "../sim/world";
import { EASY, PLACES } from "./bag";
import { tell } from "./hint";
import { chips, type Icon, icon } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
export class Store {
  at: { id: ShopId; keeper: string } | null = null;
  onTrade: (t: NonNullable<Input["trade"]>) => void = () => {};
  private pick: Item | null = null;
  private seeds = true;
  /** 씨앗의 갈래: 추천, 전체, 또는 작물의 분류. */
  private kind: Sort | "easy" | "all" = "easy";
  private last = "";
  constructor() {
    $("#store").addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-item], [data-n], [data-cure], [data-close], [data-side], [data-kind]"), id = this.at?.id;
      if (e.target === $("#store") || b?.dataset.close !== undefined) return this.show(null);
      if (!b || b.disabled || !id) return;
      if (b.dataset.side) (this.seeds = b.dataset.side === "seeds"), (this.pick = null), (this.last = "");
      else if (b.dataset.kind) (this.kind = b.dataset.kind as Store["kind"]), (this.pick = null), (this.last = ""), ($("#store .things").scrollTop = 0);
      else if (b.dataset.item) (this.pick = b.dataset.item as Item), (this.last = "");
      else if (b.dataset.cure !== undefined) this.onTrade({ shop: id, cure: true });
      else if (this.pick) this.onTrade({ shop: id, buy: this.pick, n: +b.dataset.n! });
    });
  }
  show(at: Store["at"]): void {
    (this.at = at), (this.last = ""), (this.pick = null), (this.seeds = true);
    $("#store").hidden = !at;
  }
  draw(w: World): void {
    const q = this.at, p = w.me;
    if (!q) return;
    if (!w.atShop(p, q.id) || p.down) return this.show(null);
    const s = SHOPS[q.id], all = w.goods(p, q.id), sown = s.seeds && this.seeds, seeds = all.filter((g) => ITEM[g.item].seed), sortOf = (g: { item: Item }) => CROPS[ITEM[g.item].seed!].sort;
    const kinds = ([["easy", "추천", seeds.filter((g) => EASY.has(ITEM[g.item].seed!))], ["all", "전체", seeds], ...(Object.entries(KINDS_OF) as [Sort, string][]).map(([k, n]) => [k, n, seeds.filter((g) => sortOf(g) === k)])] as [Store["kind"], string, typeof seeds][]).filter((k) => k[2].length), kind = kinds.find((k) => k[0] === this.kind) ?? kinds[0];
    // 레벨이 모자란 씨앗은 뒤에 둔다
    const list = sown ? [...(kind?.[2] ?? [])].sort((a, b) => +a.far - +b.far) : s.seeds ? all.filter((g) => !ITEM[g.item].seed) : all, g = list.find((k) => k.item === this.pick) ?? list.find((k) => !k.far) ?? list[0], cure = s.cure ? w.cureCost(p) : 0;
    const key = JSON.stringify([q.id, this.seeds, this.kind, g?.item, w.money, cure, g && p.bag[g.item], w.day, p.skills.farm]);
    if (key === this.last) return;
    (this.last = key), (this.pick = g?.item ?? null);
    const top = $("#store .things")?.scrollTop ?? 0, most = g ? Math.floor(w.money / g.cost) : 0, t = g && tell(g.item, w);
    $("#store .win").innerHTML = `<header><h2>${s.name}</h2><span class="purse">${icon("coin" as Icon)}${w.money}</span><button data-close>닫기</button></header>`
      + (s.seeds ? `<div class="tabs"><button data-side="seeds" class="${this.seeds ? "on" : ""}">제철 씨앗</button><button data-side="goods" class="${this.seeds ? "" : "on"}">농장 물건</button></div>` : "")
      + (sown ? `<div class="kinds">${kinds.map(([k, n, l]) => `<button data-kind="${k}" class="${k === kind[0] ? "on" : ""}">${n} ${l.length}</button>`).join("")}</div>` : "")
      + (s.cure ? `<div class="cure"><span>${cure ? "다친 데와 몸살을 모두 치료한다" : "아픈 데가 없다"}</span><button data-cure ${cure && w.money >= cure ? "" : "disabled"}>${cure ? `치료받기 ${cure}골드` : "치료받기"}</button></div>` : "")
      + `<div class="two"><div class="things">${list.map((k) => `<button class="slot${k === g ? " on" : ""}${k.far || w.money < k.cost ? " cant" : ""}" data-item="${k.item}" data-thing="${k.item}" aria-label="${ITEM[k.item].name} ${k.cost}골드">${icon(k.item as Icon)}<b>${k.cost}</b></button>`).join("")}</div>`
      + (g && t ? `<div class="detail"><div class="big">${icon(g.item as Icon, 2)}<div><b>${t.name}</b>${chips(t.tags)}<small>가진 것 ${p.bag[g.item]}개</small></div></div><p>${t.about}${ITEM[g.item].seed ? `. ${PLACES[CROPS[ITEM[g.item].seed!].bed]}` : ""}</p><div class="cost"><span>값</span><b>${g.cost}골드</b></div>${g.far ? `<p class="note">농사 레벨이 더 올라야 심을 수 있다</p>` : ""}<div class="make">${[1, 5, 10].map((n) => `<button data-n="${n}" ${g.far || n > most ? "disabled" : ""}>${n}개 사기</button>`).join("")}</div></div>` : `<div class="detail"><p>지금은 팔 것이 없다</p></div>`) + "</div>";
    $("#store .things").scrollTop = top;
  }
}
