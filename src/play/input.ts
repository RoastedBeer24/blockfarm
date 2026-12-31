// 조작: 키보드와 마우스.
// 상호작용(F, 오른쪽 클릭)은 누른 채 끌어 고른다. 들기와 놓기와 던지기(G), 밀치기(V), 집중(Ctrl)은 따로 있다. 키는 options.ts에서 바꾼다.
import { type Action, options } from "./options";
export type Press = "use" | "roll" | "jump";
/** 상호작용이나 들기 단추를 누르고 있는 동안: 누른 자리, 끌린 만큼(픽셀), 누른 시간(초). lift면 들기 단추다. */
export interface Grip { x: number; y: number; dx: number; dy: number; held: number; lift: boolean }
export class Controls {
  private keys = new Set<string>();
  /** 마우스의 자리 (화면 픽셀). 아직 움직이지 않았으면 없다. */
  mouse: { x: number; y: number } | null = null;
  private once = new Set<Press>();
  /** Shift를 짧게 누르면 구르고, 누르고 있으면 달린다. */
  private shift = 0;
  private hold: { x: number; y: number; dx: number; dy: number; t: number; by: string; lift: boolean } | null = null;
  private let: Grip | null = null;
  private skill = -1;
  /** 누르고 있는 스킬. 누르는 동안 닿는 자리를 보여 주고, 떼면 나간다. */
  ready = -1;
  /** 밀치기를 겨누고 있는가. */
  shoving = false;
  private shoveAt = 0;
  /** 방패를 들었는가. 들었으면 밀치기 단추를 누르고 있는 동안 막는다. */
  shield: () => boolean = () => false;
  /** 방패로 막고 있는가. 톡 치는 것은 밀치기다. */
  get guarding(): boolean {
    return this.shoving && this.shield() && performance.now() - this.shoveAt > 170;
  }
  /** 집중하고 있는가. */
  get focusing(): boolean {
    return options.bind.focus.some((k) => this.keys.has(k));
  }
  /** 화면 돌리기: 마우스가 움직인 만큼, 그리고 톡 쳤을 때. */
  onGaze: (dx: number, dy: number) => void = () => {};
  onHome: () => void = () => {};
  /** 화면 돌리기 키를 누른 때와 그동안 움직인 만큼. 누르고 있지 않으면 없다. */
  private spun: { t: number; by: string; far: number } | null = null;
  private pushed = false;
  /** 이번에 누르는 동안 한 번이라도 막았는가. 그랬으면 떼어도 밀치지 않는다. */
  private warded = false;
  /** 활을 당기고 있는가. */
  drawing: () => boolean = () => false;
  /** 당기던 것을 쏘지 않고 거두라는 뜻. 다음 입력에 한 번 실린다. */
  halt = false;
  /** 겨누던 스킬을 거둔다. 거둘 것이 있었으면 true. */
  lower(): boolean {
    // 겨누던 스킬이 먼저고, 그때 막고 있던 방패는 그대로 든다
    if (this.ready >= 0) return (this.ready = -1), true;
    if (this.drawing()) {
      // 단추를 뗄 때까지는 다시 메기지 않는다
      for (const k of options.bind.use) this.keys.delete(k);
      return this.once.delete("use"), (this.halt = true);
    }
    const was = this.shoving;
    this.shoving = false;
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

  constructor(pad: HTMLElement, skills: HTMLElement[]) {
    addEventListener("keydown", (e) => {
      const field = e.target as HTMLInputElement;
      if (e.repeat) return;
      if (field.tagName === "INPUT") {
        // 글을 적거나 막대를 움직이는 중이다. Esc는 거기서 빠져나오고, 막대였으면 그대로 창까지 닫는다
        if (e.code !== "Escape") return;
        field.blur();
        if (field.type === "text") return e.preventDefault();
      }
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
    addEventListener("blur", () => this.drop());
    // 마우스 휠은 한 번에 크게, 터치패드는 잘게 여러 번 온다. 어느 쪽이든 한 번 굴린 만큼만 넘긴다
    let rolled = 0, lastRoll = 0, lastStep = 0;
    pad.addEventListener("wheel", (e) => {
      const d = e.deltaY * (e.deltaMode ? 33 : 1), t = e.timeStamp, to = Math.sign(d);
      // 집중(Ctrl)하는 동안 굴려도 화면이 확대되지 않게 한다
      if (e.ctrlKey && !this.idle()) e.preventDefault();
      if (!d || (this.idle() && !this.hold)) return;
      if (t - lastRoll > 250 || rolled * d < 0) rolled = 0;
      (rolled += d), (lastRoll = t);
      const notch = Math.abs(d) >= 40;
      if (!(notch || Math.abs(rolled) >= 60) || t - lastStep < (notch ? 40 : 90)) return;
      (rolled = 0), (lastStep = t);
      this.hold && !this.hold.lift ? this.onTurn(to) : this.onWheel(to);
    }, { passive: false });
    // 가방과 만들기를 마우스 단추에 걸었으면 창이 떠 있을 때도 듣는다
    addEventListener("mousedown", (e) => {
      const code = `Mouse${e.button}`, on = options.bind.craft.includes(code) ? this.onCraft : options.bind.bag.includes(code) ? this.onBag : null;
      if (!on || (e.button === 0 && e.target !== pad)) return;
      e.preventDefault(), this.cancel(), on();
    });
    // 오른쪽 단추는 게임이 쓴다. 글을 적는 칸에서만 브라우저의 메뉴를 띄운다
    addEventListener("contextmenu", (e) => (e.target as HTMLElement).closest?.("input, textarea") || e.preventDefault());
    addEventListener("pointermove", (e) => {
      if (this.idle()) this.spun = null;
      if (this.spun && this.mouse) {
        const dx = e.clientX - this.mouse.x, dy = e.clientY - this.mouse.y;
        this.spun.far += Math.abs(dx) + Math.abs(dy);
        // 톡 치다가 손이 떨린 것은 돌린 것으로 보지 않는다
        if (this.spun.far > 5) this.onGaze(dx, dy);
      }
      this.mouse = { x: e.clientX, y: e.clientY };
      if (this.hold) (this.hold.dx = e.clientX - this.hold.x), (this.hold.dy = e.clientY - this.hold.y);
    });
    // 두 단추를 함께 누르면 pointerdown이 다시 오지 않으므로 마우스는 mousedown으로 본다
    pad.addEventListener("mousedown", (e) => {
      this.onWake();
      this.mouse = { x: e.clientX, y: e.clientY };
      if (this.idle()) return;
      if (e.button === 1) e.preventDefault();
      this.down(`Mouse${e.button}`, e.clientX, e.clientY, e.timeStamp);
    });
    addEventListener("mouseup", (e) => this.up(`Mouse${e.button}`, e.timeStamp));
    // 화면의 스킬 그림을 눌러도 나간다
    skills.forEach((el, i) => {
      el.addEventListener("pointerdown", (e) => e.button ? void 0 : (e.preventDefault(), e.stopPropagation(), el.setPointerCapture(e.pointerId), this.onWake(), (this.ready = i)));
      el.addEventListener("pointerup", () => this.ready === i && ((this.skill = i), (this.ready = -1)));
    });
  }
  /** 키나 마우스 단추를 눌렀다. 쓰는 키면 true. */
  private down(code: string, x: number, y: number, t: number): boolean {
    const on = (a: Action) => options.bind[a].includes(code);
    if (!Object.values(options.bind).some((k) => k.includes(code))) return false;
    this.keys.add(code);
    if (on("use")) this.once.add("use");
    if (on("gaze") && !this.spun) this.spun = { t, by: code, far: 0 };
    if (on("jump")) this.once.add("jump");
    if (on("roll")) this.once.add("roll");
    // 겨누는 동안의 상호작용과 들기 단추는 겨누던 것을 거두기만 한다
    if ((on("act") || on("grab")) && !this.lower()) this.grab(x, y, code, t, on("grab"));
    if (on("shove")) (this.ready = -1), (this.shoving = true), (this.warded = false), (this.shoveAt = performance.now());
    if (on("eat")) this.meal = true;
    if (on("run")) this.shift = t;
    if (on("skill3") && this.onTwist()) return true;
    for (let i = 0; i < 4; i++) if (on(`skill${i + 1}` as Action)) this.ready = i;
    for (let i = 0; i < 12; i++) if (on(`slot${i + 1}`)) this.onSlot(i);
    return true;
  }
  private up(code: string, t: number): void {
    if (!this.keys.delete(code)) return;
    if (options.bind.run.includes(code) && t - this.shift < 220) this.once.add("roll");
    if (this.spun?.by === code) {
      if (t - this.spun.t < 250 && this.spun.far <= 5) this.onHome();
      this.spun = null;
    }
    if (this.hold?.by === code) this.release(t);
    if (this.shoving && options.bind.shove.includes(code)) (this.pushed = !this.guarding && !this.warded), (this.shoving = false);
    if (this.ready >= 0 && options.bind[`skill${this.ready + 1}` as Action].includes(code)) (this.skill = this.ready), (this.ready = -1);
  }
  private grab(x: number, y: number, by: string, t: number, lift: boolean): void {
    if (!this.hold) this.hold = { x, y, dx: 0, dy: 0, t, by, lift };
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
    this.keys.clear(), this.once.clear(), this.cancel(), (this.spun = null);
    (this.shoving = this.pushed = false), (this.ready = this.skill = -1), (this.let = null), (this.halt = true);
  }
  get grip(): Grip | null {
    const h = this.hold;
    return h && { x: h.x, y: h.y, dx: h.dx, dy: h.dy, held: (performance.now() - h.t) / 1000, lift: h.lift };
  }
  /** 막 뗀 상호작용. 한 번만 준다. */
  taken(): Grip | null {
    const g = this.let;
    this.let = null;
    return g;
  }
  /** 화면 기준의 방향 (오른쪽이 +x, 아래가 +y)과 단추. 누른 순간은 한 번만 준다. */
  read(): { x: number; y: number; run: boolean; high: boolean; skill: number; shove: boolean; eat: boolean; halt: boolean } & Record<Press, boolean> {
    const k = (a: Action) => options.bind[a].some((q) => this.keys.has(q));
    const x = +k("right") - +k("left"), y = +k("down") - +k("up"), run = k("run") && performance.now() - this.shift > 110;
    // 누르고 있으면 연격이 이어진다
    const o = this.once, out = { x, y, run, high: k("jump"), skill: this.skill, shove: this.pushed, eat: this.meal, halt: this.halt, use: o.has("use") || k("use"), roll: o.has("roll"), jump: o.has("jump") };
    if (this.guarding) this.warded = true;
    this.halt = false;
    this.skill = -1;
    this.pushed = false;
    this.meal = false;
    o.clear();
    return out;
  }
}
