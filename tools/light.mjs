// 조작을 보는 점검에서 그림을 가볍게 그린다. 그래픽 카드가 없는 컴퓨터에서 한 장에 0.4초씩 걸리면 짧게 누른 키가 어긋난다.
// 픽셀을 재거나 사진을 찍기 전에는 light(p, false)로 되돌린다.
export const light = (p, on = true) => p.evaluate((on) => {
  const r = window.__play.renderer;
  (window.__sharp ??= r.getPixelRatio()), r.setPixelRatio(on ? 0.3 : window.__sharp), (r.shadowMap.enabled = !on);
}, on);
