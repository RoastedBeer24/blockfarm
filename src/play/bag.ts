// 툴바와 가방: 열두 칸씩 석 줄. 맨 윗줄이 툴바다. 무엇이 몇 개인지는 계산(World)이 갖고, 여기서는 칸의 차례와 고른 칸만 갖는다.
import { type Bag, ITEM, type Item, SEEDS } from "../sim/items";
import { CAN } from "../sim/stuff";
import type { Player, World } from "../sim/world";
import { keyShort, options } from "./options";
import { type Icon, icon } from "./ui";

export type Tool = "sword" | "axe" | "pick" | "sickle" | "hoe" | "can";
export type Thing = Tool | Item;
export const TOOLS: Record<Tool, [string, string]> = {
  sword: ["롱소드", "싸움에 쓴다. 나무나 바위에는 효과가 적다. 불에 달구거나 기름을 바를 수 있다"], axe: ["도끼", "나무와 나무로 된 물건에 3배의 피해를 준다"], pick: ["곡괭이", "바위와 도자기에 3배의 피해를 준다"], sickle: ["낫", "다 자란 양배추와 해바라기를 수확한다. 풀과 덤불을 한 번에 넓게 벤다"], hoe: ["괭이", "땅을 밭으로 만든다. 빈 밭에 다시 쓰면 원래 땅으로 되돌린다"], can: ["물뿌리개", "가리킨 곳에 물을 뿌린다. 빈 그릇도 채운다. 연못이나 우물에서 채운다"],
};
export const isTool = (t: Thing | null): t is Tool => !!t && t in TOOLS;
export const ROW = 12, SIZE = 36;
const $ = (s: string) => document.querySelector(s) as HTMLElement;

/** 처음 가방: 연장만 툴바에 있다. */
export const freshSlots = (): (Thing | null)[] => [...(["sword", "axe", "pick", "sickle", "hoe", "can"] as Thing[]), ...Array(SIZE - 6).fill(null)];

export class BagView {
  slots = freshSlots();
  at = 0;
  /** 가방이 열렸는가. ship이면 출하 상자다. */
  open: "" | "bag" | "ship" = "";
  /** 끌고 있는 칸. 조금이라도 끌어야 옮기는 것이다. */
  private held = -1;
  private over = -1;
  private drag: { x: number; y: number; id: number; moved: boolean; el: HTMLElement } | null = null;
  private seen = -1;
  onTrade: (t: { toss?: Item; sell?: Item; back?: Item; buy?: Item; undo?: Item; all?: boolean }) => void = () => {};
  onPick: () => void = () => {};
  /** 물건의 설명 (hint.ts의 tell). */
  tell: (t: Thing) => { name: string; about: string; facts: [string, string][] } = (t) => ({ name: this.name(t), about: "", facts: [] });
  onShow: (what: "" | "bag" | "ship") => void = () => {};
  private last = "";
  /** 상자에 넣고 꺼낼 때 있는 대로 모두 옮기는가. */
  private bulk = false;

  constructor() {
    $("#bulk").onclick = () => ((this.bulk = !this.bulk), (this.last = ""));
    const take = (id: string, f: (k: Item, all: boolean) => void) => $(id).addEventListener("click", (e) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>("[data-k]")?.dataset.k as Item | undefined;
      if (k) f(k, this.bulk || e.shiftKey), (this.last = "");
    });
    take("#inbox", (back, all) => this.onTrade({ back, all }));
    take("#coming", (undo) => this.onTrade({ undo }));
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
      if (i < 0 || this.drag) return;
      e.preventDefault();
      const t = this.slots[i];
      (this.seen = i), (this.last = "");
      if (this.open === "ship") {
        if (t && !isTool(t)) this.onTrade({ sell: t, all: this.bulk || e.shiftKey });
        return;
      }
      if (!t) return;
      const el = document.createElement("div");
      el.id = "drag";
      el.innerHTML = icon(t as Icon, 2);
      this.held = i;
      this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, el };
    });
    // 두 번 누르면 지금 고른 툴바 칸과 바로 바꾼다
    grid.addEventListener("dblclick", (e) => {
      const i = this.index(e);
      if (this.open !== "bag" || i < ROW || !this.slots[i]) return;
      [this.slots[i], this.slots[this.at]] = [this.slots[this.at], this.slots[i]];
      (this.last = ""), this.onPick();
    });
    addEventListener("pointermove", (e) => {
      const d = this.drag, i = this.open ? this.slotAt(e.clientX, e.clientY) : -1;
      if (!d || e.pointerId !== d.id) {
        if (!d && i >= 0 && i !== this.seen) (this.seen = i), (this.last = "");
        return;
      }
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      if (!d.moved) (d.moved = true), document.body.append(d.el);
      d.el.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      if (i !== this.over) (this.over = i), (this.last = "");
    });
    const end = (ok: boolean) => (e: PointerEvent) => {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const to = this.slotAt(e.clientX, e.clientY);
      if (ok && d.moved && to >= 0 && to !== this.held) ([this.slots[to], this.slots[this.held]] = [this.slots[this.held], this.slots[to]]), (this.seen = to), this.onPick();
      // 창 밖에 놓으면 발 앞에 하나 떨군다. 연장은 버리지 않는다
      const t = ok && d.moved && to < 0 && !document.elementFromPoint(e.clientX, e.clientY)?.closest(".win") ? this.slots[this.held] : null;
      if (t && !isTool(t)) this.onTrade({ toss: t });
      this.letGo();
    };
    addEventListener("pointerup", end(true));
    addEventListener("pointercancel", end(false));
    for (const k of SEEDS) {
      const b = document.createElement("button");
      b.dataset.k = b.dataset.thing = k;
      b.innerHTML = `${icon(k as Icon)}${ITEM[k].cost}`;
      b.setAttribute("aria-label", `${ITEM[k].name} 주문, ${ITEM[k].cost}골드`);
      b.onclick = () => this.onTrade({ buy: k });
      b.onpointerenter = () => ($("#about").innerHTML = `<b>${ITEM[k].name}</b> ${ITEM[k].about}. ${ITEM[k].cost}골드, 내일 아침에 온다`);
      $("#buy").append(b);
    }
  }
  /** 그림이 바뀌었으니 다시 그린다. */
  refresh(): void {
    this.last = "";
    for (const b of $("#buy").children) b.innerHTML = `${icon((b as HTMLElement).dataset.k as Icon)}${ITEM[(b as HTMLElement).dataset.k as Item].cost}`;
  }
  private letGo(): void {
    this.drag?.el.remove();
    (this.drag = null), (this.held = this.over = -1), (this.last = "");
  }
  /** 화면의 그 자리에 있는 칸. */
  private slotAt(x: number, y: number): number {
    const b = document.elementFromPoint(x, y)?.closest<HTMLElement>("#grid .slot");
    return b ? +b.dataset.i! : -1;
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
    this.letGo();
    (this.open = what), (this.seen = -1);
    $("#bagwin").hidden = !what;
    document.body.classList.toggle("paused", !!what);
    this.onShow(what);
  }
  /** 새로 얻은 것에 칸을 주고, 다 쓴 것은 비운다. */
  sync(p: Player): void {
    this.slots.forEach((t, i) => t && !isTool(t) && !p.bag[t] && (this.slots[i] = null));
    for (const k of Object.keys(ITEM) as Item[]) if (p.bag[k] > 0 && !this.slots.includes(k)) {
      const i = this.slots.indexOf(null);
      if (i >= 0) this.slots[i] = k;
    }
  }
  draw(w: World): void {
    const p = w.me;
    this.sync(p);
    const look = JSON.stringify([this.slots, this.at, this.open, this.held, this.over, this.seen, this.bulk, p.can, p.bag, w.money, w.shipped, w.ordered, w.day]);
    if (look === this.last) return;
    this.last = look;
    const fill = (b: HTMLElement, i: number) => {
      const t = this.slots[i];
      b.classList.toggle("on", b.parentElement!.id === "toolbar" ? i === this.at : i === this.over);
      b.classList.toggle("lifted", b.parentElement!.id === "grid" && i === this.held && !!this.drag?.moved);
      t ? (b.dataset.thing = t) : delete b.dataset.thing;
      b.setAttribute("aria-label", t ? this.name(t) : "빈 칸");
      b.innerHTML = (i < ROW ? `<s>${keyShort(options.bind[`slot${i + 1}`]?.[0])}</s>` : "") + (t ? icon(t as Icon) + (t === "can" ? `<u style="--k:${p.can / CAN}"></u>` : !isTool(t) && p.bag[t] > 1 ? `<b>${p.bag[t]}</b>` : "") : "");
    };
    [...$("#toolbar").children].forEach((b, i) => fill(b as HTMLElement, i));
    if (!this.open) return;
    [...$("#grid").children].forEach((b, i) => fill(b as HTMLElement, i));
    const ship = this.open === "ship", t = this.seen >= 0 ? this.slots[this.seen] : null, sum = (Object.entries(w.shipped) as [Item, number][]).reduce((a, [k, n]) => a + w.worth(k) * n, 0);
    $("#bagname").textContent = ship ? "출하 상자" : "가방";
    $("#tocraft").hidden = ship;
    const q = t && this.tell(t);
    $("#about").innerHTML = t && q ? `<div class="big">${icon(t as Icon, 2)}<div><b>${q.name}</b><small>${q.about}</small></div></div>${ship ? "" : `<div class="facts">${q.facts.map(([k, v]) => `<div><span>${k}</span><i>${v}</i></div>`).join("")}</div>`}` : `<p>${ship ? "넣을 것을 누른다. 자기 전에는 다시 꺼낼 수 있다. 돈은 다음 날 아침에 들어온다" : "끌어다 놓아 자리를 바꾼다. 두 번 누르면 지금 고른 툴바 칸으로 온다. 창 밖으로 끌어 놓으면 하나씩 버린다. 맨 윗줄이 툴바다"}</p>`;
    $("#ship").hidden = !ship;
    if (ship) {
      const list = (bag: Partial<Bag>, what: string) => (Object.entries(bag) as [Item, number][]).filter(([, n]) => n > 0).map(([k, n]) => `<button data-k="${k}" data-thing="${k}" aria-label="${ITEM[k].name} ${what}">${icon(k as Icon)}${n}</button>`).join("") || "없음";
      $("#sum").textContent = `상자에 든 것 ${sum}골드`;
      $("#bulk").textContent = this.bulk ? "한 번에 모두" : "한 번에 하나";
      $("#inbox").innerHTML = list(w.shipped, "다시 꺼내기");
      $("#coming").innerHTML = list(w.ordered, "주문 취소");
    }
    for (const b of $("#buy").children) {
      const k = (b as HTMLElement).dataset.k as Item;
      // 그 철에 심을 수 있는 씨앗만 판다
      (b as HTMLElement).hidden = !w.grows(ITEM[k].seed!), ((b as HTMLButtonElement).disabled = w.money < ITEM[k].cost!);
    }
  }
  name(t: Thing): string {
    return isTool(t) ? TOOLS[t][0] : ITEM[t].name;
  }
}
/** 툴바의 연장이 계산의 몇 번째 연장인가. */
export const WIELD: Partial<Record<Thing, number>> = { sword: 0, axe: 1, pick: 2, sickle: 3, hoe: 4 };
