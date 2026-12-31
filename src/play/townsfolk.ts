// 마을 사람의 모습: 제자리에 서서 숨 쉬고, 가까이 온 사람을 바라본다. 자리와 하는 말은 village.ts와 rooms.ts에 있다.
import { Actor } from "../render/actor";
import { fillColors, hidden, type Look, partsOf, upgrade } from "../looks";
import { turnTo, yawOf } from "../sim/types";
import type { World } from "../sim/world";
import { EVERYONE } from "../rooms";
import { scene } from "./core";

const look = (parts: Partial<Look["parts"]>, colors: Partial<Look["colors"]>, size = 1, build = 1, pose = "idle"): Look => { const l = upgrade({ parts, colors: fillColors(colors), size, build, pose }); return { ...l, parts: { ...l.parts, hat: parts.hat ?? "" } }; };
const LOOKS: Record<string, Look> = {
  helen: look({ face: "face-gentle", brow: "brow-arch", mouth: "mouth-smile", hair: "hair-lowbun", bang: "bang-part", top: "top-bodice", bottom: "bottom-long", shoes: "shoes-leather", waist: "waist-apron" }, { hair: "#8a5a48", eye: "#5bb36a", top: "#a84f5c", bottom: "#5d6f9a", accent: "#f6e8cf", shoe: "#7a4a34" }, 0.98, 1.06),
  oscar: look({ face: "face-calm", brow: "brow-thick", mouth: "mouth-calm", hair: "hair-swept", bang: "bang-back", beard: "beard-goatee", deco: "deco-round", top: "top-priest", bottom: "bottom-pants", shoes: "shoes-leather", waist: "waist-potion" }, { hair: "#c9c6d6", eye: "#6c7488", top: "#e8ecdf", trim: "#6fa06a", bottom: "#6d7a6a", accent: "#4f9a6a", shoe: "#5a4b46" }, 1.03, 0.98, "stand-calm"),
  hugo: look({ face: "face-tired", brow: "brow-long", mouth: "mouth-line", hair: "hair-bald", bang: "", beard: "beard-long", top: "top-vest", bottom: "bottom-baggy", shoes: "shoes-cuffed", hat: "hat-straw" }, { hair: "#e6e3ee", eye: "#8a5a3c", top: "#7d6a4e", bottom: "#5f5a68", accent: "#c98a3c", hat: "#e0bd7a", shoe: "#5a4b46" }, 0.94, 1.05, "stand-easy"),
  nina: look({ face: "face-round", brow: "brow-soft", mouth: "mouth-grin", mark: "mark-freckle", hair: "hair-lowtwin", bang: "bang-blunt", pin: "pin-ribbon", top: "top-overall", bottom: "bottom-shorts", shoes: "shoes-boots" }, { hair: "#d9844e", eye: "#4f8fd0", top: "#f0c75e", bottom: "#4f78a8", accent: "#ee6f7e", shoe: "#7a4a34" }, 0.8, 0.94, "stand-proud"),
  selma: look({ face: "face-calm", brow: "brow-soft", mouth: "mouth-small", hair: "hair-long", bang: "bang-curtain", top: "top-priest", bottom: "bottom-long", shoes: "shoes-leather", extra: "extra-necklace" }, { hair: "#5f4438", eye: "#8a62cc", top: "#efe9f4", trim: "#f0c75e", bottom: "#7d62ad", accent: "#f4b63e", shoe: "#5a4b46" }, 1, 0.98, "stand-calm"),
  rosa: look({ face: "face-gentle", brow: "brow-arch", mouth: "mouth-grin", hair: "hair-crown", bang: "bang-part", top: "top-bodice", bottom: "bottom-skirt", shoes: "shoes-boots", waist: "waist-apron" }, { hair: "#a8483c", eye: "#5bb36a", top: "#4f7f6a", bottom: "#8a5a3c", accent: "#f6e8cf", shoe: "#7a4a34" }, 0.97, 1.12),
  bram: look({ face: "face-bold", brow: "brow-thick", mouth: "mouth-line", hair: "hair-shaved", bang: "", beard: "beard-full", top: "top-smith", bottom: "bottom-pants", shoes: "shoes-tall", hand: "hand-bracer", waist: "waist-belt" }, { skin: "#d49a72", hair: "#4a3a34", eye: "#8a5a3c", top: "#c9b08c", bottom: "#4f4a58", accent: "#a84040", shoe: "#5a4b46" }, 1.06, 1.16, "stand-proud"),
  tobin: look({ face: "face-round", brow: "brow-flat", mouth: "mouth-smile", hair: "hair-crop", bang: "bang-crop", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-boots", waist: "waist-belt" }, { hair: "#c98a4e", eye: "#4f8fd0", top: "#d8a05a", bottom: "#5d6f4e", accent: "#ecd08c", shoe: "#7a4a34" }, 1.02, 1.02, "stand-easy"),
  edith: look({ face: "face-calm", brow: "brow-long", mouth: "mouth-small", hair: "hair-lowbun", bang: "bang-blunt", deco: "deco-round", top: "top-vest", bottom: "bottom-long", shoes: "shoes-leather" }, { hair: "#4a4260", eye: "#6c7488", top: "#5b6f9e", bottom: "#454a68", accent: "#f0c75e", shoe: "#4a4048" }, 0.95, 0.94, "stand-calm"),
  marta: look({ face: "face-gentle", brow: "brow-thick", mouth: "mouth-smile", hair: "hair-lowbun", bang: "bang-part", hat: "hat-straw", top: "top-overall", bottom: "bottom-pants", shoes: "shoes-tall", hand: "hand-bracer" }, { hair: "#b86a3c", eye: "#5a8f4c", top: "#e8d3a8", bottom: "#54719a", accent: "#c9584a", hat: "#e0bd7a", shoe: "#7a4a34" }, 1.03, 1.12, "stand-proud"),
  finn: look({ face: "face-round", brow: "brow-soft", mouth: "mouth-grin", mark: "mark-freckle", hair: "hair-crop", bang: "bang-crop", top: "top-vest", bottom: "bottom-pants", shoes: "shoes-boots", waist: "waist-belt" }, { hair: "#e0a848", eye: "#4f8fd0", top: "#7f9a58", bottom: "#7a6048", accent: "#ecd08c", shoe: "#5a4b46" }, 0.92, 0.95, "stand-easy"),
};
const crew = EVERYONE.map((k) => ({ ...k, actor: new Actor(), yaw: k.q.yaw, on: false }));
/** 그 지역에 처음 들어설 때 옷을 입히고, 그 뒤로는 보일 때만 움직인다. */
export function townsfolk(w: World, dt: number, area: number): void {
  for (const c of crew) {
    const on = c.where === area;
    if (on && !c.on) {
      const l = LOOKS[c.q.id];
      if (!c.actor.group.children.length) void c.actor.like(l).wear(partsOf(l), l.colors, hidden(l));
      c.actor.group.position.set(c.at[0], 0, c.at[1]), scene.add(c.actor.group);
    } else if (!on && c.on) scene.remove(c.actor.group);
    c.on = on;
    if (!on) continue;
    // 세 걸음 안에 온 사람을 바라보고, 멀어지면 제 쪽으로 돌아선다
    const near = w.players.filter((p) => !p.bed).map((p) => ({ p, d: Math.hypot(p.x - c.at[0], p.z - c.at[1]) })).sort((a, b) => a.d - b.d)[0];
    const to = near && near.d < 3.2 ? yawOf(near.p.x - c.at[0], near.p.z - c.at[1]) : c.q.yaw;
    (c.yaw += turnTo(c.yaw, to) * Math.min(1, dt * 5)), (c.actor.group.rotation.y = c.yaw);
    c.actor.play(c.actor.stance), (c.actor.real = dt), c.actor.update(dt);
  }
}
