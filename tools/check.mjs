// 시안의 단추를 모두 눌러 보며 오류가 없는지, 놓인 물건이 서로 겹치지 않는지 본다 (먼저 빌드한다). 아티팩트처럼 바깥 요청을 막고 돌린다.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", "4180", "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch("http://localhost:4180/").then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const bad = [];
p.on("pageerror", (e) => bad.push(e.message));
p.on("console", (m) => m.type() === "error" && bad.push(m.text()));
await p.route("**/*", async (r) => {
  if (r.request().resourceType() !== "document") return r.continue();
  const q = await r.fetch();
  await r.fulfill({ response: q, headers: { ...q.headers(), "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'" } });
});
await p.goto("http://localhost:4180/");
await p.evaluate(() => window.__view.ready);
await p.evaluate(() => window.__view.hold(true));
const n = await p.evaluate(async () => {
  const v = window.__view;
  let n = 0;
  for (const view of [2, 0, 1]) {
    document.querySelectorAll("#views button")[view].click();
    const box = ["#none", "#hero-box", "#slime-box"][view];
    for (const k of document.querySelectorAll(box + " button")) {
      k.click();
      n++;
      await new Promise((r) => setTimeout(r, 15));
      if (k.getAttribute("aria-pressed") !== "true" && k.textContent !== "웃기") throw new Error("눌림 표시가 없다: " + k.textContent);
    }
  }
  await new Promise((r) => setTimeout(r, 1500));
  v.frame(0.05);
  return `${n}개, 그리기 ${v.renderer.info.render.calls}회, 삼각형 ${v.renderer.info.render.triangles}, 텍스처 ${v.renderer.info.memory.textures}`;
});
const hit = await p.evaluate(() => window.__view.clashes());
console.log(hit.length ? `겹친 물건 ${hit.length}쌍:\n  ` + hit.join("\n  ") : "겹친 물건 없음");
if (hit.length) bad.push("물건이 겹친다");
console.log("단추", n, bad.length ? "오류: " + [...new Set(bad)].join(" / ") : "오류 없음");
await b.close();
process.exit(bad.length ? 1 : 0);
