// 물자국이 깜빡이지 않는가 (먼저 빌드한다. 40초쯤). 물을 쏟아 마르게 두고, 젖은 몸에서 떨어지는 물방울까지 세며
// 자국이 꺼졌다 켜진 횟수와, 바뀌었다가 곧 되돌아온 픽셀을 센다. DIST로 다른 폴더의 빌드를 잰다.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4197";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort", ...(process.env.DIST ? ["--outDir", process.env.DIST] : [])], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 360, height: 240 } }), errors = [];
p.on("pageerror", (e) => errors.push(e.message));
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const r = await p.evaluate(async () => {
  const g = window.__play;
  g.begin(), g.hold(true), g.renderer.setPixelRatio(1);
  const w = g.world.now, m = w.me, gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  (w.clock = 720), (w.flowing = false), (w.forced = "sun"), (m.x = 24.5), (m.z = 21.5);
  const mark = [];
  g.scene.traverse((o) => o.material?.uniforms?.uDamp && mark.push(o));
  const low = mark.sort((a, c) => a.position.y - c.position.y)[0];
  const step = (n) => { for (let i = 0; i < n; i++) g.tick({}); g.draw(n / 60, 1); };
  const grab = () => { g.renderer.render(g.scene, g.camera); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  const far = (a, c, i) => Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]);
  const run = (n, each) => {
    let flips = 0, worst = 0, on = low.visible;
    const f = [];
    for (let i = 0; i < n; i++) {
      each?.(i), step(6);
      if (low.visible !== on) flips++, (on = low.visible);
      f.push(grab()), f.length > 4 && f.shift();
      // 바뀌었다가 0.3초 안에 되돌아온 것. 사람은 숨을 쉬므로 가운데는 뺀다
      if (f.length === 4) { let c = 0; for (let k = 0; k < W * H; k++) { const x = k % W, y = (k / W) | 0; if (Math.abs(x - W / 2) < 26 && Math.abs(y - H / 2) < 40) continue; const q = k * 4; if (far(f[0], f[3], q) < 12 && (far(f[0], f[1], q) > 24 || far(f[0], f[2], q) > 24)) c++; } worst = Math.max(worst, c); }
    }
    return { flips, worst };
  };
  // 카메라가 자리를 잡을 때까지 기다린다
  for (let i = 0; i < 30; i++) step(6);
  const none = run(8);
  for (const [x, z] of [[-1.6, 0.4], [1.7, 0.2], [0.4, 1.8]]) w.spill(m.x + x, m.z + z, 4, "water");
  step(30);
  // 물이 다 마른 다음의 자국만 본다
  w.puddles.length = 0;
  for (let i = 0; i < 10; i++) step(6);
  const dry = run(40), kept = low.visible;
  // 젖은 몸의 물방울: 자국이 하나씩 는다
  const wet = run(50, () => { m.state.wet = 8; });
  return { none, dry, kept, wet };
});
let bad = 0;
const ok = (name, pass, more = "") => (pass || bad++, console.log(pass ? "통과" : "실패", name, more));
ok("물이 마른 뒤에도 자국이 남는다", r.kept);
ok("마른 자국이 꺼졌다 켜지지 않는다", r.dry.flips === 0 && r.dry.worst <= r.none.worst + 100, JSON.stringify([r.none, r.dry]));
ok("물방울이 떨어져도 다른 자국이 깜빡이지 않는다", r.wet.flips === 0, JSON.stringify(r.wet));
ok("오류 없음", !errors.length, errors.join(" "));
await b.close(), server.kill(), process.exit(bad ? 1 : 0);
