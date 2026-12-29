// 코드로 적은 모델(src/art/model/*.ts)을 Blockbench에 넣어 .bbmodel과 .gltf로 뽑는다.
//   npm run model            모든 모델
//   npm run model -- hair    이름에 hair가 들어간 것만
// Blockbench는 웹 버전을 소스에서 빌드해 화면 없는 브라우저로 연다 (.cache/blockbench, 처음 한 번만 받는다).
// 결과: src/art/model/out/<이름>.bbmodel (Blockbench에서 열어 고칠 수 있다), <이름>.gltf (게임이 읽는다),
//       records/model/<이름>-*.png (Blockbench 화면).
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import type { BoxDef, ModelDef, RGBA } from "../src/art/model/types";
import { FIELD, MODELS } from "../src/art/model/index";
import { pack as shrink } from "./pack";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BB_DIR = process.env.BLOCKBENCH_DIR ?? join(ROOT, ".cache/blockbench");
const BB_TAG = "v5.2.4";
/** 내보낼 때의 축척: Blockbench 16단위가 게임의 한 칸. */
const EXPORT_SCALE = 16;

function ensureBlockbench(): void {
  if (existsSync(join(BB_DIR, "dist/bundle.js"))) return;
  console.log("Blockbench를 받아 빌드한다…");
  mkdirSync(dirname(BB_DIR), { recursive: true });
  if (!existsSync(join(BB_DIR, "package.json"))) execSync(`git clone --depth 1 --branch ${BB_TAG} https://github.com/JannisX11/blockbench.git "${BB_DIR}"`, { stdio: "inherit" });
  execSync("npm ci --no-audit --no-fund", { cwd: BB_DIR, stdio: "inherit", env: { ...process.env, ELECTRON_SKIP_BINARY_DOWNLOAD: "1" } });
  execSync("node ./build.js --target=web", { cwd: BB_DIR, stdio: "inherit" });
}

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".webmanifest": "application/json" };
function serve(root: string): Promise<{ url: string; close: () => void }> {
  const server = http.createServer((q, s) => {
    let p = normalize(decodeURIComponent((q.url ?? "/").split("?")[0]));
    if (p.endsWith("/")) p += "index.html";
    const f = join(root, p);
    if (!f.startsWith(root)) return void s.writeHead(403).end();
    let body: Buffer;
    try {
      body = readFileSync(f);
    } catch {
      return void s.writeHead(404).end();
    }
    s.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" }).end(body);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, close: () => server.close() })));
}

// ---- PNG (패키지 없이)
const CRC = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC[n] = c;
}
function png(w: number, h: number, data: Uint8Array): Buffer {
  const chunk = (type: string, d: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), d]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    let c = -1;
    for (let i = 0; i < body.length; i++) c = CRC[(c ^ body[i]) & 255] ^ (c >>> 8);
    len.writeUInt32BE(d.length);
    crc.writeUInt32BE((c ^ -1) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ---- 텍스처 자리 잡기: 블록의 면마다 네모 하나. 둘레에 여백을 두고 같은 색으로 번지게 한다.
const FACES = ["north", "south", "east", "west", "up", "down"] as const;
type Face = (typeof FACES)[number];
interface Rect { x: number; y: number; w: number; h: number }
function faceSize(b: BoxDef, f: Face, density: number): [number, number] {
  const s = [0, 1, 2].map((i) => Math.max(1, Math.round((b.to[i] - b.from[i]) * density)));
  return f === "north" || f === "south" ? [s[0], s[1]] : f === "east" || f === "west" ? [s[2], s[1]] : [s[0], s[2]];
}
/** 둘레 여백 2픽셀을 더해 4의 배수로 올린다. 그래야 그림을 4분의 1까지 줄여도 이웃 면의 색이 섞이지 않는다. */
const cell = (n: number) => Math.ceil((n + 4) / 4) * 4;
function pack(def: ModelDef): { size: number; rects: Map<string, Rect> } {
  const items = def.boxes.flatMap((b) => FACES.map((f) => ({ key: `${b.name}/${f}`, w: faceSize(b, f, def.density ?? 1)[0], h: faceSize(b, f, def.density ?? 1)[1] })));
  items.sort((a, b) => b.h - a.h || b.w - a.w);
  for (let size = 32; size <= 2048; size *= 2) {
    const rects = new Map<string, Rect>();
    let x = 0, y = 0, shelf = 0, ok = true;
    for (const it of items) {
      const W = cell(it.w), H = cell(it.h);
      if (x + W > size) (x = 0), (y += shelf), (shelf = 0);
      if (W > size || y + H > size) {
        ok = false;
        break;
      }
      rects.set(it.key, { x: x + 2, y: y + 2, w: it.w, h: it.h });
      x += W;
      shelf = Math.max(shelf, H);
    }
    if (ok) return { size, rects };
  }
  throw new Error("텍스처가 너무 크다");
}

interface CubeGeo { name: string; pos: number[]; uv: number[]; origin: number[] }
/** 블록의 회전(도, X → Y → Z 순서)을 벡터에 건다. */
function turn(v: number[], rot: number[]): number[] {
  let [x, y, z] = v;
  const r = rot.map((d) => (d * Math.PI) / 180);
  [y, z] = [y * Math.cos(r[0]) - z * Math.sin(r[0]), y * Math.sin(r[0]) + z * Math.cos(r[0])];
  [x, z] = [x * Math.cos(r[1]) + z * Math.sin(r[1]), -x * Math.sin(r[1]) + z * Math.cos(r[1])];
  [x, y] = [x * Math.cos(r[2]) - y * Math.sin(r[2]), x * Math.sin(r[2]) + y * Math.cos(r[2])];
  return [x, y, z];
}
/** Blockbench가 만든 면의 꼭짓점(자리와 UV)을 읽어, 텍스처 픽셀마다 모델 공간의 자리를 구해 칠한다. */
function paintTexture(def: ModelDef, size: number, rects: Map<string, Rect>, geos: CubeGeo[]): Uint8Array {
  const img = new Uint8Array(size * size * 4);
  const put = (x: number, y: number, c: RGBA) => img.set([c[0], c[1], c[2], c[3]].map((v) => Math.max(0, Math.min(255, Math.round(v)))), (y * size + x) * 4);
  for (const g of geos) {
    const box = def.boxes.find((b) => b.name === g.name)!, lo = box.grow?.lo ?? [0, 0, 0], hi = box.grow?.hi ?? [0, 0, 0];
    for (let q = 0; q < 6; q++) {
      const v = [0, 1, 2, 3].map((i) => ({ p: [0, 1, 2].map((k) => g.pos[(q * 4 + i) * 3 + k] + g.origin[k]), u: g.uv[(q * 4 + i) * 2] * size, w: (1 - g.uv[(q * 4 + i) * 2 + 1]) * size }));
      const cu = (v[0].u + v[1].u + v[2].u + v[3].u) / 4, cw = (v[0].w + v[1].w + v[2].w + v[3].w) / 4;
      const face = FACES.find((f) => {
        const r = rects.get(`${box.name}/${f}`)!;
        return cu > r.x && cu < r.x + r.w && cw > r.y && cw < r.y + r.h;
      });
      if (!face) throw new Error(`${box.name}: 면의 UV가 자리표와 맞지 않는다`);
      const r = rects.get(`${box.name}/${face}`)!;
      // 네모의 세 꼭짓점: (u 최소, v 최소), (u 최대, v 최소), (u 최소, v 최대)
      const near = (uu: number, ww: number) => v.reduce((a, b) => (Math.hypot(b.u - uu, b.w - ww) < Math.hypot(a.u - uu, a.w - ww) ? b : a));
      const A = near(r.x, r.y), B = near(r.x + r.w, r.y), C = near(r.x, r.y + r.h);
      // 면의 방향: 네 꼭짓점에서 값이 같은 축
      const axis = [0, 1, 2].find((k) => v.every((q2) => Math.abs(q2.p[k] - v[0].p[k]) < 1e-6))!;
      const mid = (box.from[axis] + box.to[axis]) / 2, n = [0, 0, 0];
      n[axis] = v[0].p[axis] > mid ? 1 : -1;
      for (let j = 0; j < r.h; j++)
        for (let i = 0; i < r.w; i++) {
          const s = (i + 0.5) / r.w, t = (j + 0.5) / r.h;
          const p = [0, 1, 2].map((k) => {
            const raw = A.p[k] + (B.p[k] - A.p[k]) * s + (C.p[k] - A.p[k]) * t, size3 = box.to[k] - box.from[k];
            // 밀어낸 만큼을 되돌려 블록 본래의 자리로
            return box.from[k] + ((raw - (box.from[k] - lo[k])) * size3) / (size3 + lo[k] + hi[k]);
          });
          const f3 = [0, 1, 2].map((k) => (p[k] - box.from[k]) / (box.to[k] - box.from[k]));
          // 돌아간 블록이면 돌린 뒤의 자리와 방향을 넘긴다
          const w = box.rot ? turn(p.map((c, k) => c - g.origin[k]), box.rot).map((c, k) => c + g.origin[k]) : p, m = box.rot ? turn(n, box.rot) : n;
          put(r.x + i, r.y + j, box.paint({ x: w[0], y: w[1], z: w[2], nx: m[0], ny: m[1], nz: m[2], fx: f3[0], fy: f3[1], fz: f3[2], box }));
        }
      // 여백: 가장자리 픽셀을 밖으로 번지게 해서 이웃 면의 색이 새어 들지 않게 한다
      const get = (x: number, y: number) => Array.from(img.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)) as RGBA;
      for (let y = r.y - 2; y < r.y - 2 + cell(r.h); y++)
        for (let x = r.x - 2; x < r.x - 2 + cell(r.w); x++) {
          const cx = Math.max(r.x, Math.min(r.x + r.w - 1, x)), cy = Math.max(r.y, Math.min(r.y + r.h - 1, y));
          if (cx !== x || cy !== y) put(x, y, get(cx, cy));
        }
    }
  }
  return img;
}

async function build(def: ModelDef, page: any, outDir: string, shotDir: string): Promise<void> {
  const { size, rects } = pack(def);
  // 1) 뼈와 블록을 만든다
  const geos: CubeGeo[] = await page.evaluate(
    ({ name, bones, boxes, size }: any) => {
      const w = window as any;
      w.newProject(w.Formats.free);
      w.Project.name = name;
      w.Project.texture_width = w.Project.texture_height = size;
      const groups: Record<string, any> = {};
      for (const b of bones) groups[b.name] = new w.Group({ name: b.name, origin: b.pivot, rotation: b.rot ?? [0, 0, 0] }).addTo(b.parent ? groups[b.parent] : undefined).init();
      const cubes = boxes.map((b: any) => new w.Cube({ name: b.name, from: b.from, to: b.to, rotation: b.rot ?? [0, 0, 0], origin: b.pivot ?? groups[b.bone].origin.slice(), box_uv: false, autouv: 0, faces: b.faces }).addTo(groups[b.bone]).init());
      w.__groups = groups;
      w.Canvas.updateAll();
      return cubes.map((c: any) => ({ name: c.name, pos: Array.from(c.mesh.geometry.attributes.position.array), uv: Array.from(c.mesh.geometry.attributes.uv.array), origin: c.origin.slice() }));
    },
    {
      name: def.name,
      bones: def.bones,
      size,
      boxes: def.boxes.map((b) => ({ name: b.name, bone: b.bone, from: b.from.map((v, k) => v - (b.grow?.lo[k] ?? 0)), to: b.to.map((v, k) => v + (b.grow?.hi[k] ?? 0)), rot: b.rot, pivot: b.pivot ?? (b.rot ? [0, 1, 2].map((k) => (b.from[k] + b.to[k]) / 2) : undefined), faces: Object.fromEntries(FACES.map((f) => [f, { uv: ((r) => [r.x, r.y, r.x + r.w, r.y + r.h])(rects.get(`${b.name}/${f}`)!) }])) })),
    },
  );
  // 2) 텍스처를 칠해 입히고, 동작을 넣는다
  const tex = png(size, size, paintTexture(def, size, rects, geos));
  if (!FIELD.has(def.name)) writeFileSync(join(shotDir, `${def.name}-texture.png`), tex);
  await page.evaluate(
    async ({ name, url, anims }: any) => {
      const w = window as any;
      const t = new w.Texture({ name }).fromDataURL(url).add(false);
      for (let i = 0; i < 60 && !(t.img?.complete && t.img.naturalWidth); i++) await new Promise((ok) => setTimeout(ok, 10));
      for (const c of w.Cube.all) for (const f in c.faces) c.faces[f].texture = t.uuid;
      w.Canvas.updateAll();
      for (const a of anims) {
        const anim = new w.Animation({ name: a.name, loop: a.loop, length: a.length, snapping: 24 }).add(false);
        for (const bone in a.tracks) {
          const an = anim.getBoneAnimator(w.__groups[bone]);
          for (const [channel, key] of [["rotation", "rot"], ["position", "pos"], ["scale", "scale"]])
            for (const k of a.tracks[bone][key] ?? []) an.addKeyframe({ channel, time: k[0], data_points: [{ x: k[1], y: k[2], z: k[3] }], interpolation: "catmullrom" });
        }
      }
    },
    { name: def.name, url: "data:image/png;base64," + tex.toString("base64"), anims: def.anims },
  );
  // 3) Blockbench 화면을 찍는다: 기본 자세를 네 방향에서, 그리고 동작마다 몇 장
  // 모델의 크기에 맞춰 거리를 잡는다
  const lo = [0, 1, 2].map((k) => Math.min(...def.boxes.map((b) => b.from[k]))), hi = [0, 1, 2].map((k) => Math.max(...def.boxes.map((b) => b.to[k])));
  const span = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), midY = (Math.max(0, lo[1]) + hi[1]) / 2;
  const view = (ax: number, ay: number, dist = span * 3.6, ty = midY) =>
    page.evaluate(
      ([ax, ay, dist, ty]: number[]) => {
        const p = (window as any).Preview.selected, c = Math.cos(ay), cam = p.camPers;
        // 멀리서 좁은 화각으로 보아 원근 왜곡을 줄인다
        cam.fov = 22;
        cam.updateProjectionMatrix();
        cam.position.set(Math.sin(ax) * c * dist, ty + Math.sin(ay) * dist, -Math.cos(ax) * c * dist);
        p.controls.target.set(0, ty, 0);
        p.controls.update?.();
        cam.lookAt(0, ty, 0);
        p.render?.();
      },
      [ax, ay, dist, ty],
    );
  if (process.env.MODEL_SHOT) {
  const canvas = page.locator("#preview canvas").first();
  const snap = async (file: string) => {
    await page.waitForTimeout(250);
    await canvas.screenshot({ path: join(shotDir, file) });
  };
  for (const [tag, ax, ay] of [["front", 0.45, 0.35], ["side", 1.45, 0.25], ["back", 2.7, 0.35], ["game", 0, 0.58]] as const) {
    await view(ax, ay);
    await snap(`${def.name}-${tag}.png`);
  }
  await page.screenshot({ path: join(shotDir, `${def.name}-blockbench.png`) });
  if (def.anims.length) await page.evaluate(() => (window as any).Modes.options.animate.select());
  for (const a of def.anims) {
    for (const k of [0.25, 0.75]) {
      await page.evaluate(
        ([name, time]: [string, number]) => {
          const w = window as any;
          w.Animation.all.find((x: any) => x.name === name).select();
          w.Timeline.setTime(time);
          w.Animator.preview();
        },
        [a.name, a.length * k] as [string, number],
      );
      await view(0.6, 0.4);
      await snap(`${def.name}-anim-${a.name}-${k * 100}.png`);
    }
  }
  if (def.anims.length) await page.evaluate(() => (window as any).Modes.options.edit.select());
  }
  // 4) 내보낸다
  const out = await page.evaluate(async (scale: number) => {
    const w = window as any;
    return { gltf: await w.Codecs.gltf.compile({ encoding: "ascii", scale, embed_textures: true, armature: false, animations: true }), bb: w.Codecs.project.compile() };
  }, EXPORT_SCALE);
  const crop = FIELD.has(def.name), dir = crop ? join(outDir, "crops") : outDir;
  if (crop) writeFileSync(join(dir, `${def.name}.json`), shrink(out.gltf, def.name));
  else writeFileSync(join(dir, `${def.name}.gltf`), out.gltf);
  writeFileSync(join(dir, `${def.name}.bbmodel`), out.bb);
  await page.evaluate(() => (window as any).Project?.close(true));
  console.log(`${def.name}: 블록 ${def.boxes.length}개, 텍스처 ${size}x${size}, gltf ${(out.gltf.length / 1024).toFixed(0)} KB`);
}

const only = process.argv[2];
ensureBlockbench();
const { chromium } = createRequire(import.meta.url)("playwright");
const site = await serve(BB_DIR);
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const outDir = join(ROOT, "src/art/model/out"), shotDir = join(ROOT, "records/model");
  mkdirSync(shotDir, { recursive: true });
  mkdirSync(join(outDir, "crops"), { recursive: true });
  const todo = Object.entries(MODELS).filter(([name]) => !only || new RegExp(only).test(name));
  // Blockbench를 넷 열어 나란히 뽑는다
  const work = async () => {
    const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
    // Blockbench가 밖으로 보내는 요청(소식, 통계)은 막는다
    await page.route("**/*", (r: any) => (r.request().url().startsWith(site.url) || r.request().url().startsWith("data:") || r.request().url().startsWith("blob:") ? r.continue() : r.abort()));
    await page.goto(site.url + "index.html");
    await page.waitForFunction(() => typeof (window as any).Formats?.free === "object" && typeof (window as any).newProject === "function");
    await page.waitForTimeout(800);
    // 창 하나에서 모델을 차례로 뽑는다
    for (let job = todo.shift(); job; job = todo.shift()) await build(job[1], page, outDir, shotDir);
    await page.close();
  };
  await Promise.all([work(), work(), work(), work()]);
} finally {
  await browser.close();
  site.close();
}
