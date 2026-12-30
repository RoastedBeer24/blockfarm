// 인물 탭: 능력치와 기술 레벨. 무엇이 어디에 쓰이는지도 함께 적는다.
import { levelOf, maxHealth, maxStamina, might, mod, MOST_STAT, needs, SKILLS, STATS, TOP } from "../sim/growth";
import { type Calling, CLASSES, FEATS, type Origin, ORIGINS } from "../sim/calling";
import type { World } from "../sim/world";
import { signed } from "./menu";

export function sheet(w: World): string {
  const p = w.me;
  const c: Calling | null = p.calling ? CLASSES[p.calling] : null, o: Origin | null = p.origin ? ORIGINS[p.origin] : null;
  return (c || o ? `<div class="line">${c ? `<span>직업 <b>${c.name}</b> ${c.trait}: ${c.effect}</span>` : ""}${o ? `<span>출신 <b>${o.name}</b> ${FEATS[o.feat][0]}: ${FEATS[o.feat][1]}</span>` : ""}</div>` : "") + `<div class="line"><span>체력 <b>${Math.ceil(p.health)} / ${maxHealth(p)}</b></span><span>스태미나 <b>${maxStamina(p)}</b></span><span>들 수 있는 무게 <b>${p.stats.str * 4}kg까지</b></span><span>무기 피해 <b>${Math.round(might(p) * 100)}%</b></span></div>`
    + (p.points ? `<div class="line"><b>남은 능력치 점수 ${p.points}</b></div>` : "")
    + `<div class="stats">${STATS.map(([k, n, about]) => `<div><b>${n}</b><i>${p.stats[k]}</i><u>${signed(mod(p.stats[k]))}</u>${p.points && p.stats[k] < MOST_STAT ? `<button data-raise="${k}" aria-label="${n} 올리기">+</button>` : "<span></span>"}<small>${about}</small></div>`).join("")}</div>`
    + SKILLS.map(([k, n, about]) => {
      const xp = p.skills[k], l = levelOf(xp), from = needs(l), to = needs(l + 1);
      return `<div class="skill"><b>${n}</b><span>${l}레벨</span><div class="meter"><s style="--k:${l >= TOP ? 1 : (xp - from) / (to - from)}"></s></div><em>${l >= TOP ? "최고 레벨" : `${xp - from} / ${to - from}`}</em><small>${about}</small></div>`;
    }).join("");
}
