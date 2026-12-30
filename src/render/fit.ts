// 모자와 머리의 어울림: 조합마다 손으로 맞추지 않고 입힐 때 잰다.
// 머리카락의 부피를 재서 모자는 거기에 맞춰 크기와 높이를 바꾸고, 모자 속에 들어갈 머리카락은 그 안으로 눌러 넣는다.
// 그래서 민머리에서는 작고 낮게 앉고, 부푼 머리도 모자를 뚫고 나오지 않는다. 새 머리나 모자를 더하면 HATS에 한 줄이면 된다.
import * as THREE from "three";
import { OUTLINE } from "./models";

/** 목의 높이 (단위. 16이 한 칸). 몸의 뼈대와 같다. */
const N = 18, U = 16;
interface Hat {
  /** shell은 뒤통수까지 감싸는 것, cap은 정수리에 얹는 것, ring은 두르는 띠, perch는 머리 위로 솟은 것. */
  kind: "shell" | "cap" | "ring" | "perch";
  /** 이 높이(목에서)부터 위의 머리카락은 속으로 들어간다. */
  from: number;
  /** 속의 반폭: 옆, 앞, 뒤, 위. */
  x: number; front: number; back: number; top: number;
}
const CAP: Hat = { kind: "cap", from: 9.4, x: 5.9, front: 6.1, back: 5.9, top: 11.6 };
export const HATS: Record<string, Hat> = {
  "hat-hood": { kind: "shell", from: 0.8, x: 6.7, front: 6.6, back: 6.5, top: 11.8 },
  "hat-helm": { kind: "shell", from: 3, x: 6.6, front: 6.4, back: 6.4, top: 11.8 },
  "hat-straw": CAP, "hat-witch": CAP, "hat-feather": CAP, "hat-beret": CAP, "hat-tricorn": CAP, "hat-elf": CAP, "hat-scarf": { ...CAP, from: 8.8 },
  "pin-band": { kind: "ring", from: 0, x: 0, front: 0, back: 0, top: 0 }, "pin-braidband": { kind: "ring", from: 0, x: 0, front: 0, back: 0, top: 0 },
  "hat-band": { kind: "ring", from: 0, x: 0, front: 0, back: 0, top: 0 }, "hat-flowers": { kind: "ring", from: 0, x: 0, front: 0, back: 0, top: 0 }, "hat-circlet": { kind: "ring", from: 0, x: 0, front: 0, back: 0, top: 0 },
  "hat-crown": { kind: "perch", from: 0, x: 0, front: 0, back: 0, top: 0 }, "hat-cat": { kind: "perch", from: 0, x: 0, front: 0, back: 0, top: 0 }, "hat-rabbit": { kind: "perch", from: 0, x: 0, front: 0, back: 0, top: 0 }, "hat-horns": { kind: "perch", from: 0, x: 0, front: 0, back: 0, top: 0 },
};
/** 모자를 그릴 때 본으로 삼은 머리의 부피: 옆 반폭, 앞뒤 반폭, 정수리의 높이. */
const MODEL = { x: 6.55, z: 6, top: 11.6 };
export interface Piece { name: string; bone: string; skin: THREE.BufferGeometry; hull: THREE.BufferGeometry }
const spots = (g: THREE.BufferGeometry) => g.attributes.position as THREE.BufferAttribute;
const mid = (l: number[], k: number) => l.sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))];

/** 꼬리는 치마와 망토 밖으로 나온다. 자락이 가장 벌어진 만큼 뒤로 물리고, 뿌리는 옷 속에 남긴다. */
function tails(pieces: Piece[]): void {
  const mine = pieces.filter((p) => p.bone === "tail" || p.bone === "tailEnd");
  if (!mine.length) return;
  let far = 0;
  for (const p of pieces) if (p.bone === "skirtB" || (p.bone === "back" && /cape|torn/.test(p.name))) sift(p, (x, y, z) => { if (Math.abs(x) * U < 2.6 && y * U > 2 && y * U < 9.5) far = Math.max(far, z * U); });
  const out = Math.min(3.4, Math.max(0, far - 3.2));
  if (out) for (const p of mine) for (const g of [p.skin, p.hull]) for (let a = spots(g), i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + (out * (p.bone === "tailEnd" ? 1 : Math.max(0, Math.min(1, (9.2 - a.getY(i) * U) / 2.2)))) / U);
}
/** 치마 위에 겹치는 자락: 하의, 상의, 허리 차례로 한 겹씩 바깥에 놓는다. 자락마다 벌어진 정도가 달라 그대로 두면 서로 뚫고 나온다. */
function hems(pieces: Piece[]): void {
  for (const [bone, s] of [["skirtF", -1], ["skirtB", 1]] as const) {
    const on = pieces.filter((p) => p.bone === bone), cut = (y: number) => Math.max(0, Math.min(39, Math.round(y * U * 2)));
    const reach = (l: Piece[]) => { const o = new Array<number>(40).fill(0); for (const p of l) sift(p, (_, y, z) => { const k = cut(y); o[k] = Math.max(o[k], z * s * U); }); return o; };
    const under = reach(on.filter((p) => p.name.startsWith("bottom-")));
    for (const slot of ["top-", "waist-"]) {
      const mine = on.filter((p) => p.name.startsWith(slot));
      if (!mine.length) continue;
      const was = reach(mine), need = was.map((v, k) => (v && under[k] ? Math.max(0, Math.min(3.6, under[k] + 0.3 - v)) : 0));
      if (need.some((v) => v > 0)) for (const p of mine) for (const g of [p.skin, p.hull]) for (let a = spots(g), i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + (s * Math.max(...[-1, 0, 1].map((d) => need[cut(a.getY(i)) + d] ?? 0))) / U);
      // 자락의 가운데가 아직 안쪽이면 통째로 조금 더 낸다
      const rest = Math.min(1.6, Math.max(0, ...reach(mine).map((v, k) => (v && under[k] ? under[k] + 0.25 - v : 0))));
      if (rest) for (const p of mine) for (const g of [p.skin, p.hull]) for (let a = spots(g), i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + (s * rest) / U);
      reach(mine).forEach((v, k) => (under[k] = Math.max(under[k], v)));
    }
  }
}
export function fit(pieces: Piece[], hide: string[]): void {
  hems(pieces), tails(pieces);
  const pins = pieces.filter((p) => /^pin-(feather|comb)/.test(p.name)), badge = pieces.filter((p) => /^pin-(bow|clip|flower|star|leaf)/.test(p.name)), bow = pieces.filter((p) => p.name === "pin-ribbon"), hat = pieces.filter((p) => p.name.startsWith("hat-") || p.name === "pin-band" || p.name === "pin-braidband"), ears = pieces.filter((p) => p.name.startsWith("ear-")), hair = pieces.filter((p) => /^(hair|bang|lock)-/.test(p.name) && !hide.includes(p.bone));
  // 등에 멘 것이 두꺼우면 긴 뒷머리는 그 바깥으로 흘러내린다. 어깨 위에서는 그대로고 아래로 갈수록 밀려난다
  const load = pieces.filter((p) => p.name.startsWith("extra-") && p.bone === "back"), tail = hair.filter((p) => p.bone === "hairBack" || p.bone === "hairEnd");
  if (load.length && tail.length) {
    const deep = (list: Piece[], up: number) => { let z = 0; for (const p of list) { const a = spots(p.skin); for (let i = 0; i < a.count; i++) if (a.getY(i) * U < N + up) z = Math.max(z, a.getZ(i) * U); } return z; };
    const near = Math.min(...tail.map((p) => { const a = spots(p.skin); let z = 99; for (let i = 0; i < a.count; i++) z = Math.min(z, a.getZ(i) * U); return z; }));
    const push = Math.max(0, Math.min(4.5, deep(load, 1) - near - 0.6));
    for (const p of tail) for (const g of [p.skin, p.hull]) {
      const a = spots(g);
      for (let i = 0; i < a.count; i++) {
        // 짐을 지나면 다시 몸 쪽으로 떨어진다
        const y = a.getY(i) * U - N, k = Math.max(0, Math.min(1, (3.5 - y) / 4)) * (1 - 0.75 * Math.max(0, Math.min(1, (-6 - y) / 8)));
        a.setZ(i, a.getZ(i) + (push * k) / U);
      }
    }
  }
  // 빛의 고리는 가장 높은 머리카락 위에 뜨고, 관자놀이의 날개는 옆머리 밖으로 나온다
  const halo = pieces.filter((p) => p.name === "horn-halo"), wings = pieces.filter((p) => p.name === "horn-wing");
  if (halo.length) {
    let high = 0;
    for (const p of hair) sift(p, (x, y, z) => { if (Math.hypot(x, z) * U < 6) high = Math.max(high, y * U - N); });
    const up = Math.min(4.5, Math.max(0, high + 0.9 - 15.2)) / U;
    if (up) for (const p of halo) for (const g of [p.skin, p.hull]) for (let a = spots(g), i = 0; i < a.count; i++) a.setY(i, a.getY(i) + up);
  }
  if (wings.length) {
    const out = under(wings, hair) / U;
    for (const p of wings) for (const g of [p.skin, p.hull]) for (let a = spots(g), i = 0; i < a.count; i++) a.setX(i, a.getX(i) + Math.sign(a.getX(i)) * out);
  }
  if (!hat.length && !ears.length && !pins.length && !badge.length && !bow.length) return;
  // 모자가 닿는 높이에서 머리의 반폭을 잰다. 삐친 가닥 하나에 끌려가지 않게 거의 바깥쪽 값을 쓴다
  const xs = [5.55], zs = [5.05], tops = [10.05], sides = [5.6];
  for (const p of hair) {
    const a = spots(p.skin);
    for (let i = 0; i < a.count; i++) {
      const x = Math.abs(a.getX(i)) * U, y = a.getY(i) * U - N, z = Math.abs(a.getZ(i)) * U;
      if (y > 7.6 && y < 11) xs.push(x), zs.push(z);
      if (y > 9.5 && x < 5 && p.bone !== "hairTop") tops.push(y);
      if (y > 2 && y < 7 && z < 2.5) sides.push(x);
    }
  }
  const bare = xs.length < 40, wide = bare ? Math.max(...xs) : mid(xs, 0.93), deep = bare ? Math.max(...zs) : mid(zs, 0.93), top = bare ? Math.max(...tops) : mid(tops, 0.9), side = sides.length < 12 ? 5.6 : mid(sides, 0.9);
  if (hat.length) {
    const h = HATS[hat[0].name] ?? CAP, big = h.kind === "ring" ? 1.32 : 1.04;
    const sx = Math.min(big, Math.max(0.86, wide / MODEL.x)), sz = Math.min(big, Math.max(0.86, deep / MODEL.z));
    // 머리가 낮으면 내려앉고, 솟은 것은 정수리를 따라 오르내린다
    const dy = h.kind === "perch" ? Math.max(-1.7, Math.min(3.4, top - MODEL.top)) : Math.min(0, Math.max(-1.15, (top - MODEL.top) * 0.8));
    for (const p of hat) for (const g of [p.skin, p.hull]) {
      const a = spots(g);
      for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * sx, a.getY(i) + dy / U, a.getZ(i) * sz);
    }
    if (h.kind === "shell" || h.kind === "cap") hair.forEach((p, n) => {
      // 같은 자리에 눌린 면끼리 다투지 않게 덩이마다 조금씩 다른 깊이로 넣는다
      const slack = (n % 9) * 0.022, flare = h.kind === "shell" ? 0.3 : 0.75;
      for (const [g, out] of [[p.skin, 0], [p.hull, OUTLINE * U]] as const) {
        const a = spots(g);
        for (let i = 0; i < a.count; i++) {
          const y = a.getY(i) * U - N, below = Math.max(0, h.from + dy - y), open = below * flare + out - slack;
          // 아래로 갈수록 풀려나 자연스레 퍼진다. 충분히 내려오면 제 모양 그대로다
          if (below > (h.kind === "shell" ? 9 : 5)) continue;
          let x = a.getX(i) * U, z = a.getZ(i) * U;
          x = Math.max(-h.x * sx - open, Math.min(h.x * sx + open, x));
          z = Math.max(-h.front * sz - open - (h.kind === "shell" ? 0 : 0.6), Math.min(h.back * sz + open, z));
          // 투구는 모서리를 깎은 여덟 모라 앞 모서리의 가닥은 조금 더 눌러 넣는다
          if (h.kind === "shell" && h.from > 2 && y > 8.6 + dy) (x = Math.max(-5.55 * sx, Math.min(5.55 * sx, x))), (z = Math.max(-5.4 * sz - slack, Math.min(5.4 * sz + slack, z)));
          a.setXYZ(i, x / U, below ? a.getY(i) : (N + Math.min(y, h.top + dy + out - slack)) / U, z / U);
        }
      }
    });
  }
  // 머리 장식은 그 자리의 머리카락 바로 위에 얹힌다
  if (pins.length) {
    const near = Math.min(...pins.flatMap((p) => { const a = spots(p.skin); return Array.from({ length: a.count }, (_, i) => Math.abs(a.getX(i))); })), out = Math.max(under(pins, hair, -4), 5.75 - near * U);
    for (const p of pins) for (const g of [p.skin, p.hull]) { const a = spots(g); for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) - out / U); }
  }
  if (badge.length) {
    // 앞을 보는 장식은 그 자리의 앞머리 바로 앞에 붙는다. 이마가 드러난 머리면 이마에 붙는다
    const rect = { x0: 99, x1: -99, y0: 99, y1: -99, z: -99 };
    for (const p of badge) for (let a = spots(p.skin), i = 0; i < a.count; i++) (rect.x0 = Math.min(rect.x0, a.getX(i))), (rect.x1 = Math.max(rect.x1, a.getX(i))), (rect.y0 = Math.min(rect.y0, a.getY(i))), (rect.y1 = Math.max(rect.y1, a.getY(i))), (rect.z = Math.max(rect.z, a.getZ(i)));
    let far = -5.1 / U;
    for (const p of hair) sift(p, (x, y, z) => { if (x > rect.x0 && x < rect.x1 && y > rect.y0 && y < rect.y1) far = Math.min(far, z); });
    for (const p of badge) for (const g of [p.skin, p.hull]) { const a = spots(g); for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + far - rect.z + 0.12 / U); }
  }
  if (bow.length) {
    // 뒤통수의 리본: 그 높이의 머리카락 가운데 가장 뒤로 나온 데에 단다
    let back = 5.05;
    for (const p of hair) { const a = spots(p.skin); for (let i = 0; i < a.count; i++) { const y = a.getY(i) * U - N; if (y > 5 && y < 11.5 && Math.abs(a.getX(i)) * U < 4) back = Math.max(back, a.getZ(i) * U); } }
    for (const p of bow) for (const g of [p.skin, p.hull]) { const a = spots(g); for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + (back - 6.5) / U); }
  }
  // 귀는 머리카락 밖으로 나온다
  const trinket = ears.filter((p) => TRINKET.has(p.name)), push = Math.max(trinket.length ? under(trinket, hair) : 0, Math.max(0, Math.min(2.4, side - 6.6))) / U;
  if (push) for (const p of ears) for (const g of [p.skin, p.hull]) {
    const a = spots(g);
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) + Math.sign(a.getX(i)) * push);
  }
}
/** 귀에 다는 작은 것. 조금만 묻혀도 부스러기처럼 보인다. */
const TRINKET = new Set(["ear-ring", "ear-stud", "ear-cuff"]);
/** 귀걸이가 머리카락에 묻히는 깊이: 귀걸이가 있는 자리를 지나는 머리카락의 가장 바깥까지. */
function under(ears: Piece[], hair: Piece[], least = 0): number {
  let y0 = 99, y1 = -99, z0 = 99, z1 = -99, x0 = 99;
  for (const p of ears) for (let a = spots(p.skin), i = 0; i < a.count; i++) (y0 = Math.min(y0, a.getY(i))), (y1 = Math.max(y1, a.getY(i))), (z0 = Math.min(z0, a.getZ(i))), (z1 = Math.max(z1, a.getZ(i))), (x0 = Math.min(x0, Math.abs(a.getX(i))));
  let far = 0;
  for (const p of hair) sift(p, (x, y, z) => { if (y > y0 && y < y1 && z > z0 && z < z1) far = Math.max(far, Math.abs(x)); });
  return Math.max(least, Math.min(3.4, (far - x0) * U - 0.12));
}
/** 조각의 면 위를 고루 짚는다. 가닥은 길어서 모서리만으로는 지나치는 것을 모른다. */
function sift(p: Piece, f: (x: number, y: number, z: number) => void): void {
  const a = spots(p.skin), at = p.skin.index, n = at ? at.count : a.count, v = (i: number) => (at ? at.getX(i) : i);
  for (let i = 0; i < n; i += 3) {
    const [q, r, s] = [v(i), v(i + 1), v(i + 2)];
    for (let b = 0; b <= 8; b++) for (let c = 0; c <= 8 - b; c++) {
      const m = b / 8, k = c / 8, o = 1 - m - k;
      f(a.getX(q) * o + a.getX(r) * m + a.getX(s) * k, a.getY(q) * o + a.getY(r) * m + a.getY(s) * k, a.getZ(q) * o + a.getZ(r) * m + a.getZ(s) * k);
    }
  }
}
