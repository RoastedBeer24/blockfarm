// 멀리서 난 일이 멀게 들리는가, 안내 상자가 얼굴을 덮거나 서로 겹치지 않는가 (먼저 빌드한다).
//   node tools/far-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4192", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] }), p = await b.newPage({ viewport: { width: 1024, height: 600 } });
let bad = 0;
const ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, more), on || bad++), errs = [];
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
await p.goto(`http://localhost:${PORT}/play.html?yard`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const loud = await p.evaluate(async () => {
  // 나가는 길목에서 소리의 크기를 엿본다
  const taps = [], c0 = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode) { const n = this.context.createAnalyser(); n.fftSize = 32768; taps.push(n), c0.call(this, n); } return c0.call(this, d, ...a); };
  const g = window.__play;
  g.begin(), g.hold(true), (g.renderer.render = () => {}), g.controls.onWake();
  await new Promise((r) => setTimeout(r, 400));
  const w = g.world.now, m = w.me, d = new Float32Array(32768), wait = (t) => new Promise((r) => setTimeout(r, t));
  const peak = () => { let q = 0; for (const a of taps) { a.getFloatTimeDomainData(d); for (const v of d) q = Math.max(q, Math.abs(v)); } return +q.toFixed(3); };
  const at = async (far, n) => {
    await wait(900);
    g.tick({ mx: 0, mz: 0 });
    w.tick(new Map([[1, { mx: 0, mz: 0 }]].map(([k, v]) => [k, { ...v, skill: -1 }])));
    const real = w.tick;
    // 그 거리에서 폭발이 났다고 알린다
    w.tick = function (i) { real.call(this, i); w.events.length = 0; for (let k = 0; k < n; k++) w.events.push({ type: "boom", x: m.x + far, z: m.z, r: 1 }); };
    const c0 = g.camera.position.clone();
    g.tick({ mx: 0, mz: 0 }), (w.tick = real), g.draw(1 / 60, 1);
    const jolt = g.camera.position.distanceTo(c0);
    await wait(250);
    return [peak(), +jolt.toFixed(3)];
  };
  return { near: await at(2, 1), mid: await at(14, 1), far: await at(30, 1), many: await at(2, 25) };
});
ok("멀수록 작게 들린다", loud.near[0] > 0.2 && loud.mid[0] < loud.near[0] * 0.7 && loud.mid[0] > 0.02 && loud.far[0] < 0.01, JSON.stringify(loud));
ok("한꺼번에 나도 한계를 넘지 않는다", loud.many[0] <= 0.96, String(loud.many[0]));
const tags = await p.evaluate(() => {
  const g = window.__play, w = g.world.now, m = w.me, V = g.scene.position.constructor;
  let seen = 0, face = 0, cross = 0, off = 0;
  const list = w.bodies.filter((b) => b.gone <= 0).filter((b, i) => b.kind !== "grass" || i % 4 === 0).slice(0, 260);
  for (const b of list) {
    const a = b.id * 2.4;
    [m.x, m.z] = w.walls.settle(b.x + Math.cos(a) * (b.r + 0.75), b.z + Math.sin(a) * (b.r + 0.75), 0.45, 0, 1.8), (m.y = 0), (m.yaw = Math.atan2(b.x - m.x, b.z - m.z));
    for (let k = 0; k < 4; k++) g.tick({ mx: 0, mz: 0 });
    for (let k = 0; k < 12; k++) g.draw(0.1, 1);
    const R = ["#focus", "#grabtag"].map((q) => document.querySelector(q)).filter((e) => !e.hidden).map((e) => e.getBoundingClientRect());
    if (!R.length) continue;
    seen++;
    if (R.length > 1 && R[0].left < R[1].right - 1 && R[1].left < R[0].right - 1 && R[0].top < R[1].bottom - 1 && R[1].top < R[0].bottom - 1) cross++;
    const px = (y) => { const v = new V(m.x, m.y + y, m.z).project(g.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, [x, t] = px(1.7), [, c] = px(1.15);
    for (const A of R) A.left < x + 12 && A.right > x - 12 && A.top < c && A.bottom > t && face++, (A.top < 0 || A.left < 0 || A.right > innerWidth) && off++;
  }
  return { seen, face, cross, off };
});
ok("안내 상자가 얼굴을 덮지 않는다", tags.seen > 30 && !tags.face && !tags.cross && !tags.off, JSON.stringify(tags));
ok("오류 없음", !errs.length, errs.slice(0, 3).join(" | "));
await b.close();
process.exit(bad ? 1 : 0);
