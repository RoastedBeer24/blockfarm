// 두 창(한 브라우저)을 이어 함께 놀아 본다 (먼저 빌드한다). 서로 보이는지, 한 일이 양쪽에서 같은지, 끝까지 어긋나지 않는지 잰다.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4186", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows"] }), ctx = await b.newContext({ viewport: { width: 480, height: 320 } });
ctx.setDefaultTimeout(120000); // 창 둘을 함께 띄우면 처음 그림을 찍는 동안 오래 멈춘다
const errs = [], bad = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, more), on || bad.push(name));
const open = async (name) => {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(`${name}: ${e.message}`)), p.on("console", (m) => m.type() === "error" && errs.push(`${name}: ${m.text().slice(0, 160)}`));
  await p.goto(`http://localhost:${PORT}/play.html?yard`, { timeout: 90000 });
  await p.evaluate(() => window.__play.ready);
  return p;
};
const a = await open("방장"), c = await open("손님"), until = (p, f, arg) => p.waitForFunction(f, arg, { timeout: 20000 }).then(() => true, () => false);
mkdirSync("records/play", { recursive: true });
await c.click('#menu [data-act="join"]'), await c.fill('#menu [data-set="name"]', "손님"), await c.click('#menu [data-act="begin"]');
ok("열린 방이 없으면 그렇다고 말한다", await until(c, () => document.querySelector("#menu").textContent.includes("열린 방이 없다")));
await a.evaluate(() => (window.__play.host.name = "방장", window.__play.begin()));
await a.keyboard.press("Escape"), await a.click('#menu [data-act="room"]');
await c.click('#menu [data-act="join"]'), await c.fill('#menu [data-set="name"]', "손님"), await c.click('#menu [data-act="begin"]');
ok("방에 들어간다", await until(c, () => window.__play.world.now.players.length === 2 && window.__play.world.now.self === 2));
ok("방장의 창에 손님이 뜬다", (await until(a, () => window.__play.others.size === 1)) && (await a.textContent("#menu")).includes("손님"));
await a.click('#menu [data-act="resume"]');
const at = (p, id) => p.evaluate((id) => { const q = window.__play.world.now.players.find((o) => o.id === id); return [q.x, q.z, q.health, q.tool, q.act]; }, id), wait = (t) => a.waitForTimeout(t);
const from = await at(a, 2);
await c.bringToFront(), await c.keyboard.down("KeyA");
const far = await until(a, ([x, z]) => { const q = window.__play.world.now.players.find((o) => o.id === 2); return Math.hypot(q.x - x, q.z - z) > 1.2; }, from);
await c.keyboard.up("KeyA"), await wait(900);
const to = await at(a, 2), mine = await at(c, 2);
ok("손님이 걸으면 방장의 세상에서도 걷는다", far, Math.hypot(to[0] - from[0], to[1] - from[1]).toFixed(2));
ok("두 창의 자리가 같다", Math.hypot(to[0] - mine[0], to[1] - mine[1]) < 0.02);
// 손님이 물건을 만들어 놓고, 방장이 본다
await c.evaluate(() => { const g = window.__play; g.world.now.me.x; });
await a.evaluate(() => 0);
await c.keyboard.press("Digit2"), await wait(500);
ok("손님이 도끼를 들면 방장의 창에서도 든다", (await at(a, 2))[3] === 1);
await c.keyboard.press("Tab"), await wait(300);
const n0 = await c.evaluate(() => window.__play.world.now.n);
await wait(600);
ok("가방을 열어도 세상이 멈추지 않는다", (await c.evaluate(() => window.__play.world.now.n)) > n0 + 5);
await c.keyboard.press("Tab");
await c.keyboard.press("Space"), await wait(200);
// 상대가 큰 물건을 들면 내 창에서도 무기를 넣는다 (그리기만 바꿔 보고 되돌린다)
const bare = await a.evaluate(() => {
  const g = window.__play, w = g.world.now, p = w.players.find((q) => q.id === 2), h = g.others.get(2), b = w.bodies.find((q) => q.kind === "crate" && q.gone <= 0), was = p.hold;
  g.draw(0.016, 1);
  const before = h.me.bone("held").scale.x;
  (p.hold = b.id), g.draw(0.016, 1);
  const after = h.me.bone("held").scale.x;
  (p.hold = was), g.draw(0.016, 1);
  return [before, after];
});
ok("상대가 큰 물건을 들면 무기를 넣는다", bare[0] > 0.9 && bare[1] < 0.1, bare.map((v) => v.toFixed(2)).join(" → "));
// 놀다가 꾸미면 상대의 창에서도 새 모습이 된다: 체격, 자세, 등과 손과 허리까지
await c.evaluate(() => {
  const g = window.__play, l = g.host.look;
  g.host.studio(true), Object.assign(l.parts, { back: "extra-lute", hand: "hand-gauntlet", waist: "waist-potion", hair: "hair-flip" }), Object.assign(l, { build: 1.08, size: 0.95, pose: "stand-proud" }), (l.colors.tip = "#58c0b4"), g.host.studio(false);
});
const seen = await until(a, () => {
  const h = window.__play.others.get(2), l = JSON.parse(h.wore);
  return l.parts.back === "extra-lute" && l.parts.hand === "hand-gauntlet" && l.parts.waist === "waist-potion" && l.build === 1.08 && l.size === 0.95 && l.pose === "stand-proud" && l.colors.tip === "#58c0b4";
});
ok("놀다가 꾸민 모습이 상대의 창에도 보인다", seen);
// 아무렇게나 15초. 양쪽 다 누른다
const keys = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyJ", "KeyF", "KeyV", "KeyC", "Digit1", "Digit3", "Digit6"];
let r = 5;
const dice = (n) => ((r = (r * 48271) % 2147483647), r % n), end = Date.now() + 15000;
while (Date.now() < end) {
  const p = dice(2) ? a : c, k = keys[dice(keys.length)];
  await p.keyboard.down(k), await p.waitForTimeout(60 + dice(240)), await p.keyboard.up(k);
}
await wait(700);
await a.evaluate(() => 0);
const last = await Promise.all([a, c].map((p) => p.evaluate(() => { const g = window.__play, w = g.world.now; return { n: w.n, drift: g.net.drift, ids: w.players.map((q) => q.id), here: w.players.map((q) => [q.x.toFixed(2), q.z.toFixed(2)]).join(" ") }; })));
ok("한 번도 어긋나지 않았다", last[1].drift === 0, `어긋남 ${last[1].drift}`);
ok("손님이 방장보다 크게 뒤처지지 않는다", last[0].n - last[1].n < 40, `${last[0].n - last[1].n}순간`);
// 가까이 세워 서로의 모습을 찍는다
await a.evaluate(() => { const w = window.__play.world.now; w.dawn("late"); });
ok("일부러 어긋내면 다시 맞춘다", await until(c, () => window.__play.net.drift > 0 && window.__play.world.now.day === 2));
await wait(1200);
for (const p of [a, c]) await p.evaluate(() => window.__play.endNight());
await wait(500);
await Promise.all([a.screenshot({ path: "records/play/together-a.png" }), c.screenshot({ path: "records/play/together-b.png" })]);
// 아침에는 잠깐 다치지 않으며 깜박이므로, 보이는 순간이 있는지 본다
ok("서로 보인다", (await until(a, () => window.__play.others.get(2).me.group.visible)) && (await until(c, () => window.__play.others.get(1).me.group.visible)));
// 손님이 놀다가 꾸미기를 열면 들어갈 때의 화면이 아니라 보통의 꾸미기다
await c.bringToFront(), await c.keyboard.press("Escape"), await c.click('#menu [data-act="go"][data-to="look"]'), await wait(400);
ok("손님이 놀다가 꾸미기를 열면 다시 들어가기가 없다", await c.evaluate(() => { const t = document.querySelector("#menu").textContent; return t.includes("꾸미기") && !t.includes("들어간다") && !document.querySelector('#menu [data-act="begin"]'); }));
await c.click('#menu [data-act="back"]'), await c.click('#menu [data-act="resume"]').catch(() => 0);
// 한 묶음에 실린 것이 빠지지 않는다: 출하 다섯 번
await a.evaluate(() => { window.__play.world.now.money += 5000; }), await wait(200);
await until(c, () => window.__play.net.drift > 1);
for (const q of [a, c]) await q.evaluate(() => { const w = window.__play.world.now; w.players.find((k) => k.id === 2).bag.stone += 5; });
const had = await a.evaluate(() => window.__play.world.now.shipped.stone ?? 0);
await c.evaluate(() => { for (let i = 0; i < 5; i++) window.__play.bag.onTrade({ sell: "stone" }); });
ok("손님이 한 번에 시킨 출하 다섯이 모두 들어간다", await until(a, (n) => window.__play.world.now.shipped.stone === n + 5, had));
// 손님이 장비 탭에서 바꾼 스킬은 방장의 세상에서도 같다
await c.evaluate(() => { const g = window.__play; g.bag.show("bag"), document.querySelector("#togear").click(); }), await wait(500);
await c.click('#baggear [data-gear="sword"]'), await c.click('#baggear [data-art="pommel"]'), await c.click('#baggear [data-slot="2"]');
ok("손님이 끼운 스킬이 방장의 창에서도 같다", await until(a, () => window.__play.world.now.players.find((q) => q.id === 2).sets.sword.join() === ",,pommel"));
await c.evaluate(() => window.__play.bag.show(""));
// 방장이 방을 닫으면 손님은 방장의 세상에서도 떠나고, 밤이 넘어간다
await a.bringToFront(), await a.evaluate(() => window.__play.host.open()), await wait(500);
ok("방을 닫으면 방장만 남고 잠들 수 있다", await a.evaluate(() => { const w = window.__play.world.now, d = w.day; w.rest(w.me); return w.players.length === 1 && w.day === d + 1; }));
ok("손님은 까닭을 듣고 메인 화면으로 간다", await until(c, () => document.querySelector("#menu").textContent.includes("방장이 나갔다")));
await a.evaluate(() => (window.__play.endNight(), window.__play.host.open())), await c.bringToFront();
await c.click('#menu [data-act="join"]'), await c.click('#menu [data-act="begin"]');
ok("다시 열면 다시 들어간다", await until(c, () => window.__play.world.now.players.length === 2 && window.__play.net.role === "guest"));
await c.close();
ok("손님이 나가면 방장의 창에서 사라진다", await until(a, () => window.__play.world.now.players.length === 1 && window.__play.others.size === 0));
ok("오류 없음", !errs.length, [...new Set(errs)].slice(0, 5).join(" | "));
await b.close();
process.exit(bad.length ? 1 : 0);
