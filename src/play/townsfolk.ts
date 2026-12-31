// 마을 사람의 모습: 제 할 일을 하며 자리를 옮겨 다닌다(sim/folk.ts). 사람이 다가오면 고개만 돌려 잠깐 쳐다보고, 말을 걸면 돌아선다. 자리와 하는 말은 village.ts와 rooms.ts에 있다.
import { Actor } from "../render/actor";
import { fillColors, hidden, type Look, partsOf, upgrade } from "../looks";
import { turnTo, yawOf } from "../sim/types";
import type { World } from "../sim/world";
import { EVERYONE } from "../rooms";
import { scene } from "./core";

const look = (parts: Partial<Look["parts"]>, colors: Partial<Look["colors"]>, size = 1, build = 1, pose = "idle"): Look => { const l = upgrade({ parts, colors: fillColors(colors), size, build, pose }); return { ...l, parts: { ...l.parts, hat: parts.hat ?? "", held: parts.held ?? "" } }; };
const LOOKS: Record<string, Look> = {
  helen: look({ face: "face-gentle", brow: "brow-arch", mouth: "mouth-smile", hair: "hair-lowbun", bang: "bang-part", top: "top-bodice", bottom: "bottom-long", shoes: "shoes-leather", waist: "waist-apron" }, { hair: "#8a5a48", eye: "#5bb36a", top: "#a84f5c", bottom: "#5d6f9a", accent: "#f6e8cf", shoe: "#7a4a34" }, 0.98, 1.06),
  oscar: look({ face: "face-calm", brow: "brow-thick", mouth: "mouth-calm", hair: "hair-swept", bang: "bang-back", beard: "beard-goatee", deco: "deco-round", top: "top-priest", bottom: "bottom-pants", shoes: "shoes-leather", waist: "waist-potion" }, { hair: "#c9c6d6", eye: "#6c7488", top: "#e8ecdf", trim: "#6fa06a", bottom: "#6d7a6a", accent: "#4f9a6a", shoe: "#5a4b46" }, 1.03, 0.98, "stand-calm"),
  hugo: look({ face: "face-tired", brow: "brow-long", mouth: "mouth-line", hair: "hair-bald", bang: "", beard: "beard-long", top: "top-vest", bottom: "bottom-baggy", shoes: "shoes-cuffed", hat: "hat-straw", held: "held-broom" }, { hair: "#e6e3ee", eye: "#8a5a3c", top: "#7d6a4e", bottom: "#5f5a68", accent: "#c98a3c", hat: "#e0bd7a", shoe: "#5a4b46" }, 0.94, 1.05, "stand-easy"),
  nina: look({ face: "face-round", brow: "brow-soft", mouth: "mouth-grin", mark: "mark-freckle", hair: "hair-lowtwin", bang: "bang-blunt", pin: "pin-ribbon", top: "top-overall", bottom: "bottom-shorts", shoes: "shoes-boots" }, { hair: "#d9844e", eye: "#4f8fd0", top: "#f0c75e", bottom: "#4f78a8", accent: "#ee6f7e", shoe: "#7a4a34" }, 0.8, 0.94, "stand-proud"),
  selma: look({ face: "face-calm", brow: "brow-soft", mouth: "mouth-small", hair: "hair-long", bang: "bang-curtain", top: "top-priest", bottom: "bottom-long", shoes: "shoes-leather", extra: "extra-necklace" }, { hair: "#5f4438", eye: "#8a62cc", top: "#efe9f4", trim: "#f0c75e", bottom: "#7d62ad", accent: "#f4b63e", shoe: "#5a4b46" }, 1, 0.98, "stand-calm"),
  rosa: look({ face: "face-gentle", brow: "brow-arch", mouth: "mouth-grin", hair: "hair-crown", bang: "bang-part", top: "top-bodice", bottom: "bottom-skirt", shoes: "shoes-boots", waist: "waist-apron" }, { hair: "#a8483c", eye: "#5bb36a", top: "#4f7f6a", bottom: "#8a5a3c", accent: "#f6e8cf", shoe: "#7a4a34" }, 0.97, 1.12),
  bram: look({ face: "face-bold", brow: "brow-thick", mouth: "mouth-line", hair: "hair-shaved", bang: "", beard: "beard-full", top: "top-smith", bottom: "bottom-pants", shoes: "shoes-tall", hand: "hand-bracer", waist: "waist-belt", held: "held-hammer" }, { skin: "#d49a72", hair: "#4a3a34", eye: "#8a5a3c", top: "#c9b08c", bottom: "#4f4a58", accent: "#a84040", shoe: "#5a4b46" }, 1.06, 1.16, "stand-proud"),
  tobin: look({ face: "face-round", brow: "brow-flat", mouth: "mouth-smile", hair: "hair-crop", bang: "bang-crop", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-boots", waist: "waist-belt" }, { hair: "#c98a4e", eye: "#4f8fd0", top: "#d8a05a", bottom: "#5d6f4e", accent: "#ecd08c", shoe: "#7a4a34" }, 1.02, 1.02, "stand-easy"),
  edith: look({ face: "face-calm", brow: "brow-long", mouth: "mouth-small", hair: "hair-lowbun", bang: "bang-blunt", deco: "deco-round", top: "top-vest", bottom: "bottom-long", shoes: "shoes-leather" }, { hair: "#4a4260", eye: "#6c7488", top: "#5b6f9e", bottom: "#454a68", accent: "#f0c75e", shoe: "#4a4048" }, 0.95, 0.94, "stand-calm"),
  marta: look({ face: "face-gentle", brow: "brow-thick", mouth: "mouth-smile", hair: "hair-lowbun", bang: "bang-part", hat: "hat-straw", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-tall", hand: "hand-bracer" }, { hair: "#b86a3c", eye: "#5a8f4c", top: "#e8d3a8", bottom: "#54719a", accent: "#c9584a", hat: "#e0bd7a", shoe: "#7a4a34" }, 1.03, 1.12, "stand-proud"),
  finn: look({ face: "face-round", brow: "brow-soft", mouth: "mouth-grin", mark: "mark-freckle", hair: "hair-crop", bang: "bang-crop", top: "top-vest", bottom: "bottom-pants", shoes: "shoes-boots", waist: "waist-belt" }, { hair: "#e0a848", eye: "#4f8fd0", top: "#7f9a58", bottom: "#7a6048", accent: "#ecd08c", shoe: "#5a4b46" }, 0.92, 0.95, "stand-easy"),
};
interface Seen { /** 쳐다보는 남은 시간과 돌린 정도, 다시 쳐다볼 때까지, 말을 나누는 남은 시간. */ look: number; k: number; wait: number; talk: number; near: boolean }
const crew = EVERYONE.map((k, i) => ({ ...k, i, actor: new Actor(), yaw: k.q.yaw, on: false, x: k.at[0], z: k.at[1], seen: { look: 0, k: 0, wait: 0, talk: 0, near: false } as Seen }));
/** 점검 도구가 모습을 들여다볼 때 쓴다. */
export const folkOf = (id: string): Actor => crew.find((k) => k.q.id === id)!.actor;
/** 말을 걸거나 가게를 열었다: 하던 일을 멈추고 돌아선다. */
export function addressed(id: string): void { const c = crew.find((k) => k.q.id === id); if (c) c.seen.talk = 5; }
/** 고개를 돌리는 한계, 알아보는 거리, 다시 알아보기까지 떠나 있어야 할 거리. */
const NECK = 1.05, NOTICE = 3, LEFT = 7;
/** 그 지역에 처음 들어설 때 옷을 입히고, 그 뒤로는 보일 때만 움직인다. */
export function townsfolk(w: World, dt: number, area: number): void {
  for (const c of crew) {
    const on = c.where === area, f = w.folks[c.i], r = w.crew[c.i], s = c.seen, g = c.actor.group;
    if (on && !c.on) {
      const l = LOOKS[c.q.id];
      if (!g.children.length) void c.actor.like(l).wear(partsOf(l), l.colors, hidden(l));
      if (f) (c.x = f.x), (c.z = f.z), (c.yaw = r.tasks[f.at][2]);
      scene.add(g);
    } else if (!on && c.on) scene.remove(g);
    c.on = on;
    if (!on || !f) continue;
    const px = c.x, pz = c.z, ease = Math.min(1, dt * 16);
    (c.x += (f.x - c.x) * ease), (c.z += (f.z - c.z) * ease), g.position.set(c.x, w.walls.land(c.x, c.z), c.z);
    const pace = dt > 0 ? Math.hypot(c.x - px, c.z - pz) / dt : 0, going = f.path.length > 0 && pace > 0.25;
    const near = w.players.filter((p) => !p.bed).map((p) => ({ p, d: Math.hypot(p.x - c.x, p.z - c.z) })).sort((a, b) => a.d - b.d)[0], d = near?.d ?? 99, toward = near ? yawOf(near.p.x - c.x, near.p.z - c.z) : 0;
    s.talk = d < 4 ? Math.max(0, s.talk - dt) : 0;
    // 몸은 할 일을 본다. 말을 나눌 때만 돌아선다
    const to = s.talk > 0 ? toward : going ? yawOf(f.path[0][0] - f.x, f.path[0][1] - f.z) : f.path.length ? c.yaw : r.tasks[f.at][2];
    (c.yaw += turnTo(c.yaw, to) * Math.min(1, dt * 5)), (g.rotation.y = c.yaw);
    // 다가온 사람을 한 번 힐끗 본다. 곁에 오래 있으면 한참 만에 다시 본다. 등 뒤는 보지 않는다
    const side = turnTo(c.yaw, toward), seen = Math.abs(side) < 1.9;
    (s.wait = Math.max(0, s.wait - dt)), (s.look = Math.max(0, s.look - dt));
    if (d > LEFT) s.near = false;
    if (d < NOTICE && seen && s.look <= 0 && s.wait <= 0) (s.look = s.near ? 1.1 : 1.9), (s.wait = s.near ? 16 + ((c.i * 5 + w.n) % 9) : 9), (s.near = true);
    const face = (s.look > 0 || s.talk > 0) && seen ? 1 : 0;
    s.k += (face - s.k) * Math.min(1, dt * 6);
    c.actor.glance = [Math.max(-NECK, Math.min(NECK, side)) * s.k, 0.16 * s.k * (s.talk > 0 ? 0 : 1)];
    const clip = r.tasks[f.at][3];
    if (going) c.actor.play("walk", Math.max(0.6, pace / 2.6), 0.2);
    else c.actor.play(s.talk > 0 || f.path.length || !clip ? c.actor.stance : clip, 1, 0.3);
    (c.actor.real = dt), c.actor.update(dt);
  }
}
