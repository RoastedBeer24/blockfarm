// 툴바와 가방: 열두 칸씩 석 줄. 맨 윗줄이 툴바다. 무엇이 몇 개인지는 계산(World)이 갖고, 여기서는 칸의 차례와 고른 칸만 갖는다.
import { type Arm, owns } from "../sim/weapons";
import { KINDS_OF, type Sort } from "../sim/crops";
import { levelOf } from "../sim/growth";
import { ALL, type Bag, CROPS, type Crop, isCrop, ITEM, type Item, SEEDS } from "../sim/items";
import { CAN } from "../sim/stuff";
import { held, STORE } from "../sim/chest";
import type { Input, Player, World } from "../sim/world";
import { keyShort, options } from "./options";
import { chips, type Icon, icon } from "./ui";

export type Tool = "sword" | "axe" | "pick" | "sickle" | "hoe" | "can" | "greataxe" | "mace" | "dagger" | "rapier" | "staff" | "bow" | "wand" | "oak" | "seal" | "harp" | "orb" | "tome";
export type Thing = Tool | Item;
export const TOOLS: Record<Tool, [string, string]> = {
  wand: ["지팡이", "냉기와 번개를 다루는 긴 지팡이. 배운 주문을 끼워 쓴다"], oak: ["떡갈나무 지팡이", "뿌리와 비를 부르는 드루이드의 지팡이. 배운 주문을 끼워 쓴다"], seal: ["성인", "햇살을 새긴 금빛 원판. 치유와 빛의 주문을 쓴다. 방패와 함께 든다"], harp: ["작은 하프", "노래로 동료를 북돋우고 몬스터를 어지럽힌다"], orb: ["수정구", "속에서 불길이 도는 구슬. 불의 주문을 쓴다"], tome: ["계약의 책", "자물쇠가 달린 보라색 책. 저주와 어둠의 주문을 쓴다"],
  dagger: ["단검", "짧고 가벼운 날. 빠르게 네 번 이어 치고, 굳은 적에게 치명타가 난다"], rapier: ["레이피어", "가늘고 긴 찌르는 검. 모든 공격이 약점을 노린다"], staff: ["긴 봉", "두 손으로 드는 긴 나무 봉. 다섯 번 이어 치고 가장 멀리 닿는다"], bow: ["짧은 활", "누르고 있으면 당기고 떼면 쏜다. 오래 당길수록 세고 멀리 간다. 화살이 있어야 한다"],
  greataxe: ["큰 도끼", "두 손으로 드는 크고 무거운 도끼. 느리지만 맞아도 끝까지 휘두른다"], mace: ["철퇴", "쇠뭉치가 달린 무기. 맞은 것을 굳히고, 돌과 언 것을 잘 깬다"],
  sword: ["롱소드", "싸움에 쓴다. 나무나 바위에는 효과가 적다. 불에 달구거나 기름을 바를 수 있다"], axe: ["도끼", "나무와 나무로 된 물건에 3배의 피해를 준다"], pick: ["곡괭이", "바위와 도자기에 3배의 피해를 준다. 깔아 둔 길을 걷어 낸다"], sickle: ["낫", "곡식과 양배추처럼 베어 거두는 작물을 수확한다. 풀과 덤불을 한 번에 넓게 벤다"], hoe: ["괭이", "땅을 밭으로 만든다. 빈 밭에 다시 쓰면 원래 땅으로 되돌린다"], can: ["물뿌리개", "가리킨 곳에 물을 뿌린다. 빈 그릇도 채운다. 연못이나 우물에서 채운다"],
};
export const isTool = (t: Thing | null): t is Tool => !!t && t in TOOLS;
export const ROW = 12, SIZE = 72;
/** 처음 하는 사람에게 권하는 씨앗. 계절마다 쉽고 쓸모 있는 다섯. */
const EASY = new Set<Crop>(["carrot", "potato", "lettuce", "wheat", "strawberry", "tomato", "corn", "cucumber", "sunflower", "blueberry", "pumpkin", "sweetpotato", "soybean", "apple", "grape", "cornsalad", "lacinato", "snowdrop", "enoki", "microgreens"]);
export type Open = "" | "bag" | "ship" | "chest";
type Kind = "easy" | "all" | "bed" | Sort;
const $ = (s: string) => document.querySelector(s) as HTMLElement;

/** 심는 곳을 알려 주는 말. */
export const PLACES = { soil: "밭에 심는다", paddy: "논에 심는다 (밭에 논둑을 놓는다)", shore: "연못의 얕은 가장자리에 심는다", log: "버섯 재배목에 심는다", tree: "빈 땅에 바로 심는다", pot: "화분에 심는다. 계절을 가리지 않는다" };
/** 처음 가방: 연장만 툴바에 있다. */
export const freshSlots = (): (Thing | null)[] => [...(["sword", "axe", "pick", "sickle", "hoe", "can"] as Thing[]), ...Array(SIZE - 6).fill(null)];

/** 가진 연장인가. 처음부터 있는 것과 얻은 무기. */
export const holds = (p: Player, t: Tool): boolean => WIELD[t] === undefined || owns(p, WIELD[t]!);
/** 갈래의 차례: 연장, 씨앗, 작물, 나머지. */
const rank = (t: Thing | null): number => {
  if (!t) return 9e3;
  if (isTool(t)) return 0;
  const seed = ITEM[t].seed, crop = seed ?? (isCrop(t) ? t : null);
  return crop ? (seed ? 100 : 1000) + Object.keys(KINDS_OF).indexOf(CROPS[crop].sort) * 10 : 5000;
};
export class BagView {
  slots = freshSlots();
  private fit: () => void = () => {};
  at = 0;
  /** 가방이 열렸는가. ship이면 출하 상자, chest면 보관 상자(box는 몸의 번호)다. */
  open: Open = "";
  box = -1;
  /** 끌고 있는 칸. 조금이라도 끌어야 옮기는 것이다. */
  private held = -1;
  private over = -1;
  private drag: { x: number; y: number; id: number; moved: boolean; el: HTMLElement } | null = null;
  private seen = -1;
  onTrade: (t: NonNullable<Input["trade"]>) => void = () => {};
  onPick: () => void = () => {};
  /** 물건의 설명 (hint.ts의 tell). */
  tell: (t: Thing) => { name: string; tags: string[]; about: string; facts: [string, string][] } = (t) => ({ name: this.name(t), tags: [], about: "", facts: [] });
  onShow: (what: Open) => void = () => {};
  private last = "";
  /** 상자에 넣고 꺼낼 때 있는 대로 모두 옮기는가. */
  private bulk = false;

  /** 보관 상자에서는 있는 대로 옮기는 것이 먼저다. Shift를 누르면 반대로 한다. */
  private whole = true;

  constructor() {
    $("#whole").onclick = () => ((this.whole = !this.whole), (this.last = ""));
    $("#same").onclick = () => this.onTrade({ box: this.box, same: true });
    $("#empty").onclick = () => this.onTrade({ box: this.box, empty: true });
    for (let i = 0; i < STORE; i++) {
      const b = document.createElement("button");
      b.className = "slot";
      $("#chest .cells").append(b);
    }
    $("#chest .cells").addEventListener("click", (e) => {
      const take = (e.target as HTMLElement).closest<HTMLElement>("[data-thing]")?.dataset.thing as Item | undefined;
      if (take) this.onTrade({ box: this.box, take, all: this.whole !== e.shiftKey });
    });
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
    // 칸은 가진 종류에 맞춰 한 줄씩 늘고 준다
    this.fit = () => { while (grid.children.length < this.slots.length) grid.append(cell(grid.children.length)); while (grid.children.length > this.slots.length) grid.lastChild!.remove(); };
    this.fit();
    bar.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      const i = this.index(e);
      e.stopPropagation();
      if (i >= 0) this.pick(i);
    });
    grid.addEventListener("pointerdown", (e) => {
      const i = this.index(e);
      if (i < 0 || this.drag || e.button) return;
      e.preventDefault();
      const t = this.slots[i];
      (this.seen = i), (this.last = "");
      if (this.open === "ship") {
        if (t && !isTool(t)) this.onTrade({ sell: t, all: this.bulk || e.shiftKey });
        return;
      }
      if (this.open === "chest") {
        if (t && !isTool(t)) this.onTrade({ box: this.box, put: t, all: this.whole !== e.shiftKey });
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
      $("#trash").classList.toggle("open", this.overBin(e.clientX, e.clientY));
    });
    const end = (ok: boolean) => (e: PointerEvent) => {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const to = this.slotAt(e.clientX, e.clientY), bin = ok && d.moved && this.overBin(e.clientX, e.clientY), mine = this.slots[this.held];
      // 쓰레기통에 놓으면 있는 대로 모두, Shift를 누르고 있으면 하나만 버린다
      if (bin && mine) return isTool(mine) ? this.onRefuse() : this.onTrade({ trash: mine, all: !e.shiftKey }), this.letGo();
      if (ok && d.moved && to >= 0 && to !== this.held) ([this.slots[to], this.slots[this.held]] = [this.slots[this.held], this.slots[to]]), (this.seen = to), this.onPick();
      // 창 밖에 놓으면 발 앞에 하나 떨군다. 연장은 버리지 않는다
      const t = ok && d.moved && to < 0 && !document.elementFromPoint(e.clientX, e.clientY)?.closest(".win") ? this.slots[this.held] : null;
      if (t && !isTool(t)) this.onTrade({ toss: t });
      this.letGo();
    };
    addEventListener("pointerup", end(true));
    addEventListener("pointercancel", end(false));
    $("#trash").onclick = () => this.binned && this.onTrade({ restore: true });
    $("#tidy").onclick = () => this.tidy();
    $("#toseed").onclick = () => ((this.seeding = true), (this.last = ""));
    $("#bagname").addEventListener("click", () => ((this.seeding = false), (this.last = "")));
    $("#seeds").addEventListener("click", (e) => {
      const t = e.target as HTMLElement, kind = t.closest<HTMLElement>("[data-kind]")?.dataset.kind as Kind | undefined, k = t.closest<HTMLElement>("[data-k]")?.dataset.k as Item | undefined;
      if (kind) (this.kind = kind), (this.last = ""), ($("#seeds .shelf").scrollTop = 0);
      else if (k) for (let n = e.shiftKey ? 5 : 1; n > 0; n--) this.onTrade({ buy: k });
    });
    $("#seeds").addEventListener("pointerover", (e) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>("[data-k]")?.dataset.k as Item | undefined;
      if (k && k !== this.look) (this.look = k), (this.last = "");
    });
  }
  /** 씨앗을 고르는 중인가, 보고 있는 갈래, 가리킨 것. */
  private seeding = false;
  private kind: Kind = "easy";
  private look: Item | null = null;
  /** 가방의 차례를 갈래대로 맞춘다. 툴바는 그대로 둔다. */
  tidy(): void {
    const rest = this.slots.slice(ROW).map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map((q) => q.t);
    (this.slots = [...this.slots.slice(0, ROW), ...rest]), (this.last = "");
  }
  /** 씨앗 주문 목록: 지금 계절에 심을 수 있는 것만. 레벨이 모자란 것은 뒤에 흐리게 보인다. */
  private shelf(w: World): void {
    const now = SEEDS.filter((k) => w.grows(ITEM[k].seed!)), lv = levelOf(w.me.skills.farm), far = (k: Item) => CROPS[ITEM[k].seed!].level > lv, wild = now.filter((k) => !far(k));
    const kinds: [Kind, string, Item[]][] = [["easy", "추천", now.filter((k) => EASY.has(ITEM[k].seed!))], ["all", "전체", now], ...(Object.entries(KINDS_OF) as [Sort, string][]).map(([s, n]) => [s, n, now.filter((k) => CROPS[ITEM[k].seed!].sort === s)] as [Kind, string, Item[]])];
    const has = kinds.filter((q) => q[2].length), at = has.find((q) => q[0] === this.kind) ?? has[0];
    $("#seeds .kinds").innerHTML = has.map(([k, n, l]) => `<button data-kind="${k}" class="${k === at[0] ? "on" : ""}">${n} ${l.length}</button>`).join("");
    $("#seeds .shelf").innerHTML = [...at[2]].sort((a, b) => +far(a) - +far(b)).map((k) => {
      const c = CROPS[ITEM[k].seed!], off = far(k), cost = ITEM[k].cost!, n = w.ordered[k] ?? 0;
      return `<button data-k="${k}" class="${off || w.money < cost ? "far" : ""}" aria-label="${ITEM[k].name} 주문">${icon(k as Icon)}<span>${c.name}<small>${off ? `농사 레벨 ${c.level}` : `${cost}골드`}</small></span>${n ? `<u>${n}</u>` : ""}</button>`;
    }).join("");
    const q = this.look && now.includes(this.look) ? this.look : null, c = q && CROPS[ITEM[q].seed!];
    $("#seeds .note").innerHTML = q && c ? `${icon(c.item as Icon)}<div><b>${c.name}</b> ${c.about}. ${ITEM[q].about}. ${PLACES[c.bed]}</div>` : `<div>누르면 주문한다. Shift를 누른 채 누르면 다섯 개. 내일 아침에 온다. 지금 심을 수 있는 씨앗 ${wild.length}가지, 가진 돈 ${w.money}골드</div>`;
  }
  /** 그림이 바뀌었으니 다시 그린다. */
  refresh(): void {
    this.last = "";
  }
  private letGo(): void {
    this.drag?.el.remove();
    $("#trash").classList.remove("open");
    (this.drag = null), (this.held = this.over = -1), (this.last = "");
  }
  /** 쓰레기통 위인가. */
  private overBin(x: number, y: number): boolean { return !!document.elementFromPoint(x, y)?.closest("#trash"); }
  private binned = false;
  /** 연장은 버리지 못한다. */
  onRefuse: () => void = () => {};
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
  show(what: Open, box = -1): void {
    this.letGo();
    (this.open = what), (this.box = box), (this.seen = -1), (this.seeding = false);
    $("#bagwin").hidden = !what;
    document.body.classList.toggle("paused", !!what);
    this.onShow(what);
  }
  /** 새로 얻은 것에 칸을 주고, 다 쓴 것은 비운다. */
  sync(p: Player): void {
    this.slots.forEach((t, i) => t && (isTool(t) ? !holds(p, t) : !p.bag[t]) && (this.slots[i] = null));
    for (const k of [...(p.own ?? []).filter((q): q is Arm => q !== "shield"), ...(Object.keys(ITEM) as Item[]).filter((q) => p.bag[q] > 0)]) if (!this.slots.includes(k)) {
      let i = this.slots.indexOf(null);
      // 칸보다 종류가 많으면 한 줄을 더한다. 가진 것이 보이지 않는 일은 없다
      if (i < 0) (i = this.slots.length), this.slots.push(...Array(ROW).fill(null));
      this.slots[i] = k;
    }
    while (this.slots.length > SIZE && this.slots.slice(-ROW).every((t) => !t)) this.slots.length -= ROW;
    this.fit();
  }
  draw(w: World): void {
    const p = w.me, box = this.open === "chest" ? w.bodies[this.box] : null;
    // 상자가 없어지거나 멀어지면 닫는다
    if (this.open === "chest" && !w.opens(p, box)) this.show("");
    this.sync(p);
    const look = JSON.stringify([this.slots, this.at, this.open, this.held, this.over, this.seen, this.bulk, this.whole, box?.store, this.seeding, this.kind, this.look, p.can, p.bag, p.trash, $("#grid").hidden, $("#bagcraft").hidden, w.money, w.shipped, w.ordered, w.day]);
    if (look === this.last) return;
    this.last = look;
    const fill = (b: HTMLElement, i: number) => {
      const t = this.slots[i];
      b.classList.toggle("on", b.parentElement!.id === "toolbar" ? i === this.at : i === this.over);
      b.classList.toggle("lifted", b.parentElement!.id === "grid" && i === this.held && !!this.drag?.moved);
      t ? (b.dataset.thing = t) : delete b.dataset.thing;
      b.setAttribute("aria-label", t ? this.name(t) : "빈 칸");
      b.innerHTML = (i < ROW ? `<s>${keyShort(options.bind[`slot${i + 1}`]?.[0])}</s>` : "") + (t ? icon(t as Icon) + (t === "can" ? `<u style="--k:${p.can / CAN}"></u>` : t === "bow" ? `<b>${p.bag.arrow}</b>` : !isTool(t) && p.bag[t] > 1 ? `<b>${p.bag[t]}</b>` : "") : "");
    };
    [...$("#toolbar").children].forEach((b, i) => fill(b as HTMLElement, i));
    if (!this.open) return;
    [...$("#grid").children].forEach((b, i) => fill(b as HTMLElement, i));
    const ship = this.open === "ship", into = this.open === "chest", t = this.seen >= 0 ? this.slots[this.seen] : null, sum = (Object.entries(w.shipped) as [Item, number][]).reduce((a, [k, n]) => a + w.worth(k) * n, 0);
    const seeds = ship && this.seeding, bin = $("#trash"), was = p.trash;
    (bin.hidden = this.open !== "bag" || $("#grid").hidden || !$("#bagcraft").hidden), (this.binned = !!was);
    const say = was ? `쓰레기통. 누르면 마지막에 버린 ${ITEM[was.k].name} ${was.n}개를 되찾는다` : "쓰레기통. 물건을 끌어다 놓으면 버린다";
    if (bin.title !== say || !bin.innerHTML) (bin.title = say), bin.setAttribute("aria-label", say), (bin.innerHTML = `<span class="lid">${icon("binlid", 2)}</span>${icon("bincan", 2)}${was ? `<span class="last">${icon(was.k as Icon)}<b>${was.n}</b></span>` : ""}`);
    $("#bagname").textContent = ship ? "출하 상자" : into ? "보관 상자" : "가방";
    $("#bagwin").classList.toggle("shipping", ship);
    $("#bagwin").classList.toggle("storing", into), ($("#chest").hidden = !into);
    ($("#toseed").hidden = !ship), ($("#seeds").hidden = !seeds);
    // 가방 창에서는 연 탭이 정한다 (main.ts의 page)
    if (this.open !== "bag") $("#tidy").hidden = seeds;
    $("#toseed").classList.toggle("on", seeds), ship && $("#bagname").classList.toggle("on", !seeds);
    // 가방 창의 탭(만들기, 도감, 인물)이 가린 것은 건드리지 않는다
    if (this.open !== "bag") $("#grid").hidden = $("#about").hidden = seeds;
    if (seeds) ($("#ship").hidden = true), this.shelf(w);
    $("#tocraft").hidden = ship || into;
    // 보관 상자에서는 자리가 좁아 쓰는 법만 적는다. 물건의 설명은 툴팁이 한다
    const q = t && !into && this.tell(t);
    $("#about").innerHTML = t && q ? `<div class="big">${icon(t as Icon, 2)}<div><b>${q.name}</b>${chips(q.tags)}<small>${q.about}</small></div></div>${ship ? "" : `<div class="facts">${q.facts.map(([k, v]) => `<div><span>${k}</span><i>${v}</i></div>`).join("")}</div>`}` : `<p>${into ? "누르면 옮긴다. Shift를 누른 채 누르면 " + (this.whole ? "하나만" : "모두") + " 옮긴다" : ship ? "넣을 것을 누른다. 자기 전에는 다시 꺼낼 수 있다. 돈은 다음 날 아침에 들어온다" : "끌어다 놓아 자리를 바꾼다. 두 번 누르면 지금 고른 툴바 칸으로 온다. 창 밖에 놓으면 발 앞에 하나 떨구고, 쓰레기통에 놓으면 모두 버린다. 맨 윗줄이 툴바다"}</p>`;
    $("#ship").hidden = !ship || seeds;
    if (into && box) {
      const store = box.store ?? {}, list = (Object.keys(store) as Item[]).filter((k) => store[k]! > 0).sort((a, b) => rank(a) - rank(b) || ALL.indexOf(a) - ALL.indexOf(b));
      [...$("#chest .cells").children].forEach((el, i) => {
        const b = el as HTMLElement, k = list[i];
        k ? (b.dataset.thing = k) : delete b.dataset.thing;
        b.setAttribute("aria-label", k ? `${ITEM[k].name} 꺼내기` : "빈 칸");
        b.innerHTML = k ? icon(k as Icon) + (store[k]! > 1 ? `<b>${store[k]}</b>` : "") : "";
      });
      $("#stored").textContent = `${held(box)} / ${STORE}칸`;
      ($("#same") as HTMLButtonElement).disabled = !list.some((k) => p.bag[k] > 0), ($("#empty") as HTMLButtonElement).disabled = !list.length;
      $("#whole").textContent = this.whole ? "한 번에 모두" : "한 번에 하나";
    }
    if (ship) {
      const list = (bag: Partial<Bag>, what: string) => (Object.entries(bag) as [Item, number][]).filter(([, n]) => n > 0).map(([k, n]) => `<button data-k="${k}" data-thing="${k}" aria-label="${ITEM[k].name} ${what}">${icon(k as Icon)}${n}</button>`).join("") || "없음";
      $("#sum").textContent = `상자에 든 것 ${sum}골드`;
      $("#bulk").textContent = this.bulk ? "한 번에 모두" : "한 번에 하나";
      $("#inbox").innerHTML = list(w.shipped, "다시 꺼내기");
      $("#coming").innerHTML = list(w.ordered, "주문 취소");
    }
  }
  name(t: Thing): string {
    return isTool(t) ? TOOLS[t][0] : ITEM[t].name;
  }
}
/** 툴바의 연장이 계산의 몇 번째 연장인가. */
export const WIELD: Partial<Record<Thing, number>> = { sword: 0, axe: 1, pick: 2, sickle: 3, hoe: 4, greataxe: 5, mace: 6, dagger: 7, rapier: 8, staff: 9, bow: 10, wand: 11, oak: 12, seal: 13, harp: 14, orb: 15, tome: 16 };
