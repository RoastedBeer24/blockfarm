// 마을 사람의 모습: 제자리에 서서 숨 쉬고, 가까이 온 사람을 바라본다. 자리와 하는 말은 village.ts에 있다.
import { Actor } from "../render/actor";
import { fillColors, hidden, type Look, partsOf, upgrade } from "../looks";
import { turnTo, yawOf } from "../sim/types";
import type { World } from "../sim/world";
import { AT, FOLKS } from "../village";
import { scene } from "./core";

const look = (parts: Partial<Look["parts"]>, colors: Partial<Look["colors"]>, size = 1, build = 1, pose = "idle"): Look => { const l = upgrade({ parts, colors: fillColors(colors), size, build, pose }); return { ...l, parts: { ...l.parts, hat: parts.hat ?? "" } }; };
const LOOKS: Record<string, Look> = {
  helen: look({ face: "face-gentle", brow: "brow-arch", mouth: "mouth-smile", hair: "hair-lowbun", bang: "bang-part", top: "top-bodice", bottom: "bottom-long", shoes: "shoes-leather", waist: "waist-apron" }, { hair: "#8a5a48", eye: "#5bb36a", top: "#a84f5c", bottom: "#5d6f9a", accent: "#f6e8cf", shoe: "#7a4a34" }, 0.98, 1.06),
  oscar: look({ face: "face-calm", brow: "brow-thick", mouth: "mouth-calm", hair: "hair-swept", bang: "bang-back", beard: "beard-goatee", deco: "deco-round", top: "top-priest", bottom: "bottom-pants", shoes: "shoes-leather", waist: "waist-potion" }, { hair: "#c9c6d6", eye: "#6c7488", top: "#e8ecdf", trim: "#6fa06a", bottom: "#6d7a6a", accent: "#4f9a6a", shoe: "#5a4b46" }, 1.03, 0.98, "stand-calm"),
  hugo: look({ face: "face-tired", brow: "brow-long", mouth: "mouth-line", hair: "hair-bald", bang: "", beard: "beard-long", top: "top-vest", bottom: "bottom-baggy", shoes: "shoes-cuffed", hat: "hat-straw" }, { hair: "#e6e3ee", eye: "#8a5a3c", top: "#7d6a4e", bottom: "#5f5a68", accent: "#c98a3c", hat: "#e0bd7a", shoe: "#5a4b46" }, 0.94, 1.05, "stand-easy"),
  nina: look({ face: "face-round", brow: "brow-soft", mouth: "mouth-grin", mark: "mark-freckle", hair: "hair-lowtwin", bang: "bang-blunt", pin: "pin-ribbon", top: "top-overall", bottom: "bottom-shorts", shoes: "shoes-boots" }, { hair: "#d9844e", eye: "#4f8fd0", top: "#f0c75e", bottom: "#4f78a8", accent: "#ee6f7e", shoe: "#7a4a34" }, 0.8, 0.94, "stand-proud"),
};
const crew = FOLKS.map((q) => ({ q, actor: new Actor(), yaw: q.yaw, on: false }));
/** 마을에 처음 들어설 때 옷을 입히고, 그 뒤로는 보일 때만 움직인다. */
export function townsfolk(w: World, dt: number, on: boolean): void {
  for (const c of crew) {
    if (on && !c.on) {
      const l = LOOKS[c.q.id];
      if (!c.actor.group.children.length) void c.actor.like(l).wear(partsOf(l), l.colors, hidden(l));
      c.actor.group.position.set(AT[0] + c.q.x, 0, AT[1] + c.q.z), scene.add(c.actor.group);
    } else if (!on && c.on) scene.remove(c.actor.group);
    c.on = on;
    if (!on) continue;
    // 세 걸음 안에 온 사람을 바라보고, 멀어지면 제 쪽으로 돌아선다
    const near = w.players.filter((p) => !p.bed).map((p) => ({ p, d: Math.hypot(p.x - AT[0] - c.q.x, p.z - AT[1] - c.q.z) })).sort((a, b) => a.d - b.d)[0];
    const to = near && near.d < 3.2 ? yawOf(near.p.x - AT[0] - c.q.x, near.p.z - AT[1] - c.q.z) : c.q.yaw;
    (c.yaw += turnTo(c.yaw, to) * Math.min(1, dt * 5)), (c.actor.group.rotation.y = c.yaw);
    c.actor.play(c.actor.stance), (c.actor.real = dt), c.actor.update(dt);
  }
}
