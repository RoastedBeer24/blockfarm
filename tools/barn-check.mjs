// 염소와 양을 진짜 키로 기른다: 목장에서 고르고, 다음 날 받고, 건초통과 물통을 채우고, 젖을 짜고, 털을 깎고, 헌 짚을 치운다. 하루를 빨리 돌려 끼이거나 파고드는 것이 없는지도 본다. 먼저 빌드한다. 1분쯤 걸린다.
//   node tools/barn-check.mjs [기르기 | 하루 | 깜빡임]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4193", only = process.argv[2];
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
  const w = g.world.now, m = w.me; (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (w.called = w.day), (w.money = 2000);
  if (!shown) g.renderer.render = () => {};
  const cx = 26.5, cz = 24.5, r = 11;
  for (const o of w.bodies) if (!o.life && o.gone <= 0 && Math.abs(o.x - cx) < r && Math.abs(o.z - cz) < r) w.lose(o, "harvest"), (o.until = 1e9);
  g.farm.fixed.forEach((f, n) => Math.abs(f.thing.x - cx) < r && Math.abs(f.thing.z - cz) < r && g.farm.pose(n, 0));
  window.S = (n, d = 1) => { for (let i = 0; i < n; i++) { g.tick(); if (!shown && i % 6 === 5) g.draw(0.1, 1); } for (let i = 0; i < d; i++) g.draw(0.1, 1); };
  window.put = (x, z, yaw = 0) => { Object.assign(m, { x, z, y: 0, yaw, gx: 0, gz: 0 }), S(6); };
  window.F = () => { const t = document.querySelector("#focus"); return t.hidden ? "" : t.innerText.replace(/\n/g, " "); };
}, only === "깜빡임");
if (!only || only === "기르기") {
  const key = async (k, n = 90) => { await E((k) => { const go = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: k, bubbles: true })); go("keydown"), __play.tick(), go("keyup"); }, k); await E((n) => S(n), n); };
  const near = (kind, male) => E(([kind, male]) => { const w = __play.world.now, h = w.solid.find((o) => o.life?.kept && !o.life.stock && o.kind === kind && o.gone <= 0 && !!o.life.male === male), still = () => Object.assign(h.life, { mood: "idle", t: 0, wait: 99, path: [] }); still(), Object.assign(h, { x: 115, z: 9, vx: 0, vz: 0 }), put(115, 10, 0), still(), S(2); return F(); }, [kind, male]);
  const inBarn = (u, v, yaw = 0) => E(([u, v, yaw]) => { const s = __play.world.now.sheds[0]; put(s.x + u, s.z + v, yaw); return F(); }, [u, v, yaw]);
  await E(() => S(3)); let f = await near("goat", false); ok("외양간이 없으면 까닭을 알려 준다", f.includes("암염소 데려오기") && f.includes("외양간을 먼저"), f);
  await E(() => { const w = __play.world.now, s = w.setTile("barn", 26.5, 24.5, undefined, 0); (s.open = true), w.link(s.x, s.z); });
  f = await near("goat", false); ok("값이 보인다", f.includes("300골드"), f); await key("KeyF"); f = await near("goat", true); ok("숫염소도 고른다", f.includes("숫염소 데려오기"), f); await key("KeyF"); f = await near("sheep", false); ok("암양을 고른다", f.includes("암양 데려오기"), f); await key("KeyF");
  let s = await E(() => { const w = __play.world.now; return [w.money, w.comers.length]; }); ok("셋을 샀다", s[0] === 2000 - 300 - 240 - 350 && s[1] === 3, s);
  await E(() => { const w = __play.world.now; (w.flowing = true), (w.clock = 1559.99), S(3), (w.flowing = false); }); const news = await p.textContent("#nightsum"); ok("아침 소식에 동물이 왔다고 나온다", news.includes("목장에서 온 동물"), news); await E(() => { __play.endNight?.(), S(2); });
  await E(() => { const w = __play.world.now, s = w.sheds[0], m = w.me; (w.called = w.day), (m.bag.hay = 12), (m.can = 12), (s.open = false), w.link(s.x, s.z), (w.clock = 600); window.pin = (kind, u, v) => { for (const o of w.herds()) { const at = o.kind === kind && !o.life.male ? [u, v] : [o.kind === "goat" ? -2.6 : 2.6, 1.5]; Object.assign(o, { x: s.x + at[0], z: s.z + at[1], vx: 0, vz: 0 }), Object.assign(o.life, { mood: "idle", t: 0, wait: 999, path: [] }); } }; pin("", 0, 0); });
  f = await inBarn(-1.5, -1.2); ok("건초통에 안내가 뜬다", f.includes("먹이 채우기"), f); await key("KeyF"); f = await inBarn(1.78, -1.2); ok("물통에 안내가 뜬다", f.includes("물통 채우기"), f); await key("KeyF"); s = await E(() => { const w = __play.world.now; return [w.sheds[0].feed, w.sheds[0].water, w.me.can]; }); ok("건초와 물을 채운다", s[0] === 12 && s[1] > 5 && s[2] < 12, s);
  await E(() => { pin("goat", 0, 0); for (const o of __play.world.now.herds()) o.life.stock.pet = true; }); f = await inBarn(0, 0.95); ok("양동이가 없으면 까닭을 알려 준다", f.includes("젖 짜기") && f.includes("양동이가 있어야"), f); await E(() => { __play.world.now.me.bag.pail = 1; pin("goat", 0, 0); }); await inBarn(0, 0.95); await key("KeyF", 110); s = await E(() => __play.world.now.me.bag.milk); ok("젖을 짠다", s >= 1, s);
  await E(() => { __play.world.now.me.bag.shears = 1; pin("sheep", 0, 0); }); f = await inBarn(0, 0.95); ok("털 깎기가 뜬다", f.includes("털 깎기"), f); await key("KeyF", 110); s = await E(() => { const w = __play.world.now; return [w.me.bag.wool, w.shorn(w.herds().find((o) => o.kind === "sheep"))]; }); ok("털을 깎는다", s[0] >= 2 && s[1], s);
  await E(() => { pin("sheep", 0, 0); for (const o of __play.world.now.herds()) o.life.stock.pet = false; }); f = await inBarn(0, 0.95); ok("이름과 쓰다듬기가 뜬다", f.includes("쓰다듬기"), f); await key("KeyF"); s = await E(() => __play.world.now.herds().some((o) => o.life.stock.pet)); ok("쓰다듬는다", s, s);
  await E(() => { pin("", 0, 0); __play.world.now.sheds[0].dung = 5; }); f = await inBarn(0, 1.2); ok("헌 짚 치우기가 뜬다", f.includes("헌 짚 치우기"), f); await key("KeyF"); s = await E(() => { const w = __play.world.now; return [w.sheds[0].dung, w.me.bag.litter]; }); ok("헌 짚을 치운다", s[0] === 0 && s[1] === 5, s);
}
if (!only || only === "하루") {
  // 여덟 마리로 하루를 돌린다: 벽과 물건을 파고들지 않고, 서로 겹쳐 눕지 않고, 밤에는 모두 들어와 있다
  const day = await E(() => { const g = __play, w = g.world.now; for (const o of w.herds()) o.gone = 1e9; for (const o of w.sheds) w.lose(o, "harvest"); const s = w.setTile("barn", 26.5, 24.5, undefined, 0), bad = [], at = [[-2.6, 0], [2.6, 0], [-2.6, 1.45], [2.6, 1.45], [-1.45, 0.75], [1.45, 0.75], [0, 0.4], [0, 1.6]]; let first; at.forEach(([u, v], i) => { const b = w.raise0(i % 2 ? "sheep" : "goat", s.x + u, s.z + v, w.day - (i < 6 ? 20 : 1), s.id, i % 2, i === 2, i === 6 ? first.id : undefined); first ??= b; }); (s.open = true), w.link(s.x, s.z), (s.feed = 30), (s.water = 30); put(20, 32); (w.clock = 400), (w.flowing = true);
    for (let k = 0; w.clock < 1240 && k < 60000; k++) { g.tick(); w.me.x = 20, w.me.z = 32; if (k % 20 === 0) for (const o of w.herds()) { const [x, z] = w.walls.settle(o.x, o.z, o.r, o.y, o.h); if (Math.hypot(x - o.x, z - o.z) > 0.06) bad.push([o.life.stock.name, o.x.toFixed(2), o.z.toFixed(2), o.life.mood]); } }
    w.flowing = false; const l = w.herds(), near = l.flatMap((a, i) => l.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - 0.05).map((b) => [a.life.stock.name, b.life.stock.name])); return [bad.slice(0, 5), l.filter((o) => w.housed(o.x, o.z) !== s).map((o) => [o.life.stock.name, o.x, o.z, o.life.mood]), l.filter((o) => (o.life.stock.fed || o.life.stock.out > 90) && o.life.stock.drunk).length, l.length, near]; });
  ok("하루 동안 벽과 물건을 파고들지 않는다", !day[0].length, day[0]), ok("밤에는 모두 외양간에 들어와 있다", !day[1].length, day[1]), ok("모두 먹고 마셨다", day[2] === day[3], day), ok("겹쳐 눕지 않는다", !day[4].length, day[4]);
}
if (!only || only === "깜빡임") {
  const l = await E(async () => {
    const g = __play, w = g.world.now, gl = g.renderer.getContext(), cam = g.camera, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [];
    const grab = () => { g.renderer.render(g.scene, cam); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    const s = w.setTile("barn", 26.5, 24.5, undefined, 0); (s.open = true), w.link(s.x, s.z), (s.feed = 20), (s.water = 20), (s.dung = 12), (g.dist = 14);
    for (let i = 0; i < 8; i++) { const b = w.raise0(i % 2 ? "sheep" : "goat", s.x - 2.4 + i * 0.7, s.z + 0.8, w.day - (i < 6 ? 20 : 1), s.id, i % 2, i === 2 || i === 3); b.life.stock.grown = i === 5 ? 0 : 9; }
    for (const [n, clock, x, z] of [["낮", 700, 26, 29.4], ["밤", 1200, 26.4, 25.1]]) {
      (w.clock = clock), put(x, z), S(60 * 30, 6), await new Promise((r) => setTimeout(r, 900)), S(1, 12);
      for (let q = 0; q < 4; q++) { (g.gaze.yaw = 0.73 + q * 1.571), S(1, 9); const near = cam.near, f = [2, 2.6, 3.3].map((k) => ((cam.near = k), cam.updateProjectionMatrix(), grab())); (cam.near = near), cam.updateProjectionMatrix(); let c = 0; for (let k = 0; k < f[0].length; k += 4) if (f.slice(1).some((d) => Math.abs(d[k] - f[0][k]) + Math.abs(d[k + 1] - f[0][k + 1]) + Math.abs(d[k + 2] - f[0][k + 2]) > 40)) c++; out.push([c, n, q]); }
    }
    return out.sort((a, b) => b[0] - a[0]);
  });
  ok(`장면 ${l.length}개에서 깜빡임이 20픽셀을 넘지 않는다 (가장 큰 것 ${l[0][0]})`, l[0][0] <= 20, l.slice(0, 6));
}
console.log(bad ? `실패 ${bad}` : "모두 통과"), await b.close(), process.exit(bad ? 1 : 0);
