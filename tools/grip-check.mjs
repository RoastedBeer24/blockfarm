// 손에 든 것이 제 몸이나 땅을 파고드는지, 자세가 갑자기 튀는지 잰다 (먼저 빌드한다. 20초쯤).
// 진짜 조작을 넣어 1/60초마다 그린 자세를 재므로, 새 도구나 동작은 아래 표에 한 줄 더한다.
//  node tools/grip-check.mjs          기준을 넘은 것만
//  node tools/grip-check.mjs all      잰 것 모두
//  node tools/grip-check.mjs 검,구르기  이름에 든 것만
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4195", server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 320, height: 200 } });
let broke = 0;
p.on("pageerror", (e) => (broke++, console.log("오류", e.message)));
await p.goto(`http://localhost:${PORT}/play.html?yard`, { timeout: 90000 });
await p.evaluate(() => window.__play.ready.then(() => window.__play.begin()));
const only = process.argv.slice(2).find((q) => q !== "all") ?? "";
const rows = await p.evaluate(async ([only, who]) => {
  const g = window.__play, w = g.world.now, me = w.players[0], V = g.scene.position.constructor, rows = [];
  g.hold(true);
  g.renderer.render = () => {};
  // 다른 사람으로도 잰다: LOOK=차림 번호, SIZE=키, BUILD=체격, POSE=서 있는 자세. DICE=씨앗은 부품과 몸을 모두 아무렇게나 섞는다
  let mixed = who.dice; const roll = () => (mixed = (mixed * 48271) % 2147483647) / 2147483647, any = (l) => l[Math.floor(roll() * l.length)];
  if (who.dice) {
    roll(), roll();
    for (const q of g.LOOKS) if (q.slot !== "hat" && q.slot !== "held") g.host.look.parts[q.slot] = any(q.items)[0];
    (g.host.look.size = 0.8 + roll() * 0.26), (g.host.look.build = 0.92 + roll() * 0.24), (g.host.look.pose = any(["idle", "stand-proud", "stand-calm", "stand-easy", "stand-wary", "stand-shy"]));
    g.host.studio(false), await new Promise((q) => setTimeout(q, 900));
  }
  if (who.look !== undefined || who.size || who.build || who.pose) {
    Object.assign(g.host.look, structuredClone(g.PRESETS[who.look ?? 0].look), who.size ? { size: who.size } : {}, who.build ? { build: who.build } : {}, who.pose ? { pose: who.pose } : {});
    g.host.studio(false), await new Promise((r) => setTimeout(r, 900));
  }
  // 몸의 부위: 뼈마다 가만히 있을 때의 상자. 옷 두께만큼은 스쳐도 된다
  const PARTS = { head: "머리", body: "몸통", armL: "왼팔", foreL: "왼팔", armR: "오른 어깨", foreR: "오른팔", legR: "오른다리", legL: "왼다리", shinR: "오른다리", shinL: "왼다리" };
  const skins = (a) => { const out = []; a.group.traverse((o) => o.isSkinnedMesh && out.push(o)); return out; };
  /** 겉면의 점들: 뼈와 그 뼈가 쉴 때의 자리. 긴 면은 잘게 나눠 찍는다. */
  const cache = new WeakMap(), points = (a, held) => {
    const m = skins(a)[0];
    if (!m) return null;
    let c = cache.get(m);
    if (c) return c;
    const pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, ix = m.geometry.index, pts = [], box = {}, A = new V(), B = new V(), C = new V();
    for (let i = 0; i < ix.count; i += 3) {
      const [x, y, z] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], n = si.getX(x), name = m.skeleton.bones[n].name;
      for (const [q, v] of [[x, A], [y, B], [z, C]]) v.fromBufferAttribute(pos, q);
      if (!held || name === "held" || name === "off") {
        const s = Math.max(1, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / 0.06));
        for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) pts.push([n, new V().addScaledVector(A, u / s).addScaledVector(B, v / s).addScaledVector(C, 1 - (u + v) / s)]);
      }
      if (held && name in PARTS) for (const q of [A, B, C]) { const k = (box[name] ??= { n, a: [9, 9, 9], b: [-9, -9, -9] }); q.toArray().forEach((e, j) => ((k.a[j] = Math.min(k.a[j], e)), (k.b[j] = Math.max(k.b[j], e)))); }
    }
    // 머리, 몸통, 다리는 옷을 뺀 맨몸으로 잰다 (render/dodge.ts와 같은 크기). 뼈가 쉴 때의 자리(모델 단위)다
    if (held) for (const [k, a, b] of [["head", [-5.5, 18.6, -5], [5.5, 28, 4.6]], ["body", [-3.3, 9.5, -2], [3.3, 17.3, 2]], ["legR", [0.2, 4.8, -1.35], [2.9, 9.5, 1.35]], ["legL", [-2.9, 4.8, -1.35], [-0.2, 9.5, 1.35]], ["shinR", [0.3, 0, -1.25], [2.8, 5.2, 1.25]], ["shinL", [-2.8, 0, -1.25], [-0.3, 5.2, 1.25]]]) (box[k].a = a.map((e) => e / 16)), (box[k].b = b.map((e) => e / 16));
    cache.set(m, (c = { m, pts, box }));
    return c;
  };
  const M = g.scene.matrixWorld.constructor, mat = (m, n) => new M().multiplyMatrices(m.skeleton.bones[n].matrixWorld, m.skeleton.boneInverses[n]);
  let run = null, last = null;
  const note = (what, [deep, z]) => { const r = (run.hits[what] ??= { deep: 0, at: 0, n: 0 }); deep > 0.075 && ((r.now = r.last === run.i - 1 ? r.now + 1 : 1), (r.last = run.i), (r.n = Math.max(r.n, r.now))); if (deep > r.deep) (r.deep = deep), (r.at = run.i), (r.z = z); };
  const measure = () => {
    const h = g.mine, body = points(h.me, true);
    if (!body) return;
    h.me.group.updateMatrixWorld(true);
    const boxes = Object.entries(body.box).map(([k, q]) => [k, q, mat(body.m, q.n).invert()]), inv = boxes.filter(([k]) => k !== "foreR"), sleeve = boxes.filter(([k]) => k === "foreR" || k === "armR").map(([, q, i]) => [q, i]), t = new V(), u = new V(), worst = {};
    const things = [];
    if (!me.bed) {
      // 오른손의 무기와 왼손의 방패나 활을 따로 잰다. 보이지 않는 것은 뺀다
      const on = (n) => body.pts.filter(([b]) => body.m.skeleton.bones[b].name === n);
      if (!h.me.sheathed) things.push(["", { ...body, pts: (body.right ??= on("held")) }]);
      if (h.me.offhand && (body.left ??= on("off")).length) things.push(["왼손의 것", { ...body, pts: body.left }]);
    }
    for (const [k, a] of [["물뿌리개", h.can], ["망치", h.hammer], ...h.prize]) if (a.group.visible) a.group.updateMatrixWorld(true), things.push([k, points(a, false)]);
    // 땅에서 집어 든 것
    if (me.hold >= 0 && !me.job) { const d = g.props[me.hold] ?? g.builds.get(me.hold); if (d) d.stand.updateMatrixWorld(true), things.push([w.bodies[me.hold].kind, points(d.actor, false)]); }
    for (const [k, c] of things) {
      if (!c) continue;
      const mats = new Map(), size = k && k !== "왼손의 것" ? 1 : h.me.size;
      let low = 0;
      for (const [n, q] of c.pts) {
        if (!mats.has(n)) mats.set(n, mat(c.m, n));
        t.copy(q).applyMatrix4(mats.get(n));
        low = Math.max(low, h.me.group.position.y - t.y);
        // 제 오른팔 속에 묻힌 자루는 보이지 않는다
        if (sleeve.some(([e, i]) => (u.copy(t).applyMatrix4(i), u.x > e.a[0] && u.x < e.b[0] && u.y > e.a[1] && u.y < e.b[1] && u.z > e.a[2] && u.z < e.b[2]))) continue;
        for (const [part, e, i] of inv) {
          // 왼손은 자루를 함께 쥐거나 물건을 받친다
          if (part === "foreL" || (part === "armL" && k)) continue;
          u.copy(t).applyMatrix4(i);
          const d = Math.min(u.x - e.a[0], e.b[0] - u.x, u.y - e.a[1], e.b[1] - u.y, u.z - e.a[2], e.b[2] - u.z);
          if (d > 0.02) { const s = `${k} ${PARTS[part]}`.trim(); if (d > (worst[s]?.[0] ?? 0)) worst[s] = [d, q.z]; }
        }
      }
      if (low > 0.03) worst[`${k} 땅`.trim()] = [low, 0];
    }
    // 맨손과 팔뚝이 머리나 몸통에 들어가는가. 상자의 아래 절반(손 쪽)만 본다
    for (const [k, e, i] of boxes) if (k === "foreR" || k === "foreL") {
      const m = mat(body.m, e.n);
      for (let a = 0; a <= 4; a++) for (let b = 0; b <= 6; b++) for (let c = 0; c <= 4; c++) {
        t.set(e.a[0] + ((e.b[0] - e.a[0]) * a) / 4, e.a[1] + ((e.b[1] - e.a[1]) * b) / 12, e.a[2] + ((e.b[2] - e.a[2]) * c) / 4).applyMatrix4(m);
        for (const [part, q, j] of boxes) if (part === "head" || part === "body") {
          u.copy(t).applyMatrix4(j);
          const d = Math.min(u.x - q.a[0], q.b[0] - u.x, u.y - q.a[1], q.b[1] - u.y, u.z - q.a[2], q.b[2] - u.z), s = `손${k === "foreR" ? "R" : "L"}→${PARTS[part]}`;
          if (d > 0.02 && d > (worst[s]?.[0] ?? 0)) worst[s] = [d, 0];
        }
      }
    }
    for (const k in worst) note(k, worst[k]);
    // 손의 자리를 몸에서 보아, 한 장 사이에 얼마나 옮겨 갔는가
    const hands = ["foreR", "foreL"].map((n) => h.me.group.worldToLocal(h.me.spot(n, new V(0, -0.27, 0))));
    if (last) hands.forEach((q, i) => { const d = q.distanceTo(last[i]); (run.trace ??= [[], []])[i].push(+d.toFixed(2)); if (d > run.jump) (run.jump = d), (run.jumpAt = run.i); });
    last = hands;
  };
  const reset = (x = 25.4, z = 24.6) => {
    // 도구는 여기서 바꾸지 않는다: 조작(wield)으로 바꿔야 손의 모델도 바뀐다
    (me.job = me.chore = null), (g.controls.ready = -1), g.station.show(null), g.shop.show(null), g.bag.show(""), g.endNight();
    if (me.hold >= 0) (w.bodies[me.hold].by = 0), (me.hold = -1);
    Object.assign(me, { x, z, y: 0, vy: 0, air: false, act: "none", t: 0, move: null, still: 0, health: 100, mercy: 0, stamina: 100, tired: 0, gx: 0, gz: 0, yaw: 0 });
    me.later.deed = null;
    for (const k of ["burn", "wet", "oil", "ice", "hot", "heat"]) (me.state[k] = 0), (me.blade[k] = 0);
    for (const k in me.bag) me.bag[k] = 5;
    w.flowing = false;
    for (const o of w.bodies) if (o.life) o.gone = 1e9;
  };
  /** 한 가지를 해 본다. pre는 재지 않고 자세를 잡는 시간. */
  const act = async (name, tool, ready, n, f) => {
    if (only && !only.split(",").some((q) => name.includes(q.replace(/\d+$/, "")))) return;
    ready();
    if (tool === "can") (g.bag.slots[5] = "can"), g.bag.pick(5);
    else if (tool !== null && g.bag.at === 5 && g.bag.slots[5] === "can") g.bag.pick(0);
    const base = { aim: null, far: null, wield: tool === "can" ? 0 : tool, item: tool === "can" ? "can" : null };
    const yaw = me.yaw;
    for (let i = 0; i < 25; i++) g.tick(base), g.draw(1 / 60, 1);
    me.yaw = yaw;
    // 도구를 바꾸면 모델은 조금 뒤에 입혀진다
    if (act.tool !== tool) (act.tool = tool), await new Promise((r) => setTimeout(r, 150));
    run = { name, hits: {}, jump: 0, jumpAt: 0, i: 0 }, last = null;
    const acts = new Set();
    for (let i = 0; i < n; i++) {
      (run.i = i), g.tick({ ...base, ...f(i) }), g.draw(1 / 60, 1), acts.add(me.job ? me.job.deed : me.act);
      // 도구가 바뀌었으면 모델이 입혀질 때까지 기다린다. 그러지 않으면 앞의 도구로 재게 된다
      if (me.tool !== act.tool && act.tool !== "can") (act.tool = me.tool), await new Promise((r) => setTimeout(r, 70)), g.draw(0, 1);
      measure();
    }
    if (g.mine.prize.size !== act.seen) { act.seen = g.mine.prize.size; await new Promise((r) => setTimeout(r, 120)); return act(name, tool, ready, n, f); }
    rows.push({ trace: run.trace, name, hits: run.hits, jump: run.jump, jumpAt: run.jumpAt, acts: [...acts].filter((a) => a !== "none") });
  };
  act.seen = 0;
  const fix = (n) => { const all = w.bodies.filter((q) => q.fix?.name === n); if (all.every((q) => q.gone > 0)) w.restore(all[0]); return all.find((q) => q.gone <= 0); };
  const one = (k) => { const all = w.bodies.filter((q) => q.kind === k && !q.made); if (all.every((q) => q.gone > 0)) w.restore(all[0]); return all.find((q) => q.gone <= 0); };
  const by = (q, d = 0.35) => () => { const o = q(); reset(o.x + o.r + d + 0.3, o.z), (me.yaw = Math.PI / 2); };
  const once = (o) => (i) => (i === 0 ? o : {}), pool = (l) => () => { const q = w.puddles.find((k) => k.spring && k.liquid === l); reset(q.x, q.z); };
  const NAMES = ["검", "도끼", "곡괭이", "낫", "괭이", "물뿌리개", "큰 도끼", "철퇴", "단검", "레이피어", "긴 봉", "활", "지팡이", "떡갈나무 지팡이", "성인", "하프", "수정구", "책"], TOOL = [0, 1, 2, 3, 4, "can", 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  w.giveArms(), g.bag.sync(me);
  for (const [i, t] of TOOL.entries()) {
    const T = NAMES[i], open = () => reset();
    await act(`${T}: 서 있기`, t, open, 150, () => ({}));
    await act(`${T}: 걷기`, t, open, 60, () => ({ mx: 1 }));
    await act(`${T}: 달리기`, t, open, 60, () => ({ mx: 1, run: true }));
    await act(`${T}: 뛰어오르기`, t, open, 60, once({ jump: true }));
    await act(`${T}: 구르기`, t, open, 60, once({ roll: true, mx: 1 }));
    await act(`${T}: 밀치기`, t, open, 45, once({ shove: true }));
    await act(`${T}: 다침`, t, open, 45, (k) => (k === 0 && w.wound(me, 5, me.x, me.z - 1), {}));
    if (t === "can") continue;
    if (i > 5 && ((t !== 5 && t < 9) || t > 12)) for (const [n, f] of [["서서 막기", {}], ["막고 걷기", { mx: 0.9 }]]) await act(`${T}: ${n}`, t, open, 50, () => ({ guard: true, aim: 0, ...f }));
    if (t === 10) {
      for (const [n, f] of [["당겨 쏘기", {}], ["걸으며 당겨 쏘기", { mx: 0.9 }]]) await act(`${T}: ${n}`, t, open, 110, (k) => ({ use: k < 65, aim: 0, far: 6, ...f }));
      continue;
    }
    await act(`${T}: 휘두르기 이어서`, t, open, 200, (k) => ({ use: k % 8 === 0 && k < 130, aim: 0 }));
    await act(`${T}: 걷다 휘두르기`, t, open, 100, (k) => ({ mx: k < 30 || k > 60 ? 1 : 0, use: k === 30, aim: -Math.PI / 2 }));
    await act(`${T}: 뛰어 치기`, t, open, 100, (k) => ({ jump: k === 0, use: k === 8 }));
    await act(`${T}: 뛰어 두 번 치기`, t, open, 110, (k) => ({ jump: k === 0, use: k === 6 || k === 26 }));
  }
  // 스킬은 끼울 수 있는 장비마다 모두 잰다
  w.teachAll();
  for (const [arm, t, ids] of [["sword", 0, ["pommel", "spin", "dash", "rise", "crush", "parry", "flurry", "bash"]], ["axe", 1, ["spin", "sweep", "rise", "leap", "crush", "hook", "flurry", "bash"]], ["sickle", 3, ["spin", "hook", "flurry"]], ["greataxe", 5, ["spin", "sweep", "rise", "leap", "crush", "hook", "roar"]], ["mace", 6, ["sweep", "leap", "crush", "bash", "quake", "roar"]], ["dagger", 7, ["dash", "parry", "flurry", "bash", "behind", "knife", "smoke"]], ["rapier", 8, ["dash", "parry", "bash", "retreat"]], ["staff", 9, ["spin", "sweep", "flurry", "trip", "roar"]], ["bow", 10, ["longshot", "fan", "fireshot"]], ["wand", 11, ["frostbolt", "lightning", "frostring"]], ["oak", 12, ["thorn", "roots", "rainfall"]], ["seal", 13, ["sacred", "cure", "ward", "smite", "purify", "bash"]], ["harp", 14, ["discord", "inspire", "lullaby"]], ["orb", 15, ["firebolt", "fireball", "flamejet"]], ["tome", 16, ["darkbolt", "curse", "drain"]]])
    for (const id of ids) await act(`${arm}: 스킬 ${id}`, t, () => { reset(), (me.mana = 100), (w.fields.length = 0), (me.sets[arm][0] = id); }, 110, once({ skill: 0 }));
  await act("sword: 스킬 parry 되받기", 0, () => { reset(), (me.sets.sword[0] = "parry"); }, 90, (i) => { if (i === 14) w.wound(me, 1, me.x + 1, me.z, true); return once({ skill: 0 })(i); });
  me.sets.sword = ["dash", "spin", "pommel"];
  // 종족의 힘
  for (const [s, k, gift] of [["drow", "요정 불"], ["tiefling", "불꽃"], ["aasimar", "치유의 손"], ["dragonkin", "숨결", "fire"], ["dragonkin", "냉기 숨결", "ice"]]) for (const t of [0, 1, 3, 4]) await act(`${NAMES[t]}: ${k}`, t, () => { reset(), Object.assign(me, { species: s, gift: gift ?? "", used: 0, health: 40 }); for (const o of w.solid) if (o.life) o.gone = 1e9; if (s === "drow") { const o = w.add("slime", me.x, me.z - 3); o.life = { mood: "stun", t: 0, wait: 1e9, cool: 0, zone: 0, tx: o.x, tz: o.z, cx: 0, cz: 0, jolt: 0, prey: 0, full: 0, soak: null, yaw: 0, alert: 0 }; } }, 70, once({ power: true, aim: 0 }));
  me.species = "";
  await act("검: 달구기", 0, by(() => one("campfire")), 60, (i) => ({ heat: i < 45 }));
  await act("검: 기름 바르기", 0, pool("oil"), 80, once({ deed: "coat" }));
  await act("도끼: 나무 베기", 1, by(() => fix("tree-0"), 0.3), 100, once({ deed: "chop" }));
  await act("곡괭이: 바위 캐기", 2, by(() => fix("rock"), 0.3), 100, once({ deed: "mine" }));
  await act("낫: 덤불 베기", 3, by(() => fix("bush"), 0.3), 100, once({ deed: "clear" }));
  await act("괭이: 밭 갈기", 4, () => { const s = Array.from({ length: 400 }, (_, i) => [10.5 + (i % 20), 10.5 + Math.floor(i / 20)]).find(([x, z]) => w.canTill(x + 0.85, z) && w.canTill(x, z)); reset(...s), (me.yaw = -Math.PI / 2); }, 60, once({ deed: "till" }));
  await act("곡괭이: 밭 없애기", 2, by(() => fix("carrot"), 0.1), 70, once({ deed: "raze" }));
  for (const [n, k] of [["carrot", "당근"], ["tomato", "토마토"], ["cabbage", "양배추"], ["sunflower", "해바라기"]]) {
    await act(`수확 ${k}`, 3, by(() => { const q = fix(n); return w.raise(q, n, 1), q; }, 0.1), 95, once({ deed: "harvest" }));
    const s = "seed" + n[0].toUpperCase() + n.slice(1);
    await act(`심기 ${k}`, 0, () => { const q = w.plots.find((q) => q.gone > 0) ?? w.plots[0]; if (q.gone <= 0) w.lose(q, "harvest"); reset(q.x + 0.6, q.z), (me.yaw = Math.PI / 2); }, 70, (i) => ({ deed: i === 0 ? "plant" : null, item: s }));
  }
  // 새 수확 동작: 쪼그려 따기, 캐기, 건지기, 안아 들기, 나무 흔들기. 큰 것과 작은 것을 하나씩
  for (const [n, k] of [["lettuce", "상추"], ["romaine", "로메인"], ["potato", "감자"], ["yam", "얌"], ["lotus", "연근"], ["taro", "토란"], ["pumpkin", "호박"], ["watermelon", "수박"], ["bamboo", "죽순"], ["corn", "옥수수"], ["bellpepper", "단고추"], ["burdock", "우엉"], ["leek", "리크"], ["pineapple", "파인애플"], ["cassava", "카사바"]])
    await act(`수확 ${k}`, 3, by(() => { const q = w.plots.at(-1); return w.raise(q, n, 1), q; }, 0.1), 95, once({ deed: "harvest" }));
  await act("물뿌리개: 물 주기", "can", by(() => { const q = fix("carrot"); return (q.grown = 0.5), (q.moist = false), (me.can = 5), q; }, 0.1), 60, once({ deed: "water" }));
  await act("물뿌리개: 채우기", "can", () => (reset(5.4, 12.6), (me.can = 0)), 80, once({ deed: "fill" }));
  await act("씻기", 0, () => reset(5.4, 12.6), 90, once({ deed: "wash" }));
  await act("펌프질", 0, () => { reset(17, 24); for (const o of w.tiles) o.gone = 1e9; w.setTile("pump", 17.5, 22.5); Object.assign(me, { x: 17.5, z: 23.4, yaw: 0 }); }, 120, once({ deed: "pump" }));
  await act("흔들기", 0, by(() => fix("tree-1"), 0.3), 45, once({ deed: "shake" }));
  await act("굽기", 0, by(() => one("campfire")), 130, once({ deed: "cook" }));
  await act("땔감 넣기", 0, by(() => one("campfire")), 60, once({ deed: "stoke" }));
  await act("먹기", 0, () => (reset(), (me.health = 40)), 65, once({ eat: "apple" }));
  await act("팻말 읽기", 0, by(() => fix("sign"), 0.2), 40, once({ deed: "read" }));
  // 가방의 것을 손에 든 채로
  for (const k of ["torch", "pail", "jar", "crate", "chest", "saw", "trunk", "trunkPine", "benchCherry", "stick", "kebab", "bench", "campfire", "tub", "apple", "seedCarrot", "plank", "rail", "gatePine", "dike", "lamp", "scare", "pave", "gravel", "fiber", "trough", "sluice", "pump", "wheel", "compost", "ash", "composter", "straw"]) {
    for (const [n, f] of [["서 있기", {}], ["걷기", { mx: 1 }], ["달리기", { mx: 1, run: true }]]) await act(`${k} 들고 ${n}`, 0, () => { reset(); g.bag.slots[5] = k; g.bag.pick(5); }, 60, () => ({ wield: null, item: k, ...f }));
    g.bag.pick(0);
  }
  for (const k of ["pail", "jar", "crate", "barrel", "torch"]) {
    const q = w.bodies.find((q) => q.kind === k && q.gone <= 0) ?? w.build(k, 17, 23);
    if (!q) continue;
    for (const [n, f] of [["서 있기", {}], ["달리기", { mx: 1, run: true }], ["뛰어오르기", { jump: true }], ["구르기", { roll: true, mx: 1 }], ["밀치기", { shove: true }], ["던지기", { use: true, aim: 0.4, far: 3 }]]) await act(`집은 ${k}: ${n}`, 0, () => { reset(), (me.hold = q.id), (q.by = 1), (q.gone = 0), (q.state.burn = 0); }, 50, () => f);
  }
  // 땅에 있던 것: 들고, 뽑고, 내려치고, 끈다
  const lay = (k, x = 25.4, z = 24.6, look = { form: { branch: "branch", stone: "stone-0", giant: "pumpkin", bit: "carrot" }[k] }) => { for (const o of w.solid) if (o.made && !o.by) o.gone = 1e9; const q = w.build(k, x, z, 0, undefined, look); if (k === "bit") q.mass = 0.5; return q; };
  for (const k of ["branch", "stone", "rock", "bush", "sign", "mailbox", "bin", "giant", "log", "bit"]) {
    const up = () => { reset(), (me.stats.str = 30); const q = lay(k); (me.hold = q.id), (q.by = 1); };
    for (const [n, f] of [["서 있기", {}], ["걷기", { mx: 1 }], ["뛰어오르기", { jump: true }], ["내려치기", { shove: true, aim: 0.4 }], ["던지기", { use: true, aim: 0.4, far: 3 }]]) await act(`집은 ${k}: ${n}`, 0, up, 50, k === "bit" && n === "내려치기" ? () => ({}) : (i) => (f.shove || f.use ? once(f)(i) : f));
    if (k !== "bit") await act(`${k} 들어 올리기`, 0, () => { reset(); const q = lay(k, 26.4); me.x = q.x - q.r - 0.36, me.yaw = -Math.PI / 2; }, 60, once({ grab: true }));
  }
  for (const n of ["bush", "sign", "rock"]) await act(`붙박이 ${n} 뽑기`, 0, by(() => ((me.stats.str = 20), fix(n)), 0.1), 80, once({ grab: true }));
  await act("바위 끌기", 0, () => { reset(), (me.stats.str = 10); const q = lay("rock", 26.4); me.x = q.x - q.r - 0.36, me.yaw = -Math.PI / 2; }, 100, (i) => (i === 0 ? { grab: true } : { mx: i < 60 ? -1 : 0.4, mz: i < 60 ? 0 : 1 }));
  (me.tow = null), (me.stats.str = 10);
  for (const k of ["rail", "gate", "dike", "lamp", "scare", "pave"]) await act(`${k} 칸에 놓기`, 0, () => { reset(17, 24); for (const o of w.tiles) o.gone = 1e9; (w.floors = {}); g.bag.slots[5] = k, g.bag.pick(5); }, 50, (i) => ({ wield: null, item: k, deed: i === 0 ? "lay" : null, at: [17.5, 22.5] }));
  g.bag.pick(0);
  for (const k of ["torch", "pail", "crate"]) await act(`${k} 놓기`, 0, () => reset(17, 24), 50, (i) => ({ item: k, deed: i === 0 ? "place" : null, at: [17, 23.1] }));
  for (const r of g.shop.recipes) await act(`만들기 ${r.make}`, 0, () => { reset(17, 24); for (const o of w.bodies.filter((q) => q.made)) w.lose(o, "harvest"); w.build("bench", 18.2, 24), w.build("saw", 17, 22.8), (w.build("campfire", 15.7, 24).state.burn = 200); }, 100, once({ craft: { make: r.make, count: 1 } }));
  // 아무렇게나: 도구와 물건을 바꿔 가며 치고 뛰고 구르고 줍는다. 섞이는 순서에서만 생기는 어긋남을 찾는다
  let r = +(only.match(/아무렇게나(\d+)/)?.[1] ?? 7);
  const dice = (n) => ((r = (r * 48271) % 2147483647), r % n), KIT = ["sword", "axe", "pick", "sickle", "hoe", "can", "torch", "pail", "crate", "apple", "seedCarrot", "plank"];
  // 무기가 아닌 것을 들었을 때 왼쪽 클릭은 휘두르기가 아니다
  const SWING = { sword: 1, axe: 1, pick: 1, sickle: 1, hoe: 1 };
  for (let round = 0; round < 12; round++) {
    let now = {}, till = 0;
    await act(`아무렇게나 ${round + 1}`, null, () => { reset(round % 2 ? 25.4 : 17, round % 2 ? 19 : 24); }, 240, (i) => {
      me.stamina = me.health = 100;
      if (i >= till) {
        till = i + 8 + dice(26);
        const what = dice(12), aim = dice(628) / 100, go = dice(3) ? { mx: dice(3) - 1, mz: dice(3) - 1, run: !!dice(2) } : {};
        if (what < 4) (g.bag.slots[5] = KIT[dice(KIT.length)]), g.bag.pick(5);
        run.log = (run.log ?? "") + `${i}:${g.bag.now}/${what} `;
        now = { ...go, aim, use: (what === 4 || what === 5) && g.bag.now in SWING, jump: what === 6, roll: what === 7, shove: what === 8, grab: what === 9, skill: what === 10 ? dice(3) : -1, deed: what === 11 ? ["lift", "harvest", "chop", "clear", "cook", "stoke", "wash"][dice(7)] : null };
        const w0 = { sword: 0, axe: 1, pick: 2, sickle: 3, hoe: 4 }[g.bag.now];
        return { ...now, wield: w0 ?? null, item: w0 === undefined ? g.bag.now : null };
      }
      const w0 = { sword: 0, axe: 1, pick: 2, sickle: 3, hoe: 4 }[g.bag.now];
      return { mx: now.mx, mz: now.mz, run: now.run, aim: now.aim, wield: w0 ?? null, item: w0 === undefined ? g.bag.now : null };
    });
    if (rows.at(-1)?.name.startsWith("아무")) rows.at(-1).log = run.log;
  }
  return rows;
}, [only, { look: process.env.LOOK && +process.env.LOOK, size: process.env.SIZE && +process.env.SIZE, build: process.env.BUILD && +process.env.BUILD, pose: process.env.POSE, dice: process.env.DICE && +process.env.DICE }]);
await b.close();
/** 칸(1/16) 단위. 이만큼까지는 옷이 접히거나 스치는 정도로 본다. */
// 땅에 박거나 스치는 것이 맞는 동작
const DIG = { "레이피어: 뛰어 치기": 12.5, "레이피어: 뛰어 두 번 치기": 12.5, "단검: 뛰어 두 번 치기": 3, "긴 봉: 휘두르기 이어서": 5, "staff: 스킬 trip": 2.5, "mace: 스킬 quake": 6, "큰 도끼: 휘두르기 이어서": 7, "철퇴: 휘두르기 이어서": 5, "greataxe: 스킬 leap": 8, "greataxe: 스킬 crush": 8, "mace: 스킬 leap": 6, "mace: 스킬 crush": 6, "axe: 스킬 leap": 6, "axe: 스킬 crush": 6, "곡괭이: 구르기": 2.5, "검: 뛰어 두 번 치기": 10, "도끼: 휘두르기 이어서": 5, "괭이: 밭 갈기": 5, "수확 감자": 5, "수확 얌": 5, "수확 카사바": 5, "곡괭이: 밭 없애기": 5 };
const LIMIT = 1.2, all = process.argv.includes("all");
let bad = 0;
// (아무렇게나 섞을 때는 도구 끝이 두어 장 땅을 스치기도 한다)
// 물건을 막 꺼내거나 구르기에 들어서며 팔이 옮겨 가는 몇 장은 스친 것으로 본다. 도구에는 봐주지 않는다
const brief = (k, d, n) => (n <= 2 && d < 1.8) || (k === "땅" && n <= 4 && d < 2.6) || (k.includes(" ") && !k.startsWith("오른") && n <= 9 && d < 3.6);
/** 앞뒤 장보다 훌쩍 크게 옮겨 간 때 (빠르게 휘두르는 것은 앞뒤도 함께 크다). */
// 몸이 크면 같은 동작에도 손이 그만큼 멀리 간다
const WIDE = Math.max(1, +(process.env.SIZE ?? 1) * +(process.env.BUILD ?? 1));
const snap = (trace) => { for (const q of trace ?? []) for (let i = 1; i < q.length - 1; i++) if (q[i] > 0.55 * WIDE || (q[i] > 0.45 * WIDE && q[i] > 2.4 * Math.max(q[i - 1], q[i + 1]))) return i; return 0; };
// 맨손은 옷자락을 스친다
const over = (k, name) => (k === "땅" && DIG[name]) || (k.startsWith("손") || k === "왼팔" ? 1.3 : LIMIT);
for (const r of rows) {
  const hits = Object.entries(r.hits).map(([k, h]) => [k, h.deep * 16, h.n, h.at, h.z * 16]).filter(([k, d, n]) => all || (d > over(k, r.name) && !brief(k, d, n))), at = snap(r.trace), leap = at > 0;
  if (hits.length || leap) bad += hits.some(([k, d, n]) => d > over(k, r.name) && !brief(k, d, n)) || leap;
  if (process.env.TRACE && r.log) console.log(r.log);
  if (process.env.TRACE && r.trace) console.log(r.name, r.trace.map((q, i) => "RL"[i] + " " + q.join(" ")).join("\n"));
  if (hits.length || leap || all) console.log(r.name.padEnd(18), `[${r.acts}]`, hits.map(([k, d, n, at, z]) => `${k} ${d.toFixed(1)}칸(${n}장, ${at}째, z${z.toFixed(0)})`).join(", "), leap || all ? `손 ${r.jump.toFixed(2)}/장${leap ? ` 튐(${at}째)` : ""}` : "");
}
console.log(`${rows.length}가지를 쟀다. 기준을 넘은 것 ${bad}가지, 오류 ${broke}`);
process.exit(bad || broke ? 1 : 0);
