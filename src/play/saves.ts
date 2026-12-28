// 저장 칸 셋. 이 브라우저에 둔다. 8판의 저장(칸이 하나뿐이던 것)은 첫 칸으로 옮겨 온다.
import { type Look, PRESETS } from "../looks";
import type { Save } from "../sim/world";
import type { Thing } from "./bag";
import { store } from "./options";

export interface Kept { w: Save; slots: (Thing | null)[]; look: Look; name: string; at: number; /** 저절로 저장한 것이면 하던 칸. */ from?: number }
export const SLOTS_N = 3;
/** 저절로 저장하는 칸. 손으로 저장한 칸은 건드리지 않는다. */
export const AUTO = 3;
const key = (i: number) => (i === AUTO ? "blockfarm-auto" : `blockfarm-slot-${i + 1}`), OLD = "blockfarm-save-2", MOVED = "blockfarm-moved";
export const copyLook = (l: Look): Look => ({ parts: { ...l.parts }, colors: { ...l.colors } });
export function peek(i: number): Kept | null {
  try {
    const q = JSON.parse(store.get(key(i)) ?? "null");
    if (q?.w?.v !== 2 && q?.w?.v !== 3) return null;
    // 나중에 늘어난 부품과 색은 기본으로 채운다
    const base = PRESETS[0].look;
    return { ...q, name: q.name || "이름 없음", look: { parts: { ...base.parts, ...q.look?.parts }, colors: { ...base.colors, ...q.look?.colors } } };
  } catch {
    return null;
  }
}
export const keep = (i: number, q: Kept): void => store.set(key(i), JSON.stringify(q));
export const erase = (i: number): void => store.drop(key(i));
/** 가장 나중에 저장한 칸. 없으면 -1. */
export function latest(): number {
  let best = -1, t = -1;
  for (let i = 0; i <= AUTO; i++) {
    const q = peek(i);
    if (q && q.at > t) (t = q.at), (best = i);
  }
  return best;
}
export const empty = (): number => Array.from({ length: SLOTS_N }, (_, i) => i).find((i) => !store.get(key(i))) ?? -1;
export function adopt(): void {
  if (store.get(MOVED)) return;
  try {
    const q = JSON.parse(store.get(OLD) ?? "null");
    if (q?.w?.v === 2 && !store.get(key(0))) keep(0, { w: q.w, slots: q.slots, look: copyLook((PRESETS[q.look] ?? PRESETS[0]).look), name: "농부", at: 1 });
  } catch {
    /* 읽지 못하면 그대로 둔다 */
  }
  store.set(MOVED, "1");
}
