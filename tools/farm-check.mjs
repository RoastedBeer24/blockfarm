// 농장(진짜 지도)이 제대로 도는가 (먼저 빌드한다): 처음 모습, 치우기, 밭 갈기, 다음 날, 연못, 예전 저장.
//   node tools/farm-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4198", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 480, height: 320 } });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++);
p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
const page = `http://localhost:${PORT}/play.html`;
await p.goto(page, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const r = await p.evaluate(async () => {
  const g = window.__play, out = {};
  g.begin(), g.hold(true), (g.renderer.render = () => {});
  // 바람 부는 날 뒤에는 나뭇가지가 새로 떨어지므로 맑은 날로 둔다
  (g.world.now.forced = "sun"), (g.world.now.sky = null);
  const w = g.world.now, m = w.me, near = (x, z) => ([m.x, m.z] = w.fit(m, x, z), (m.y = 0)), run = (n, f = {}) => { for (let i = 0; i < n; i++) g.tick(typeof f === "function" ? f(i) : f), i % 6 === 0 && g.draw(0.1, 1); };
  const name = (q) => q.fix?.name ?? q.kind, all = (re) => w.bodies.filter((q) => re.test(name(q)));
  out.겹침 = g.clashes();
  out.처음 = { 밭: w.plots.length, 슬라임: w.zones.filter((q) => !q.kept).length, 모닥불: all(/campfire/).length, 우물: w.places.filter((q) => q.kind === "well" && q.x < 100).length, 잡초: all(/^weed/).length, 돌: all(/^stone/).length, 가지: all(/^branch/).length, 바위: all(/^rock/).length, 가방: Object.entries(m.bag).filter(([, n]) => n).join(" ") };
  // 알맞은 도구로 치운다
  const clear = (re, tool, wield) => {
    // 둘레가 트인 것을 고른다
    const t = all(re).filter((q) => q.gone <= 0 && q.x > 6 && q.x < 50 && q.z > 20 && q.z < 44).sort((a, c) => w.bodies.filter((o) => o.gone <= 0 && o.kind !== "grass" && Math.hypot(o.x - a.x, o.z - a.z) < 1.6).length - w.bodies.filter((o) => o.gone <= 0 && o.kind !== "grass" && Math.hypot(o.x - c.x, o.z - c.z) < 1.6).length)[0], n0 = w.loot.length + Object.values(m.bag).reduce((a, v) => a + v, 0);
    g.bag.pick(g.bag.slots.indexOf(tool));
    let hits = 0;
    for (let a = 0; a < 8 && t.gone <= 0; a++) {
      const ang = a * 0.785;
      near(t.x + Math.cos(ang) * (t.r + 0.7), t.z + Math.sin(ang) * (t.r + 0.7));
      const yaw = Math.atan2(-(t.x - m.x), -(t.z - m.z));
      m.yaw = yaw, m.stamina = 100;
      for (let k = 0; k < 4 && t.gone <= 0; k++) hits++, (m.stamina = 100), run(70, (i) => ({ wield, item: null, use: i === 0, aim: yaw }));
    }
    run(60);
    return { t, gone: t.gone > 0, hits, got: w.loot.filter((l) => l.t < 1e8).length + Object.values(m.bag).reduce((x, v) => x + v, 0) - n0 };
  };
  const cut = { 잡초: clear(/^weed/, "sickle", 3), 돌: clear(/^stone/, "pick", 2), 가지: clear(/^branch/, "axe", 1), 바위: clear(/^rock/, "pick", 2), 덤불: clear(/^bush/, "sickle", 3) };
  out.치우기 = Object.fromEntries(Object.entries(cut).map(([k, v]) => [k, [v.gone, v.hits, v.got]]));
  // 치운 자리를 밭으로 간다. 치우지 않은 자리는 갈리지 않는다
  const st = cut.돌.t, still = all(/^stone/).find((q) => q.gone <= 0 && q.x > 6 && q.x < 50 && q.z > 20);
  out.갈기 = [w.canTill(st.x, st.z), w.canTill(still.x, still.z)];
  if (out.갈기[0]) w.till(st.x, st.z);
  out.밭 = w.plots.length;
  // 이틀 뒤에도 치운 것은 치운 채다
  w.dawn("sleep"), g.tick({}), w.dawn("sleep"), g.tick({}), g.endNight(), run(6);
  out.이틀뒤 = Object.fromEntries(Object.entries(cut).map(([k, v]) => [k, v.t.gone > 0]));
  // 저장하고 불러와도 그렇다
  const at = Object.values(cut).map((v) => v.t.id);
  g.host.save(0), g.host.load(0), g.hold(true);
  out.불러온뒤 = at.map((id) => g.world.now.bodies[id].gone > 0), (out.불러온밭 = g.world.now.plots.length);
  return out;
});
ok("겹친 물건이 없다", !r.겹침.length, r.겹침.slice(0, 6));
ok("버려진 땅에서 시작한다", !r.처음.밭 && !r.처음.슬라임 && !r.처음.모닥불 && !r.처음.우물 && r.처음.잡초 > 120 && r.처음.돌 > 60 && r.처음.가지 > 35 && r.처음.바위 > 8 && r.처음.가방 === "seedCarrot,10", r.처음);
ok("알맞은 도구로 치워지고 재료가 나온다", Object.entries(r.치우기).every(([k, [gone, hits, got]]) => gone && hits <= 6 && (got > 0 || k === "잡초" || k === "덤불")), r.치우기);
ok("치운 자리만 갈린다", r.갈기[0] && !r.갈기[1] && r.밭 === 1, [r.갈기, r.밭]);
ok("이틀 뒤에도 치운 채다", Object.values(r.이틀뒤).every(Boolean), r.이틀뒤);
ok("불러와도 치운 채다", r.불러온뒤.every(Boolean) && r.불러온밭 === 1, [r.불러온뒤, r.불러온밭]);
// 들기: 모든 종류를 G로 들어 옮기고 저장했다 불러오면, 옛 자리는 비고 옮긴 자리에 그대로 있다
const lift = await p.evaluate(() => {
  const g = window.__play, bad = [];
  let w = g.world.now, m = w.me;
  const run = (n, f = () => ({})) => { for (let i = 0; i < n; i++) g.tick(f(i)), i % 6 === 0 && g.draw(0.1, 1); }, set = [];
  g.bag.pick(0), (m.stats.str = 20);
  for (const n of ["branch", "stone-0", "stone-1", "rock", "bush", "sign", "mailbox", "bin"]) {
    let t = null;
    for (const o of w.bodies) if (!t && o.fix?.name === n && o.gone <= 0) for (let a = 0; a < 8 && !t; a++) {
      const x = o.x + Math.cos(a * 0.785) * (o.r + 0.5), z = o.z + Math.sin(a * 0.785) * (o.r + 0.5), [sx, sz] = w.fit(m, x, z);
      if (Math.hypot(sx - x, sz - z) < 0.01 && !w.solid.some((q) => q.gone <= 0 && Math.hypot(q.x - x, q.z - z) < q.r + 0.4)) (t = o), Object.assign(m, { x, z, y: o.y, yaw: Math.atan2(-(o.x - x), -(o.z - z)), stamina: 100 });
    }
    if (!t) { bad.push(n + " 설 자리 없음"); continue; }
    run(110, (i) => ({ grab: i === 2 }));
    const o = w.bodies[m.hold];
    if (!o || t.gone <= 0) { bad.push(n + " 안 들림"); continue; }
    run(60, () => ({ mx: 1 })), run(40, (i) => ({ grab: i === 0 }));
    if (m.hold >= 0) { bad.push(n + " 안 놓임"); (o.by = 0), (o.gone = 1e9), (m.hold = -1); continue; }
    set.push([n, t.id, o]);
  }
  // 다음 것을 나르다 발에 밀릴 수 있으므로 저장하기 직전의 자리를 적는다
  const at = set.map(([n, id, o]) => (o.gone > 0 && bad.push(n + " 없어짐"), [n, id, o.kind, o.x, o.z]));
  g.host.save(0), g.host.load(0), g.hold(true), (w = g.world.now), run(6);
  for (const [n, id, kind, x, z] of at) w.bodies[id].gone > 0 && w.solid.some((q) => q.kind === kind && q.gone <= 0 && Math.abs(q.x - x) < 0.02 && Math.abs(q.z - z) < 0.02) || bad.push(n + " 불러온 뒤 어긋남");
  return { bad, n: set.length };
});
ok("땅에 있는 것을 모두 들어 옮기고, 불러와도 그 자리다", !lift.bad.length && lift.n === 8, lift);
const q = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, m = w.me, P = w.pond, out = {}, run = (n, f = {}) => { for (let i = 0; i < n; i++) g.tick(typeof f === "function" ? f(i) : f), i % 6 === 0 && g.draw(0.1, 1); };
  // 여덟 쪽에서 가운데로 걷고, 뛰고, 굴러 들어간다
  let deepest = 0;
  for (let a = 0; a < 8; a++) for (const how of [{}, { run: true }, { run: true, jump: 25 }, { roll: 30 }]) {
    const c = P.rounds[0];
    let x = c.x, z = c.z;
    while (P.edge(x, z) < 0.8) (x += Math.cos(a * 0.785) * 0.2), (z += Math.sin(a * 0.785) * 0.2);
    [m.x, m.z] = w.fit(m, x, z), (m.y = 0), (m.stamina = 100), (m.act = "none");
    run(110, (i) => ({ mx: -Math.cos(a * 0.785), mz: -Math.sin(a * 0.785), run: !!how.run, jump: how.jump === i, roll: how.roll === i }));
    deepest = Math.max(deepest, -P.edge(m.x, m.z));
  }
  out.깊이 = deepest;
  // 물에 던져 넣은 것은 물가로 나온다
  const kinds = ["crate", "jar", "barrel"].map((k) => { const o = w.build(k, 41.5, 12, 1.2); o.vy = 0; return o; });
  w.loot.push({ id: 90001, kind: "stone", x: 41, z: 11.5, y: 1, vx: 0, vy: 0, vz: 0, t: 1 });
  [m.x, m.z] = [20, 30];
  run(900);
  out.물건 = kinds.map((o) => [o.kind, o.gone > 0, +(-P.edge(o.x, o.z)).toFixed(2)]);
  const l = w.loot.find((o) => o.id === 90001);
  out.돌 = +(-P.edge(l.x, l.z)).toFixed(2);
  // 물가에서 물뿌리개를 채우고 씻는다
  m.can = 0, (m.state.burn = 6);
  let x = 41, z = 11;
  while (P.edge(x, z) < 0.1) z += 0.1;
  [m.x, m.z] = [x, z], (m.yaw = 0), (m.act = "none");
  out.할일 = w.targets(m).flatMap((t) => t.list.map((o) => o.deed));
  g.bag.pick(g.bag.slots.indexOf("can")), run(200, (i) => ({ wield: null, item: "can", deed: i === 5 ? "fill" : null, mark: "pool" }));
  out.물 = m.can;
  [m.x, m.z] = P.shore(41, 12, 0.9), (m.state.burn = 6), (m.act = "none"), run(20);
  out.불 = m.state.burn;
  return out;
});
ok("연못 깊은 데로는 들어가지 못한다", q.깊이 > 0.5 && q.깊이 < 1.05, q.깊이);
ok("연못에 빠진 것은 물가로 나온다", q.물건.every((o) => o[1] || o[2] < 0.6) && q.돌 < 0.6, [q.물건, q.돌]);
ok("연못에서 물을 긷고 씻는다", q.물 > 10 && q.할일.includes("wash"), [q.물, q.할일]);
ok("물에 들어가면 몸의 불이 꺼진다", q.불 <= 0, q.불);
// 부들과 연잎: 물가까지 걸어가 낫을 들고 F로 치운다. 저장의 차례가 밀리지 않게 붙박이의 맨 뒤에 있어야 한다
const dirt = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, m = w.me, P = w.pond, run = (n, f) => { for (let i = 0; i < n; i++) g.tick(f(i)), i % 6 === 0 && g.draw(0.1, 1); };
  const root = w.rooted(), list = root.filter((o) => /^(reed|lily)$/.test(o.fix.name)), out = { n: list.length, last: root.slice(-list.length).every((o) => list.includes(o)), left: [], again: 0 };
  g.bag.pick(g.bag.slots.indexOf("sickle"));
  for (const o of list) {
    // 물 바깥에서 그쪽으로 걸어 들어간다
    let [x, z] = [o.x, o.z];
    for (let i = 0; i < 60 && P.edge(x, z) < 0.6; i++) { const [ux, uz] = P.out(x, z); (x += ux * 0.1), (z += uz * 0.1); }
    [m.x, m.z] = w.fit(m, x, z), (m.y = 0), (m.act = "none"), (m.chore = null), (m.stamina = 100), (m.yaw = Math.atan2(-(o.x - m.x), -(o.z - m.z)));
    run(90, (i) => { const dx = o.x - m.x, dz = o.z - m.z, l = Math.hypot(dx, dz); return { wield: 3, item: null, mx: l > 0.7 && i < 80 ? dx / l : 0, mz: l > 0.7 && i < 80 ? dz / l : 0 }; });
    run(200, (i) => ({ wield: i ? null : 3, item: null, deed: i === 2 ? "clear" : null, mark: `b${o.id}` }));
    if (o.gone <= 0) out.left.push([o.fix.name, +o.x.toFixed(1), +o.z.toFixed(1), +Math.hypot(o.x - m.x, o.z - m.z).toFixed(2), m.act]);
  }
  w.dawn("sleep"), g.tick({}), g.endNight();
  g.host.save(0), g.host.load(0), g.hold(true);
  out.again = g.world.now.rooted().filter((o) => /^(reed|lily)$/.test(o.fix.name) && o.gone <= 0).length;
  return out;
});
ok("부들과 연잎을 낫으로 모두 치우고, 다시 나지 않는다", dirt.n === 9 && dirt.last && !dirt.left.length && dirt.again === 0, dirt);
// 둘레: 뛰고, 구르고, 상자를 쌓아 올라서서 뛰어도 밖으로 나가지 못한다. 던진 것도 넘지 않는다
const rim = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, m = w.me, out = { me: [], 물건: [], 돌담: 0 }, inside = (x, z) => x < 54 && z < 47 && !w.walls.land(x, z), run = (n, f) => { for (let i = 0; i < n; i++) g.tick(f(i)), i % 10 === 0 && g.draw(0.1, 1); };
  for (const [x, z, dx, dz] of [[53, 12, 1, 0], [53, 20.5, 1, 0], [53, 40, 1, 0], [52.8, 45.8, 1, 1], [40, 46, 0, 1], [12, 46, 0, 1], [7, 30, -1, 0], [30, 4, 0, -1], [4, 5, -1, -1]]) for (const high of [0, 1, 2]) {
    [m.x, m.z] = w.fit(m, x, z), (m.y = 0), (m.vy = 0), (m.air = false), (m.act = "none"), (m.stamina = 100);
    // 상자를 높이 쌓고 그 위에 세운다
    const made = [];
    for (let k = 0; k < high; k++) made.push(w.build("crate", m.x, m.z, k * 0.72));
    m.y = high * 0.72;
    run(150, (i) => ({ mx: dx, mz: dz, run: true, jump: i === 3 || i === 60, roll: i === 100 }));
    if (!inside(m.x, m.z)) out.me.push([x, z, high, +m.x.toFixed(2), +m.z.toFixed(2)]);
    for (const o of made) w.lose(o, "harvest");
  }
  // 온갖 것을 세게 던져 본다
  for (const [x, z, vx, vz] of [[50, 30, 12, 0], [30, 44, 0, 12], [5, 30, -12, 0], [30, 6, 0, -12]]) for (const k of ["jar", "barrel", "crate"]) {
    const o = w.build(k, x, z, 1.4);
    (o.vx = vx), (o.vz = vz), (o.vy = 5);
    run(150, () => ({}));
    if (o.gone <= 0 && !inside(o.x, o.z)) out.물건.push([k, +o.x.toFixed(1), +o.z.toFixed(1)]);
    w.lose(o, "harvest");
  }
  w.loot.push({ id: 90002, kind: "stone", x: 53, z: 30, y: 1, vx: 9, vy: 6, vz: 0, t: 0 }), run(120, () => ({}));
  const l = w.loot.find((q) => q.id === 90002);
  if (l && !inside(l.x, l.z)) out.물건.push(["떨어진 돌", l.x]);
  return out;
});
ok("둘레 밖으로는 아무것도 나가지 못한다", !rim.me.length && !rim.물건.length, rim);
// 나무 울타리가 있던 때의 저장: 붙박이의 차례를 맞추고, 바깥에 두고 온 것은 집 앞으로 옮긴다
const moved = await p.evaluate((sample) => {
  const g = window.__play, q = g.world.now.save(), n = g.world.now.moved.length;
  delete q.lay;
  q.fixed = Array.from({ length: n }, (_, i) => (sample.some((s) => s[0] === i) ? [1, 1e9, 0, 4] : [0, 0, 0, 4]));
  (q.who = { x: 57, z: 30, yaw: 0, health: 80 }), (q.plots = [[56, 20, "", 0], [20, 30, "", 0]]), (q.states = []), (q.made = [{ kind: "chest", x: 58, y: 0, z: 10, left: 70, state: {}, store: { carrot: 4 } }, { kind: "crate", x: 1, y: 1.5, z: 9, left: 34, state: {} }]), (q.loot = [["stone", 57, 40]]);
  const slot = JSON.parse(localStorage.getItem("blockfarm-slot-1"));
  localStorage.setItem("blockfarm-slot-1", JSON.stringify({ ...slot, w: q })), g.host.load(0), g.hold(true);
  const w = g.world.now, root = w.rooted(), off = root.filter((o) => o.gone > 0).map((o) => [o.fix.name, +o.homeX.toFixed(2), +o.homeZ.toFixed(2)]), key = (l) => JSON.stringify([...l].sort((a, b) => a[1] - b[1]));
  const kept = w.solid.filter((o) => o.made && o.gone <= 0);
  return { n, /* 우편함과 집은 부서진 저장이라도 도로 선다 */ same: key(off) === key(sample.filter((s) => s[1] !== "mailbox" && s[1] !== "house").map((s) => s.slice(1))), off, me: [w.me.x, w.me.z], plots: w.plots.length, made: kept.map((o) => [o.kind, o.x, o.z, o.store?.carrot]), loot: w.loot.map((l) => [l.x, l.z]), out: [w.me, ...kept, ...w.loot].filter((o) => w.beyond(o.x, o.z)).length };
}, [[0, "house", 13, 8.47], [3, "mailbox", 10.41, 11.41], [110, "tree-0", 44.4, 32.77], [140, "tree-1", 5.51, 4.57], [200, "stone-1", 14.44, 24.01], [300, "branch", 36.09, 7.37], [400, "weed-0", 43.65, 44.07], [480, "weed-1", 4.34, 28.28], [495, "reed", 46.85, 11.27], [501, "lily", 42.22, 14.5]]);
ok("울타리가 있던 때의 저장이 그대로 이어진다", moved.n === 502 && moved.same && moved.plots === 1 && moved.made.length === 2 && moved.made[0][3] === 4 && !moved.out, moved);
// 파고들지 않는가: 물건이 빽빽한 데를 아무렇게나 뛰고 구른다
const deep = await p.evaluate(() => {
  const g = window.__play, w = g.world.now, m = w.me;
  let r = 5, worst = [0, ""];
  const dice = (n) => (r = (r * 48271) % 2147483647) % n;
  for (let k = 0; k < 60; k++) {
    [m.x, m.z] = w.fit(m, 5 + dice(47), 5 + dice(40)), (m.y = 0), (m.act = "none"), w.clear(m);
    const mx = dice(3) - 1, mz = dice(3) - 1;
    for (let i = 0; i < 90; i++) { g.tick({ mx, mz, run: k % 2 === 0, jump: i === 30, roll: i === 60 }); const d = g.sunk(); if (i > 5 && d[0] > worst[0]) worst = [d[0], `${d[1]} ${m.x.toFixed(1)},${m.z.toFixed(1)}`]; }
  }
  return worst;
});
ok("벽과 물건을 파고들지 않는다", deep[0] < 0.08, deep);
await p.goto(page, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const flick = await p.evaluate(() => {
  const g = window.__play, gl = g.renderer.getContext(), c = gl.canvas, near = g.camera.near;
  g.begin(), g.hold(true);
  const m = g.world.now.me, shot = (k) => { (g.camera.near = near * k), g.camera.updateProjectionMatrix(), g.renderer.render(g.scene, g.camera); const d = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  return [[13.3, 13], [40, 16.8], [38, 14.4], [26, 28], [51, 21], [20, 43], [8, 24], [44, 7]].map(([x, z]) => {
    [m.x, m.z] = g.world.now.fit(m, x, z);
    for (let i = 0; i < 30; i++) g.draw(0.05, 1);
    shot(1);
    const a = shot(1), b = shot(0.7);
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
    return n;
  });
});
ok("깜빡임", Math.max(...flick) <= 20, flick);
// 시험장에서 하던 옛 저장: 가진 것과 날짜는 이어지고 땅은 새 농장이다
await p.goto(`${page}?yard`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
await p.evaluate(() => { const g = window.__play; g.begin(); const w = g.world.now; (w.money = 777), (w.me.bag.apple = 9), (w.day = 5), g.host.save(1); });
await p.goto(page, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const old = await p.evaluate(() => { const g = window.__play; g.host.load(1); const w = g.world.now; return [w.map, w.money, w.me.bag.apple, w.day, w.plots.length, Math.hypot(w.me.x - 13.3, w.me.z - 13) < 0.5, w.bodies.filter((o) => o.kind === "fixture" && o.gone > 0).length]; });
ok("옛 저장은 가진 것만 이어 온다", JSON.stringify(old) === JSON.stringify(["farm", 777, 9, 5, 0, true, 0]), old);
ok("오류 없음", !errs.length, [...new Set(errs)].slice(0, 4));
await b.close();
process.exit(bad ? 1 : 0);
