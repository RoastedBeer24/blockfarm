// 조작. 키보드와 마우스가 기준이고, 화면을 만지면 터치 조작이 나타난다.
// 밀치기, 들기, 달구기, 던지기는 모두 상호작용 단추 하나다 (오른쪽 클릭, F, 터치의 둥근 단추). 누른 채 끌어 고른다.
export type Press = "use" | "roll" | "jump";
/** 상호작용 단추를 누르고 있는 동안: 누른 자리, 끌린 만큼(픽셀), 누른 시간(초). */
export interface Grip { x: number; y: number; dx: number; dy: number; held: number; touch: boolean }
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
  private hold: { x: number; y: number; dx: number; dy: number; t: number; touch: boolean; by: string } | null = null;
  private let: Grip | null = null;
  /** 터치에서 공격이나 스킬 단추를 끌어 정한 방향 (화면 기준). */
  private pull: { x: number; y: number } | null = null;
  private skill = -1;
  /** 툴바의 칸을 고른다: 번호나, 휠로 앞뒤. */
  onSlot: (at: number) => void = () => {};
  onWheel: (by: number) => void = () => {};
  onBag: () => void = () => {};
  private meal = false;
  eat(): void {
    this.meal = true;
  }
  onWake: () => void = () => {};

  constructor(private pad: HTMLElement, buttons: Record<Press | "act", HTMLElement>, skills: HTMLElement[]) {
    addEventListener("keydown", (e) => {
      if (e.repeat || (e.target as HTMLElement).tagName === "INPUT") return;
      this.onWake();
      this.keys.add(e.code);
      const act = ({ Space: "jump", KeyJ: "use" } as Record<string, Press>)[e.code];
      if (act) this.once.add(act), e.preventDefault();
      if (e.code === "KeyF") this.grab(this.mouse?.x ?? innerWidth / 2, this.mouse?.y ?? innerHeight / 2, false, e.code, e.timeStamp);
      if (e.code === "KeyR") this.meal = true;
      if (e.code === "KeyE" || e.code === "KeyI" || e.code === "Tab" || e.code === "Escape") e.preventDefault(), this.cancel(), this.onBag();
      const at = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"].indexOf(e.code);
      if (at >= 0) this.onSlot(at);
      const skill = ["KeyZ", "KeyX", "KeyC"].indexOf(e.code);
      if (skill >= 0) this.skill = skill;
      if (e.code.startsWith("Shift")) this.shift = performance.now();
    });
    addEventListener("keyup", (e) => {
      if (e.code.startsWith("Shift") && performance.now() - this.shift < 190) this.once.add("roll");
      if (this.hold?.by === e.code) this.release(e.timeStamp);
      this.keys.delete(e.code);
    });
    addEventListener("blur", () => (this.keys.clear(), this.cancel(), (this.holdUse = this.holdJump = false)));
    pad.addEventListener("wheel", (e) => Math.abs(e.deltaY) > 8 && this.onWheel(e.deltaY > 0 ? 1 : -1), { passive: true });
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
      if (this.stick.id >= 0 || e.clientX > innerWidth * 0.55) return;
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
      this.draw();
    });
    // 두 단추를 함께 누르면 pointerdown이 다시 오지 않으므로 마우스는 mousedown으로 본다
    pad.addEventListener("mousedown", (e) => {
      if (this.touch) return;
      if (e.button === 0) this.once.add("use"), (this.holdUse = true);
      if (e.button === 2) this.grab(e.clientX, e.clientY, false, "mouse", e.timeStamp);
    });
    addEventListener("mouseup", (e) => {
      if (e.button === 0) this.holdUse = false;
      if (e.button === 2 && this.hold?.by === "mouse") this.release(e.timeStamp);
    });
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
    skills.forEach((el, i) => press(el, { move: (x, y) => this.touch && aim(x, y), up: (x, y) => (this.touch && aim(x, y), (this.skill = i)), lost: () => (this.pull = null) }));
    const box = () => {
      const r = buttons.act.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2] as const;
    };
    press(buttons.act, { down: (t) => this.grab(...box(), true, "pad", t), move: (x, y) => this.hold && ((this.hold.dx = x), (this.hold.dy = y)), up: (_x, _y, t) => this.release(t), lost: () => this.cancel() });
    if (matchMedia("(pointer: coarse)").matches) this.setTouch(true);
  }
  private grab(x: number, y: number, touch: boolean, by: string, t: number): void {
    if (!this.hold) this.hold = { x, y, dx: 0, dy: 0, t, touch, by };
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
  get grip(): Grip | null {
    const h = this.hold;
    return h && { x: h.x, y: h.y, dx: h.dx, dy: h.dy, held: (performance.now() - h.t) / 1000, touch: h.touch };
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
  read(): { x: number; y: number; run: boolean; high: boolean; skill: number; eat: boolean; pull: { x: number; y: number } | null } & Record<Press, boolean> {
    const k = (...c: string[]) => c.some((q) => this.keys.has(q));
    let x = +k("KeyD", "ArrowRight") - +k("KeyA", "ArrowLeft"), y = +k("KeyS", "ArrowDown") - +k("KeyW", "ArrowUp"), run = k("ShiftLeft", "ShiftRight") && performance.now() - this.shift > 110;
    if (this.stick.id >= 0) {
      const l = Math.hypot(this.stick.x, this.stick.y);
      if (l > 8) {
        const p = Math.min(1, (l - 4) / 34) / l;
        (x = this.stick.x * p), (y = this.stick.y * p);
        run = l > 48;
      }
    }
    // 누르고 있으면 연격이 이어진다
    const o = this.once, out = { x, y, run, high: this.holdJump || k("Space"), skill: this.skill, eat: this.meal, pull: this.pull, use: o.has("use") || this.holdUse, roll: o.has("roll"), jump: o.has("jump") };
    if (this.skill >= 0 && !this.holdUse) this.pull = null;
    this.skill = -1;
    this.meal = false;
    o.clear();
    return out;
  }
}
