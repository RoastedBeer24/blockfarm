// 장면의 바탕: 그리는 도구, 하늘, 해. 시안 보기와 게임이 함께 쓴다.
import * as THREE from "three";
import { SUN } from "./models";

export function makeStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#a9dcee");
  scene.fog = new THREE.Fog("#a9dcee", 48, 78);
  const hemi = new THREE.HemisphereLight("#fff4e6", "#a9a4d8", 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff0d2", 2.2);
  sun.target.position.set(13, 0, 12);
  sun.position.copy(sun.target.position).addScaledVector(SUN, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
  sun.shadow.normalBias = 0.05;
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);
  // 그림자가 드리우는 범위를 사람을 따라 옮긴다. 그림자 그림의 한 칸 단위로만 옮겨야 가장자리가 지글거리지 않는다
  const TOP = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), up = new THREE.Vector3(), p = new THREE.Vector3(), step = 38 / 2048;
  const follow = (x: number, z: number) => {
    // 해가 옮겨 가면 재는 축도 따라 돈다
    right.crossVectors(TOP, SUN).normalize(), up.crossVectors(SUN, right), p.set(x, 0, z);
    const a = Math.round(p.dot(right) / step) * step, b = Math.round(p.dot(up) / step) * step;
    sun.target.position.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(SUN, p.dot(SUN));
    sun.position.copy(sun.target.position).addScaledVector(SUN, 32);
  };
  return { sun, hemi, follow, renderer, scene, camera: new THREE.PerspectiveCamera(26, 1, 2, 160) };
}
