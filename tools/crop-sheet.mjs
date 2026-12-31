// 작물을 한 장에 늘어놓아 본다 (먼저 빌드한다). 계절마다 심은 모습, 덜 자란 모습, 거둔 것.
//   node tools/crop-sheet.mjs 폴더 [plant|loot|dark] [계절 0..3] [몇째부터] [몇 개]     dark는 검은 윤곽만 (서로 구별되는가)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [, , dir = "records", what = "plant", season = "0", from = "0", count = "80"] = process.argv, PORT = process.env.PORT ?? String(4400 + +season * 3 + ["plant", "loot", "dark"].indexOf(what) + +from);
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 640, height: 400 } });
p.on("pageerror", (e) => console.log("오류", e.message)), p.on("console", (m) => m.type() === "error" && console.log("기록", m.text().slice(0, 200)));
await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const url = await p.evaluate(async ([what, season, from, count]) => {
  const g = window.__play, C = g.CROPS, ids = Object.keys(C).filter((k) => (C[k].bed === "pot" ? 3 : C[k].when[0]) === +season || false).slice(+from, +from + +count);
  const S = 150, per = what === "plant" ? 2 : 1, cols = what === "plant" ? 6 : 12, rows = Math.ceil(ids.length / cols), v = document.createElement("canvas"), q = v.getContext("2d");
  (v.width = cols * S * per), (v.height = rows * (S + 18)), (q.fillStyle = what === "dark" ? "#f3ead6" : "#86b96a"), q.fillRect(0, 0, v.width, v.height), (q.font = "14px sans-serif"), (q.textAlign = "center");
  const names = ids.flatMap((k) => (what === "loot" ? [`loot-${k}`] : what === "dark" ? [`crop-${k}`] : [`crop-${k}-mid`, `crop-${k}`]));
  for (let i = 0; i < names.length; i += 12) {
    const list = Object.fromEntries(names.slice(i, i + 12).map((n) => [n, { model: n, yaw: what === "loot" ? 0.35 : 0.45, pitch: what === "loot" ? 0.4 : 0.8 }])), got = await g.shoot(list, S);
    for (const [n, src] of Object.entries(got)) {
      const j = names.indexOf(n), im = new Image();
      (im.src = src), await im.decode();
      const x = (j % (cols * per)) * S, y = Math.floor(j / (cols * per)) * (S + 18);
      if (what === "dark") { const t = document.createElement("canvas"), r = t.getContext("2d"); (t.width = t.height = S), r.drawImage(im, 0, 0), (r.globalCompositeOperation = "source-in"), (r.fillStyle = "#2a2030"), r.fillRect(0, 0, S, S), q.drawImage(t, x, y); }
      else q.drawImage(im, x, y);
      if (!n.endsWith("-mid")) (q.fillStyle = "#1f1a26"), q.fillText(C[ids[Math.floor(j / per)]].name, x + S / 2 - (per > 1 ? S / 2 : 0), y + S + 13);
    }
  }
  return v.toDataURL();
}, [what, season, from, count]);
writeFileSync(`${dir}/crops-${what}-${season}-${from}.png`, Buffer.from(url.split(",")[1], "base64"));
await b.close(), process.exit(0);
