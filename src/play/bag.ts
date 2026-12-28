// 툴바와 가방: 열두 칸씩 석 줄. 맨 윗줄이 툴바다. 무엇이 몇 개인지는 계산(World)이 갖고, 여기서는 칸의 차례와 고른 칸만 갖는다.
import { CAN, FOOD, type Item, ITEMS, PRICE, SEED_COST } from "../sim/stuff";
import type { Player, World } from "../sim/world";
import { type Icon, icon } from "./ui";

export type Tool = "sword" | "axe" | "pick" | "sickle" | "can";
export type Thing = Tool | Item;
const TOOLS: Record<Tool, [string, string]> = {
  sword: ["롱소드", "싸움에 쓴다. 불에 달구거나 기름을 바를 수 있다"], axe: ["도끼", "나무를 벤다"], pick: ["곡괭이", "바위를 캔다"], sickle: ["낫", "풀과 덤불을 한 번에 넓게 벤다"], can: ["물뿌리개", "밭에 물을 준다. 우물이나 샘에서 채운다"],
};
const ABOUT: Partial<Record<Item, string>> = {
  gel: "슬라임이 남긴 끈적한 덩어리", core: "슬라임의 속에 있던 결정. 비싸게 팔린다", plank: "땔감으로 쓴다", coal: "오래 타는 땔감", shard: "깨진 항아리 조각", stone: "바위에서 캔 돌", straw: "금세 타는 땔감", seed: "빈 밭에 심는다. 물 준 날만 자란다", roast: "모닥불에 구운 음식",
};
export const isTool = (t: Thing | null): t is Tool => !!t && t in TOOLS;
export const ROW = 12, SIZE = 36;
const $ = (s: string) => document.querySelector(s) as HTMLElement;

export class BagView {
  slots: (Thing | null)[] = [...(["sword", "axe", "pick", "sickle", "can", "seed"] as Thing[]), ...Array(SIZE - 6).fill(null)];
  at = 0;
  /** 가방이 열렸는가. ship이면 출하 상자다. */
  open: "" | "bag" | "ship" = "";
  /** 옮기려고 집은 칸. */
  private held = -1;
  private seen = -1;
  onTrade: (t: { sell?: Item; buy?: number }) => void = () => {};
  onPick: () => void = () => {};
  private last = "";

  constructor() {
    const bar = $("#toolbar"), grid = $("#grid"), cell = (i: number) => {
      const b = document.createElement("button");
      b.className = "slot";
      b.dataset.i = String(i);
      return b;
    };
    for (let i = 0; i < ROW; i++) bar.append(cell(i));
    for (let i = 0; i < SIZE; i++) grid.append(cell(i));
    bar.addEventListener("pointerdown", (e) => {
      const i = this.index(e);
      e.stopPropagation();
      if (i >= 0) this.pick(i);
    });
    grid.addEventListener("pointerdown", (e) => {
      const i = this.index(e);
      if (i < 0) return;
      const t = this.slots[i];
      this.seen = i;
      if (this.open === "ship") {
        if (t && !isTool(t)) this.onTrade({ sell: t });
      } else if (this.held < 0) this.held = t ? i : -1;
      else ([this.slots[i], this.slots[this.held]] = [this.slots[this.held], this.slots[i]]), (this.held = -1);
      this.last = "";
    });
    grid.addEventListener("pointermove", (e) => {
      const i = this.index(e);
      if (i !== this.seen) (this.seen = i), (this.last = "");
    });
    $("#buy").onclick = () => this.onTrade({ buy: 1 });
  }
  private index(e: Event): number {
    const b = (e.target as HTMLElement).closest<HTMLElement>(".slot");
    return b ? +b.dataset.i! : -1;
  }
  pick(i: number): void {
    this.at = (i + ROW) % ROW;
    this.last = "";
    this.onPick();
  }
  get now(): Thing | null {
    return this.slots[this.at];
  }
  show(what: "" | "bag" | "ship"): void {
    (this.open = what), (this.held = -1), (this.seen = -1), (this.last = "");
    $("#bagwin").hidden = !what;
    document.body.classList.toggle("paused", !!what);
  }
  /** 새로 얻은 것에 칸을 주고, 다 쓴 것은 비운다. */
  sync(p: Player): void {
    this.slots.forEach((t, i) => t && !isTool(t) && !p.bag[t] && (this.slots[i] = null));
    for (const k of Object.keys(ITEMS) as Item[]) if (p.bag[k] > 0 && !this.slots.includes(k)) {
      const i = this.slots.indexOf(null);
      if (i >= 0) this.slots[i] = k;
    }
  }
  draw(w: World): void {
    const p = w.players[0];
    this.sync(p);
    const look = JSON.stringify([this.slots, this.at, this.open, this.held, this.seen, p.can, p.bag, w.money, w.shipped, w.ordered]);
    if (look === this.last) return;
    this.last = look;
    const fill = (b: HTMLElement, i: number) => {
      const t = this.slots[i];
      b.classList.toggle("on", b.parentElement!.id === "toolbar" ? i === this.at : i === this.held);
      b.setAttribute("aria-label", t ? this.name(t) : "빈 칸");
      b.innerHTML = (i < ROW ? `<s>${"1234567890-="[i]}</s>` : "") + (t ? icon(t as Icon) + (t === "can" ? `<u style="--k:${p.can / CAN}"></u>` : !isTool(t) && p.bag[t] > 1 ? `<b>${p.bag[t]}</b>` : "") : "");
    };
    [...$("#toolbar").children].forEach((b, i) => fill(b as HTMLElement, i));
    if (!this.open) return;
    [...$("#grid").children].forEach((b, i) => fill(b as HTMLElement, i));
    const ship = this.open === "ship", t = this.seen >= 0 ? this.slots[this.seen] : null, sum = (Object.entries(w.shipped) as [Item, number][]).reduce((a, [k, n]) => a + PRICE[k] * n, 0);
    $("#bagname").textContent = ship ? "출하 상자" : "가방";
    $("#about").innerHTML = t ? `<b>${this.name(t)}</b> ${isTool(t) ? TOOLS[t][1] : ABOUT[t] ?? (FOOD[t] ? "먹거나 굽는다" : "")}${!isTool(t) && FOOD[t] ? `. 체력 +${FOOD[t]}` : ""}${isTool(t) ? "" : `. ${PRICE[t]}골드`}` : ship ? "넣을 것을 누른다. 값은 다음 날 아침에 들어온다" : "칸을 눌러 집고, 다른 칸을 눌러 옮긴다. 맨 윗줄이 툴바다";
    $("#ship").hidden = !ship;
    $("#own").hidden = ship;
    if (ship) $("#sum").textContent = `상자에 든 것 ${sum}골드${w.ordered ? `, 내일 올 씨앗 ${w.ordered}개` : ""}`;
    ($("#buy") as HTMLButtonElement).disabled = w.money < SEED_COST;
  }
  name(t: Thing): string {
    return isTool(t) ? TOOLS[t][0] : ITEMS[t];
  }
}
/** 툴바의 연장이 계산의 몇 번째 연장인가. */
export const WIELD: Partial<Record<Thing, number>> = { sword: 0, axe: 1, pick: 2, sickle: 3 };
