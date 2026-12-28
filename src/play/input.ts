// 조작. 키보드와 마우스가 기준이고, 화면을 만지면 터치 조작이 나타난다.
export type Press = "use" | "roll" | "jump" | "shove" | "grab";
export class Controls {
  private keys = new Set<string>();
  private stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 };
  /** 마우스의 자리 (화면 픽셀). 터치로 할 때는 없다. */
  mouse: { x: number; y: number } | null = null;
  touch = false;
  private once = new Set<Press>();
  private holdUse = false;
  private holdHeat = false;
  /** Shift를 짧게 누르면 구르고, 누르고 있으면 달린다. */
  private shift = 0;
  onWake: () => void = () => {};

  constructor(private pad: HTMLElement, buttons: Record<Press | "heat", HTMLElement>) {
    addEventListener("keydown", (e) => {
      if (e.repeat || (e.target as HTMLElement).tagName === "INPUT") return;
      this.onWake();
      this.keys.add(e.code);
      const act = ({ Space: "jump", KeyC: "roll", KeyF: "grab", KeyJ: "use", KeyK: "shove" } as Record<string, Press>)[e.code];
      if (act) this.once.add(act), e.preventDefault();
      if (e.code.startsWith("Shift")) this.shift = performance.now();
    });
    addEventListener("keyup", (e) => {
      if (e.code.startsWith("Shift") && performance.now() - this.shift < 190) this.once.add("roll");
      this.keys.delete(e.code);
    });
    addEventListener("blur", () => (this.keys.clear(), (this.holdUse = this.holdHeat = false)));
    pad.addEventListener("contextmenu", (e) => e.preventDefault());
    pad.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") this.mouse = { x: e.clientX, y: e.clientY };
      else if (e.pointerId === this.stick.id) (this.stick.x = e.clientX - this.stick.x0), (this.stick.y = e.clientY - this.stick.y0), this.draw();
    });
    pad.addEventListener("pointerdown", (e) => {
      this.onWake();
      if (e.pointerType === "mouse") {
        this.mouse = { x: e.clientX, y: e.clientY };
        this.setTouch(false);
        if (e.button === 0) this.once.add("use"), (this.holdUse = true);
        if (e.button === 2) this.once.add("shove");
        return;
      }
      this.setTouch(true);
      if (this.stick.id >= 0 || e.clientX > innerWidth * 0.55) return;
      pad.setPointerCapture(e.pointerId);
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
      this.draw();
    });
    const up = (e: PointerEvent) => {
      if (e.pointerType === "mouse") this.holdUse = false;
      if (e.pointerId === this.stick.id) (this.stick.id = -1), (this.stick.x = this.stick.y = 0), this.draw();
    };
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    const press = (el: HTMLElement, f: (down: boolean) => void) => {
      el.addEventListener("pointerdown", (e) => (e.preventDefault(), e.stopPropagation(), this.onWake(), this.setTouch(true), el.classList.add("down"), f(true)));
      for (const n of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(n, () => (el.classList.remove("down"), f(false)));
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    };
    for (const k of ["use", "roll", "jump", "shove", "grab"] as const) press(buttons[k], (d) => (d && this.once.add(k), k === "use" && (this.holdUse = d)));
    press(buttons.heat, (d) => (this.holdHeat = d));
    if (matchMedia("(pointer: coarse)").matches) this.setTouch(true);
  }
  private setTouch(on: boolean): void {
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
  read(): { x: number; y: number; run: boolean; heat: boolean } & Record<Press, boolean> {
    const k = (...c: string[]) => c.some((q) => this.keys.has(q));
    let x = +k("KeyD", "ArrowRight") - +k("KeyA", "ArrowLeft"), y = +k("KeyS", "ArrowDown") - +k("KeyW", "ArrowUp"), run = k("ShiftLeft", "ShiftRight") && performance.now() - this.shift > 110;
    if (this.stick.id >= 0) {
      const l = Math.hypot(this.stick.x, this.stick.y);
      if (l > 8) {
        const p = Math.min(1, l / 40) / l;
        (x = this.stick.x * p), (y = this.stick.y * p);
        run = l > 50;
      }
    }
    // 누르고 있으면 연격이 이어진다
    const o = this.once, out = { x, y, run, heat: this.holdHeat || k("KeyE"), use: o.has("use") || this.holdUse, roll: o.has("roll"), jump: o.has("jump"), shove: o.has("shove"), grab: o.has("grab") };
    o.clear();
    return out;
  }
}
