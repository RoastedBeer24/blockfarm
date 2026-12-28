// Blockbench로 뽑을 모델의 목록 (tools/model.ts가 읽는다).
import { body, faces } from "./human/body";
import { hairs } from "./human/hair";
import { wears } from "./human/wear";
import { burr } from "./burr";
import { things } from "./things";
import type { ModelDef } from "./types";

export const MODELS: Record<string, ModelDef> = Object.fromEntries([body, ...faces, ...hairs, ...wears, burr, ...things].map((m) => [m.name, m]));
