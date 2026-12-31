// 목장을 진짜 키로 돌아본다: 마을에서 오가기, 매대, 울타리 문, 먹이로 부르기, 할 일이 있는 자리에 닿는지, 겹침과 끼임, 깜빡임. 먼저 빌드한다. 1분쯤 걸린다.
//   node tools/ranch-check.mjs [걷기 | 깜빡임 [첫 자리 끝 자리]]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4196", [only, from = "0", to = "99"] = process.argv.slice(2);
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
  const w = g.world.now, m = w.me; (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (w.money = 500);
  if (!shown) g.renderer.render = () => {};
  window.S = (n, d = 1) => { for (let i = 0; i < n; i++) { g.tick(); if (!shown && i % 6 === 5) g.draw(0.1, 1); } for (let i = 0; i < d; i++) g.draw(0.1, 1); };
  window.put = (x, z, yaw = 0) => { Object.assign(m, { x, z, y: 0, yaw, gx: 0, gz: 0, sit: null }), S(12); };
}, only === "깜빡임");
if (only !== "깜빡임") {
  // 느린 컴퓨터에서 길게 누른 것으로 읽히지 않게, 누르고 떼는 사이에는 그리지 않는다
  const key = async (k, n = 60) => { await E((k) => { const go = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: k, bubbles: true })); go("keydown"), __play.tick(), go("keyup"); }, k); await E((n) => S(n), n); };
  const st = () => E(() => { const g = __play, w = g.world.now, m = w.me, t = document.querySelector("#focus"); return { x: m.x, z: m.z, money: w.money, bag: { ...m.bag }, store: !!g.store.at, focus: t.hidden ? "" : t.innerText.replace(/\n/g, " "), letter: !document.querySelector("#letter").hidden, shown: g.lands.map((l) => l.farm.group.visible) }; });
  await E(() => put(212.5, 3.6)); let s = await st(); ok("마을의 북쪽 문에서 목장으로 갈 수 있다", s.focus.includes("목장으로 가기"), s);
  await key("KeyF"); s = await st(); ok("문을 열면 목장이다", s.x > 90 && s.x < 146 && s.shown[1] && !s.shown[0], s);
  await E(() => { const q = __play.world.now.places.find((k) => k.id === "marta"); put(q.x, q.z + 1.6); }); s = await st(); ok("주인 앞에서 매대를 볼 수 있다", s.focus.includes("매대") || s.focus.includes("가게") || s.focus.includes("물건"), s.focus);
  await key("KeyF", 4); ok("창이 열린다", (await st()).store, await st());
  await p.click('#store [data-item="hay"]'), await E(() => S(2)), await p.click('#store [data-n="5"]'), await E(() => S(3)); s = await st(); ok("건초 다섯을 산다", s.bag.hay === 5 && s.money < 500, s.money);
  await p.keyboard.press("Escape"); await E(() => S(3)); ok("Esc로 닫는다", !(await st()).store);
  await E(() => put(113.6, 39)); await key("KeyF", 4); s = await st(); ok("안내판을 읽는다", s.letter, s); await p.keyboard.press("Escape"); await E(() => S(3));
  // 양 풀밭의 문으로 걸어 들어간다
  const gate = await E(() => { const g = __play, w = g.world.now, q = w.swings[0], out = []; put(q.x, q.z + 2.6); g.controls.read = () => ({ x: Math.sin(0), y: 0, run: false, high: true, skill: -1 }); delete g.controls.read; out.push(q.open); for (let i = 0; i < 110; i++) { w.me.z > q.z - 2.4 && Object.assign(w.me, { z: w.me.z - 0.045 }); g.tick(); if (i % 5 === 0) g.draw(0.08, 1); if (Math.abs(w.me.z - q.z) < 0.2) out.push(q.open); } S(60); out.push(q.open); return [out[0], out.slice(1, -1).every(Boolean), out.at(-1)]; });
  ok("울타리 문이 열렸다가 닫힌다", !gate[0] && gate[1] && !gate[2], gate);
  const far = await E(() => { const w = __play.world.now, m = w.me, out = []; for (const q of w.places) { if (q.x < 90 || q.x > 150) continue; let hit = false; for (let k = 0; k < 16 && !hit; k++) for (const d of [0.5, 0.9]) { const a = (k / 16) * 6.283, x = q.x + Math.cos(a) * (q.r + d), z = q.z + Math.sin(a) * (q.r + d); if (w.walls.land(x, z) > 0) continue; const [sx, sz] = w.walls.settle(x, z, 0.3, 0, 1.8, 0.45); if (Math.hypot(sx - x, sz - z) > 0.02) continue; Object.assign(m, { x, z, y: 0, yaw: Math.atan2(-(q.x - x), -(q.z - z)) }); if (w.targets(m).some((t) => t.place === q)) { hit = true; break; } } if (!hit) out.push(q.name + q.x); } return out; });
  ok("모든 문, 사람, 의자에 닿는다", !far.length, far);
  for (const i of [0, 1]) { const clash = await E((i) => __play.lands[i].farm.clashes(), i); ok(`겹친 물건 없음 (${i ? "목장" : "마을"})`, !clash.length, clash); }
  // 풀밭과 마당을 마구 걷는다: 끼이지 않고, 밖으로 나가지 않고, 가축과 물건을 파고들지 않는다
  const walk = await E(() => { const g = __play, w = g.world.now, m = w.me, bad = []; let r = 11, deep = 0; const R = () => (r = (r * 48271) % 2147483647) / 2147483647; for (const [x, z] of [[118, 24], [102, 10], [115, 9], [132, 29]]) { put(x, z); for (let k = 0; k < 3000; k++) { if (k % 45 === 0) { const a = R() * 6.28, jump = R() < 0.3; g.controls.read = () => ({ x: Math.cos(a), y: Math.sin(a), run: true, high: true, skill: -1, shove: false, eat: false, halt: false, use: false, roll: false, jump }); } g.tick(); const d = g.sunk()[0]; (deep = d > 0.05 ? deep + 1 : 0) > 6 && bad.push(["끼임", m.x, m.z]); if (m.x < 92 || m.x > 141.5 || m.z > 41.5 || w.walls.land(m.x, m.z) > 0) bad.push(["밖", m.x, m.z]); } } delete g.controls.read; return bad.slice(0, 4); });
  ok("마구 걸어도 끼이거나 밖으로 나가지 않는다", !walk.length, walk);
  const strays = await E(() => { const w = __play.world.now; return w.solid.filter((b) => b.life?.kept && b.gone <= 0 && !w.roams(b.life, b.x, b.z, 0.6)).map((b) => [b.kind, b.x, b.z]); }); ok("가축이 모두 제 풀밭에 있다", !strays.length, strays);
  const stuck = await E(() => { const w = __play.world.now, bad = []; for (const b of w.solid) if (b.life?.kept && b.gone <= 0) { const [x, z] = w.walls.settle(b.x, b.z, b.r, b.y, b.h); if (Math.hypot(x - b.x, z - b.z) > 0.05) bad.push([b.kind, b.x, b.z]); } return bad; }); ok("가축이 물건을 파고들지 않는다", !stuck.length, stuck);
  await E(() => put(116.5, 39.2, Math.PI)); await key("KeyF"); s = await st(); ok("남쪽 문으로 마을에 돌아온다", s.x > 200 && s.shown[0], s);
}
if (only !== "걷기") {
  if (!only) await E(() => { delete __play.renderer.render; });
  const l = await E(async ([from, to]) => {
    const g = __play, w = g.world.now, gl = g.renderer.getContext(), cam = g.camera, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [];
    const grab = () => { g.renderer.render(g.scene, cam); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    for (const [n, x, z] of [["들머리", 116.5, 36], ["마당", 117, 23.6], ["양", 102, 10], ["염소", 115, 9], ["외양간", 131, 16.4], ["닭", 131, 28], ["집", 100, 30], ["마을 북문", 212.5, 5]].slice(+from, +to)) {
      put(x, z), S(1, 3), await new Promise((r) => setTimeout(r, 500));
      for (let q = 0; q < 4; q++) { (g.gaze.yaw = 0.73 + q * 1.571), S(1, 4); const near = cam.near, f = [2, 2.6, 3.3].map((k) => ((cam.near = k), cam.updateProjectionMatrix(), grab())); (cam.near = near), cam.updateProjectionMatrix(); let c = 0; for (let k = 0; k < f[0].length; k += 4) if (f.slice(1).some((d) => Math.abs(d[k] - f[0][k]) + Math.abs(d[k + 1] - f[0][k + 1]) + Math.abs(d[k + 2] - f[0][k + 2]) > 40)) c++; out.push([c, n, q]); }
    }
    return out.sort((a, b) => b[0] - a[0]);
  }, [from, to]);
  ok(`장면 ${l.length}개에서 깜빡임이 20픽셀을 넘지 않는다 (가장 큰 것 ${l[0][0]})`, l[0][0] <= 20, l.slice(0, 6));
}
console.log(bad ? `실패 ${bad}` : "모두 통과"), await b.close(), process.exit(bad ? 1 : 0);
