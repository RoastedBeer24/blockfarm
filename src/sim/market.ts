// 마을에서 하는 일: 다른 지역으로 나서기, 잡화점에서 사기, 진료소에서 치료받고 약 사기. World에 붙는 함수들이다.
// 값과 물건은 여기의 표에 한 줄씩 더한다. 산 것은 바로 가방에 들어온다.
import { levelOf, maxHealth, maxStamina } from "./growth";
import { CROPS, type Item, ITEM, SEEDS } from "./items";
import { type Input, type Player, type ShopId, TICK } from "./types";
import type { World } from "./world";

export const SHOPS: Record<ShopId, { name: string; /** 늘 파는 것과 값. */ stock: [Item, number][]; /** 제철 씨앗도 판다. */ seeds?: boolean; /** 치료해 준다. */ cure?: boolean }> = {
  store: { name: "잡화점", seeds: true, stock: [["compost", 15], ["straw", 5], ["rope", 15], ["torch", 15], ["flint", 20], ["arrow", 4], ["jar", 25], ["pail", 30]] },
  clinic: { name: "진료소", cure: true, stock: [["potion", 40], ["manaPotion", 40], ["warmPotion", 30]] },
  ranch: { name: "목장 매대", stock: [["hay", 8], ["feed", 6], ["shears", 60], ["coopPlan", 120], ["barnPlan", 250], ["rope", 15], ["pail", 30]] },
};
/** 의자의 높이. */
const SEAT = 0.54;
/** 이만큼 다가서야 사고판다. */
const COUNTER = 2.6;
export const market = {
  /** 길을 나선다. 두 손이 비어 있어야 문을 연다. 끌던 것은 놓는다. */
  travel(this: World, p: Player, x: number, z: number): void {
    const q = this.places.find((k) => k.kind === "road" && Math.hypot(k.x - x, k.z - z) < 0.5);
    if (!q?.to) return;
    p.tow = null;
    Object.assign(p, { x: q.to[0], z: q.to[1], yaw: q.to[2], y: 0, vy: 0, air: false, gx: 0, gz: 0, speed: 0 }), this.clear(p), (p.ox = p.x), (p.oz = p.z);
    this.events.push({ type: "travel", who: p.id, name: q.name ?? "" });
  },
  /** 긴 의자에 앉는다. 움직이거나 다른 일을 하거나 맞으면 일어난다. */
  sitDown(this: World, p: Player, x: number, z: number): void {
    const q = this.places.find((k) => k.kind === "seat" && Math.hypot(k.x - x, k.z - z) < 0.1);
    if (!q?.to || this.players.some((o) => o.sit && Math.hypot(o.sit.x - x, o.sit.z - z) < 0.1)) return;
    p.sit = { x, z, back: [q.to[0], q.to[1]] }, Object.assign(p, { x, z, y: SEAT, yaw: q.to[2], vy: 0, air: false, gx: 0, gz: 0, speed: 0, ox: x, oz: z });
    this.events.push({ type: "sat", who: p.id });
  },
  /** 앉아 있는 동안의 한 순간. 계속 앉아 있으면 참이다. */
  seated(this: World, p: Player, i: Input): boolean {
    const s = p.sit!;
    if (p.act === "job") this.dropJob(p), (p.act = "none"), (p.t = 0);
    if (p.act === "hurt" || Math.hypot(i.mx, i.mz) > 0.3 || i.use || i.roll || i.jump || i.grab || i.shove || i.skill >= 0 || i.power || i.deed || i.eat || i.craft) {
      p.sit = null;
      Object.assign(p, { x: s.back[0], z: s.back[1], y: 0, gx: 0, gz: 0 }), this.clear(p), (p.ox = p.x), (p.oz = p.z);
      return false;
    }
    // 창에서 시킨 것은 앉은 채로 한다. 몸의 시계(마나, 보호, 맞은 뒤의 틈)도 그대로 간다
    if (i.trade) this.trade(p, i.trade);
    if (i.raise) this.raise1(p, i.raise);
    if (i.fit) this.fitArt(p, i.fit);
    (p.mercy = Math.max(0, p.mercy - TICK)), (p.tired = Math.max(0, p.tired - TICK)), (p.rest = Math.max(0, p.rest - TICK)), this.tide(p);
    (p.speed = p.gx = p.gz = 0), (p.stamina = Math.min(maxStamina(p), p.stamina + 40 * TICK));
    return true;
  },
  /** 그 가게에서 지금 파는 것과 값. 씨앗은 제철인 것만, 농사 레벨이 모자란 것은 far다. */
  goods(this: World, p: Player, id: ShopId): { item: Item; cost: number; far: boolean }[] {
    const s = SHOPS[id], lv = levelOf(p.skills.farm);
    return [...(s.seeds ? SEEDS.filter((k) => this.grows(ITEM[k].seed!)).map((k) => ({ item: k, cost: ITEM[k].cost!, far: CROPS[ITEM[k].seed!].level > lv })) : []), ...s.stock.map(([item, cost]) => ({ item, cost, far: false }))];
  },
  /** 치료비: 잃은 체력만큼, 적어도 10골드. 멀쩡하면 0이다. */
  cureCost(this: World, p: Player): number {
    const hurt = Math.ceil(maxHealth(p) - p.health), sick = p.numb || p.cold > 0.3;
    return hurt > 0 || sick ? Math.max(10, hurt) : 0;
  },
  /** 그 가게의 주인 앞에 서 있는가. */
  atShop(this: World, p: Player, id: ShopId): boolean {
    return this.places.some((q) => q.shop === id && Math.hypot(q.x - p.x, q.z - p.z) < COUNTER);
  },
  shopTrade(this: World, p: Player, t: NonNullable<Input["trade"]>): void {
    const id = t.shop!;
    if (!SHOPS[id] || !this.atShop(p, id)) return;
    if (t.cure && SHOPS[id].cure) {
      const n = this.cureCost(p);
      if (!n || this.money < n) return;
      (this.money -= n), Object.assign(p, { health: maxHealth(p), cold: 0, numb: false });
      return void this.events.push({ type: "cured", who: p.id, gold: n });
    }
    const g = t.buy && this.goods(p, id).find((q) => q.item === t.buy);
    if (!g || g.far) return;
    const n = Math.min(Math.max(1, Math.min(99, Math.floor(t.n ?? 1))), Math.floor(this.money / g.cost));
    if (n < 1) return;
    (this.money -= n * g.cost), (p.bag[g.item] += n);
    this.events.push({ type: "bought", who: p.id, item: g.item, n, gold: n * g.cost });
  },
};
