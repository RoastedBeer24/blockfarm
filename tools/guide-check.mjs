// 처음 안내와 달력을 진짜 키보드와 마우스로 끝까지 해 본다 (먼저 빌드한다). 30초쯤 걸린다.
//   node tools/guide-check.mjs [사진을 둘 폴더]
import { light } from "./light.mjs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4191", DIR = process.argv[2], server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1000, height: 640 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++), T = (ms) => p.waitForTimeout(ms), shot = (n) => DIR && p.screenshot({ path: `${DIR}/guide-${n}.png` });
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
const note = () => p.evaluate(() => (document.querySelector("#help").hidden ? "" : document.querySelector("#help").textContent)), until = (t) => p.waitForFunction((t) => (document.querySelector("#help").hidden ? "" : document.querySelector("#help").textContent).includes(t), t, { timeout: 9000 }).then(() => true, () => false);
/** 물건 앞에 세운다. */
const by = (name) => p.evaluate((name) => { const w = window.__play.world.now, m = w.me; for (const q of w.bodies) if (q.fix && name.includes(q.fix.name) && q.gone <= 0) for (let a = 0; a < 8; a++) { const x = q.x + Math.cos(a * 0.785) * (q.r + 0.55), z = q.z + Math.sin(a * 0.785) * (q.r + 0.55), [sx, sz] = w.fit(m, x, z); if (Math.hypot(sx - x, sz - z) < 0.01 && !w.bodies.some((o) => o !== q && o.gone <= 0 && o.kind !== "grass" && Math.hypot(o.x - x, o.z - z) < o.r + 0.5)) return Object.assign(m, { x, z, yaw: Math.atan2(-(q.x - x), -(q.z - z)) }), true; } return false; }, name);
const letter = (ms = 3000) => p.waitForFunction(() => !document.querySelector("#letter").hidden, null, { timeout: ms }).then(() => true, () => false);
/** 화면이 느리면 짧게 누른 것이 길게 누른 것이 되기도 한다. 그때는 다시 누른다. */
const openMail = async () => { for (let i = 0; i < 3; i++) { await by(["mailbox"]), await T(600), await p.keyboard.press("KeyF", { delay: 30 }); if (await letter(3000)) return; } };
const fresh = async (skip) => {
  await p.click('[data-act="new"]'), await T(300);
  // 빈 칸이 없으면 칸을 고른다. 두 번 누르면 덮어쓴다
  const slot = p.locator('[data-act="slot"][data-i="0"]');
  for (let i = 0; i < 2 && (await slot.count()); i++) await slot.click(), await T(200);
  if (((await p.getAttribute('#menu [data-k="help"]', "aria-pressed")) === "true") === skip) await p.click('#menu [data-k="help"]'), await T(150);
  await shot("new"), await p.click('[data-act="begin"]'), await T(700);
  await p.evaluate(() => { window.__play.world.now.forced = "sun"; });
};
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
await light(p);
await fresh(false);
ok("1. 걷기부터 알려 준다", (await until("안내 1/4")) && (await note()).includes("WASD"), await note());
await shot("1");
await p.keyboard.down("KeyD"), await until("우편함"), await p.keyboard.up("KeyD");
ok("2. 걸으면 우편함으로 넘어간다", (await note()).includes("우편함"), await note());
await openMail();
ok("우편함에 편지가 있다", await letter());
await T(300), await shot("letter");
const x0 = await p.evaluate(() => window.__play.world.now.me.x);
await p.keyboard.press("KeyF", { delay: 60 }), await T(300);
ok("F로 편지를 접는다", await p.evaluate(() => document.querySelector("#letter").hidden));
ok("3. 읽으면 도구로 넘어간다", await until("도구"), await note());
await by(["weed-0", "weed-1"]), await p.keyboard.press("Digit4", { delay: 60 }), await T(500);
let tries = 0;
for (let i = 0; i < 4 && !(await note()).includes("가방"); i++) {
  const at = await p.evaluate(() => { const g = window.__play, m = g.world.now.me, v = new g.scene.position.constructor(m.x - Math.sin(m.yaw), 0.4, m.z - Math.cos(m.yaw)).project(g.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; });
  // 옮겨 선 뒤 화면이 따라오기 전이면 단추를 누를 수 있다
  if (!(await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === "view" && Math.hypot(x - innerWidth / 2, y - innerHeight / 2) < 170, at))) { await T(700), i--; if (tries++ > 12) break; continue; }
  await p.mouse.move(...at), await p.mouse.down(), await T(60), await p.mouse.up(), await T(900);
}
ok("4. 풀을 베면 가방으로 넘어간다", await until("가방"), await note());
await p.evaluate(() => { const g = window.__play, w = g.world.now; ["carrot", "wheat", "tomato", "pumpkin"].forEach((k, i) => { for (let j = 0; j <= i; j++) { const q = w.addPlot(24.5 + j, 30.5 + i); w.raise(q, k, 0.1); } }); });
await p.keyboard.press("Tab", { delay: 60 }), await T(400), await p.click("#tocal"), await T(300);
const cal = () => p.evaluate(() => ({ days: document.querySelectorAll("#bagcal [data-day]").length, now: document.querySelector("#bagcal .now s")?.textContent, sky: document.querySelectorAll("#bagcal .sky").length, crops: document.querySelectorAll("#bagcal em").length, over: [...document.querySelectorAll("#bagwin .win")].map((e) => e.scrollHeight - e.clientHeight)[0], note: document.querySelector("#bagcal .note").textContent }));
let c = await cal();
ok("달력: 28일, 오늘, 읽은 내일 날씨, 심은 작물", c.days === 28 && c.now === "1" && c.sky === 2 && c.crops >= 4 && c.over <= 1, c);
await shot("cal");
// 적힌 날에 정말 다 자라는지, 날마다 물을 주며 견준다
const truth = await p.evaluate(() => { const g = window.__play, w = g.world.now, off = []; w.forced = "sun"; const plan = [...document.querySelectorAll("#bagcal [data-day]")].flatMap((d) => [...d.querySelectorAll("em:not(.lost) .ic")].map(() => +d.dataset.day)); const born = new Map(); for (let n = 0; n < 27; n++) { for (const q of w.plots) q.moist = true; w.dawn("sleep"); for (const q of w.plots) if (q.gone <= 0 && !q.dead && q.grown >= 1 && !born.has(q.fix.name)) born.set(q.fix.name, w.day); } return { plan: [...new Set(plan)].sort((a, b) => a - b), born: [...new Set(born.values())].sort((a, b) => a - b), off }; });
ok("달력에 적힌 날에 정말 다 자란다", truth.plan.length > 1 && truth.plan.every((d) => truth.born.includes(d)), truth);
await p.evaluate(() => window.__play.endNight()), await T(300);
if (await p.evaluate(() => !!window.__play.bag.open)) await p.keyboard.press("Tab"), await T(300);
ok("다 하면 스스로 사라진다", (await until("다 해 보았다")) && (await p.waitForFunction(() => document.querySelector("#help").hidden, null, { timeout: 15000 }).then(() => true, () => false)), await note());
// 건너뛰기: 시작할 때, 그리고 ✕로
await p.evaluate(() => window.__play.host.title()), await T(500);
await fresh(true), await T(800);
ok("건너뛰기를 고르면 뜨지 않는다", (await note()) === "", await note());
await p.evaluate(() => window.__play.host.title()), await T(500);
await fresh(false), await until("안내 1/4");
await p.click("#help [data-skip]"), await T(400);
ok("✕를 누르면 바로 꺼진다", (await note()) === "", await note());
await p.evaluate(() => (window.__play.host.save(1), window.__play.host.load(1))), await T(600);
ok("불러와도 꺼진 채다", (await note()) === "", await note());
await openMail();
ok("건너뛰어도 편지는 있다", await letter());
void x0;
ok("오류 없음", !errs.length, errs.slice(0, 3));
await b.close();
process.exit(bad ? 1 : 0);
