// 저장 칸 셋. 이 브라우저에 둔다. 8판의 저장(칸이 하나뿐이던 것)은 첫 칸으로 옮겨 온다.
import { type Look, PRESETS, upgrade } from "../looks";
import type { Save } from "../sim/world";
import { ITEM } from "../sim/items";
import { type Thing, WIELD } from "./bag";
import { store } from "./options";

export interface Kept { w: Save; slots: (Thing | null)[]; look: Look; name: string; at: number; /** 저절로 저장한 것이면 하던 칸. */ from?: number; /** 처음 안내에서 해 본 것과 우편함을 읽은 날. 없는 옛 저장은 안내를 마친 것으로 친다. */ guide?: number; mail?: number }
export const SLOTS_N = 3;
/** 저절로 저장하는 칸. 손으로 저장한 칸은 건드리지 않는다. */
export const AUTO = 3;
const key = (i: number) => (i === AUTO ? "blockfarm-auto" : `blockfarm-slot-${i + 1}`), OLD = "blockfarm-save-2", MOVED = "blockfarm-moved";
export const copyLook = (l: Look): Look => ({ parts: { ...l.parts }, colors: { ...l.colors }, size: l.size, build: l.build, pose: l.pose, sex: l.sex });
/** 덜 적히거나 망가진 저장: 없는 것은 처음 값으로 채워, 남은 것만이라도 이어 하게 한다. */
const num = (v: unknown, or: number): number => (typeof v === "number" && Number.isFinite(v) ? v : or), list = <T>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
const mend = (w: Save): Save => ({ ...w, day: num(w.day, 1), money: num(w.money, 0), can: num(w.can, 0), bag: w.bag ?? {}, fixed: list(w.fixed), plots: list(w.plots) }) as Save;
const mendSlots = (l: unknown): (Thing | null)[] => list(l as unknown[]).map((k) => (typeof k === "string" && (k === "can" || k in ITEM || k in WIELD) ? (k as Thing) : null));
export function peek(i: number): Kept | null {
  try {
    const q = JSON.parse(store.get(key(i)) ?? "null");
    if (q?.w?.v !== 2 && q?.w?.v !== 3) return null;
    return { ...q, w: mend(q.w), slots: mendSlots(q.slots), name: typeof q.name !== "string" || !q.name || q.name === "이름 없음" ? PRESETS[0].name : q.name.slice(0, 10), look: q.look?.parts && q.look.colors ? upgrade(q.look) : copyLook(PRESETS[0].look) };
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
/** 내 차림: 마음에 든 모습을 담아 두는 칸. 저장 칸과 상관없이 이 브라우저에 하나로 둔다. */
export const OUTFITS = 12;
const WARDROBE = "blockfarm-outfits";
export function outfits(): Look[] {
  try {
    const l = JSON.parse(store.get(WARDROBE) ?? "[]");
    return Array.isArray(l) ? l.filter((q) => q?.parts && q.colors).slice(0, OUTFITS).map(upgrade) : [];
  } catch {
    return [];
  }
}
export const keepOutfits = (l: Look[]): void => store.set(WARDROBE, JSON.stringify(l));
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
