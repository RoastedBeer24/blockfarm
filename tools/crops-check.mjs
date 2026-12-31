// 작물 208종이 화면에서도 제대로인가 (먼저 빌드한다): 모델이 모두 있는가, 깜빡임, 마우스로 심고 거두기, 400칸의 속도.
//   node tools/crops-check.mjs show 0,1 | show 2,3 | hand | load   [사진을 둘 폴더]     넷을 나란히 돌려도 된다
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [, , part = "show", arg = ""] = process.argv, dir = process.argv[part === "show" ? 4 : 3], PORT = process.env.PORT ?? String(4350 + part.length * 7 + (+arg[0] || 0)), server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let bad = 0;
const errs = [], ok = (name, on, more = "") => (console.log(on ? "통과" : "실패", name, on ? "" : JSON.stringify(more)), on || bad++);
const open = async (w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on("pageerror", (e) => errs.push(e.message)), p.on("console", (m) => (m.type() === "error" || m.type() === "warning") && !/GPU stall|GL Driver/.test(m.text()) && errs.push(m.text().slice(0, 160)));
  await p.goto(`http://localhost:${PORT}/play.html`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
  return p;
};
// ---- 계절마다 모두 심어 놓고, 겹친 면이 다투는지 본다
const season = async (s) => {
  const p = await open(400, 280), r = await p.evaluate(async (s) => {
    const g = window.__play, C = g.CROPS;
    g.begin(), g.hold(true);
    const w = g.world.now, m = w.me, ids = Object.keys(C).filter((k) => (C[k].bed === "pot" ? s === 3 : C[k].when[0] === s));
    w.leap(s), (w.forced = "sun"), (w.clock = 720), (w.snow = s === 3 ? 0.6 : 0);
    for (const q of w.bodies) if (q.x > 14 && q.x < 40 && q.z > 20 && q.z < 46 && q.gone <= 0) w.lose(q, "harvest");
    ids.forEach((k, i) => w.raise(w.addPlot(17.5 + (i % 9) * 2, 23.5 + Math.floor(i / 9) * 2.0 - 0, C[k].bed === "shore" ? "paddy" : C[k].bed), k, 1));
    const names = new Set(), miss = [], gl = g.renderer.getContext(), c = gl.canvas, near = g.camera.near;
    const show = async () => { for (let i = 0; i < 6; i++) g.draw(0.3, 1), await new Promise((r) => setTimeout(r, 25)); };
    // 싹, 덜 자란 모습, 열매 없는 모습, 다 자란 모습을 모두 불러 본다
    for (const v of [0.05, 0.4, 0.8, 1]) { for (const q of w.plots) q.grown = v; await show(); }
    for (const k of ids) for (const n of [`crop-${k}`, `crop-${k}-mid`]) { names.add(n); if (!g.plants.stands.get(n)) miss.push(n); }
    const grab = (k) => { (g.camera.near = near * k), g.camera.updateProjectionMatrix(), g.renderer.render(g.scene, g.camera); const d = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
    const flick = [];
    for (let z = 22; z <= 23.5 + Math.floor(ids.length / 9) * 2; z += 4) for (const x of [20, 27, 33]) {
      [m.x, m.z] = [x, z + 1], (m.y = 0);
      for (let i = 0; i < 10; i++) g.draw(0.2, 1);
      grab(1);
      const a = grab(1), d = grab(0.7);
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 24) n++;
      flick.push(n);
    }
    return { n: ids.length, miss, flick };
  }, s);
  await p.close();
  return r;
};
if (part === "show") {
const all = [];
for (const s of (arg || "0,1,2,3").split(",")) all.push(await season(+s));
ok(`심은 모습 ${all.reduce((a, q) => a + q.n, 0)}종의 모델이 모두 있다`, all.every((q) => !q.miss.length), all.map((q) => [q.n, q.miss.slice(0, 5)]));
ok("깜빡임이 없다", all.every((q) => q.flick.every((n) => n <= 20)), all.map((q) => q.flick)), console.log("  ", JSON.stringify(all.map((q) => Math.max(...q.flick))));
}
// ---- 마우스로: 씨앗을 고르고 가리켜 심고, 자란 뒤 거둔다
if (part !== "show") {
const p = await open(480, 300);
await p.evaluate(() => { const g = window.__play; g.begin(), g.hold(true), (window.run = (n, f = {}) => { for (let i = 0; i < n; i++) g.tick(typeof f === "function" ? f(i) : f), i % 30 === 0 && g.draw(0.5, 1); }); const w = g.world.now; (w.forced = "sun"), (w.clock = 700); });
if (part === "hand") {
const spots = await p.evaluate(() => {
  const g = window.__play, w = g.world.now, out = {};
  for (const [k, seed] of [["밭", "seedRadish"], ["물가", "seedWasabi"], ["나무", "seedCherry"], ["통나무", "seedButton"], ["화분", "seedMicrogreens"], ["논", "seedRice"]]) {
    const bed = { 통나무: "log", 화분: "pot" }[k];
    let at = null;
    for (let i = 0; i < 1600 && !at; i++) {
      const x = 14.5 + (i % 32), z = 6.5 + Math.floor(i / 32);
      if (Object.values(out).some((q) => q.at && Math.hypot(q.at[0] - x, q.at[1] - z) < 3)) continue;
      // 옆에 설 자리도 있어야 한다
      if (k === "밭" || k === "논" ? w.canTill(x, z) && w.canTill(x - 1, z) : k === "물가" ? w.canSet(seed, x, z).ok : w.canTill(x, z) && w.canTill(x - 1, z) && (bed || w.canSet(seed, x, z).ok)) at = [x, z];
    }
    out[k] = { at, seed, bed };
  }
  return out;
});
const use = async (thing, at) => {
  const [x, y] = await p.evaluate(([thing, at]) => {
    const g = window.__play, w = g.world.now, m = w.me;
    (g.bag.slots[8] = thing), typeof m.bag[thing] === "number" && (m.bag[thing] = Math.max(m.bag[thing], 3)), g.bag.pick(["hoe"].includes(thing) ? g.bag.slots.indexOf("hoe") : 8);
    // 물가는 깊은 쪽이 아니라 뭍에 가까운 쪽에 선다
    const side = [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([a, b]) => [at[0] + a * 0.95, at[1] + b * 0.95]).sort((a, b) => (w.pond.edge(...b) > 0 ? 1 : 0) - (w.pond.edge(...a) > 0 ? 1 : 0))[0];
    [m.x, m.z] = w.fit(m, ...side), (m.y = 0), (m.act = "none"), (m.stamina = 100);
    run(30);
    for (let i = 0; i < 8; i++) g.draw(0.3, 1);
    const v = g.camera.position.clone().set(at[0], 0, at[1]).project(g.camera);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  }, [thing, at]);
  await p.mouse.move(x, y), await p.evaluate(() => run(3)), await p.mouse.down(), await p.evaluate(() => run(3)), await p.mouse.up(), await p.evaluate(() => run(80));
};
const got = {};
for (const [k, { at, seed, bed }] of Object.entries(spots)) {
  if (!at) { got[k] = "자리 없음"; continue; }
  await p.evaluate(([k]) => { const w = window.__play.world.now; w.leap(k === "논" ? 1 : 0), (w.forced = "sun"); }, [k]);
  if (k === "밭" || k === "논") await use("hoe", at);
  if (k === "논") await use("paddy", at);
  if (bed) await use(bed, at);
  await use(seed, at);
  got[k] = await p.evaluate(([at, seed]) => {
    const g = window.__play, w = g.world.now, m = w.me, q = w.plotAt(...at), crop = seed[4].toLowerCase() + seed.slice(5);
    if (!q || q.gone > 0) return `심기지 않음 (${document.querySelector("#say").textContent})`;
    if (q.fix.name !== crop) return `다른 것: ${q.fix.name}`;
    q.grown = 1;
    const was = m.bag[crop], sickle = g.CROPS[crop].sickle;
    g.bag.pick(g.bag.slots.indexOf(sickle ? "sickle" : "sword"));
    run(150, (i) => ({ wield: sickle ? 3 : 0, deed: i === 0 ? "harvest" : null, mark: `b${q.id}` })), run(120);
    return m.bag[crop] > was || w.loot.some((l) => l.kind === crop) || `거두지 못함 (${document.querySelector("#say").textContent})`;
  }, [at, seed]);
}
ok("마우스로 여섯 자리에 모두 심고 거둔다", Object.values(got).every((v) => v === true), got);
if (dir) await p.screenshot({ path: `${dir}/crops-hand.png` });
}
// ---- 400칸에 50종을 섞어 심었을 때
if (part === "load") {
const load = await p.evaluate(async () => {
  const g = window.__play, w = g.world.now, m = w.me, C = g.CROPS;
  w.leap(0);
  for (const q of w.bodies) if (q.x > 10 && q.x < 42 && q.z > 18 && q.z < 46 && q.gone <= 0) w.lose(q, "harvest");
  for (const q of [...w.plots]) w.clearPlot(q);
  const ids = Object.keys(C).filter((k) => C[k].when.includes(0) && C[k].form !== "tree").slice(0, 50);
  for (let i = 0; i < 400; i++) { const k = ids[i % 50], bed = C[k].bed === "shore" ? "paddy" : C[k].bed; w.raise(w.addPlot(12.5 + (i % 25), 21.5 + Math.floor(i / 25), bed), k, [0.1, 0.5, 1, 1][(i * 7) % 4]); }
  [m.x, m.z] = [24, 29];
  for (let i = 0; i < 25; i++) g.draw(0.1, 1), await new Promise((r) => setTimeout(r, 40));
  const f = g.renderer.info.render, calls = f.calls, tri = f.triangles, real = g.renderer.render.bind(g.renderer);
  g.renderer.render = () => {};
  let t = performance.now();
  for (let i = 0; i < 300; i++) g.tick({ mx: Math.sin(i / 40), mz: Math.cos(i / 40) });
  const tick = (performance.now() - t) / 300;
  t = performance.now();
  for (let i = 0; i < 200; i++) g.draw(1 / 60, 1);
  const draw = (performance.now() - t) / 200;
  g.renderer.render = real;
  return { calls, tri, tick: +tick.toFixed(2), draw: +draw.toFixed(2) };
});
ok("400칸에 50종을 심어도 가볍다", load.calls < 420 && load.tick < 2 && load.draw < 5, load), console.log("  ", JSON.stringify(load));
if (dir) await p.evaluate(() => window.__play.draw(0.1, 1)), await p.screenshot({ path: `${dir}/crops-400.png` });
}
}
ok("오류가 없다", !errs.length, [...new Set(errs)].slice(0, 5));
console.log(bad ? `실패 ${bad}` : "모두 통과");
await b.close(), process.exit(bad ? 1 : 0);
