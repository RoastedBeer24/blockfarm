// 계절과 날씨가 화면에서도 제대로 도는가 (먼저 빌드한다): 땅의 색, 맨가지, 언 연못, 번개, 시듦, 저장, 우편함, 바꿔 보기.
//   node tools/season-check.mjs [사진을 둘 폴더]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4197", dir = process.argv[2], server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 640, height: 400 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++);
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
await p.evaluate(() => {
  const g = window.__play;
  g.begin(), g.hold(true);
  window.run = (n, f = {}, every = 20) => { for (let i = 0; i < n; i++) g.tick(typeof f === "function" ? f(i) : f), i % every === 0 && g.draw(every / 60, 1); };
  window.put = (x, z) => { const w = g.world.now, m = w.me; [m.x, m.z] = w.fit(m, x, z), (m.y = 0), (m.act = "none"), (m.stamina = 100); };
  // 화면 가운데 둘레의 평균 색
  window.mean = () => { g.draw(1, 1); const c = document.createElement("canvas"); (c.width = 64), (c.height = 40); const q = c.getContext("2d", { willReadFrequently: true }); q.drawImage(g.renderer.domElement, 0, 0, 64, 40); const d = q.getImageData(0, 0, 64, 40).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k] / (d.length / 4); return s.map(Math.round); };
});
const shot = async (n) => dir && (await p.screenshot({ path: `${dir}/${n}.png` }));
const look = [];
for (const [s, name] of ["봄", "여름", "가을", "겨울"].entries()) {
  look.push(await p.evaluate(([s]) => { const g = __play, w = g.world.now; w.leap(s), (w.forced = "sun"), s === 3 && (w.snow = 0.8), (w.clock = 720), put(26, 28), run(30); const c = mean(), t = g.farm.fixed.find((f) => f.thing.name === "tree-1"); return { c, date: document.querySelector("#date").textContent }; }, [s]));
  await shot(`season-${s}`);
}
const [sp, su, au, wi] = look.map((q) => q.c);
ok("봄과 여름은 푸르고 여름이 더 짙다", sp[1] > sp[0] && su[1] > su[0] && su[0] < sp[0], look);
ok("가을은 누렇고 겨울은 희다", au[0] > au[1] && au[0] > au[2] * 1.4 && Math.min(...wi) > 120 && wi[2] > wi[0] * 0.85, look);
ok("달력에 계절이 적힌다", look.every((q, i) => q.date.startsWith(["봄", "여름", "가을", "겨울"][i])), look);
const ice = await p.evaluate(() => {
  const g = __play, w = g.world.now, m = w.me, out = {}, P = w.pond, c = P.rounds[0];
  // 물가에서 가운데로 걸어 들어간다. 두께마다 어디까지 가고, 빠지는가
  for (const t of [0.16, 0.45, 0.6, 1]) {
    (w.ice = t), (w.holes = []), (m.health = 100);
    let x = c.x, z = c.z;
    while (P.edge(x, z) < 0.6) z += 0.1;
    put(x, z);
    let broke = 0, far = 0, top = -9;
    for (let i = 0; i < 260; i++) { g.tick({ mx: 0, mz: -1 }), i % 30 === 0 && g.draw(0.3, 1), (far = Math.max(far, -P.edge(m.x, m.z))), (broke = Math.max(broke, w.holes.length)); if (P.edge(m.x, m.z) < -0.6) top = Math.max(top, m.y); }
    out[t] = { broke: broke > 0, far: +far.toFixed(2), hp: m.health };
  }
  return out;
});
ok("얇은 얼음은 깨지고 두꺼운 얼음은 건넌다", ice[0.16].broke && ice[0.6].far > ice[0.16].far && !ice[1].broke && ice[1].far > 1.6 && ice[1].hp === 100, ice);
const fall = await p.evaluate(() => {
  const g = __play, w = g.world.now, m = w.me;
  // 걸으면 눈 위에 자국이 남아 그 자리가 달라 보인다. 자국은 그림에만 있다
  w.leap(1), (w.forced = "storm"), (w.clock = 700);
  const live = () => w.bodies.filter((b) => b.mat === "tree" && b.fix && b.gone <= 0 && !b.stump);
  const strike = (strong) => { const t = live().filter((b) => !b.burnt && b.state.burn <= 0)[3], seq = [0.1, (live().indexOf(t) + 0.5) / live().length, strong ? 0.1 : 0.9]; let n = 0; w.dice = () => seq[n++] ?? 0.5; w.lightning(), delete w.dice; return t; };
  run(120);
  const a = strike(false), lit = a.state.burn > 0;
  put(a.x + 2, a.z + 2), run(60);
  const was = w.solid.filter((l) => l.kind === "log" && l.gone <= 0).length, b = strike(true), logs = w.solid.filter((l) => l.kind === "log" && l.gone <= 0).length - was, loot = w.loot.filter((l) => l.t < 1e8 && Math.hypot(l.x - b.x, l.z - b.z) < 4).map((l) => l.kind).sort().join(" ");
  put(b.x + 1.5, b.z + 5.5), g.draw(0.9, 1), g.draw(0.9, 1);
  // 번개가 치는 모습을 사진으로 남긴다: 다음 박자에 앞의 나무에 떨어지게 한다
  const t = live().find((q) => !q.burnt && q.z > 12);
  put(t.x + 1, t.z + 3.5), run(60, {}, 6);
  w.lightning = function () { this.cutdown(t), this.events.push({ type: "lightning", x: t.x, z: t.z, target: t.id, strong: true }); };
  (w.thunder = 0), run(9, {}, 1), delete w.lightning;
  return { lit, stump: !!b.stump, loot, logs, a: a.id };
});
await shot("bolt");
ok("약한 번개는 나무를 태운다", fall.lit, fall);
ok("강한 번개는 나무를 쪼갠다", fall.stump && fall.loot === "coal coal" && fall.logs === 2, fall);
const wet = await p.evaluate(() => { const g = __play, w = g.world.now, m = w.me; let i = 0; while (w.bodies[0] && w.bodies.some((b) => b.state.burn > 0) && i++ < 60) run(120, {}, 120); return { sec: i * 2, lit: w.bodies.filter((b) => b.state.burn > 0).length }; });
ok("비가 나무의 불을 끈다", !wet.lit, wet);
const keep = await p.evaluate(() => {
  const g = __play; let w = g.world.now;
  w.leap(0), (w.forced = null);
  const b = w.addPlot(24.5, 34.5); w.raise(b, "carrot", 0.5);
  w.leap(1);
  const dead = b.dead, id = b.id;
  w.leap(3), (w.snow = 0.7);
  const before = JSON.stringify([w.day, w.luck, w.today(), w.ice, w.snow.toFixed(1)]);
  g.host.save(0), g.host.load(0), g.hold(true);
  w = g.world.now;
  run(2);
  const box = w.bodies.find((q) => q.fix?.name === "mailbox");
  put(box.x, box.z + 0.9), run(20);
  const read = w.offers(w.me, "read").list.some((o) => o.deed === "read");
  w.me.yaw = Math.PI * 0;
  g.tick({ deed: "read", mark: `b${box.id}` }), run(150);
  return { dead, still: w.plots.some((q) => q.dead), same: before === JSON.stringify([w.day, w.luck, w.today(), w.ice, w.snow.toFixed(1)]), before, read, say: document.querySelector("#say").textContent };
});
ok("철 지난 작물이 시들고, 불러와도 그렇다", keep.dead && keep.still, keep);
ok("불러와도 날짜와 날씨, 얼음과 눈이 같다", keep.same, keep);
ok("우편함에서 내일 날씨를 읽는다", keep.read && keep.say.includes("내일 날씨"), keep);
// 겹친 면이 다투는 픽셀: 카메라의 가까운 면만 바꿔 두 번 그려 견준다
const flick = await p.evaluate(() => {
  const g = __play, w = g.world.now, m = w.me, gl = g.renderer.getContext(), c = gl.canvas, near = g.camera.near, out = {};
  const grab = (k) => { (g.camera.near = near * k), g.camera.updateProjectionMatrix(), g.renderer.render(g.scene, g.camera); const d = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  for (const [s, sort, snow, ice] of [[1, "storm", 0, 0], [2, "wind", 0, 0], [3, "sun", 0.5, 0.3], [3, "blizzard", 1, 1]]) {
    w.leap(s), (w.forced = sort), (w.snow = snow), (w.ice = ice), (w.clock = 720);
    out[`${s} ${sort}`] = [[13.3, 13], [40, 16.8], [26, 28], [20, 43]].map(([x, z]) => {
      put(x, z), run(12, {}, 3);
      for (let i = 0; i < 12; i++) g.draw(0.1, 1);
      // 쏟아지는 비와 눈은 다음 장이면 딴 자리에 있으므로 빼고 잰다
      for (const k of ["rain", "snow", "storm", "leaves", "gale"]) g.weather[k].visible = false;
      grab(1);
      const a = grab(1), b = grab(0.7);
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
      return n;
    });
  }
  (g.camera.near = near), g.camera.updateProjectionMatrix();
  return out;
});
ok("깜빡임이 없다", Object.values(flick).flat().every((n) => n <= 20), flick), console.log("  ", JSON.stringify(flick));
// 설정의 바꿔 보기
await p.evaluate(() => (__play.hold(false), 0));
const trial = await p.evaluate(async () => {
  // 앞에서 우편함을 읽어 편지가 펼쳐져 있다
  document.querySelector("#letter button")?.click();
  document.querySelector("#menubtn").click();
  [...document.querySelectorAll("#menu button")].find((q) => /설정/.test(q.textContent))?.click();
  const n = document.querySelectorAll("#menu .trial button").length;
  document.querySelector('#menu .trial [data-act="season"][data-i="2"]')?.click(), document.querySelector('#menu .trial [data-act="sort"][data-k="wind"]')?.click();
  const w = __play.world.now;
  document.querySelector("#menu .trial")?.scrollIntoView();
  return { n, s: Math.floor((w.day - 1) / 28) % 4, forced: w.forced };
});
await shot("trial");
ok("설정에서 계절과 날씨를 바꿔 본다", trial.n === 20 && trial.s === 2 && trial.forced === "wind", trial);
ok("화면의 오류가 없다", !errs.length, errs.slice(0, 5));
console.log(bad ? `실패 ${bad}` : "모두 통과");
await b.close(), process.exit(bad ? 1 : 0);
