// 화면이 계산과 같은가, 어떤 주사율에서도 매끄러운가 (먼저 빌드한다. 1분 안쪽).
//  어긋남: 아무렇게나 노는 동안 보이는 물건, 떨어진 것, 슬라임, 사람이 계산 속의 것과 같은 자리에 같은 수만큼 있는가. 숫자가 깨진 것은 없는가
//  떨림: 144Hz로 그릴 때 움직이는 것이 장마다 고르게 나아가는가 (1이면 완벽히 고르다. 멈췄다 뛰면 커진다)
//  node tools/truth-check.mjs [씨앗]
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4196", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 640, height: 400 } });
let bad = 0;
const ok = (name, good, note = "") => (good || bad++, console.log(good ? "통과" : "실패", name, note));
p.on("pageerror", (e) => (bad++, console.log("오류", e.message)));
p.on("console", (m) => m.type() === "error" && (bad++, console.log("기록", m.text().slice(0, 200))));
await p.goto(`http://localhost:${PORT}/play.html?yard`, { timeout: 90000 });
await p.evaluate(() => window.__play.ready.then(() => window.__play.begin()));
const out = await p.evaluate(async (seed) => {
  const g = window.__play, w = g.world.now, me = w.me, TICK = 1 / 60, V = g.scene.position.constructor;
  g.hold(true);
  g.renderer.render = () => {};
  const found = {}, note = (k, d) => { const r = (found[k] ??= { n: 0, most: 0, ex: "" }); r.n++; if (d[0] >= r.most) (r.most = d[0]), (r.ex = d[1]); };
  let left = 0;
  /** hz로 sec초 동안 돌린다. f는 계산 한 번마다의 입력, seen은 그릴 때마다. */
  const play = (hz, sec, f, seen = () => {}) => {
    for (let i = 0, n = 0; i < sec * hz; i++) {
      left += 1 / hz;
      while (left >= TICK) (left -= TICK), g.tick(f(n++));
      g.draw(1 / hz, left / TICK), seen(i);
    }
  };
  const show = (id) => g.props[id] ?? g.builds.get(id);
  // ---- 떨림: 던진 것, 미는 것, 슬라임, 떨어진 것, 휘두르는 손
  const even = (list) => {
    // 이웃한 장의 걸음 차이를 걸음의 크기로 나눈다. 60번만 움직이면 0과 2.4배를 오간다
    const s = list.slice(1).map((q, i) => q.distanceTo(list[i])), mean = s.reduce((a, c) => a + c, 0) / s.length;
    return mean < 1e-4 ? 0 : s.slice(1).reduce((a, c, i) => a + Math.abs(c - s[i]), 0) / (s.length - 1) / mean;
  };
  const place = (x, z) => { if (me.hold >= 0) (w.bodies[me.hold].by = 0), (me.hold = -1); Object.assign(me, { x, z, y: 0, vy: 0, act: "none", t: 0, move: null, job: null, chore: null, stamina: 100, health: 100, yaw: 0 }); w.flowing = false; };
  const smooth = {};
  const watch = (name, hz, sec, f, where) => { const at = []; play(hz, sec, f, () => { const q = where(); q && at.push(q.clone()); }); smooth[`${name} ${hz}Hz`] = +even(at).toFixed(2); };
  const jar = w.bodies.find((q) => q.kind === "crate" && q.gone <= 0);
  for (const hz of [60, 144]) {
    place(17, 24), (me.hold = jar.id), (jar.by = 1);
    play(60, 0.4, () => ({}));
    play(60, 0.3, (n) => ({ use: n === 0, aim: 0, far: 4 }));
    watch("던진 상자", hz, 0.25, () => ({}), () => show(jar.id).stand.position);
    play(60, 1, () => ({}));
    place(17, 24);
    g.bag.pick(0), play(60, 0.5, () => ({ wield: 0 }));
    watch("휘두르는 손", hz, 0.5, (n) => ({ wield: 0, use: n === 0, aim: 0 }), () => g.me.spot("foreR", new V(0, -0.27, 0)));
    play(60, 1, () => ({}));
    watch("걷는 사람", hz, 0.6, () => ({ mx: 1 }), () => g.me.group.position);
  }
  // ---- 어긋남: 주사율을 바꿔 가며 아무렇게나
  let r = seed;
  const dice = (n) => ((r = (r * 48271) % 2147483647), r % n), KIT = ["sword", "axe", "pick", "sickle", "hoe", "can", "torch", "pail", "crate", "apple", "seedCarrot", "jar", "campfire", "bench"];
  const lateOf = new Map();
  // 풀: 벤 것은 보이지 않고, 자란 것은 보인다
  const bare = new Map(), mat = new g.scene.matrix.constructor(), grass = (when, wait = 0) => {
    const w = g.world.now, from = g.props.length;
    g.farm.wild.forEach((q, n) => {
      q.mesh.getMatrixAt(q.i, mat);
      const seen = mat.elements[5] > 0.3, live = w.bodies[from + n].gone <= 0;
      bare.set(n, seen === live ? 0 : (bare.get(n) ?? 0) + 1);
      if (bare.get(n) > wait) note(`풀이 다르다 (${when})`, [1, live ? "자랐는데 안 보인다" : "벴는데 보인다"]);
    });
  };
  const check = () => {
    for (const q of w.solid) {
      if (q.life) continue;
      const d = show(q.id);
      if (!d) { if (q.gone <= 0 && q.kind !== "fixture" && !q.fix) note("모습이 없는 물건", [1, q.kind]); continue; }
      if (d.stand.visible !== q.gone <= 0 && !(q.by && w.players.some((o) => o.id === q.by && o.bed))) note("보이고 안 보이고가 다르다", [1, `${q.kind} 사라짐 ${q.gone}`]);
      if (q.gone > 0 || q.by) { lateOf.delete(q.id); continue; }
      // 들고 놓는 0.2초는 손과 땅 사이를 옮겨 간다
      const s = d.stand.position, far = Math.hypot(s.x - q.x, s.z - q.z), t = far > 0.35 || Math.abs(s.y - q.y) > 0.75 ? (lateOf.get(q.id) ?? 0) + 1 : 0;
      lateOf.set(q.id, t);
      if (t > 70) note("물건의 자리가 다르다", [far, `${q.kind} ${far.toFixed(2)}칸, 높이 ${(s.y - q.y).toFixed(2)}`]);
    }
    const drops = g.scene.children.filter((o) => o.userData.actor).length, real = w.loot.filter((l) => l.t < 1e8).length;
    if (drops !== real) note("떨어진 것의 수가 다르다", [Math.abs(drops - real), `${drops}와 ${real}`]);
    const s = g.me.group.position;
    if (Math.hypot(s.x - me.x, s.z - me.z) > 0.25 || Math.abs(s.y - me.y) > 0.3) note("사람의 자리가 다르다", [Math.hypot(s.x - me.x, s.z - me.z), ""]);
    for (const o of g.scene.children) { const e = o.position.x + o.position.y + o.position.z + o.quaternion.x + o.quaternion.w + o.scale.x; if (!Number.isFinite(e)) note("깨진 숫자", [1, o.name || o.type]); }
    if (!Number.isFinite(g.camera.position.x + g.camera.quaternion.w)) note("카메라", [1, ""]);
    if (g.me.group.visible && me.bed) note("자는 사람이 보인다", [1, ""]);
  };
  for (const [round, hz] of [30, 60, 75, 144, 240, 60, 20, 165].entries()) {
    let now = {}, till = 0;
    place([25.4, 17, 34, 10][round % 4], [19, 24, 28, 14][round % 4]);
    w.flowing = true;
    for (const k in me.bag) me.bag[k] = Math.max(me.bag[k], 3);
    play(hz, 12, (i) => {
      me.stamina = Math.max(me.stamina, 60), (me.health = Math.max(me.health, 50));
      if (i < till) return { mx: now.mx, mz: now.mz, run: now.run, aim: now.aim, ...now.hand };
      till = i + 6 + dice(40);
      const what = dice(16);
      if (what < 4) (g.bag.slots[5] = KIT[dice(KIT.length)]), g.bag.pick(5);
      const wield = { sword: 0, axe: 1, pick: 2, sickle: 3, hoe: 4 }[g.bag.now], tool = wield !== undefined;
      now = { hand: { wield: wield ?? null, item: tool ? null : g.bag.now }, mx: dice(3) - 1, mz: dice(3) - 1, run: !!dice(2), aim: dice(628) / 100 };
      const at = [me.x - Math.sin(now.aim) * 0.9, me.z - Math.cos(now.aim) * 0.9];
      return { ...now, ...now.hand, use: (what === 4 || what === 5) && (tool || me.hold >= 0), jump: what === 6, roll: what === 7, shove: what === 8, grab: what === 9 || what === 10, skill: what === 11 ? dice(3) : -1, at,
        deed: what === 12 ? ["harvest", "chop", "clear", "mine", "shake"][dice(5)] : what === 13 ? "place" : what === 14 ? ["cook", "stoke", "wash", "draw", "fill", "coat", "light", "snuff", "stow"][dice(9)] : null };
    }, (i) => i > hz / 20 && check());
    await new Promise((q) => setTimeout(q, 60));
    g.draw(1, 1), g.draw(1, 1), grass("놀 때", 0);
  }
  // ---- 이어받기: 세상을 통째로 받은 손님, 불러온 저장, 밤이 지난 아침도 계산과 같은 모습이다
  bare.clear(), place(25, 25);
  for (const q of w.bodies) if (q.kind === "grass" && q.id % 3 === 0 && q.gone <= 0) (q.gone = 30);
  const shot = w.snapshot();
  g.net.onWorld(shot, 1), g.draw(1 / 60, 1), grass("늦게 들어온 손님");
  bare.clear(), g.host.save(2), g.host.load(2), g.draw(1 / 60, 1), grass("불러온 저장");
  if (g.fx.scars.length) note("앞 세상의 그을음이 남았다", [g.fx.scars.length, ""]);
  bare.clear();
  for (const q of g.world.now.bodies) if (q.kind === "grass" && q.id % 3 === 0) (q.gone = 30), (q.until = 0), g.farm.grow(q.id - g.props.length, 0);
  g.world.now.dawn("sleep"), g.tick({}), g.endNight(), g.draw(1 / 60, 1), grass("아침");
  return { smooth, found };
}, +(process.argv[2] ?? 5));
for (const [k, v] of Object.entries(out.smooth)) ok(`고르게 움직인다: ${k}`, v < 0.35, v);
const wrong = Object.entries(out.found);
ok("화면이 계산과 같다", !wrong.length, wrong.map(([k, r]) => `${k} ${r.n}장 (${r.ex})`).join(" / "));
await b.close();
process.exit(bad ? 1 : 0);
