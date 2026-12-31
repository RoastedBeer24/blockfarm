// 집과 가게의 안: 넓이, 벽과 바닥, 가구, 창과 불빛, 안에 있는 사람. 마을처럼 같은 세상의 먼 좌표에 하나씩 떨어져 있다.
// 여기 적은 자리는 모두 방 안의 좌표다. 왼쪽 위가 (0, 0)이고 문은 남쪽 벽에 있다. 가구의 앞면은 남쪽(+z), 각도 E면 동쪽을 본다.
import type { Spot } from "./render/place";
import type { Form, Home } from "./sim/furnish";
import { ALL, type Item, ITEM } from "./sim/items";
import type { Place, ShopId } from "./sim/types";
import { LANDS } from "./lands";
import type { Folk } from "./village";

const E = Math.PI / 2, S = Math.PI;
/** 첫 방의 자리와 방 사이의 거리. 서로 보이거나 들리지 않을 만큼 멀다. */
export const ROOM0 = 300, APART = 48, TOP = 10;
export type Side = "n" | "s" | "w" | "e";
/** 벽에 거는 것: 모델, 어느 벽, 벽을 따라 잰 자리, 가운데의 높이. */
export type Hung = [string, Side, number, number];
export interface Room {
  id: string; name: string; w: number; d: number;
  /** 문이 있는 자리 (남쪽 벽을 따라 잰 x). */
  door: number;
  floor: "plank" | "dark" | "stone" | "tile"; wall: "plaster" | "white" | "log" | "brick" | "marble" | "sage" | "sand" | "blue";
  set: Record<string, Spot[]>; hung: Hung[];
  /** 타는 불: 자리, 높이, 크기. 작은 것은 촛불이고, 큰 것은 둘레를 밝히고 덥힌다. */
  fires: [number, number, number, number][];
  folk?: Folk[];
  /** 앉는 자리: x, z, 바라보는 쪽(yaw: 0이면 북쪽), 일어나서 서는 자리. */
  seats?: [number, number, number, number, number][];
  /** 살펴보는 것: x, z, 닿는 크기, 이름, 글. */
  notes?: [number, number, number, string, string][];
}
const hearth = (x: number): [number, number, number, number] => [x, 0.24, 0.62, 0.72];
/** 의자 하나: 가구의 자리와 앉는 자리를 함께 적는다. turn은 의자의 앞면이 보는 각도다. */
const chair = (x: number, z: number, turn: number, out: [number, number]): { spot: Spot; seat: [number, number, number, number, number] } => ({ spot: [x, 0, z, turn], seat: [x + Math.sin(turn) * 0.02, z + Math.cos(turn) * 0.02, Math.atan2(-Math.sin(turn), -Math.cos(turn)), x + out[0], z + out[1]] });
const INN = [[3.2, 5.2], [3.2, 7.6], [9.8, 5.4]].flatMap(([x, z]) => [chair(x - 1.25, z, E, [0, 0.85]), chair(x + 1.25, z, -E, [0, 0.85])]);
const PEWS = [[2.5, 5.4], [7.5, 5.4], [2.5, 7.1], [7.5, 7.1], [2.5, 8.8], [7.5, 8.8]];
const home = (id: string, name: string, bed: string, rug: string, wall: Room["wall"], flip: boolean, extra: Record<string, Spot[]>, folk?: Folk[]): Room => {
  const f = (x: number) => (flip ? 8 - x : x), a = (r: number) => (flip ? -r : r), c = [chair(f(5.6), 3.45, 0, [flip ? 0.95 : -0.95, 0]), chair(f(5.6), 5.35, S, [flip ? 0.95 : -0.95, 0])];
  return {
    id, name, w: 8, d: 7, door: f(3), floor: flip ? "dark" : "plank", wall,
    set: { [bed]: [[f(0.95), 0, 1.4, 0]], "in-drawers": [[f(2.5), 0, 0.4, 0]], "in-hearth-brick": [[f(4.6), 0, 0.42, 0]], "in-wardrobe": [[f(6.9), 0, 0.42, 0]], "in-table": [[f(5.6), 0, 4.4, 0]], "in-chair": c.map((q) => q.spot), "in-kitchen": [[f(7.55), 0, 3.3, a(-E)]], "in-books": [[f(0.36), 0, 4.5, a(E)]], "in-plant": [[f(0.5), 0, 6.4, 0]], [rug]: [[f(3), 0, 3, 0]], "in-doormat": [[f(3), 0, 6.55, 0]], ...extra },
    hung: [["in-window", "n", f(2.5), 1.75], ["in-window", "w", 2.6, 1.6], ["in-window", "e", 5.2, 1.6], ["in-picture-" + (flip ? 1 : 0), "n", f(5.9) + (flip ? 0.1 : -0.1), 1.8], ["in-lamp", "w", 5.7, 1.7], ["in-window", "s", f(5.6), 1.6]],
    fires: [hearth(f(4.6))], seats: c.map((q) => q.seat), folk,
    notes: [[f(0.36), 4.5, 0.7, "책장", "자주 읽은 책은 모서리가 닳아 있다"]],
  };
};
const RANCHER = [chair(6.2, 3.25, 0, [-0.95, 0]), chair(6.2, 5.15, S, [-0.95, 0])];
/** 방의 차례가 곧 자리의 차례다. 새 방은 맨 뒤에 더한다. */
export const ROOMS: Room[] = [
  {
    // 가구는 옮길 수 있어 여기 적지 않는다 (START). 처음에는 침대와 꼭 있어야 할 것만 있다
    id: "house", name: "집", w: 9, d: 7, door: 4.6, floor: "plank", wall: "plaster",
    set: { "in-doormat": [[4.6, 0, 6.55, 0]] },
    hung: [["in-window", "n", 2.7, 1.75], ["in-window", "n", 6.7, 1.75], ["in-window", "w", 3.1, 1.6], ["in-window", "e", 3.6, 1.6], ["in-window", "s", 7, 1.6], ["in-window", "s", 2, 1.6]],
    fires: [],
  },
  {
    id: "town-store", name: "잡화점", w: 11, d: 8, door: 3, floor: "plank", wall: "sand",
    set: { "in-goods-0": [[1.7, 0, 0.32, 0], [6.1, 0, 0.32, 0]], "in-goods-1": [[3.9, 0, 0.32, 0], [8.3, 0, 0.32, 0]], barrel: [[10.4, 0, 0.7, 0.3], [0.6, 0, 6.1, 0.6]], crate: [[0.62, 0, 7.3, 0.1]], "in-counter": [[6.2, 0, 3.6, 0], [8.2, 0, 3.6, 0]], "in-produce": [[7, 0, 6.2, 0]], "town-sacks": [[10, 0, 7, 0.5]], "in-books": [[0.36, 0, 3.4, E]], "in-rug-green": [[3, 0, 5, 0]], "in-doormat": [[3, 0, 7.55, 0]] },
    hung: [["in-window", "w", 5, 1.6], ["in-window", "e", 3, 1.6], ["in-window", "e", 5.6, 1.6], ["in-lamp", "e", 1.6, 1.7], ["in-window", "s", 7, 1.6], ["in-herbs", "s", 9.4, 1.8]],
    fires: [], folk: [{ id: "helen", name: "헬렌", x: 7.2, z: 2.6, yaw: S, shop: "store", lines: ["어서 와. 씨앗은 철에 맞는 것만 들여놓아.", "비가 온 다음 날은 물을 주지 않아도 돼.", "광장 게시판도 한번 들여다봐."] }],
    notes: [[7, 6.2, 1.1, "채소 진열대", "아침에 들여온 채소가 싱싱하다"]],
  },
  {
    id: "town-clinic", name: "진료소", w: 10, d: 8, door: 5, floor: "tile", wall: "white",
    set: { "in-medicine": [[1.3, 0, 0.3, 0], [3.1, 0, 0.3, 0]], "in-desk": [[2.6, 0, 3.1, 0]], "in-hearth": [[5.4, 0, 0.42, 0]], "in-cot": [[7.3, 0, 1.4, 0], [9.2, 0, 1.4, 0]], "in-screen": [[8.2, 0, 3.5, 0]], "in-chair": [[0.42, 0, 5, E], [0.42, 0, 6, E]], "in-plant": [[0.5, 0, 7.4, 0], [9.5, 0, 7.4, 2]], "in-drawers": [[9.62, 0, 5.4, -E]], "in-rug-green": [[4.6, 0, 5.4, 0]], "in-doormat": [[5, 0, 7.55, 0]] },
    hung: [["in-herbs", "w", 2.8, 1.9], ["in-window", "w", 5.5, 1.6], ["in-window", "n", 7.3, 1.75], ["in-window", "n", 9.2, 1.75], ["in-window", "e", 3.6, 1.6], ["in-lamp", "e", 6.9, 1.7], ["in-window", "s", 2.4, 1.6], ["in-window", "s", 7.6, 1.6]],
    fires: [hearth(5.4)], seats: [[0.44, 5, -E, 1.3, 5], [0.44, 6, -E, 1.3, 6]],
    folk: [{ id: "oscar", name: "오스카", x: 2.6, z: 2, yaw: S, shop: "clinic", lines: ["다친 데가 있으면 보여 주게.", "추운 날에는 따뜻한 것을 먹고 나가게.", "슬라임에게 덮쳤다고? 다음에는 옆으로 구르게."] }],
    notes: [[2.2, 0.3, 1.4, "약장", "약초마다 말린 날이 적혀 있다"]],
  },
  {
    id: "town-temple", name: "사원", w: 10, d: 12, door: 5, floor: "stone", wall: "marble",
    set: { "in-sun": [[5, 0, 0.5, 0]], "in-altar": [[5, 0, 1.9, 0]], "in-candles": [[2.6, 0, 1.3, 0], [7.4, 0, 1.3, 0], [0.6, 0, 11.3, 0], [9.4, 0, 11.3, 0]], "in-pew": PEWS.map(([x, z]): Spot => [x, 0, z, S]), "in-rug-long": [[5, 0, 7, 0]], "in-plant": [[0.6, 0, 0.6, 0], [9.4, 0, 0.6, 1]], "in-doormat": [[5, 0, 11.5, 0]] },
    hung: [["in-window-tall", "n", 2.6, 1.75], ["in-window-tall", "n", 7.4, 1.75], ...[3, 6, 9].flatMap((z): Hung[] => [["in-window-tall", "w", z, 1.6], ["in-window-tall", "e", z, 1.6]]), ["in-window-tall", "s", 2.5, 1.6], ["in-window-tall", "s", 7.5, 1.6]],
    fires: [[4.25, 1.3, 1.9, 0.15], [5.75, 1.3, 1.9, 0.15], ...[[2.6, 1.3], [7.4, 1.3], [0.6, 11.3], [9.4, 11.3]].flatMap(([x, z]): [number, number, number, number][] => [[x - 0.2875, 1.29, z, 0.13], [x, 1.4, z, 0.15], [x + 0.2875, 1.29, z, 0.13]])],
    seats: PEWS.flatMap(([x, z]) => [-0.55, 0.55].map((k): [number, number, number, number, number] => [x + k, z, 0, x + k, z - 0.75])),
    folk: [{ id: "selma", name: "셀마", x: 6.7, z: 3, yaw: S, lines: ["어서 오세요. 편히 앉았다 가세요.", "해가 지면 초를 하나씩 더 켭니다.", "종은 아침에 한 번만 울려요."] }],
    notes: [[5, 1.9, 0.9, "제단", "촛불이 조용히 흔들린다"]],
  },
  {
    id: "town-inn", name: "여관", w: 13, d: 9, door: 6.5, floor: "dark", wall: "plaster",
    set: { "in-kegs": [[1.7, 0, 0.5, 0], [3.9, 0, 0.5, 0]], "in-bar": [[2, 0, 2.9, 0], [4, 0, 2.9, 0]], "in-stool": [[1.6, 0, 3.75, 0], [2.8, 0, 3.75, 0], [4, 0, 3.75, 0]], "in-hearth": [[7, 0, 0.42, 0]], "in-stairs": [[11.9, 0, 1.3, 0]], "in-table-inn": [[3.2, 0, 5.2, 0], [3.2, 0, 7.6, 0], [9.8, 0, 5.4, 0]], "in-chair": INN.map((q) => q.spot), "in-rug": [[7, 0, 3, 0]], "in-drawers": [[12.6, 0, 5.4, -E]], "in-plant": [[12.5, 0, 8.4, 0], [9.4, 0, 0.5, 1]], "in-doormat": [[6.5, 0, 8.55, 0]] },
    hung: [["in-lamp", "n", 5.45, 1.7], ["in-picture-1", "n", 8.55, 1.8], ["in-window", "w", 5.2, 1.6], ["in-window", "w", 7.4, 1.6], ["in-lamp", "w", 1.8, 1.7], ["in-window", "e", 3.6, 1.6], ["in-window", "e", 7.2, 1.6], ["in-window", "s", 3, 1.6], ["in-window", "s", 10, 1.6]],
    fires: [hearth(7), ...[[3.2, 5.2], [3.2, 7.6], [9.8, 5.4]].map(([x, z]): [number, number, number, number] => [x - 0.0375, 1.02, z - 0.25, 0.13])],
    seats: [...INN.map((q) => q.seat), ...[1.6, 2.8, 4].map((x): [number, number, number, number, number] => [x, 3.75, 0, x, 4.4])],
    folk: [{ id: "rosa", name: "로자", x: 3, z: 1.9, yaw: S, lines: ["난롯가에 앉아 몸 좀 녹이고 가.", "위층 손님방은 아직 고치는 중이야.", "길이 다시 열리면 손님이 많아지겠지."] }],
    notes: [[11.9, 2.6, 0.9, "계단", "위층은 고치는 중이다"]],
  },
  {
    id: "town-smithy", name: "대장간", w: 10, d: 8, door: 6.6, floor: "stone", wall: "brick",
    set: { "in-forge": [[2.2, 0, 0.68, 0]], "in-anvil": [[2.6, 0, 3.3, 0]], water: [[0.65, 0, 3, 0.2]], "in-arms": [[6, 0, 0.3, 0], [8.2, 0, 0.3, 0]], "in-ingots": [[9.4, 0, 2.6, -E], [0.55, 0, 5.8, E]], "in-workbench": [[9.5, 0, 5, -E]], barrel: [[0.6, 0, 7.2, 0.4]], "in-doormat": [[6.6, 0, 7.55, 0]] },
    hung: [["in-tools", "w", 4.6, 1.7], ["in-window", "w", 6.7, 1.7], ["in-lamp", "n", 4.6, 1.8], ["in-window", "e", 3.6, 1.7], ["in-lamp", "e", 6.6, 1.7], ["in-window", "s", 3, 1.6]],
    fires: [[2.2, 0.9, 0.8, 0.5]],
    folk: [{ id: "bram", name: "브람", x: 2.6, z: 2.35, yaw: S, lines: ["쇠는 뜨거울 때 두드려야지.", "광석이 들어오면 연장도 갈아 주겠네.", "불 가까이 오지 말게. 뜨거워."] }],
    notes: [[7.1, 0.3, 1.6, "무기 걸이", "잘 닦아 둔 칼이 나란히 서 있다"]],
  },
  {
    id: "town-carpenter", name: "목공소", w: 10, d: 8, door: 3.4, floor: "plank", wall: "log",
    set: { "in-lumber": [[1.8, 0, 0.45, 0], [4.6, 0, 0.45, 0]], "in-workbench": [[6.4, 0, 3.4, 0]], "in-frame": [[8.6, 0, 6.4, 0.5], [0.8, 0, 5.4, E]], log: [[7.6, 0, 0.6, 0.1], [8.4, 0, 0.7, 0.9], [9.2, 0, 0.6, 0.3]], "in-kitchen": [[9.55, 0, 3, -E]], "in-plant": [[0.5, 0, 7.4, 0]], "in-doormat": [[3.4, 0, 7.55, 0]] },
    hung: [["in-tools", "n", 7.6, 1.8], ["in-tools", "w", 3.2, 1.7], ["in-window", "w", 5.4, 1.6], ["in-lamp", "w", 1.6, 1.7], ["in-window", "e", 5.2, 1.6], ["in-window", "s", 6.4, 1.6]],
    fires: [],
    folk: [{ id: "tobin", name: "토빈", x: 6.4, z: 2.4, yaw: S, lines: ["나뭇결을 보면 어디를 잘라야 할지 보여.", "소나무는 가볍고, 참나무는 오래가.", "톱밥 조심해. 미끄러워."] }],
    notes: [[3.2, 0.45, 2, "목재", "참나무, 소나무, 벚나무 판자가 종류별로 쌓여 있다"]],
  },
  {
    id: "town-museum", name: "박물관", w: 13, d: 10, door: 6.5, floor: "tile", wall: "blue",
    set: { "in-bones": [[6.5, 0, 4.4, 0]], "in-case-0": [[2, 0, 1, 0], [11, 0, 7.6, -E]], "in-case-1": [[6.5, 0, 0.9, 0], [11, 0, 4.8, -E]], "in-case-2": [[11, 0, 1, 0], [2, 0, 4.6, E]], "in-vase": [[4.2, 0, 0.7, 0], [8.8, 0, 0.7, 0], [0.7, 0, 9.3, 0], [12.3, 0, 9.3, 0]], "in-desk": [[2.6, 0, 7.6, 0]], "in-rug-blue": [[6.5, 0, 7.4, 0]], "in-doormat": [[6.5, 0, 9.55, 0]] },
    hung: [["in-map", "n", 4.2, 2], ["in-picture-0", "n", 8.8, 2], ["in-window-tall", "w", 2.6, 1.6], ["in-window-tall", "w", 6.6, 1.6], ["in-window-tall", "e", 3, 1.6], ["in-window-tall", "e", 6.3, 1.6], ["in-window-tall", "s", 3, 1.6], ["in-window-tall", "s", 10, 1.6]],
    fires: [],
    folk: [{ id: "edith", name: "에디스", x: 2.6, z: 6.6, yaw: S, lines: ["아직 빈 진열장이 많아요. 천천히 채워 가려고요.", "가운데 뼈는 아주 오래전 날개 달린 짐승이래요.", "신기한 것을 찾으면 꼭 보여 주세요."] }],
    notes: [[6.5, 4.4, 1.6, "커다란 뼈", "옛날에 이 산에 살던 짐승의 뼈"], [2, 1, 0.8, "광석", "산에서 나온 색색의 돌"], [6.5, 0.9, 0.8, "낡은 검", "손잡이만 남았던 것을 다시 맞췄다"], [2, 4.6, 0.8, "옛 그릇", "이 마을에 처음 살던 사람들이 쓰던 그릇"]],
  },
  home("town-home-0", "파란 지붕 집", "in-bed", "in-rug-blue", "white", false, {}),
  home("town-home-1", "붉은 지붕 집", "in-bed-red", "in-rug", "sage", true, { "in-bed-kid": [[6.95, 0, 5.4, 0]], "in-books": [[7.64, 0, 2.9 - 0.02, -E]].slice(1) as Spot[] }),
  home("town-home-2", "보라 지붕 집", "in-bed-violet", "in-rug", "sand", false, {}),  {
    id: "ranch-house", name: "목장 주인의 집", w: 9, d: 7, door: 3, floor: "plank", wall: "log",
    set: { "in-bed": [[1, 0, 1.4, 0]], "in-drawers": [[2.6, 0, 0.4, 0]], "in-hearth": [[4.8, 0, 0.42, 0]], "in-wardrobe": [[7.6, 0, 0.42, 0]], "in-table": [[6.2, 0, 4.2, 0]], "in-chair": RANCHER.map((q) => q.spot), "in-kitchen": [[8.55, 0, 3, -E]], "town-sacks": [[8.2, 0, 6.2, 0.4]], "in-plant": [[0.5, 0, 6.4, 0]], "in-rug-green": [[3.4, 0, 3, 0]], "in-doormat": [[3, 0, 6.55, 0]] },
    hung: [["in-window", "n", 2.6, 1.75], ["in-picture-0", "n", 6.2, 1.8], ["in-window", "w", 3, 1.6], ["in-lamp", "w", 5.4, 1.7], ["in-window", "e", 5, 1.6], ["in-window", "s", 6.2, 1.6]],
    fires: [hearth(4.8)], seats: RANCHER.map((q) => q.seat),
    notes: [[2.6, 0.4, 0.6, "서랍장", "양털로 짠 양말이 가득하다"]],
  },
  {
    id: "ranch-barn", name: "외양간", w: 12, d: 10, door: 6, floor: "plank", wall: "log",
    set: { "ranch-bales": [[1.5, 0, 1.2, 0], [10.4, 0, 1.2, 0.05]], "ranch-bale": [[3.4, 0, 0.7, 0], [10.9, 0, 9.3, E]], "ranch-heap": [[6, 0, 1.2, 0.3]], "ranch-trough": [[1.1, 0, 4.4, E], [10.9, 0, 4.6, E]], "ranch-cans": [[11.2, 0, 7.4, 0.2]], "ranch-cart": [[2.2, 0, 7.4, 0.15]], barrel: [[8.4, 0, 0.6, 0.3]], "in-doormat": [[6, 0, 9.55, 0]] },
    hung: [["in-tools", "n", 3.6, 1.9], ["in-window", "n", 8.2, 1.9], ["in-window", "w", 3, 1.7], ["in-window", "w", 7, 1.7], ["in-lamp", "w", 5.2, 1.8], ["in-window", "e", 3, 1.7], ["in-lamp", "e", 5.8, 1.8], ["in-window", "s", 3, 1.7], ["in-window", "s", 9, 1.7]],
    fires: [],
    notes: [[6, 1.2, 1, "건초 더미", "여름에 베어 말린 풀 냄새가 난다"], [1.1, 4.4, 0.9, "건초통", "건초가 넉넉히 담겨 있다"]],
  },
];
// 붉은 지붕 집은 아이 침대가 책장 자리에 있다
{ const q = ROOMS.find((r) => r.id === "town-home-1")!; delete q.set["in-books"], delete q.set["in-plant"], (q.notes = [[6.95, 5.4, 0.9, "아이 침대", "베개 밑에 나무 칼이 숨겨져 있다"]]); }

export const originOf = (i: number): [number, number] => [ROOM0 + i * APART, TOP];
export const LAST = ROOM0 + ROOMS.length * APART;
/** 그 자리의 방 번호. 방이 아니면 -1. */
export const roomAt = (x: number): number => (x < ROOM0 - APART / 2 ? -1 : Math.min(ROOMS.length - 1, Math.floor((x - ROOM0 + APART / 2) / APART)));
/** 지붕 밑인가. 비와 바람과 추위가 들지 않는다. */
export const roofed = (x: number): boolean => x > ROOM0 - APART / 2;
/** 방의 바닥이 아닌 데는 높은 땅으로 쳐서, 떨어진 것도 안으로 돌아온다. */
export const outsideRoom = (x: number, z: number): boolean => { const i = roomAt(x); if (i < 0) return true; const [ox, oz] = originOf(i), r = ROOMS[i]; return x < ox || z < oz || x > ox + r.w || z > oz + r.d; };
/** 벽 넷. 위로도 넘지 못한다. */
export const wallsOf = (i: number): { p: [number, number][]; lo: number; hi: number; off: boolean }[] => {
  const [x, z] = originOf(i), { w, d } = ROOMS[i], box = (a: number, b: number, c: number, e: number) => ({ p: [[a, b], [c, b], [c, e], [a, e]] as [number, number][], lo: 0, hi: 99, off: false });
  return [box(x - 0.8, z - 0.8, x + w + 0.8, z), box(x - 0.8, z + d, x + w + 0.8, z + d + 0.8), box(x - 0.8, z, x, z + d), box(x + w, z, x + w + 0.8, z + d)];
};
/** 방과 바깥을 잇는 문, 안에 있는 사람, 의자, 살펴볼 것. farmDoor는 농장 집의 문 앞이다. */
export const roomPlaces = (farmDoor: { x: number; z: number } | null): Place[] => ROOMS.flatMap((r, i) => {
  const [x, z] = originOf(i), land = LANDS.find((l) => l.houses.some((q) => q.model === r.id)), h = land?.houses.find((q) => q.model === r.id), out = land && h ? [land.at[0] + h.door[0], land.at[1] + h.door[1]] : farmDoor && [farmDoor.x, farmDoor.z];
  if (!out) return [];
  // 대장간과 목공소는 문이 동쪽을 본다
  const [fx, fz] = h ? [Math.sin(h.spot[3]), Math.cos(h.spot[3])] : [0, 1];
  return [
    { kind: "road", way: "in", x: out[0], z: out[1], r: 0.55, name: r.name, to: [x + r.door, z + r.d - 1, 0] },
    { kind: "road", way: "out", x: x + r.door, z: z + r.d - 0.1, r: 0.6, name: land?.name ?? "농장", to: [out[0] + fx * 0.75, out[1] + fz * 0.75, Math.atan2(-fx, -fz)] },
    ...(r.folk ?? []).map((q): Place => ({ kind: "folk", x: x + q.x, z: z + q.z, r: q.shop ? 1.3 : 0.32, name: q.name, id: q.id, ...(q.shop && { shop: q.shop as ShopId }) })),
    ...(r.seats ?? []).map((q): Place => ({ kind: "seat", x: x + q[0], z: z + q[1], r: 0.28, name: "의자", to: [x + q[3], z + q[4], q[2]] })),
    ...(r.notes ?? []).map((q, k): Place => ({ kind: "board", x: x + q[0], z: z + q[1], r: q[2], name: q[3], id: `${r.id}:${k}` })),
  ];
});
export const ROOM_NOTES: Record<string, string[]> = Object.fromEntries(ROOMS.flatMap((r) => (r.notes ?? []).map((q, k) => [`${r.id}:${k}`, [q[3], q[4]]])));
/** 농장의 집에 처음부터 있는 가구: 물건, 자리(방의 좌표), 각도. */
const START: [Item, number, number, number][] = [["bed", 1, 1.4, 0], ["hearth", 4.7, 0.42, 0], ["table", 6.6, 3.6, 0], ["chair", 6.6, 2.68, 0], ["sconce", 0, 5.4, E]];
/** 가구를 놓는 집. 모양(forms)은 모델에서 잰 것을 부르는 쪽이 준다. */
export const homeOf = (forms: Record<string, Form>): Home => {
  const [x, z] = originOf(0), r = ROOMS[0];
  return { x0: x, z0: z, x1: x + r.w, z1: z + r.d, door: x + r.door, windows: r.hung.map(([, w, u]) => [w, u + (w === "n" || w === "s" ? x : z), 0.66]), forms, start: START.map(([k, a, b, turn]) => ({ k, x: x + a, z: z + b, turn })) };
};
/** 가구로 놓을 수 있는 모델들. */
export const WARES = [...new Set(ALL.flatMap((k) => (ITEM[k].furn ? [ITEM[k].furn!.model] : [])))];
/** 거리와 건물 안의 사람 모두. where는 있는 지역이다 (lands.ts의 번호나 방의 번호). at은 세계의 좌표. */
export const EVERYONE: { q: Folk; where: number; at: [number, number] }[] = [...LANDS.flatMap((l) => l.folks.map((q) => ({ q, where: l.id, at: [l.at[0] + q.x, l.at[1] + q.z] as [number, number] }))), ...ROOMS.flatMap((r, i) => (r.folk ?? []).map((q) => ({ q, where: i, at: [originOf(i)[0] + q.x, originOf(i)[1] + q.z] as [number, number] })))];
