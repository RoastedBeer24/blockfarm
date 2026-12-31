// 처음 안내: 화면 왼쪽 위의 쪽지 하나. 해 보면 다음으로 넘어가고, ✕로 언제든 끈다. 계산은 건드리지 않는다 (docs/guide.md).
import { keyName, options } from "./options";
import type { World } from "../sim/world";

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const key = (a: keyof typeof options.bind): string => `<b>${keyName(options.bind[a].find((k) => !k.startsWith("Mouse")) ?? options.bind[a][0])}</b>`;
/** 쪽지의 글. 바꾼 키를 따른다. */
const STEPS: (() => string)[] = [
  () => `<b>${(["up", "left", "down", "right"] as const).map((a) => keyName(options.bind[a][0])).join("")}</b> 키로 걷는다. ${key("run")} 키를 누르고 있으면 달린다`,
  () => `물건 앞에서 ${key("act")} 키를 누르면 살펴보고 쓴다. 집 앞의 우편함을 열면 된다`,
  () => `<b>${keyName(options.bind.slot1[0])}</b>~<b>${keyName(options.bind.slot6[0])}</b> 키나 휠로 도구를 고르고 <b>${keyName(options.bind.use[0])}</b> 버튼으로 쓴다. 풀이나 돌을 하나 치우면 된다`,
  () => `${key("bag")} 키로 가방을 연다. 만들기와 달력도 그 안에 있다`,
];
export const GUIDED = (1 << STEPS.length) - 1;
export const LETTER = ["이 농장을 맡아 주어 고맙네.", "풀과 돌을 치우고 괭이로 땅을 갈게. 씨앗을 심으면 날마다 물을 주어야 자란다네.", "물뿌리개는 동쪽 길을 따라가면 나오는 연못에서 채우면 되네.", "씨앗이 떨어지면 동쪽 문으로 나가 마을 잡화점의 헬렌을 찾아가게.", "나무로 톱질대부터 만들어 두면 두고두고 쓸 걸세.", "밤에는 집에 들어가 자게. 새벽 2시를 넘기면 길에서 잠들고 마니까."];

export class Guide {
  /** 해 본 것들. 자리마다 1이면 했다. 저장 칸마다 적는다. */
  done = GUIDED;
  /** 우편함을 마지막으로 읽은 날. 0이면 편지를 아직 읽지 않았다. */
  mail = 0;
  private walked = 0;
  private bye = 0;
  private last = "";
  constructor() {
    $("#help").addEventListener("click", (e) => (e.target as HTMLElement).closest("[data-skip]") && this.skip());
  }
  start(done: number, mail: number): void {
    (this.done = done & GUIDED), (this.mail = mail), (this.walked = this.bye = 0);
  }
  skip(): void {
    (this.done = GUIDED), (this.bye = 0);
  }
  /** 그것을 해 보았다. 순서와 상관없이 친다. */
  did(step: number): void {
    if (this.done & (1 << step)) return;
    this.done |= 1 << step;
    if (this.done === GUIDED) this.bye = 5;
  }
  walk(far: number): void {
    if ((this.walked += Math.min(far, 0.5)) > 3) this.did(0);
  }
  draw(w: World, dt: number, hide: boolean): void {
    this.bye = Math.max(0, this.bye - dt);
    const at = STEPS.findIndex((_, i) => !(this.done & (1 << i))), on = options.help && !hide && !w.me.down && (at >= 0 || this.bye > 0);
    $("#help").hidden = !on;
    if (!on) return;
    const n = STEPS.filter((_, i) => this.done & (1 << i)).length, text = at < 0 ? `다 해 보았다. 나머지 조작은 <b>Esc</b>의 "조작"에 있다` : STEPS[at](), html = `<div><small>${at < 0 ? "안내 끝" : `안내 ${n + 1}/${STEPS.length}`}</small><span>${text}</span></div><button data-skip aria-label="안내 끄기">✕</button>`;
    if (html !== this.last) (this.last = html), ($("#help").innerHTML = html);
  }
}
