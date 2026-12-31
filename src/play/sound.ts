// 효과음. 파일 없이 그 자리에서 만든다. 처음 누르기 전에는 브라우저가 소리를 막는다.
/** 한계를 넘는 소리를 찢어지지 않게 둥글게 누른다. 0.6까지는 손대지 않는다. */
function soft(ac: AudioContext): AudioNode {
  const TOP = 8, n = 4097, down = ac.createGain(), curve = new Float32Array(n), w = ac.createWaveShaper();
  for (let i = 0; i < n; i++) {
    const v = ((i / (n - 1)) * 2 - 1) * TOP, a = Math.abs(v);
    curve[i] = a < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  (down.gain.value = 1 / TOP), (w.curve = curve);
  down.connect(w).connect(ac.destination);
  return down;
}
export class Sound {
  private ac: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private out: GainNode | null = null;
  on = true;
  /** 소리 크기 (0..1). */
  set volume(v: number) {
    this.loud = v;
    this.on = v > 0;
    if (this.out) this.out.gain.value = v * 0.72;
  }
  private loud = 0.7;
  wake(): void {
    try {
      if (!this.ac) {
        this.ac = new AudioContext();
        this.out = this.ac.createGain();
        this.out.gain.value = this.loud * 0.72;
        this.out.connect(soft(this.ac));
        this.noise = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      void this.ac.resume();
    } catch {
      this.on = false;
    }
  }
  /** 지금 내는 소리가 얼마나 가까운가 (0..1). 사건을 풀 때마다 정한다. */
  near = 1;
  private recent: number[] = [];
  /** 거의 동시에 나는 소리가 많으면 저마다 줄인다. 두셋까지는 그대로다. */
  private share(): number {
    const t = this.ac!.currentTime;
    this.recent = this.recent.filter((q) => t - q < 0.12);
    this.recent.push(t);
    return Math.min(1, 2.2 / Math.sqrt(this.recent.length + 1));
  }
  /** 바람 소리: 걸러 낸 잡음이 높이를 옮겨 간다. */
  private air(len: number, from: number, to: number, gain: number, q = 1.2, wait = 0): void {
    if (!this.on || !this.ac || !this.noise || !this.out || this.ac.state !== "running") return;
    if (this.near < 0.03) return;
    gain *= this.near * this.share();
    const t = this.ac.currentTime + wait, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noise;
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + len * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.5, len);
  }
  private tone(len: number, from: number, to: number, gain: number, type: OscillatorType = "sine"): void {
    if (!this.on || !this.ac || !this.out || this.ac.state !== "running") return;
    if (this.near < 0.03) return;
    gain *= this.near * this.share();
    const t = this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + len);
  }
  /** k는 무게에 따른 높낮이. 무거운 것은 낮고 길게 운다. */
  swing(thrust: boolean, k = 1): void {
    thrust ? this.air(0.16 / k, 1400 * k, 4200 * k, 0.5, 2) : this.air(0.2 / k, 900 * k, 2600 * k, 0.45, 1.4);
  }
  hit(thrust: boolean): void {
    this.tone(0.12, thrust ? 190 : 150, 55, 0.75);
    this.air(0.1, 2600, 700, 0.55, 0.8);
    if (thrust) this.air(0.09, 5200, 2400, 0.3, 3, 0.01);
  }
  /** 젤리: 물컹한 소리. 낮고 짧게 휜다. */
  jelly(k = 1): void {
    this.tone(0.14, 150 * k, 330 * k, 0.3);
    this.air(0.12, 500 * k, 1500 * k, 0.3, 2.4);
  }
  splat(): void {
    this.tone(0.24, 190, 46, 0.8);
    this.air(0.24, 1300, 260, 0.6, 0.8);
  }
  /** 저항에 막힌 소리와, 코어가 깨지는 맑은 소리. */
  dull(): void {
    this.tone(0.1, 120, 74, 0.5);
    this.air(0.08, 700, 380, 0.3, 1.4);
  }
  crit(): void {
    this.tone(0.42, 1320, 1290, 0.24, "triangle");
    this.tone(0.3, 1980, 1940, 0.13);
    this.air(0.12, 6400, 3400, 0.4, 2.6);
    this.tone(0.16, 200, 50, 0.8);
  }
  hurt(): void {
    this.tone(0.18, 240, 90, 0.55, "triangle");
    this.air(0.12, 1300, 420, 0.4, 0.9);
  }
  got(k: number): void {
    this.tone(0.12, 620 + k * 240, 930 + k * 240, 0.2, "triangle");
  }
  drip(): void {
    this.tone(0.07, 900, 1500, 0.1);
  }
  zap(): void {
    this.air(0.09, 7000, 2400, 0.7, 0.7);
    this.air(0.22, 5200, 3000, 0.4, 5, 0.05);
    this.tone(0.16, 900, 90, 0.4, "sawtooth");
  }
  frost(): void {
    this.tone(0.5, 1900, 2600, 0.12);
    this.air(0.5, 7200, 4200, 0.35, 2);
  }
  boom(): void {
    this.tone(0.7, 110, 28, 1);
    this.air(0.8, 900, 120, 1, 0.4);
  }
  eat(): void {
    this.air(0.07, 1800, 900, 0.4, 1.5);
    this.air(0.07, 1500, 800, 0.4, 1.5, 0.14);
  }
  /** 거두는 소리: 흙에서 뽑힘, 낫으로 벰, 열매를 땀. */
  pluck(kind: string): void {
    if (kind === "carrot") this.tone(0.1, 140, 420, 0.5), this.air(0.16, 700, 1900, 0.4, 0.8);
    else if (kind === "tomato") this.tone(0.06, 520, 760, 0.3, "triangle");
    else this.air(0.1, 5200, 2400, 0.45, 2), this.tone(0.06, 320, 200, 0.25, "triangle");
  }
  dig(): void {
    this.tone(0.1, 130, 60, 0.6);
    this.air(0.16, 900, 260, 0.5, 0.8);
  }
  tug(): void {
    this.air(0.12, 500, 260, 0.3, 0.9);
  }
  chop(stone: boolean): void {
    this.tone(0.09, stone ? 520 : 210, stone ? 260 : 80, 0.7, "triangle");
    this.air(0.07, stone ? 5200 : 1800, stone ? 2600 : 500, 0.5, 1.4);
  }
  fall(): void {
    this.air(0.9, 300, 1300, 0.4, 0.7);
  }
  /** 톱질 한 번. */
  rasp(): void {
    this.air(0.16, 2600, 1500, 0.4, 2.2), this.air(0.13, 1700, 2500, 0.28, 2.2, 0.17);
  }
  work(): void {
    this.tone(0.08, 260, 180, 0.35, "triangle");
    this.air(0.08, 1500, 700, 0.25, 1.2, 0.12);
  }
  flare(): void {
    this.air(0.7, 180, 1500, 0.8, 0.5);
    this.tone(0.4, 90, 45, 0.6);
  }
  cut(): void {
    this.air(0.12, 3200, 1800, 0.22, 1.6);
  }
  roll(): void {
    this.air(0.3, 500, 260, 0.55, 0.9);
  }
  step(run: boolean): void {
    this.air(0.07, 700, 320, run ? 0.16 : 0.09, 0.9);
  }
  jump(): void {
    this.air(0.16, 500, 1100, 0.25, 1);
  }
  land(hard = false): void {
    this.tone(hard ? 0.2 : 0.09, hard ? 120 : 110, 40, hard ? 0.9 : 0.3);
    this.air(hard ? 0.22 : 0.09, 700, 200, hard ? 0.6 : 0.25, 0.7);
  }
  shove(): void {
    this.air(0.18, 420, 900, 0.4, 0.8);
  }
  lift(): void {
    this.tone(0.12, 170, 230, 0.25, "triangle");
  }
  bump(power: number): void {
    this.tone(0.1, 130, 60, Math.min(0.7, power * 0.05));
    this.air(0.07, 1100, 400, Math.min(0.4, power * 0.03), 1);
  }
  smash(clay: boolean): void {
    this.air(clay ? 0.22 : 0.28, clay ? 5200 : 2200, clay ? 2600 : 500, 0.7, clay ? 2.5 : 0.8);
    this.tone(0.14, clay ? 420 : 150, clay ? 180 : 50, 0.5, "triangle");
  }
  ignite(): void {
    this.air(0.45, 260, 1200, 0.45, 0.6);
  }
  hiss(): void {
    this.air(0.7, 6500, 3800, 0.4, 0.7);
  }
  glow(): void {
    this.tone(0.5, 620, 940, 0.16);
    this.air(0.3, 3000, 5200, 0.14, 4);
  }
  /** 물뿌리개의 물줄기가 떨어지는 소리. */
  sprinkle(): void {
    this.air(0.13, 3800, 2200, 0.16, 1.2);
  }
  splash(): void {
    this.air(0.4, 1500, 380, 0.7, 0.7);
  }
  crackle(k: number): void {
    this.air(0.03, 2400 + k * 2200, 1400, 0.1, 3);
  }
  spent(): void {
    this.air(0.4, 700, 300, 0.25, 2.4);
  }
  // ---- 야생동물
  /** 우는 소리. 까마귀는 쉰 소리로 두세 번, 고라니는 비명처럼 길게, 멧돼지는 콧김, 곰은 낮은 으르렁. */
  cry(kind: "crow" | "gorani" | "boar" | "bear" | "cock" | "cluck" | "cackle" | "chick" | "goat" | "sheep", near: number, size = 1): void {
    const was = this.near;
    this.near = near;
    const later = (s: number, f: () => void) => setTimeout(() => { const w = this.near; (this.near = near), f(), (this.near = w); }, s * 1000);
    if (kind === "crow") for (const s of [0, 0.32, 0.6]) later(s, () => (this.tone(0.2, 720, 470, 0.13, "sawtooth"), this.tone(0.2, 1010, 640, 0.06, "square"), this.air(0.19, 1900, 1100, 0.3, 2.2)));
    else if (kind === "gorani") {
      // 찢어지게 올라갔다가 쉬어 내려온다
      for (const [s, a, b, len] of [[0, 620, 1240, 0.22], [0.18, 1240, 1080, 0.42], [0.55, 1080, 520, 0.4]]) later(s, () => (this.tone(len, a, b, 0.17, "sawtooth"), this.tone(len, a * 1.03, b * 0.97, 0.13, "sawtooth"), this.tone(len, a * 0.5, b * 0.5, 0.09, "square"), this.air(len, a * 2.4, b * 2.2, 0.34, 1.6)));
    } else if (kind === "cock") {
      // 꼬끼오: 짧게 둘, 높이 하나, 길게 꺾어 내리며 하나
      for (const [s, a, b2, len] of [[0, 520, 640, 0.13], [0.17, 640, 700, 0.12], [0.33, 760, 1020, 0.26], [0.62, 1000, 560, 0.62]]) later(s, () => (this.tone(len, a, b2, 0.14, "sawtooth"), this.tone(len, a * 2.01, b2 * 1.98, 0.05, "square"), this.air(len, a * 2.4, b2 * 2, 0.14, 2)));
    } else if (kind === "cluck") for (const s of [0, 0.16, 0.4]) later(s, () => (this.tone(0.07, 430, 300, 0.11, "triangle"), this.air(0.05, 1300, 800, 0.12, 2)));
    else if (kind === "cackle") for (const [s, k] of [[0, 1], [0.15, 1], [0.3, 1.05], [0.46, 1.7]]) later(s, () => (this.tone(k > 1.5 ? 0.26 : 0.09, 460 * k, (k > 1.5 ? 380 : 340) * k, 0.12, "sawtooth"), this.air(0.08, 1500, 900, 0.14, 2)));
    else if (kind === "goat" || kind === "sheep") {
      // 매애: 떨리는 소리가 길게 내려온다. 새끼일수록 높다
      const k = (kind === "goat" ? 1.25 : 0.85) / Math.max(0.5, size), n = kind === "goat" ? 6 : 8;
      for (let i = 0; i < n; i++) later(i * 0.085, () => (this.tone(0.075, (400 - i * 9) * k, (350 - i * 9) * k, 0.12 - i * 0.008, "sawtooth"), this.tone(0.075, (800 - i * 18) * k, (710 - i * 18) * k, 0.035, "square"), this.air(0.06, 1300 * k, 900 * k, 0.08, 2)));
    } else if (kind === "chick") for (const s of [0, 0.14, 0.34]) later(s, () => this.tone(0.07, 2300, 2900, 0.07, "triangle"));
    else if (kind === "boar") for (const s of [0, 0.17, 0.42]) later(s, () => (this.tone(0.13, 104, 66, 0.3, "sawtooth"), this.air(0.14, 520, 240, 0.4, 1.4)));
    else {
      // 낮게 깔리다 크게 포효한다
      this.tone(1.5, 74, 38, 0.42, "sawtooth"), this.tone(1.5, 79, 36, 0.34, "sawtooth"), this.tone(1.3, 41, 30, 0.4, "square"), this.air(1.4, 420, 120, 0.62, 0.9);
      later(0.18, () => (this.tone(0.8, 128, 58, 0.26, "sawtooth"), this.air(0.8, 760, 260, 0.42, 1.2)));
    }
    this.near = was;
  }
  /** 짧게 으르렁거린다. */
  growl(near: number): void {
    const was = this.near;
    (this.near = near), this.tone(0.45, 96, 60, 0.3, "sawtooth"), this.tone(0.45, 62, 44, 0.28, "square"), this.air(0.45, 460, 200, 0.4, 1.1), (this.near = was);
  }
  /** 날개 치는 소리. */
  flap(): void {
    for (const s of [0, 0.09, 0.18]) setTimeout(() => this.air(0.07, 900, 420, 0.3, 1.2), s * 1000);
  }
  // ---- 이어지는 소리: 빗소리와 바람 소리. 세기만 바꾼다
  private beds: Record<string, GainNode> = {};
  private bed(name: string, make: (src: AudioBufferSourceNode, out: GainNode) => void, level: number): void {
    if (!this.ac || !this.noise || !this.out) return;
    let g = this.beds[name];
    if (!g) {
      if (level <= 0) return;
      const s = this.ac.createBufferSource();
      (g = this.beds[name] = this.ac.createGain()), (g.gain.value = 0);
      (s.buffer = this.noise), (s.loop = true), make(s, g), g.connect(this.out), s.start();
    }
    g.gain.setTargetAtTime(this.on ? level : 0, this.ac.currentTime, 0.6);
  }
  /** 비와 바람의 세기 (0..1). 장마다 불러도 된다. */
  weather(rain: number, wind: number): void {
    if (!this.ac || this.ac.state !== "running") return;
    this.bed("rain", (s, g) => {
      const f = this.ac!.createBiquadFilter(), h = this.ac!.createBiquadFilter();
      (f.type = "lowpass"), (f.frequency.value = 5200), (h.type = "highpass"), (h.frequency.value = 900);
      s.connect(f).connect(h).connect(g);
    }, rain * 0.11);
    this.bed("wind", (s, g) => {
      const f = this.ac!.createBiquadFilter(), o = this.ac!.createOscillator(), k = this.ac!.createGain();
      (f.type = "bandpass"), (f.frequency.value = 420), (f.Q.value = 1.6), (s.playbackRate.value = 0.7);
      (o.frequency.value = 0.13), (k.gain.value = 210), o.connect(k).connect(f.frequency), o.start();
      s.connect(f).connect(g);
    }, wind * 0.34);
  }
  /** 천둥: 가까우면 찢어지고 멀면 낮게 구른다. */
  thunder(near: number): void {
    const was = this.near;
    this.near = 1;
    if (near > 0.5) this.air(0.18, 6200, 900, 0.9 * near, 0.6);
    this.tone(1.1, 74, 27, 0.35 + 0.5 * near);
    for (const [w, k] of [[0.05, 1], [0.32, 0.7], [0.7, 0.5], [1.2, 0.3]]) this.air(0.9, 240, 60, (0.35 + 0.5 * near) * k, 0.5, w + (1 - near) * 0.6);
    this.near = was;
  }
  /** 얼음에 금이 간다. 깨지면 물이 튄다. */
  creak(broke: boolean): void {
    this.air(0.05, 5200, 2200, 0.35, 4), this.air(0.08, 3600, 1400, 0.3, 5, 0.07), this.tone(0.16, 620, 180, 0.18, "triangle");
    if (broke) this.smash(true), this.splash();
  }
}
