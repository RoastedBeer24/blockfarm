// 시험판을 정해진 입력으로 돌리며 찍는다 (먼저 빌드한다). 계산은 틱으로 돌므로 언제나 같은 장면이 나온다.
//   node tools/play-shot.mjs [이름 일부]     결과: records/play/*.png
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4195", only = process.argv[2];
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
mkdirSync("records/play", { recursive: true });
const E = -Math.PI / 2; // +x를 보는 방향
// at: 선 자리, do: 틱마다의 입력, shots: 찍을 틱, near: 가까이
const CAM = Math.atan2(-Math.sin(0.6), -Math.cos(0.6)); // 카메라 쪽을 본다
const RUNS = [
  { name: "open-a", at: [16.4, 21.6], aim: CAM, use: [0], shots: [2, 5, 8, 11, 15, 22], near: true },
  { name: "open-b", at: [16.4, 21.6], aim: CAM, use: [0, 16], shots: [18, 21, 25, 28, 32, 40], near: true },
  { name: "open-c", at: [16.4, 21.6], aim: E, use: [0, 16, 32], shots: [37, 41, 45, 48, 53, 62], near: true },
  { name: "cut1", at: [21.5, 14.8], aim: E, use: [0], shots: [3, 7, 10, 13, 17, 24], near: true },
  { name: "cut2", at: [21.5, 14.8], aim: E, use: [0, 16], shots: [19, 23, 26, 29, 33, 40], near: true },
  { name: "stab", at: [21.2, 14.8], aim: E, use: [0, 16, 32], shots: [38, 43, 47, 51, 57, 66], near: true },
  { name: "roll", at: [22.4, 18.2], move: [-1, 0], until: 2, roll: [1], shots: [4, 8, 13, 18, 23, 28], near: true },
  { name: "run", at: [18, 18.6], move: [1, 0.1], run: true, shots: [20, 25, 30, 35, 40, 45], near: true },
  { name: "wide", at: [21.5, 14.8], aim: E, use: [0], shots: [11] },
  { name: "ghost", at: [13.4, 5.2], shots: [2] },
  { name: "phone", at: [21.5, 14.8], aim: E, use: [0], shots: [11], phone: [844, 390] },
  { name: "tall", at: [21.5, 14.8], aim: E, use: [0], shots: [11], phone: [390, 844] },
];
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
await Promise.all(RUNS.filter((r) => !only || r.name.includes(only)).map(async (r) => {
  const [width, height] = r.phone ?? (r.near ? [420, 400] : [1280, 720]);
  const p = await b.newPage({ viewport: { width, height }, hasTouch: !!r.phone, isMobile: !!r.phone });
  p.on("pageerror", (e) => console.log(r.name, "오류:", e.message));
  await p.goto(`http://localhost:${PORT}/play.html`);
  await p.evaluate(() => window.__play.ready);
  await p.evaluate(() => window.__play.hold(true));
  let n = 0;
  for (const s of r.shots) {
    await p.evaluate(({ r, n, s }) => {
      const g = window.__play, w = g.world.now, me = w.players[0];
      if (n === 0) {
        [me.x, me.z] = r.at;
        if (r.aim !== undefined) me.yaw = r.aim;
        if (r.near) (g.dist = 6.5), document.querySelectorAll("#help, #menu, #bars").forEach((e) => (e.style.display = "none"));
        for (let k = 0; k < 40; k++) g.draw(0.05, 1);
      }
      for (; n < s; n++) {
        const go = r.move && n < (r.until ?? 1e9) ? r.move : [0, 0];
        g.tick({ mx: go[0], mz: go[1], run: !!r.run, use: !!r.use?.includes(n), roll: !!r.roll?.includes(n), aim: r.aim ?? null });
        g.draw(1 / 60, 1);
      }
    }, { r, n, s });
    n = s;
    await p.screenshot({ path: `records/play/${r.name}-${String(s).padStart(2, "0")}.png` });
  }
  await p.close();
}));
await b.close();
process.exit(0);
