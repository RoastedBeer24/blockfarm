// 보관 상자: 가방의 물건을 넣고 꺼낸다. 든 것은 몸(Body.store)이 갖고, 옮기는 것은 입력(Input.trade)으로만 한다. World에 붙는 함수들이다.
import { type Bag, type Item, ITEM } from "./items";
import { bitMass } from "./hoist";
import { type Body, type Input, KINDS, type Player } from "./types";
import { WOODS } from "./woods";
import type { World } from "./world";

/** 상자의 칸 수와, 연장을 뺀 가방의 칸 수. 한 칸에 한 가지가 몇 개든 들어간다. */
export const STORE = 48, ROOM = 66;
/** 열어 두고 물러설 수 있는 거리. */
export const REACH = 3;
const kinds = (b: Partial<Bag>): Item[] => (Object.keys(b) as Item[]).filter((k) => (b[k] ?? 0) > 0);
/** 상자에 든 것의 가짓수. */
export const held = (b: Body): number => kinds(b.store ?? {}).length;

export const chest = {
  /** 열어 쓸 수 있는 상자인가. */
  opens(this: World, p: Player, b: Body | undefined | null): boolean {
    return b?.kind === "chest" && b.gone <= 0 && !b.by && b.state.burn <= 0 && Math.abs(b.y - p.y) < 1.4 && Math.hypot(b.x - p.x, b.z - p.z) < REACH;
  },
  /** 하나를, all이면 있는 대로 모두 옮긴다. 쓰던 것(남은 튼튼함과 땔감)도 따라간다. 칸이 없으면 옮기지 않는다. */
  shift(this: World, p: Player, b: Body, k: Item, into: boolean, all: boolean): boolean {
    const store = (b.store ??= {}), worn = (b.worn ??= {}), [from, to, old, next] = into ? [p.bag, store, p.worn, worn] : [store, p.bag, worn, p.worn];
    const have = from[k] ?? 0, n = all ? have : Math.min(1, have);
    if (!(k in ITEM) || n < 1) return false;
    if (!(to[k]! > 0) && kinds(to).length >= (into ? STORE : ROOM)) return false;
    (from[k] = have - n), (to[k] = (to[k] ?? 0) + n);
    const moved = old[k]?.splice(-n) ?? [];
    if (moved.length) (next[k] ??= []).push(...moved);
    if (!into && !store[k]) delete store[k];
    return true;
  },
  /** 상자의 무게: 든 것이 많을수록 무겁다. 가득 채워도 꼼짝 못 하게 되지는 않는다. */
  weighChest(this: World, b: Body): void {
    const load = kinds(b.store ?? {}).reduce((a, k) => a + b.store![k]! * bitMass(k) * 0.2, 0);
    b.mass = KINDS.chest.mass * WOODS[b.wood ?? "oak"].mass + Math.min(60, load);
  },
  /** 상자를 쓰는 입력 하나. put은 넣고, take는 꺼내고, same은 상자에 있는 것과 같은 것을 모두 넣고, empty는 모두 꺼낸다. */
  chestTrade(this: World, p: Player, t: NonNullable<Input["trade"]>): void {
    const b = this.bodies[t.box!];
    if (!this.opens(p, b)) return;
    let ok = true;
    if (t.put) ok = this.shift(p, b, t.put, true, !!t.all);
    if (t.take) ok = this.shift(p, b, t.take, false, !!t.all);
    if (t.same) for (const k of kinds(b.store ?? {})) if (p.bag[k] > 0) this.shift(p, b, k, true, true);
    if (t.empty) for (const k of kinds(b.store ?? {})) ok = this.shift(p, b, k, false, true) && ok;
    this.weighChest(b);
    if (!ok && ((t.put && p.bag[t.put] > 0) || t.take || t.empty)) this.events.push({ type: "lack", who: p.id, need: t.put ? "상자에 빈 칸이 없다" : "가방에 빈 칸이 없다" });
  },
  /** 부서지거나 탄 상자에서 든 것이 쏟아진다. 잃는 것은 없다. 같은 것은 한 묶음이다. */
  unload(this: World, b: Body): void {
    const all = kinds(b.store ?? {});
    all.forEach((k, i) => {
      const old = b.worn?.[k] ?? [], n = b.store![k]! - old.length, a = i * 2.4, v = 1 + 1.6 * Math.sqrt(i / 12);
      const at = { kind: k, x: b.x, y: b.y + 0.4, z: b.z, vx: Math.cos(a) * v, vy: 4.4, vz: Math.sin(a) * v, t: 0 };
      if (n > 0) this.loot.push({ ...at, id: ++this.drops, ...(n > 1 && { n }) });
      for (const o of old) this.loot.push({ ...at, id: ++this.drops, old: o });
    });
    (b.store = {}), (b.worn = {}), this.weighChest(b);
  },
};
