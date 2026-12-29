import { beforeEach, describe, expect, it, vi } from "vitest";
const disk = new Map<string, string>();
let full = false;
beforeEach(() => {
  disk.clear(), (full = false), vi.resetModules();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null, removeItem: (k: string) => void disk.delete(k),
    setItem: (k: string, v: string) => { if (full) throw new Error("가득 참"); disk.set(k, v); },
  });
});
const open = () => import("../src/play/options");
describe("설정과 저장 공간", () => {
  it("공간이 가득 차면 방금 저장한 것이 남아 있던 옛것보다 먼저 나온다", async () => {
    const o = await open();
    o.store.set("a", "옛것"), (full = true), o.store.set("a", "새것");
    expect([o.store.get("a"), o.kept]).toEqual(["새것", false]);
    full = false;
    // 다른 것을 저장했다고 잃을 것이 없어진 것은 아니다
    o.store.set("b", "1"), expect(o.kept).toBe(false);
    o.store.set("a", "더 새것"), expect([o.store.get("a"), disk.get("a"), o.kept]).toEqual(["더 새것", "더 새것", true]);
  });
  it("망가진 설정이 적혀 있어도 처음 값으로 시작한다", async () => {
    for (const bad of ["null", "5", "[]", "{", '{"volume":"크게","sharp":9,"shake":1,"bind":{"up":"KeyW","down":null,"left":[3,"KeyQ"]}}', '{"bind":null}', '{"bind":7}']) {
      disk.set("blockfarm-options", bad), vi.resetModules();
      const { options: q, ACTIONS } = await open();
      expect([q.volume, q.sharp, q.shake], bad).toEqual([0.7, 2, true]);
      for (const [a] of ACTIONS) expect(Array.isArray(q.bind[a]) && q.bind[a].every((k) => typeof k === "string"), `${bad} ${a}`).toBe(true);
    }
  });
  it("멀쩡한 설정은 그대로 읽는다", async () => {
    disk.set("blockfarm-options", '{"volume":0,"sharp":1,"help":false,"bind":{"up":["KeyT"]}}');
    const { options: q } = await open();
    expect([q.volume, q.sharp, q.help, q.bind.up]).toEqual([0, 1, false, ["KeyT"]]);
  });
  it("키를 어떻게 바꿔도 누를 수 없는 조작이 생기지 않는다", async () => {
    const { options: q, ACTIONS, rebind } = await open(), codes = ACTIONS.flatMap(([, , k]) => k).concat("KeyT", "KeyY", "Mouse3");
    let r = 7;
    const dice = (n: number) => (r = (r * 48271) % 2147483647) % n;
    for (let i = 0; i < 4000; i++) {
      rebind(ACTIONS[dice(ACTIONS.length)][0], dice(2), codes[dice(codes.length)]);
      const all = ACTIONS.flatMap(([a]) => q.bind[a]);
      expect(ACTIONS.filter(([a]) => !q.bind[a].length || q.bind[a].length > 2 || q.bind[a].some((k) => !k)).map(([a]) => a), `${i}번째`).toEqual([]);
      expect(new Set(all).size).toBe(all.length);
    }
    expect(rebind("up", 0, q.bind.up[0])).toBe("");
  });
  it("앞 판에서 잃은 키는 돌려준다", async () => {
    disk.set("blockfarm-options", '{"bind":{"right":[],"act":["KeyF","KeyD"],"shove":[]}}');
    const { options: q } = await open();
    expect([q.bind.right, q.bind.shove]).toEqual([["ArrowRight"], ["KeyV"]]);
  });
});
