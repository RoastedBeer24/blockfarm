// 작물 도감: 가방 창의 탭. 계절마다 심을 수 있는 작물을 늘어놓고, 거두어 본 것은 그림으로, 아직인 것은 윤곽으로 보인다.
import { KINDS_OF, type Sort } from "../sim/crops";
import { type Crop, CROPS } from "../sim/items";
import { seasonOf, SEASONS } from "../sim/season";
import type { World } from "../sim/world";
import { PLACES } from "./bag";
import { type Icon, icon } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const sorts = Object.keys(KINDS_OF) as Sort[], ALL = (Object.keys(CROPS) as Crop[]).sort((a, b) => sorts.indexOf(CROPS[a].sort) - sorts.indexOf(CROPS[b].sort));
/** 작물의 특징을 말로. 씨앗의 툴팁도 같이 쓴다. */
export const traits = (k: Crop): string[] => {
  const c = CROPS[k];
  return [c.trellis && "받침대를 타고 오른다", c.year && "해마다 다시 난다", c.many && "여러 개 나온다", c.big && "아홉 칸에 모아 심으면 커지기도 한다"].filter(Boolean) as string[];
};
export const seasonsOf = (k: Crop): string => (CROPS[k].when.length > 3 ? "언제나" : CROPS[k].when.map((s) => SEASONS[s]).join(", "));
/** 계절의 목록. -1이면 모두다. */
export const pageOf = (season: number): Crop[] => (season < 0 ? ALL : ALL.filter((k) => CROPS[k].when.includes(season as never)));

export class BookView {
  open = false;
  private season = 0;
  private pick: Crop | null = null;
  private last = "";
  constructor() {
    $("#bagbook").addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-season]");
      if (b) (this.season = +b.dataset.season!), (this.pick = null), (this.last = ""), ($("#bagbook .pages").scrollTop = 0);
    });
    $("#bagbook").addEventListener("pointerover", (e) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>("[data-crop]")?.dataset.crop as Crop | undefined;
      if (k && k !== this.pick) (this.pick = k), (this.last = "");
    });
    $("#bagbook").addEventListener("focusin", (e) => {
      const k = (e.target as HTMLElement).dataset.crop as Crop | undefined;
      if (k) (this.pick = k), (this.last = "");
    });
  }
  show(on: boolean, w: World | null): void {
    if (on && !this.open && w) (this.season = w.seasons ? seasonOf(w.day) : 0), (this.pick = null);
    (this.open = on), (this.last = ""), ($("#bagbook").hidden = !on);
  }
  private grid = "";
  draw(w: World): void {
    if (!this.open) return;
    const key = JSON.stringify([this.season, this.pick, w.book]);
    if (key === this.last) return;
    this.last = key;
    const got = (l: Crop[]) => l.filter((k) => w.book[k]).length, tab = (s: number, n: string) => { const l = pageOf(s); return `<button data-season="${s}" class="${s === this.season ? "on" : ""}">${n} ${got(l)}/${l.length}</button>`; };
    // 가리킬 때마다 목록까지 새로 만들지 않는다
    const grid = JSON.stringify([this.season, w.book]);
    if (grid !== this.grid || !$("#bagbook .pages").childElementCount) {
      this.grid = grid;
      $("#bagbook .kinds").innerHTML = SEASONS.map((n, s) => tab(s, n)).join("") + tab(-1, "전체");
      $("#bagbook .pages").innerHTML = pageOf(this.season).map((k) => `<button class="slot${w.book[k] ? "" : " unknown"}" data-crop="${k}" aria-label="${CROPS[k].name}${w.book[k] ? "" : ", 아직 수확하지 않았다"}">${icon(CROPS[k].item as Icon)}</button>`).join("");
    }
    const k = this.pick, c = k && CROPS[k], n = (k && w.book[k]) ?? 0;
    $("#bagbook .note").innerHTML = k && c ? `<span class="${n ? "" : "unknown"}">${icon(c.item as Icon, 2)}</span><div><b>${c.name}</b> <small>${KINDS_OF[c.sort]}${n ? `, 지금까지 ${n}개 수확` : ", 아직 수확하지 않았다"}</small>${n ? `${c.about}. ` : ""}${PLACES[c.bed]}. 심는 계절: ${seasonsOf(k)}.${n && traits(k).length ? ` ${traits(k).join(", ")}.` : ""}${c.level > 1 ? ` 씨앗은 농사 레벨 ${c.level}부터 살 수 있다.` : ""}</div>` : `<div>한 번이라도 수확한 작물은 그림이 채워진다. 작물을 가리키면 심는 곳과 철을 볼 수 있다</div>`;
  }
}
