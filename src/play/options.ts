// 설정과 조작 키. 이 브라우저에 저장한다. 새 조작은 ACTIONS에, 새 설정은 Options에 한 줄 더한다.
export type Action = "up" | "down" | "left" | "right" | "run" | "roll" | "jump" | "use" | "act" | "grab" | "shove" | "focus" | "gaze" | "skill1" | "skill2" | "skill3" | "skill4" | "bag" | "craft" | "eat" | `slot${number}`;
export const ACTIONS: [Action, string, string[]][] = [
  ["up", "위로", ["KeyW", "ArrowUp"]], ["down", "아래로", ["KeyS", "ArrowDown"]], ["left", "왼쪽으로", ["KeyA", "ArrowLeft"]], ["right", "오른쪽으로", ["KeyD", "ArrowRight"]],
  ["run", "달리기 (톡 치면 구르기)", ["ShiftLeft", "ShiftRight"]], ["roll", "구르기", ["KeyC"]], ["jump", "점프", ["Space"]],
  ["use", "손에 든 것 쓰기", ["Mouse0", "KeyJ"]], ["act", "상호작용", ["KeyF", "Mouse2"]], ["grab", "들기, 놓기 (누른 채 끌면 던지기)", ["KeyG"]], ["shove", "밀치기 (방패를 들면 누르고 있어 막기)", ["KeyV"]], ["focus", "집중 (누른 채 살피기)", ["ControlLeft", "KeyZ"]], ["gaze", "화면 돌리기 (누른 채 마우스, 톡 치면 처음 각도)", ["Backquote"]],
  ["skill1", "스킬 1", ["KeyQ"]], ["skill2", "스킬 2", ["KeyE"]], ["skill3", "스킬 3", ["KeyR"]], ["skill4", "종족의 힘", ["KeyX"]],
  ["bag", "가방", ["Tab", "KeyI"]], ["craft", "만들기", ["KeyB"]], ["eat", "음식 먹기", ["KeyH"]],
  ...["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"].map((k, i) => [`slot${i + 1}`, `툴바 ${i + 1}번`, [k]] as [Action, string, string[]]),
];
export type Binds = Record<Action, string[]>;
export const defaults = (): Binds => Object.fromEntries(ACTIONS.map(([a, , k]) => [a, [...k]])) as Binds;
const NAMES: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", ShiftLeft: "Shift", ShiftRight: "오른쪽 Shift", ControlLeft: "Ctrl", ControlRight: "오른쪽 Ctrl", AltLeft: "Alt", AltRight: "오른쪽 Alt", Space: "Space", Tab: "Tab", Enter: "Enter", Backspace: "Backspace", Minus: "-", Equal: "=", Mouse0: "왼쪽 클릭", Mouse1: "가운데 클릭", Mouse2: "오른쪽 클릭", Mouse3: "마우스 4", Mouse4: "마우스 5", Backquote: "`", BracketLeft: "[", BracketRight: "]", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\" };
export const keyName = (code?: string): string => (code ? NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "숫자판 ") : "");
/** 툴바 칸에 적는 짧은 이름. */
export const keyShort = (code?: string): string => (code?.startsWith("Mouse") ? ["좌", "휠", "우", "M4", "M5"][+code.slice(5)] ?? "M" : keyName(code).replace("숫자판 ", "#").replace("오른쪽 ", "").slice(0, 4));

export interface Options { volume: number; shake: boolean; sharp: 1 | 1.5 | 2; shadow: boolean; help: boolean; bind: Binds }
/** 막혀 있거나 가득 찬 곳에서도 이번 동안은 이어지게, 저장이 안 된 것만 기억에 둔다. 기억에 있는 것이 더 새것이다. */
const memory = new Map<string, string>();
export let kept = true;
export const store = {
  get(k: string): string | null {
    try {
      return memory.get(k) ?? localStorage.getItem(k);
    } catch {
      kept = false;
      return memory.get(k) ?? null;
    }
  },
  set(k: string, v: string): void {
    try {
      localStorage.setItem(k, v), memory.delete(k), (kept = !memory.size);
    } catch {
      memory.set(k, v), (kept = false);
    }
  },
  drop(k: string): void {
    memory.delete(k);
    try {
      localStorage.removeItem(k);
    } catch {
      kept = false;
    }
  },
};
const KEEP = "blockfarm-options", read = (): Partial<Options> => {
  try {
    const q = JSON.parse(store.get(KEEP) ?? "{}"), good: Record<string, unknown> = {};
    if (!q || typeof q !== "object") return {};
    // 망가진 값은 버리고 처음 값을 쓴다
    if (typeof q.volume === "number" && q.volume >= 0 && q.volume <= 1) good.volume = q.volume;
    if ([1, 1.5, 2].includes(q.sharp)) good.sharp = q.sharp;
    for (const k of ["shake", "shadow", "help"]) if (typeof q[k] === "boolean") good[k] = q[k];
    if (q.bind && typeof q.bind === "object") good.bind = Object.fromEntries(ACTIONS.filter(([a]) => Array.isArray(q.bind[a])).map(([a]) => [a, q.bind[a].filter((c: unknown) => typeof c === "string").slice(0, 2)]));
    return good;
  } catch {
    return {};
  }
};
const was = read();
export const options: Options = { volume: 0.7, shake: true, sharp: 2, shadow: true, help: true, ...was, bind: { ...defaults(), ...was.bind } };
// 나중에 생긴 조작의 처음 키를 이미 다른 데 걸어 두었으면 겹치지 않게 비운다
if (was.bind) for (const [a] of ACTIONS) if (!(a in was.bind)) options.bind[a] = options.bind[a].filter((k) => !Object.entries(was.bind!).some(([, l]) => l.includes(k)));
// 앞 판에서 키를 모두 잃은 조작은 처음 키를 돌려준다. 그 키도 쓰이고 있으면 비워 두고, 조작 화면에서 고르게 한다
for (const [a, , first] of ACTIONS) if (!options.bind[a].length) options.bind[a] = first.filter((k) => !Object.values(options.bind).some((l) => l.includes(k)));
export const saveOptions = (): void => store.set(KEEP, JSON.stringify(options));
/** 키를 건다. 다른 일에 걸려 있었으면 거기서 뺀다. 알릴 말이 있으면 준다. */
export function rebind(action: Action, at: number, code: string): string {
  const list = options.bind[action], was = list[at], own = list.indexOf(code);
  // 제 다른 칸에 있던 키면 두 칸을 맞바꾼다
  if (own >= 0) {
    if (was && own !== at) (list[own] = was), (list[at] = code), saveOptions();
    return "";
  }
  const other = ACTIONS.find(([a]) => a !== action && options.bind[a].includes(code));
  if (other) {
    const [a, name] = other, rest = options.bind[a].filter((k) => k !== code);
    // 하나뿐이던 키를 가져오면 맞바꾼다. 바꿔 줄 키가 없으면 옮기지 않는다. 누를 수 없는 조작이 생기면 안 된다
    if (!rest.length && !was) return `${keyName(code)}: "${name}"에 하나뿐인 키라 옮길 수 없다`;
    options.bind[a] = rest.length ? rest : [was];
  }
  list[Math.min(at, list.length)] = code;
  saveOptions();
  return other ? `${keyName(code)}: "${other[1]}"에서 옮겨 왔다` : "";
}
