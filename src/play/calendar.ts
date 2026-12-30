// 달력: 가방 창의 탭. 한 계절이 한 장이고, 지난 날씨와 심은 작물이 다 자랄 날을 보인다. 화면에서만 셈한다.
import { rangeOf, skyOf } from "../sim/climate";
import { type Crop, CROPS, isCrop } from "../sim/items";
import { stepOf } from "../sim/manure";
import { dateOf, LONG, seasonOf, SEASONS, WEATHER, WINTER, yearOf } from "../sim/season";
import { type Body, nameOf, type World } from "../sim/world";
import { type Icon, icon } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
/** 그 작물이 다 자라 있을 날. 날마다 물을 준다고 친다. 계절이 끝나 못 거두면 0이다. */
export function ripeOn(w: World, b: Body): number {
  const c = CROPS[nameOf(b) as Crop];
  let g = b.grown ?? 1;
  if (g >= 1) return w.day;
  // 자라는 셈은 날이 바뀐 뒤의 계절로 한다 (farm.ts의 grow, season.ts의 turn)
  for (let d = w.day + 1; d <= w.day + LONG * 4; d++) {
    const on = b.bed === "pot" || !w.seasons || c.when.includes(seasonOf(d) as never);
    if (on) g += stepOf(c, g, b.rich);
    else if (!c.year) return 0;
    else if (seasonOf(d) !== WINTER) g = Math.min(1 - (c.again ?? 1) / c.days, g + stepOf(c, g, b.rich));
    if (g > 1 - 1e-6) return d;
  }
  return 0;
}
/** 심은 작물을 다 자랄 날마다 모은다. 0에는 못 거두는 것이 모인다. */
export function harvests(w: World): Map<number, Map<Crop, number>> {
  const out = new Map<number, Map<Crop, number>>();
  for (const b of w.plots) if (b.gone <= 0 && !b.dead && isCrop(nameOf(b))) {
    const d = ripeOn(w, b), k = nameOf(b) as Crop, day = out.get(d) ?? new Map<Crop, number>();
    day.set(k, (day.get(k) ?? 0) + 1), out.set(d, day);
  }
  return out;
}
export class CalendarView {
  open = false;
  /** 내일 날씨를 아는가: 우편함을 읽은 날이 오늘이다. */
  mail = (): number => 0;
  private season = 0;
  private pick = 0;
  private last = "";
  constructor() {
    const box = $("#bagcal");
    box.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-season]");
      if (b) (this.season = +b.dataset.season!), (this.pick = 0), (this.last = "");
    });
    const over = (e: Event) => { const d = +((e.target as HTMLElement).closest<HTMLElement>("[data-day]")?.dataset.day ?? 0); if (d && d !== this.pick) (this.pick = d), (this.last = ""); };
    box.addEventListener("pointerover", over), box.addEventListener("focusin", over);
  }
  show(on: boolean, w: World | null): void {
    if (on && !this.open && w) (this.season = seasonOf(w.day)), (this.pick = w.day);
    (this.open = on), (this.last = ""), ($("#bagcal").hidden = !on);
  }
  /** 그날의 날씨. 모르면 없다. */
  private sky(w: World, d: number) {
    if (!w.seasons || d > w.day + 1 || (d === w.day + 1 && this.mail() !== w.day)) return null;
    return w.forced && d >= w.day ? w.forced : skyOf(w.luck, d).kind;
  }
  draw(w: World): void {
    if (!this.open) return;
    const all = harvests(w), key = JSON.stringify([this.season, this.pick, w.day, this.mail(), w.forced, [...all].map(([d, m]) => [d, ...m])]);
    if (key === this.last) return;
    this.last = key;
    // 이번 해의 그 계절. 지난 계절은 지난 날씨를, 올 계절은 작물을 보인다
    const first = (yearOf(w.day) - 1) * LONG * 4 + this.season * LONG + 1, late = all.get(0), end = w.day - dateOf(w.day) + LONG;
    $("#bagcal .kinds").innerHTML = SEASONS.map((n, s) => `<button data-season="${s}" class="${s === this.season ? "on" : ""}">${n}</button>`).join("");
    const cell = (d: number) => {
      const sky = this.sky(w, d), crops = d >= w.day ? [...(all.get(d) ?? [])] : [], lost = d === end && late;
      const list = [...crops.map(([k, n]) => [k, n, ""] as const), ...(lost ? [...late].map(([k, n]) => [k, n, "lost"] as const) : [])];
      return `<button data-day="${d}" class="${d < w.day ? "past" : d === w.day ? "now" : ""}${d === this.pick ? " pick" : ""}"><s>${dateOf(d)}</s>${sky ? `<span class="sky">${icon(`w-${sky}` as Icon)}</span>` : ""}<span class="crops">${list.slice(0, 2).map(([k, n, c]) => `<em class="${c}">${icon(k as Icon)}${n > 1 ? `<b>${n}</b>` : ""}</em>`).join("")}${list.length > 2 ? "<u>+</u>" : ""}</span></button>`;
    };
    $("#bagcal .days").innerHTML = [..."월화수목금토일"].map((t) => `<h4>${t}</h4>`).join("") + Array.from({ length: LONG }, (_, i) => cell(first + i)).join("");
    const d = this.pick, sky = d ? this.sky(w, d) : null, crops = d >= w.day ? [...(all.get(d) ?? [])] : [], names = (l: [Crop, number][]) => l.map(([k, n]) => `${CROPS[k].name}${n > 1 ? ` ${n}` : ""}`).join(", ");
    const lines = !d ? [] : [
      sky ? `${WEATHER[sky]}, ${rangeOf(w.luck, d, sky).join("도에서 ")}도` : d === w.day + 1 ? "내일 날씨는 우편함에서 볼 수 있다" : "",
      crops.length ? `${d === w.day ? "수확할 수 있다" : "다 자란다"}: ${names(crops)}` : "",
      d === end && late ? `<span class="lost">계절이 끝나기 전에 다 자라지 못한다: ${names([...late])}</span>` : "",
    ].filter(Boolean);
    $("#bagcal .note").innerHTML = d ? `<div><b>${SEASONS[seasonOf(d)]} ${dateOf(d)}일</b>${d === w.day ? " 오늘" : d === w.day + 1 ? " 내일" : d > w.day ? ` ${d - w.day}일 뒤` : ""}<br>${lines.join("<br>") || "적힌 것이 없다"}</div>` : "<div>날을 가리키면 자세히 볼 수 있다. 다 자랄 날은 날마다 물을 준다고 보고 계산한다</div>";
  }
}
