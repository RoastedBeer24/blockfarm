// 꾸미기의 어울림을 한눈에 본다 (먼저 빌드한다): 가로와 세로에 놓은 두 칸의 모든 조합을 작은 사진으로 늘어놓는다.
//   node tools/fit-shot.mjs 결과.png hair hat [고정할 부품 "bang=bang-short,ear=ear-elf"] [보는 곳 head|hat|back|face|chest] [세로에서 고를 이름들]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [out, rows, cols, fix = "", near = "hat", only = "", colsOnly = ""] = process.argv.slice(2), PORT = process.env.PORT ?? "4187";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 300, height: 200 } });
p.on("pageerror", (e) => console.log("오류", e.message));
await p.goto(`http://localhost:${PORT}/play.html?yard`, { timeout: 90000 });
await p.evaluate(() => window.__play.ready);
const size = await p.evaluate(async ({ rows, cols, fix, near, only, colsOnly }) => {
  const g = window.__play, all = (s, pick) => g.LOOKS.find((q) => q.slot === s).items.filter(([k]) => !pick || pick.split(",").includes(k.replace(/^\w+-/, "") || "none"));
  g.begin(), g.front.go("look");
  const R = all(rows, only), C = all(cols, colsOnly), list = [], box = document.createElement("div");
  box.id = "sheet";
  box.style.cssText = `position:fixed;left:0;top:0;z-index:999;background:#cfe6df;display:grid;grid-template-columns:repeat(${C.length + 1},100px);font:700 12px sans-serif;color:#432`;
  box.append(document.createElement("div"), ...C.map(([, n]) => Object.assign(document.createElement("div"), { textContent: n })));
  for (const [r, name] of R) {
    box.append(Object.assign(document.createElement("div"), { textContent: name }));
    for (const [c] of C) {
      const look = structuredClone(g.PRESETS[0].look), im = document.createElement("img");
      Object.assign(look.parts, { top: "top-shirt", held: "", mark: "" }, Object.fromEntries(fix.split(",").filter(Boolean).map((q) => q.split("="))), { [rows]: r, [cols]: c });
      look.size = 1;
      im.style.cssText = "width:100px;height:100px";
      box.append(im);
      list.push(new Promise((ok) => (im.onload = ok)));
      (window.__want ??= []).push({ key: `fit${near}${JSON.stringify(look.parts)}`, look, near, done: (url) => (im.src = url) });
    }
  }
  document.body.append(box);
  g.host.shots(window.__want);
  await Promise.all(list);
  return [box.scrollWidth, box.scrollHeight];
}, { rows, cols, fix, near, only, colsOnly });
await p.setViewportSize({ width: size[0], height: size[1] });
await (await p.$("#sheet")).screenshot({ path: out });
await b.close();
process.exit(0);
