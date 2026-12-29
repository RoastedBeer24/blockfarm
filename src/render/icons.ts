// 아이콘을 3D 모델에서 찍는다. 바닥에 떨어진 것, 손에 든 것, 가방의 그림이 모두 같은 모델이다.
// 네 배로 그려 줄이므로 가장자리가 매끈하다. 결과는 그림 주소라 화면 틀(CSS)에서 그대로 쓴다.
import * as THREE from "three";
import { Actor } from "./actor";

/** 보는 각도: 물건은 비스듬히 위에서, 긴 연장은 옆에서 보며 대각선으로 눕힌다. */
/** on은 앞에 작게 겹쳐 놓는 것 (씨앗 주머니 앞의 수확물). */
export interface Pose { model: string; on?: string; long?: boolean; yaw?: number; pitch?: number }
/** 하나는 남겨 두어 다음에 찍을 때 셰이더를 도로 쓴다. */
let keep: Actor | null = null;
export async function shoot(renderer: THREE.WebGLRenderer, list: Record<string, Pose>, OUT = 96): Promise<Record<string, string>> {
  const BIG = OUT * 3;
  const scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), sun = new THREE.DirectionalLight("#fff0d2", 2.3);
  sun.position.set(-3, 5, 5);
  scene.add(new THREE.HemisphereLight("#fff8ee", "#b4aedd", 2.3), sun);
  const target = new THREE.WebGLRenderTarget(BIG, BIG, { stencilBuffer: true, samples: 4 }), data = new Uint8Array(BIG * BIG * 4), out: Record<string, string> = {};
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!, linear = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; });
  canvas.width = canvas.height = OUT;
  const actors = await Promise.all(Object.entries(list).map(async ([name, pose]) => {
    const a = new Actor();
    await a.wear([pose.model]);
    if (pose.on) {
      const b = new Actor();
      await b.wear([pose.on]);
      b.group.updateMatrixWorld(true);
      const q = new THREE.Box3().setFromObject(b.group), s = q.getSize(new THREE.Vector3()), k = 0.3 / Math.max(s.x, s.y * 0.92, s.z * 0.8), c = q.getCenter(new THREE.Vector3());
      // 주머니 앞에 바닥을 맞춰 가운데보다 조금 오른쪽에 둔다
      b.group.scale.setScalar(k), b.group.position.set(0.05 - c.x * k, -0.01 - q.min.y * k, 0.24 - c.z * k), a.group.add(b.group);
    }
    return [name, pose, a] as const;
  }));
  const was = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
  renderer.setClearColor(0, 0);
  for (const [name, pose, a] of actors) {
    scene.add(a.group);
    // 도형의 크기에 화면을 맞춘다
    const box = new THREE.Box3(), v = new THREE.Vector3(), yaw = pose.yaw ?? (pose.long ? Math.PI / 2 : 0.55), pitch = pose.pitch ?? (pose.long ? 0 : 0.5);
    eye.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(20);
    eye.up.set(0, 1, 0);
    eye.lookAt(0, 0, 0);
    // 긴 것은 자루가 왼쪽 아래, 날이 오른쪽 위로 가게 돌린다
    if (pose.long) eye.rotateZ(-Math.PI / 4);
    eye.updateMatrixWorld(true);
    const see = eye.matrixWorldInverse;
    a.group.updateMatrixWorld(true);
    a.group.traverse((o) => {
      const p = ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.attributes.position;
      if (p) for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(see));
    });
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = (Math.max(s.x, s.y) / 2) * 1.06;
    Object.assign(eye, { left: c.x - r, right: c.x + r, top: c.y + r, bottom: c.y - r });
    eye.updateProjectionMatrix();
    // 읽고 나면 그리던 판이 풀리므로 매번 다시 잡는다
    renderer.setRenderTarget(null);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.readRenderTargetPixels(target, 0, 0, BIG, BIG, data);
    scene.remove(a.group);
    const im = g.createImageData(OUT, OUT);
    for (let y = 0; y < OUT; y++) for (let x = 0; x < OUT; x++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const k = ((BIG - 1 - (y * 3 + j)) * BIG + x * 3 + i) * 4, w = data[k + 3];
        (R += data[k]), (G += data[k + 1]), (B += data[k + 2]), (A += w);
      }
      const k = (y * OUT + x) * 4;
      if (A) for (const [n, q] of [[0, R], [1, G], [2, B]] as const) im.data[k + n] = 255 * linear[Math.min(255, Math.round((q / A) * 255))];
      im.data[k + 3] = A / 9;
    }
    g.putImageData(im, 0, 0);
    out[name] = canvas.toDataURL();
  }
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.color, was.alpha);
  target.dispose();
  // 다 찍은 뒤에 함께 치운다. 하나씩 치우면 셰이더가 매번 새로 만들어진다
  keep ??= actors[0]?.[2] ?? null;
  for (const [, , a] of actors) a !== keep && a.dispose();
  return out;
}
