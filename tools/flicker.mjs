// 깜빡임을 잰다 (먼저 빌드한다). 0이 아니면 겹친 면이나 그림자를 고친다.
//  겹침: 카메라의 가까운 면만 바꿔 두 번 그린다. 화면 속 자리는 그대로인데 보이는 면이 바뀐 픽셀 = 같은 깊이에서 다투는 면
//  떨림: 1/60초씩 세 장을 그려, 바뀌었다가 곧바로 되돌아온 픽셀을 센다 (그림자나 무늬의 지글거림)
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = process.env.PORT ?? "4190";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", PORT, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const only = process.argv.slice(2), jobs = ["preset", "top", "hair", "scene", "wear", "extra", "hat", "new", "face", "held", "more", "lock", "kin", "dice"].filter((j) => !only.length || only.includes(j));
const out = await Promise.all(jobs.map(async (job) => {
  const p = await b.newPage({ viewport: { width: 360, height: 360 } });
  p.on("pageerror", (e) => console.log("오류", e.message));
  await p.goto(`http://localhost:${PORT}/?bare`, { timeout: 90000 });
  await p.evaluate(() => window.__view.ready);
  return p.evaluate(async ([job, seed]) => {
    const v = window.__view, gl = v.renderer.getContext(), cam = v.camera, scene = v.scene ?? v.farm.group.parent;
    v.hold(true);
    v.renderer.setPixelRatio(1);
    const W = 360, grab = () => {
      v.renderer.render(scene, cam);
      const d = new Uint8Array(W * W * 4);
      gl.readPixels(0, 0, W, W, gl.RGBA, gl.UNSIGNED_BYTE, d);
      return d;
    };
    const far = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    v.slimes[1].play("idle");
    for (let k = 0; k < 20; k++) v.slimes[1].update(0.05);
    const near0 = cam.near, res = [];
    const fight = () => {
      v.renderer.shadowMap.autoUpdate = false;
      cam.near = near0; cam.updateProjectionMatrix();
      // 그림자를 멈춘 첫 장은 뼈대가 한 박자 늦으므로 버린다
      grab();
      const a = grab();
      let worst = 0;
      for (const k of [0.83, 0.61]) {
        cam.near = near0 * k; cam.updateProjectionMatrix();
        const c = grab();
        let n = 0;
        const at = [];
        for (let i = 0; i < a.length; i += 4) if (far(a, c, i) > 24) n++, at.push([(i / 4) % W, W - 1 - Math.floor(i / 4 / W)]);
        if (n > (window.__top?.n ?? 0)) window.__top = { n, at, url: (grab(), v.renderer.domElement.toDataURL()) };
        worst = Math.max(worst, n);
      }
      cam.near = near0; cam.updateProjectionMatrix();
      v.renderer.shadowMap.autoUpdate = true;
      return worst;
    };
    const shake = () => {
      const f = [];
      for (let k = 0; k < 3; k++) { for (const a of [v.hero, ...v.friends, ...v.slimes]) if (a.group.visible) a.update(1 / 60); f.push(grab()); }
      let n = 0;
      for (let i = 0; i < f[0].length; i += 4) if (far(f[0], f[1], i) > 60 && far(f[1], f[2], i) > 60 && far(f[0], f[2], i) < 20) n++;
      return n;
    };
    const L = v.PRESETS.map((q) => q.look), looks = [];
    const mix = (i, o) => { const l = structuredClone(L[i]); Object.assign(l.parts, o); return l; };
    if (job === "preset") L.slice(0, 20).forEach((l, i) => looks.push([`예시${i + 1}`, l]));
    if (job === "top") for (const t of ["ranger", "robe", "sailor"]) for (const w of ["shorts", "skirt", "pants"]) looks.push([`${t}+${w}`, mix(looks.length % 2, { top: "top-" + t, bottom: "bottom-" + w, shoes: looks.length % 2 ? "shoes-boots" : "shoes-leather" })]);
    if (job === "hair") for (const h of ["short", "bob", "twin", "long"]) for (const q of ["", "hat-witch", "hat-cat"]) looks.push([`${h}+${q || "없음"}`, mix(0, { hair: "hair-" + h, bang: "bang-" + h, hat: q, held: looks.length % 2 ? "held-hoe" : "held-sword" })]);
    // 나중에 더한 것: 윗옷마다 아래옷과 신발을 돌아가며, 장신구와 모자는 어울려 겹칠 만한 것과 함께
    const T = ["plate", "coat", "bodice", "gambeson", "smith", "traveler"], B = ["long", "breeches", "baggy", "plate"], S = ["tall", "sandals", "fur"], pick = (l, i) => l[i % l.length];
    if (job === "wear") T.forEach((t, i) => looks.push([`${t}+${pick(B, i)}`, mix(0, { top: "top-" + t, bottom: "bottom-" + pick(B, i), shoes: "shoes-" + pick(S, i) })], [`${t}+${pick(B, i + 2)}`, mix(1, { hat: "", top: "top-" + t, bottom: "bottom-" + pick(B, i + 2), shoes: "shoes-" + pick(S, i + 1) })]));
    if (job === "extra") ["extra-scarf", "extra-cape", "extra-pack", "deco-glasses", "deco-patch", "beard-full", "ear-ring", "extra-mantle", "extra-fur", "extra-necklace", "extra-quiver", "extra-shield"].forEach((e, i) => looks.push([`${e}+${pick(T, i)}`, mix(0, { [e.split("-")[0]]: e, top: "top-" + pick(T, i) })]));
    if (job === "extra") ["cape", "scarf", "pack"].forEach((e) => looks.push([`${e}+tunic`, mix(0, { extra: "extra-" + e })], [`${e}+long`, mix(0, { extra: "extra-" + e, hair: "hair-wave", top: "top-ranger" })]));
    if (job === "new") [["vest", "tights", "pointed"], ["leather", "layer", "socks"], ["priest", "patched", "cuffed"], ["shirt", "layer", "tall"], ["dress", "skirt", "pointed"], ["dress", "long", "socks"], ["knit", "tights", "cuffed"], ["leather", "plate", "greaves"], ["priest", "baggy", "fur"]].forEach(([t, u, h], i) => looks.push([`${t}+${u}+${h}`, mix(i % 2, { hat: "", top: "top-" + t, bottom: "bottom-" + u, shoes: "shoes-" + h })]));
    if (job === "new") [["low", "blunt"], ["side", "curtain"], ["half", "veil"], ["braids", "thin"], ["crown", "back"], ["mohawk", "lock"], ["shaved", ""], ["bald", ""], ["wolf", "choppy"], ["ringlet", "point"], ["puff", "curly"]].forEach(([h, k]) => looks.push([`${h}+${k}`, mix(0, { hair: "hair-" + h, bang: k && "bang-" + k })]));
    // 54판에 더한 것: 새 뒷머리마다 앞머리, 옆머리, 머리 장식을 돌아가며 얹고, 성별도 번갈아 본다
    if (job === "lock") { const of = (slot) => v.SLOTS.find((q) => q.slot === slot).items.map(([k]) => k).filter(Boolean), A = of("hair").slice(-14), C = of("bang").slice(-8), K = of("lock"), P = of("pin"); for (let i = 0; i < 20; i++) looks.push([`${pick(A, i)}+${pick(P, i)}`, Object.assign(mix(i % 2 ? 0 : 6, { hair: pick(A, i), bang: pick(C, i * 3), lock: pick(K, i * 5 + (i >> 3)), pin: pick(P, i), held: "" }), { sex: i % 3 ? (i % 3 > 1 ? "m" : "f") : "" })]); }
    // 종족: 예시 여덟과, 뿔과 꼬리와 무늬를 머리와 등의 것과 엇갈려
    if (job === "kin") {
      L.slice(20).forEach((l, i) => looks.push([`종족${i + 1}`, l]));
      const of = (slot) => v.SLOTS.find((q) => q.slot === slot).items.map(([k]) => k).filter(Boolean), H = of("horn"), W = of("tail"), G = of("sign"), K = ["extra-cape", "", "extra-pack", "extra-torn"], A = of("hair"), B = ["bottom-long", "bottom-pants", "bottom-skirt"];
      for (let i = 0; i < 12; i++) looks.push([`뿔꼬리${i + 1}`, mix(i % 2, { horn: pick(H, i), tail: pick(W, i), sign: pick(G, i), back: pick(K, i), hair: pick(A, i * 5 + 1), bottom: pick(B, i), ear: i % 3 ? "" : "ear-gnome", hat: "" })]);
    }
    if (job === "face") for (let i = 0; i < 13; i++) looks.push([`얼굴${i}`, mix(0, Object.assign({ bang: "bang-back" }, ...["face", "brow", "mouth", "mark", "beard", "ear", "deco"].map((k) => { const l = v.SLOTS.find((q) => q.slot === k).items; return { [k]: l[(i + 1) % l.length][0] }; })))]);
    if (job === "hat") ["hood", "helm", "feather", "scarf", "horns", "flowers", "circlet"].forEach((h, i) => looks.push([`${h}+${pick(["curly", "pony", "spiky", "braid"], i)}`, mix(0, { hat: "hat-" + h, hair: "hair-" + pick(["curly", "pony", "spiky", "braid"], i) })])), ["pony", "braid", "wave", "curly", "spiky", "bun", "crop", "part"].forEach((h) => looks.push([h, mix(0, { hair: "hair-" + h, bang: "bang-" + h })])), ["hood", "helm", "witch", "beret"].forEach((h, i) => looks.push([`${h}+${pick(["puff", "twin", "bald", "ringlet"], i)}`, mix(0, { hat: "hat-" + h, hair: "hair-" + pick(["puff", "twin", "bald", "ringlet"], i) })])), ["beret", "tricorn", "crown", "rabbit", "elf", "band"].forEach((h, i) => looks.push([`${h}+${pick(["wolf", "half", "crown", "ringlet"], i)}`, mix(0, { hat: "hat-" + h, hair: "hair-" + pick(["wolf", "half", "crown", "ringlet"], i) })]));
    if (job === "held") for (const h of ["sword", "axe", "pick", "sickle", "hoe", "greataxe", "mace", "dagger", "rapier", "staff", "bow", "wand", "oak", "seal", "harp", "orb", "tome"]) looks.push([`손-${h}`, mix(0, { held: "held-" + h })]);
    // 방패는 외형의 칸이 아니라서 꼬리 자리에 넣어 입힌다
    if (job === "held") for (const n of [0, 1]) looks.push([`방패${n}`, mix(n, { held: "held-sword", tail: "off-shield" })]);
    // 30판 뒤에 더한 것: 손, 허리, 등, 목을 서로 다르게 걸친다
    if (job === "more") {
      const of = (slot) => v.SLOTS.find((q) => q.slot === slot).items.map(([k]) => k).filter(Boolean), W = of("waist"), H = of("hand"), E = of("extra"), K = of("back"), T2 = of("top"), B2 = of("bottom"), S2 = of("shoes"), A = of("hair"), C = of("bang");
      for (let i = 0; i < 24; i++) looks.push([`섞음${i}`, mix(i % 2, { waist: pick(W, i), hand: pick(H, i * 3 + (i >> 3)), extra: pick(E, i * 5 + 1), back: pick(K, i * 3), top: pick(T2, i * 7 + 17), bottom: pick(B2, i * 4 + 3), shoes: pick(S2, i * 5 + 2), hair: pick(A, i * 7 + 3), bang: pick(C, i * 3 + 20), hat: "" })]);
    }
    // 모두 아무렇게나 (SEED=씨앗)
    if (job === "dice") {
      let r = seed * 7919; const any = (l) => l[Math.floor(((r = (r * 48271) % 2147483647) / 2147483647) * l.length)];
      for (let i = 0; i < 24; i++) looks.push([`아무렇게나${seed}-${i}`, mix(0, Object.fromEntries(v.SLOTS.map((q) => [q.slot, q.slot === "hat" ? "" : any(q.items)[0]])))]);
    }
    const many = job === "scene";
    for (const [name, l] of looks) {
      await v.wear(l);
      // 새로 입히면 앞 자세에서 0.1초 동안 이어진다. 다 옮겨 간 뒤에 잰다
      for (let k = 0; k < 10; k++) v.hero.update(1 / 60);
      v.look("hero");
      let a = 0, s = 0;
      for (const turn of [0.3, 2.6]) for (const [clip, t] of [["idle", 0.4], ["walk", 0.2], ["run", 0.3]]) {
        v.hero.group.rotation.y = turn;
        for (const [n, x] of v.hero.actions) n === clip ? (x.reset().play(), x.stopFading().setEffectiveWeight(1), (x.time = t)) : x.stop();
        v.hero.now = clip;
        v.hero.update(0);
        a += fight();
        // 뛰는 동안은 무늬가 정말로 지나가므로, 떨림은 서 있을 때만 잰다
        if (clip === "idle") s += shake();
      }
      res.push([name, a, s]);
    }
    if (many) for (const [name, view, dist, dy] of [["농장 멀리", "farm", 1, 0], ["농장 가까이", "farm", 0.5, 0], ["슬라임", "slime", 1, 0], ["집", "farm", 0.5, 1]]) {
      v.look(view);
      if (dy) v.orbit.target.set(8, 1.5, 8);
      const base = cam.position.clone().sub(v.orbit.target);
      let a = 0, s = 0;
      for (const r of [-0.5, 0, 0.5]) {
        cam.position.copy(base).multiplyScalar(dist).applyAxisAngle(cam.up, r).add(v.orbit.target);
        cam.lookAt(v.orbit.target);
        a += fight(); s += shake();
      }
      res.push([name, a, s]);
    }
    // 생물: 종마다 동작을 하나씩 돌려 본다
    if (many) for (const kind of ["goat", "goat-1", "sheep", "sheep-1", "sheep-2", "chicken", "chicken-1", "chicken-2", "gorani", "boar", "bear", "crow"]) {
      const o = v.slimes[1];
      await o.wear([kind]);
      v.look("slime");
      let a = 0, s = 0;
      for (const clip of ["idle", "graze", "walk", "run", "down", "warn", "maul", "dip", "gore", "windup", "swipe", "brace", "roar", "crouch", "pounce", "dizzy", "stare", "shake", "fly", "glide"]) {
        if (!o.actions.has(clip)) continue;
        o.play(clip, 1, 0);
        for (let k = 0; k < 7; k++) o.update(0.05);
        a = Math.max(a, fight());
        if (clip === "idle") s += shake();
      }
      res.push([kind, a, s]);
    }
    return { res, top: window.__top, looks: job === "dice" ? looks : 0 };
  }, [job, +(process.env.SEED ?? 7)]);
}));
mkdirSync("records/flicker", { recursive: true });
out.forEach((o, i) => o.top && (writeFileSync(`records/flicker/${jobs[i]}.png`, Buffer.from(o.top.url.split(",")[1], "base64")), writeFileSync(`records/flicker/${jobs[i]}.json`, JSON.stringify(o.top.at))));
await b.close();
let bad = 0;
for (const [n, a, s] of out.flatMap((o) => o.res)) (bad += a), console.log(n.padEnd(16), "겹침", String(a).padStart(6), " 떨림", String(s).padStart(6));
jobs.includes("dice") && writeFileSync(`records/flicker/dice-${process.env.SEED ?? 7}.json`, JSON.stringify(out[jobs.indexOf("dice")].looks));
console.log("합계 겹침", bad, "떨림", out.flatMap((o) => o.res).reduce((q, r) => q + r[2], 0));
process.exit(0);
