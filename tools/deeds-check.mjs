// 할 수 있는 모든 일을 진짜 화면에서 하나씩 해 보고, 오류로 멈추는 것이 있는지 본다 (먼저 빌드한다).
// 계산만 재는 시험은 화면 쪽 오류를 놓친다. 새 동작이나 물건을 더하면 저절로 여기에 걸리게 표에서 뽑는다.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = "4185", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }), errs = [];
p.on("pageerror", (e) => errs.push("페이지: " + e.message));
p.on("console", (m) => m.type() === "error" && errs.push("기록: " + m.text().slice(0, 140)));
await p.goto(`http://localhost:${PORT}/play.html?yard`);
await p.evaluate(() => window.__play.ready.then(() => window.__play.begin()));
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
    w.equip(me, 0);
    (me.job = me.chore = null), (g.controls.ready = -1), g.station.show(null), g.shop.show(null), g.bag.show(""), g.endNight();
    if (me.hold >= 0) (w.bodies[me.hold].by = 0), (me.hold = -1);
    Object.assign(me, { x, z, y: 0, vy: 0, air: false, act: "none", t: 0, move: null, still: 0, health: 100, mercy: 0, stamina: 100, tired: 0, gx: 0, gz: 0, yaw: 0, tool: 0 });
    me.later.deed = null;
    me.job = me.chore = null;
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
  const gear = (d) => ({ wield: { chop: 1, mine: 2, clear: 3, harvest: 3 }[d] ?? 0, item: d === "water" || d === "fill" ? "can" : null });
  const deed = (d, n = 90) => {
    let hit = false;
    w.flowing = false;
    step(n, (i) => ((hit ||= w.events.some((e) => e.type === "work" && e.deed === d)), { ...gear(d), deed: i === (d === "harvest" ? 1 : 0) ? d : null }));
    return hit;
  };
  const kinds = [...new Set(w.bodies.filter((q) => !["grass", "fixture", "slime"].includes(q.kind)).map((q) => q.kind))], one = (k) => {
    // 앞의 시험에서 다 타거나 없어졌으면 도로 세운다
    const all = w.bodies.filter((q) => q.kind === k && !q.made);
    if (all.every((q) => q.gone > 0)) w.restore(all[0]);
    return all.find((q) => q.gone <= 0);
  };
  const names = [...new Set(w.bodies.filter((q) => q.fix).map((q) => q.fix.name))], fix = (n) => {
    const all = w.bodies.filter((q) => q.fix?.name === n);
    if (all.length && all.every((q) => q.gone > 0)) w.restore(all[0]);
    return all.find((q) => q.gone <= 0);
  };
  const beside = (q, d = 0.35) => (reset(q.x + q.r + d + 0.3, q.z), (me.yaw = Math.PI / 2), q);
  const water = () => w.puddles.find((q) => q.spring && q.liquid === "water"), oil = () => w.puddles.find((q) => q.spring && q.liquid === "oil");
  // 불붙은 슬라임이 허둥대다 기름 샘에 불을 옮길 수 있다. 앞의 시험이 남긴 불은 끄고 시작한다
  // 샘은 슬라임 풀밭에 있다. 하던 일이 끊기지 않게 곁의 슬라임을 멀리 둔다
  const at = (q) => { q.burn = 0; for (const o of w.solid) if (o.life && o.gone <= 0 && !o.by && Math.hypot(o.x - q.x, o.z - q.z) < 7) Object.assign(o, { x: 38.6 - (o.id % 3) * 1.2, z: 26.6, vx: 0, vz: 0, vy: 0, y: 0 }), Object.assign(o.life, { mood: "idle", t: 0, wait: 3, cool: 3 }); reset(q.x, q.z); };

  // ---- 상호작용
  for (const n of ["carrot", "tomato", "cabbage", "sunflower"]) test(`거두기 ${n}`, () => (beside(fix(n), 0.1), deed("harvest")));
  for (const s of ["seedCarrot", "seedTomato", "seedCabbage", "seedSunflower"]) test(`심기 ${s}`, () => {
    const q = w.plots.find((q) => q.gone > 0) ?? w.plots[0];
    if (q.gone <= 0) w.lose(q, "harvest");
    reset(q.x + 0.6, q.z), (me.yaw = Math.PI / 2);
    let hit = false;
    step(90, (i) => ((hit ||= w.events.some((e) => e.type === "work" && e.deed === "plant")), { deed: i === 0 ? "plant" : null, item: s }));
    step(90);
    return hit && q.gone <= 0 && ("seed" + q.fix.name).toLowerCase() === s.toLowerCase();
  });
  test("일구기와 메우기", () => {
    const n = w.plots.length, spot = Array.from({ length: 400 }, (_, i) => [10.5 + (i % 20), 10.5 + Math.floor(i / 20)]).find(([x, z]) => w.canTill(x + 0.85, z) && w.canTill(x, z) && !w.plotAt(x + 0.85, z));
    reset(...spot), (me.yaw = -Math.PI / 2);
    const [x, z] = w.ahead(me);
    if (!w.canTill(x, z)) return false;
    const ok = deed("till") && w.plots.length === n + 1;
    step(30), reset(...spot), (me.yaw = -Math.PI / 2);
    return ok && deed("till") && w.plots.length === n;
  });
  test("모든 작물이 싹에서 끝까지 자란다", () => { const q = w.plots[0]; for (const c of ["carrot", "tomato", "cabbage", "sunflower"]) for (let k = 0; k <= 10; k++) w.raise(q, c, k / 10), g.draw(0.1, 1); });
  test("검에 기름 바르기", () => (at(oil()), deed("coat")));
  test("기름 바른 검을 불에 대기", () => { beside(one("campfire")); me.blade.oil = 40; step(60, () => ({ heat: true })); return me.blade.burn > 0; });
  test("달군 검에 기름 바르기", () => (at(oil()), (me.blade.hot = 10), deed("coat") && me.blade.burn > 0));
  test("검 달구기", () => { beside(one("campfire")); step(120, () => ({ heat: true })); return me.blade.hot > 0; });
  test("달군 검을 물에 식히기", () => { at(water()); me.blade.hot = 10; step(20); return me.blade.hot === 0; });
  test("굽기", () => (beside(one("campfire")), deed("cook", 140)));
  for (const k of ["straw", "plank", "coal"]) test(`땔감 ${k}`, () => { beside(one("campfire")); for (const q in me.bag) me.bag[q] = q === k ? 2 : 0; return deed("stoke"); });
  test("우물에서 씻기", () => (reset(5.4, 12.6), deed("wash")));
  for (const k of Object.keys(me.bag)) test(`먹기 ${k}`, () => { reset(); for (const q in me.bag) me.bag[q] = q === k ? 2 : 0; me.health = 40; step(70, (i) => ({ eat: i === 0 ? k : null })); });
  for (const [d, n] of [["chop", "tree-0"], ["shake", "tree-1"], ["mine", "rock"], ["clear", "bush"], ["chop", "sign"]]) test(`${n} ${d}`, () => {
    const q = beside(fix(n), 0.3);
    step(d === "shake" ? 60 : 420, (i) => ({ ...gear(d), deed: i === 0 ? d : null }));
    return d === "shake" ? w.loot.some((l) => l.kind === "stick") || me.bag.stick > 0 : q.stump || q.gone > 0;
  });
  test("밑동 캐기", () => { const q = beside(fix("tree-0"), 0.3); if (!q.stump) w.cutdown(q); step(420, (i) => ({ ...gear("chop"), deed: i === 0 ? "chop" : null })); return q.gone > 0; });
  for (const n of ["carrot", "tomato"]) test(`물 주기 ${n}`, () => { const q = beside(fix(n), 0.1); (q.grown = 0.5), (q.moist = false), (me.can = 5); return deed("water") && q.moist; });
  test("물뿌리개 채우기", () => (reset(5.4, 12.6), (me.can = 0), deed("fill") && me.can > 0));
  test("팻말 읽기", () => (beside(fix("sign"), 0.2), deed("read")));
  test("출하하기", () => { beside(fix("bin"), 0.2); const ok = deed("ship"); if (g.bag.open !== "ship") return false; const m = me.bag.carrot; g.bag.onTrade({ sell: "carrot", all: true }); document.querySelector("#toseed").click(), g.draw(0.1, 1); document.querySelector('#seeds [data-kind="all"]')?.click(), g.draw(0.1, 1); for (const s of [...document.querySelectorAll("#seeds .shelf button")].slice(0, 8)) (w.money = 500), s.click(); g.draw(0.1, 1); g.bag.show(""); return ok && m > 0 && w.shipped.carrot === m && Object.values(w.ordered).reduce((a, b) => a + b, 0) >= 4; });
  for (const why of ["sleep", "late", "fell"]) test(`밤 ${why}`, () => { reset(); const d = w.day; why === "sleep" ? (reset(8, 9.8), step(50, (i) => ({ deed: i === 0 ? "sleep" : null }))) : why === "late" ? ((w.flowing = true), (w.clock = 1559.99), step(3), (w.flowing = false)) : ((me.health = 0.1), (me.state.burn = 4), step(20)); const ok = w.day === d + 1 && g.paused(); g.draw(0.1, 1); g.endNight(); return ok; });
  test("하루의 빛", () => { for (let c = 360; c < 1560; c += 45) (w.clock = c), g.draw(0.1, 1); w.clock = 600; });
  test("가방 열고 옮기기", () => { reset(); step(2); g.bag.show("bag"); g.draw(0.1, 1); const c = document.querySelectorAll("#grid .slot"); for (const i of [0, 14, 14, 0]) c[i].dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), g.draw(0.1, 1); g.bag.show(""); return g.bag.slots[0] === "sword"; });
  test("툴바의 모든 것 쓰기", () => { for (let k = 0; k < 24; k++) { reset(fix("carrot").x + 0.6, fix("carrot").z); for (const q in me.bag) me.bag[q] = 3; me.health = 50; step(1); if (!g.bag.slots[k]) continue; const old = g.bag.at; [g.bag.slots[5], g.bag.slots[k]] = [g.bag.slots[k], g.bag.slots[5]]; g.bag.pick(5); g.controls.holdUse = true; for (let i = 0; i < 50; i++) g.tick(), i % 5 === 0 && g.draw(0.1, 1); g.controls.keys.delete("Mouse0"); [g.bag.slots[5], g.bag.slots[k]] = [g.bag.slots[k], g.bag.slots[5]]; g.bag.pick(old); } });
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
  // ---- 땅에 있던 것과 끌기, 내려치기, 작은 물건 쥐기
  for (const k of ["branch", "stone", "rock", "bush", "sign", "mailbox", "bin", "giant"]) for (const what of ["던지기", "내려치기", "놓기"]) test(`${k} 들어 ${what}`, () => {
    reset(), (me.stats.str = 20);
    for (const o of w.solid) if (o.made) o.gone = 1e9;
    const q = w.build(k, 26.4, 24.6, 0, undefined, { form: { branch: "branch", stone: "stone-0", giant: "pumpkin" }[k] });
    (me.x = q.x - q.r - 0.36), (me.yaw = -Math.PI / 2);
    let held = false, hit = false;
    step(110, (i) => ((held ||= me.hold === q.id), (hit ||= w.events.some((e) => e.type === "pound")), { grab: i === 0 || (i === 40 && what === "놓기"), use: i === 40 && what === "던지기", shove: i === 40 && what === "내려치기", aim: 0.4, far: 3 }));
    me.stats.str = 10;
    return held && (what === "내려치기" ? hit : me.hold < 0);
  });
  for (const n of ["rock", "bush", "sign"]) test(`붙박이 ${n} 뽑아 들기`, () => { reset(); const q = beside(fix(n), 0.1); me.stats.str = 20; let up = false; step(110, (i) => ((up ||= w.events.some((e) => e.type === "uproot")), { grab: i === 0 })); me.stats.str = 10; return up && me.hold >= 0 && q.gone > 0; });
  for (const [k, n] of [["rail", 4], ["gateCherry", 1], ["dike", 4], ["lamp", 1], ["scare", 1], ["trough", 4], ["sluice", 1], ["composter", 1], ["pave", 8], ["gravel", 8]]) test(`${k} 놓고, 치고, 태우고, 걷기`, () => {
    reset(17.5, 24.5);
    for (const o of w.solid) if (o.made) o.gone = 1e9;
    for (const o of w.tiles) if (o.gone <= 0) w.lose(o, "harvest");
    (w.floors = {}), w.floorsN++, (g.bag.slots[5] = k), g.bag.pick(5);
    step(70, (i) => ({ item: k, deed: i === 2 ? "lay" : null, at: [15.5, 22.5], to: [15.5 + n - 1, 22.5] }));
    const road = k === "pave" || k === "gravel", laid = road ? Object.keys(w.floors).length : w.tiles.filter((b) => b.gone <= 0).length, first = w.tiles.find((b) => b.gone <= 0);
    if (k === "gateCherry") w.swing(me, first), step(20);
    if (first?.fill) w.charge(first, 5, k === "sluice" ? "oil" : "water"), step(20);
    if (first) w.damage(first, 5), w.kindle(first), step(60), first.gone <= 0 && w.damage(first, 999), step(20);
    g.bag.pick(0);
    return laid >= Math.min(n, 4) && (!first || first.gone > 0);
  });
  test("바위 끌기", () => { reset(); for (const o of w.solid) if (o.made) o.gone = 1e9; const q = w.build("rock", 26.4, 24.6); (me.x = q.x - q.r - 0.36), (me.yaw = -Math.PI / 2); step(90, (i) => ({ grab: i === 0, mx: i ? -1 : 0 })); const ok = !!me.tow && q.x < 26.1; step(10, (i) => ({ grab: i === 0 })); return ok && !me.tow; });
  test("당근 쥐어 던지기", () => { reset(5 + 20.4, 24.6); for (const o of w.solid) if (o.made || (!o.fix && !o.fixed && Math.hypot(o.x - me.x, o.z - me.z) < 2.5)) o.gone = 1e9; (g.bag.slots[5] = "carrot"), g.bag.pick(5); let up = false; step(150, (i) => ((up ||= w.bodies[me.hold]?.kind === "bit"), { item: "carrot", grab: i === 5, use: i === 50, aim: 0.4, far: 3 })); g.bag.pick(0); return up && me.hold < 0; });
  for (const s of [water(), oil()]) for (const k of ["pail", "jar"]) test(`${s.liquid} 샘에서 ${k}로 뜨기`, () => { at(s); for (const o of w.bodies) if (o.life || (!o.fix && !o.fixed && Math.hypot(o.x - me.x, o.z - me.z) < 1)) o.gone = 1e9; Object.assign(s, { r: s.spring, ice: 0, burn: 0 }); const q = w.bodies.find((q) => q.kind === k); (q.gone = 0), (me.hold = q.id), (q.by = 1), (q.fill.kg = 0), (q.left = q.hp), Object.assign(q.state, { ice: 0, burn: 0 }), (q.lying = false); return deed("draw"); });
  // ---- 때리기: 연장과 스킬마다
  w.giveArms();
  for (const tool of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 13]) for (const n of [...names, ...kinds]) test(`연장 ${tool}로 ${n} 치기`, () => {
    const q = fix(n) ?? one(n);
    if (!q) return;
    beside(q, 0.2);
    step(80, (i) => ({ wield: tool,  use: i % 40 === 0, skill: !tool && i === 60 ? 1 : -1, aim: Math.PI / 2 }));
  });
  for (const [arm, t, ids] of [["sword", 0, ["pommel", "spin", "dash", "rise", "crush", "parry", "flurry"]], ["axe", 1, ["spin", "sweep", "rise", "leap", "crush", "hook", "flurry"]], ["sickle", 3, ["spin", "hook", "flurry"]], ["greataxe", 5, ["spin", "sweep", "rise", "leap", "crush", "hook", "roar"]], ["mace", 6, ["sweep", "leap", "crush", "bash", "quake", "roar"]], ["dagger", 7, ["dash", "parry", "flurry", "bash", "behind", "knife", "smoke"]], ["rapier", 8, ["dash", "parry", "bash", "retreat"]], ["staff", 9, ["spin", "sweep", "flurry", "trip", "roar"]], ["bow", 10, ["longshot", "fan", "fireshot"]], ["wand", 11, ["frostbolt", "lightning", "frostring"]], ["oak", 12, ["thorn", "roots", "rainfall"]], ["seal", 13, ["sacred", "cure", "ward", "smite", "purify", "bash"]], ["harp", 14, ["discord", "inspire", "lullaby"]], ["orb", 15, ["firebolt", "fireball", "flamejet"]], ["tome", 16, ["darkbolt", "curse", "drain"]]])
    for (const id of ids) test(`스킬 ${arm} ${id}`, () => (reset(), w.teachAll(), (me.sets[arm][0] = id), step(4, () => ({ wield: t })), step(90, (i) => ({ wield: t, skill: i === 0 ? 0 : -1 }))));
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
    const q = w.bodies.find((q) => q.life && q.gone <= 0);
    if (!q) return false;
    if (soak) w.drink(q, q.life, soak, 1);
    if (s) q.state[s] = 4;
    step(120, (i) => ({ use: i % 40 === 0, mx: q.x - me.x, mz: q.z - me.z }));
    if (q.gone <= 0) w.damage(q, 999);
    step(90, () => ({ mx: q.x - me.x, mz: q.z - me.z }));
    for (const z of w.zones) z.t = 0;
  });
  // ---- 판과 안내: 손에 든 것과 자리마다
  test("고르는 판", () => { for (const q of [one("campfire"), fix("carrot"), fix("tree-0"), oil(), water()]) { reset(q.x + 0.8, q.z); for (const [dx, dy] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]) { g.controls.hold = { x: 160, y: 100, dx, dy, t: performance.now() - 900, by: "" }; step(3); g.controls.release(performance.now()); step(50); } } });
  // ---- 섞어 하기: 하나씩은 멀쩡해도 순서가 섞이면 어긋날 수 있다
  test("불가의 창에서 고르기", () => {
    for (const [tab, k] of [["cook", "apple"], ["stoke", "coal"]]) {
      const f = beside(one("campfire")), was = me.bag[k];
      f.state.burn = Math.max(f.state.burn, 60);
      g.station.show({ target: f, name: "모닥불", tab, tabs: ["cook", "stoke"], first: null }), g.draw(0.1, 1);
      if (!g.paused()) return false;
      document.querySelector(`#station [data-item="${k}"]`).click();
      let hit = false;
      for (let i = 0; i < 140; i++) g.tick(i ? { deed: null } : {}), (hit ||= w.events.some((e) => e.type === "work" && e.deed === tab)), i % 6 === 0 && g.draw(0.1, 1);
      if (!hit || me.bag[k] !== was - 1) return false;
    }
  });
  test("물뿌리개로 아무 데나 뿌리기", () => { reset(); w.puddles = w.puddles.filter((q) => q.spring); const n = w.puddles.length; me.can = 5; step(60, (i) => ({ deed: i === 0 ? "water" : null, item: "can", at: [me.x + 1, me.z] })); return me.can === 4 && w.puddles.length === n + 1; });
  for (const r of g.shop.recipes) test(`만들기 ${r.make}`, () => {
    reset(17, 24);
    for (const o of w.bodies.filter((q) => q.made)) w.lose(o, "harvest");
    w.build("bench", 18.2, 24), w.build("saw", 17, 22.8), (w.build("campfire", 15.7, 24).state.burn = 200);
    // 앞의 시험에서 떨어진 것을 주워 수가 어긋나지 않게 한다
    w.loot = [];
    const was = me.bag[r.make];
    for (const k in r.needs) me.bag[k] = r.needs[k];
    g.shop.show(r.at), g.draw(0.05, 1);
    document.querySelector(`.two [data-make="${r.make}"]`).click(), g.draw(0.05, 1);
    document.querySelector('.two [data-n="1"]').click();
    step(140);
    return me.bag[r.make] === (r.needs[r.make] ?? was) + (r.n ?? 1);
  });
  for (const k of ["torch", "campfire", "bench", "crate", "chest", "saw", "trunkPine", "cratePine", "benchCherry", "pail", "tub", "jar"]) test(`놓고 챙기기 ${k}`, () => {
    reset(17, 24);
    for (const o of w.bodies.filter((q) => q.made)) w.lose(o, "harvest");
    step(60, (i) => ({ deed: i === 0 ? "place" : null, item: k, at: [17, 23.1] }));
    const b = w.bodies.find((q) => q.made && q.gone <= 0);
    if (!b || me.bag[k] !== 4) return false;
    if (b.fire) {
      step(70, (i) => ({ deed: i === 0 ? "light" : null, item: "flint", at: [b.x, b.z] }));
      if (!(b.state.burn > 0)) return false;
      step(60, (i) => ({ deed: i === 0 ? "snuff" : null, mark: `b${b.id}` }));
      if (b.state.burn > 0) return false;
    }
    step(60, (i) => ({ deed: i === 0 ? "stow" : null, mark: `b${b.id}` }));
    return me.bag[k] === 5 && b.gone > 0;
  });
  test("곡괭이로 갈아엎기", () => { const q = w.plots.find((o) => o.gone <= 0), n = w.plots.length; reset(q.x, q.z + 1); step(70, (i) => ({ wield: 2, deed: i === 2 ? "raze" : null, at: [q.x, q.z] })); return w.plots.length === n - 1; });
  test("물건마다의 툴팁", () => {
    reset(), g.bag.show("bag"), g.draw(0.05, 1);
    for (const t of [...g.bag.slots].filter(Boolean)) if (!g.tell(t, w).name || !g.tell(t, w).about) return false;
  });
  test("횃불 들고 걷기", () => { const t = one("torch"); reset(); (me.hold = t.id), (t.by = 1); step(60, () => ({ mx: 1 })); step(10, (i) => ({ grab: i === 0 })); return me.hold < 0; });
  test("메뉴와 꾸미기", () => {
    reset();
    const press = (a, sel = "") => document.querySelector(`#menu [data-act="${a}"]${sel}`).click(), draw = () => (g.draw(0.05, 1), g.draw(0.05, 1));
    g.controls.onMenu(), draw();
    for (const to of ["options", "keys", "save", "look"]) {
      press("go", `[data-to="${to}"]`), draw();
      if (to === "look") {
        press("preset", ':last-child'), draw(), press("dice"), draw();
        // 모든 갈래의 모든 칸에서 마지막 것을 고르고, 색을 바꾸고, 섞는다
        for (const t of ["body", "hair", "face", "wear", "deco"]) {
          press("tab", `[data-k="${t}"]`), draw();
          for (const s of [...document.querySelectorAll('#menu [data-act="sub"]')].map((e) => e.dataset.k)) {
            press("sub", `[data-k="${s}"]`), draw(), press("part", ":last-child"), draw();
            if (g.host.look.parts[s] !== g.LOOKS.find((q) => q.slot === s).items.at(-1)[0]) return false;
          }
          press("color"), draw(), press("dice"), draw();
        }
      }
      if (to === "options") for (const q of ["flag", "flag", "sharp"]) press(q), draw();
      press("back"), draw();
    }
    g.controls.onMenu();
    return !g.paused();
  });
  test("저장하고 불러와 이어 하기", () => {
    reset(), (w.money = 1234), (w.clock = 700);
    const n = w.plots.length;
    g.host.save(1), g.host.load(1), g.draw(0.1, 1);
    const q = g.world.now, ok = q !== w && q.money === 1234 && q.clock === 700 && q.plots.length === n;
    for (let i = 0; i < 60; i++) g.tick({ mx: 1 }), i % 6 === 0 && g.draw(0.1, 1);
    g.host.title(), g.draw(0.1, 1), g.begin(), g.draw(0.1, 1);
    return ok;
  });
  test("아무 순서로나 섞어 하기", () => {
    const w = g.world.now, me = w.players[0];
    let r = 77;
    const dice = (n) => ((r = (r * 48271) % 2147483647), r % n), todo = ["lift", "harvest", "plant", "stoke", "wash", "draw", "cook", "coat", "chop", "mine", "clear", "shake", "water", "fill", "ship", "open", "read", "till", "raze", "place", "stow", "light", "snuff", "sleep"], placed = ["torch", "campfire", "bench", "crate", "chest", "saw", "trunk", "pailPine", "pail", "tub", "jar"], spots = [[5.4, 12.6], [27.2, 18.4], [14.5, 14.1], [8, 9.8], [24.4, 18.4], [36, 31], [12.6, 9.7], [21, 16]];
    let ox = me.x, oz = me.z, last = "", mx = 0, mz = 0;
    w.flowing = false;
    for (let n = 0; n < 60 * 90; n++) {
      if (n % 240 === 0 && !me.job && me.act === "none") [me.x, me.z] = spots[dice(spots.length)], (me.health = 100);
      if (n % 50 === 0) (mx = dice(3) - 1), (mz = dice(3) - 1);
      if (dice(120) === 0) g.bag.pick(dice(12));
      if (dice(300) === 0) for (const k in me.bag) me.bag[k] = Math.max(2, me.bag[k]);
      const d = dice(30) === 0 ? todo[dice(todo.length)] : null;
      if (d) (last = d), (mx = mz = 0);
      if (dice(240) === 0) g.controls.ready = dice(3);
      if (dice(200) === 0 && g.controls.ready >= 0) (g.controls.skill = g.controls.ready), (g.controls.ready = -1);
      (ox = me.x), (oz = me.z);
      n % 200 > 150 ? g.controls.keys.add("Mouse0") : g.controls.keys.delete("Mouse0");
      g.tick({ mx, mz, ...(d ? { deed: d } : {}), ...(d === "place" ? { item: placed[dice(placed.length)] } : {}), ...(dice(400) === 0 ? { craft: { make: g.shop.recipes[dice(10)].make, count: 2 } } : {}), grab: dice(200) === 0, roll: dice(260) === 0, jump: dice(260) === 0, shove: dice(260) === 0 });
      const far = Math.hypot(me.x - ox, me.z - oz);
      if (far > 0.45 && !g.paused()) throw new Error(`순간이동 ${far.toFixed(2)}칸 (${last}, ${me.act})`);
      if (n % 6 === 0) g.draw(0.1, 1);
      if (g.paused()) g.endNight(), g.bag.show(""), g.station.show(null), g.shop.show(null);
      const v = g.me.group.position;
      if (Number.isNaN(v.x + v.y + v.z)) throw new Error("그림의 자리가 없다");
    }
    g.controls.keys.delete("Mouse0");
  });
  return { bad, n: done.length, sec: (performance.now() - t0) / 1000 };
});
console.log(`${out.n}가지를 해 보았다 (${out.sec.toFixed(0)}초)`);
for (const e of [...new Set([...out.bad, ...errs])]) console.log("실패", e);
await b.close();
process.exit(out.bad.length || errs.length ? 1 : 0);
