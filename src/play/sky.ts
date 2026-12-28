// 하루의 빛: 시각마다 정해 둔 빛깔 사이를 부드럽게 옮겨 간다.
import * as THREE from "three";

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
const A = new THREE.Color(), B = new THREE.Color();
export class Sky {
  /** 빛을 셈하지 않는 재질(물 따위)에 곱할 빛깔. */
  readonly tint = { value: new THREE.Color("#ffffff") };
  /** 어두운 정도 (0..1). 등불이 이만큼 밝아진다. */
  night = 0;
  constructor(private scene: THREE.Scene, private sun: THREE.DirectionalLight, private hemi: THREE.HemisphereLight) {}
  /** minutes는 자정부터 잰 분. 새벽 1시는 1500이다. */
  set(minutes: number): void {
    const h = Math.max(6, Math.min(26, minutes / 60));
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], q = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))), k = q * q * (3 - 2 * q);
    const mix = (n: 1 | 3 | 4 | 6, out: THREE.Color) => out.copy(A.set(a[n])).lerp(B.set(b[n]), k);
    mix(1, this.sun.color), mix(3, this.hemi.color), mix(4, this.hemi.groundColor);
    this.sun.intensity = a[2] + (b[2] - a[2]) * k;
    this.hemi.intensity = a[5] + (b[5] - a[5]) * k;
    mix(6, this.scene.background as THREE.Color);
    (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);
    this.night = Math.max(0, Math.min(1, (h - 18.6) / 2.2));
    // 가장 밝을 때를 1로 본다
    this.tint.value.copy(this.sun.color).multiplyScalar(this.sun.intensity).add(A.copy(this.hemi.color).multiplyScalar(this.hemi.intensity)).multiplyScalar(1 / 4.3);
  }
}
