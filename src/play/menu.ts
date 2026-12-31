// 메인 화면과 멈춤 창: 시작, 저장과 불러오기, 꾸미기, 설정, 조작. 놀이와는 Host로만 이야기한다.
import { CREATURES } from "../sim/creatures";
import { type Guest, GUESTS } from "../sim/visits";
import { BARE, becomeKin, COLORS, colorsOf, fitKin, GEAR, itemsOf, KIN, type Look, NONE, POSES, PRESETS, type Sex, SEXES, SLOTS, type Slot, TABS, tintsOf, undoKin } from "../looks";
import { mod, type Stat, STATS, type Stats } from "../sim/growth";
import type { Near, Shot } from "./booth";
import { type Kin, isSpecies, kinOf, POWERS, SPECIES_LIST, type SpeciesId } from "../sim/species";
import { bonus, CLASS_LIST, type ClassId, FEATS, giftsOf, isClass, isOrigin, natural, ORIGIN_LIST, type OriginId, type Origin, ORIGINS, type Self, selfOf, skillName, SPREADS } from "../sim/calling";
import { ARTS } from "../sim/arts";
import { SHIELD, TOOLS as WEAPONS } from "../sim/weapons";
import { ITEM, type Item } from "../sim/items";
import { dateName, SEASONS, type Sort, WEATHER } from "../sim/season";
import type { World } from "../sim/world";
import { ACTIONS, type Action, defaults, keyName, kept, options, rebind, saveOptions } from "./options";
import { AUTO, autos, copyLook, empty, erase, type Kept, keepOutfits, latest, OUTFITS, outfits, peek, SLOTS_N } from "./saves";
import { type Icon, icon } from "./ui";

export interface Host {
  /** 처음 안내를 처음부터 다시 보인다. */
  guide(): void;
  look: Look; name: string;
  /** 새로 시작하거나 남의 방에 들어갈 때의 능력치. */
  stats: Stats;
  /** 직업과 출신. */
  self: Self;
  /** 지금 이어 하는 칸 (없으면 -1). */
  slot: number;
  save(i: number): void;
  load(i: number): void;
  start(i: number): void;
  title(): void;
  /** 함께하기: 방장인가 손님인가, 함께 있는 사람, 방 열고 닫기, 들어가기. */
  room(): "" | "host" | "guest";
  mates(): string[];
  world(): World | null;
  open(): void;
  join(): void;
  /** 들어가기를 그만둔다. */
  quit(): void;
  resume(): void;
  /** 직업이 없던 저장에 한 번 고른 직업과 출신을 준다. */
  become(): void;
  /** 외형을 꾸미는 화면으로 바꾸거나 되돌린다. */
  studio(on: boolean): void;
  dress(): void;
  /** 비출 곳을 바꾼다. */
  aim(near: Near): void;
  /** 부품의 작은 사진을 찍어 달라고 한다. */
  shots(list: Shot[]): void;
  apply(): void;
}
/** 차림마다 어울리는 직업과 출신 (PRESETS와 같은 차례). 처음 능력치는 직업에서 온다. */
const BORN: [ClassId, OriginId][] = [["fighter", "soldier"], ["sorcerer", "charlatan"], ["druid", "farmer"], ["ranger", "guide"], ["paladin", "noble"], ["barbarian", "artisan"], ["cleric", "hermit"], ["bard", "noble"], ["ranger", "guide"], ["cleric", "acolyte"], ["rogue", "sailor"], ["bard", "entertainer"], ["fighter", "guard"], ["druid", "hermit"], ["bard", "entertainer"], ["sorcerer", "wayfarer"], ["rogue", "criminal"], ["monk", "wayfarer"], ["wizard", "sage"], ["warlock", "scribe"],
  ["rogue", "criminal"], ["bard", "wayfarer"], ["druid", "farmer"], ["wizard", "artisan"], ["barbarian", "guard"], ["warlock", "charlatan"], ["cleric", "acolyte"], ["sorcerer", "soldier"]];
/** 저장된 능력치에서 출신이 더한 몫을 뺀다. 들어갈 때 다시 더하기 때문이다. */
const before = (s: Stats, self: Self): Stats => { const plus = bonus(self); return Object.fromEntries(STATS.map(([k]) => [k, s[k] - (plus[k] ?? 0)])) as Stats; };
/** 종족이 적혀 있지 않은 차림은 인간이다. */
const RACES: Record<string, SpeciesId> = { 브론: "dwarf", 엘윈: "elf", 셀레네: "drow", 리안: "halfelf", 퍼넬: "halfling", 핍: "gnome", 토르가: "halforc", 모르비안: "tiefling", 아우렐: "aasimar", 류드: "dragonkin" };
const born = (i: number): Self => { const [calling, origin] = BORN[i % BORN.length], species = RACES[PRESETS[i]?.name] ?? "human"; return regift({ calling, origin, spread: 0, species, gift: "" }); };
/** 종족과 함께 고르는 것이 맞지 않으면 처음 것으로 돌린다. 출신이 이미 준 재주는 다시 고르지 못한다. */
function regift(s: Self): Self {
  const list = s.species ? giftsOf(s.species).filter(([k]) => !s.origin || k !== ORIGINS[s.origin].feat) : [];
  if (!list.some(([k]) => k === s.gift)) s.gift = list[0]?.[0] ?? "";
  return s;
}
/** 바꾸기 전의 모습. whole이 있으면 차림이나 종족처럼 모습 말고도 바뀐 것이 있다. */
interface Step { look: Look; whole?: "preset" | "kin"; self: Self; stats: Stats; name: string; model: number; lent: [Look, Look] | null }
type Birth = "species" | "calling" | "origin";
const BIRTH: [Birth, string][] = [["species", "종족"], ["calling", "직업"], ["origin", "출신"]];
/** 꾸미기에 덧붙는 갈래: 새로 시작할 때만 나온다. */
const ABLE = "able", SELF = "self";
export const signed = (n: number): string => (n < 0 ? `-${-n}` : `+${n}`);
/** 새 칸이 아니라 남의 방에 들어가는 중. */
const JOIN = 99;
type Screen = "" | "title" | "pause" | "save" | "load" | "new" | "look" | "options" | "keys";
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const safeText = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const button = (act: string, i: Icon, text: string, more = "") => `<button data-act="${act}" ${more}>${icon(i)}<span>${text}</span></button>`;
const when = (t: number) => (t > 1e6 ? new Date(t).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) : "이전 버전의 저장");

export class Menu {
  screen: Screen = "";
  /** 되돌아갈 화면. */
  private trail: Screen[] = [];
  /** 새로 시작하는 중이면 그 칸. */
  private fresh = -1;
  /** 한 번 더 눌러야 하는 것. */
  private sure = "";
  private wait: { action: Action; at: number } | null = null;
  private note = "";
  /** 꾸미기에서 연 갈래와 칸. */
  private tab: string = TABS[0].id;
  private slot: Slot = "bang";
  private slow = 0;
  /** 차림 갈래에서 내가 담아 둔 것을 보고 있는가. */
  private mine = false;
  /** 바꾸기 전의 모습들. 끝이 가장 최근이다. */
  private past: Step[] = [];
  private touched = { what: "", at: 0 };
  /** 모습을 바꾸기 직전에 부른다. 막대를 끄는 동안처럼 잇달아 바꾸는 것은 한 번으로 친다. */
  private before(what = "", whole: Step["whole"] = undefined): void {
    const now = performance.now();
    if (!what || what !== this.touched.what || now - this.touched.at > 900) this.past.push({ look: copyLook(this.host.look), whole, self: { ...this.host.self }, stats: { ...this.host.stats }, name: this.host.name, model: this.model, lent: this.lent }), this.past.length > 60 && this.past.shift();
    this.touched = { what, at: now };
  }
  /** 색을 바꾼다. 같게 두었던 색(왼쪽 눈, 머리 끝, 앞머리 한 가닥)은 따라간다. */
  private paint(ch: keyof Look["colors"], hex: string): void {
    const c = this.host.look.colors;
    for (const [from, to] of [["eye", "eye2"], ["hair", "tip"], ["hair", "streak"]] as const) if (ch === from && c[to] === c[from]) c[to] = hex;
    c[ch] = hex;
  }
  private box = $("#menu .win");
  constructor(private host: Host) {
    this.box.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-act]");
      if (b && !b.disabled) this.act(b.dataset.act!, b.dataset);
    });
    this.box.addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement, k = el.dataset.set;
      if (k === "volume") (options.volume = +el.value), saveOptions(), host.apply();
      else if (k === "name") host.name = el.value.trim().slice(0, 10) || PRESETS[this.model].name; // 비우면 기본 이름으로 돌아간다
      else if (k === "color") this.before(`color${el.dataset.channel}`), this.paint(el.dataset.channel as keyof Look["colors"], el.value), host.dress(), this.mark(el), this.undoable(), clearTimeout(this.slow), (this.slow = window.setTimeout(() => this.shoot(), 250));
      else if (k === "size" || k === "build") this.before(k), (host.look[k] = +el.value), host.dress(), this.undoable();
    });
    // 바꿀 키를 기다리는 동안은 다른 어떤 것보다 먼저 받는다
    const take = (code: string, e: Event) => {
      if (!this.wait) return;
      e.preventDefault(), e.stopImmediatePropagation();
      const { action, at } = this.wait;
      this.wait = null;
      if (code !== "Escape") {
        this.note = rebind(action, at, code);
      }
      host.apply(), this.draw();
    };
    addEventListener("keydown", (e) => take(e.code, e), true);
    addEventListener("mousedown", (e) => take(`Mouse${e.button}`, e), true);
    // 단추 위에서 누른 것이 이어서 그 단추까지 누르지 않게 한다
    let swallow = 0;
    addEventListener("pointerdown", (e) => this.wait && e.pointerType === "mouse" && (swallow = performance.now()), true);
    addEventListener("click", (e) => performance.now() - swallow < 600 && (e.preventDefault(), e.stopImmediatePropagation(), (swallow = 0)), true);
    addEventListener("contextmenu", (e) => this.screen && e.preventDefault());
  }
  get open(): boolean {
    return !!this.screen;
  }
  /** 화면을 바꾼다. 앞 화면은 기억해 두었다가 돌아간다. */
  go(to: Screen, keepTrail = true): void {
    if (!to) this.fresh = -1;
    if (this.screen === "look") this.unborn && this.told && this.host.become(), (this.unborn = false), this.host.studio(false);
    if (keepTrail && this.screen) this.trail.push(this.screen);
    else if (!keepTrail) this.trail = [];
    (this.screen = to), (this.sure = this.note = ""), (this.wait = null);
    // 직업이 생기기 전의 저장은 꾸미기에서 한 번 고를 수 있다
    if (to === "look" && this.fresh < 0) { const p = this.host.world()?.me; (this.missing = !p || this.host.room() ? [] : BIRTH.map(([k]) => k).filter((k) => !p[k])), (this.unborn = this.missing.length > 0), (this.told = false), (this.host.self = selfOf(p)), (this.born = this.missing[0] ?? "species"); }
    else if (to === "look") (this.missing = BIRTH.map(([k]) => k)), (this.born = "species");
    if (to === "look" && this.fresh < 0) this.lent = null;
    if (to === "look") this.host.studio(true), (this.tab = TABS[0].id), (this.past = []), (this.touched.what = ""), (this.mine = false), this.host.aim("all");
    $("#menu").hidden = !to;
    $("#menu").className = to;
    document.body.classList.toggle("titled", !!to && (to === "title" || this.trail[0] === "title"));
    this.draw();
    this.box.scrollTop = 0;
  }
  back(): void {
    // 들어가기를 기다리다 그만두면 답이 와도 들어가지 않는다
    if (this.fresh === JOIN) this.host.quit();
    const to = this.trail.pop();
    if (to) {
      const rest = this.trail;
      this.go(to, false);
      this.trail = rest;
      this.fresh = -1;
      document.body.classList.toggle("titled", to === "title" || rest[0] === "title");
    } else if (this.screen !== "title") this.go("", false), this.host.resume();
  }
  private act(a: string, d: DOMStringMap): void {
    const h = this.host, i = +(d.i ?? -1);
    /** 되돌릴 수 없는 것은 한 번 더 묻는다. */
    const asked = this.sure, twice = (k: string) => (asked === k ? true : ((this.sure = k), this.draw(), false));
    this.sure = ""; // 다른 것을 누르면 묻던 것은 없던 일이 된다
    if (a === "resume") this.go("", false), h.resume();
    else if (a === "continue") this.enter(() => h.load(latest()));
    else if (a === "new") {
      const free = empty();
      if (free >= 0) this.begin(free);
      else this.go("new");
    } else if (a === "slot") {
      // 놀던 중이면 한 번 더 묻는다. 하던 것은 부르기 전에 자동 칸에 적힌다
      if (this.screen === "load") (this.trail[0] !== "pause" || twice(`load${i}`)) && this.enter(() => h.load(i));
      else if (this.screen === "save") {
        if (!peek(i) || i === h.slot || twice(`save${i}`)) h.save(i), (this.sure = ""), (this.note = `${i + 1}번 칸에 저장했다`), this.draw();
      } else if (!peek(i) || twice(`new${i}`)) this.begin(i);
    } else if (a === "erase") {
      if (twice(`erase${i}`)) {
        erase(i), (this.sure = "");
        if (h.slot === i) h.slot = -1;
        latest() < 0 && this.screen === "load" ? this.back() : this.draw();
      }
    } else if (a === "title") twice("title") && h.title();
    else if (a === "room") h.open(), this.draw();
    else if (a === "join") (this.fresh = JOIN), (this.trail = ["title"]), this.guise(latest() >= 0 ? peek(latest()) : null), this.go("look");
    else if (a === "back") this.back();
    else if (a === "go") this.go(d.to as Screen);
    else if (a === "begin") {
      const slot = this.fresh;
      if (slot === JOIN) return this.draw(), (this.note = "방을 찾는 중"), h.join(), this.draw();
      this.enter(() => h.start(slot));
    } else if (a === "swap") {
      // 바로 위나 아래 점수를 가진 능력과 교환한다. 여섯 점수는 늘 그대로다
      const k = d.k as Stat, l = [...new Set(Object.values(h.stats))].sort((x, y) => x - y), to = l[l.indexOf(h.stats[k]) + +d.by!], other = STATS.find(([q]) => h.stats[q] === to)?.[0];
      if (other) (h.stats[other] = h.stats[k]), (h.stats[k] = to), (this.set = true), this.draw();
    } else if (a === "tab") {
      if (d.k === ABLE || d.k === SELF) return (this.tab = d.k), h.aim("all"), this.draw();
      const t = TABS.find((q) => q.id === d.k)!;
      (this.tab = t.id), t.slots.length && (this.slot = t.slots[0]);
      (this.note = ""), this.aim(), this.draw(), (this.box.querySelector(".grid") ?? this.box).scrollTo(0, 0);
    } else if (a === "sub") (this.slot = d.k as Slot), this.aim(), this.draw(), this.box.querySelector(".grid")?.scrollTo(0, 0);
    else if (a === "part") this.before(), (this.note = ""), (h.look.parts[d.slot as Slot] = d.k!), h.dress(), this.draw();
    else if (a === "color") this.before(), this.paint(d.channel as keyof Look["colors"], d.hex!), h.dress(), this.draw();
    else if (a === "pose") this.before(), (h.look.pose = d.k!), h.dress(), this.draw();
    else if (a === "sex") this.before(), (h.look.sex = d.k as Sex), h.dress(), this.draw();
    else if (a === "born") (this.born = d.k as "species"), this.draw(), this.box.querySelector(".grid")?.scrollTo(0, 0);
    else if (a === "class" && isClass(d.k)) (h.self.calling = d.k), (this.told = true), this.set || (h.stats = natural(d.k)), h.dress(), this.draw();
    else if (a === "origin" && isOrigin(d.k)) (h.self.origin = d.k), (h.self.spread = 0), regift(h.self), (this.told = true), this.draw();
    else if (a === "species" && isSpecies(d.k)) this.before("", "kin"), (h.self.species = d.k), regift(h.self), (this.told = true), this.turn(d.k), h.dress(), this.draw();
    else if (a === "gift") (h.self.gift = d.k!), this.draw();
    else if (a === "spread") (h.self.spread = +d.k!), this.draw();
    else if (a === "undo") {
      let was = this.past.pop();
      // 이미 고른 것을 다시 눌러 달라진 것이 없는 걸음은 건너뛴다
      while (was && !was.whole && this.past.length && JSON.stringify(was.look) === JSON.stringify(copyLook(h.look))) was = this.past.pop();
      // 차림이나 종족을 바꾼 걸음이면 함께 바뀐 것도 되돌린다. 그 뒤에 손수 고른 것은 그대로 둔다
      if (was?.whole === "kin") (h.self.species = was.self.species), (h.self.gift = was.self.gift), (this.lent = was.lent);
      if (was?.whole === "preset") {
        if (h.name === PRESETS[this.model].name) h.name = was.name;
        this.model = was.model;
        if (this.fresh >= 0 && !this.told) h.self = { ...was.self };
        if (this.fresh >= 0 && !this.set) h.stats = { ...was.stats };
      }
      if (was) Object.assign(h.look, fitKin(was.look, h.self.species)), (this.touched.what = this.note = ""), h.dress(), this.draw();
    } else if (a === "mine") (this.mine = d.k === "mine"), (this.note = ""), this.draw(), this.box.querySelector(".grid")?.scrollTo(0, 0);
    else if (a === "stash") {
      const l = outfits();
      if (l.length >= OUTFITS) this.note = "칸이 가득 찼다. 하나를 지우고 담는다";
      else keepOutfits([...l, copyLook(h.look)]), (this.note = "지금 모습을 담았다");
      this.draw();
    } else if (a === "unstash") {
      if (twice(`outfit${i}`)) keepOutfits(outfits().filter((_, n) => n !== i)), (this.sure = this.note = ""), this.draw();
    } else if (a === "outfit") {
      const l = outfits()[i];
      if (l) this.before(), (this.note = ""), Object.assign(h.look, fitKin(l, h.self.species, copyLook(h.look))), h.dress(), this.draw();
    }
    else if (a === "preset") {
      // 손수 적은 이름은 차림을 바꿔도 그대로 둔다
      this.before("", "preset");
      if (this.fresh >= 0 && (!h.name || PRESETS.some((q) => q.name === h.name))) h.name = PRESETS[i].name;
      // 손수 고른 직업과 능력치도 그대로 둔다
      // 이어 하는 중이면 종족과 직업은 이미 정해져 있다. 차림만 바뀐다
      if (this.fresh >= 0 && !this.told) h.self = born(i);
      if (this.fresh >= 0 && !this.set) h.stats = natural(h.self.calling);
      (this.model = i), Object.assign(h.look, fitKin(copyLook(PRESETS[i].look), h.self.species, copyLook(h.look))), h.dress(), this.draw();
    }
    else if (a === "dice") {
      this.before();
      const any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)], now = TABS.find((q) => q.id === this.tab) ?? TABS[0], c = h.look.colors, { size, build } = KIN[h.self.species || "human"];
      // 연 갈래가 있으면 그 갈래만, 차림에서는 모두 섞는다
      const all = this.tab === "preset", mine = SLOTS.filter((q) => !GEAR.has(q.slot) && (all || now.slots.includes(q.slot)) && itemsOf(q, h.self.species).length);
      for (const q of mine) {
        const rare = { mark: 0.6, beard: 0.75, ear: 0.6, deco: 0.75, extra: 0.6, back: 0.6, hand: 0.45, waist: 0.5, lock: 0.6, pin: 0.7, shoes: 0.05, brow: 0.05, mouth: 0.05, bang: 0.05 }[q.slot as string] ?? 0;
        h.look.parts[q.slot] = q.items[0][0] === NONE && Math.random() < rare ? NONE : any(itemsOf(q, h.self.species).filter(([k]) => k !== NONE))[0];
      }
      const tint = new Set(all ? COLORS.map((q) => q.channel).filter((q) => q !== "hat") : mine.flatMap((q) => q.colors));
      if (this.tab === "body") tint.add("skin");
      for (const q of COLORS) if (tint.has(q.channel)) c[q.channel] = any(colorsOf(q.channel, h.self.species));
      if (tint.has("eye") && Math.random() < 0.85) c.eye2 = c.eye;
      // 두 가지 머리색은 가끔만 나온다
      if (tint.has("tip") && Math.random() < 0.7) c.tip = c.hair;
      if (tint.has("streak") && Math.random() < 0.75) c.streak = c.hair;
      if (all || this.tab === "body") (h.look.sex = any(SEXES)[0]), h.look.sex === "f" && (h.look.parts.beard = NONE), (h.look.size = size[0] + Math.random() * (size[1] - size[0])), (h.look.build = build[0] + Math.random() * (build[1] - build[0])), (h.look.pose = any(POSES)[0]);
      h.dress(), this.draw();
    } else if (a === "season") h.world()?.leap(i), this.draw();
    else if (a === "ripen" || a === "seeds") h.world()?.[a === "ripen" ? "ripen" : "gift"](), this.tell(a === "ripen" ? "심은 작물이 모두 자랐다" : "가방에 씨앗을 넣었다");
    else if (a === "guest") { const w = h.world(), k = d.k as Guest; if (w) if (k === "gorani" && w.gaps.length && !w.openGaps().length) this.tell("돌담을 모두 고쳐서 고라니가 들어올 틈이 없다"); else w.gaps.length || k === "crow" ? (w.summon(k), this.tell(`${CREATURES[k].name}${k === "bear" ? "이" : "가"} 곧 온다. 창을 닫고 기다린다`)) : this.tell("담의 틈이 있는 농장에서만 부를 수 있다"); }
    else if (a === "arms") h.world()?.giveArms(), this.tell("무기를 모두 받았다. 가방과 장비 탭에 있다");
    else if (a === "arts") h.world()?.teachAll(), this.tell("무기 스킬을 모두 배웠다. 가방 창의 장비 탭에서 끼운다");
    else if (a === "sort") {
      const w = h.world();
      if (w) w.forced = (d.k || null) as Sort | null;
      this.draw();
    } else if (a === "flag") {
      const k = d.k as "shake" | "shadow" | "help";
      (options[k] = !options[k]), saveOptions(), k === "help" && options.help && h.guide(), h.apply(), this.draw();
    } else if (a === "sharp") (options.sharp = +d.v! as 1), saveOptions(), h.apply(), this.draw();
    else if (a === "bind") (this.wait = { action: d.k as Action, at: +d.at! }), (this.note = ""), this.draw();
    else if (a === "unbind") twice("unbind") && ((options.bind = defaults()), saveOptions(), h.apply(), (this.sure = ""), (this.note = "처음 조작으로 되돌렸다"), this.draw());
  }
  /** 시험하는 동안만 두는 것: 계절과 날씨를 바로 바꿔 본다. 완성할 때 뺀다. */
  private trial(): string {
    const w = this.host.world();
    if (!w?.seasons || this.trail[0] === "title" || this.host.room()) return "";
    const now = Math.floor((w.day - 1) / 28) % 4, on = (q: boolean) => (q ? "on" : "");
    return `<div class="trial"><b>시험: 계절과 날씨, 작물</b><div class="pick">${SEASONS.map((n, i) => `<button data-act="season" data-i="${i}" class="${on(i === now)}">${n}</button>`).join("")}</div><div class="pick"><button data-act="sort" data-k="" class="${on(!w.forced)}">무작위</button>${(Object.entries(WEATHER) as [Sort, string][]).map(([k, n]) => `<button data-act="sort" data-k="${k}" class="${on(w.forced === k)}">${n}</button>`).join("")}</div><div class="pick">${GUESTS.map((k) => `<button data-act="guest" data-k="${k}">${CREATURES[k].name} 부르기</button>`).join("")}</div><div class="pick"><button data-act="ripen">작물 모두 키우기</button><button data-act="seeds">이 계절 씨앗 받기</button><button data-act="arts">스킬 모두 배우기</button><button data-act="arms">무기 모두 받기</button></div></div>`;
  }
  /** 앞의 종족이 바꿔 놓은 것을 되돌리고 새 종족의 모습을 입힌다. */
  private lent: [Look, Look] | null = null;
  private turn(s: SpeciesId): void {
    const l = this.host.look;
    if (this.lent) undoKin(l, ...this.lent);
    const before = copyLook(l);
    becomeKin(l, s), (this.lent = [before, copyLook(l)]);
  }
  private undoable(): void {
    const b = this.box.querySelector<HTMLButtonElement>('[data-act="undo"]');
    if (b) b.disabled = !this.past.length;
  }
  /** 메인 화면에 까닭을 적는다. */
  tell(text: string): void {
    (this.note = text), this.draw();
  }
  refresh(): void {
    if (this.screen === "pause") this.draw();
  }
  private begin(slot: number): void {
    this.fresh = slot;
    this.guise(null);
    this.go("look");
  }
  /** 마지막에 고른 차림. 이름을 비우면 이 차림의 이름을 쓴다. */
  private model = 0;
  /** 직업과 출신 가운데 보고 있는 것과, 손수 골랐는가. */
  private born: Birth = "species";
  /** 고를 수 있는 것: 새로 시작하면 모두, 이어 하는 중이면 아직 정하지 않은 것만. */
  private missing: Birth[] = [];
  private told = false;
  private unborn = false;
  /** 능력치를 손수 바꿨는가. 그러면 차림을 바꿔도 그대로 둔다. */
  private set = false;
  /** 꾸미기를 여는 모습과 이름: 저장한 것이 있으면 그대로, 없으면 첫 차림. */
  private guise(q: Kept | null): void {
    (this.lent = null), (this.model = 0), (this.set = !!q?.w.stats), (this.told = !!q), (this.host.self = q ? selfOf(q.w.self) : born(0)), (this.host.stats = q?.w.stats ? before(q.w.stats, this.host.self) : natural(this.host.self.calling));
    Object.assign(this.host.look, fitKin(copyLook((q ?? PRESETS[0]).look), this.host.self.species)), (this.host.name = q?.name || PRESETS[0].name);
    this.host.dress();
  }
  private enter(f: () => void): void {
    this.go("", false);
    this.fresh = -1;
    f();
  }
  /** 연 칸에 맞춰 가까이 비춘다. */
  private aim(): void {
    const t = TABS.find((q) => q.id === this.tab) ?? TABS[0];
    this.host.aim(t.slots.length ? SLOTS.find((q) => q.slot === this.slot)!.near : "all");
  }
  /** 보이는 칸들의 작은 사진을 채운다. */
  private shoot(): void {
    if (this.screen !== "look") return;
    // 종족의 사진: 지금 모습 그대로 종족만 바꾼 얼굴
    if (this.tab === SELF) return this.host.shots([...this.box.querySelectorAll<HTMLImageElement>("img[data-shot]")].map((im) => {
      const look = copyLook(this.host.look);
      if (this.lent) undoKin(look, ...this.lent);
      becomeKin(look, im.dataset.shot as SpeciesId), (look.size = look.build = 1), (look.pose = "idle"), (look.parts.held = NONE);
      return { key: `kin${JSON.stringify(look)}`, look, near: "kin", done: (url: string) => ((im.src = url), im.classList.add("ok")) };
    }));
    const l = this.host.look, s = SLOTS.find((q) => q.slot === this.slot)!, list: Shot[] = [], preset = this.tab === "preset", body = this.tab === "body", kept = preset && this.mine ? outfits() : [];
    for (const im of this.box.querySelectorAll<HTMLImageElement>("img[data-shot]")) {
      const k = im.dataset.shot!, look = preset ? copyLook(this.mine ? kept[+k] : PRESETS[+k].look) : copyLook(l);
      look.size = preset ? 0.55 + 0.45 * look.size : 1;
      if (preset || body) (look.parts.held = NONE), body && (look.pose = k);
      else {
        look.pose = "idle", look.build = 1;
        Object.assign(look.parts, { [s.slot]: k, held: NONE });
        // 가리는 것은 벗기고 찍는다
        if (s.slot === "hair" || s.slot === "bang") look.parts.hat = look.parts.pin = look.parts.lock = NONE;
        if (s.slot === "lock") look.parts.pin = NONE;
        if (s.slot === "bang" && BARE.has(look.parts.hair)) look.parts.hair = "hair-short";
        if (s.slot === "hair") (look.parts.extra = look.parts.back = NONE), (look.parts.top = "top-shirt");
        if (s.slot === "brow" || s.slot === "mark" || s.slot === "ear") look.parts.bang = "bang-back";
        if (s.near === "face") (look.parts.hat = NONE), s.slot !== "deco" && (look.parts.deco = NONE), s.slot !== "beard" && s.slot !== "deco" && (look.parts.beard = NONE);
        if (s.near === "face" && look.parts.bang === "bang-veil") look.parts.bang = "bang-thin";
        if (s.slot === "top" || s.slot === "bottom") look.parts.extra = look.parts.back = look.parts.waist = look.parts.hand = NONE;
        // 넓은 소매와 치마에 가리지 않게 찍는다
        if (s.slot === "hand") (look.parts.top = "top-sleeveless"), (look.parts.waist = look.parts.extra = look.parts.back = NONE);
        if (s.slot === "waist") (look.parts.hand = look.parts.extra = NONE), /cape|torn/.test(look.parts.back) && (look.parts.back = NONE);
        if (s.slot === "extra") look.parts.back = NONE;
        if (s.slot === "back") (look.parts.extra = NONE), /long|wave|braid|low|half|layered/.test(look.parts.hair) && (look.parts.hair = "hair-short");
        if (s.slot === "bottom") (look.parts.top = "top-shirt"), (look.parts.shoes = "shoes-leather");
      }
      const near = preset || body ? "all" : k === "waist-bow" ? "back" : s.near;
      list.push({ key: near + JSON.stringify(look), look, near, done: (url) => ((im.src = url), im.classList.add("ok")) });
    }
    this.host.shots(list);
  }
  private mark(el: HTMLInputElement): void {
    const row = el.closest(".swatches")!;
    for (const b of row.querySelectorAll("button")) b.classList.toggle("on", b.dataset.hex === el.value);
    (el.parentElement as HTMLElement).classList.add("on");
  }
  private card(i: number, q: Kept | null): string {
    const mode = this.screen, sure = this.sure === `${mode}${i}`;
    if (!q) return `<div class="card"><button data-act="slot" data-i="${i}" ${mode === "load" ? "disabled" : ""}><b>${i + 1}</b><span>빈 칸</span></button></div>`;
    return `<div class="card${i === this.host.slot ? " now" : ""}"><button data-act="slot" data-i="${i}"><b>${i > AUTO ? `자동 ${i - AUTO}` : i === AUTO ? "자동" : i + 1}</b><span>${sure ? mode === "load" ? "한 번 더 누르면 하던 것을 두고 부른다" : "한 번 더 누르면 덮어쓴다" : `${safeText(q.name)}<small>${dateName(q.w.day)}, ${q.w.money}골드. ${when(q.at)}</small>`}</span></button><button data-act="erase" data-i="${i}" aria-label="${i + 1}번 칸 지우기">${this.sure === `erase${i}` ? "정말 지우기" : "지우기"}</button></div>`;
  }
  private draw(): void {
    const s = this.screen, h = this.host, top = this.box.scrollTop, deep = this.box.querySelector(".grid")?.scrollTop ?? 0, head = (t: string) => `<header><h2>${t}</h2>${button("back", "back", "뒤로")}</header>`;
    const note = this.note ? `<p class="note">${this.note}</p>` : "";
    const lost = kept ? "" : `<p class="note">이 브라우저에서는 저장이 막혀 있다. 창을 닫으면 사라진다</p>`;
    let html = "";
    if (s === "title") {
      const last = latest(), q = last >= 0 ? peek(last) : null;
      html = `<h1>blockfarm</h1><p class="sub">시험판</p><nav>${q ? button("continue", "play", `이어하기<small>${safeText(q.name)}, ${dateName(q.w.day)}</small>`) : ""}${button("new", "plant", "새로 시작")}${q ? button("go", "load", "불러오기", 'data-to="load"') : ""}${button("join", "shirt", "함께하기<small>이 브라우저의 다른 창에서 연 방에 들어간다</small>")}${button("go", "gear", "설정", 'data-to="options"')}${button("go", "keys", "조작", 'data-to="keys"')}</nav>${note}${lost}`;
    } else if (s === "pause") {
      const room = h.room(), mates = h.mates();
      html = `<h2>멈춤</h2><nav>${button("resume", "play", "계속하기")}${room === "guest" ? "" : button("go", "save", "저장하기", 'data-to="save"') + (latest() >= 0 && !room ? button("go", "load", "불러오기", 'data-to="load"') : "") + button("room", "home", room ? `방 닫기<small>${mates.length ? `함께: ${mates.map(safeText).join(", ")}` : "이 브라우저의 다른 창에서 함께하기를 누른다"}</small>` : "방 열기<small>이 브라우저의 다른 창과 함께한다</small>")}${button("go", "shirt", "꾸미기", 'data-to="look"')}${button("go", "gear", "설정", 'data-to="options"')}${button("go", "keys", "조작", 'data-to="keys"')}${button("title", "home", this.sure === "title" ? "한 번 더 누르면 나간다" : "메인 화면으로")}</nav>${room ? "<p>함께하는 동안에는 세상이 멈추지 않는다</p>" : ""}`;
    } else if (s === "save" || s === "load" || s === "new") {
      html = head(s === "save" ? "저장하기" : s === "load" ? "불러오기" : "어느 칸에 시작할까") + (s === "load" ? autos().map(([i, q]) => this.card(i, q)).join("") : "") + Array.from({ length: SLOTS_N }, (_, i) => this.card(i, peek(i))).join("") + note + lost + (s === "save" ? `<p>잠을 자면 하던 칸에 저장된다. 하던 것은 1분마다, 그리고 창을 닫을 때 그 칸의 자동 저장에 따로 적힌다</p>` : "");
    } else if (s === "options") {
      const flag = (k: "shake" | "shadow" | "help", t: string) => `<div class="row"><span>${t}</span><button data-act="flag" data-k="${k}" aria-pressed="${options[k]}">${options[k] ? "켬" : "끔"}</button></div>`;
      html = head("설정") + `<label class="row"><span>소리 크기</span><input type="range" min="0" max="1" step="0.05" value="${options.volume}" data-set="volume"></label>`
        + `<div class="row"><span>선명도</span><div class="pick">${([[1, "낮음"], [1.5, "보통"], [2, "높음"]] as const).map(([v, t]) => `<button data-act="sharp" data-v="${v}" class="${options.sharp === v ? "on" : ""}">${t}</button>`).join("")}</div></div>`
        + flag("shadow", "그림자") + flag("shake", "화면 흔들림") + flag("help", "처음 안내") + `<p>끊기면 선명도와 그림자를 먼저 낮춘다</p>` + this.trial();
    } else if (s === "keys") {
      const cell = (a: Action, at: number) => {
        const on = this.wait?.action === a && this.wait.at === at;
        return `<button data-act="bind" data-k="${a}" data-at="${at}" class="${on ? "on" : ""}">${on ? "누르기" : keyName(options.bind[a][at]) || "없음"}</button>`;
      };
      html = head("조작") + `<p>칸을 누르고 새 키나 마우스 버튼을 누른다. Esc는 그만두기</p>${note}<div class="binds">${ACTIONS.map(([a, t]) => `<div class="row"><span>${t}</span>${cell(a, 0)}${cell(a, 1)}</div>`).join("")}</div>${button("unbind", "back", this.sure === "unbind" ? "한 번 더 누르면 되돌린다" : "처음대로")}`;
    } else if (s === "look") {
      const plus = bonus(h.self), l = h.look, able = this.tab === ABLE || this.tab === SELF, tab = TABS.find((q) => q.id === this.tab) ?? TABS[0], slot = SLOTS.find((q) => q.slot === this.slot)!;
      // 머리에 덧입히는 색은 첫 칸이 머리색과 같게 하는 것이다
      const swatches = (list: readonly string[]) => list.map((ch) => {
        const c = COLORS.find((q) => q.channel === ch)!, items = colorsOf(c.channel, h.self.species), now = l.colors[c.channel], own = !items.includes(now) && !((ch === "tip" || ch === "streak") && now === l.colors.hair), name = `${c.name} 색`;
        return `<div class="row"><span>${name}</span><div class="swatches">${ch === "tip" || ch === "streak" ? `<button data-act="color" data-channel="${ch}" data-hex="${l.colors.hair}" class="same${now === l.colors.hair ? " on" : ""}" style="--c:${l.colors.hair}" title="머리색과 같게" aria-label="머리색과 같게"></button>` : ""}${items.filter((x) => (ch !== "tip" && ch !== "streak") || x !== l.colors.hair).map((x) => `<button data-act="color" data-channel="${c.channel}" data-hex="${x}" class="${x === now ? "on" : ""}" style="--c:${x}" aria-label="${name} ${x}"></button>`).join("")}<label class="own${own ? " on" : ""}" title="직접 고르기"><input type="color" value="${now}" data-set="color" data-channel="${c.channel}" aria-label="${name} 직접 고르기"></label></div></div>`;
      }).join("");
      const tile = (act: string, more: string, shot: string, name: string, on: boolean) => `<button class="tile${on ? " on" : ""}" data-act="${act}" ${more} aria-pressed="${on}"><img alt="" data-shot="${shot}"><span>${name}</span></button>`;
      const chips = (act: string, list: [string, string][], now: string) => list.map(([k, n]) => `<button data-act="${act}" data-k="${k}" class="${k === now ? "on" : ""}" aria-pressed="${k === now}">${n}</button>`).join("");
      html = `<header><h2>${this.fresh === JOIN ? "함께할 모습" : this.fresh >= 0 ? "새 모험가" : "꾸미기"}</h2>${able ? "" : button("undo", "undo", "되돌리기", this.past.length ? "" : "disabled")}${able ? "" : button("dice", "dice", tab.id === "preset" ? "모두 섞기" : `${tab.name} 섞기`)}</header><div class="tabs">${chips("tab", [...TABS.map((t) => [t.id, t.name] as [string, string]), ...(this.fresh >= 0 ? [[SELF, "인물"], [ABLE, "능력"]] as [string, string][] : this.unborn ? [[SELF, "인물"]] as [string, string][] : [])], this.tab)}</div>`;
      if (this.tab === SELF) {
        const card = (act: string, k: string, now: string, name: string, about: string, facts: string[], shot = false) => `<button class="born${k === now ? " on" : ""}${shot ? " shot" : ""}" data-act="${act}" data-k="${k}" aria-pressed="${k === now}">${shot ? `<img alt="" data-shot="${k}">` : ""}<b>${name}</b><span>${about}</span>${facts.map((t) => `<small>${t}</small>`).join("")}</button>`;
        const stat = (k: Stat) => STATS.find(([q]) => q === k)![1], o = h.self.origin ? (ORIGINS[h.self.origin] as Origin) : null;
        const kit = (q: Origin) => (Object.entries(q.kit) as [Item, number][]).map(([k, n]) => `${ITEM[k].name} ${n}개`).join(", ");
        const gifts = h.self.species ? giftsOf(h.self.species).filter(([k]) => !h.self.origin || k !== ORIGINS[h.self.origin].feat) : [], gift = gifts.find(([k]) => k === h.self.gift), kinCard = ([k, q]: [SpeciesId, Kin]) => card("species", k, h.self.species, q.name, q.about, [...q.traits, ...(q.power ? [`${POWERS[q.power].name}: ${POWERS[q.power].about}. 하루 ${POWERS[q.power].uses}번`] : [])], true);
        html += `<div class="subs">${chips("born", BIRTH.filter(([k]) => this.missing.includes(k)), this.born)}</div>` + (this.born === "species"
          ? `<p>${gift ? `${{ feat: "더 고른 재주", skill: "더 배운 기술", element: "물려받은 원소" }[kinOf(h.self)!.gift!]}: ${gift[2]}` : "종족은 겉모습과 타고난 힘을 정한다. 어떤 종족이든 모든 직업을 고를 수 있다"}</p>${gifts.length ? `<div class="subs spreads">${chips("gift", gifts.map(([k, n]) => [k, n.replace("마법 입문: ", "")]), h.self.gift)}</div>` : ""}<div class="grid borns kins">${SPECIES_LIST.map(kinCard).join("")}</div>` : (this.born === "calling"
          ? `<p>직업은 체력과 어울리는 능력치, 특기 하나를 정한다. 어떤 직업이든 모든 일을 할 수 있다</p>`
          : o ? `<div class="subs spreads">${chips("spread", SPREADS.map(([a2, b2], i) => [String(i), a2 < 0 ? "셋 다 +1" : `${stat(o.up[a2])}+2 ${stat(o.up[b2])}+1`]), String(h.self.spread))}</div>` : `<p>출신은 능력치와 익힌 기술, 재주 하나, 짐을 준다</p>`)
          + `<div class="grid borns">` + (this.born === "calling"
          ? CLASS_LIST.map(([k, c]) => card("class", k, h.self.calling, `${c.name}<i>생명 주사위 d${c.die}</i>`, c.about, [`${c.trait}: ${c.effect}`, `시작 장비: <span class="kit">${c.gear.map((g) => icon(g as Icon)).join("")}</span> ${c.gear.map((g) => (g === "shield" ? SHIELD.name : WEAPONS.find((w) => w.arm === g)!.name)).join(", ")}. ${ARTS[c.art].name}`])).join("")
          : ORIGIN_LIST.map(([k, q0]) => { const q: Origin = q0, f = FEATS[q.feat]; return card("origin", k, h.self.origin, q.name, q.about, [`능력치: ${q.up.map(stat).join(", ")}`, `기술: ${skillName(q.skill)} 1레벨`, `재주: ${f[0]}. ${f[1]}`, ...(this.fresh === JOIN || this.unborn ? [] : [`짐: ${kit(q)}`])]); }).join("")) + "</div>");
      } else if (able) html += `<p>여섯 점수를 능력마다 하나씩 나눈다. +와 -를 누르면 그 점수를 가진 능력과 교환한다</p><div class="stats">${STATS.map(([k, n, about]) => `<div><b>${n}</b><button data-act="swap" data-k="${k}" data-by="-1" aria-label="${n} 낮추기" ${h.stats[k] <= Math.min(...Object.values(h.stats)) ? "disabled" : ""}>-</button><i>${h.stats[k]}${plus[k] ? `<em>+${plus[k]}</em>` : ""}</i><button data-act="swap" data-k="${k}" data-by="1" aria-label="${n} 높이기" ${h.stats[k] >= Math.max(...Object.values(h.stats)) ? "disabled" : ""}>+</button><u>${signed(mod(h.stats[k] + (plus[k] ?? 0)))}</u><small>${about}</small></div>`).join("")}</div>`;
      else if (tab.id === "preset") html += `<label class="row"><span>이름</span><input maxlength="10" value="${safeText(h.name)}" placeholder="${PRESETS[this.model].name}" data-set="name"></label><div class="subs">${chips("mine", [["all", "예시"], ["mine", `내 차림 ${outfits().length}/${OUTFITS}`]], this.mine ? "mine" : "all")}${this.mine ? button("stash", "save", "지금 모습 담기") : ""}</div>` + (this.mine
        ? outfits().length ? `<div class="grid">${outfits().map((_, i) => `<div class="fit">${tile("outfit", `data-i="${i}"`, String(i), `${i + 1}번`, false)}<button class="drop" data-act="unstash" data-i="${i}">${this.sure === `outfit${i}` ? "정말 지우기" : "지우기"}</button></div>`).join("")}</div>` : `<p>아직 담아 둔 차림이 없다. 마음에 드는 모습을 만들고 "지금 모습 담기"를 누른다</p>`
        : `<div class="grid">${PRESETS.map((q, i) => tile("preset", `data-i="${i}"`, String(i), q.name, false)).join("")}</div>`);
      else if (tab.id === "body") html += `<div class="row"><span>성별</span><div class="pick">${chips("sex", SEXES, l.sex)}</div></div><p class="hush">어깨와 골반의 너비가 달라진다. 옷과 머리는 무엇이든 고를 수 있다</p><label class="row"><span>키</span><input type="range" min="${KIN[h.self.species || "human"].size[0]}" max="${KIN[h.self.species || "human"].size[1]}" step="0.01" value="${l.size}" data-set="size"></label><label class="row"><span>체격</span><input type="range" min="${KIN[h.self.species || "human"].build[0]}" max="${KIN[h.self.species || "human"].build[1]}" step="0.01" value="${l.build}" data-set="build"></label>${swatches(["skin"])}<div class="row"><span>서 있는 자세</span></div><div class="grid">${POSES.map(([k, n]) => tile("pose", `data-k="${k}"`, k, n, l.pose === k)).join("")}</div>`;
      else html += `<div class="subs">${chips("sub", tab.slots.map((k) => SLOTS.find((q) => q.slot === k)!).filter((q) => itemsOf(q, h.self.species).length).map((q) => [q.slot, q.slot === "sign" ? { halforc: "엄니", dragonkin: "비늘", dwarf: "코", gnome: "코", halfling: "발" }[h.self.species as string] ?? "무늬" : q.slot === "horn" && h.self.species === "aasimar" ? "빛" : q.name]), this.slot)}</div>${swatches(tintsOf(slot, h.self.species))}${slot.slot === "bang" && BARE.has(l.parts.hair) ? "<p>지금 고른 뒷머리는 이마가 드러나 앞머리가 보이지 않는다</p>" : ""}<div class="grid">${itemsOf(slot, h.self.species).map(([k, n]) => tile("part", `data-slot="${slot.slot}" data-k="${k}"`, k, n, l.parts[slot.slot] === k)).join("")}</div>`;
      html += `${note}<footer>${this.fresh >= 0 && this.fresh !== JOIN ? `<button class="helps" data-act="flag" data-k="help" aria-pressed="${options.help}">처음 안내 ${options.help ? "받기" : "건너뛰기"}</button>` : ""}${this.fresh >= 0 ? button("back", "back", "그만두기") + button("begin", "play", this.fresh === JOIN ? "들어간다" : "시작한다") : button("back", "back", "다 됐다")}</footer>`;
    }
    this.box.innerHTML = html;
    this.box.scrollTop = top;
    const grid = this.box.querySelector(".grid");
    if (grid) (grid.scrollTop = deep), this.shoot();
    else this.host.shots([]);
  }
}
