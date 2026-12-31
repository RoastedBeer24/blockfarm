// 마을을 진짜 키로 돌아본다: 문으로 오가기, 가게와 진료소, 의자, 게시판, 모든 문과 사람에게 닿는지, 겹친 물건과 갇히는 곳. 먼저 빌드한다. 1분쯤 걸린다.
//   node tools/town-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4197";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", port, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 900, height: 560 } });
let bad = 0;
const ok = (n, c, v) => (c || bad++, console.log(c ? "통과" : "실패", n, c ? "" : JSON.stringify(v))), E = (f, a) => p.evaluate(f, a);
p.on("pageerror", (e) => ok(`오류 ${e.message}`, false));
await p.goto(`http://localhost:${port}/play.html`, { timeout: 90000 }), await E(() => window.__play.ready);
await E(() => {
  const g = __play; g.begin(), g.hold(true);
  const w = g.world.now, m = w.me; (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (w.money = 500);
  // 그리기는 비우고 틱을 손으로 돌린다
  g.renderer.render = () => {};
  window.S = (n) => { for (let i = 0; i < n; i++) { g.tick(); if (i % 6 === 5) g.draw(0.1, 1); } g.draw(0.1, 1); };
  window.put = (x, z, yaw = 0) => { Object.assign(m, { x, z, y: 0, yaw, gx: 0, gz: 0, sit: null }), S(12); };
});
const key = async (k, n = 60) => { await p.keyboard.down(k); await E(() => S(3)); await p.keyboard.up(k); await E((n) => S(n), n); };
const st = () => E(() => { const g = __play, w = g.world.now, m = w.me, t = document.querySelector("#focus"); return { x: m.x, z: m.z, y: m.y, money: w.money, hp: m.health, bag: { ...m.bag }, sit: !!m.sit, store: !!g.store.at, focus: t.hidden ? "" : t.innerText.replace(/\n/g, " "), letter: !document.querySelector("#letter").hidden, say: document.querySelector("#say").innerText, town: g.town.group.visible }; });
await E(() => put(52.4, 20.5, -Math.PI / 2)); let s = await st(); ok("농장의 문 앞에서 마을로 갈 수 있다", s.focus.includes("마을로 가기"), s);
await key("KeyF"); s = await st(); ok("문을 열면 마을이다", s.x > 200 && s.town, s);
await E(() => put(221.2, 16.4)); s = await st(); ok("잡화점 주인 앞에서 물건을 볼 수 있다", s.focus.includes("잡화점"), s);
await key("KeyF", 4); ok("창이 열린다", (await st()).store, await st());
const had = (await st()).bag, cost = +(await p.innerText("#store .cost b")).replace("골드", ""), item = await p.getAttribute("#store .slot.on", "data-item");
await p.click('#store [data-n="5"]'); await E(() => S(3)); s = await st(); ok("씨앗 다섯을 바로 산다", s.bag[item] === had[item] + 5 && s.money === 500 - cost * 5, [item, cost, s.money]);
await p.click('#store [data-side="goods"]'), await E(() => S(2)); ok("농장 물건도 판다", (await p.locator("#store .slot").count()) > 5);
await p.keyboard.press("Escape"); await E(() => S(3)); ok("Esc로 닫는다", !(await st()).store);
await E(() => { put(231.9, 15.2), (__play.world.now.me.health = 40), S(4); }), await key("KeyF", 4), await p.click("#store [data-cure]"), await E(() => S(3)); s = await st(); ok("진료소에서 낫는다", s.hp >= 100 && s.money < 500 - cost * 5, s);
await p.keyboard.press("Tab"); await E(() => S(3)); ok("가방 키로도 닫는다", !(await st()).store);
await E(() => put(230.3, 21.7)); await key("KeyF"); s = await st(); ok("긴 의자에 앉는다", s.sit && s.y > 0.4, s);
await key("KeyS", 20); s = await st(); ok("움직이면 일어난다", !s.sit && s.y < 0.05, s);
await E(() => put(224.4, 21.4)); await key("KeyF", 4); s = await st(); ok("게시판을 읽는다", s.letter, s); await p.keyboard.press("Escape"); await E(() => S(3));
const far = await E(() => { const w = __play.world.now, m = w.me, out = []; for (const q of w.places) { if (q.x < 200) continue; let hit = false; for (let k = 0; k < 16 && !hit; k++) for (const d of [0.5, 0.9]) { const a = (k / 16) * 6.283, x = q.x + Math.cos(a) * (q.r + d), z = q.z + Math.sin(a) * (q.r + d); if (w.walls.land(x, z) > 0) continue; const [sx, sz] = w.walls.settle(x, z, 0.3, 0, 1.8, 0.45); if (Math.hypot(sx - x, sz - z) > 0.02) continue; Object.assign(m, { x, z, y: 0, yaw: Math.atan2(-(q.x - x), -(q.z - z)) }); if (w.targets(m).some((t) => t.place === q)) { hit = true; break; } } if (!hit) out.push(q.name + q.x); } return out; });
ok("모든 문, 사람, 의자에 닿는다", !far.length, far);
const clash = await E(() => __play.town.clashes()); ok("겹친 물건 없음", !clash.length, clash);
const walk = await E(() => { const g = __play, w = g.world.now, m = w.me; let r = 11, deep = 0, out = 0; const R = () => (r = (r * 48271) % 2147483647) / 2147483647; put(230, 31); for (let k = 0; k < 9000; k++) { if (k % 45 === 0) { const a = R() * 6.28; g.controls.read = () => ({ x: Math.cos(a), y: Math.sin(a), run: true, high: true, skill: -1, shove: false, eat: false, halt: false, use: false, roll: false, jump: false }); } g.tick(); const d = g.sunk()[0]; (deep = d > 0.05 ? deep + 1 : 0) > 6 && out++; if (m.x < 202 || m.x > 255.5 || m.z > 47.5 || w.walls.land(m.x, m.z) > 0) out++; } delete g.controls.read; return out; });
ok("마구 걸어도 끼이거나 밖으로 나가지 않는다", !walk, walk);
await E(() => put(208.4, 23.5, Math.PI / 2)); await key("KeyF"); s = await st(); ok("서쪽 문으로 농장에 돌아온다", s.x < 54 && !s.town, s);
console.log(bad ? `실패 ${bad}` : "모두 통과"), await b.close(), process.exit(bad ? 1 : 0);
