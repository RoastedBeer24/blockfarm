// 마을 사람의 하루: 정해 둔 자리 사이를 걸어 다니며 제 일을 한다. 자리와 하는 일은 routine.ts에 있다.
// 말을 걸려고 앞에 서면 멈춰 기다리고, 가게 주인은 손님이 오면 계산대로 돌아온다. 사람을 바라보는 것은 화면(townsfolk.ts)의 일이다. World에 붙는 함수들이다.
import type { Task } from "../routine";
import type { Block } from "./shape";
import { type Body, dirOf, type Place, RULES, TICK } from "./types";
import type { World } from "./world";

/** 사람 하나의 바뀌지 않는 것: 이름표, 할 일(세계의 좌표), 걸음, 막는 모양, 말을 거는 자리. */
export interface Resident { id: string; tasks: Task[]; pace: number; block: Block; place?: Place }
/** 지금의 모습. at은 가 있거나 가는 자리, left는 남은 시간, held는 앞에 선 사람을 기다린 시간, stuck은 길이 막힌 시간. */
export interface Walker { x: number; z: number; at: number; path: [number, number][]; left: number; held: number; stuck: number }
/** 사람의 굵기, 손님을 알아보는 거리, 기다려 주는 시간, 이보다 멀리 있으면 쉰다. */
const GIRTH = 0.28, GUEST = 3.4, PATIENCE = 8, FAR = 45;
/** 여덟 모 기둥. */
const post = (x: number, z: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * GIRTH, z + Math.sin(i * 0.785) * GIRTH]);
export const resident = (id: string, [ax, az]: [number, number], r: { tasks: Task[]; pace?: number }): Resident => ({ id, pace: r.pace ?? 1.2, tasks: r.tasks.map(([x, z, ...q]) => [x + ax, z + az, ...q]), block: { p: post(0, 0), lo: 0, hi: 1.8 } });

export const folk = {
  /** 모두 첫 자리에 세운다. */
  settleIn(this: World, all: Resident[]): void {
    this.crew = all.map((r) => ({ ...r, place: this.places.find((q) => q.kind === "folk" && q.id === r.id) }));
    this.folks = this.crew.map((r, i) => ({ x: r.tasks[0][0], z: r.tasks[0][1], at: 0, path: [], left: r.tasks[0][4] * (0.4 + (i % 3) * 0.3), held: 0, stuck: 0 }));
    for (const [i, r] of this.crew.entries()) (r.block.p = post(this.folks[i].x, this.folks[i].z)), this.walls.add(r.block);
    this.seatFolks();
  },
  /** 막는 모양과 말을 거는 자리를 선 자리에 맞춘다. 가게는 계산대에 그대로 있다. */
  seatFolks(this: World): void {
    this.crew.forEach((r, i) => {
      const f = this.folks[i];
      if (Math.abs(r.block.p[0][0] - GIRTH - f.x) + Math.abs(r.block.p[0][1] - f.z) > 1e-6) this.walls.move(r.block, post(f.x, f.z));
      if (r.place && !r.place.shop) (r.place.x = f.x), (r.place.z = f.z);
    });
  },
  /** 한 순간. */
  strollAll(this: World): void {
    this.crew.forEach((r, i) => { if (this.players.some((p) => Math.abs(p.x - this.folks[i].x) < FAR)) this.goAbout(r, this.folks[i], i); });
    this.seatFolks();
  },
  goAbout(this: World, r: Resident, f: Walker, i: number): void {
    const up = this.players.filter((p) => !p.bed), away = f.path.length > 0;
    // 앞에 서서 마주 보면 멈춰 기다린다. 오래 서 있기만 하면 하던 일을 마저 한다
    const facing = up.some((p) => { const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz), [ax, az] = dirOf(p.yaw); return d < 1.9 && p.speed < 0.4 && (dx * ax + dz * az) / (d || 1) > 0.6; });
    f.held = facing ? f.held + TICK : 0;
    if (facing && f.held < PATIENCE && (away || f.left < 0.5)) return;
    const shop = r.place?.shop ? r.place : null, guest = !!shop && up.some((p) => Math.hypot(p.x - shop.x, p.z - shop.z) < GUEST);
    if (guest && f.at !== 0) { if (f.stuck <= 0) return this.goTo0(r, f, 0); }
    if (!away) {
      if ((f.stuck = Math.max(0, f.stuck - TICK)) > 0) return;
      if (guest && f.at === 0) return;
      if ((f.left -= TICK) > 0) return;
      // 다음 할 일은 차례대로 돌되, 가끔 하나를 건너뛴다
      const n = r.tasks.length, skip = ((this.n >> 4) + i * 7) % 3 === 0 && n > 3 ? 2 : 1;
      return this.goTo0(r, f, (f.at + skip) % n);
    }
    const [x, z] = f.path[0], d = Math.hypot(x - f.x, z - f.z), step = r.pace * TICK, k = d > step ? step / d : 1, nx = f.x + (x - f.x) * k, nz = f.z + (z - f.z) * k;
    const near = (o: { x: number; z: number }, g: number): boolean => { const a = Math.hypot(o.x - nx, o.z - nz); return a < g && a < Math.hypot(o.x - f.x, o.z - f.z); };
    const shut = this.players.some((p) => near(p, GIRTH + RULES.head + 0.12)) || this.folks.some((o) => o !== f && near(o, GIRTH * 2 + 0.2)) || this.solid.some((b) => b.gone <= 0 && !b.by && b.kind !== "grass" && Math.abs(b.x - nx) < 1.5 && near(b, b.r + GIRTH + 0.05));
    if (shut) {
      // 앞이 막히면 기다렸다가 다른 데로 간다
      if ((f.stuck += TICK) > 2.5) this.goTo0(r, f, guest ? 0 : (f.at + 1) % r.tasks.length);
      return;
    }
    (f.stuck = 0), (f.x = nx), (f.z = nz);
    if (k === 1) { f.path.shift(); if (!f.path.length) f.left = r.tasks[f.at][4]; }
  },
  /** 그 할 일의 자리로 나선다. 길이 없으면 잠깐 뒤에 다시 본다. */
  goTo0(this: World, r: Resident, f: Walker, to: number): void {
    const [x, z] = r.tasks[to], me = { id: -9, x: f.x, y: 0, z: f.z, r: 0.33, h: 1.8, mass: RULES.mass, life: null } as unknown as Body;
    r.block.off = true;
    const path = Math.hypot(x - f.x, z - f.z) < 0.05 ? [] : this.route(me, x, z, 0.1, 1600, 24);
    r.block.off = false;
    const end = path?.at(-1);
    if (!path || (end && Math.hypot(end[0] - x, end[1] - z) > 0.2)) return void ((f.path = []), (f.stuck = 1.5), (f.left = 0), (f.at = to === f.at ? f.at : to), Math.hypot(r.tasks[f.at][0] - f.x, r.tasks[f.at][1] - f.z) > 0.05 && (f.left = 0));
    (f.at = to), (f.path = path), (f.stuck = 0);
    if (!path.length) f.left = r.tasks[to][4];
  },
};
