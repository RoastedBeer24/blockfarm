// 마을과 목장 사람의 할 일: 어디에 서서 무엇을 하는가. 자리는 그 지역이나 방 안의 좌표이고, 첫 줄이 말을 걸거나 물건을 살 때 서는 자리다.
// 사이를 걸어가는 것은 sim/folk.ts, 동작은 rig.ts의 "일하는 사람"이 맡는다. yaw는 0이 북쪽, π가 남쪽, π/2가 서쪽이다.
export type Chore = "" | "wipe" | "write" | "tidy" | "sweep0" | "forge" | "plane" | "stir" | "strew" | "pray" | "crouch";
/** 자리, 보는 쪽, 하는 일, 머무는 시간(초). */
export type Task = [x: number, z: number, yaw: number, clip: Chore, secs: number];
const N = 0, S = Math.PI, W = Math.PI / 2, E = -Math.PI / 2;
export const ROUTINES: Record<string, { tasks: Task[]; pace?: number }> = {
  // 거리: 휴고는 광장을 쓸고, 니나는 놀러 다닌다
  hugo: { pace: 0.85, tasks: [[34.6, 30.6, 0.8, "sweep0", 14], [31.6, 30.8, 0.2, "sweep0", 16], [35.4, 23.2, 1.2, "sweep0", 14], [33.4, 28.4, 0.9, "", 9]] },
  nina: { pace: 1.7, tasks: [[25.2, 31.2, -0.9, "", 5], [27.4, 27.6, -1, "strew", 9], [27.3, 20.4, 0.5, "crouch", 11], [31.8, 29.2, 0.5, "", 6]] },
  // 가게와 집 안
  helen: { tasks: [[7.2, 2.6, S, "wipe", 12], [3.9, 1.3, N, "tidy", 11], [8.3, 1.3, N, "tidy", 10], [6.1, 1.3, N, "tidy", 9]] },
  oscar: { tasks: [[2.6, 2, S, "write", 18], [1.3, 1.3, N, "tidy", 9], [3.1, 1.3, N, "tidy", 9]] },
  selma: { pace: 1, tasks: [[6.7, 3, S, "", 9], [5, 3.1, N, "pray", 16], [2.6, 2.3, N, "tidy", 9], [7.4, 2.3, N, "tidy", 9]] },
  rosa: { tasks: [[3, 1.9, S, "wipe", 14], [1.7, 1.7, N, "tidy", 9], [3.9, 1.7, N, "tidy", 8], [7, 1.7, N, "stir", 12]] },
  bram: { tasks: [[2.6, 2.35, S, "forge", 16], [2.2, 2.1, N, "stir", 9], [6, 1.3, N, "tidy", 9]] },
  tobin: { tasks: [[6.4, 2.4, S, "plane", 16], [1.8, 1.7, N, "tidy", 9], [4.6, 1.7, N, "tidy", 8]] },
  edith: { tasks: [[2.6, 6.6, S, "write", 18], [2, 2.2, N, "wipe", 10], [6.5, 2, N, "wipe", 10], [9.9, 4.8, E, "wipe", 9]] },
  // 목장
  marta: { tasks: [[25.7, 20.2, S, "", 9], [24, 19.8, N, "tidy", 11], [27.4, 15.2, N, "strew", 9]] },
  finn: { tasks: [[34.6, 26.4, W, "", 7], [36, 27.6, E, "strew", 10], [45.2, 20.2, E, "tidy", 12], [36, 24.6, E, "strew", 9]] },
};
