// 거름: 퇴비와 재는 밭에 섞이고(Body.rich), 짚은 밭 위에 깔린다(칸에 놓는 몸 mulch). 퇴비통도 여기 있다. World에 붙는 함수들이다 (docs/build.md 5장).
// 짚이 몸 하나라서 불, 물, 저장, 함께하기가 다른 지은 것과 똑같이 굴러간다.
import { CROPS, type Crop, type CropDef, isCrop, type Item, ITEM } from "./items";
import { type Body, isBrush, nameOf, type Player } from "./types";
import type { World } from "./world";

export type Rich = "compost" | "ash";
export const RICH: Record<Rich, string> = { compost: "퇴비를 섞었다. 더 빨리 자란다", ash: "재를 섞었다. 추가 수확이 나올 가능성이 크다" };
/** 퇴비통: 담기는 수, 한 번에 넣는 수, 다 되는 데 걸리는 날. */
export const BIN = 30, SCOOP = 5, ROT = 3;
/** 재가 더하는 추가 수확의 가능성. */
export const ASHY = 0.35;
/** 퇴비통에 넣을 수 있는 것. 흔한 것부터다. */
export const ROTS: Item[] = ["litter", "fiber", "straw", ...(Object.keys(CROPS) as Crop[]).map((k) => CROPS[k].item as Item).sort((a, b) => ITEM[a].price - ITEM[b].price)];
/** 밭에 펴는 물건인가. 네모로 끌어 편다. */
export const spreads = (k: Item): boolean => !!ITEM[k].rich || ITEM[k].tile === "mulch";
/** 4분의 1 줄어든 날. 적어도 하루는 준다. */
const quick = (days: number): number => Math.max(1, Math.min(days - 1, Math.ceil(days * 0.75)));
/** 하루에 자라는 몫 (0..1). 퇴비를 준 밭은 다시 열리는 동안에도 빠르다. */
export function stepOf(c: CropDef, grown: number, rich?: Rich): number {
  if (rich !== "compost") return 1 / c.days;
  const step = 1 / quick(c.days);
  return c.again && grown >= 1 - c.again / c.days - 1e-6 ? Math.max(step, c.again / c.days / quick(c.again)) : step;
}
export const manure = {
  /** 짚을 깐 밭인가. */
  mulchOf(this: World, b: { x: number; z: number }): Body | undefined {
    const m = this.tileAt(b.x, b.z);
    return m?.fix!.name === "mulch" ? m : undefined;
  },
  /** 그 밭에 줄 수 있는가. 빈 글이면 된다. */
  canSpread(this: World, k: Item, x: number, z: number): string {
    const b = this.plotAt(x, z), bed = b?.bed ?? "soil";
    if (!b) return "밭에만 준다";
    if (!b.giant && this.shaded(b.x, b.z)) return "큰 작물이 자리를 차지하고 있다";
    if (b.rich || this.mulchOf(b)) return "이미 거름을 준 밭이다";
    if (b.gone <= 0 && b.dead) return "시든 작물을 먼저 치운다";
    if (!ITEM[k].rich) return bed === "soil" ? "" : "갈아 만든 밭에만 깐다";
    return bed === "log" || bed === "shore" ? "여기에는 거름을 줄 수 없다" : "";
  },
  /** 거두고 나면 거름은 다 쓰였다. */
  exhaust(this: World, b: Body): void {
    for (const o of b.giant ? this.plots.filter((q) => Math.max(Math.abs(q.x - b.x), Math.abs(q.z - b.z)) < 1.5) : [b]) {
      delete o.rich;
      const m = this.mulchOf(o);
      if (m) this.lose(m, "harvest");
    }
  },
  /** 다 탄 자리에 재가 남는다. 밭이면 흙에 섞이고, 들풀이면 떨어진다. */
  cinder(this: World, b: Body): void {
    const mulch = b.fix?.name === "mulch", plot = b.fix && (mulch || isCrop(b.fix.name)) ? this.plotAt(b.x, b.z) : undefined;
    if (plot && (mulch || plot === b)) {
      plot.rich = "ash";
      const m = !mulch && this.mulchOf(plot);
      if (m) this.lose(m, "harvest");
    } else if (b.kind === "grass" ? this.dice() < 0.06 : isBrush(nameOf(b))) this.drop("ash", b.x, b.z, b.y);
  },
  /** 퇴비통에 든 수와, 그 가운데 다 된 수. */
  binOf(this: World, b: Body): { all: number; done: number; next: number } {
    const l = b.brew ?? [], left = l.filter((q) => q[1] > this.day);
    return { all: l.reduce((a, q) => a + q[0], 0), done: l.reduce((a, q) => a + (q[1] <= this.day ? q[0] : 0), 0), next: left.length ? Math.min(...left.map((q) => q[1])) - this.day : 0 };
  },
  /** 퇴비통에 다섯 개까지 넣는다. */
  rotIn(this: World, p: Player, b: Body, k: Item): void {
    const n = Math.min(SCOOP, p.bag[k], BIN - this.binOf(b).all), day = this.day + ROT;
    if (b.gone > 0 || !ROTS.includes(k) || n < 1) return;
    p.bag[k] -= n;
    const same = (b.brew ??= []).find((q) => q[1] === day);
    same ? (same[0] += n) : b.brew.push([n, day]);
  },
  /** 다 된 퇴비를 꺼낸다. */
  digOut(this: World, p: Player, b: Body): void {
    const n = this.binOf(b).done;
    if (b.gone > 0 || n < 1) return;
    (b.brew = b.brew!.filter((q) => q[1] > this.day)), (p.bag.compost += n);
    this.events.push({ type: "many", who: p.id, loot: "compost", n, x: b.x, z: b.z });
  },
  /** 통이 없어지면 든 것이 나온다: 다 된 것은 퇴비로, 덜 된 것은 섬유로. 타면 남지 않는다. */
  emptyBin(this: World, b: Body, to: Player | null): void {
    const { all, done } = this.binOf(b);
    b.brew = [];
    for (const [k, n] of [["compost", done], ["fiber", all - done]] as [Item, number][]) if (n > 0) to ? (to.bag[k] += n) : this.drop(k, b.x, b.z, 0.4, n);
  },
};
