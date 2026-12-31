// 함께하기의 드문 상황 (먼저 빌드한다): 네 명, 다섯째, 방이 둘일 때, 오래 말이 없던 손님, 방장이 나갈 때.
//   node tools/rooms-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4188", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows"] }), ctx = await b.newContext({ viewport: { width: 240, height: 160 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, more), on || bad++);
const open = async (name) => {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(`${name}: ${e.message}`)), p.on("console", (m) => m.type() === "error" && errs.push(`${name}: ${m.text().slice(0, 160)}`));
  await p.goto(`http://localhost:${PORT}/play.html${process.env.FARM ? "" : "?yard"}`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
  // 여러 창을 함께 돌리니 그리기는 건너뛴다
  await p.evaluate(() => (window.__play.renderer.render = () => {}));
  return p;
};
const until = (p, f, arg, timeout = 7000) => p.waitForFunction(f, arg, { timeout }).then(() => true, () => false);
const count = (n) => window.__play.world.now?.players.length === n, says = (t) => document.querySelector("#menu").textContent.includes(t) || document.querySelector("#say").textContent.includes(t);
const host = (p) => p.evaluate(() => (window.__play.begin(), window.__play.host.open()));
const join = (p, name) => p.evaluate((name) => { const h = window.__play.host; (h.name = name), h.join(); }, name);
const [a, c, d, e, f] = [await open("방장"), await open("둘"), await open("셋"), await open("넷"), await open("다섯")];
await host(a);
for (const [p, n] of [[c, "둘"], [d, "셋"], [e, "넷"]]) await join(p, n);
ok("넷이 함께한다", (await Promise.all([a, c, d, e].map((p) => until(p, count, 4)))).every(Boolean));
await join(f, "다섯");
ok("다섯째에게는 가득 찼다고 말한다", await until(f, says, "가득 찼다"));
// 모두 다르게 움직인다
await Promise.all([a, c, d, e].map(async (p, i) => { for (const k of ["KeyW", "KeyD", "KeyJ", "KeyS", "Space", "KeyA"].slice(i % 3)) await p.keyboard.down(k), await p.waitForTimeout(350), await p.keyboard.up(k); }));
await a.waitForTimeout(500);
ok("넷이 움직여도 어긋나지 않는다", (await Promise.all([c, d, e].map((p) => p.evaluate(() => window.__play.net.drift)))).every((n) => n === 0));
// 다른 창이 방을 하나 더 연다
await host(f), await a.waitForTimeout(1200);
const n0 = await c.evaluate(() => window.__play.world.now.n);
await a.waitForTimeout(800);
const mid = await Promise.all([c, d, e].map((p) => p.evaluate(() => [window.__play.net.role, window.__play.net.drift, window.__play.world.now.n])));
ok("다른 방이 열려도 하던 방은 그대로다", mid.every((m) => m[0] === "guest" && m[1] === 0) && mid[0][2] > n0 + 15, JSON.stringify(mid));
await f.evaluate(() => window.__play.net.stop()), await a.waitForTimeout(600);
ok("다른 방이 닫혀도 쫓겨나지 않는다", (await Promise.all([c, d, e].map((p) => p.evaluate(() => window.__play.net.role)))).every((r) => r === "guest"));
// 넷째가 오래 말이 없다 (컴퓨터가 잠들었다): 방장이 내보내고, 깨어난 창은 까닭을 말한다
await e.evaluate(() => { const n = window.__play.net; n.send = () => {}; });
ok("오래 말이 없으면 내보낸다", await until(a, count, 3, 11000));
ok("내보내진 창은 메인 화면으로 돌아가 까닭을 말한다", (await until(e, () => window.__play.net.role === "", null, 4000)) && (await e.evaluate(says, "방")), await e.evaluate(() => document.querySelector("#menu").textContent.slice(-60)));
await join(e, "넷");
ok("다시 들어올 수 있다", await until(a, count, 4));
await a.evaluate(() => window.__play.net.stop());
ok("방장이 나가면 모두에게 알린다", (await Promise.all([c, d, e].map((p) => until(p, says, "방장이 나갔다")))).every(Boolean));
// 방이 둘일 때 들어가면 한 곳에만 들어간다
await host(a), await host(f), await join(c, "둘"), await a.waitForTimeout(1800);
const two = await Promise.all([a, f].map((p) => p.evaluate(() => window.__play.world.now.players.length)));
ok("방이 둘이면 한 곳에만 들어간다", two.sort().join() === "1,2" && (await c.evaluate(() => window.__play.net.role === "guest" && window.__play.net.drift === 0)), two.join());
ok("오류 없음", !errs.length, [...new Set(errs)].slice(0, 4).join(" | "));
await b.close();
process.exit(bad ? 1 : 0);
