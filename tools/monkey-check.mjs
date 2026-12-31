// 화면의 단추, 키, 마우스를 아무렇게나 섞어 누른다 (먼저 빌드한다). 오류가 없고, 끝나면 다시 걸을 수 있어야 한다.
//   node tools/monkey-check.mjs [씨앗] [초] [room]   room이면 다른 창의 방에 손님으로 들어가서 한다
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const seed = +(process.argv[2] ?? 7), secs = +(process.argv[3] ?? 40), room = process.argv[4] === "room", PORT = process.env.PORT ?? String(4700 + (seed % 90));
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows"] }), ctx = await b.newContext({ viewport: { width: 800, height: 520 } });
let bad = 0, r = seed;
const dice = (n) => ((r = (r * 48271) % 2147483647), r % n), log = [], errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, more), on || bad++);
dice(2), dice(2);
const open = async (who) => {
  const p = await ctx.newPage(), note = (t) => errs.push(`${who}: ${t.slice(0, 260)} ← ${log.slice(-5).join(" ")}`);
  p.on("pageerror", (e) => note(e.message + (e.stack ?? "").split("\n")[1])), p.on("console", (m) => m.type() === "error" && note(m.text()));
  await p.goto(`http://localhost:${PORT}/play.html${process.env.FARM ? "" : "?yard"}`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready), await p.evaluate(() => (window.__play.renderer.render = () => {}));
  return p;
};
let host;
if (room) (host = await open("방장")), await host.evaluate(() => (window.__play.begin(), window.__play.host.open()));
const p = await open("나"), start = async () => {
  if (!room) return p.evaluate((sky) => { window.__play.begin(); const w = window.__play.world.now; if (sky) w.leap(+sky.split(",")[0]), (w.forced = sky.split(",")[1] ?? null); }, process.env.SKY);
  await p.evaluate(() => window.__play.host.join());
  await p.waitForFunction(() => window.__play.net.role === "guest" && window.__play.world.now.players.length > 1, null, { timeout: 5000 }).catch(() => errs.push("들어가지 못함"));
};
await start();
const KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "Space", "KeyC", "KeyF", "KeyG", "KeyV", "KeyQ", "KeyE", "KeyR", "KeyH", "KeyB", "Tab", "Escape", "ControlLeft", "KeyJ", "Digit1", "Digit2", "Digit4", "Digit6", "Digit7", "Digit0", "Enter"], down = new Set(), end = Date.now() + secs * 1000;
let steps = 0, clicks = 0;
// 메인 화면으로 나가고 저장을 지우는 것도 놀이의 일부다. 나가면 다시 들어온다
while (Date.now() < end) {
  const what = dice(10), x = 20 + dice(760), y = 20 + dice(480);
  steps++;
  if (what < 4) {
    const k = KEYS[dice(KEYS.length)];
    log.push(k), down.has(k) ? (down.delete(k), await p.keyboard.up(k)) : (down.add(k), await p.keyboard.down(k));
    if (down.size > 3) for (const q of [...down].slice(0, 2)) down.delete(q), await p.keyboard.up(q);
  } else if (what < 6) log.push(`찍기${x},${y}`), await p.mouse.move(x, y), await p.mouse.down({ button: dice(3) ? "left" : "right" }), dice(2) && (await p.mouse.move(20 + dice(760), 20 + dice(480))), await p.mouse.up(), await p.mouse.up({ button: "right" });
  else if (what < 7) log.push("휠"), await p.mouse.wheel(0, dice(2) ? 100 : -100);
  else {
    // 보이는 단추 가운데 하나
    const n = dice(9973), name = await p.evaluate((n) => {
      const l = [...document.querySelectorAll("button, #chips *, input[type=range]")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.height && !e.disabled && q.top < innerHeight && getComputedStyle(e).visibility !== "hidden"; });
      if (!l.length) return "";
      const e = l[n % l.length], q = e.getBoundingClientRect(), at = { bubbles: true, cancelable: true, clientX: q.x + q.width / 2, clientY: q.y + q.height / 2, pointerId: 1, pointerType: "mouse" };
      if (e.type === "range") (e.value = +e.min + (n % 7) / 7 * (e.max - e.min)), e.dispatchEvent(new Event("input", { bubbles: true }));
      else for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) e.dispatchEvent(new (t.startsWith("pointer") ? PointerEvent : MouseEvent)(t, at));
      return e.dataset.act ?? e.id ?? e.className;
    }, n);
    name && (clicks++, log.push(`[${name}]`));
  }
  if (steps % 6 === 0) {
    const s = await p.evaluate(() => { const g = window.__play, w = g.world.now, m = w?.me; return { title: g.front.screen === "title", sane: !m || [m.x, m.y, m.z, m.health, m.stamina, w.money].every(Number.isFinite) && w.money >= 0 && Object.values(m.bag).every((n) => n >= 0) }; });
    s.sane || errs.push(`값이 이상하다 ← ${log.slice(-5).join(" ")}`);
    if (s.title && dice(3) === 0) log.push("(다시 시작)"), await start();
  }
  await p.waitForTimeout(8 + dice(30));
}
for (const k of down) await p.keyboard.up(k);
ok(`아무렇게나 ${steps}번 (단추 ${clicks}번)`, true);
ok("오류 없음", !errs.length, [...new Set(errs)].slice(0, 5).join("\n     "));
// 창을 모두 닫고 걸어 본다
for (let i = 0; i < 8 && (await p.evaluate(() => { const g = window.__play; return g.front.screen !== "title" && (g.front.open || g.bag.open || g.shop.at || g.station.at); })); i++) await p.keyboard.press("Escape"), await p.waitForTimeout(150);
if (await p.evaluate(() => window.__play.front.screen === "title")) await start();
// 누르다가 조작 키를 바꿨을 수 있다. 걸 키가 없는 조작은 없어야 하고, 걸어 볼 때는 처음 키로 되돌린다
ok("누를 수 없는 조작이 없다", await p.evaluate(() => Object.values(JSON.parse(localStorage["blockfarm-options"] ?? "{}").bind ?? {}).every((l) => l.length > 0)));
await p.evaluate(() => { const f = window.__play.front, title = f.screen === "title"; f.go("keys", false); for (let i = 0; i < 2; i++) document.querySelector('[data-act="unbind"]').click(); title ? f.go("title", false) : (f.go("", false), window.__play.host.resume()); });
await p.evaluate(() => { const g = window.__play, w = g.world.now; g.endNight(); if (g.net.role !== "guest") { const m = w.me; if (m.hold >= 0) w.free(m, w.bodies[m.hold]); [m.x, m.z] = [16.4, 23.6]; m.health = 50; m.down = 0; } });
await p.waitForTimeout(700);
let gone = 0;
for (const k of ["KeyA", "KeyD", "KeyW", "KeyS"]) {
  const at = () => p.evaluate(() => { const m = window.__play.world.now.me; return [m.x, m.z]; }), q = await at();
  await p.keyboard.down(k), await p.waitForTimeout(700), await p.keyboard.up(k);
  const z = await at();
  gone = Math.max(gone, Math.hypot(z[0] - q[0], z[1] - q[1]));
}
const s = await p.evaluate(() => { const g = window.__play; return { 화면: g.front.screen, 가방: g.bag.open, 만들기: g.shop.at, 불가: g.station.at, 멈춤: document.body.className, 끌던것: document.querySelectorAll("#drag").length, 역할: g.net.role, 어긋남: g.net.drift, 쓰러짐: g.world.now.me.down, 하는일: g.world.now.me.act, 일: g.world.now.me.job?.deed, 자리: [g.world.now.me.x, g.world.now.me.z], 틱: g.world.now.n, 초점: document.activeElement?.tagName, 키: JSON.parse(localStorage["blockfarm-options"] ?? "{}").bind }; });
ok("끝난 뒤에도 걷는다", gone > 0.5, gone > 0.5 ? `${gone.toFixed(2)}칸` : `${JSON.stringify(s)} ← ${log.slice(-12).join(" ")}`);
ok("끌던 그림이 남지 않는다", s.끌던것 === 0);
if (room) ok("어긋나지 않았다", s.어긋남 === 0);
await b.close();
process.exit(bad ? 1 : 0);
