// 손님이 제 창의 단추로 하는 일이 방장의 세상에서도 그대로 되는가 (먼저 빌드한다): 요리, 만들기, 출하, 주문, 떨구기, 능력치, 잠자기, 아침.
//   node tools/guest-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4194", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows"] }), ctx = await b.newContext({ viewport: { width: 900, height: 600 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : more), on || bad++);
const open = async (name) => {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(`${name}: ${e.message}`)), p.on("console", (m) => m.type() === "error" && errs.push(`${name}: ${m.text().slice(0, 160)}`));
  await p.goto(`http://localhost:${PORT}/play.html?yard`), await p.evaluate(() => window.__play.ready), await p.evaluate(() => (window.__play.renderer.render = () => {}));
  return p;
};
const until = (p, f, arg, timeout = 6000) => p.waitForFunction(f, arg, { timeout }).then(() => true, () => false);
const a = await open("방장"), c = await open("손님");
await a.evaluate(() => (window.__play.begin(), window.__play.host.open())), await c.evaluate(() => window.__play.host.join());
await until(c, () => window.__play.net.role === "guest" && window.__play.world.now.players.length === 2);
/** 방장의 세상을 고치고, 손님이 새로 받을 때까지 기다린다. */
const set = async (f) => {
  await a.evaluate(f);
  await a.evaluate(() => (window.__play.world.now.seed += 1)); // 지문이 달라져 다시 받게 한다
  const n = await c.evaluate(() => window.__play.net.drift);
  await until(c, (n) => window.__play.net.drift > n, n), await c.waitForTimeout(500);
};
/** 두 창에서 본 손님(2번)과 살림. */
const both = () => Promise.all([a, c].map((p) => p.evaluate(() => { const w = window.__play.world.now, m = w.players.find((q) => q.id === 2), h = w.players[0]; return { bag: { ...m.bag }, host: { ...h.bag }, money: w.money, shipped: { ...w.shipped }, stats: { ...m.stats }, points: m.points, bed: m.bed, day: w.day, loot: w.loot.filter((l) => l.t < 1e8).length }; })));
const same = (s) => JSON.stringify(s[0]) === JSON.stringify(s[1]);
const press = async (sel) => { const e = await c.waitForSelector(sel, { timeout: 4000 }).catch(() => null); e ? await e.click() : errs.push(`단추가 없다: ${sel}`); };
await set(() => {
  const w = window.__play.world.now, m = w.players.find((q) => q.id === 2), f = w.bodies.find((q) => q.kind === "campfire");
  Object.assign(m.bag, { carrot: 5, plank: 30, stone: 30, rope: 10, straw: 10, shard: 10, coal: 10 }), (w.money = 500), (m.points = 1);
  [m.x, m.z] = w.walls.settle(f.x + 1.2, f.z + 0.5, 0.45, 0, 1.8), (m.y = 0), (m.yaw = Math.PI / 2);
});
let s = await both();
ok("고친 세상을 받는다", same(s) && s[1].bag.carrot === 5, JSON.stringify(s).slice(0, 200));
// 굽기: 모닥불 앞에서 F, 창에서 당근을 고른다
await c.bringToFront(), await c.keyboard.press("KeyF", { delay: 60 }), await press('#station [data-item="carrot"]');
ok("요리: 두 창에서 모두 구운 음식이 된다", (await until(c, () => window.__play.world.now.me.bag.roast > 0)) && (await until(a, () => window.__play.world.now.players[1].bag.roast > 0)) && same((s = await both())) && s[0].bag.carrot === 4, JSON.stringify(s[0].bag));
// 만들기
await c.keyboard.press("KeyB"), await c.waitForTimeout(250);
const made = await c.evaluate(() => { const l = [...document.querySelectorAll("#craft [data-make], #bagwin [data-make]")].filter((e) => e.offsetWidth); for (const e of l) { e.click(); window.__play.draw(1 / 60, 1); const go = [...document.querySelectorAll('[data-n="1"]')].find((q) => q.offsetWidth && !q.disabled); if (go) return go.click(), e.textContent.slice(0, 12); } return ""; });
const before = s[0].bag;
await c.waitForTimeout(3500), (s = await both());
ok(`만들기(${made}): 재료가 줄고 두 창이 같다`, !!made && same(s) && Object.keys(before).some((k) => s[0].bag[k] < before[k]) && Object.keys(before).some((k) => s[0].bag[k] > before[k]), JSON.stringify([before, s[0].bag]));
// 떨구기, 출하, 주문, 능력치
await c.evaluate(() => { const g = window.__play; g.bag.show("ship"); });
await c.waitForTimeout(200);
await c.evaluate(() => { const g = window.__play, i = g.bag.slots.indexOf("carrot"), e = document.querySelectorAll("#grid .slot")[i], q = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: q.x + 5, clientY: q.y + 5, pointerId: 1 })); });
await c.waitForTimeout(500), await press('#toseed'), await c.waitForTimeout(500), await press('#seeds [data-kind="all"]'), await c.waitForTimeout(500), await press('#seeds [data-k="seedCarrot"]'), await c.waitForTimeout(500), (s = await both());
ok("출하와 주문: 돈과 상자가 함께 바뀐다", same(s) && s[0].shipped.carrot === 1 && s[0].bag.carrot === 3 && s[0].money === 480, JSON.stringify([s[0].shipped, s[0].money, s[0].bag.carrot]));
// 보관 상자: 손님이 F로 열어 넣고 꺼낸다
await set(() => { const w = window.__play.world.now, m = w.players.find((q) => q.id === 2); for (const q of w.solid) if (q.made && q.kind === "chest") w.lose(q, "harvest"); // 곁에 다른 볼일이 없는 빈자리
  for (let i = 0, x = 0, z = 0; i < 400; i++) if (((x = 6 + (i % 20)), (z = 8 + Math.floor(i / 20))), !w.solid.some((o) => o.gone <= 0 && Math.hypot(o.x - x, o.z - z) < 2.5) && !w.around(x, z, 3).some((o) => o.gone <= 0 && o.kind !== "grass" && Math.hypot(o.x - x, o.z - z) < 2) && !w.places.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2) && !w.puddles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2) && w.walls.land(x, z) === 0) { w.build("chest", x, z), (m.x = x), (m.z = z - 0.85), (m.y = 0), (m.yaw = Math.PI); break; } });
await c.evaluate(() => window.__play.bag.show("")), await c.waitForTimeout(400), await c.keyboard.press("KeyF", { delay: 60 });
const chest = () => Promise.all([a, c].map((p) => p.evaluate(() => { const w = window.__play.world.now, m = w.players.find((q) => q.id === 2); return [w.solid.find((q) => q.kind === "chest" && q.gone <= 0)?.store, m.bag.stone, m.bag.carrot]; })));
const got = await until(c, () => window.__play.bag.open === "chest"), had = (await chest())[1];
const slot = (k) => c.evaluate((k) => { const g = window.__play, e = document.querySelectorAll("#grid .slot")[g.bag.slots.indexOf(k)], q = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: q.x + 5, clientY: q.y + 5, pointerId: 1 })); }, k);
await slot("stone"), await c.waitForTimeout(500), await slot("carrot"), await c.waitForTimeout(500);
const put = await chest();
await press('#chest [data-thing="carrot"]'), await c.waitForTimeout(500);
const back = await chest();
ok("보관 상자: 넣고 꺼낸 것이 두 창에서 같다", got && same(put) && same(back) && put[0][0].stone === had[1] && put[0][1] === 0 && back[0][0].carrot === undefined && back[0][2] === had[2], JSON.stringify([had, put, back]));
await c.evaluate(() => { const g = window.__play; g.bag.show("bag"); [...document.querySelectorAll("#bagwin button")].find((e) => e.textContent === "인물").click(); });
await c.waitForTimeout(250);
const raised = await c.evaluate(() => { const e = [...document.querySelectorAll("#bagwin button")].find((q) => q.offsetWidth && !q.disabled && /^\+/.test(q.textContent.trim())); e?.click(); return !!e; });
await c.waitForTimeout(600);
const was = s[0].stats;
s = await both();
ok("능력치를 올린다", raised && same(s) && s[0].points === 0 && Object.keys(was).some((k) => s[0].stats[k] === was[k] + 1), JSON.stringify([raised, s[0].points, s[0].stats]));
await c.keyboard.press("Escape"), await c.waitForTimeout(150);
// 잠자기: 손님이 먼저 눕고, 방장이 누우면 아침이 온다
const door = () => { const w = window.__play.world.now; for (const m of w.players) ([m.x, m.z] = w.walls.settle(8 + (m.id - 1) * 0.6, 10.1, 0.45, 0, 1.8)), (m.y = 0), (m.yaw = 0); };
await set(door), await c.bringToFront(), await c.keyboard.press("KeyF", { delay: 60 });
ok("손님이 누우면 기다린다고 말한다", (await until(c, () => window.__play.world.now.me.bed && document.querySelector("#say").textContent.includes("기다린다"))) && (await until(a, () => window.__play.world.now.players[1].bed)), await c.evaluate(() => document.querySelector("#focus").textContent + "/" + document.querySelector("#say").textContent));
const carrots = (await both())[0];
await a.bringToFront(), await a.keyboard.press("KeyF", { delay: 60 });
ok("둘 다 누우면 두 창에 아침이 온다", (await until(a, () => window.__play.world.now.day === 2)) && (await until(c, () => window.__play.world.now.day === 2)));
await c.waitForTimeout(400), (s = await both());
ok("주문한 씨앗은 손님에게만 온다", same(s) && s[0].bag.seedCarrot === carrots.bag.seedCarrot + 1 && s[0].host.seedCarrot === carrots.host.seedCarrot, JSON.stringify([s[0].bag.seedCarrot, s[0].host.seedCarrot]));
const news = await Promise.all([a, c].map((p) => p.textContent("#nightsum")));
ok("도착했다는 말은 손님의 창에만 나온다", !news[0].includes("도착") && news[1].includes("도착"), news.join(" | "));
ok("오류 없음", !errs.length, [...new Set(errs)].slice(0, 5).join(" | "));
await b.close();
process.exit(bad ? 1 : 0);
