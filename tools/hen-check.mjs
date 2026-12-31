// 닭을 진짜 키로 기른다: 목장에서 고르고, 다음 날 받고, 모이통을 채우고, 계란을 꺼내고, 쓰다듬는다. 하루를 빨리 돌려 끼이거나 파고드는 닭이 없는지도 본다. 먼저 빌드한다. 1분쯤 걸린다.
//   node tools/hen-check.mjs [기르기 | 하루 | 깜빡임]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4194", only = process.argv[2];
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", port, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: only === "깜빡임" ? { width: 420, height: 270 } : { width: 900, height: 560 } });
let bad = 0;
const ok = (n, c, v) => (c || bad++, console.log(c ? "통과" : "실패", n, c ? "" : JSON.stringify(v))), E = (f, a) => p.evaluate(f, a);
p.on("pageerror", (e) => ok(`오류 ${e.message}`, false));
await p.goto(`http://localhost:${port}/play.html`, { timeout: 90000 }), await E(() => window.__play.ready);
await E((shown) => {
  const g = __play; g.begin(), g.hold(true), g.renderer.setPixelRatio(1);
  const w = g.world.now, m = w.me; (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (w.called = w.day), (w.money = 1000);
  if (!shown) g.renderer.render = () => {};
  const cx = 26.5, cz = 24.5, r = 9;
  for (const o of w.bodies) if (!o.life && o.gone <= 0 && Math.abs(o.x - cx) < r && Math.abs(o.z - cz) < r) w.lose(o, "harvest"), (o.until = 1e9);
  g.farm.fixed.forEach((f, n) => Math.abs(f.thing.x - cx) < r && Math.abs(f.thing.z - cz) < r && g.farm.pose(n, 0));
  window.S = (n, d = 1) => { for (let i = 0; i < n; i++) { g.tick(); if (!shown && i % 6 === 5) g.draw(0.1, 1); } for (let i = 0; i < d; i++) g.draw(0.1, 1); };
  window.put = (x, z, yaw = 0) => { Object.assign(m, { x, z, y: 0, yaw, gx: 0, gz: 0 }), S(6); };
  window.F = () => { const t = document.querySelector("#focus"); return t.hidden ? "" : t.innerText.replace(/\n/g, " "); };
}, only === "깜빡임");
if (!only || only === "기르기") {
  const key = async (k, n = 60) => { await E((k) => { const go = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: k, bubbles: true })); go("keydown"), __play.tick(), go("keyup"); }, k); await E((n) => S(n), n); };
  const near = (male) => E((male) => { const w = __play.world.now, h = w.solid.find((o) => o.life?.kept && !o.life.hen && o.kind === "chicken" && o.gone <= 0 && !!o.life.male === male); Object.assign(h.life, { mood: "idle", t: 0, wait: 99, path: [] }), Object.assign(h, { x: 131, z: 29, vx: 0, vz: 0 }), put(131, 29.8, 0), Object.assign(h.life, { mood: "idle", t: 0, wait: 99, path: [] }), S(2); return F(); }, male);
  await E(() => S(3)); let f = await near(false); ok("닭장이 없으면 까닭을 알려 준다", f.includes("암탉 데려오기") && f.includes("닭장을 먼저"), f);
  await E(() => { const w = __play.world.now, s = w.setTile("coop", 26.5, 24.5, undefined, 0); (s.open = true), w.link(s.x, s.z); });
  f = await near(false); ok("값이 보인다", f.includes("150골드"), f); await key("KeyF"); f = await near(true); ok("수탉도 고른다", f.includes("수탉 데려오기"), f); await key("KeyF");
  let s = await E(() => { const w = __play.world.now; return [w.money, w.comers.length]; }); ok("둘을 샀다", s[0] === 1000 - 150 - 120 && s[1] === 2, s);
  await E(() => { const w = __play.world.now; (w.flowing = true), (w.clock = 1559.99), S(3), (w.flowing = false); }); const news = await p.textContent("#nightsum"); ok("아침 소식에 닭이 왔다고 나온다", news.includes("목장에서 닭이 왔다"), news); await E(() => { __play.endNight?.(), S(2); });
  await E(() => { const w = __play.world.now, s = w.sheds[0], c = Math.cos, m = w.me; (w.called = w.day), (m.bag.feed = 12), (s.open = false), w.link(s.x, s.z), (w.clock = 600); put(s.x + 1.3, s.z + 0.2, -Math.PI / 2); }); f = await E(() => F()); ok("모이통에 안내가 뜬다", f.includes("모이 채우기"), f); await key("KeyF"); s = await E(() => { const w = __play.world.now; return [w.sheds[0].feed, w.me.bag.feed]; }); ok("모이를 채운다", s[0] === 12 && s[1] === 0, s);
  await E(() => { const w = __play.world.now, s = w.sheds[0]; s.nests[0].eggs = [[w.day, 1], [w.day, 0]]; for (const o of w.flock()) Object.assign(o, { x: s.x - 1.6, z: s.z + 0.8 }), Object.assign(o.life, { mood: "idle", t: 0, wait: 99, path: [] }); put(s.x + 0.55, s.z - 0.35, 0); }); f = await E(() => F()); ok("둥지에 안내가 뜬다", f.includes("계란 꺼내기"), f); await key("KeyF"); s = await E(() => __play.world.now.me.bag.egg); ok("계란 둘을 꺼낸다", s === 2, s);
  await E(() => { const w = __play.world.now, s = w.sheds[0], h = w.flock()[0]; Object.assign(h, { x: s.x, z: s.z + 0.2 }), Object.assign(h.life, { mood: "idle", t: 0, wait: 99, path: [] }), put(s.x, s.z + 0.95, 0), Object.assign(h.life, { mood: "idle", t: 0, wait: 99, path: [] }), S(1); }); f = await E(() => F()); ok("닭 이름과 쓰다듬기가 뜬다", f.includes("쓰다듬기"), f); await key("KeyF"); s = await E(() => __play.world.now.flock().some((o) => o.life.hen.pet)); ok("쓰다듬는다", s, s);
}
if (!only || only === "하루") {
  // 여섯 마리로 하루를 돌린다: 벽과 물건을 파고들지 않고, 밤에는 모두 들어와 있다
  const day = await E(() => { const g = __play, w = g.world.now, s = w.sheds[0] ?? w.setTile("coop", 26.5, 24.5, undefined, 0), bad = []; for (let i = 0; i < 6; i++) w.hatch0(s.x - 1.4 + i * 0.5, s.z + 0.3, w.day - (i < 4 ? 20 : 1), s.id, i % 3, i === 3, i > 3 ? w.flock()[0].id : undefined); (s.open = true), w.link(s.x, s.z), (s.feed = 20), (s.nests[1] = { eggs: [[w.day - 1, 1]], hen: w.flock().find((o) => !o.life.male && w.ageOf(o) > 9).id, since: w.day }); put(20, 30); (w.clock = 400), (w.flowing = true);
    for (let k = 0; w.clock < 1230 && k < 60000; k++) { g.tick(); w.me.x = 20, w.me.z = 30; if (k % 20 === 0) for (const o of w.flock()) if (!o.life.hen.seat) { const [x, z] = w.walls.settle(o.x, o.z, o.r, o.y, o.h); if (Math.hypot(x - o.x, z - o.z) > 0.06) bad.push([o.life.hen.name, o.x.toFixed(2), o.z.toFixed(2), o.life.mood]); } }
    w.flowing = false; return [bad.slice(0, 5), w.flock().filter((o) => w.housed(o.x, o.z) !== s).map((o) => [o.life.hen.name, o.x, o.z, o.life.mood, w.ageOf(o)]), w.flock().filter((o) => o.life.hen.fed || o.life.hen.out > 90).length, w.flock().length, s.nests.map((n) => n.eggs.length)]; });
  ok("하루 동안 벽과 물건을 파고들지 않는다", !day[0].length, day[0]), ok("밤에는 모두 닭장에 들어와 있다", !day[1].length, day[1]), ok("모두 배를 채웠다", day[2] === day[3], day);
}
if (!only || only === "깜빡임") {
  const l = await E(async () => {
    const g = __play, w = g.world.now, gl = g.renderer.getContext(), cam = g.camera, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [];
    const grab = () => { g.renderer.render(g.scene, cam); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    const s = w.setTile("coop", 26.5, 24.5, undefined, 0); (s.open = true), w.link(s.x, s.z), (s.feed = 20), (g.dist = 13);
    for (let i = 0; i < 8; i++) w.hatch0(s.x - 1.8 + i * 0.45, s.z + 0.4, w.day - (i < 5 ? 20 : 1), s.id, i % 3, i === 4, i > 4 ? w.flock()[0].id : undefined);
    s.nests.forEach((n) => (n.eggs = [[1, 1], [1, 0], [1, 1], [1, 0]])), Object.assign(s.nests[2], { hen: w.flock()[1].id, since: w.day });
    for (const [n, clock, x, z] of [["낮", 700, 26, 28.4], ["밤", 1200, 26.4, 25.1]]) {
      (w.clock = clock), put(x, z), S(60 * 30, 6), await new Promise((r) => setTimeout(r, 900)), S(1, 12);
      for (let q = 0; q < 4; q++) { (g.gaze.yaw = 0.73 + q * 1.571), S(1, 9); const near = cam.near, f = [2, 2.6, 3.3].map((k) => ((cam.near = k), cam.updateProjectionMatrix(), grab())); (cam.near = near), cam.updateProjectionMatrix(); let c = 0; for (let k = 0; k < f[0].length; k += 4) if (f.slice(1).some((d) => Math.abs(d[k] - f[0][k]) + Math.abs(d[k + 1] - f[0][k + 1]) + Math.abs(d[k + 2] - f[0][k + 2]) > 40)) c++; out.push([c, n, q]); }
    }
    return out.sort((a, b) => b[0] - a[0]);
  });
  ok(`장면 ${l.length}개에서 깜빡임이 20픽셀을 넘지 않는다 (가장 큰 것 ${l[0][0]})`, l[0][0] <= 20, l.slice(0, 6));
}
console.log(bad ? `실패 ${bad}` : "모두 통과"), await b.close(), process.exit(bad ? 1 : 0);
