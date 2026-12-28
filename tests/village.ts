// 시험용 작은 마을: 온갖 물건과 붙박이, 샘, 작물, 슬라임 들판이 한데 있다.
import type { Block } from "../src/sim/shape";
import { type Kind, World } from "../src/sim/world";

export function village(): World {
  const box = (x: number, z: number, r: number, hi: number): Block => ({ p: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], lo: 0, hi });
  const tree = box(12, 14, 0.25, 3), rock = box(17.5, 16, 0.35, 0.7), bin = box(13.5, 11.5, 0.4, 0.6);
  const w = new World({ w: 30, h: 30, high: () => false, blocks: [tree, rock, bin], places: [{ kind: "well", x: 10, z: 12, r: 0.6 }, { kind: "door", x: 15, z: 10, r: 0.5 }], springs: [{ x: 20, z: 19, r: 1.1, liquid: "water" }, { x: 9, z: 19, r: 1, liquid: "oil" }], zones: [{ name: "들", x0: 20, z0: 20, x1: 28, z1: 28, foe: "slime", max: 2, every: 3 }] });
  w.join(1, 14, 13);
  (["pail", "jar", "barrel", "water", "oil", "crate", "torch", "boulder", "campfire", "spark", "frost"] as Kind[]).forEach((k, i) => w.add(k, 11 + (i % 6) * 1.5, 17.5 + Math.floor(i / 6) * 1.6));
  for (let i = 0; i < 60; i++) w.add("grass", 10 + (i % 12) * 0.9, 20 + Math.floor(i / 12) * 0.7);
  w.addFixture(12, 14, 0, 0.25, 3, "tree", 150, { name: "tree-0", blocks: [tree], stump: true });
  w.addFixture(17.5, 16, 0, 0.35, 0.7, "stone", 90, { name: "rock", blocks: [rock] });
  w.addFixture(13.5, 11.5, 0, 0.4, 0.6, "wood", 80, { name: "bin", blocks: [bin] });
  ["carrot", "tomato", "cabbage", "sunflower"].forEach((name, i) => (w.addFixture(14.5 + i, 14.5, 0, 0.3, 0.7, "leaf", 1, { name, blocks: [], safe: true }).grown = 1));
  return w;
}
