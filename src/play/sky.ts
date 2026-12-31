// 하루의 빛: 시각마다 정해 둔 빛깔 사이를 부드럽게 옮겨 간다.
import * as THREE from "three";
import { SUN } from "../render/models";

/** 시각(시), 해나 달의 빛깔과 세기, 하늘빛, 땅에서 되비치는 빛, 그 세기, 배경. */
type Key = [number, string, number, string, string, number, string];
const KEYS: Key[] = [
  [6, "#ffd0b0", 1.6, "#ffe9e0", "#aea2d4", 1.8, "#f3cdbd"],
  [7.5, "#ffe8c4", 2.05, "#fff0e2", "#a9a4d8", 1.95, "#bfe0ea"],
  [10, "#fff0d2", 2.2, "#fff4e6", "#a9a4d8", 2.1, "#a9dcee"],
  [15, "#fff0d2", 2.2, "#fff4e6", "#a9a4d8", 2.1, "#a9dcee"],
  [17.5, "#ffd592", 2.05, "#ffe9c8", "#b09ad0", 1.9, "#f0d3a4"],
  [19, "#ff9a5e", 1.45, "#ffc9a8", "#9a84c8", 1.6, "#ec9a78"],
  [20, "#c07ab0", 0.85, "#c6a2d6", "#7a6cb8", 1.35, "#8a68a4"],
  [21.5, "#8fa8ff", 0.62, "#8894dc", "#5c5aa4", 1.2, "#2f3568"],
  [26, "#8098f0", 0.5, "#7480c8", "#504e96", 1.08, "#232850"],
];
/** 해가 지고 달로 바뀌는 때. 앞뒤로 빛이 잠깐 사그라들어 그림자가 껑충 뛰는 것이 보이지 않는다. */
const DUSK = 20.2, FADE = 0.6;
/** 한 번에 옮기는 각도. 이보다 잘게 옮기면 그림자 가장자리가 늘 스멀거리고, 크면 툭툭 끊겨 보인다. */
const NOTCH = Math.PI / 720;
/** 그 시각에 해나 달이 있는 쪽. 해는 동쪽(+x)에서 떠 남쪽(+z, 카메라 쪽) 하늘을 돌아 서쪽(-x)으로 진다. */
export function sunAt(h: number, out: THREE.Vector3): THREE.Vector3 {
  const day = h < DUSK, k = day ? (h - 6) / (DUSK - 6) : (h - DUSK) / (26 - DUSK), notch = (v: number) => Math.round(v / NOTCH) * NOTCH;
  const round = notch(day ? Math.PI * (0.02 + 0.96 * k) : Math.PI * (0.2 + 0.45 * k)), tall = notch((day ? 24 + 40 * Math.sin(Math.PI * k) : 38 + 16 * Math.sin(Math.PI * k)) * (Math.PI / 180));
  return out.set(Math.cos(round) * Math.cos(tall), Math.sin(tall), Math.sin(round) * Math.cos(tall));
}
const A = new THREE.Color(), B = new THREE.Color();
export class Sky {
  /** 빛을 셈하지 않는 재질(물 따위)에 곱할 빛깔. */
  readonly tint = { value: new THREE.Color("#ffffff") };
  /** 어두운 정도 (0..1). 등불이 이만큼 밝아진다. */
  night = 0;
  constructor(private scene: THREE.Scene, private sun: THREE.DirectionalLight, private hemi: THREE.HemisphereLight) {}
  /** 바깥의 하늘빛. 방 안에서도 창과 시계는 이 빛깔이다. */
  readonly out = new THREE.Color();
  /** 집 안의 빛: 비스듬한 위에서 고르게 들고, 밤에는 등불 빛깔이 된다. 바깥은 어둡다. set 다음에 부른다. */
  indoors(): void {
    const n = this.night, mix = (c: THREE.Color, a: string, b: string) => c.copy(A.set(a)).lerp(B.set(b), n);
    SUN.set(0.34, 0.86, 0.38).normalize();
    mix(this.sun.color, "#fff1da", "#ffbe7c"), mix(this.hemi.color, "#fff6ea", "#ffd3a0"), mix(this.hemi.groundColor, "#b7a7b4", "#7f6484");
    (this.sun.intensity = 1.75 - 1.15 * n), (this.hemi.intensity = 2.05 - 0.75 * n);
    (this.scene.background as THREE.Color).set("#1c1722"), Object.assign(this.scene.fog as THREE.Fog, { near: 48, far: 78 }), (this.scene.fog as THREE.Fog).color.set("#1c1722");
    this.tint.value.copy(this.sun.color).multiplyScalar(this.sun.intensity).add(A.copy(this.hemi.color).multiplyScalar(this.hemi.intensity)).multiplyScalar(1 / 4.3);
  }
  /** minutes는 자정부터 잰 분. 새벽 1시는 1500이다. */
  /** late는 해가 늦게 지는 시간(여름은 +, 겨울은 -), cloud는 흐린 정도, flash는 번개의 번쩍임, white는 눈보라, see는 밤눈(0..1). */
  set(minutes: number, late = 0, cloud = 0, flash = 0, white = 0, see = 0): void {
    const real = Math.max(6, Math.min(26, minutes / 60)), dusk = 20 + late;
    // 오후부터 해 질 녘까지를 늘이거나 줄이고, 밤은 남은 만큼에 맞춘다
    const h = !late || real < 14 ? real : real < dusk ? 14 + ((real - 14) * 6) / (dusk - 14) : 20 + ((real - dusk) * 6) / (26 - dusk);
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], q = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))), k = q * q * (3 - 2 * q);
    const mix = (n: 1 | 3 | 4 | 6, out: THREE.Color) => out.copy(A.set(a[n])).lerp(B.set(b[n]), k);
    mix(1, this.sun.color), mix(3, this.hemi.color), mix(4, this.hemi.groundColor);
    this.sun.intensity = a[2] + (b[2] - a[2]) * k;
    this.hemi.intensity = a[5] + (b[5] - a[5]) * k;
    sunAt(h, SUN);
    // 낮게 뜬 해는 땅을 비스듬히 비춰 어두워진다. 아침저녁이 너무 어둡지 않게 조금 메운다
    const low = (0.87 / SUN.y) ** 0.4;
    this.sun.intensity *= low;
    // 바뀌는 동안 사그라든 만큼은 하늘빛이 조금 메운다
    const dip = Math.min(1, Math.abs(h - DUSK) / FADE);
    this.hemi.intensity += this.sun.intensity * (1 - dip) * 0.4;
    this.sun.intensity *= dip;
    mix(6, this.scene.background as THREE.Color);
    // 흐리면 해가 약해지고 하늘이 잿빛이 된다. 번개가 치면 잠깐 하얗게 밝아진다
    if (cloud > 0 || flash > 0) {
      this.sun.intensity *= 1 - 0.62 * cloud, (this.hemi.intensity *= 1 - 0.2 * cloud);
      this.sun.color.lerp(A.set("#c9d6e6"), cloud * 0.7), this.hemi.color.lerp(A.set("#c3cede"), cloud * 0.6);
      const bg = this.scene.background as THREE.Color, dim = 0.35 + 0.65 * Math.min(1, this.hemi.intensity / 1.8);
      bg.lerp(A.set("#8d9bab").multiplyScalar(dim), cloud * 0.8).lerp(A.set("#dfe8f2").multiplyScalar(dim), white * 0.7);
      this.hemi.intensity += flash * 2.6;
    }
    const fog = this.scene.fog as THREE.Fog;
    (fog.near = 48 - white * 36), (fog.far = 78 - white * 44);
    (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);
    this.out.copy(this.scene.background as THREE.Color);
    this.night = Math.max(0, Math.min(1, (h - 18.6) / 2.2));
    // 밤눈이 있으면 어두울수록 하늘빛이 밝아지고 푸른 기가 옅어진다
    if (see > 0) (this.hemi.intensity += see * this.night * 1.15), this.hemi.color.lerp(A.set("#e4e2f6"), see * this.night * 0.7), this.hemi.groundColor.lerp(A.set("#a9a4d8"), see * this.night * 0.6);
    // 가장 밝을 때를 1로 본다
    this.tint.value.copy(this.sun.color).multiplyScalar(this.sun.intensity).add(A.copy(this.hemi.color).multiplyScalar(this.hemi.intensity)).multiplyScalar(1 / 4.3);
  }
}
