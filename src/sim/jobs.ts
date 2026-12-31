// 사람이 하는 일의 표. 일 하나가 한 줄이다: 이름, 동작, 걸리는 시간, 결과가 나는 때, 다가설 거리, 그리고 결과.
// 새 일은 여기에 한 줄 더하고, 언제 할 수 있는지는 work.ts의 offers에 적는다. 한 번에 한 일만 하며, 끝나거나 끊기면 남는 것이 없다.
import { perk } from "./calling";
import { maxHealth } from "./growth";
import { maxMana } from "./spells";
import { soak } from "./matter";
import { RECIPES } from "./craft";
import { cooked, CROPS, type Crop, type Item, ITEM, RAW, FUELS, warming } from "./items";
import { FLAME_EDGE } from "./stuff";
import { type Body, type Deed, type Grip, nameOf, type Player } from "./types";
import { isTile } from "./tiles";
import { ROTS } from "./manure";
import type { World } from "./world";

export interface Job { /** 칸에 맞춰 놓는 끝 칸. */ to?: [number, number] | null;  deed: Deed; target: number; /** 일하는 자리. */ x: number; z: number; done: boolean; /** 옮겨 서지 않고 선 자리에서 한다. */ still?: boolean; /** 이 일만 따로 정한 설 자리. */ near?: number; /** 쓰는 물건. */ item?: Item; /** 놓을 물건을 돌린 각도. */ turn?: number; /** 만드는 것의 차례(RECIPES)와, 이어서 더 만들 횟수. */ recipe?: number; more?: number; /** 만드는 데 걸리는 시간의 몫 (지능). */ pace?: number; /** 잠깐 꺼낸 연장 대신 들고 있던 것. */ back?: number}
export interface JobDef {
  name: string;
  clip?: string; time?: number; at?: number;
  /** 대상에서 이만큼 떨어져 선다. */
  near?: number;
  /** 이 일을 하는 동안 드는 연장 (TOOLS의 차례). */
  tool?: number;
  /** 끝날 때까지 그 연장을 휘두른다. */
  chore?: number;
  /** 이것을 들고 있을 때만 할 수 있다: 연장의 차례(TOOLS), 물뿌리개, 날이 있는 연장 아무것이나. */
  needs?: number | "can" | "blade";
  /** 대상에 불이 있어야 한다. 하는 가운데 꺼지면 그친다. */
  fire?: boolean;
  /** 이 가운데 하나를 골라 쓴다. 화면은 고르는 창을 띄운다. */
  uses?: Item[];
  /** 물건을 든 채로도 할 수 있다. */
  held?: boolean;
  run?: (w: World, p: Player, b: Body | null, j: Job) => void;
}
export const HOE = 4;
export const JOBS: Record<Deed, JobDef> = {
  lift: { name: "들기" }, heat: { name: "날 달구기", needs: "blade" },
  chop: { name: "베기", chore: 1, needs: 1 }, mine: { name: "캐기", chore: 2, needs: 2 }, clear: { name: "베어 내기", chore: 3, needs: 3 },
  harvest: { name: "수확하기", near: 0.62, run: (w, p, b) => w.gather(p, b!) },
  plant: { name: "심기", clip: "sow", time: 0.9, at: 0.5, near: 0.62, run: (w, p, _b, j) => w.sow(p, j.x, j.z, j.item!) },
  water: { name: "물 주기", needs: "can", clip: "water", time: 0.75, at: 0.35, near: 0.72, run: (w, p, _b, j) => w.sprinkle(p, j.x, j.z) },
  till: { name: "밭 갈기", clip: "hoe", time: 0.72, at: 0.34, tool: HOE, run: (w, _p, _b, j) => w.till(j.x, j.z) },
  raze: { name: "밭 없애기", needs: 2, clip: "hoe", time: 0.85, at: 0.4, run: (w, p, _b, j) => (w.plotAt(j.x, j.z) ? w.raze(j.x, j.z) : w.liftFloor(p, j.x, j.z)) },
  craft: { name: "만들기", run: (w, p, _b, j) => w.made(p, j) },
  place: { name: "놓기", clip: "sow", time: 0.62, at: 0.3, run: (w, p, _b, j) => w.place(p, j) },
  rebuild: { name: "돌담 고치기", clip: "sow", time: 1.3, at: 0.9, near: 0.7, run: (w, p, _b, j) => w.mendGap(p, j.x, j.z) },
  stow: { name: "가방에 넣기", clip: "sow", time: 0.62, at: 0.3, near: 0.8, run: (w, p, b) => w.stow(p, b!) },
  uproot: { name: "뽑기", clip: "pull", time: 0.95, at: 0.62, near: 0.72, run: (w, p, b) => b && w.graspable(b) && (isTile(b) ? w.pullTile(p, b) : w.hoistUp(p, w.loosen(b))) },
  lay: { name: "놓기", clip: "sow", time: 0.62, at: 0.3, run: (w, p, _b, j) => w.layTiles(p, j.item!, [j.x, j.z], j.to ?? null, j.turn ?? 0) },
  pump: { name: "펌프질하기", clip: "scoop", time: 0.85, at: 0.45, near: 0.8, run: (w, p, b) => b && b.gone <= 0 && w.pumpUp(p, b) },
  dig: { name: "퇴비 꺼내기", clip: "sow", time: 0.62, at: 0.3, near: 0.85, run: (w, p, b) => b && w.digOut(p, b) },
  rot: { name: "퇴비 재료 넣기", clip: "toss", time: 0.7, at: 0.34, near: 0.95, uses: ROTS, run: (w, p, b, j) => b && w.rotIn(p, b, j.item!) },
  swing: { name: "여닫기", clip: "open", time: 0.4, at: 0.22, near: 0.75, run: (w, p, b) => b && w.swing(p, b) },
  light: { name: "불 붙이기", clip: "coat", time: 0.8, at: 0.5, near: 0.85, run: (w, p, b, j) => void w.events.push({ type: "spark", who: p.id, x: j.x, z: j.z, ok: !w.walls.between(p.x, p.z, j.x, j.z, p.y + 1, 0, b?.r ?? 0.2) && w.strikeFire(j.x, j.z, b) }) },
  snuff: { name: "불 끄기", clip: "toss", time: 0.7, at: 0.36, near: 0.95, run: (w, _p, b) => w.snuff(b!) },
  shake: { name: "흔들기", clip: "shove", time: 0.5, at: 0.19, near: 0.85, run: (w, p, b) => w.shake(b!, -Math.sin(p.yaw), -Math.cos(p.yaw), p.y) },
  fill: { name: "물뿌리개 채우기", needs: "can", clip: "dip", time: 1.05, at: 0.5, near: 1, run: (w, p, b) => w.refill(p, b) },
  draw: { name: "뜨기", clip: "scoop", time: 1.25, at: 0.62, near: 1.02, held: true, run: (w, p) => w.scoopUp(p) },
  wash: { name: "씻기", clip: "wash", time: 1.2, at: 0.45, near: 1, run: (w, p, b) => {
    // 그릇의 물은 씻은 만큼 줄고, 발치로 흐른다
    if (b?.fill && b.fill.kg > 0) { const kg = Math.min(0.6, b.fill.kg); w.fillTo(b, b.fill.kg - kg), w.spill((p.x + b.x) / 2, (p.z + b.z) / 2, kg, "water"); }
    if (soak(p.state, 6)) w.events.push({ type: "change", what: "player", id: p.id, change: "out" });
    if (soak(p.blade, 3)) w.events.push({ type: "change", what: "blade", id: p.id, change: "hiss" });
  } },
  cook: { name: "굽기", clip: "cook", time: 1.9, at: 1.6, near: 0.95, fire: true, uses: RAW, run: (_w, p, _b, j) => p.bag[j.item!] > 0 && (p.bag[j.item!]--, p.bag[cooked(j.item!)]++) },
  stoke: { name: "땔감 넣기", clip: "toss", time: 0.7, at: 0.34, near: 0.95, uses: FUELS, run: (w, p, b, j) => w.stoke(p, b!, j.item!) },
  coat: { name: "날에 기름 바르기", needs: "blade", clip: "coat", time: 1.05, at: 0.7, run: (w, p, b) => {
    if (b?.fill) w.fillTo(b, Math.max(0, b.fill.kg - 0.3));
    p.blade.wet = 0;
    if (p.blade.hot > 0) (p.blade.hot = 0), (p.blade.burn = FLAME_EDGE.keep), w.events.push({ type: "change", what: "blade", id: p.id, change: "ignite" });
    else p.blade.oil = 40;
  } },
  eat: { name: "먹기", clip: "eat", time: 0.85, at: 0.5, run: (w, p, _b, j) => {
    if (!(p.bag[j.item!] > 0)) return;
    p.bag[j.item!]--;
    const d = ITEM[j.item!], got = Math.round((d.food ?? 0) * (d.drink ? 1 : perk(p, "feast")));
    if (d.mana) p.mana = Math.min(maxMana(p), (p.mana ?? 0) + d.mana);
    p.health = Math.min(maxHealth(p), p.health + got);
    // 갓 구운 것은 몸을 데운다
    if (warming(j.item!)) (p.snug = 150), (p.cold = Math.max(0, p.cold - 0.5));
    w.events.push({ type: "ate", who: p.id, item: j.item!, amount: got });
  } },
  ship: { name: "출하하기", clip: "open", time: 0.4, at: 0.22, near: 0.8 },
  open: { name: "열기", clip: "open", time: 0.4, at: 0.22, near: 0.85 },
  read: { name: "읽기", clip: "open", time: 0.4, at: 0.1, near: 0.8 },
  travel: { name: "나가기", clip: "open", time: 0.62, at: 0.52, near: 0.9, run: (w, p, _b, j) => w.travel(p, j.x, j.z) },
  adopt: { name: "데려오기", clip: "open", time: 0.5, at: 0.3, near: 0.9, run: (w, p, b) => b && w.adopt(p, b) },
  pet: { name: "쓰다듬기", clip: "sow", time: 0.9, at: 0.4, near: 0.75, run: (w, p, b) => b && w.petHen(p, b) },
  milk: { name: "젖 짜기", clip: "wash", time: 1.4, at: 1, near: 0.75, run: (w, p, b) => b && w.takeYield(p, b) },
  shear: { name: "털 깎기", clip: "sow", time: 1.2, at: 0.8, near: 0.75, run: (w, p, b) => b && w.takeYield(p, b) },
  tank: { name: "물통 채우기", clip: "water", time: 0.9, at: 0.5, near: 1, run: (w, p, _b, j) => w.fillTank(p, j.x, j.z) },
  muck: { name: "헌 짚 치우기", clip: "sow", time: 0.9, at: 0.5, near: 1, run: (w, p, _b, j) => w.muckOut(p, j.x, j.z) },
  collect: { name: "계란 꺼내기", clip: "sow", time: 0.62, at: 0.34, near: 1, run: (w, p, _b, j) => w.collect(p, j.x, j.z) },
  feed: { name: "먹이 채우기", clip: "sow", time: 0.7, at: 0.36, near: 1, run: (w, p, _b, j) => w.fillFeed(p, j.x, j.z) },
  unset: { name: "옮기기", clip: "sow", time: 0.5, at: 0.28, near: 0.9, run: (w, p, b, j) => (b ? w.foldShed(p, b) : w.takePiece(p, j.x, j.z)) },
  sit: { name: "앉기", clip: "open", time: 0.24, at: 0.16, near: 0.6, run: (w, p, _b, j) => w.sitDown(p, j.x, j.z) },
  shop: { name: "물건 보기" }, talk: { name: "말 걸기" }, look: { name: "살펴보기" },
  sleep: { name: "잠자기", clip: "open", time: 0.7, at: 0.45, near: 0.8, run: (w, p) => w.rest(p) },
};
/** 그 일의 동작과 시간. 거두기는 작물마다 다르다. */
export function timing(w: World, j: Job): { clip: string; time: number; at: number } {
  const d = JOBS[j.deed];
  if (j.deed === "harvest") return CROPS[nameOf(w.bodies[j.target]) as Crop];
  if (j.deed === "craft") {
    const r = RECIPES[j.recipe!];
    const time = r.time * (j.pace ?? 1);
    return { clip: r.at === "fire" ? "cook" : r.at === "saw" ? "saw" : "craft", time, at: time * 0.86 };
  }
  return { clip: d.clip!, time: d.time!, at: d.at! };
}
export const isItem = (g: Grip): g is Item => !!g && g !== "can" && g !== "bare";
/** 그 일에 맞는 것을 들고 있는가. */
export function fits(p: Player, deed: Deed): boolean {
  const n = JOBS[deed].needs;
  return n === undefined || (n === "can" ? p.grip === "can" : p.grip === null && (n === "blade" ? !p.weapon.plain : p.tool === n));
}
/** 그 일에 쓸 물건을 가방에서 고른다. want는 손에 들고 있는 것. */
export function supply(p: Player, deed: Deed, want: Grip): Item | undefined {
  // 씨앗은 손에 든 것만 심는다
  if (deed === "plant") return isItem(want) && (ITEM[want].seed || ITEM[want].bed) && p.bag[want] > 0 ? want : undefined;
  const from = JOBS[deed].uses;
  if (!from) return undefined;
  return isItem(want) && from.includes(want) && p.bag[want] > 0 ? want : from.find((k) => p.bag[k] > 0);
}
