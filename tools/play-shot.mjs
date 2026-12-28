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
// at: 선 자리, keys: 틱마다의 입력, shots: 찍을 틱, near: 가까이, set: 시작하기 전에 만질 것
const CAM = Math.atan2(-Math.sin(0.6), -Math.cos(0.6)); // 카메라 쪽을 본다
const OPEN = [16.4, 23.6];
const RUNS = [
  { name: "open-a", at: OPEN, aim: CAM, keys: { use: [0] }, shots: [4, 14, 19, 23, 28, 40], near: true },
  { name: "open-b", at: OPEN, aim: CAM, keys: { use: [0, 30] }, shots: [36, 46, 51, 55, 60, 72], near: true },
  { name: "open-c", at: OPEN, aim: E, keys: { use: [0, 30, 60] }, shots: [68, 82, 88, 93, 100, 114], near: true },
  { name: "jump", at: OPEN, aim: CAM, keys: { jump: [0] }, shots: [3, 10, 18, 26, 34, 40], near: true },
  { name: "air", at: OPEN, aim: CAM, keys: { jump: [0], use: [8, 26] }, shots: [14, 20, 25, 33, 41, 52], near: true },
  { name: "shove", at: [24.4, 18.4], aim: E, keys: { shove: [0] }, shots: [6, 12, 16, 24, 34, 60], near: true },
  { name: "throw", at: [26.7, 21.3], aim: E, keys: { grab: [0], use: [40] }, shots: [3, 25, 45, 52, 60, 80], near: true, yaw: E - 0.6 },
  { name: "heat", at: [27.2, 18.4], aim: E, hold: { heat: [0, 110] }, keys: { use: [140] }, shots: [20, 60, 100, 130, 164, 175], near: true },
  { name: "burn", at: [27.2, 18.4], aim: E, hold: { heat: [0, 100] }, go: [[110, 24.4, 17.2]], keys: { use: [115, 145, 175, 220, 250] }, shots: [140, 170, 200, 260, 320, 420] },
  { name: "brush", at: [31.6, 21.9], move: [0, -1], keys: {}, shots: [4, 30, 60, 90, 120, 150], near: true },
  { name: "crop", at: [12, 13.5], move: [1, 0], keys: {}, shots: [10, 40, 70, 100, 130, 160], near: true },
  { name: "tree", at: [13.2, 7.4], move: [0, -1], keys: {}, shots: [30, 60] },
  { name: "wide", at: [24, 18], aim: E, keys: {}, shots: [2] },
  { name: "phone", at: [24.6, 18.2], aim: E, keys: { grab: [0] }, shots: [20], phone: [844, 390] },
  { name: "tall", at: [27.2, 18.4], aim: E, keys: {}, shots: [11], phone: [390, 844] },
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
        me.yaw = r.yaw ?? r.aim ?? me.yaw;
        if (r.near) (g.dist = 7), document.querySelectorAll("#help, #menu, #bars, #offer").forEach((e) => (e.style.display = "none"));
        for (let k = 0; k < 40; k++) g.draw(0.05, 1);
      }
      for (; n < s; n++) {
        for (const [k, x, z] of r.go ?? []) if (k === n) (me.x = x), (me.z = z);
        const i = { mx: r.move?.[0] ?? 0, mz: r.move?.[1] ?? 0, run: false, aim: r.aim ?? null, far: null };
        for (const k of ["use", "roll", "jump", "shove", "grab"]) i[k] = !!r.keys[k]?.includes(n);
        i.heat = !!r.hold && n >= r.hold.heat[0] && n < r.hold.heat[1];
        g.tick(i);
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
