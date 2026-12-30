// 장비 탭: 가진 무기와 도구를 보고, 배운 스킬을 맞는 장비의 칸에 끼운다 (docs/gear.md 3장).
import type { Look } from "../looks";
import { CLASSES } from "../sim/calling";
import { ART_LIST, isSpell, type ArtId, ARTS, blowOf, type Fit, knows, suits } from "../sim/arts";
import { type Arm, BREEDS, SHIELD, standWith, TOOLS as WEAPONS } from "../sim/weapons";
import type { World } from "../sim/world";
import { holds, type Thing, TOOLS, type Tool, WIELD } from "./bag";
import type { Shot } from "./booth";
import { tell } from "./hint";
import { type Action, keyShort, options } from "./options";
import { type Icon, icon } from "./ui";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const ARMS: Tool[] = ["sword", "axe", "sickle", "greataxe", "mace", "dagger", "rapier", "staff", "bow"], FOCI: Tool[] = ["wand", "oak", "seal", "harp", "orb", "tome"], WORK: Tool[] = ["pick", "hoe", "can"];
/** 무기이기도 하고 도구이기도 한 것. */
const BOTH = new Set<Tool>(["axe", "sickle"]);
/** 등급이 있는 것. 등급을 올리는 일은 마을을 만들 때 넣는다. */
const GRADED = new Set<Tool>(["axe", "pick", "hoe", "can"]);
const armOf = (t: Tool): Arm | undefined => (WIELD[t] === undefined ? undefined : WEAPONS[WIELD[t]!].arm);

export class GearView {
  open = false;
  private seen: Tool = "sword";
  /** 끼우려고 고른 스킬과, 마우스를 올린 스킬. */
  private pick: ArtId | null = null;
  private over: ArtId | null = null;
  private last = "";
  private tapped = { what: "", at: 0 };
  /** 손에 든 모습의 사진. */
  private shot = "";
  private shotKey = "";
  constructor(private host: { look: Look; fit(q: Fit): void; hold(t: Tool): void; shots(l: Shot[]): void }) {
    const box = $("#baggear");
    box.addEventListener("click", (e) => {
      const el = e.target as HTMLElement, tool = el.closest<HTMLElement>("[data-gear]")?.dataset.gear as Tool | undefined, slot = el.closest<HTMLElement>("[data-slot]")?.dataset.slot, drop = el.closest<HTMLElement>("[data-drop]"), art = el.closest<HTMLElement>("[data-art]")?.dataset.art as ArtId | undefined, arm = armOf(this.seen), w = this.w;
      this.last = "";
      // 두 번 누르기. 누를 때마다 다시 그리므로 브라우저의 dblclick 대신 직접 센다
      const what = drop ? "" : tool ?? art ?? "", twice = !!what && what === this.tapped.what && e.timeStamp - this.tapped.at < 400;
      this.tapped = twice ? { what: "", at: 0 } : { what, at: e.timeStamp };
      if (twice && tool) return host.hold(tool), this.draw(w);
      if (twice && art && arm && w && knows(w.me, art)) {
        // 스킬을 두 번 누르면 빈칸에 들어간다
        const at = w.me.sets[arm].indexOf("");
        if (at >= 0 && !w.me.sets[arm].includes(art)) host.fit({ arm, at, art });
        return (this.pick = null), this.draw(w);
      }
      if (el.closest("[data-shield]") && w) return host.fit({ arm: "sword", at: 0, art: "", shield: !w.me.shield }), this.draw(w);
      if (el.closest("[data-outfit]") && w) return host.fit({ arm: "sword", at: 0, art: "", outfit: true }), this.draw(w);
      if (tool) (this.seen = tool), (this.pick = null);
      else if (drop && arm && w) { const i = w.me.sets[arm].indexOf(drop.dataset.drop as ArtId); if (i >= 0) host.fit({ arm, at: i, art: "" }); this.pick = null; }
      else if (slot !== undefined && arm && w) {
        const now = w.me.sets[arm][+slot];
        // 고른 것이 없으면 그 칸의 스킬을 집는다
        if (this.pick && now !== this.pick) host.fit({ arm, at: +slot, art: this.pick }), (this.pick = null);
        else this.pick = this.pick || !now ? null : now;
      } else if (art && w) this.pick = this.pick === art || !knows(w.me, art) ? null : art;
      this.draw(w);
    });
    box.addEventListener("pointerover", (e) => (this.over = ((e.target as HTMLElement).closest<HTMLElement>("[data-art]")?.dataset.art as ArtId | undefined) ?? null));
    box.addEventListener("pointerleave", () => (this.over = null));
    // 스킬에 마우스를 올리거나 고른 채 Q, E, R을 누르면 그 칸에 들어간다
    addEventListener("keydown", (e) => {
      const at = [0, 1, 2].findIndex((i) => options.bind[`skill${i + 1}` as Action].includes(e.code)), art = this.over ?? this.pick, arm = armOf(this.seen);
      if (!this.open || e.repeat || at < 0 || !art || !arm || !this.w || !knows(this.w.me, art)) return;
      e.preventDefault(), host.fit({ arm, at, art }), (this.pick = null), (this.last = ""), this.draw(this.w);
    });
  }
  private w: World | null = null;
  show(on: boolean, now: Thing | null): void {
    if (on && !this.open) (this.seen = now && now in TOOLS ? (now as Tool) : "sword"), (this.pick = this.over = null);
    (this.open = on), (this.last = ""), ($("#baggear").hidden = !on);
  }
  draw(w: World | null): void {
    this.w = w;
    if (!this.open || !w) return;
    // 가지지 않은 무기는 보여 주지 않는다
    if (armOf(this.seen) && !holds(w.me, this.seen)) this.seen = (w.me.weapon.arm as Tool | undefined) ?? ARMS.find((k) => holds(w.me, k)) ?? "axe";
    const p = w.me, t = this.seen, n = WIELD[t], arm = armOf(t), set = arm ? p.sets[arm] : [], key = JSON.stringify([t, this.pick, p.sets, p.taught, p.own, p.shield, p.outfitted, Math.ceil((p.board ?? 100) / 5), p.skills.fight, p.tool, p.can, p.blades[n ?? 0], this.shot, options.bind.skill1, options.bind.skill2, options.bind.skill3]);
    const breed = n === undefined || !WEAPONS[n].breed ? null : BREEDS[WEAPONS[n].breed!];
    this.pose();
    if (key === this.last) return;
    this.last = key;
    const q = tell(t, w), cell = (k: Tool) => `<button class="slot${k === t ? " on" : ""}" data-gear="${k}" aria-label="${TOOLS[k][0]}">${icon(k as Icon)}</button>`;
    const facts = [...(GRADED.has(t) ? [["등급", "기본"] as [string, string]] : []), ...q.facts];
    const cost = (id: ArtId) => (isSpell(id) ? [`마나 ${blowOf(id, n!).mana}`, blowOf(id, n!).cost > 0 ? `스태미나 ${blowOf(id, n!).cost}` : ""].filter(Boolean).join(", ") : `스태미나 ${blowOf(id, n!).cost}`), foci = FOCI.filter((k) => holds(p, k));
    // 배운 것이 먼저, 그 다음은 배우는 차례
    const list = ART_LIST.filter(([k]) => arm && suits(k, arm)).sort((a, b) => +knows(p, b[0]) - +knows(p, a[0]) || (a[1].level ?? 99) - (b[1].level ?? 99));
    const row = ([id, a]: [ArtId, (typeof ARTS)[ArtId]]): string => {
      const known = knows(p, id), at = set.indexOf(id);
      return `<div class="art${known ? "" : " no"}${this.pick === id ? " on" : ""}" data-art="${id}" ${known ? 'role="button" tabindex="0"' : ""}><i>${icon(id as Icon)}</i><b>${a.name}${at >= 0 ? ` <kbd>${this.key(at)}</kbd>` : ""}</b><small>${a.about}</small>${known ? (this.pick === id && at >= 0 ? `<button data-drop="${id}">빼기</button>` : `<em>${cost(id)}</em>`) : `<em>${a.level === undefined ? isSpell(id) ? "책이나 스승에게 배운다" : "아직 배우지 않았다" : `전투 ${a.level}레벨`}</em>`}</div>`;
    };
    $("#baggear").innerHTML = `<div class="left"><div class="doll">${this.shot ? `<img alt="" src="${this.shot}">` : ""}</div>${p.calling && !p.outfitted ? `<button class="outfit" data-outfit>${CLASSES[p.calling].name} 장비 받기</button>` : ""}<h4>무기</h4><div class="row">${ARMS.filter((k) => holds(p, k)).map(cell).join("")}${p.own?.includes("shield") ? `<button class="slot shield${p.shield ? "" : " off"}" data-shield aria-label="${SHIELD.name} ${p.shield ? "내리기" : "들기"}">${icon("shield")}</button>` : ""}</div>${foci.length ? `<h4>촉매</h4><div class="row">${foci.map(cell).join("")}</div>` : ""}<h4>도구</h4><div class="row">${WORK.map(cell).join("")}</div><p>두 번 누르면 손에 든다${p.own?.includes("shield") ? `. ${SHIELD.name}는 한 번 누르면 들고 내린다 (${(p.board ?? 100) <= 0 ? "부서졌다. 판자 3개와 끈 1개로 고친다" : `${p.shield ? "들었다" : "내렸다"}, 튼튼함 ${Math.ceil(p.board ?? 100)}`})` : ""}</p></div>`
      + `<div class="right"><h3>${q.name}${arm ? `<small>${[breed!.name === q.name ? "" : breed!.name, BOTH.has(t) ? "도구로도 쓴다" : "", breed!.trait].filter(Boolean).join(". ")}</small>` : ""}</h3><div class="facts">${facts.map(([k, v]) => `<div><span>${k}</span><i>${v}</i></div>`).join("")}</div>`
      + (arm ? `<div class="sets">${[0, 1, 2].map((i) => { const id = set[i]; return `<button data-slot="${i}" class="${id ? "" : "none"}${this.pick && this.pick !== id ? " aim" : ""}"><kbd>${this.key(i)}</kbd>${id ? `${icon(id as Icon)}<span>${ARTS[id].name}</span>` : "<span>비어 있다</span>"}</button>`; }).join("")}</div><h4>끼울 수 있는 ${breed!.focus ? "주문" : "스킬"}</h4><div class="arts">${list.map(row).join("")}</div>`
        : `<p>${q.about}</p><p>스킬은 끼울 수 없다. 등급이 오르면 할 수 있는 일이 늘어난다</p>`) + "</div>";
  }
  private key(i: number): string {
    return keyShort(options.bind[`skill${i + 1}` as Action][0]) || "-";
  }
  /** 고른 장비를 든 내 모습을 찍는다. */
  private pose(): void {
    const look = structuredClone(this.host.look), n = WIELD[this.seen];
    look.parts.held = n === undefined ? "" : WEAPONS[n].model, look.pose = standWith(look.parts.held) || "idle";
    const key = `gear${JSON.stringify(look)}`;
    if (key === this.shotKey) return;
    (this.shotKey = key), this.host.shots([{ key, look, near: "all", done: (url) => key === this.shotKey && ((this.shot = url), this.draw(this.w)) }]);
  }
}
