// 시험판을 진짜 키보드, 마우스, 터치로 눌러 본다 (먼저 빌드한다). 아티팩트처럼 바깥 요청을 막는다.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = "4181", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
const ok = (name, yes, note = "") => (yes || bad++, console.log(yes ? "통과" : "실패", name, note));
async function open(opt) {
  const p = await b.newPage(opt), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.route("**/play.html", async (r) => {
    const q = await r.fetch();
    await r.fulfill({ response: q, headers: { ...q.headers(), "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'" } });
  });
  await p.goto(`http://localhost:${PORT}/play.html`);
  await p.evaluate(() => window.__play.ready);
  return { p, errs, me: () => p.evaluate(() => { const { x, z, yaw, act, stamina, speed } = window.__play.world.now.players[0]; return { x, z, yaw, act, stamina, speed }; }) };
}
const pc = async () => {
  const { p, errs, me } = await open({ viewport: { width: 640, height: 400 } });
  const a = await me();
  await p.keyboard.down("KeyA");
  await p.waitForTimeout(500);
  const c = await me();
  // 화면의 왼쪽으로 갔는가: 카메라의 오른쪽 축에 견준다
  const side = (c.x - a.x) * Math.cos(0.6) - (c.z - a.z) * Math.sin(0.6);
  ok("A는 화면 왼쪽으로", side < -0.5, side.toFixed(2) + "칸");
  await p.keyboard.up("KeyA");
  await p.keyboard.down("ShiftLeft");
  await p.keyboard.down("KeyD");
  await p.waitForTimeout(500);
  ok("Shift로 달린다", (await me()).speed > 4.5);
  await p.keyboard.press("Space");
  await p.waitForTimeout(60);
  ok("Space로 구른다", (await me()).act === "roll");
  await p.keyboard.up("KeyD");
  await p.keyboard.up("ShiftLeft");
  await p.waitForTimeout(900);
  await p.mouse.move(560, 210);
  await p.mouse.down();
  await p.waitForTimeout(120);
  const s = await me(), right = -Math.sin(s.yaw) * Math.cos(0.6) + Math.cos(s.yaw) * Math.sin(0.6);
  ok("클릭하면 마우스 쪽으로 벤다", s.act === "blow" && right > 0.8, right.toFixed(2));
  await p.mouse.up();
  for (let i = 0; i < 4; i++) await p.click("#look");
  await p.waitForTimeout(400);
  const hit = await p.evaluate(() => window.__play.clashes());
  ok("겹친 물건 없음", !hit.length, hit.slice(0, 6).join(" / "));
  // 깜빡임: 카메라의 가까운 면만 바꿔 그려, 보이는 면이 달라진 픽셀을 센다 (tools/flicker.mjs와 같은 방법)
  const flick = await p.evaluate(() => {
    const g = window.__play, me = g.world.now.players[0], gl = g.renderer.getContext(), c = gl.canvas, near = g.camera.near;
    g.hold(true);
    const shot = (k) => {
      g.camera.near = near * k;
      g.camera.updateProjectionMatrix();
      g.renderer.render(g.scene, g.camera);
      const d = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d);
      return d;
    };
    return [[21.4, 15.4], [23.4, 16.6], [30, 20]].map(([x, z]) => {
      (me.x = x), (me.z = z);
      for (let i = 0; i < 30; i++) g.draw(0.05, 1);
      shot(1);
      const a = shot(1), b = shot(0.7);
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
      return n;
    });
  });
  ok("깜빡임", Math.max(...flick) <= 20, flick.join(", ") + "픽셀");
  const draw = await p.evaluate(() => ({ calls: window.__play.renderer.info.render.calls, tris: window.__play.renderer.info.render.triangles }));
  ok("그리기 횟수", draw.calls < 120, `${draw.calls}회, 삼각형 ${draw.tris}`);
  ok("PC 오류 없음", !errs.length, [...new Set(errs)].join(" / "));
};
const phone = async () => {
  const { p, errs, me } = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const c = await p.context().newCDPSession(p), touch = (type, pts) => c.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const a = await me();
  await touch("touchStart", [[160, 250, 1]]);
  await touch("touchMove", [[230, 250, 1]]);
  await p.waitForTimeout(600);
  const m = await me(), side = (m.x - a.x) * Math.cos(0.6) - (m.z - a.z) * Math.sin(0.6);
  ok("스틱을 오른쪽 끝까지 밀면 달린다", side > 0.8 && m.speed > 4, side.toFixed(2) + "칸");
  const u = await p.locator("#use").boundingBox();
  await touch("touchStart", [[230, 250, 1], [u.x + 40, u.y + 40, 2]]);
  await p.waitForTimeout(100);
  ok("움직이면서 공격한다", (await me()).act === "blow");
  await touch("touchEnd", []);
  await p.waitForTimeout(500);
  const r = await p.locator("#roll").boundingBox();
  await touch("touchStart", [[r.x + 30, r.y + 30, 3]]);
  await p.waitForTimeout(80);
  ok("구르기 단추", (await me()).act === "roll");
  await touch("touchEnd", []);
  ok("터치 오류 없음", !errs.length, [...new Set(errs)].join(" / "));
};
await Promise.all([pc(), phone()]);
await b.close();
process.exit(bad ? 1 : 0);
