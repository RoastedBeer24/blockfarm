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
});
