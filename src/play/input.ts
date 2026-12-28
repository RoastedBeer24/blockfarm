// 조작. 키보드와 마우스가 기준이고, 화면을 만지면 터치 조작이 나타난다.
// 상호작용(F, 오른쪽 클릭)은 누른 채 끌어 고른다. 들기와 놓기와 던지기(G), 밀치기(V), 집중(Ctrl)은 따로 있다. 키는 options.ts에서 바꾼다.
import { type Action, options } from "./options";
export type Press = "use" | "roll" | "jump";
/** 상호작용이나 들기 단추를 누르고 있는 동안: 누른 자리, 끌린 만큼(픽셀), 누른 시간(초). lift면 들기 단추다. */
export interface Grip { x: number; y: number; dx: number; dy: number; held: number; touch: boolean; lift: boolean }
const DRAG = 18;
export class Controls {
  private keys = new Set<string>();
  private stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 };
  /** 마우스의 자리 (화면 픽셀). 터치로 할 때는 없다. */
  mouse: { x: number; y: number } | null = null;
  touch = false;
  private once = new Set<Press>();
  private holdUse = false;
  private holdJump = false;
  /** Shift를 짧게 누르면 구르고, 누르고 있으면 달린다. */
  private shift = 0;
  private hold: { x: number; y: number; dx: number; dy: number; t: number; touch: boolean; by: string; lift: boolean } | null = null;
  private let: Grip | null = null;
  /** 터치에서 공격이나 스킬 단추를 끌어 정한 방향 (화면 기준). */
  private pull: { x: number; y: number } | null = null;
  private skill = -1;
  /** 누르고 있는 스킬. 누르는 동안 닿는 자리를 보여 주고, 떼면 나간다. */
  ready = -1;
  /** 밀치기를 겨누고 있는가. */
  shoving = false;
  /** 집중하고 있는가 (휴대폰에서는 돋보기 단추로 켜고 끈다). 그때 보는 자리. */
  private lens = false;
  private tapAt: { x: number; y: number } | null = null;
  get focusing(): boolean {
    return this.lens || options.bind.focus.some((k) => this.keys.has(k));
  }
  get gaze(): { x: number; y: number } | null {
    return this.touch ? this.tapAt : this.mouse;
  }
  private pushed = false;
  /** 겨누던 스킬을 거둔다. 거둘 것이 있었으면 true. */
  lower(): boolean {
    const was = this.ready >= 0 || this.shoving;
    (this.ready = -1), (this.shoving = false), (this.pull = null);
    return was;
  }
  /** 창이 떠 있으면 놀이의 키를 받지 않는다. */
  idle: () => boolean = () => false;
  onMenu: () => void = () => {};
  /** 고르는 판이 떠 있을 때 휠: 대상을 바꾼다. */
  onTurn: (by: number) => void = () => {};
  /** 툴바의 칸을 고른다: 번호나, 휠로 앞뒤. */
  onSlot: (at: number) => void = () => {};
  onWheel: (by: number) => void = () => {};
  onBag: () => void = () => {};
  onCraft: () => void = () => {};
  /** 놓을 것을 돌린다. 돌릴 것이 없으면 거짓. */
  onTwist: () => boolean = () => false;
  private meal = false;
  eat(): void {
    this.meal = true;
  }
  onWake: () => void = () => {};

  constructor(private pad: HTMLElement, buttons: Record<Press | "act" | "grab" | "shove" | "lens", HTMLElement>, skills: HTMLElement[]) {
    addEventListener("keydown", (e) => {
      if (e.repeat || (e.target as HTMLElement).tagName === "INPUT") return;
      this.onWake();
      if (e.code === "Escape" && this.lower()) return e.preventDefault();
      if (e.code === "Escape") return e.preventDefault(), this.cancel(), this.onMenu();
      if (options.bind.craft.includes(e.code)) return e.preventDefault(), this.cancel(), this.onCraft();
      if (options.bind.bag.includes(e.code)) return e.preventDefault(), this.cancel(), this.onBag();
      if (this.idle()) return;
      if (this.down(e.code, this.mouse?.x ?? innerWidth / 2, this.mouse?.y ?? innerHeight / 2, e.timeStamp)) e.preventDefault();
    });
    // 집중(Ctrl)을 누른 채 W를 누르면 브라우저가 창을 닫으려 한다. 그때는 한 번 물어보게 한다
    addEventListener("beforeunload", (e) => {
      if ([...this.keys].some((k) => k.startsWith("Control")) && !this.idle()) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.up(e.code, e.timeStamp));
    addEventListener("blur", () => (this.keys.clear(), this.cancel(), (this.ready = -1), (this.shoving = false), (this.holdUse = this.holdJump = false)));
    pad.addEventListener("wheel", (e) => Math.abs(e.deltaY) > 8 && (this.hold && !this.hold.touch && !this.hold.lift ? this.onTurn(e.deltaY > 0 ? 1 : -1) : this.onWheel(e.deltaY > 0 ? 1 : -1)), { passive: true });
    pad.addEventListener("contextmenu", (e) => e.preventDefault());
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        this.mouse = { x: e.clientX, y: e.clientY };
        if (this.hold && !this.hold.touch) (this.hold.dx = e.clientX - this.hold.x), (this.hold.dy = e.clientY - this.hold.y);
      } else if (e.pointerId === this.stick.id) (this.stick.x = e.clientX - this.stick.x0), (this.stick.y = e.clientY - this.stick.y0), this.draw();
    });
    pad.addEventListener("pointerdown", (e) => {
      this.onWake();
      if (e.pointerType === "mouse") {
        this.mouse = { x: e.clientX, y: e.clientY };
        this.setTouch(false);
        return;
      }
      this.setTouch(true);
      if (this.idle()) return;
      if (this.lens) return void (this.tapAt = { x: e.clientX, y: e.clientY });
      if (this.stick.id >= 0 || e.clientX > innerWidth * 0.55) return;
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
      this.draw();
    });
    // 두 단추를 함께 누르면 pointerdown이 다시 오지 않으므로 마우스는 mousedown으로 본다
    pad.addEventListener("mousedown", (e) => {
      if (this.touch || this.idle()) return;
      if (e.button === 1) e.preventDefault();
      this.down(`Mouse${e.button}`, e.clientX, e.clientY, e.timeStamp);
    });
    addEventListener("mouseup", (e) => this.up(`Mouse${e.button}`, e.timeStamp));
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.stick.id) (this.stick.id = -1), (this.stick.x = this.stick.y = 0), this.draw();
    };
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);

    /** 단추 하나: 누름, 끌림(단추에서 벗어나도 이어진다), 뗌. */
    const press = (el: HTMLElement, f: { down?: (t: number) => void; move?: (x: number, y: number) => void; up?: (x: number, y: number, t: number) => void; lost?: () => void }) => {
      let id = -1, x0 = 0, y0 = 0;
      el.addEventListener("pointerdown", (e) => {
        if (id >= 0) return;
        e.preventDefault(), e.stopPropagation();
        this.onWake();
        if (e.pointerType !== "mouse") this.setTouch(true);
        (id = e.pointerId), (x0 = e.clientX), (y0 = e.clientY);
        el.setPointerCapture(id);
        el.classList.add("down");
        f.down?.(e.timeStamp);
      });
      el.addEventListener("pointermove", (e) => e.pointerId === id && f.move?.(e.clientX - x0, e.clientY - y0));
      const end = (ok: boolean) => (e: PointerEvent) => {
        if (e.pointerId !== id) return;
        id = -1;
        el.classList.remove("down");
        ok ? f.up?.(e.clientX - x0, e.clientY - y0, e.timeStamp) : (f.lost ?? f.up)?.(0, 0, e.timeStamp);
      };
      el.addEventListener("pointerup", end(true));
      el.addEventListener("pointercancel", end(false));
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    };
    const aim = (x: number, y: number) => (this.pull = Math.hypot(x, y) > DRAG ? { x, y } : null);
    // 공격은 누르는 순간 나가고, 누른 채 끌면 그쪽으로 이어 벤다
    press(buttons.use, { down: () => (this.once.add("use"), (this.holdUse = true)), move: aim, up: () => ((this.holdUse = false), (this.pull = null)) });
    press(buttons.roll, { down: () => this.once.add("roll") });
    press(buttons.jump, { down: () => (this.once.add("jump"), (this.holdJump = true)), up: () => (this.holdJump = false) });
    // 스킬은 떼는 순간 나간다. 끌면 그 방향으로 쓴다
    // 끌었다가 단추로 되돌아와 떼면 그만둔다
    let far = false;
    skills.forEach((el, i) => press(el, { down: () => ((this.ready = i), (far = false)), move: (x, y) => (this.touch && aim(x, y), (far ||= Math.hypot(x, y) > 40)), up: (x, y) => (far && Math.hypot(x, y) < 26 && this.lower(), this.touch && aim(x, y), this.ready === i && (this.skill = i), (this.ready = -1)), lost: () => ((this.ready = -1), (this.pull = null)) }));
    press(buttons.shove, { down: () => ((this.ready = -1), (this.shoving = true), (far = false)), move: (x, y) => (aim(x, y), (far ||= Math.hypot(x, y) > 40)), up: (x, y) => ((far && Math.hypot(x, y) < 26) || !this.shoving ? this.lower() : (aim(x, y), (this.shoving = false), (this.pushed = true))), lost: () => this.lower() });
    press(buttons.lens, { up: () => ((this.lens = !this.lens), (this.tapAt = null), buttons.lens.classList.toggle("on", this.lens)) });
    for (const [el, lift, by] of [[buttons.act, false, "pad"], [buttons.grab, true, "pad2"]] as const) {
      const box = () => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2] as const;
      };
      press(el, { down: (t) => this.grab(...box(), true, by, t, lift), move: (x, y) => this.hold?.by === by && ((this.hold.dx = x), (this.hold.dy = y)), up: (_x, _y, t) => this.hold?.by === by && this.release(t), lost: () => this.hold?.by === by && this.cancel() });
    }
    if (matchMedia("(pointer: coarse)").matches) this.setTouch(true);
  }
  /** 키나 마우스 단추를 눌렀다. 쓰는 키면 true. */
  private down(code: string, x: number, y: number, t: number): boolean {
    const on = (a: Action) => options.bind[a].includes(code);
    if (!Object.values(options.bind).some((k) => k.includes(code))) return false;
    this.keys.add(code);
    if (on("use")) this.once.add("use");
    if (on("jump")) this.once.add("jump");
    if (on("roll")) this.once.add("roll");
    // 겨누는 동안의 상호작용과 들기 단추는 겨누던 것을 거두기만 한다
    if ((on("act") || on("grab")) && !this.lower()) this.grab(x, y, false, code, t, on("grab"));
    if (on("shove")) (this.ready = -1), (this.shoving = true);
    if (on("eat")) this.meal = true;
    if (on("run")) this.shift = performance.now();
    if (on("skill3") && this.onTwist()) return true;
    for (let i = 0; i < 3; i++) if (on(`skill${i + 1}` as Action)) this.ready = i;
    for (let i = 0; i < 12; i++) if (on(`slot${i + 1}`)) this.onSlot(i);
    return true;
  }
  private up(code: string, t: number): void {
    if (!this.keys.delete(code)) return;
    if (options.bind.run.includes(code) && performance.now() - this.shift < 190) this.once.add("roll");
    if (this.hold?.by === code) this.release(t);
    if (this.shoving && options.bind.shove.includes(code)) (this.shoving = false), (this.pushed = true);
    if (this.ready >= 0 && options.bind[`skill${this.ready + 1}` as Action].includes(code)) (this.skill = this.ready), (this.ready = -1);
  }
  private grab(x: number, y: number, touch: boolean, by: string, t: number, lift: boolean): void {
    if (!this.hold) this.hold = { x, y, dx: 0, dy: 0, t, touch, by, lift };
  }
  /** 누른 시간은 화면이 아니라 누른 때로 잰다. 화면이 잠깐 끊겨도 톡 누른 것은 톡이다. */
  private release(t: number): void {
    this.let = this.grip && { ...this.grip, held: (t - this.hold!.t) / 1000 };
    this.hold = null;
  }
  /** 고르던 것을 그만둔다. */
  cancel(): void {
    this.hold = null;
  }
  /** 창이 열리면 누르던 것을 모두 놓는다. */
  drop(): void {
    this.keys.clear(), this.once.clear(), this.cancel();
    (this.shoving = this.pushed = this.lens = false), (this.ready = this.skill = -1), (this.holdUse = this.holdJump = false), (this.pull = null), (this.let = null);
  }
  get grip(): Grip | null {
    const h = this.hold;
    return h && { x: h.x, y: h.y, dx: h.dx, dy: h.dy, held: (performance.now() - h.t) / 1000, touch: h.touch, lift: h.lift };
  }
  /** 막 뗀 상호작용. 한 번만 준다. */
  taken(): Grip | null {
    const g = this.let;
    this.let = null;
    return g;
  }
  private setTouch(on: boolean): void {
    if (this.touch !== on) this.cancel();
    this.touch = on;
    if (on) this.mouse = null;
    document.body.classList.toggle("touch", on);
  }
  /** 손가락을 댄 자리에 조이스틱을 그린다. */
  private draw(): void {
    const s = this.stick, el = document.querySelector("#stick") as HTMLElement;
    el.hidden = s.id < 0;
    if (s.id < 0) return;
    const l = Math.max(1, Math.hypot(s.x, s.y) / 52);
    el.style.transform = `translate(${s.x0}px, ${s.y0}px)`;
    (el.firstElementChild as HTMLElement).style.transform = `translate(${s.x / l}px, ${s.y / l}px)`;
  }
  /** 화면 기준의 방향 (오른쪽이 +x, 아래가 +y)과 단추. 누른 순간은 한 번만 준다. */
  read(): { x: number; y: number; run: boolean; high: boolean; skill: number; shove: boolean; eat: boolean; pull: { x: number; y: number } | null } & Record<Press, boolean> {
    const k = (a: Action) => options.bind[a].some((q) => this.keys.has(q));
    let x = +k("right") - +k("left"), y = +k("down") - +k("up"), run = k("run") && performance.now() - this.shift > 110;
    if (this.stick.id >= 0) {
      const l = Math.hypot(this.stick.x, this.stick.y);
      if (l > 8) {
        const p = Math.min(1, (l - 4) / 34) / l;
        (x = this.stick.x * p), (y = this.stick.y * p);
        run = l > 48;
      }
    }
    // 누르고 있으면 연격이 이어진다
    const o = this.once, out = { x, y, run, high: this.holdJump || k("jump"), skill: this.skill, shove: this.pushed, eat: this.meal, pull: this.pull, use: o.has("use") || this.holdUse || k("use"), roll: o.has("roll"), jump: o.has("jump") };
    if ((this.skill >= 0 || this.pushed) && !this.holdUse) this.pull = null;
    this.skill = -1;
    this.pushed = false;
    this.meal = false;
    o.clear();
    return out;
  }
}
