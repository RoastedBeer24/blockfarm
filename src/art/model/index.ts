// Blockbench로 뽑을 모델의 목록 (tools/model.ts가 읽는다).
import { body, brows, faces, marks, mouths } from "./human/body";
import { bangs, hairs, locks } from "./human/hair";
import { wears } from "./human/wear";
import { more } from "./human/more";
import { kin } from "./human/kin";
import { settle, settleSlots } from "./settle";
import { gelSlime, slime } from "./slime";
import { beasts } from "./beasts";
import { cropModels } from "./crops";
import { things } from "./things";
import { barn } from "./barn";
import { ranch } from "./ranch";
import { town } from "./town";
import { indoor } from "./indoor";
import type { ModelDef } from "./types";

const worn = [...wears, ...more], slot = (s: string) => worn.filter((m) => m.name.startsWith(s));
/** 등에 메는 것. 목에 두르는 것(extra의 나머지)과 함께 입는다. */
const BACK = /^extra-(cape|mantle|pack|quiver|shield|halfcape|torn|lute|bedroll|basket)$/, extra = slot("extra");
settleSlots([[body], faces, marks, brows, mouths, hairs, bangs, slot("ear"), slot("beard"), slot("bottom"), slot("shoes"), slot("top"), slot("hat"), slot("deco"), slot("hand"), slot("waist"), extra.filter((m) => BACK.test(m.name)), extra.filter((m) => !BACK.test(m.name)), [...slot("held"), ...slot("off")], locks, slot("pin"), ...kin], (m) => more.includes(m) || kin.some((l) => l.includes(m)));
for (const m of [slime, gelSlime, ...beasts, ...things, ...town, ...ranch, ...barn, ...indoor, ...cropModels]) settle(m);

export const MODELS: Record<string, ModelDef> = Object.fromEntries([body, ...faces, ...marks, ...brows, ...mouths, ...hairs, ...bangs, ...locks, ...worn, ...kin.flat(), slime, gelSlime, ...beasts, ...things, ...town, ...ranch, ...barn, ...indoor, ...cropModels].map((m) => [m.name, m]));

/** 작물의 것은 따로 모아 줄인 채로 둔다 (수가 많다). */
export const FIELD = new Set(cropModels.map((m) => m.name));
