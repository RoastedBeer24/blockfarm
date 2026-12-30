// 꾸미기의 작은 사진: 지금 차림에 부품 하나만 바꿔 입혀 찍는다. 이름만 보고 하나씩 넘기지 않고 한눈에 고르게 한다.
// 한 번에 다 찍으면 화면이 멈추므로 한 장씩 틈틈이 찍고, 고르는 것이 바뀌면 남은 것은 버린다.
import * as THREE from "three";
import { hidden, type Look, partsOf, type SlotDef } from "../looks";
import { Actor } from "../render/actor";

export type Near = SlotDef["near"] | "hat" | "kin";
/** 어디를 어떤 크기로 볼지: [가운데 높이, 반 높이, 돌린 각도]. */
const VIEW: Record<Near, [number, number, number]> = { face: [1.44, 0.36, 0.12], head: [1.5, 0.6, 0.45], hat: [1.75, 0.8, 0.45], kin: [1.56, 0.66, 0.4], back: [1.24, 0.82, 2.5], tail: [0.62, 0.74, 2.35], waist: [0.62, 0.5, 0.4], chest: [0.9, 0.52, 0.4], legs: [0.45, 0.46, 0.4], feet: [0.17, 0.3, 0.6], all: [1, 1.12, 0.4] };
const SIZE = 132;
export interface Shot { key: string; look: Look; near: Near; done: (url: string) => void }

export class Booth {
  private scene = new THREE.Scene();
  private eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  private actor = new Actor();
  private target = new THREE.WebGLRenderTarget(SIZE, SIZE, { stencilBuffer: true, samples: 4 });
  private data = new Uint8Array(SIZE * SIZE * 4);
  private canvas = document.createElement("canvas");
  private kept = new Map<string, string>();
  private queue: Shot[] = [];
  private busy = false;
  private curve = Uint8ClampedArray.from({ length: 256 }, (_, i) => { const v = i / 255; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); });
  constructor() {
    const sun = new THREE.DirectionalLight("#fff0d2", 2.2);
    sun.position.set(-2, 4, 5);
    this.scene.add(new THREE.HemisphereLight("#fff4e6", "#a9a4d8", 2.2), sun, this.actor.group);
    this.canvas.width = this.canvas.height = SIZE;
  }
  /** 찍을 것을 새로 받는다. 찍어 둔 것은 바로 돌려준다. */
  ask(list: Shot[]): void {
    this.queue = list.filter((s) => {
      const had = this.kept.get(s.key);
      if (had) s.done(had);
      return !had;
    });
  }
  stop(): void {
    this.queue = [];
  }
  /** 화면을 그릴 때마다 부른다. 한 장을 찍는다. */
  step(renderer: THREE.WebGLRenderer): void {
    const s = this.busy ? undefined : this.queue.shift();
    if (!s) return;
    this.busy = true;
    void this.actor.like(s.look).wear(partsOf(s.look), s.look.colors, hidden(s.look)).then(() => {
      const [y, r, yaw] = VIEW[s.near], url = this.take(renderer, y, r, yaw);
      if (this.kept.size > 400) this.kept.clear();
      this.kept.set(s.key, url);
      s.done(url);
    }).finally(() => (this.busy = false));
  }
  private take(renderer: THREE.WebGLRenderer, y: number, r: number, yaw: number): string {
    this.actor.pose();
    this.actor.group.rotation.y = Math.PI - yaw;
    Object.assign(this.eye, { left: -r, right: r, top: r, bottom: -r });
    this.eye.position.set(0, y + 1, 6), this.eye.lookAt(0, y, 0), this.eye.updateProjectionMatrix();
    const target = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(this.scene, this.eye);
    renderer.readRenderTargetPixels(this.target, 0, 0, SIZE, SIZE, this.data);
    renderer.setRenderTarget(target);
    renderer.setClearColor(color, alpha);
    const g = this.canvas.getContext("2d")!, im = g.createImageData(SIZE, SIZE);
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const a = ((SIZE - 1 - j) * SIZE + i) * 4, b = (j * SIZE + i) * 4, w = this.data[a + 3];
      // 가장자리는 투명한 만큼 어두워져 있으므로 되돌린다
      for (let k = 0; k < 3; k++) im.data[b + k] = w ? this.curve[Math.min(255, Math.round((this.data[a + k] / w) * 255))] : 0;
      im.data[b + 3] = w;
    }
    g.putImageData(im, 0, 0);
    return this.canvas.toDataURL();
  }
}
