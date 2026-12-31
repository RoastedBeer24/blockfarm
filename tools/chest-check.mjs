// 보관 상자와 작물 도감이 화면에서도 제대로인가 (먼저 빌드한다): F로 열기, 눌러서 옮기기, 닫히는 때, 도감, 뚜껑의 깜빡임.
//   node tools/chest-check.mjs [사진을 둘 폴더]
import { light } from "./light.mjs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const dir = process.argv[2], PORT = process.env.PORT ?? "4377", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1000, height: 600 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++);
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && !/GPU stall|GL Driver/.test(m.text()) && errs.push(m.text().slice(0, 160)));
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
await light(p);
const until = (f, t = 6000) => p.waitForFunction(f, null, { timeout: t }).then(() => true, () => false);
const now = () => p.evaluate(() => { const g = window.__play, w = g.world.now, c = w.bodies[window.box]; return { open: g.bag.open, store: { ...c.store }, carrot: w.me.bag.carrot, stone: w.me.bag.stone, plank: w.me.bag.plank }; });
const cell = async (k) => (await p.evaluate((k) => window.__play.bag.slots.indexOf(k), k)) + 1;
await p.evaluate(() => {
  const g = window.__play;
  g.begin();
  const w = g.world.now, m = w.me;
  (w.forced = "sun"), (m.x -= 3.2), (m.z += 2.2), (m.yaw = Math.PI);
  Object.assign(m.bag, { carrot: 5, stone: 9, plank: 4 });
  window.box = w.build("chest", m.x, m.z + 0.95).id;
});
await p.waitForTimeout(700);
// 컴퓨터가 바쁘면 짧게 누른 것이 길게 누른 것으로 읽힐 수 있어 몇 번 눌러 본다
let opened = false;
for (let i = 0; i < 4 && !opened; i++) await p.keyboard.press("KeyF", { delay: 60 }), (opened = await until(() => window.__play.bag.open === "chest", 2500));
ok("F를 누르면 상자가 열린다", opened);
await p.waitForTimeout(300), await p.click(`#grid .slot:nth-child(${await cell("carrot")})`);
let s = await now();
ok("누르면 있는 대로 넣는다", s.carrot === 0 && s.store.carrot === 5, s);
await p.waitForTimeout(150), await p.click(`#grid .slot:nth-child(${await cell("stone")})`, { modifiers: ["Shift"] }), (s = await now());
ok("Shift를 누르면 하나만 넣는다", s.stone === 8 && s.store.stone === 1, s);
await p.waitForTimeout(150), await p.click('#chest [data-thing="carrot"]', { modifiers: ["Shift"] }), (s = await now());
ok("상자의 것을 누르면 꺼낸다", s.carrot === 1 && s.store.carrot === 4, s);
await p.waitForTimeout(150), await p.click("#same"), (s = await now());
ok("같은 것만 모두 넣는다", s.carrot === 0 && s.stone === 0 && s.plank === 4 && s.store.carrot === 5 && s.store.stone === 9, s);
dir && (await light(p, false), await p.waitForTimeout(1500), await p.screenshot({ path: `${dir}/chest.png` }), await light(p));
const box = await p.evaluate(() => { const q = document.querySelector("#bagwin .win").getBoundingClientRect(); return [q.top, q.bottom, innerHeight]; });
ok("창이 화면을 벗어나지 않는다", box[0] >= 0 && box[1] <= box[2] + 1, box);
await p.waitForTimeout(150), await p.click("#empty"), (s = await now());
ok("모두 꺼낸다", s.carrot === 5 && s.stone === 9 && !Object.keys(s.store).length, s);
await p.keyboard.press("Escape");
ok("Esc로 닫힌다", await until(() => window.__play.bag.open === ""));
await p.evaluate(() => { const g = window.__play, w = g.world.now; (w.bodies[window.box].store = { carrot: 3 }), g.bag.show("chest", window.box); }), await p.waitForTimeout(200);
await p.evaluate(() => { const w = window.__play.world.now; w.lose(w.bodies[window.box], "broke"); });
ok("상자가 부서지면 창이 닫히고 든 것이 쏟아진다", (await until(() => window.__play.bag.open === "")) && (await p.evaluate(() => window.__play.world.now.loot.some((l) => l.kind === "carrot" && l.n === 3))));
// ---- 도감
await p.evaluate(() => { const g = window.__play, w = g.world.now, q = w.addPlot(w.me.x, w.me.z + 0.95); w.raise(q, "radish", 1), (w.me.yaw = Math.PI), (window.name = g.CROPS.radish.name), (w.loot = []); });
// 다른 점검과 나란히 돌면 한 장이 0.3초를 넘기도 해서, 앞의 동작이 끝나기 전에 누른 것이 버려진다. 거둘 때까지 다시 누른다
let told = false;
for (let i = 0; i < 4 && !told; i++) await p.waitForTimeout(400), await p.keyboard.press("KeyF", { delay: 60 }), (told = await until(() => document.body.innerText.includes(`도감에 새로 적었다: ${window.name}`), 3000));
ok("처음 거두면 알린다", told);
await p.keyboard.press("KeyI").catch(() => {}), await p.evaluate(() => window.__play.bag.open || window.__play.bag.show("bag")), await p.click("#tobook"), await p.waitForTimeout(400);
const seen = await p.evaluate(() => { const C = window.__play.CROPS, q = (s) => document.querySelectorAll(`#bagbook ${s}`); return { n: q(".pages .slot").length, spring: Object.values(C).filter((c) => c.when.includes(0)).length, got: q(".pages .slot:not(.unknown)").length, shown: !document.querySelector("#bagbook").hidden && document.querySelector("#grid").hidden }; });
ok("이번 계절의 작물이 모두 있고 거둔 것만 채워진다", seen.shown && seen.n === seen.spring && seen.got === 1, seen);
await p.hover('#bagbook [data-crop="radish"]'), await p.waitForTimeout(200);
ok("가리키면 거둔 수를 보인다", (await p.innerText("#bagbook .note")).includes("지금까지 1개 수확"), await p.innerText("#bagbook .note"));
await p.click('#bagbook [data-season="-1"]'), await p.waitForTimeout(200);
ok("전체는 208종이다", (await p.locator("#bagbook .pages .slot").count()) === 208);
dir && (await light(p, false), await p.waitForTimeout(6000), await p.screenshot({ path: `${dir}/book.png` }), await light(p));
await p.click("#bagname"), await p.waitForTimeout(100);
ok("가방 탭으로 돌아온다", await p.evaluate(() => document.querySelector("#bagbook").hidden && !document.querySelector("#grid").hidden));
await p.click("#close");
// ---- 네 방향으로 놓고, 닫힌 때와 열린 때와 열리는 가운데의 겹친 면
await light(p, false);
const flick = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, m = w.me, out = [], gl = g.renderer.getContext(), c = gl.canvas, near = g.camera.near, boxes = [];
  g.hold(true);
  for (let i = 0; i < 4; i++) { const q = w.build("chest", m.x - 2.1 + i * 1.4, m.z + 1.5); (q.turn = (i * Math.PI) / 2), boxes.push(q); }
  const grab = (k) => { (g.camera.near = near * k), g.camera.updateProjectionMatrix(), g.renderer.render(g.scene, g.camera); const d = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  for (let i = 0; i < 8; i++) g.draw(0.1, 1), await new Promise((r) => setTimeout(r, 40));
  for (const [at, dt, n] of [[-1, 0.1, 8], [0, 0.05, 2], [0, 0.1, 9], [1, 0.1, 9], [2, 0.1, 9], [3, 0.1, 9]]) {
    g.bag.show(at < 0 ? "" : "chest", at < 0 ? -1 : boxes[at].id);
    for (let i = 0; i < n; i++) g.draw(dt, 1);
    grab(1);
    const a = grab(1), d = grab(0.7);
    let k = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 24) k++;
    out.push(k);
  }
  // 나무마다 다른 물건과 톱질대, 떨어진 재료
  g.bag.show("");
  for (const q of boxes) w.lose(q, "harvest");
  for (const wood of ["oak", "pine", "cherry"]) {
    const l = ["log", "crate", "bench", "pail", "saw"].map((k, i) => w.build(k, m.x - 2.4 + i * 1.25, m.z + 1.5, 0, k === "saw" ? undefined : wood));
    w.loot = ["stick", "firewood", "skewer", "kebab", "kebabMush", "kebabFruit", "roast"].map((kind, i) => ({ id: 8000 + i, kind, x: m.x - 2.4 + i * 0.8, y: 0, z: m.z - 1.4, vx: 0, vy: 0, vz: 0, t: 1, shy: 1 }));
    for (let i = 0; i < 6; i++) g.draw(0.05, 1), await new Promise((r) => setTimeout(r, 40));
    grab(1);
    const a = grab(1), d = grab(0.7);
    let k = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 24) k++;
    out.push(k);
    for (const q of l) w.lose(q, "harvest");
  }
  return out;
});
ok("깜빡임이 없다", flick.every((n) => n <= 20), flick), console.log("  ", JSON.stringify(flick));
ok("오류가 없다", !errs.length, errs);
await b.close();
process.exit(bad ? 1 : 0);
