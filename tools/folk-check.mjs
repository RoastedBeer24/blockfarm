// 마을 사람이 제 할 일을 하며 다니는지 본다: 모든 자리에 닿고, 벽과 사람을 파고들지 않고, 다가온 사람을 계속 쳐다보지 않는다. 먼저 빌드한다. 1분쯤 걸린다.
//   node tools/folk-check.mjs [걷기 | 눈길 | 사진 <폴더> [이름,이름]]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4192", only = process.argv[2], dir = only === "사진" && process.argv[3];
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", port, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 720, height: 480 } });
let bad = 0;
const ok = (n, c, v) => (c || bad++, console.log(c ? "통과" : "실패", n, c ? "" : JSON.stringify(v))), E = (f, a) => p.evaluate(f, a);
p.on("pageerror", (e) => ok(`오류 ${e.message}`, false));
await p.goto(`http://localhost:${port}/play.html`, { timeout: 90000 }), await E(() => window.__play.ready);
await E((quiet) => { const g = __play; if (quiet) g.renderer.render = () => {}; g.begin(), g.hold(true), g.renderer.setPixelRatio(1); const w = g.world.now; (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (w.called = w.day); window.S = (n, d = 1) => { for (let i = 0; i < n; i++) g.tick(); for (let i = 0; i < d; i++) g.draw(1 / 12, 1); }; }, !dir);
// 저마다 모든 자리에 가 보고, 가는 길에 파고드는 것이 없는지 잰다. 보는 사람은 멀찍이 비켜 있다
if (!only || only === "걷기") {
const walk = await E(() => {
  const g = __play, w = g.world.now, out = [], cost = performance.now();
  for (const [i, r] of w.crew.entries()) {
    const f = w.folks[i], seen = new Set(), deep = [];
    let far = 0, jam = 0;
    for (let k = 0; k < 60 * 240 && seen.size < r.tasks.length; k++) {
      (w.me.x = r.tasks[0][0] + 14), (w.me.z = 1), w.n++;
      const x = f.x, z = f.z; w.strollAll(); far = Math.max(far, Math.hypot(f.x - x, f.z - z));
      if (f.stuck > 0) jam++;
      if (!f.path.length && f.left > 0) { const t = r.tasks[f.at]; if (Math.hypot(t[0] - f.x, t[1] - f.z) < 0.05) seen.add(f.at), (f.left = Math.min(f.left, 0.3)); }
      if (k % 10 === 0) { r.block.off = true; const [a, c] = w.walls.settle(f.x, f.z, 0.3, 0, 1.8, 0.36); r.block.off = false; if (Math.hypot(a - f.x, c - f.z) > 0.03) deep.push([f.x.toFixed(2), f.z.toFixed(2), f.at]); }
    }
    out.push({ id: r.id, left: r.tasks.map((_, k) => k).filter((k) => !seen.has(k)), deep: deep.slice(0, 3), far, jam });
  }
  return [out, performance.now() - cost];
});
for (const q of walk[0]) ok(`${q.id}: 모든 자리에 닿는다`, !q.left.length, q), ok(`${q.id}: 파고들지 않는다`, !q.deep.length, q), ok(`${q.id}: 튀지 않고 걷는다`, q.far < 0.05, q.far);
}
if (!only || only === "눈길") {
// 곁에 1분 서 있을 때 고개를 돌린 시간과 몸이 돈 정도
const stare = await E(() => {
  const g = __play, w = g.world.now, i = w.crew.findIndex((r) => r.id === "bram"), f = w.folks[i], t = w.crew[i].tasks[0];
  Object.assign(f, { x: t[0], z: t[1], at: 0, path: [], left: 99, stuck: 0 }), Object.assign(w.me, { x: t[0] + 2.4, z: t[1] + 1.2, y: 0, yaw: 0 }), S(2, 3);
  const a = g.folkOf("bram"); let look = 0, turn = 0, y0 = a.group.rotation.y;
  for (let k = 0; k < 360; k++) { for (let j = 0; j < 10; j++) g.tick(); g.draw(1 / 6, 1); if (Math.abs(a.glance[0]) > 0.15) look++; turn = Math.max(turn, Math.abs(a.group.rotation.y - y0)); }
  return { look: look / 360, turn };
});
ok(`곁에 1분 서 있어도 쳐다보는 것은 잠깐이다 (${Math.round(stare.look * 100)}%)`, stare.look > 0.01 && stare.look < 0.25, stare), ok("몸은 돌리지 않는다", stare.turn < 0.1, stare);
// 앞에 서면 멈춰 기다린다. 길을 막은 사람을 밀고 지나가지 않는다
const wait = await E(() => {
  const w = __play.world.now, i = w.crew.findIndex((r) => r.id === "nina"), f = w.folks[i], m = w.me;
  Object.assign(m, { x: f.x, z: f.z + 12 }), (f.stuck = 0), (f.path = []), w.goTo0(w.crew[i], f, (f.at + 1) % 4);
  for (let k = 0; k < 20; k++) w.n++, w.strollAll();
  const [x, z] = f.path[0], d = Math.hypot(x - f.x, z - f.z); Object.assign(m, { x: f.x + ((x - f.x) / d) * 1.2, z: f.z + ((z - f.z) / d) * 1.2, speed: 0 }); m.yaw = Math.atan2(-(f.x - m.x), -(f.z - m.z));
  const a = [f.x, f.z]; for (let k = 0; k < 120; k++) w.n++, w.strollAll(); const held = Math.hypot(f.x - a[0], f.z - a[1]);
  m.yaw += Math.PI; let near = 9; for (let k = 0; k < 600; k++) w.n++, w.strollAll(), (near = Math.min(near, Math.hypot(f.x - m.x, f.z - m.z)));
  return { held, near };
});
ok("앞에 서서 보면 멈춰 기다린다", wait.held < 0.05, wait), ok("사람을 밀고 지나가지 않는다", wait.near > 0.6, wait);
}
if (dir) {
  const shots = await E(() => __play.world.now.crew.flatMap((r, i) => r.tasks.map((t, k) => [i, k, r.id, t[3]])));
  for (const [i, k, id] of shots.filter((q) => !process.argv[4] || process.argv[4].split(",").includes(q[2]))) {
    await E(([i, k]) => { const g = __play, w = g.world.now, f = w.folks[i], t = w.crew[i].tasks[k], room = w.roofed(t[0]); Object.assign(f, { x: t[0], z: t[1], at: k, path: [], left: 99, stuck: 0 }), w.seatFolks(); g.dist = 15; const s = [[1.2, 0.3], [-1.2, 0.3], [0.3, 1.2], [0.3, -1.2]].map(([a, c]) => w.walls.settle(t[0] + a, t[1] + c, 0.43)).sort((a, c) => Math.abs(Math.hypot(a[0] - t[0], a[1] - t[1]) - 1.2) - Math.abs(Math.hypot(c[0] - t[0], c[1] - t[1]) - 1.2))[0]; Object.assign(w.me, { x: s[0], z: s[1], y: 0, yaw: 0 }); S(30, 1); for (let q = 0; q < 4; q++) S(3, 2); }, [i, k]);
    if (k === 0) await new Promise((r) => setTimeout(r, 1500)), await E(() => S(3, 3));
    await p.screenshot({ path: `${dir}/${id}-${k}.png` });
  }
}
console.log(bad ? `실패 ${bad}` : "모두 통과"), await b.close(), process.exit(bad ? 1 : 0);
