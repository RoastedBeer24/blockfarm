// 만들기 창: 왼쪽에 만들 수 있는 것, 오른쪽에 재료와 단추. 무엇을 만드는지는 계산의 RECIPES가 정한다.
import { RECIPES } from "../sim/craft";
import { type Item, ITEM } from "../sim/items";
import type { Bench, World } from "../sim/world";
import { type Icon, icon } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const WHERE: Record<Bench, [string, string]> = { hand: ["손으로 만들기", ""], bench: ["작업대", "작업대 곁에서 만든다"], fire: ["모닥불", "타고 있는 모닥불 곁에서 만든다"] };
export class Workshop {
  /** 어디서 만드는 중인가. hand는 가방 창의 탭이고, 나머지는 그 자리의 창이다. */
  at: Bench | null = null;
  readonly recipes = RECIPES;
  onMake: (make: Item, count: number) => void = () => {};
  private pick: Item = RECIPES[0].make;
  private last = "";
  constructor() {
    for (const id of ["#craft", "#bagcraft"]) $(id).addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-make], [data-n], [data-close]");
      if (e.target === $("#craft") || b?.dataset.close !== undefined) return this.show(null);
      if (!b || b.disabled) return;
      if (b.dataset.make) (this.pick = b.dataset.make as Item), (this.last = "");
      else this.show(null), this.onMake(this.pick, +b.dataset.n!);
    });
  }
  show(at: Bench | null): void {
    (this.at = at), (this.last = "");
    if (at && RECIPES.find((r) => r.make === this.pick)!.at !== at) this.pick = RECIPES.find((r) => r.at === at)!.make;
    $("#bagcraft").innerHTML = $("#craft .win").innerHTML = "";
    $("#craft").hidden = !at || at === "hand";
    $("#bagcraft").hidden = at !== "hand";
  }
  draw(w: World): void {
    const at = this.at;
    if (!at) return;
    const p = w.players[0], near = w.benches(p), key = JSON.stringify([at, this.pick, [...near], p.bag]);
    if (key === this.last) return;
    this.last = key;
    const r = RECIPES.find((q) => q.make === this.pick)!, most = near.has(at) ? w.canMake(p, r) : 0, d = ITEM[r.make];
    const things = RECIPES.filter((q) => q.at === at).map((q) => {
      const n = near.has(at) ? w.canMake(p, q) : 0;
      return `<button class="slot${q.make === this.pick ? " on" : ""}${n ? "" : " cant"}" data-make="${q.make}" data-thing="${q.make}" aria-label="${ITEM[q.make].name}">${icon(q.make as Icon)}${n > 1 ? `<b>${n * (q.n ?? 1)}</b>` : ""}</button>`;
    }).join("");
    const many = [...new Set([1, 5, most])].filter((n) => n === 1 || (n > 1 && n <= most));
    $(at === "hand" ? "#bagcraft" : "#craft .win").innerHTML = `${at === "hand" ? "" : `<header><h2>${WHERE[at][0]}</h2><button data-close>닫기</button></header>`}<div class="two"><div class="things">${things}</div>`
      + `<div class="detail"><div class="big">${icon(r.make as Icon, 2)}<div><b>${d.name}${(r.n ?? 1) > 1 ? ` ${r.n}개` : ""}</b><small>가진 것 ${p.bag[r.make]}개</small></div></div><p>${d.about}</p>`
      + (Object.entries(r.needs) as [Item, number][]).map(([k, n]) => `<div class="need${p.bag[k] < n ? " short" : ""}" data-thing="${k}">${icon(k as Icon)}<span>${ITEM[k].name}</span><b>${p.bag[k]} / ${n}</b></div>`).join("")
      + `<div class="make">${many.map((n) => `<button data-n="${n}" ${n > most ? "disabled" : ""}>${n === 1 ? "하나 만들기" : `${n}번 만들기`}</button>`).join("")}</div>${near.has(at) ? "" : `<p class="note">${WHERE[at][1]}</p>`}</div></div>`;
  }
}
