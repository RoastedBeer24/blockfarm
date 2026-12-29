// 모델을 줄여 싣는다. Blockbench가 뽑은 .gltf는 블록마다 꼭짓점 24개를 모두 적지만, 블록은 언제나 반듯한 상자이고 적는 차례도 같다.
// 그래서 상자의 두 끝과 여섯 면의 그림 자리만 남긴다. 푸는 것은 src/render/models.ts의 loadModel이다.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import type { Plugin } from "vite";

type Num = number[];
/** n: 마디 [이름, 메시, 자식, 옮김, 돌림, 크기], m: 메시마다 [작은 끝 3, 큰 끝 3, 면마다 u0 v0 u1 v1], i: 그림, a: 동작 [이름, [마디, 갈래, 방식, 때, 값]]. */
export interface Packed { n: [string, number, Num, Num | 0, Num | 0, Num | 0][]; m: Num[]; i: string; a: [string, [number, 0 | 1 | 2, 0 | 1, Num, Num][]][] }
/** 자리와 돌림의 한 눈금, 그림 자리의 한 눈금(픽셀). */
export const FINE = 1e5, DOT = 100;
/** 꼭짓점의 차례: 24개 꼭짓점이 저마다 어느 끝(0 작은, 1 큰)에 있는가. */
export const CORNERS = "111110101100010011000001010110011111001101000100011111001101110010100000";
const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export function pack(text: string, name = ""): string {
  const g = JSON.parse(text), bufs = g.buffers.map((b: { uri: string }) => Buffer.from(b.uri.slice(b.uri.indexOf(",") + 1), "base64"));
  const read = (i: number): Num => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = a.count * SIZE[a.type], b: Buffer = bufs[v.buffer], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: n }, (_, k) => (a.componentType === 5126 ? b.readFloatLE(o + k * 4) : a.componentType === 5123 ? b.readUInt16LE(o + k * 2) : b.readUInt32LE(o + k * 4)));
  };
  const uri: string = g.images[0].uri, png = Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64"), W = png.readUInt32BE(16), H = png.readUInt32BE(20);
  const fine = (l?: Num): Num | 0 => (l ? l.map((v) => Math.round(v * FINE)) : 0);
  const out: Packed = {
    n: g.nodes.map((n: { name?: string; mesh?: number; children?: Num; translation?: Num; rotation?: Num; scale?: Num }) => [n.name ?? "", n.mesh ?? -1, n.children ?? [], fine(n.translation), fine(n.rotation), fine(n.scale)]),
    m: g.meshes.map((m: { primitives: { attributes: Record<string, number> }[] }) => {
      const at = m.primitives[0].attributes, p = read(at.POSITION), uv = read(at.TEXCOORD_0), lo = [0, 1, 2].map((k) => Math.min(...p.filter((_, i) => i % 3 === k))), hi = [0, 1, 2].map((k) => Math.max(...p.filter((_, i) => i % 3 === k)));
      if (p.length !== 72 || p.some((v, i) => Math.abs(v - (CORNERS[i] === "1" ? hi : lo)[i % 3]) > 1e-4)) throw new Error(`${name}: 반듯한 상자가 아니다`);
      const faces = [0, 1, 2, 3, 4, 5].flatMap((f) => {
        const q = uv.slice(f * 8, f * 8 + 8);
        if ([[0, 4], [2, 6], [1, 3], [5, 7]].some(([a, b]) => Math.abs(q[a] - q[b]) > 1e-5)) throw new Error(`${name}: 그림 자리가 네모가 아니다`);
        return [q[0] * W, q[1] * H, q[2] * W, q[5] * H].map((v) => Math.round(v * DOT));
      });
      return [...(fine(lo) as Num), ...(fine(hi) as Num), ...faces];
    }),
    i: uri,
    a: (g.animations ?? []).map((a: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }) => [a.name, a.channels.map((c) => {
      const s = a.samplers[c.sampler];
      return [c.target.node, ["rotation", "translation", "scale"].indexOf(c.target.path), s.interpolation === "STEP" ? 1 : 0, read(s.input).map((v) => Math.round(v * 1e4)), fine(read(s.output))];
    })]),
  };
  return JSON.stringify(out);
}
export const packer = (): Plugin => ({
  name: "pack-models",
  enforce: "pre",
  load(id) {
    const [file, query] = id.split("?");
    // 작물의 모델 수백 개는 한데 묶어 눌러 싣는다. 처음 쓸 때 한 번 푼다 (actor.ts의 part)
    if (file.endsWith("crops/all.pack")) {
      const dir = dirname(file), all = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
      return `export default "${gzipSync(`{${all.map((f) => `"${f.slice(0, -5)}":${readFileSync(join(dir, f), "utf8")}`).join(",")}}`, { level: 9 }).toString("base64")}"`;
    }
    if (!file.endsWith(".gltf") || query !== "raw") return null;
    this.addWatchFile(file);
    return `export default ${JSON.stringify(pack(readFileSync(file, "utf8"), file))}`;
  },
});
