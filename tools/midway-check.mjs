// 무언가를 하는 도중에 하루가 끝나거나, 쓰러지거나, 쓰던 것이 없어질 때 (먼저 빌드한다). 창과 겨누던 것이 남지 않아야 한다.
//   node tools/midway-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4196", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 900, height: 600 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++), T = (t) => p.waitForTimeout(t);
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
await p.goto(`http://localhost:${PORT}/play.html?yard`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready), await p.evaluate(() => (window.__play.renderer.render = () => {}));
const state = () => p.evaluate(() => {
  const g = window.__play, m = g.world.now.me;
  return { 가방: g.bag.open, 불가: !!g.station.at, 만들기: g.shop.at, 메뉴: g.front.screen, 겨눔: g.controls.ready, 밀기: g.controls.shoving, 끌기: document.querySelectorAll("#drag").length, 하는일: m.act, 날: g.world.now.day, 밤: !document.querySelector("#night").hidden };
});
/** 새로 시작해 모닥불 앞에 선다. 함께하기로 열어 두므로 창을 열어도 세상이 흐른다. */
const fresh = async () => {
  for (const k of ["KeyQ", "KeyV"]) await p.keyboard.up(k);
  await p.evaluate(() => {
    const g = window.__play;
    if (g.net.on) g.net.stop();
    g.begin(), g.bag.pick(0), g.host.open();
    const w = g.world.now, m = w.me, f = w.bodies.find((q) => q.kind === "campfire");
    [m.x, m.z] = w.walls.settle(f.x + 1.2, f.z + 0.5, 0.45, 0, 1.8), (m.yaw = Math.PI / 2), Object.assign(m.bag, { carrot: 5, plank: 20, stone: 20 });
  });
  await T(350);
};
const HOW = {
  "가방을 연 채": () => p.keyboard.press("KeyI"),
  "불가를 연 채": () => p.keyboard.press("KeyF", { delay: 60 }),
  "만들기를 연 채": () => p.keyboard.press("KeyB"),
  "가방에서 끌던 채": async () => {
    await p.keyboard.press("KeyI"), await T(150);
    const q = await (await p.$$("#grid .slot"))[1].boundingBox();
    await p.mouse.move(q.x + 9, q.y + 9), await p.mouse.down(), await p.mouse.move(q.x + 90, q.y + 60, { steps: 3 });
  },
  "스킬을 겨누던 채": () => p.keyboard.down("KeyQ"),
  "밀치기를 겨누던 채": () => p.keyboard.down("KeyV"),
};
for (const [name, go] of Object.entries(HOW)) {
  await fresh(), await go(), await T(300);
  await p.evaluate(() => { window.__play.world.now.clock = 1559.99; });
  await T(500);
  const s = await state();
  ok(`${name} 새벽 2시`, s.날 === 2 && s.밤 && !s.가방 && !s.불가 && !s.만들기 && s.겨눔 < 0 && !s.밀기 && !s.끌기, s);
  await p.mouse.up();
  await p.evaluate(() => window.__play.endNight());
  for (const k of ["KeyQ", "KeyV"]) await p.keyboard.up(k);
  await T(200);
  const z = await state();
  ok(`${name} 맞은 아침에 저절로 움직이지 않는다`, z.하는일 === "none" && z.겨눔 < 0, z);
}
// 함께할 때 쓰러지면 하던 창은 닫힌다 (남은 사람이 있어 날은 넘어가지 않는다)
for (const name of ["가방을 연 채", "불가를 연 채", "만들기를 연 채", "스킬을 겨누던 채"]) {
  await fresh(), await HOW[name](), await T(300);
  await p.evaluate(() => { const w = window.__play.world.now; w.join(9, 30, 10), w.fall(w.me); });
  await T(350);
  const s = await state();
  ok(`${name} 쓰러짐`, s.날 === 1 && !s.가방 && !s.불가 && !s.만들기 && s.겨눔 < 0, s);
}
// 쓰던 모닥불을 다른 사람이 없앤다
await fresh(), await HOW["불가를 연 채"](), await T(250);
await p.evaluate(() => { const q = window.__play.station.at; if (q) q.target.gone = 1e9; });
await T(250);
ok("쓰던 모닥불이 없어지면 창이 닫힌다", !(await state()).불가);
ok("오류 없음", !errs.length, [...new Set(errs)].slice(0, 4));
await b.close();
process.exit(bad ? 1 : 0);
