// 시험판을 정해진 입력으로 돌리며 찍는다 (먼저 빌드한다). 계산은 틱으로 돌므로 언제나 같은 장면이 나온다.
//   node tools/play-shot.mjs [이름 일부]     결과: records/play/*.png
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4195", only = process.argv[2];
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
mkdirSync("records/play", { recursive: true });
const E = -Math.PI / 2; // +x를 보는 방향
// at: 선 자리, keys: 틱마다의 입력, shots: 찍을 틱, near: 가까이, set: 시작하기 전에 만질 것
const CAM = Math.atan2(-Math.sin(0.6), -Math.cos(0.6)); // 카메라 쪽을 본다
const OPEN = [16.4, 23.6];
const RUNS = [
  { name: "open-a", at: OPEN, aim: CAM, keys: { use: [0] }, shots: [4, 14, 19, 23, 28, 40], near: true },
  { name: "open-b", at: OPEN, aim: CAM, keys: { use: [0, 30] }, shots: [36, 46, 51, 55, 60, 72], near: true },
  { name: "open-c", at: OPEN, aim: E, keys: { use: [0, 30, 60] }, shots: [68, 82, 88, 93, 100, 114], near: true },
  { name: "axe-a", at: OPEN, aim: CAM, pick: 1, keys: { use: [2] }, shots: [14, 22, 27, 32, 42], near: true },
  { name: "axe-b", at: OPEN, aim: CAM, pick: 1, keys: { use: [2, 44] }, shots: [58, 72, 77, 83, 92], near: true },
  { name: "axe-c", at: OPEN, aim: E, pick: 1, keys: { use: [2, 44, 88] }, shots: [106, 126, 134, 140, 158], near: true },
  { name: "axe-d", at: OPEN, aim: CAM, pick: 1, keys: { jump: [2], use: [14] }, shots: [20, 26, 32, 40], near: true },
  { name: "raze", at: [15.5, 15.2], yaw: Math.PI, warm: true, pick: 2, plot: true, keys: {}, deed: "raze", shots: [10, 18, 26, 40], near: true, dist: 6 },
  { name: "stump", at: [32.2, 13.9], yaw: E, stump: true, warm: true, pick: 1, keys: {}, deed: "chop", shots: [2, 30, 90, 130, 170], near: true, dist: 9 },
  // 스킬: art는 [장비, 스킬]. 옆에서도 본다
  ...[["sword", "rise"], ["sword", "crush"], ["sword", "parry"], ["sword", "flurry"], ["axe", "sweep"], ["axe", "rise"], ["axe", "leap"], ["axe", "crush"], ["axe", "hook"], ["axe", "flurry"], ["sickle", "hook"], ["sickle", "flurry"]].map((art) => ({ name: `art-${art.join("-")}`, at: OPEN, aim: CAM - 0.7, art, pick: { sword: 0, axe: 1, sickle: 3 }[art[0]], keys: { skill0: [30] }, shots: [38, 46, 52, 58, 64, 70, 78, 90, 104], near: true, dist: 5.5 })),
  { name: "jump", at: OPEN, aim: CAM, keys: { jump: [0] }, shots: [3, 10, 18, 26, 34, 40], near: true },
  { name: "air", at: OPEN, aim: CAM, keys: { jump: [0], use: [8, 26] }, shots: [14, 20, 25, 33, 41, 52], near: true },
  { name: "shove", at: [24.4, 18.4], aim: E, keys: { shove: [0] }, shots: [6, 12, 16, 24, 34, 60], near: true },
  { name: "throw", at: [26.7, 21.3], aim: E, keys: { grab: [0], use: [40] }, shots: [3, 25, 45, 52, 60, 80], near: true, yaw: E - 0.6 },
  { name: "heat", at: [27.2, 18.4], aim: E, hold: { heat: [0, 110] }, keys: { use: [140] }, shots: [20, 60, 100, 130, 164, 175], near: true },
  { name: "burn", at: [27.2, 18.4], aim: E, hold: { heat: [0, 100] }, go: [[110, 24.4, 17.2]], keys: { use: [115, 145, 175, 220, 250] }, shots: [140, 170, 200, 260, 320, 420] },
  // 붙박이에 불을 놓는다: 울타리와 작물, 덤불과 나무
  { name: "fence", at: [17, 10], aim: E, fire: ["fence", "tomato"], keys: {}, shots: [60, 300, 560, 900], near: true, dist: 11 },
  { name: "wood", at: [25.4, 12.9], aim: E, fire: ["bush", "tree-blossom"], keys: {}, shots: [90, 420, 640, 800], near: true, dist: 13 },
  { name: "pool", at: [29.8, 17.2], aim: E, break: 3, walk: [90, 200], move: [0, -0.5], keys: {}, shots: [8, 14, 20, 40, 130, 200], near: true },
  { name: "bowl", at: [29.7, 16.9], yaw: 0, keys: { grab: [2] }, walk: [30, 200], move: [-1, 0.3], shots: [1, 20, 60, 100, 130, 160], near: true, dist: 5 },
  { name: "well", at: [5.2, 13.2], keys: {}, shots: [1, 40], near: true },
  { name: "ring", at: [27.2, 18.4], aim: E, keys: {}, grip: [0, 70, 0], shots: [3], near: true, ui: true },
  { name: "aim", at: [24.3, 18.3], yaw: E, keys: { grab: [0] }, grip: [10, 120, -40], shots: [30], ui: true },
  { name: "dash", at: OPEN, aim: CAM, keys: { skill0: [0] }, shots: [6, 13, 17, 21, 28, 40], near: true },
  { name: "spin", at: OPEN, aim: CAM, keys: { skill1: [0] }, shots: [10, 18, 23, 28, 34, 44], near: true },
  { name: "pommel", at: OPEN, aim: CAM, keys: { skill2: [0] }, shots: [5, 10, 13, 17, 23, 30], near: true },
  { name: "reap-carrot", pick: 3, at: [15.5, 13.95], yaw: Math.PI, keys: {}, deed: "harvest", shots: [14,34,42,56,66], near: true, dist: 8 },
  { name: "reap-cabbage", pick: 3, at: [14.5, 14.8], yaw: Math.PI, keys: {}, deed: "harvest", shots: [14,24,30,52,64], near: true, dist: 8 },
  { name: "reap-tomato", pick: 3, at: [14.5, 12.95], yaw: Math.PI, keys: {}, deed: "harvest", shots: [14, 34, 52, 68, 130], near: true, dist: 8 },
  { name: "reap-sunflower", pick: 3, at: [14.5, 11.75], yaw: Math.PI, keys: {}, deed: "harvest", shots: [12,20,26,34,50], near: true, dist: 8 },
  { name: "torch", at: [26.7, 19.9], yaw: E, keys: { grab: [2] }, go: [[20, 25.2, 19]], face: Math.PI / 2 + 2.2, shots: [30, 70, 130, 260, 420], near: true, dist: 11 },
  { name: "toss", at: [26.7, 19.9], yaw: E, keys: { grab: [2], use: [30] }, aim: 0.9, tipfar: 1.8, shots: [50, 60, 130, 260], near: true, dist: 11 },
  { name: "zap", at: [33.1, 29.7], aim: Math.PI, foe: [30.6, 30.4, "stun"], keys: { use: [2] }, shots: [22, 25, 29, 40], near: true, dist: 12 },
  { name: "freeze", at: [30.4, 27.2], aim: Math.PI, foe: [31.2, 29.2, "stun"], keys: { use: [2] }, shots: [24, 40], near: true, dist: 12 },
  { name: "boom", at: [30.4, 19.4], ignite: "oil", keys: {}, shots: [80, 100, 106, 130], near: true, dist: 12 },
  { name: "flameon", at: OPEN, aim: CAM, blade: true, keys: { use: [20] }, shots: [10, 44], near: true },
  { name: "house", at: [12.4, 10.4], aim: E, fire: ["house"], keys: {}, look: [9, 9], shots: [2150], dist: 17, near: true },
  { name: "pour", at: [26.9, 17.2], yaw: Math.PI / 2, set: { pail: 8 }, keys: { grab: [2], use: [40] }, tip: 1.6, aim: -2.2, shots: [30, 54, 60, 72], near: true, dist: 9 },
  { name: "roll", at: [24.5, 18.2], aim: E, keys: { shove: [0] }, shots: [14, 24, 40, 70], near: true, dist: 11 },
  { name: "chop", at: [32.2, 13.9], yaw: E, keys: {}, pick: 1, deed: "chop", shots: [30, 205, 230, 255, 275, 290, 300, 330, 350, 420], near: true, dist: 13 },
  { name: "coal", at: [32.2, 13.9], yaw: E, keys: {}, burnt: true, pick: 1, deed: "chop", shots: [2, 150, 185, 200, 300], near: true, dist: 13 },
  { name: "refill", at: [28.9, 16], yaw: E, keys: {}, can: true, empty: true, pick: 5, deed: "fill", shots: [12, 30, 44], near: true, dist: 6 },
  { name: "wind", at: [18, 23], yaw: 0, keys: {}, gust: true, shots: [1, 40, 80, 120], near: true, dist: 12 },
  { name: "plop", at: [31.4, 28.6], yaw: Math.PI, carry: "crate", keys: { use: [2] }, aim: Math.PI, tipfar: 2, shots: [36, 42, 50, 70], near: true, dist: 9 },
  { name: "crack", at: [22.2, 18], yaw: E, keys: {}, pick: 2, deed: "mine", shots: [20, 86, 144, 148, 152, 170], near: true, dist: 8 },
  { name: "water", at: [14.5, 14.1], yaw: Math.PI, keys: {}, can: true, pick: 5, deed: "water", shots: [20, 50], near: true, dist: 9 },
  ...[370, 600, 1080, 1170, 1290, 1500].map((clock) => ({ name: `sky-${clock}`, at: [10.4, 12.6], yaw: 0, keys: {}, clock, shots: [3], ui: true })),
  { name: "bearer", at: OPEN, yaw: CAM, carry: "torch", keys: {}, shots: [3, 20], near: true, dist: 6 },
  { name: "bearwalk", at: OPEN, yaw: E, carry: "torch", keys: {}, move: [0.7, 0.2], shots: [16, 30], near: true, dist: 6 },
  { name: "cropfire", at: [14.5, 14.6], aim: Math.PI, blade: true, keys: { use: [4] }, shots: [30, 90], near: true, dist: 9 },
  { name: "scoop", at: [3.1, 12.3], yaw: E, carry: "pail", keys: {}, deed: "draw", shots: [2, 18, 32, 44, 58, 80], near: true, dist: 7 },
  { name: "scoop2", at: [32.6, 29.6], yaw: 2.2, carry: "pail", keys: {}, deed: "draw", shots: [2, 18, 32, 44, 58, 80], near: true, dist: 7 },
  { name: "plots", at: [16.5, 17.6], yaw: 0, keys: {}, grow: true, shots: [2], ui: true },
  { name: "dip", at: [3.1, 12.3], yaw: E, keys: {}, pick: 5, empty: true, deed: "fill", shots: [12, 26, 40, 60], near: true, dist: 7 },
  { name: "wash", at: [3.1, 12.3], yaw: E, keys: {}, deed: "wash", shots: [16, 30, 50, 66], near: true, dist: 7 },
  { name: "till", at: [18.5, 16.5], yaw: Math.PI, keys: {}, pick: 4, deed: "till", shots: [1, 10, 18, 24, 34, 60], near: true, dist: 7 },
  { name: "cook", at: [27.2, 18.4], yaw: E, keys: {}, item: "carrot", deed: "cook", shots: [20, 60, 90, 104], near: true, dist: 7 },
  { name: "eat", at: OPEN, yaw: CAM, keys: {}, item: "apple", eat: true, shots: [10, 24, 34], near: true, dist: 5 },
  { name: "coat", at: [35.5, 32.2], yaw: CAM, keys: {}, deed: "coat", shots: [15, 30, 50], near: true, dist: 7 },
  { name: "bag", at: [12.6, 9.7], yaw: 0, keys: {}, open: "bag", shots: [3], ui: true },
  { name: "ship", at: [12.6, 9.7], yaw: 0, keys: {}, open: "ship", shots: [3], ui: true },
  { name: "night", at: [8, 9.8], yaw: 0, keys: {}, dawn: true, shots: [45], ui: true },
  { name: "soakw", at: [33, 28.2], foe: [31.8, 30], keys: {}, shots: [1, 60, 200], near: true, dist: 10 },
  { name: "soako", at: [36.6, 30.6], foe: [34.8, 32], keys: {}, shots: [1, 60, 200], near: true, dist: 10 },
  { name: "flare", at: [36.6, 31.6], light: true, keys: {}, shots: [20, 80, 300], near: true, dist: 14 },
  { name: "oily", at: [36.6, 31.6], foe: [35.4, 32.6], soak: "oil", keys: {}, shots: [30, 60, 90, 130], near: true, dist: 9 },
  { name: "slime", at: [33, 29.4], foe: [34.6, 29.4], keys: {}, shots: [1, 30, 70, 85, 100, 115, 130, 160], near: true },
  { name: "core", at: [33, 29.4], foe: [34.6, 29.4, "stun"], aim: E, keys: { use: [2], skill0: [70] }, shots: [1, 26, 30, 88, 92, 100, 120, 150], near: true },
  { name: "brush", at: [31.6, 21.9], move: [0, -1], keys: {}, shots: [4, 30, 60, 90, 120, 150], near: true },
  { name: "crop", at: [12, 13.5], move: [1, 0], keys: {}, shots: [10, 40, 70, 100, 130, 160], near: true },
  { name: "tree", at: [13.2, 7.4], move: [0, -1], keys: {}, shots: [30, 60] },
  { name: "wide", at: [24, 18], aim: E, keys: {}, shots: [2] },
  { name: "ui", at: [27.2, 18.4], aim: E, keys: { use: [2] }, state: true, grip: [30, 70, 0], shots: [20, 34] },
];
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
await Promise.all(RUNS.filter((r) => !only || only.split(",").some((q) => r.name.startsWith(q))).map(async (r) => {
  const [width, height] = r.near ? [420, 400] : [1280, 720];
  const p = await b.newPage({ viewport: { width, height } });
  p.on("pageerror", (e) => console.log(r.name, "오류:", e.message));
  await p.goto(`http://localhost:${PORT}/play.html?yard`);
  await p.evaluate(() => window.__play.ready.then(() => window.__play.begin()));
  await p.evaluate(() => window.__play.hold(true));
  let n = 0;
  if (r.warm) await p.evaluate(async (r) => { const g = window.__play; g.bag.pick(r.pick); for (let k = 0; k < 6; k++) g.tick(), g.draw(0.02, 1); await new Promise((ok) => setTimeout(ok, 1500)); g.draw(0.02, 1); }, r);
  for (const s of r.shots) {
    await p.evaluate(({ r, n, s }) => {
      const g = window.__play, w = g.world.now, me = w.players[0];
      if (n === 0) {
        [me.x, me.z] = r.at;
        me.yaw = r.yaw ?? r.aim ?? me.yaw;
        const w0 = g.world.now;
        if (r.foe) {
          for (let k = 0; k < 90; k++) g.tick();
          const f = w0.bodies.find((b) => b.life);
          for (const b of w0.bodies) if (b.life && b !== f) b.gone = 1e9;
          for (const q of w0.zones) q.t = 1e9;
          Object.assign(f, { x: r.foe[0], z: r.foe[1], y: 0, vx: 0, vz: 0 });
          Object.assign(f.life, { mood: r.foe[2] ?? "idle", t: 0, wait: r.foe[2] ? 2.2 : 0.4, cool: 0 });
          [me.x, me.z] = r.at;
        }
        if (r.set?.pail) w0.fillTo(w0.bodies.filter((b) => b.kind === "pail").at(-1), r.set.pail, "water");
        if (r.soak) Object.assign(w0.bodies.find((b) => b.life && b.gone <= 0).life, { soak: r.soak, full: 1 });
        if (r.blade) me.blade.burn = 14;
        w0.teachAll(), (me.sets.sword = ["dash", "spin", "pommel"]);
        if (r.art) me.sets[r.art[0]][0] = r.art[1];
        if (r.ignite) w0.bodies.find((b) => b.kind === r.ignite).state.burn = 9;
        if (r.light) w0.puddles.find((q) => q.liquid === "oil").burn = 5;
        for (const name of r.fire ?? []) w0.kindle(w0.bodies.filter((b) => b.fix?.name === name).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]);
        if (r.stump) w0.cutdown(w0.bodies.filter((b) => b.mat === "tree").sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]);
        if (r.burnt) w0.sear(w0.bodies.filter((b) => b.mat === "tree").sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]);
        if (r.clock) w0.clock = r.clock;
        if (r.can) { for (const b of w0.bodies) if (b.fix?.name === "carrot") b.grown = 0.5; g.bag.pick(5); }
        if (r.open || r.dawn) Object.assign(me.bag, { carrot: 6, tomato: 2, gel: 4, core: 1, plank: 9, roast: 1 }), Object.assign(w0.shipped, { cabbage: 3, sunflower: 2 });
        if (r.dawn) Object.assign(w0.ordered, { seedTomato: 2, seedCabbage: 1 });
        if (r.state) Object.assign(me, { health: 62, stamina: 70 }), (me.state.wet = 5), (me.blade.hot = 9);
        if (r.grow) w0.plots.forEach((b, i) => (w0.raise(b, ["carrot", "tomato", "cabbage", "sunflower"][Math.floor(b.z) % 4], (Math.floor(b.x) - 11) / 6), (b.moist = Math.floor(b.x) % 3 === 0)));
        if (r.empty) me.can = 0;
        if (r.pick !== undefined) g.bag.pick(r.pick);
        if (r.carry) { const q = w0.bodies.filter((b) => b.kind === r.carry).at(-1); (me.hold = q.id), (q.by = 1), q.fill && (q.fill.kg = 0); }
        if (r.item) me.bag[r.item] = 3, me.health = 50;
        if (r.near) (g.dist = r.dist ?? 7), document.querySelectorAll(r.ui ? "#help" : "#help, #bars, #offer, #skills, #say, #toolbar, #clock, #focus, #bagbtn, #chips").forEach((e) => (e.style.display = "none"));
        for (let k = 0; k < 40; k++) g.draw(0.05, 1);
      }
      for (; n < s; n++) {
        for (const [k, x, z] of r.go ?? []) if (k === n) (me.x = x), (me.z = z);
        if (r.burst?.[0] === n) w.burst(w.bodies.filter((b) => b.kind === r.burst[1]).at(-1));
        if (r.break === n) Object.assign(w.bodies.find((b) => b.kind === "water"), { left: 0.1, ache: 9, state: { burn: 5, hot: 0, wet: 0, heat: 0 } });
        if (r.grip?.[0] === n) g.controls.hold = { x: innerWidth / 2, y: innerHeight / 2, dx: r.grip[1], dy: r.grip[2], t: performance.now() - 900, by: "" };
        const on = !r.walk || (n >= r.walk[0] && n < r.walk[1]), i = { mx: on ? r.move?.[0] ?? 0 : 0, mz: on ? r.move?.[1] ?? 0 : 0, run: false, aim: r.aim ?? null, far: null };
        i.deed = r.deed && n === 0 ? r.deed : null;
        if (r.item) i.item = r.item, i.eat = r.eat && n === 0 ? r.item : null;
        i.pour = !!r.tip;
        if (r.tip) i.far = r.tip;
        if (r.tipfar) i.far = r.tipfar;
        if (r.face && n > 20) i.face = r.face;
        i.swap = r.keys.swap?.includes(n) ? 1 : 0;
        for (const k of ["use", "roll", "jump", "shove", "grab"]) i[k] = !!r.keys[k]?.includes(n);
        i.skill = [0, 1, 2].find((k) => r.keys[`skill${k}`]?.includes(n)) ?? -1;
        if (r.grip) delete i.aim, delete i.far;
        i.heat = !!r.hold && n >= r.hold.heat[0] && n < r.hold.heat[1];
        if (r.dawn && n === 1) i.deed = "sleep";
        g.tick(i);
        if (r.open && n === 1) g.bag.show(r.open);
        if (r.look) (me.x = r.look[0]), (me.z = r.look[1]), (me.health = 100), (me.mercy = 0), (g.me.group.scale.x = 1e-4);
        // 찍을 때가 멀면 드문드문 그린다
        if (s - n < 30) g.draw(1 / 60, 1);
        else if (n % 10 === 0) g.draw(1 / 6, 1);
      }
    }, { r, n, s });
    n = s;
    if (r.dawn) await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await p.screenshot({ path: `records/play/${r.name}-${String(s).padStart(2, "0")}.png` });
  }
  await p.close();
}));
await b.close();
process.exit(0);
