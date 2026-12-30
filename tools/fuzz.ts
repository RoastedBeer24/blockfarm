// 마구 조작하며 말이 안 되는 상태(깨진 숫자, 떠 있는 물건, 어긋난 저장…)를 찾는다. 50초 안에 끝난다.
//   npx tsx tools/fuzz.ts 씨앗 판수     여러 갈래로 나눠 함께 돌려도 된다. 끝에 []가 나오면 깨끗하다
import * as V from "../tests/village";
import { IDLE, KINDS, type Input } from "../src/sim/world";
import { ALL, ITEM } from "../src/sim/items";
import { packOf, RECIPES } from "../src/sim/craft";
import { WOODS } from "../src/sim/woods";
import { maxStamina, statsOf } from "../src/sim/growth";
const seed0=+process.argv[2], N=+process.argv[3]; if(!(N>0)) throw new Error("씨앗과 판수를 적는다: fuzz.ts 1 40"); const bad=new Map<string,number>(); const note=(k:string)=>bad.set(k,(bad.get(k)??0)+1);
const LAY=ALL.filter(k=>ITEM[k].tile||ITEM[k].floor||ITEM[k].rich);
const DEEDS=["harvest","plant","stoke","wash","draw","cook","coat","chop","mine","clear","shake","water","fill","ship","till","raze","place","stow","light","snuff","craft","sleep","lay","lay","swing","rot","dig"] as any[];
const t0=Date.now(); let slowest=0;
for(let s=seed0;s<seed0+N&&Date.now()-t0<50000;s++){
  let r=s*7919+13; const R=()=>((r=(r*48271)%2147483647),r/2147483647), I=(n:number)=>Math.floor(R()*n);
  const w:any=(V as any).village?.()?.w??(V as any).village?.()??(Object.values(V).find(v=>typeof v==="function") as any)(); const W=w.w??w; const p=W.players[0]??W.join(1,15,15);
  for(const k of ALL) p.bag[k]=6;
  for(const k of ["barrel","water","oil","pail","jar","crate","torch","campfire","boulder","spark","frost","bench","chest","log","saw"] as any[]) W.add(k,6+R()*18,6+R()*18);
  const sow=(W:any)=>{ let r=s*31+7; const R=()=>((r=(r*48271)%2147483647),r/2147483647);for(const [f,m,h,q] of [["branch","wood",.24,12],["stone-0","stone",.35,26],["stone-1","stone",.35,26],["rock","stone",.66,90],["bush","leaf",.8,1],["sign","wood",1.5,34],["mailbox","wood",1.27,34],["bin","wood",.66,80]] as any[]) W.addFixture(6+R()*18,6+R()*18,0,.3,h,m,q,{name:f,size:.85+R()*.3,turn:R()*6,blocks:[],once:true}); };
  sow(W);
  // 능력치도 저마다 다르게, 반은 미끄럽지 않은 몬스터로 (들고 던질 수 있게)
  p.stats=statsOf([0,0,0,0,0,0].map(()=>8+I(11))); p.stamina=maxStamina(p); p.points=6; const grippy=s%2===0;
  /** 세간의 수: 가방, 바닥, 상자, 세상에 있는 것. 만들지 않았는데 늘면 어디선가 복제된 것이다. */
  const KIN=ALL.filter(k=>ITEM[k].place), tally=(k:any)=>p.bag[k]+(W.shipped[k]??0)+W.loot.reduce((a:number,l:any)=>a+(l.kind===k&&l.t<1e8?l.n??1:0),0)+W.solid.reduce((a:number,b:any)=>a+(b.gone<=0?(packOf(b)===k?1:0)+(b.store?.[k]??0):0),0);
  let made=false; let had:Record<string,number>={}; let day=W.day;
  let keep:Partial<Input>={}; /** 앞서 잴 때도 떠 있던 것. 받치던 것이 막 없어진 순간은 다음에 다시 본다. */ const hung=new Map<number,number>();
  for(let n=0;n<60*60;n++){
    if(n%(8+I(30))===0) keep={mx:R()<.6?R()*2-1:0,mz:R()<.6?R()*2-1:0,run:R()<.4,wield:R()<.5?I(5):null,item:R()<.5?(R()<.3?"can":R()<.2?"bare":ALL[I(ALL.length)]) as any:null};
    const i:any={...IDLE,...keep}; const q=R();
    if(q<.05)i.use=true; else if(q<.08)i.grab=true; else if(q<.1)i.shove=true; else if(q<.11)i.roll=true; else if(q<.13)i.jump=true; else if(q<.19)i.deed=DEEDS[I(DEEDS.length)]; else if(q<.2)i.skill=I(3); else if(q<.205)i.craft={make:RECIPES[I(RECIPES.length)].make,count:1+I(3)};
    if(R()<.02){ const k=ALL[I(ALL.length)]; i.trade=[{toss:k},{sell:k},{back:k}][I(3)]; } if(R()<.004) i.raise=["str","dex","con","int","wis","cha"][I(6)];
    if(grippy) for(const b of W.solid) if(b.life) b.slips=false;
    if(n%20===0) had=Object.fromEntries(KIN.map(k=>[k,tally(k)])), day=W.day;
    i.pour=R()<.5; i.far=R()*6; i.aim=R()*6.28; i.at=[p.x+R()*3-1.5,p.z+R()*3-1.5];
    if(i.deed==="place")i.item=ALL.filter(k=>ITEM[k].place)[I(6)];
    if(i.deed==="lay"){i.item=LAY[I(LAY.length)]; i.to=[p.x+R()*8-4,p.z+R()*8-4];}
    const a=performance.now(); try{W.tick(new Map([[1,i]]));}catch(e:any){note("예외 "+e.message+" "+(e.stack?.split("\n")[1]??""));break;} const dt=performance.now()-a; if(n>30&&dt>slowest)slowest=dt;
    if(n%20===19&&W.day===day&&!W.events.some((e:any)=>e.type==="made"||e.type==="logs"||e.type==="broke")) for(const k of KIN) if(tally(k)>had[k]&&!made) note("복제 "+k);
    made=n%20===19?false:made||W.events.some((e:any)=>e.type==="made"||e.type==="grow"||e.type==="logs"||e.type==="felled"||e.type==="broke"||e.type==="lightning");
    for(const k of KIN) if((p.worn[k]?.length??0)>p.bag[k]) note("쓰던 것이 가진 것보다 많다 "+k);
    if(n%10)continue;
    for(const v of [p.x,p.y,p.z,p.health,p.stamina])if(!Number.isFinite(v))note("사람 숫자");
    if(p.stamina<0||p.stamina>maxStamina(p)+1e-6)note("스태미나 "+p.stamina.toFixed(0));
    if(p.hold>=0&&W.bodies[p.hold].by!==1)note("든 것 어긋남 "+W.bodies[p.hold].kind); if(p.can<0||p.can>20)note("물뿌리개 "+p.can);
    for(const k of ALL)if(p.bag[k]<0||!Number.isInteger(p.bag[k]))note("가방 "+k);
    for(const b of W.solid){ if(b.by&&p.hold!==b.id)note("손에 없는데 들린 것 "+b.kind); if(b.gone>0)continue;
      for(const v of [b.x,b.y,b.z,b.vx,b.vy,b.vz,b.mass])if(!Number.isFinite(v))note("물건 숫자 "+b.kind);
      if(b.fill&&(b.fill.kg<-1e-6||b.fill.kg>b.cap+1e-6||Math.abs(b.mass-KINDS[b.kind as "jar"].mass*WOODS[(b.wood??"oak") as "oak"].mass-b.fill.kg)>1e-6))note("담긴 양 "+b.kind+" "+b.fill.kg.toFixed(2));
      if(b.y<-0.01||b.y>12)note("높이 "+b.kind+" "+b.y.toFixed(1));
      if(b.y>0.05&&!b.by&&!b.vy&&!b.vx&&!b.vz&&!b.life&&!(b.still>0)&&!(b.fly>0)&&W.under(b.x,b.z,b.y,b)<b.y-0.05){ if(hung.get(b.id)===b.y)note("떠 있음 "+b.kind); hung.set(b.id,b.y); } else hung.delete(b.id); }
    for(const b of W.tiles) if(b.gone<=0&&(W.tileAt(b.x,b.z)!==b||(b.fix.blocks.length&&b.fix.blocks.every((q:any)=>q.off)))&&!(b.fix.name==="gate"&&b.open)) note("지은 것 어긋남 "+b.fix.name);
    for(const b of W.tiles) if(b.gone<=0&&((b.fix.name==="mulch")!==!!W.plotAt(b.x,b.z)||(b.fix.name==="mulch"&&W.plotAt(b.x,b.z).rich)||(b.brew&&W.binOf(b).all>30))) note("거름 어긋남 "+b.fix.name);
    for(const l of W.loot)if(!Number.isFinite(l.x+l.y+l.z)||l.y<-0.01)note("전리품");
    if(W.puddles.length>140)note("웅덩이 많음"); for(const q of W.puddles)if(!Number.isFinite(q.x+q.z+q.r+q.t+(q.ice??0)+(q.cold??0)))note("웅덩이 숫자");
    if(n%600===590){ const a=(Object.values(V).find(v=>typeof v==="function") as any)(), O=a.w??a; if(!O.players.length)O.join(1,15,15); sow(O); try{O.load(JSON.parse(JSON.stringify(W.save()))); const x=W.rooted().map((b:any)=>[b.gone>0,b.gone<=0&&!!b.stump,b.gone<=0&&!!b.burnt].join()).join("|"),y=O.rooted().map((b:any)=>[b.gone>0,b.gone<=0&&!!b.stump,b.gone<=0&&!!b.burnt].join()).join("|"); if(x!==y)note("저장 붙박이"); if(JSON.stringify([W.save().tiles,W.floors])!==JSON.stringify([O.save().tiles,O.floors])) note("저장 짓기"); }catch(e:any){note("저장 "+e.message+(e.stack?.split("\n")[1]??""));} }
  }
}
console.log(seed0,((Date.now()-t0)/1000).toFixed(0)+"초","가장 느린 틱",slowest.toFixed(1)+"ms",JSON.stringify([...bad],null,0));
