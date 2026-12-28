// Blockbench로 뽑을 모델의 목록 (tools/model.ts가 읽는다).
import { body, faces } from "./human/body";
import { hairs } from "./human/hair";
import { wears } from "./human/wear";
import { settle, settleSlots } from "./settle";
import { gelSlime, slime } from "./slime";
import { things } from "./things";
import type { ModelDef } from "./types";

const slot = (s: string) => wears.filter((m) => m.name.startsWith(s));
settleSlots([[body], faces, hairs, slot("bottom"), slot("shoes"), slot("top"), slot("hat"), slot("extra"), slot("held")]);
for (const m of [slime, gelSlime, ...things]) settle(m);

export const MODELS: Record<string, ModelDef> = Object.fromEntries([body, ...faces, ...hairs, ...wears, slime, gelSlime, ...things].map((m) => [m.name, m]));
