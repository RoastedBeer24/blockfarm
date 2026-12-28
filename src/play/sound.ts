// 효과음. 파일 없이 그 자리에서 만든다. 처음 누르기 전에는 브라우저가 소리를 막는다.
export class Sound {
  private ac: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private out: GainNode | null = null;
  on = true;
  wake(): void {
    try {
      if (!this.ac) {
        this.ac = new AudioContext();
        this.out = this.ac.createGain();
        this.out.gain.value = 0.5;
        this.out.connect(this.ac.destination);
        this.noise = this.ac.createBuffer(1, this.ac.sampleRate, this.ac.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      void this.ac.resume();
    } catch {
      this.on = false;
    }
  }
  /** 바람 소리: 걸러 낸 잡음이 높이를 옮겨 간다. */
  private air(len: number, from: number, to: number, gain: number, q = 1.2, wait = 0): void {
    if (!this.on || !this.ac || !this.noise || !this.out || this.ac.state !== "running") return;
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
  swing(thrust: boolean): void {
    thrust ? this.air(0.16, 1400, 4200, 0.5, 2) : this.air(0.2, 900, 2600, 0.45, 1.4);
  }
  hit(thrust: boolean): void {
    this.tone(0.12, thrust ? 190 : 150, 55, 0.75);
    this.air(0.1, 2600, 700, 0.55, 0.8);
    if (thrust) this.air(0.09, 5200, 2400, 0.3, 3, 0.01);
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
  splash(): void {
    this.air(0.4, 1500, 380, 0.7, 0.7);
  }
  crackle(k: number): void {
    this.air(0.03, 2400 + k * 2200, 1400, 0.1, 3);
  }
  spent(): void {
    this.air(0.4, 700, 300, 0.25, 2.4);
  }
}
