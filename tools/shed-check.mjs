// 닭장을 진짜 키로 짓는다: 가방에서 골라 비추고, 돌리고, 놓고, 문을 여닫고, 들어가면 지붕이 걷히고, 안에서 돌아다니고, 깜빡이지 않는다. 먼저 빌드한다. 1분쯤 걸린다.
//   node tools/shed-check.mjs [짓기 | 깜빡임]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4195", only = process.argv[2], shot = process.env.SHOT;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", port, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: only === "깜빡임" ? { width: 420, height: 270 } : { width: 900, height: 560 } });
let bad = 0;
const ok = (n, c, v) => (c || bad++, console.log(c ? "통과" : "실패", n, c ? "" : JSON.stringify(v))), E = (f, a) => p.evaluate(f, a), wait = (ms) => p.waitForTimeout(ms);
p.on("pageerror", (e) => ok(`오류 ${e.message}`, false));
await p.goto(`http://localhost:${port}/play.html`, { timeout: 90000 }), await E(() => window.__play.ready);
await E(() => {
  const g = __play; g.begin(), g.hold(true), g.renderer.setPixelRatio(1);
  const w = g.world.now, m = w.me; (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (g.dist = 15);
  // 둘레를 치운다
  const cx = 26.5, cz = 24.5, r = 8;
  for (const o of w.bodies) if (!o.life && o.gone <= 0 && Math.abs(o.x - cx) < r && Math.abs(o.z - cz) < r) w.lose(o, "harvest"), (o.until = 1e9);
  g.farm.fixed.forEach((f, n) => Math.abs(f.thing.x - cx) < r && Math.abs(f.thing.z - cz) < r && g.farm.pose(n, 0)), g.farm.wild.forEach((f, n) => Math.abs(f.spot[0] - cx) < r && Math.abs(f.spot[2] - cz) < r && g.farm.grow(n, 0));
  const V = g.scene.position.constructor;
  window.at = (x, z) => { const v = new V(x, 0, z).project(g.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; };
  window.S = (n, d = 1) => { for (let i = 0; i < n; i++) { g.tick(); if (i % 6 === 5) g.draw(0.1, 1); } for (let i = 0; i < d; i++) g.draw(0.1, 1); };
  window.put = (x, z, yaw = 0) => { Object.assign(m, { x, z, y: 0, yaw, gx: 0, gz: 0 }), S(6); };
  put(26, 28.6);
});
if (only !== "깜빡임") {
  // 느린 컴퓨터에서 길게 누른 것으로 읽히지 않게, 누르고 떼는 사이에는 그리지 않는다
  const key = async (k, n = 60) => { await E((k) => { const go = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: k, bubbles: true })); go("keydown"), __play.tick(), go("keyup"); }, k); await E((n) => S(n), n); };
  await E(() => { const g = __play; (g.world.now.me.bag.coop = 1), (g.bag.slots[5] = "coop"), g.bag.pick(5), S(6, 4); });
  const [ax, ay] = await E(() => at(26.5, 24.6)); await p.mouse.move(ax, ay), await E(() => S(6, 3)), await wait(1500), await E(() => S(6, 4));
  ok("놓는 법이 뜬다", (await p.textContent("#offer")).includes("닭장 세우기"), await p.textContent("#offer"));
  if (shot) await p.screenshot({ path: `${shot}-1.png` });
  await key("KeyR", 6);
  if (shot) await E(() => S(2, 4)), await p.screenshot({ path: `${shot}-2.png` });
  for (let i = 0; i < 3; i++) await key("KeyR", 6);
  await p.mouse.down(), await E(() => S(3)), await p.mouse.up(), await E(() => S(60, 6));
  let s = await E(() => { const w = __play.world.now, q = w.sheds[0]; return { q: q && [q.x, q.z, q.turn, q.gone], bag: w.me.bag.coop }; });
  ok("한 번 누르면 놓인다 (네 번 돌리면 제 방향)", s.bag === 0 && s.q && s.q.join() === "26.5,24.5,0,0", s);
  await E(() => { __play.bag.pick(0); const w = __play.world.now, [x, z] = w.doorOf(w.sheds[0], 0.9); put(x, z), S(6, 3); });
  ok("문 앞에 안내가 뜬다", (await p.textContent("#focus")).includes("문 열기"), await p.textContent("#focus"));
  await key("KeyF", 50); ok("F로 문이 열린다", await E(() => __play.world.now.sheds[0].open));
  const list = await E(() => { const w = __play.world.now; return w.targets(w.me)[0].list.map((o) => [o.deed, o.ok]); }); ok("밖에서는 옮기기도 고를 수 있다", JSON.stringify(list).includes('["unset",true]'), list);
  await E(() => { const g = __play; g.controls.read = () => ({ x: Math.sin(0), y: 0, run: false, high: true, skill: -1, shove: false, eat: false, halt: false, use: false, roll: false, jump: false }); delete g.controls.read; const w = g.world.now, [x, z] = w.doorOf(w.sheds[0], -1.2); put(x, z), S(30, 10); });
  if (shot) await wait(500), await E(() => S(4, 6)), await p.screenshot({ path: `${shot}-3.png` });
  // 안에서 마구 움직인다: 벽과 안의 것을 파고들지 않고, 닫혀 있으면 나가지 못한다
  await key("KeyF", 50); ok("안에서도 닫힌다", !(await E(() => __play.world.now.sheds[0].open)));
  const walk = await E(() => { const g = __play, w = g.world.now, m = w.me, bad = []; let r = 11, deep = 0; const R = () => (r = (r * 48271) % 2147483647) / 2147483647; for (let k = 0; k < 6000; k++) { if (k % 30 === 0) { const a = R() * 6.28, jump = R() < 0.3, roll = R() < 0.15; g.controls.read = () => ({ x: Math.cos(a), y: Math.sin(a), run: true, high: true, skill: -1, shove: false, eat: false, halt: false, use: false, roll, jump }); } g.tick(); const d = g.sunk()[0]; (deep = d > 0.05 ? deep + 1 : 0) > 6 && bad.push(["끼임", m.x, m.y, m.z]); if (!w.housed(m.x, m.z)) bad.push(["밖", m.x, m.z]); } delete g.controls.read; return bad.slice(0, 4); });
  ok("안에서 마구 움직여도 끼이거나 벽을 넘지 않는다", !walk.length, walk);
}
if (only !== "짓기") {
  const l = await E(async () => {
    const g = __play, w = g.world.now, gl = g.renderer.getContext(), cam = g.camera, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [];
    const grab = () => { g.renderer.render(g.scene, cam); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    for (const turn of [0, 1]) {
      for (const q of w.sheds) w.lose(q, "harvest");
      const s = w.setTile("coop", 26.5, 24.5, undefined, turn);
      for (const [n, far] of [["밖", 1.6], ["안", -1.3]]) {
        const [x, z] = w.doorOf(s, far); put(x, z), S(1, 8), await new Promise((r) => setTimeout(r, 900)), S(1, 12);
        for (let q = 0; q < 4; q++) { (g.gaze.yaw = 0.73 + q * 1.571), S(1, 9); const near = cam.near, f = [2, 2.6, 3.3].map((k) => ((cam.near = k), cam.updateProjectionMatrix(), grab())); (cam.near = near), cam.updateProjectionMatrix(); let c = 0; for (let k = 0; k < f[0].length; k += 4) if (f.slice(1).some((d) => Math.abs(d[k] - f[0][k]) + Math.abs(d[k + 1] - f[0][k + 1]) + Math.abs(d[k + 2] - f[0][k + 2]) > 40)) c++; out.push([c, n, turn, q]); }
      }
    }
    return out.sort((a, b) => b[0] - a[0]);
  });
  ok(`장면 ${l.length}개에서 깜빡임이 20픽셀을 넘지 않는다 (가장 큰 것 ${l[0][0]})`, l[0][0] <= 20, l.slice(0, 6));
}
console.log(bad ? `실패 ${bad}` : "모두 통과"), await b.close(), process.exit(bad ? 1 : 0);
