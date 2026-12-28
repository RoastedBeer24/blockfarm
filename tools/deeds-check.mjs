// 할 수 있는 모든 일을 진짜 화면에서 하나씩 해 보고, 오류로 멈추는 것이 있는지 본다 (먼저 빌드한다).
// 계산만 재는 시험은 화면 쪽 오류를 놓친다. 새 동작이나 물건을 더하면 저절로 여기에 걸리게 표에서 뽑는다.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = "4185", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }), errs = [];
p.on("pageerror", (e) => errs.push("페이지: " + e.message));
p.on("console", (m) => m.type() === "error" && errs.push("기록: " + m.text().slice(0, 140)));
await p.goto(`http://localhost:${PORT}/play.html`);
await p.evaluate(() => window.__play.ready);
const out = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, me = w.players[0], bad = [], done = [], t0 = performance.now();
  g.hold(true);
  // 화면 쪽 셈은 매번 다 하되, 느린 그리기만 드문드문 한다
  const paint = g.renderer.render.bind(g.renderer);
  let painted = 0;
  g.renderer.render = (...a) => painted++ % 60 === 0 && paint(...a);
  const step = (n, f = () => ({})) => {
    for (let i = 0; i < n; i++) g.tick({ aim: null, far: null, ...f(i) }), i % 6 === 0 && g.draw(0.1, 1);
    g.draw(0.016, 1);
  };
  const reset = (x = 25.4, z = 24.6) => {
    if (me.hold >= 0) (w.bodies[me.hold].by = 0), (me.hold = -1);
    Object.assign(me, { x, z, y: 0, vy: 0, air: false, act: "none", t: 0, move: null, still: 0, health: 100, mercy: 0, stamina: 100, tired: 0, gx: 0, gz: 0, yaw: 0, tool: 0 });
    me.later.deed = null;
    for (const k of ["burn", "wet", "oil", "ice", "hot", "heat"]) (me.state[k] = 0), (me.blade[k] = 0);
    for (const k in me.bag) me.bag[k] = 5;
  };
  const test = (name, f) => {
    try {
      const r = f();
      done.push(name);
      if (r === false) bad.push(`${name}: 일어나지 않음`);
    } catch (e) {
      bad.push(`${name}: ${e.message.slice(0, 90)}`);
    }
  };
  /** 그 일이 실제로 일어났는가. */
  const deed = (d, n = 90) => {
    let hit = false;
    step(n, (i) => ((hit ||= w.events.some((e) => e.type === "work" && e.deed === d)), { deed: i === 0 ? d : null }));
    return hit;
  };
  const kinds = [...new Set(w.bodies.filter((q) => !["grass", "fixture", "slime"].includes(q.kind)).map((q) => q.kind))], one = (k) => w.bodies.find((q) => q.kind === k && q.gone <= 0);
  const names = [...new Set(w.bodies.filter((q) => q.fix).map((q) => q.fix.name))], fix = (n) => {
    const all = w.bodies.filter((q) => q.fix?.name === n);
    if (all.length && all.every((q) => q.gone > 0)) w.restore(all[0]);
    return all.find((q) => q.gone <= 0);
  };
  const beside = (q, d = 0.35) => (reset(q.x + q.r + d + 0.3, q.z), (me.yaw = Math.PI / 2), q);
  const water = () => w.puddles.find((q) => q.spring && q.liquid === "water"), oil = () => w.puddles.find((q) => q.spring && q.liquid === "oil");
  const at = (q) => reset(q.x, q.z);

  // ---- 상호작용
  for (const n of ["carrot", "tomato", "cabbage", "sunflower"]) test(`거두기 ${n}`, () => (beside(fix(n), 0.1), deed("harvest")));
  test("심기", () => { const q = w.bodies.find((q) => q.fix?.name === "carrot" && q.gone > 0); reset(q.x + 0.6, q.z); me.yaw = Math.PI / 2; return deed("plant"); });
  test("검에 기름 바르기", () => (at(oil()), deed("coat")));
  test("기름 바른 검을 불에 대기", () => { beside(one("campfire")); me.blade.oil = 40; step(60, () => ({ heat: true })); return me.blade.burn > 0; });
  test("달군 검에 기름 바르기", () => (at(oil()), (me.blade.hot = 10), deed("coat") && me.blade.burn > 0));
  test("검 달구기", () => { beside(one("campfire")); step(120, () => ({ heat: true })); return me.blade.hot > 0; });
  test("달군 검을 물에 식히기", () => { at(water()); me.blade.hot = 10; step(20); return me.blade.hot === 0; });
  test("굽기", () => (beside(one("campfire")), deed("cook")));
  for (const k of ["straw", "plank", "coal"]) test(`땔감 ${k}`, () => { beside(one("campfire")); for (const q in me.bag) me.bag[q] = q === k ? 2 : 0; return deed("stoke"); });
  test("우물에서 씻기", () => (reset(5.4, 12.6), deed("wash")));
  for (const k of Object.keys(me.bag)) test(`먹기 ${k}`, () => { reset(); for (const q in me.bag) me.bag[q] = q === k ? 2 : 0; me.health = 40; step(40, (i) => ({ eat: i === 0 })); });
  test("연장 바꾸기", () => (reset(), step(40, (i) => ({ swap: i % 10 === 0 ? 1 : 0 }))));
  // ---- 물건마다
  for (const k of kinds) {
    test(`${k} 밀치기`, () => (beside(one(k)), step(60, (i) => ({ shove: i === 0, aim: Math.PI / 2 }))));
    if (!one(k)) continue;
    test(`${k} 들어 던지기`, () => (beside(one(k)), step(110, (i) => ({ grab: i === 0, use: i === 30, aim: 0.4, far: 3 }))));
    for (const l of ["water", "oil"]) test(`${k}에 ${l} 담아 끼얹기`, () => {
      const q = one(k);
      if (!q?.cap) return;
      reset();
      (me.hold = q.id), (q.by = 1), (q.fill.liquid = l), (q.fill.kg = q.cap);
      step(60, (i) => ({ use: i === 4, pour: true, aim: 0, far: 1.8 }));
      step(20, (i) => ({ grab: i === 0 }));
    });
  }
  for (const s of [water(), oil()]) for (const k of ["pail", "jar"]) test(`${s.liquid} 샘에서 ${k}로 뜨기`, () => { at(s); Object.assign(s, { r: s.spring, ice: 0, burn: 0 }); const q = w.bodies.find((q) => q.kind === k); (q.gone = 0), (me.hold = q.id), (q.by = 1), (q.fill.kg = 0); return deed("draw", 30); });
  // ---- 때리기: 연장과 스킬마다
  for (const tool of [0, 1, 2]) for (const n of [...names, ...kinds]) test(`연장 ${tool}로 ${n} 치기`, () => {
    const q = fix(n) ?? one(n);
    if (!q) return;
    beside(q, 0.2);
    step(5, (i) => ({ swap: i === 0 && tool ? 1 : 0 }));
    if (tool === 2) step(20, (i) => ({ swap: i === 0 ? 1 : 0 }));
    step(80, (i) => ({ use: i % 40 === 0, skill: !tool && i === 60 ? 1 : -1, aim: Math.PI / 2 }));
  });
  for (const s of [0, 1, 2]) test(`스킬 ${s}`, () => (reset(), step(70, (i) => ({ skill: i === 0 ? s : -1 }))));
  test("공중 공격", () => (reset(), step(90, (i) => ({ jump: i === 0, use: i === 8 || i === 28 }))));
  // ---- 사라지고 돌아오기: 붙박이와 물건 전부
  for (const how of ["cut", "broke", "ash", "felled"]) for (const n of [...names, ...kinds, "grass"]) test(`${n} ${how}`, () => {
    const q = fix(n) ?? one(n);
    if (!q || q.gem || (how === "felled" && q.mat !== "tree")) return;
    reset(q.x + 3, q.z);
    how === "felled" ? w.fell(q, 1, 0, 1) : (q.left = 0.01), how !== "felled" && w.lose(q, how);
    step(70);
    q.gone = 0.01;
    w.busy.add(q);
    reset(25.4, 24.6);
    step(40);
  });
  // ---- 속성
  for (const what of ["zap", "frost"]) for (const [n, q] of [["물", water()], ["기름", oil()], ["모닥불", one("campfire")], ["밭", fix("carrot")], ["집", fix("house")]]) test(`${n}에 ${what}`, () => (reset(q.x + 1, q.z), (w.puddles.forEach((k) => (k.ice = 0))), step(2), w[what](q.x, q.z, 2), step(60)));
  for (const s of ["burn", "wet", "oil", "ice"]) test(`사람 ${s}`, () => (reset(), (me.state[s] = 3), step(120, () => ({ mx: 1 }))));
  test("쓰러짐", () => (reset(), (me.health = 0.5), (me.state.burn = 4), step(120)));
  // ---- 슬라임
  for (const soak of [null, "water", "oil"]) for (const s of ["", "burn", "ice", "wet"]) test(`슬라임 ${soak ?? "맨몸"} ${s}`, () => {
    reset(34, 28);
    for (const z of w.zones) z.t = 0;
    step(60);
    const q = w.bodies.find((q) => q.foe && q.gone <= 0);
    if (!q) return false;
    if (soak) w.drink(q, q.foe, soak, 1);
    if (s) q.state[s] = 4;
    step(120, (i) => ({ use: i % 40 === 0, mx: q.x - me.x, mz: q.z - me.z }));
    if (q.gone <= 0) w.damage(q, 999);
    step(90, () => ({ mx: q.x - me.x, mz: q.z - me.z }));
    for (const z of w.zones) z.t = 0;
  });
  // ---- 판과 안내: 손에 든 것과 자리마다
  test("고르는 판", () => { for (const q of [one("campfire"), fix("carrot"), fix("tree-0"), oil(), water()]) { reset(q.x + 0.8, q.z); for (const [dx, dy] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]) { g.controls.hold = { x: 160, y: 100, dx, dy, t: performance.now() - 900, touch: false, by: "" }; step(3); g.controls.release(performance.now()); step(50); } } });
  return { bad, n: done.length, sec: (performance.now() - t0) / 1000 };
});
console.log(`${out.n}가지를 해 보았다 (${out.sec.toFixed(0)}초)`);
for (const e of [...new Set([...out.bad, ...errs])]) console.log("실패", e);
await b.close();
process.exit(out.bad.length || errs.length ? 1 : 0);
