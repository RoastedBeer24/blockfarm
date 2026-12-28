// 블록형 3D 모델을 코드로 적는 형식. 이 정의를 `npm run model`이 Blockbench에 넣어
// 편집용 .bbmodel과 게임용 .gltf로 뽑는다 (tools/model.ts).
// 단위는 Blockbench 단위이고, 1단위 = 텍스처 2픽셀(density 2) = 게임의 1/16칸이다.
// 모델은 Blockbench의 약속대로 -Z(북쪽)를 본다. 그러므로 모델의 오른손은 +X 쪽이다.

export type V3 = [number, number, number];
export type RGBA = [number, number, number, number];

/** 뼈. 움직임의 축이 되는 점(pivot)을 가진다. */
export interface BoneDef {
  name: string;
  parent?: string;
  pivot: V3;
  /** 기본 자세에서 이미 돌아가 있는 각도(도). 딸린 블록이 모두 함께 돈다. */
  rot?: V3;
}

/** 칠할 점 하나. 면 위의 텍스처 픽셀 한 칸의 가운데다. */
export interface Texel {
  /** 뼈 안에서의 자리. 블록이 돌아가 있으면 돌린 뒤의 자리다 (뼈의 회전은 넣지 않는다). */
  x: number;
  y: number;
  z: number;
  /** 그 면이 보는 방향. */
  nx: number;
  ny: number;
  nz: number;
  /** 그 블록 안에서의 자리 (0..1). */
  fx: number;
  fy: number;
  fz: number;
  box: BoxDef;
}

/** 블록 하나. 색은 면의 픽셀마다 paint가 정한다. */
export interface BoxDef {
  name: string;
  bone: string;
  from: V3;
  to: V3;
  /** 면마다 바깥으로 밀어낸 양 (settle.ts가 정한다. 손으로 적지 않는다). 색칠은 밀기 전의 자리로 한다. */
  grow?: { lo: V3; hi: V3 };
  /** 블록만 따로 돌리는 각도(도)와 그 축이 지나는 점. 한 축만 돌린다. pivot이 없으면 블록의 가운데. */
  rot?: V3;
  pivot?: V3;
  paint: (t: Texel) => RGBA;
}

/** 키프레임: [시간(초), x, y, z]. 회전은 도, 이동은 Blockbench 단위. */
export type Key = [number, number, number, number];

export interface AnimDef {
  name: string;
  length: number;
  loop: "loop" | "once" | "hold";
  /** 뼈 이름 → 그 뼈의 회전, 이동, 크기(1이 본디 크기). */
  tracks: Record<string, { rot?: Key[]; pos?: Key[]; scale?: Key[] }>;
}

export interface ModelDef {
  name: string;
  bones: BoneDef[];
  boxes: BoxDef[];
  anims: AnimDef[];
  /** 블록 1단위에 넣는 텍스처 픽셀 수. 없으면 1. */
  density?: number;
}
