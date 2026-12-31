// 시안을 빌드해 장면을 records/shots/*.png로 찍는다. 그림이나 렌더러를 고치면 이걸 돌려 눈으로 확인한다.
//   npm run shot              전부
//   npm run shot -- hero      이름에 hero가 들어간 것만
// 이 환경의 브라우저는 그래픽 카드 없이 그리므로 속도는 재지 않는다. 생김새만 확인한다.
import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const PORT = Number(process.env.SHOT_PORT ?? 4173), OUT = "records/shots", only = process.argv[2], SCALE = Number(process.env.SHOT_SCALE ?? 1);
// look: 시점, look2: 예시 번호, turn: 몸을 돌리는 각도, clip/t: 동작과 시각
const SHOTS = [
  { name: "farm", view: "farm" },
  { name: "farm-near", view: "farm", zoom: 0.5 },
  ...[0, 1, 2, 3].map((i) => ({ name: `hero-${i + 1}`, view: "hero", preset: i, size: [560, 720] })),
  ...[0, 1, 2, 3].map((i) => ({ name: `hero-${i + 1}-back`, view: "hero", preset: i, turn: 2.5, size: [560, 720] })),
  { name: "hero-side", view: "hero", preset: 1, turn: 1.4, size: [560, 720] },
  { name: "hero-smile", view: "hero", preset: 0, smile: true, size: [560, 720] },
  { name: "move-walk", view: "hero", preset: 0, clip: "walk", t: 0.18, turn: 0.7, size: [560, 720] },
  { name: "move-run", view: "hero", preset: 1, clip: "run", t: 0.12, turn: 0.7, size: [560, 720] },
  { name: "move-run-back", view: "hero", preset: 1, clip: "run", t: 0.3, turn: 2.3, size: [560, 720] },
  { name: "move-run-long", view: "hero", preset: 3, clip: "run", t: 0.3, turn: 2.3, size: [560, 720] },
  { name: "move-lift", view: "hero", preset: 0, clip: "swing", t: 0.18, turn: 0.7, size: [560, 720] },
  { name: "move-hit", view: "hero", preset: 0, clip: "swing", t: 0.32, turn: 0.7, size: [560, 720] },
  // 머리는 게임 시점처럼 위에서도, 옆과 뒤에서도 본다
  ...["short", "bob", "twin", "long"].flatMap((q) => [[0.3, 0.2], [1.5, 0.3], [2.7, 0.35], [-0.9, 0.85]].map(([turn, pitch], i) => ({ name: `cut-${q}-${i}`, view: "hero", preset: 0, hair: "hair-" + q, turn, pitch, zoom: 0.8, size: [480, 560] }))),
  ...[0.2, 0.37, 0.5, 0.76].map((t, i) => ({ name: `slime-hop-${i}`, view: "slime", hop: t, zoom: 0.62, size: [600, 480] })),
  { name: "slime-near", view: "slime", zoom: 0.5, size: [900, 700] },
  { name: "slime", view: "slime" },
  { name: "ui-phone", view: "hero", preset: 1, phone: [390, 844] },
  { name: "ui-wide", view: "farm", phone: [844, 390] },
];

if (!process.env.SHOT_SKIP_BUILD) execSync("npx vite build --logLevel warn", { stdio: "inherit" });
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100; i++) {
  if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 100));
}
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const todo = SHOTS.filter((s) => !only || s.name.includes(only));
const work = async (phone) => {
  const mine = todo.filter((s) => (phone ? s === phone : !s.phone));
  if (!mine.length) return;
  const page = await browser.newPage({ viewport: phone ? { width: phone.phone[0], height: phone.phone[1] } : { width: 1280, height: 800 }, deviceScaleFactor: SCALE });
  page.on("pageerror", (e) => console.log("페이지 오류:", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("콘솔:", m.text()));
  await page.goto(`http://localhost:${PORT}/${phone ? "" : "?bare"}`, { timeout: 90000 });
  await page.evaluate(() => window.__view.ready);
  await page.evaluate(() => window.__view.hold(true));
  for (const s of mine) {
    const [width, height] = s.phone ?? s.size ?? [1280, 800];
    if (!s.phone) await page.setViewportSize({ width, height });
    await page.waitForTimeout(60);
    await page.evaluate(async (s) => {
      const v = window.__view;
      if (s.preset !== undefined) {
        const l = structuredClone(v.PRESETS[s.preset].look);
        if (s.hair) l.parts.hair = s.hair;
        await v.wear(l);
      }
      v.look(s.view);
      if (s.zoom) v.camera.position.sub(v.orbit.target).multiplyScalar(s.zoom).add(v.orbit.target);
      if (s.pitch) {
        const d = v.camera.position.distanceTo(v.orbit.target), a = 0.35;
        v.camera.position.set(Math.sin(a) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(a) * Math.cos(s.pitch)).multiplyScalar(d).add(v.orbit.target);
      }
      if (s.turn) v.hero.group.rotation.y += s.turn;
      v.smile(!!s.smile);
      if (s.hop !== undefined) {
        v.slimes[0].group.visible = false;
        v.orbit.target.set(24, 0.7, 16.4);
        v.camera.position.add(new v.camera.position.constructor(0.9, 0, 0.9));
        for (const [n, b] of v.slimes[1].actions) n === "walk" ? (b.reset().play(), b.setEffectiveWeight(1), (b.time = s.hop)) : b.stop();
      } else v.slimes[0].group.visible = true;
      v.hero.play("idle");
      v.frame(s.hop === undefined ? 0.3 : 0);
      if (s.clip) (v.hero.play(s.clip), v.frame(0.0001));
      v.hero.blink = 1;
      const a = s.clip && v.hero.actions.get(s.clip);
      if (a) {
        for (const [n, b] of v.hero.actions) if (n !== s.clip) b.stop();
        a.stopFading().setEffectiveWeight(1);
        a.time = s.t;
      }
      v.frame(0);
    }, s);
    // 단추까지 함께 담는 장면은 화면을 계속 그리게 두고 찍는다 (멈춰 두면 캔버스가 밀려 찍힌다)
    if (s.phone) (await page.evaluate(() => window.__view.hold(false)), await page.waitForTimeout(1200));
    await page.screenshot({ path: `${OUT}/${s.name}.png` });
    console.log(s.name);
  }
};
await Promise.all([work(null), ...todo.filter((s) => s.phone).map(work)]);
await browser.close();
server.kill();
