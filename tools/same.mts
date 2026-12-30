// 같은 입력으로 돌린 세상의 상태를 지문으로 찍는다. 계산을 빠르게 고칠 때 앞뒤를 견준다.
//   npx tsx tools/same.mts <고치기 전 폴더>, 그다음 npx tsx tools/same.mts <저장소 폴더>
import { createHash } from "node:crypto";
const root=process.argv[2];const {World,IDLE}=await import(root+"/src/sim/world.ts");const {Pond}=await import(root+"/src/sim/pond.ts");
const K=["jar","pail","crate","barrel","water","oil","boulder","stone","rock","log","chest","bench","saw","sign","branch","torch","bin"];
const box=(x0:number,z0:number,x1:number,z1:number,hi:number)=>({p:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],lo:0,hi});
// 나중에 더한 칸은 앞의 것에 없으므로 빼고 견준다
const NEW=new Set(["visit","called","spoiled","tracks","scare"]);
let seed=5;const R=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
for(let round=0;round<8;round++){
 const pond=new Pond([{x:10,z:10,r:3.5}]),w=new World({w:34,h:34,high:(x:number)=>x>28,blocks:[box(13,4,13.4,12,2),box(4,15,9,15.3,.8)],pond,zones:[{name:"",x0:15,z0:15,x1:27,z1:30,foe:"slime",max:4,every:3}]} as never);
 const ps=[w.join(1,14.5,14),w.join(2,18,20)];(w as any).pond=pond;if(round%3===1)w.ice=1;w.giveArms();w.teachAll();for(const p of ps)p.sets.sword=["dash","spin","pommel"];
 for(let i=0;i<60;i++){const b=w.build(K[Math.floor(R()*K.length)],2+R()*25,2+R()*30,0);[b.x,b.z]=w.walls.settle(b.x,b.z,b.r,b.y,b.h)}
 const h=createHash("sha1");
 for(let n=0;n<60*20;n++){const m=new Map();for(const p of ps)m.set(p.id,{...IDLE,mx:Math.cos(n/70+round+p.id),mz:Math.sin(n/50*p.id),run:R()<.5,use:R()<.06,grab:R()<.02,shove:R()<.02,jump:R()<.03,roll:R()<.01,skill:R()<.02?Math.floor(R()*3):-1,aim:R()*6,far:R()*6});
  w.tick(m);for(const p of ps)p.health=Math.max(p.health,60);if(n%60===0)h.update(JSON.stringify(w.snapshot(),(k,v)=>NEW.has(k)?undefined:v===Infinity?"inf":v).replaceAll('"foe":{','"life":{'))}
 console.log(round,h.digest("hex").slice(0,16),w.solid.filter((b:any)=>(b.life??b.foe)&&b.gone<=0).length)}
