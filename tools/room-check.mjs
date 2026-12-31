// 집과 가게 안: 가구가 겹치지 않는가, 자리마다 걸어서 닿는가, 문으로 드나드는가, 비와 추위를 막는가, 잠, 깜빡임 (먼저 빌드한다. 1분쯤).
// 이름을 주면 그 일만 한다: 배치, 드나들기, 가구, 깜빡임. 깜빡임 뒤에 방의 번호 둘을 주면 그 사이만 (깜빡임 0 6).
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4198", [only, from = "0", to = "99"] = process.argv.slice(2);
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort", ...(process.env.DIST ? ["--outDir", process.env.DIST] : [])], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 420, height: 270 } }), errors = [];
p.on("pageerror", (e) => errors.push(e.message)), p.on("console", (e) => e.type() === "error" && errors.push(e.text().slice(0, 200)));
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 60000 }), await p.evaluate(() => window.__play.ready);
let bad = 0;
const ok = (name, pass, more = "") => (pass || bad++, console.log(pass ? "통과" : "실패", name, pass ? "" : more));
await p.evaluate(() => {
  const g = window.__play;
  g.begin(), g.hold(true), g.renderer.setPixelRatio(1);
  const w = g.world.now;
  (w.clock = 720), (w.flowing = false), (w.forced = "sun");
  window.S = (n, d = 1, f = () => ({})) => { for (let i = 0; i < n; i++) g.tick(f(i)); for (let i = 0; i < d; i++) g.draw(0.1, 1); };
  window.INS = w.places.filter((q) => q.way === "in"), window.OUTS = w.places.filter((q) => q.way === "out");
});
if (!only || only === "배치") {
  ok("가구와 벽이 겹치지 않는다", ...(await p.evaluate(() => { const l = window.__play.inside.clashes(); return [!l.length, l.slice(0, 8).join(" / ")]; })));
  // 문에서 걸어 갈 수 있는 자리를 모두 칠한 뒤, 거기서 할 일이 손에 닿는지 본다
  const far = await p.evaluate(() => {
    const g = window.__play, w = g.world.now, m = w.me, out = [];
    for (const o of window.OUTS) {
      const seen = new Map(), todo = [[0, 0]];
      while (todo.length) {
        const [i, j] = todo.pop(), k = `${i},${j}`, x = o.x + i * 0.2, z = o.z - 0.8 + j * 0.2;
        if (seen.has(k)) continue;
        const [a, c] = w.walls.settle(x, z, 0.26, 0, 1.8, 0.4), clear = Math.hypot(a - x, c - z) <= 0.05;
        seen.set(k, clear ? [x, z] : null);
        if (clear) todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      const free = [...seen.values()].filter(Boolean), room = w.places.filter((q) => q !== o && Math.abs(q.x - o.x) < 20 && q.x > 260);
      if (free.length < 60) out.push(`${o.x} 걸을 데가 좁다 ${free.length}`);
      for (const q of room) {
        const hit = free.some(([x, z]) => { if (Math.hypot(q.x - x, q.z - z) > q.r + 1.2) return false; Object.assign(m, { x, z, y: 0, yaw: Math.atan2(x - q.x, z - q.z) }); return w.targets(m).some((t) => t.place === q); });
        if (!hit) out.push(`${q.kind} ${q.name} ${(q.x - o.x).toFixed(1)},${(q.z - o.z).toFixed(1)}`);
        if (q.kind === "seat") { const [a, c] = w.walls.settle(q.to[0], q.to[1], 0.26, 0, 1.8, 0.4); if (Math.hypot(a - q.to[0], c - q.to[1]) > 0.12) out.push(`일어설 자리가 막힘 ${q.name} ${(q.x - o.x).toFixed(1)},${(q.z - o.z).toFixed(1)}`); }
      }
    }
    return out;
  });
  ok("방마다 사람, 의자, 침대, 살펴볼 것에 걸어서 닿는다", !far.length, far.join(" / "));
}
if (!only || only === "드나들기") {
  const r = await p.evaluate(() => {
    const g = window.__play, w = g.world.now, m = w.me, no = [], T = (n, f = () => ({})) => { for (let i = 0; i < n; i++) { const q = f(i); q.deed ? w.travel(m, q.at.x, q.at.z) : 0; g.tick(); } };
    for (const [i, q] of window.INS.entries()) {
      Object.assign(m, { x: q.x, z: q.z + 0.6, y: 0, yaw: 0 }), g.draw(0.1, 1);
      const list = w.targets(m).find((t) => t.place === q);
      if (!list) { no.push(`${q.name} 문에 닿지 않는다`); continue; }
      T(1, () => ({ deed: 1, at: q })), g.draw(0.1, 1);
      if (!w.roofed(m.x) || g.inside.room?.name !== q.name) no.push(`${q.name} 들어가지지 않는다`);
      T(20);
      const [d, who] = g.sunk(); if (d > 0.03) no.push(`${q.name} 안에서 파고든다 ${who}`);
      T(1, () => ({ deed: 1, at: window.OUTS[i] })), T(20), g.draw(0.1, 1);
      if (w.roofed(m.x) || Math.hypot(m.x - q.x, m.z - q.z) > 2.2) no.push(`${q.name} 나와지지 않는다 ${m.x.toFixed(1)},${m.z.toFixed(1)}`);
      const [e, wh] = g.sunk(); if (e > 0.03) no.push(`${q.name} 밖에서 파고든다 ${wh}`);
    }
    // 비 오는 날 집 안
    const home = window.OUTS[0], out = {};
    (w.forced = "storm"), Object.assign(m, { x: home.x, z: home.z - 1, yaw: 0 }), (m.state.wet = 0), T(240), g.draw(0.1, 1);
    out.마르다 = m.state.wet === 0, out.따뜻하다 = m.feels >= 18, out.비가안보인다 = !g.weather.group.visible;
    w.leap(3), (w.clock = 400), (w.forced = "blizzard"), T(120), (out.겨울에도 = m.feels >= 18 && m.cold < 0.05), g.draw(0.1, 1);
    // 침대에서 자고 침대 곁에서 깬다
    const bed = w.places.find((q) => q.kind === "door"), day = w.day;
    Object.assign(m, { x: bed.x, z: bed.z + 0.9, yaw: 0 }), T(1), w.rest(m), T(3), (out.잔다 = w.day === day + 1 && w.roofed(m.x) && Math.hypot(m.x - bed.x, m.z - bed.z) < 1.5), g.endNight(), g.draw(0.1, 1), (out.깬자리 = g.sunk()[0] < 0.03);
    // 방 안에서 저장하고 이어 한다
    const s = JSON.parse(JSON.stringify(w.save())), x = m.x; w.load(s), g.tick(), (out.이어한다 = Math.abs(w.me.x - x) < 0.3);
    return { no, out };
  });
  ok("모든 문으로 드나든다", !r.no.length, r.no.join(" / "));
  for (const [k, v] of Object.entries(r.out)) ok(k, v);
}
if (!only || only === "가구") {
  // 진짜 키와 마우스로 의자를 집어 돌려서 옮긴다
  await p.setViewportSize({ width: 900, height: 560 });
  await p.evaluate(() => { const g = window.__play, w = g.world.now, m = w.me, c = w.pieces.find((q) => q.k === "chair"); Object.assign(m, { x: c.x - 0.9, z: c.z, y: 0, yaw: -Math.PI / 2 }), S(2, 12); });
  const tag = await p.evaluate(() => document.querySelector("#focus").innerText);
  ok("의자 곁에서 앉기와 옮기기가 보인다", /앉기/.test(tag) && /옮기기/.test(tag), tag);
  await p.keyboard.down("KeyG"), await p.evaluate(() => S(3)), await p.keyboard.up("KeyG"), await p.evaluate(() => S(50, 4));
  const held = await p.evaluate(() => { const g = window.__play, w = g.world.now; return { now: g.bag.now, bag: w.me.bag.chair, left: w.pieces.some((q) => q.k === "chair") }; });
  ok("G로 집으면 바로 손에 잡힌다", held.now === "chair" && held.bag === 1 && !held.left, JSON.stringify(held));
  const at = await p.evaluate(() => { const g = window.__play, m = g.world.now.me, v = g.camera.position.clone().set(m.x - 1.6, 0, m.z + 1).project(g.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight, m.x - 1.6, m.z + 1]; });
  await p.mouse.move(at[0], at[1]), await p.evaluate(() => S(2, 2)), await p.keyboard.press("KeyR"), await p.evaluate(() => S(2, 2));
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/ware-ghost.png` });
  await p.mouse.down(), await p.evaluate(() => S(3)), await p.mouse.up(), await p.evaluate(() => S(60, 4));
  const set = await p.evaluate(() => { const w = window.__play.world.now, q = w.pieces.find((k) => k.k === "chair"); return q && { x: q.x, z: q.z, turn: q.turn, bag: w.me.bag.chair }; });
  ok("돌려서 가리킨 데에 놓는다", set && Math.hypot(set.x - at[2], set.z - at[3]) < 0.25 && Math.abs(set.turn - Math.PI / 4) < 0.01 && set.bag === 0, JSON.stringify([set, at]));
  // 온갖 가구를 아무 데나 놓아 본다: 서로 파고들지 않고, 문까지 걸어 나갈 수 있고, 사람이 끼지 않는다
  const mess = await p.evaluate(() => {
    const g = window.__play, w = g.world.now, m = w.me, h = w.home, kinds = ["bed", "bedRed", "table", "chair", "stool", "dresser", "wardrobe", "bookcase", "counter", "hearth", "houseplant", "rug", "rugBlue", "rugGreen", "picture", "pictureSea", "sconce"];
    let r = 7; const R = () => (r = (r * 48271) % 2147483647) / 2147483647, out = [];
    let laid = 0;
    for (let i = 0; i < 160; i++) {
      const k = kinds[Math.floor(R() * kinds.length)]; Object.assign(m, { x: h.door, z: h.z1 - 1.4 }), (m.bag[k] = 1);
      const n = w.pieces.length; w.setPiece(m, k, [h.x0 + R() * 9, h.z0 + R() * 7], Math.floor(R() * 8) * Math.PI / 4), (laid += w.pieces.length - n), (m.bag[k] = 0);
      if (R() < 0.12) { const q = w.pieces[Math.floor(R() * w.pieces.length)]; w.takePiece(m, q.x, q.z); }
    }
    S(4, 3); const [d, who] = g.sunk(); if (d > 0.03) out.push(`사람이 파고든다 ${who} ${d}`);
    if (g.inside.count() !== w.pieces.length) out.push(`그린 수 ${g.inside.count()} 가구 ${w.pieces.length}`);
    for (const q of w.wakes(4)) { const [a, c] = w.walls.settle(...q, 0.26, 0, 1.8, 0.4); if (Math.hypot(a - q[0], c - q[1]) > 0.05) out.push("깨는 자리가 막혔다"); }
    return [laid, out];
  });
  ok(`아무렇게나 놓아도 (${mess[0]}번) 파고들거나 갇히지 않는다`, mess[0] > 12 && !mess[1].length, JSON.stringify(mess));
  await new Promise((r) => setTimeout(r, 900)), await p.evaluate(() => S(2, 6));
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/ware-mess.png` });
}
if (!only || only === "깜빡임") {
  const l = await p.evaluate(async ([from, to]) => {
    const g = window.__play, w = g.world.now, m = w.me, gl = g.renderer.getContext(), cam = g.camera, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, out = [];
    const grab = () => { g.renderer.render(g.scene, cam); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    for (const [i, o] of window.OUTS.entries()) if (i >= +from && i < +to) {
      Object.assign(m, { x: o.x, z: o.z - 1.4, y: 0, yaw: 0 }), S(1, 2), await new Promise((r) => setTimeout(r, 400));
      for (let q = 0; q < 4; q++) for (const pitch of [0.56, 0.76]) {
        (g.gaze.yaw = 0.73 + q * 1.571), (g.gaze.pitch = pitch), S(1, 4);
        const near = cam.near, f = [2, 2.6, 3.3].map((k) => ((cam.near = k), cam.updateProjectionMatrix(), grab()));
        (cam.near = near), cam.updateProjectionMatrix();
        let n = 0;
        for (let k = 0; k < f[0].length; k += 4) if (f.slice(1).some((d) => Math.abs(d[k] - f[0][k]) + Math.abs(d[k + 1] - f[0][k + 1]) + Math.abs(d[k + 2] - f[0][k + 2]) > 40)) n++;
        out.push([n, i, q, pitch]);
      }
    }
    return out.sort((a, b) => b[0] - a[0]);
  }, [from, to]);
  ok(`장면 ${l.length}개에서 깜빡임이 20픽셀을 넘지 않는다 (가장 큰 것 ${l[0][0]})`, l[0][0] <= 20, JSON.stringify(l.slice(0, 6)));
}
ok("오류 없음", !errors.length, errors.slice(0, 3).join(" / "));
await b.close(), server.kill(), process.exit(bad ? 1 : 0);
