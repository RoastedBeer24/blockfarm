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
  // 메인 화면에서 새로 시작한다
  await p.locator('#menu [data-act="new"]').click();
  await p.locator('#menu [data-act="begin"]').click();
  await p.waitForFunction(() => !window.__play.paused());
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
  await p.keyboard.up("ShiftLeft");
  await p.keyboard.press("ShiftLeft", { delay: 60 });
  await p.waitForTimeout(60);
  ok("Shift를 톡 치면 구른다", (await me()).act === "roll");
  await p.waitForTimeout(700);
  await p.keyboard.press("Space");
  await p.waitForTimeout(120);
  ok("Space로 뛴다", (await p.evaluate(() => window.__play.world.now.players[0].y)) > 0.3);
  await p.keyboard.up("KeyD");
  await p.waitForTimeout(900);
  await p.mouse.move(560, 210);
  await p.mouse.down();
  await p.waitForTimeout(120);
  const s = await me(), right = -Math.sin(s.yaw) * Math.cos(0.6) + Math.cos(s.yaw) * Math.sin(0.6);
  ok("클릭하면 마우스 쪽으로 벤다", s.act === "blow" && right > 0.8, right.toFixed(2));
  await p.mouse.up();
  // G로 들고, 누른 채 겨누고, 떼어 던진다. 상호작용 단추로는 들리지 않는다
  const put = (x, z, yaw) => p.evaluate(([x, z, yaw]) => Object.assign(window.__play.world.now.players[0], { x, z, yaw, stamina: 100, act: "none", tired: 0 }), [x, z, yaw]);
  const hold = (want) => p.waitForFunction((want) => window.__play.world.now.players[0].hold >= 0 === want, want, { timeout: 1500 }).then(() => true, () => false);
  // 이어지던 휘두르기가 끝나기를 기다린다
  await p.waitForTimeout(400);
  await p.waitForFunction(() => window.__play.world.now.players[0].act === "none");
  // 앞에서 깨졌을 수 있으므로 항아리를 다시 놓는다
  await p.evaluate(() => Object.assign(window.__play.world.now.bodies.find((b) => b.kind === "jar"), { gone: 0, x: 20.8, z: 18.2, y: 0, vx: 0, vz: 0, left: 1 }));
  // 물을 담아 두면 상호작용은 씻기가 된다 (비어 있으면 가방에 챙긴다)
  await p.evaluate(() => window.__play.world.now.solid.filter((b) => b.kind === "jar").forEach((b) => window.__play.world.now.fillTo(b, 2, "water")));
  await put(20.8, 19.1, 0);
  await p.waitForTimeout(700);
  ok("들 수 있는 것 위에 G가 뜬다", (await p.evaluate(() => [...document.querySelectorAll("#focus, #grabtag")].filter((e) => !e.hidden).map((e) => e.textContent).join())).includes("G들기"));
  await p.mouse.click(320, 160, { button: "right", delay: 50 });
  await p.waitForTimeout(500);
  ok("오른쪽 클릭으로는 들지 않는다", await hold(false));
  await p.waitForFunction(() => window.__play.world.now.players[0].act === "none");
  await put(20.8, 19.1, 0);
  await p.keyboard.press("KeyG", { delay: 50 });
  ok("G를 누르면 든다", await hold(true));
  await p.waitForTimeout(300);
  await p.keyboard.press("KeyG", { delay: 50 });
  ok("G를 톡 치면 놓는다", await hold(false));
  await p.waitForTimeout(400);
  await p.keyboard.press("KeyG", { delay: 50 });
  await hold(true);
  await p.mouse.move(420, 200);
  await p.keyboard.down("KeyG");
  await p.waitForTimeout(420);
  await p.mouse.move(500, 180, { steps: 3 });
  await p.waitForTimeout(100);
  ok("누르고 있으면 던질 자리가 보인다", (await p.textContent("#offer")).includes("떼면 던진다"), await p.textContent("#offer"));
  await p.keyboard.up("KeyG");
  ok("떼면 던진다", await hold(false));
  await p.waitForTimeout(600);
  await put(16.4, 23.6, 0);
  await p.waitForTimeout(300);
  // 할 일이 없는 빈터에서는 판이 뜨지 않는다
  await p.mouse.down({ button: "right" });
  await p.waitForTimeout(400);
  ok("할 일이 없으면 판이 뜨지 않는다", await p.evaluate(() => document.querySelector("#ring").hidden));
  await p.mouse.up({ button: "right" });
  // 밀치기는 V: 누르고 있으면 겨누고, 떼면 민다
  await p.mouse.move(420, 200);
  await p.keyboard.down("KeyV");
  await p.waitForTimeout(250);
  const aiming = (await me()).act;
  await p.keyboard.up("KeyV");
  ok("V를 떼야 밀친다", aiming === "none" && (await p.waitForFunction(() => window.__play.world.now.players[0].act === "shove", null, { timeout: 1500 }).then(() => true, () => false)), aiming);
  await p.waitForTimeout(700);
  // 집중: Ctrl을 누른 채 마우스를 올리면 설명이 뜬다
  const jar = await p.evaluate(() => { const g = window.__play, w = g.world.now, m = w.players[0], b = w.bodies.find((q) => q.kind === "jar"); Object.assign(b, { gone: 0, x: m.x + 1.6, z: m.z, y: 0, vx: 0, vz: 0, left: 1 }); return b.id; });
  await p.waitForTimeout(500);
  const spot = await p.evaluate((id) => { const g = window.__play, b = g.world.now.bodies[id] , v = g.camera.position.clone().set(b.x, 0.25, b.z).project(g.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }, jar);
  await p.mouse.move(...spot);
  ok("집중하지 않으면 설명이 없다", await p.evaluate(() => document.querySelector("#tip").hidden));
  await p.keyboard.down("ControlLeft");
  ok("Ctrl을 누르고 가리키면 설명이 뜬다", await p.waitForFunction(() => !document.querySelector("#tip").hidden && document.querySelector("#tip").textContent.includes("항아리"), null, { timeout: 1500 }).then(() => true, () => false), await p.textContent("#tip"));
  await p.keyboard.up("ControlLeft");
  ok("Ctrl을 떼면 설명이 사라진다", await p.waitForFunction(() => document.querySelector("#tip").hidden, null, { timeout: 1500 }).then(() => true, () => false));
  await p.mouse.move(320, 160);
  // 물이 담긴 항아리는 씻기 같은 할 일이 있다. 끼얹기는 상호작용 단추로 한다
  await p.evaluate((id) => { const w = window.__play.world.now, m = w.players[0]; Object.assign(w.bodies[id], { x: m.x + 0.9, z: m.z, vx: 0, vz: 0 }), w.fillTo(w.bodies[id], 3, "water"); }, jar);
  await p.waitForTimeout(300);
  await p.mouse.down({ button: "right" });
  await p.waitForTimeout(260);
  ok("빈손으로 누르고 있으면 고르는 판이 뜬다", await p.waitForFunction(() => !document.querySelector("#ring").hidden, null, { timeout: 1500 }).then(() => true, () => false));
  await p.mouse.up({ button: "right" });
  await p.waitForTimeout(500);
  await p.waitForFunction(() => window.__play.world.now.players[0].act === "none");
  await p.waitForTimeout(200);
  await p.keyboard.press("KeyG", { delay: 50 });
  await hold(true);
  await p.mouse.move(400, 190);
  await p.mouse.down({ button: "right" });
  await p.waitForTimeout(420);
  ok("물이 든 것을 들고 상호작용을 누르고 있으면 끼얹을 자리가 보인다", (await p.textContent("#offer")).includes("떼면 끼얹는다"), await p.textContent("#offer"));
  await p.mouse.up({ button: "right" });
  ok("떼면 끼얹고 그릇은 손에 남는다", await p.waitForFunction((id) => window.__play.world.now.bodies[id].fill.kg < 0.5 && window.__play.world.now.players[0].hold === id, jar, { timeout: 1500 }).then(() => true, () => false));
  await p.waitForTimeout(700);
  await p.keyboard.press("KeyG", { delay: 50 });
  await hold(false);
  await p.waitForTimeout(500);
  await p.keyboard.press("KeyE");
  await p.waitForTimeout(80);
  ok("E를 누르면 회전 베기", await p.evaluate(() => window.__play.world.now.players[0].move?.name === "회전 베기"));
  await p.waitForTimeout(900);
  // 툴바와 가방
  await p.keyboard.press("Digit2");
  ok("2를 누르면 도끼를 든다", await p.waitForFunction(() => window.__play.world.now.players[0].weapon.tool === "axe", null, { timeout: 1500 }).then(() => true, () => false));
  // 스킬 없는 연장을 들었으면 스킬 키는 아무 일도, 아무 말도 하지 않는다
  await p.evaluate(() => (document.querySelector("#say").textContent = ""));
  await p.keyboard.press("KeyQ");
  await p.waitForTimeout(150);
  ok("도끼를 들고 Q를 누르면 조용하다", (await me()).act === "none" && (await p.evaluate(() => document.querySelector("#skills").hidden && !document.querySelector("#say").textContent)));
  {
    const b = await p.locator("#toolbar .slot").nth(1).boundingBox();
    await p.mouse.move(b.x + 12, b.y + 12);
    ok("툴바에 올리면 물건의 정보가 뜬다", await p.waitForFunction(() => !document.querySelector("#card").hidden && document.querySelector("#card").textContent.includes("도끼"), null, { timeout: 1500 }).then(() => true, () => false));
    await p.mouse.move(420, 200);
  }
  await p.mouse.wheel(0, -120);
  ok("휠을 올리면 앞 칸으로 간다", await p.waitForFunction(() => window.__play.bag.at === 0, null, { timeout: 1500 }).then(() => true, () => false));
  const t0 = await p.evaluate(() => window.__play.world.now.clock);
  await p.waitForTimeout(700);
  ok("시간이 흐른다", (await p.evaluate(() => window.__play.world.now.clock)) > t0);
  await p.keyboard.press("Tab");
  await p.waitForTimeout(200);
  const t1 = await p.evaluate(() => window.__play.world.now.clock);
  await p.waitForTimeout(400);
  ok("Tab을 누르면 가방이 열리고 시간이 멈춘다", (await p.isVisible("#grid")) && (await p.evaluate(() => window.__play.world.now.clock)) === t1);
  {
    const a = await p.locator("#grid .slot").nth(1).boundingBox(), b = await p.locator("#grid .slot").nth(20).boundingBox();
    await p.mouse.move(a.x + 20, a.y + 20);
    await p.mouse.down();
    await p.mouse.move(b.x + 20, b.y + 20, { steps: 4 });
    await p.mouse.up();
    ok("끌어다 놓으면 칸이 바뀐다", await p.evaluate(() => window.__play.bag.slots[20] === "axe" && !window.__play.bag.slots[1]));
  }
  const size = () => p.evaluate(() => { const r = document.querySelector("#bagwin .win").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); }), was = await size();
  await p.click("#tocraft");
  ok("가방의 탭에서 만든다", await p.evaluate(() => !document.querySelector("#bagcraft").hidden && document.querySelectorAll("#bagcraft [data-make]").length > 3));
  ok("탭을 바꿔도 창의 크기가 그대로다", (await size()) === was);
  await p.click("#close");
  // 조작 바꾸기: 점프를 V로
  await p.keyboard.press("Escape");
  await p.locator('#menu [data-to="keys"]').click();
  await p.locator('#menu [data-act="bind"][data-k="jump"][data-at="0"]').click();
  await p.keyboard.press("KeyV");
  await p.locator('#menu [data-act="back"]').click();
  await p.locator('#menu [data-act="resume"]').click();
  await p.keyboard.press("KeyV");
  ok("바꾼 키로 뛴다", await p.waitForFunction(() => window.__play.world.now.players[0].y > 0.2, null, { timeout: 1500 }).then(() => true, () => false));
  // 스킬은 누르고 있으면 자리를 보이고 떼면 나간다
  await p.waitForTimeout(700);
  await p.keyboard.down("KeyQ");
  await p.waitForTimeout(250);
  const wait = await me();
  await p.keyboard.up("KeyQ");
  ok("스킬은 떼야 나간다", wait.act === "none" && (await p.waitForFunction(() => window.__play.world.now.players[0].move?.name === "돌진 찌르기", null, { timeout: 1500 }).then(() => true, () => false)));
  await p.waitForTimeout(900);
  // 자고 나서 다시 열면 이어진다
  await p.evaluate(() => (window.__play.world.now.money = 777, window.__play.world.now.dawn("sleep"), window.__play.tick()));
  await p.evaluate(() => { const g = window.__play; g.world.now.clock = 1559.999; g.tick(); });
  await p.reload();
  await p.evaluate(() => window.__play.ready);
  await p.locator('#menu [data-act="continue"]').click();
  ok("저장한 날로 이어진다", (await p.evaluate(() => window.__play.world.now.day)) === 3, await p.evaluate(() => `${window.__play.world.now.day}일, ${window.__play.world.now.money}골드`));
  await p.waitForTimeout(400);
  const hit = await p.evaluate(() => window.__play.clashes());
  ok("겹친 물건 없음", !hit.length, hit.slice(0, 6).join(" / "));
  // 충돌: 지도 곳곳에서 마구 움직이며 파고든 깊이를 잰다
  const sunk = await p.evaluate(() => {
    const g = window.__play, w = g.world.now, me = w.players[0];
    g.hold(true);
    w.flowing = false;
    let worst = [0, ""], stuck = 0;
    for (const [x, z] of [[22.6, 19], [10, 10.6], [5.6, 11], [8, 20], [15, 7], [26, 12], [30, 18], [19, 10], [34, 26], [12, 30], [17, 14], [24, 24]]) {
      Object.assign(me, { x, z, y: 0, vy: 0, air: false });
      for (let n = 0; n < 900; n++) {
        const a = Math.floor(n / 45) * 2.4 + x;
        g.tick({ mx: Math.cos(a), mz: Math.sin(a), run: n % 300 < 150, use: n % 67 === 0, roll: n % 101 === 0, jump: n % 83 === 0, shove: n % 59 === 0, grab: n % 149 === 0, heat: false, skill: n % 211 === 0 ? n % 3 : -1, high: true, deed: ["cook","harvest","plant","stoke","chop","water","clear","mine","till"][n % 97] ?? null, pour: n % 2 === 0, eat: n % 311 === 0 ? "apple" : null, item: ["can", "seedCarrot", null][n % 3], mark: null, at: n % 2 ? [me.x + 1, me.z] : null, wield: Math.floor(n / 257) % 5, trade: null, swap: n % 257 === 0 ? 1 : 0, face: null, aim: null, far: null });
        const d = g.sunk();
        if (n > 5 && d[0] > worst[0]) worst = [d[0], `${d[1]} 출발 ${x},${z} 틱 ${n} ${me.act} ${me.move?.name ?? ""} 사람 ${me.x.toFixed(1)}, ${me.z.toFixed(1)}, ${me.y.toFixed(1)}`];
      }
    }
    return worst;
  });
  ok("벽과 물건을 파고들지 않는다", sunk[0] < 0.08, `가장 깊이 ${sunk[0].toFixed(3)}칸 ${sunk[1]}`);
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
  ok("그리기 횟수", draw.calls < 190, `${draw.calls}회, 삼각형 ${draw.tris}`);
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
  await p.waitForTimeout(700);
  const j = await p.locator("#jump").boundingBox();
  await touch("touchStart", [[j.x + 30, j.y + 30, 4]]);
  await p.waitForTimeout(130);
  ok("점프 단추", (await p.evaluate(() => window.__play.world.now.players[0].y)) > 0.2);
  await touch("touchEnd", []);
  await p.waitForTimeout(700);
  // 들기 단추: 누르면 들고, 든 채 끌면 던질 자리를 고른다. 행동 단추는 할 일을 고른다
  await p.evaluate(() => (Object.assign(window.__play.world.now.players[0], { x: 20.8, z: 19.1, yaw: 0, stamina: 100 }), window.__play.world.now.solid.filter((b) => b.kind === "jar").forEach((b) => window.__play.world.now.fillTo(b, 3, "water"))));
  await p.waitForTimeout(200);
  const q = await p.locator("#act").boundingBox(), [ax, ay] = [q.x + q.width / 2, q.y + q.height / 2];
  await touch("touchStart", [[ax, ay, 5]]);
  await p.waitForTimeout(250);
  await touch("touchMove", [[ax + 4, ay - 60, 5]]);
  await p.waitForTimeout(80);
  await p.screenshot({ path: "records/play/phone-ring.png" });
  ok("행동 단추를 누르면 고르는 판이 뜬다", await p.waitForFunction(() => !document.querySelector("#ring").hidden, null, { timeout: 1500 }).then(() => true, () => false));
  await touch("touchMove", [[ax, ay, 5]]);
  await touch("touchEnd", []);
  await p.waitForTimeout(300);
  await p.waitForFunction(() => window.__play.world.now.players[0].act === "none");
  const q2 = await p.locator("#grabbtn").boundingBox(), [gx, gy] = [q2.x + q2.width / 2, q2.y + q2.height / 2];
  await touch("touchStart", [[gx, gy, 7]]);
  await p.waitForTimeout(80);
  await touch("touchEnd", []);
  ok("들기 단추로 든다", await p.waitForFunction(() => window.__play.world.now.players[0].hold >= 0, null, { timeout: 1500 }).then(() => true, () => false));
  await touch("touchStart", [[gx, gy, 6]]);
  await touch("touchMove", [[gx + 20, gy + 60, 6]]);
  await p.waitForTimeout(250);
  await p.screenshot({ path: "records/play/phone-aim.png" });
  ok("끌어서 던질 자리를 고른다", (await p.textContent("#offer")).includes("떼면 던진다"));
  await touch("touchEnd", []);
  await p.waitForTimeout(500);
  ok("떼면 던진다 (터치)", (await p.evaluate(() => window.__play.world.now.players[0].hold)) < 0);
  const bg = await p.locator("#bagbtn").boundingBox();
  await p.touchscreen.tap(bg.x + bg.width / 2, bg.y + bg.height / 2);
  ok("가방 단추로 가방이 열린다", (await p.isVisible("#grid")) && (await p.locator("#bagbtn .ic").count()) === 1);
  ok("터치 오류 없음", !errs.length, [...new Set(errs)].join(" / "));
};
// 한꺼번에 돌리면 서로 느려져 누른 때가 어긋난다
await pc();
await phone();
await b.close();
process.exit(bad ? 1 : 0);
