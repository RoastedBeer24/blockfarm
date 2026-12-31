// 함께하기: 방장이 모두의 입력을 모아 순간마다 나눠 주고, 저마다 같은 계산을 돌린다. 그래서 오가는 것은 입력뿐이다.
// 새로 들어온 사람과 어긋난 사람에게만 세상을 통째로 보낸다. 줄(Wire)만 바꾸면 다른 기기와도 이을 수 있다. 지금은 같은 브라우저의 창끼리다.
import { NOBODY, type Self, selfOf } from "../sim/calling";
import type { Look } from "../looks";
import { store } from "./options";
import { plain, type Stats } from "../sim/growth";
import type { Snapshot } from "../sim/sync";
import { IDLE, type Input, type World } from "../sim/world";

export const MOST = 4;
/** 말을 나르는 줄. */
export interface Wire { send(m: Message & Tag): void; onMessage: (m: Message & Tag) => void; close(): void }
/** 어느 방의 말인가. 같은 줄에 방이 여럿일 수 있다. 처음 묻는 말(hello)에만 없다. */
interface Tag { room?: string }
export interface Mate { id: number; name: string; look: Look; stats: Stats; self: Self; /** 브라우저마다 정한 번호. 이름이 같은 손님을 가린다. */ card?: string }
type Change = { join: Mate; x: number; z: number } | { leave: number } | { wear: Mate };
type Message =
  | { t: "hello"; key: string; name: string; look: Look; stats: Stats; self: Self; card?: string }
  | { t: "welcome"; key: string; id: number; snap: Snapshot; mates: Mate[] }
  | { t: "full"; key: string }
  | { t: "input"; id: number; list: Input[] }
  | { t: "frame"; n: number; inputs: [number, Input][]; change: Change[]; print?: string }
  | { t: "lost"; id: number; key: string }
  | { t: "wear"; mate: Mate }
  | { t: "bye"; id: number };
/** 같은 브라우저의 창끼리 잇는 줄. */
export function windows(room: string): Wire {
  const ch = new BroadcastChannel(`blockfarm-${room}`), wire: Wire = { send: (m) => ch.postMessage(m), onMessage: () => {}, close: () => ch.close() };
  ch.onmessage = (e) => wire.onMessage(e.data as Message & Tag);
  return wire;
}
/** 사고파는 말, 스킬 끼우기, 능력치 올리기, 만들기는 한 순간에 하나만 셈하므로, 두 번째부터는 다음 순간으로 넘긴다. */
export function pull(list: Input[]): Input[] {
  const one = (i: Input) => i.trade || i.fit || i.raise || i.craft, first = list.findIndex(one), next = first < 0 ? -1 : list.findIndex((i, n) => n > first && one(i));
  return list.splice(0, next < 0 ? list.length : next);
}
/** 들어온 사람이 설 자리: 방장 곁의, 벽에 막히지 않은 데. 없으면 방장의 자리다. */
export function beside(w: World, id: number): [number, number] {
  const h = w.players[0];
  for (let k = 0; k < 16; k++) {
    const a = id * 2.1 + (k * Math.PI) / 8, x = h.x + Math.cos(a) * 1.3, z = h.z + Math.sin(a) * 1.3, q = w.walls.settle(x, z, 0.45, h.y, 1.8);
    if (Math.hypot(q[0] - x, q[1] - z) < 0.3 && w.walls.land(q[0], q[1]) <= h.y + 0.1 && !w.walls.between(h.x, h.z, q[0], q[1], h.y + 0.9) && !w.beyond2(q[0], q[1])) return q;
  }
  return [h.x, h.z];
}
/** 순간을 놓치지 않게 모은다: 누른 것은 하나라도 있으면 남기고, 이어지는 것은 마지막 것을 쓴다. */
export function merge(list: Input[]): Input {
  const end = list.at(-1)!, last = { ...end };
  for (const i of list) {
    for (const k of ["use", "roll", "jump", "shove", "grab", "power"] as const) if (i[k]) last[k] = true;
    // 누른 것을 앞에서 가져오면 그때 겨눈 데도 함께 가져온다
    for (const k of ["use", "shove", "power"] as const) if (i[k] && !end[k]) Object.assign(last, { aim: i.aim, far: i.far, foe: i.foe });
    if (i.skill >= 0 && last.skill < 0) (last.skill = i.skill), (last.aim ??= i.aim);
    if (i.deed && !last.deed) Object.assign(last, { deed: i.deed, item: i.item, mark: i.mark, at: i.at, to: i.to, turn: i.turn });
    if (i.grab && !last.mark) last.mark = i.mark;
    // 가리킨 데에 내려놓게, 누른 순간에 가리킨 자리를 쓴다
    if (i.grab && !last.deed) last.at = i.at;
    if (i.eat && !last.eat) last.eat = i.eat;
    if (i.trade && !last.trade) last.trade = i.trade;
    if (i.raise && !last.raise) last.raise = i.raise;
    if (i.fit && !last.fit) last.fit = i.fit;
    if (i.craft && !last.craft) last.craft = i.craft;
    if (i.use && i.pour) last.pour = true;
    if (i.swap && !last.swap) last.swap = i.swap;
    // 거둔 것을 빠뜨리면 손을 뗀 것으로 읽혀 화살이 나간다
    if (i.halt) last.halt = true;
  }
  return last;
}
/** 이 브라우저의 번호. 처음 한 번 정해 간직한다. */
const cardOf = (): string => { let k = store.get("card"); if (!k) store.set("card", (k = token())); return k; };
const token = () => Math.random().toString(36).slice(2);
export class Net {
  role: "" | "host" | "guest" = "";
  /** 함께 있는 사람들 (나를 빼고). */
  mates = new Map<number, Mate>();
  onChange: () => void = () => {};
  /** 세상을 통째로 받았다. */
  onWorld: (s: Snapshot, id: number, again: boolean) => void = () => {};
  onEnd: (why: string) => void = () => {};
  private wire: Wire | null = null;
  private key = "";
  private room = "";
  private send(m: Message): void {
    this.wire?.send({ ...m, room: this.room });
  }
  private me: Mate = { id: 1, name: "", look: null as unknown as Look, stats: plain(), self: { ...NOBODY } };
  private queue: Extract<Message, { t: "frame" }>[] = [];
  private asked: { key: string; name: string; look: Look; stats: Stats; self: Self; card?: string }[] = [];
  private said = new Map<number, Input[]>();
  private kept = new Map<number, Input>();
  private heard = new Map<number, number>();
  private news: Change[] = [];
  private out: Input[] = [];
  private lastFrame = 0;
  private wait = 0;
  private worldOf: () => World = () => { throw new Error(); };
  get on(): boolean {
    return !!this.role;
  }
  /** 방을 연다. */
  host(wire: Wire, me: Omit<Mate, "id">, world: () => World): void {
    this.stop();
    (this.role = "host"), (this.wire = wire), (this.me = { ...me, id: 1 }), (this.worldOf = world), (this.room = token());
    wire.onMessage = (m) => {
      if (m.t === "hello") return void this.asked.push(m);
      if (m.room !== this.room) return;
      if (m.t === "bye") return this.drop(m.id);
      // 이미 내보낸 사람의 말은 듣지 않는다
      if (!this.mates.has("mate" in m ? m.mate.id : "id" in m ? m.id : 0)) return;
      if (m.t === "input") this.heard.set(m.id, performance.now()), this.said.set(m.id, [...(this.said.get(m.id) ?? []), ...m.list].slice(-30));
      else if (m.t === "wear") this.mates.set(m.mate.id, m.mate), this.news.push({ wear: m.mate }), this.onChange();
      else if (m.t === "lost") this.send({ t: "welcome", key: m.key, id: m.id, snap: this.worldOf().snapshot(), mates: [this.me, ...this.mates.values()] });
    };
  }
  /** 방에 들어간다. 답이 없으면 onEnd. */
  join(wire: Wire, me: Omit<Mate, "id">): void {
    this.stop();
    (this.role = "guest"), (this.wire = wire), (this.key = token()), (this.room = ""), (this.me = { ...me, id: 0 });
    wire.onMessage = (m) => {
      if (m.t === "welcome" && m.key === this.key) {
        // 방이 둘이면 먼저 답한 곳에 들어가고, 나중 답한 곳에는 가지 않는다고 말한다
        if (this.room && m.room !== this.room) return wire.send({ t: "bye", id: m.id, room: m.room });
        this.room = m.room ?? "";
        clearTimeout(this.wait);
        const again = this.me.id === m.id;
        this.me.id = m.id;
        this.queue = [];
        this.lastFrame = performance.now();
        this.mates = new Map(m.mates.filter((q) => q.id !== m.id).map((q) => [q.id, q]));
        this.onWorld(m.snap, m.id, again), this.onChange();
      } else if (m.t === "full" && m.key === this.key && !this.room) clearTimeout(this.wait), (this.wait = window.setTimeout(() => this.end("방이 가득 찼다"), 400));
      else if (!this.room || m.room !== this.room) return;
      else if (m.t === "frame" && this.me.id) this.queue.push(m), (this.lastFrame = performance.now());
      else if (m.t === "bye" && m.id === 1) this.end("방장이 나갔다");
    };
    wire.send({ t: "hello", key: this.key, name: me.name, look: me.look, stats: me.stats, self: me.self, card: cardOf() });
    this.wait = window.setTimeout(() => this.end("열린 방이 없다"), 2500);
  }
  /** 차림을 바꿨다. */
  wear(look: Look, name: string): void {
    if (!this.on) return;
    Object.assign(this.me, { look, name });
    this.role === "host" ? this.news.push({ wear: { ...this.me } }) : this.send({ t: "wear", mate: { ...this.me } });
  }
  private end(why: string): void {
    this.stop(), this.onEnd(why);
  }
  stop(): void {
    clearTimeout(this.wait);
    if (this.wire && this.me.id) this.send({ t: "bye", id: this.me.id });
    // 방장이 방을 닫으면 손님은 세상에서도 떠난다. 남아 있으면 밤이 넘어가지 않는다
    if (this.role === "host") { const w = this.worldOf(); for (const p of [...(w?.players ?? [])]) if (p.id !== 1) w.leave(p.id); }
    this.wire?.close();
    (this.role = ""), (this.wire = null), this.mates.clear(), (this.queue = []), (this.asked = []), this.said.clear(), this.kept.clear(), this.heard.clear(), (this.news = []), (this.out = []);
    this.onChange();
  }
  private drop(id: number): void {
    if (this.mates.delete(id)) this.news.push({ leave: id }), this.said.delete(id), this.kept.delete(id), this.heard.delete(id), this.onChange();
  }
  private apply(w: World, list: Change[]): void {
    for (const c of list) {
      if ("join" in c) w.players.some((p) => p.id === c.join.id) || w.welcome(w.join(c.join.id, c.x, c.z), selfOf(c.join.self), c.join.stats, `${c.join.card ?? ""}/${c.join.name}`);
      else if ("leave" in c) w.leave(c.leave);
      if (this.role === "host") continue;
      if ("join" in c) c.join.id !== this.me.id && this.mates.set(c.join.id, c.join);
      else if ("leave" in c) this.mates.delete(c.leave);
      else if (c.wear.id !== this.me.id) this.mates.set(c.wear.id, c.wear);
      this.onChange();
    }
  }
  /** 한 순간 나아간다. 방장은 모아서 나누고, 손님은 받은 것을 푼다. 나아가지 못하면 거짓. */
  step(w: World, mine: () => Input, run: (inputs: Map<number, Input>) => void): boolean {
    if (this.role === "host") {
      for (const [id, t] of this.heard) if (performance.now() - t > 8000) this.drop(id);
      const greet: { key: string; id: number }[] = [];
      for (const q of this.asked.splice(0)) {
        const id = [2, 3, 4].find((k) => !w.players.some((p) => p.id === k) && !this.mates.has(k));
        if (!id) {
          this.send({ t: "full", key: q.key });
          continue;
        }
        const [x, z] = beside(w, id), mate: Mate = { id, name: q.name, look: q.look, stats: q.stats, self: q.self, card: q.card };
        this.mates.set(id, mate), this.heard.set(id, performance.now()), this.news.push({ join: mate, x, z }), greet.push({ key: q.key, id });
      }
      const change = this.news.splice(0), n = w.n, print = n % 120 === 0 ? w.print() : undefined;
      this.apply(w, change);
      const inputs: [number, Input][] = [[1, mine()]];
      for (const id of this.mates.keys()) {
        const list = this.said.get(id);
        // 말이 늦으면 가던 쪽으로 조금 더 간다. 누른 것은 되풀이하지 않는다
        const i = list?.length ? merge(pull(list)) : this.kept.get(id) ?? IDLE;
        this.kept.set(id, { ...IDLE, mx: i.mx, mz: i.mz, run: i.run, high: i.high, heat: i.heat, item: i.item, face: i.face,
          // 누르고 있어야 이어지는 것(막기, 당기기)은 말이 조금 늦어도 놓지 않는다
          guard: i.guard, aim: i.aim, far: i.far, use: i.use && w.players.find((p) => p.id === id)?.act === "draw" });
        inputs.push([id, i]);
      }
      this.send({ t: "frame", n, inputs, change, print });
      run(new Map(inputs));
      // 이 순간까지 담아서 준다. 다음 순간부터는 받은 것으로 이어 간다
      for (const g of greet) this.send({ t: "welcome", key: g.key, id: g.id, snap: w.snapshot(), mates: [this.me, ...this.mates.values()] });
      if (greet.length || change.length) this.onChange();
      return true;
    }
    if (!this.me.id) return false;
    this.out.push(mine());
    if (this.out.length > 1 || this.queue.length < 2) this.send({ t: "input", id: this.me.id, list: this.out.splice(0) });
    if (performance.now() - this.lastFrame > 8000) return this.end("방장과 이어지지 않는다"), false;
    // 밀렸으면 조금 빨리 따라잡는다
    const many = this.queue.length > 60 ? 12 : this.queue.length > 8 ? 2 : 1;
    let went = false;
    for (let k = 0; k < many; k++) {
      const f = this.queue.shift();
      if (!f) break;
      if (f.n < w.n) continue;
      if (f.n > w.n || (f.print && f.print !== w.print())) return this.send({ t: "lost", id: this.me.id, key: this.key }), (this.queue = []), (this.drift++), false;
      this.apply(w, f.change);
      // 오래 말이 없어 내보내졌다. 내가 없는 세상을 그릴 수는 없다
      if (!w.players.some((p) => p.id === this.me.id)) return this.end("오래 이어지지 않아 방에서 나왔다"), false;
      run(new Map(f.inputs)), (went = true);
    }
    return went;
  }
  /** 어긋나 다시 받은 횟수 (시험 도구가 본다). */
  drift = 0;
}
