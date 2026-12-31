// 농장 밖의 바깥 지역들. 농장과 같은 세상의 먼 좌표에 하나씩 놓인다. 새 지역은 지도(MapDef) 하나를 쓰고 여기에 한 줄 더한다.
// 번호(id)는 화면이 지역을 가리키는 이름이다: 농장 -1, 바깥 지역 -2부터, 방은 0부터 (rooms.ts).
import type { MapDef } from "./maps";
import { RANCH, RANCH_AT, RANCH_FOLKS, RANCH_HOUSES } from "./ranch";
import { AT, type Folk, FOLKS, type House, HOUSES, VILLAGE } from "./village";

export interface LandDef { id: number; name: string; at: [number, number]; map: MapDef; folks: Folk[]; houses: House[] }
export const LANDS: LandDef[] = [
  { id: -2, name: "마을", at: AT, map: VILLAGE, folks: FOLKS, houses: HOUSES },
  { id: -3, name: "목장", at: RANCH_AT, map: RANCH, folks: RANCH_FOLKS, houses: RANCH_HOUSES },
];
/** 지역의 땅은 지도보다 이만큼 더 넓게 친다. 담 밖으로 나간 것도 그 지역의 것이다. */
const M = 16;
/** 그 자리의 바깥 지역. 농장이나 방이면 없다. */
export const landAt = (x: number): LandDef | undefined => LANDS.find((q) => x > q.at[0] - M && x < q.at[0] + q.map.w + M);
export const landOf = (id: number): LandDef | undefined => LANDS.find((q) => q.id === id);
