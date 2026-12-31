// 일하는 자리의 창: 모닥불에 굽거나 땔감을 넣을 때처럼, 무엇을 쓸지 골라야 하는 일. 쓸 수 있는 것은 JOBS의 uses에서 온다.
import { perk } from "../sim/calling";
import { cooked, type Item, ITEM } from "../sim/items";
import { JOBS } from "../sim/jobs";
import { BIN, ROT, SCOOP } from "../sim/manure";
import type { Body, Deed, World } from "../sim/world";
import { about, type Icon, icon } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
/** 일마다 고른 것이 무엇이 되는지. 새 일을 더하면 여기에 한 줄 적는다. */
const RESULT: Partial<Record<Deed, (k: Item, w: World, b: Body) => string>> = {
  cook: (k, w) => { const c = cooked(k); return `${icon(c as Icon)}<span>${ITEM[c].name}<small>체력 +${Math.round(ITEM[c].food! * perk(w.me, "feast"))}, ${w.worth(c)}골드</small></span>`; },
  stoke: (k) => `${icon("flame")}<span>${about(ITEM[k].fuel!)} 더 탄다</span>`,
  rot: (k, w, b) => `${icon("compost")}<span>퇴비 ${Math.min(SCOOP, w.me.bag[k], BIN - w.binOf(b).all)}개<small>${ROT}일 뒤</small></span>`,
};
export class Station {
  at: { target: Body; name: string; tab: Deed; tabs: Deed[]; first: Item | null } | null = null;
  onPick: (deed: Deed, item: Item, target: Body) => void = () => {};
  private last = "";
  constructor() {
    $("#station").addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab], [data-item], [data-close]"), q = this.at;
      if (e.target === $("#station") || b?.dataset.close !== undefined) return this.show(null);
      if (!b || !q) return;
      if (b.dataset.tab) (q.tab = b.dataset.tab as Deed), (this.last = "");
      else this.show(null), this.onPick(q.tab, b.dataset.item as Item, q.target);
    });
  }
  show(at: Station["at"]): void {
    (this.at = at), (this.last = "");
    $("#station").hidden = !at;
  }
  draw(w: World): void {
    const q = this.at;
    if (!q) return;
    // 쓰던 것이 없어졌거나 멀어졌으면 닫는다
    if (q.target.gone > 0 || Math.hypot(q.target.x - w.me.x, q.target.z - w.me.z) > 3) return this.show(null);
    const p = w.me, lit = q.target.state.burn, have = JOBS[q.tab].uses!.filter((k) => p.bag[k] > 0).sort((a, b) => +(b === q.first) - +(a === q.first)), key = JSON.stringify([q.tab, q.tabs, have.map((k) => p.bag[k]), lit > 0, q.target.fuel, q.target.brew?.length]), note = lit > 0 ? `${about(lit)}쯤 더 탄다` : "";
    // 남은 시간은 글만 바꾼다. 통째로 다시 그리면 누르던 단추가 사라진다
    const line = $("#station [data-lit]");
    if (key === this.last && line && line.textContent !== note) line.textContent = note;
    if (key === this.last) return;
    this.last = key;
    $("#station .win").innerHTML = `<header><h2>${q.name}</h2><button data-close>닫기</button></header><p>${q.target.brew ? `${BIN}개까지 들어간다. 지금 ${w.binOf(q.target).all}개` : lit > 0 ? `<span data-lit>${note}</span>` : (q.target.fuel ?? 0) > 0 ? `꺼져 있다. 땔감 ${about(q.target.fuel!)}치` : "땔감이 없다. 넣어야 다시 붙는다"}</p>`
      + `<div class="tabs">${q.tabs.map((t) => `<button data-tab="${t}" class="${t === q.tab ? "on" : ""}">${icon(t as Icon)}${JOBS[t].name}</button>`).join("")}</div>`
      + (have.length ? have.map((k) => `<button class="use" data-item="${k}">${icon(k as Icon)}<span>${ITEM[k].name}<small>${p.bag[k]}개 있다</small></span><i class="to">→</i>${RESULT[q.tab]?.(k, w, q.target) ?? ""}</button>`).join("") : `<p>${q.tab === "cook" ? "구울 것이 없다. 작물이나 사과, 계란, 고기가 필요하다" : "넣을 것이 없다. 판자, 숯, 짚을 땔감으로 쓸 수 있다"}</p>`);
  }
}
