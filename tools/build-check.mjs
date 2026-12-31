// 짓기를 진짜 마우스와 키보드로 해 본다 (먼저 빌드한다). 40초쯤 걸린다: 끌어서 놓기, 막힘, 문, 뽑기, 길, 저장, 깜빡임.
//   node tools/build-check.mjs
import { light } from "./light.mjs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4190", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 720, height: 480 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++), T = (ms) => p.waitForTimeout(ms);
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
await light(p);
await p.evaluate(() => {
  const g = window.__play;
  g.begin();
  const w = g.world.now, q = w.me;
  (w.forced = "sun"), (w.clock = 720), (w.flowing = false), (g.dist = 15);
  for (const o of w.bodies) if (o.fix && Math.hypot(o.x - 23, o.z - 24) < 8 && o.gone <= 0) w.lose(o, "harvest"), (o.until = 1e9);
  (w.loot = []), Object.assign(q, { x: 22.5, z: 24.5, y: 0 });
  Object.assign(q.bag, { rail: 9, railCherry: 6, gate: 2, dike: 9, lamp: 2, pave: 30, gravel: 30 });
  const V = g.scene.position.constructor;
  window.at = (x, z) => { const v = new V(x, 0, z).project(g.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; };
  window.sel = (k) => ((g.bag.slots[5] = k), g.bag.pick(5));
  window.sum = () => { const w = g.world.now; return { n: w.tiles.filter((b) => b.gone <= 0).length, f: Object.keys(w.floors).length, rail: w.me.bag.rail, x: w.me.x, z: w.me.z }; };
});
await T(1500);
const drag = async (k, a, c) => {
  await p.evaluate((k) => window.sel(k), k), await T(250);
  const A = await p.evaluate((a) => window.at(...a), a), C = await p.evaluate((a) => window.at(...a), c);
  await p.mouse.move(...A), await T(150), await p.mouse.down(), await T(200), await p.mouse.move(...C, { steps: 4 }), await T(250), await p.mouse.up(), await T(1300);
}, sum = () => p.evaluate(() => window.sum());
await drag("rail", [18.5, 21.5], [26.5, 21.5]);
let s = await sum();
ok("끌면 울타리 아홉이 한 줄로 놓인다", s.n === 9 && s.rail === 0, s);
await drag("pave", [20.5, 25.5], [22.5, 26.5]);
s = await sum(), ok("돌길이 네모로 깔린다", s.f === 6, s);
await drag("gate", [24.5, 23.5], [24.5, 23.5]), await drag("dike", [25.5, 23.5], [27.5, 23.5]);
s = await sum(), ok("문과 돌담이 놓인다", s.n === 13, s);
// 문은 F로 열린다
const stand = (x, z, yaw) => p.evaluate(([x, z, yaw]) => Object.assign(window.__play.world.now.me, { x, z, yaw, gx: 0, gz: 0 }), [x, z, yaw]), gate = () => p.evaluate(() => window.__play.world.now.tileAt(24.5, 23.5)?.open);
await p.evaluate(() => window.__play.bag.pick(0)), await stand(24.5, 24.2, 0), await T(500);
ok("문 앞에 안내가 뜬다", (await p.textContent("#focus")).includes("문 열기"), await p.textContent("#focus"));
await p.keyboard.press("KeyF", { delay: 40 }), await T(900);
ok("F로 문을 연다", await gate(), await gate());
// G로 뽑아 가방에 넣는다
await stand(22.5, 22.2, 0), await T(500);
ok("뽑는다는 안내가 뜬다", (await p.textContent("#grabtag")).includes("뽑아서"), await p.textContent("#grabtag"));
await p.keyboard.press("KeyG", { delay: 40 }), await T(1700);
s = await sum(), ok("G로 뽑으면 가방에 들어온다", s.rail === 1 && s.n === 12, s);
// 곡괭이로 길을 걷는다
await p.evaluate(() => window.sel("pick")), await stand(21.5, 24.7, Math.PI), await T(700);
const on = await p.evaluate(() => window.at(21.5, 25.5));
await p.mouse.move(...on), await T(200), await p.mouse.click(...on, { delay: 60 }), await T(1500);
s = await sum(), ok("곡괭이로 길을 걷어 낸다", s.f === 5, s);
// 펌프: 연못가에 세우고 F로 다섯 번 젓는다
const spot = await p.evaluate(() => { const g = window.__play, w = g.world.now, m = w.me; g.bag.pick(0); for (const o of w.bodies) if (o.fix && Math.hypot(o.x - 40, o.z - 18) < 5 && o.gone <= 0 && !w.tiles.includes(o)) w.lose(o, "harvest"), (o.until = 1e9); for (const k of ["pump", "trough"]) m.bag[k] = 9; for (let x = 36.5; x < 46; x++) if (!w.canLay("pump", x, 17.5) && !w.canLay("trough", x - 1, 17.5) && !w.canLay("trough", x - 2, 17.5)) { w.layTiles(m, "pump", [x, 17.5], null, 0), w.layTiles(m, "trough", [x - 1, 17.5], [x - 2, 17.5], 0); return Object.assign(m, { x, z: 18.4, yaw: 0 }), x; } return 0; });
await T(700);
// 나란히 돌리면 느려져 누른 것이 버려지기도 하므로, 물이 찰 때까지 다시 누르며 기다린다
for (let i = 0; i < 4; i++) {
  await p.keyboard.press("KeyF", { delay: 60 });
  if (await p.waitForFunction(() => window.__play.world.now.pipes().reduce((a, b) => a + b.fill.kg, 0) > 3, null, { timeout: 9000 }).then(() => true, () => false)) break;
}
const wet = await p.evaluate(() => window.__play.world.now.pipes().reduce((a, b) => a + b.fill.kg, 0));
ok("펌프질하면 홈통에 물이 찬다", spot > 0 && wet > 3, [spot, wet]);
// 거름: 밭 여섯 칸에 짚과 퇴비를 끌어 깔고, 퇴비통에 넣는다
await p.evaluate(() => { const g = window.__play, w = g.world.now, m = w.me; for (const o of w.tiles) if (o.gone <= 0) w.lose(o, "harvest"); (w.floors = {}), w.floorsN++; for (const o of w.bodies) if (o.fix && Math.hypot(o.x - 23, o.z - 24) < 8 && o.gone <= 0) w.lose(o, "harvest"), (o.until = 1e9); w.loot = []; for (let i = 0; i < 6; i++) w.raise(w.addPlot(21.5 + (i % 3), 22.5 + Math.floor(i / 3)), "tomato", 0.5); Object.assign(m, { x: 22.5, z: 24.9, y: 0, gx: 0, gz: 0 }), Object.assign(m.bag, { straw: 9, compost: 9, composter: 1, fiber: 9 }); }), await T(1800);
await drag("straw", [21.5, 22.5], [23.5, 22.5]), await drag("compost", [21.5, 23.5], [23.5, 23.5]), await drag("composter", [22.5, 26.5], [22.5, 26.5]);
s = await p.evaluate(() => { const w = window.__play.world.now; return [w.tiles.filter((b) => b.gone <= 0).map((b) => b.fix.name).sort().join(), w.plots.filter((b) => b.rich).length, w.me.bag.straw, w.me.bag.compost]; });
ok("짚과 퇴비가 끈 칸에 깔린다", JSON.stringify(s) === JSON.stringify(["composter,mulch,mulch,mulch", 3, 6, 6]), s);
await p.evaluate(() => window.__play.bag.pick(0)), await stand(22.5, 25.6, Math.PI), await T(500), await p.keyboard.press("KeyF", { delay: 40 }), await T(700);
ok("퇴비통 창이 열린다", (await p.textContent("#station")).includes("퇴비 5개"), await p.textContent("#station"));
await p.click('#station [data-item="fiber"]'), await T(1500);
s = await p.evaluate(() => { const w = window.__play.world.now; return w.binOf(w.tiles.find((b) => b.brew && b.gone <= 0)).all; });
ok("고른 것이 퇴비통에 들어간다", s === 5, s);
const same = await p.evaluate(() => { const g = window.__play, look = () => JSON.stringify([g.world.now.save().tiles, g.world.now.save().floors]), a = look(); g.host.save(0), g.host.load(0); return a === look(); });
ok("저장하고 불러와도 그대로다", same);
// 겹친 면: 가까운 데서 모든 조각과 나무를 붙여 놓고 잰다
await light(p, false);
const flick = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, m = w.me, out = [], gl = g.renderer.getContext(), c = gl.canvas, near = g.camera.near;
  g.hold(true), Object.assign(m, { x: 22.5, z: 25.4 }), (g.dist = 8);
  for (const o of [...w.plots]) w.raze(o.x, o.z);
  w.loot = [];
  // 카메라가 다가가는 도중에 재면 무늬 경계의 반올림이 섞인다. 멈춘 뒤에 잰다
  for (let i = 0; i < 40; i++) g.draw(0.12, 1);
  for (const o of w.tiles) if (o.gone <= 0) w.lose(o, "harvest");
  for (const k of ["rail", "railPine", "railCherry", "gate", "gatePine", "gateCherry", "dike", "lamp", "scare", "pave", "gravel"]) m.bag[k] = 99;
  const grab = (k) => { (g.camera.near = near * k), g.camera.updateProjectionMatrix(), g.renderer.render(g.scene, g.camera); const d = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  const step = (n) => { for (let i = 0; i < n; i++) g.tick({}); };
  const sets = [["rail", "gate", "pave"], ["railPine", "gatePine", "gravel"], ["railCherry", "gateCherry", "pave"], ["dike", "gate", "gravel"]];
  for (const [rail, door, road] of sets) for (const open of [false, true]) {
    for (const o of w.tiles) if (o.gone <= 0) w.lose(o, "harvest");
    w.floors = {}, w.floorsN++;
    w.layTiles(m, road, [21.5, 23.5], [24.5, 26.5], 0), w.layTiles(m, rail, [20.5, 22.5], [21.5, 22.5], 0), w.layTiles(m, door, [22.5, 22.5], null, 0), w.layTiles(m, rail, [23.5, 22.5], [25.5, 22.5], 0), w.layTiles(m, rail, [20.5, 23.5], [20.5, 26.5], 0), w.layTiles(m, "lamp", [24.5, 24.5], null, 0), w.layTiles(m, "scare", [22.5, 25.5], null, 0);
    // 계산 밖에서 놓았으므로 베인 풀을 화면에서도 걷는다
    g.farm.wild.forEach((_, n) => w.bodies[g.props.length + n].gone > 0 && g.farm.grow(n, 0));
    if (open) w.swing(m, w.tileAt(22.5, 22.5));
    for (let i = 0; i < 9; i++) g.draw(0.12, 1), await new Promise((r) => setTimeout(r, 60));
    grab(1);
    const a = grab(1), d = grab(0.7);
    let k = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 24) k++;
    out.push(k);
  }
  // 물길: 홈통과 마개, 물, 펌프, 물레방아 (물가가 아니어도 모습만 세운다)
  for (const t of [400, 720]) {
    for (const o of w.tiles) if (o.gone <= 0) w.lose(o, "harvest");
    (w.floors = {}), w.floorsN++, (w.puddles = w.puddles.filter((q) => q.spring)), (w.clock = t);
    for (const k of ["trough", "sluice"]) m.bag[k] = 99;
    w.layTiles(m, "trough", [20.5, 23.5], [24.5, 23.5], 0), w.layTiles(m, "sluice", [22.5, 24.5], null, 0), w.setTile("wheel", 25.5, 23.5), w.setTile("pump", 20.5, 24.5), w.link(25.5, 23.5), w.link(20.5, 24.5);
    w.charge(w.tileAt(21.5, 23.5), 7, "water"), step(30);
    for (let i = 0; i < 9; i++) g.draw(0.12, 1), await new Promise((r) => setTimeout(r, 60));
    grab(1);
    const a = grab(1), d = grab(0.7);
    let k = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 24) k++;
    out.push(k);
  }
  // 거름: 짚 위에 작물, 재와 퇴비를 섞은 밭, 빈 통과 찬 통
  for (const day of [0, 9]) {
    for (const o of w.tiles) if (o.gone <= 0) w.lose(o, "harvest");
    for (const o of [...w.plots]) w.raze(o.x, o.z);
    (w.loot = []), (w.puddles = w.puddles.filter((q) => q.spring));
    for (let i = 0; i < 12; i++) { const b = w.addPlot(20.5 + (i % 4), 22.5 + Math.floor(i / 4)); i % 3 && w.raise(b, ["carrot", "cabbage", "tomato", "wheat"][i % 4], day ? 1 : 0.1), (b.moist = i % 2 === 0), i < 6 ? w.setTile("mulch", b.x, b.z) : (b.rich = i % 2 ? "ash" : "compost"); }
    w.setTile("composter", 25.5, 23.5).brew = [[20, day ? 0 : 99]], w.setTile("composter", 25.5, 24.5), step(5);
    for (let i = 0; i < 9; i++) g.draw(0.12, 1), await new Promise((r) => setTimeout(r, 60));
    grab(1);
    const a = grab(1), d = grab(0.7);
    let k = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 24) k++;
    out.push(k);
  }
  return out;
});
ok("깜빡임이 없다", flick.every((n) => n <= 20), flick), console.log("  ", JSON.stringify(flick));
ok("오류 없음", !errs.length, errs.slice(0, 4));
await b.close();
process.exit(bad ? 1 : 0);
