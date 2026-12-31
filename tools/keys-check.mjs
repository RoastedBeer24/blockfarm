// 창을 여닫고 키를 섞어 누르는 순서를 본다: 걷다가 가방, 겨누다 가방, 멈춤, 들기와 놓기, 연장 빠르게 바꾸기. 먼저 빌드한다. 40초쯤 걸린다.
//   node tools/keys-check.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), port = process.env.PORT ?? "4183";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", port, "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/play.html?yard`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 640, height: 420 } });
p.on("pageerror", (e) => (bad++, console.log("오류", e.message)));
await p.goto(`http://localhost:${port}/play.html?yard`, { timeout: 90000 }), await p.evaluate(() => window.__play.ready);
const T=ms=>p.waitForTimeout(ms),K=(k,d=60)=>p.keyboard.press(k,{delay:d});let bad=0;
const st=()=>p.evaluate(()=>{const g=__play,m=g.world.now.me;return {sp:+m.speed.toFixed(1),bag:g.bag.open,scr:g.front.screen,at:g.bag.at,hold:m.hold,act:m.act,shop:g.shop.at,st:!!g.station.at,ready:g.controls.ready,x:m.x,z:m.z}});
const ok=(n,c,v)=>{if(!c)bad++;console.log(c?"통과":"실패",n,c?"":JSON.stringify(v))};
const put=()=>p.evaluate(()=>{const g=__play,w=g.world.now,m=w.me;[m.x,m.z]=[16.4,23.6];if(m.hold>=0)w.free(m,w.bodies[m.hold]);g.bag.pick(0)});
await p.evaluate(()=>__play.begin());await T(700);await put();let s;
await p.keyboard.down("KeyW");await T(500);await K("Tab");await T(400);s=await st();ok("걷다가 가방",s.bag==="bag",s);await p.keyboard.up("KeyW");await K("Tab");await T(500);s=await st();ok("가방 닫으면 저절로 걷지 않는다",s.sp<.3&&!s.bag,s);
await p.keyboard.down("KeyQ");await T(300);await K("Tab");await T(300);await p.keyboard.up("KeyQ");await K("Tab");await T(500);s=await st();ok("겨누다 가방을 열면 거둔다",s.ready<0&&s.act==="none",s);
await K("Tab");await T(200);await K("Digit3");await T(200);s=await st();ok("가방에서 숫자키가 놀이에 새지 않는다",s.at===0,s);await K("Escape");await T(250);s=await st();ok("Esc는 가방만 닫는다",!s.bag&&!s.scr,s);
await K("KeyB");await T(250);s=await st();ok("B로 만들기",s.shop==="hand",s);await K("KeyB");await T(250);s=await st();ok("B로 닫기",!s.shop&&!s.bag,s);await K("KeyB");await T(200);await K("Tab");await T(250);s=await st();ok("만들기에서 Tab",!s.bag||s.shop===null,s);
if((await st()).bag)await K("Escape");await T(200);await K("Escape");await T(300);s=await st();ok("Esc로 멈춤",s.scr==="pause",s);await K("Tab");await T(200);s=await st();ok("멈춤에서 Tab은 무시",!s.bag&&s.scr==="pause",s);await K("Escape");await T(300);s=await st();ok("Esc로 이어하기",!s.scr,s);
await put();await p.evaluate(()=>{const g=__play,w=g.world.now,m=w.me;m.bag.crate=1;g.bag.sync(m);g.bag.pick(g.bag.slots.indexOf("crate"))});await T(250);await K("KeyG");await T(500);s=await st();ok("G로 꺼내 들기",s.hold>=0,s);
await K("Digit2");await T(300);await K("KeyG");await T(500);s=await st();ok("연장을 바꿔도 G로 내려놓기",s.hold<0,s);
await p.evaluate(()=>window.dispatchEvent(new Event("blur")));await p.keyboard.down("KeyD");await p.evaluate(()=>window.dispatchEvent(new Event("blur")));await T(500);s=await st();ok("창을 벗어나면 멈춘다",s.sp<.3,s);await p.keyboard.up("KeyD");
for(let i=0;i<14;i++)await K("Digit"+(1+i%5),10);await T(500);s=await p.evaluate(()=>[__play.bag.at,__play.world.now.me.tool]);ok("연장을 빠르게 바꿔도 맞는다",s[0]===s[1],s);
// 화면 돌리기: 누른 채 움직이면 돌고, 떼면 그대로, 톡 치면 처음 각도
const gz=()=>p.evaluate(()=>[__play.gaze.yaw,__play.gaze.pitch]),g0=await gz();
await p.mouse.move(200,200);await p.mouse.move(260,230);ok("그냥 움직이면 돌지 않는다",(await gz())[0]===g0[0],await gz());
await p.keyboard.down("Backquote");await p.mouse.move(460,300,{steps:5});const g1=await gz();ok("누르고 움직이면 돈다",Math.abs(g1[0]-g0[0])>0.8&&g1[1]>g0[1],g1);
await p.keyboard.up("Backquote");await p.mouse.move(100,100);await T(300);ok("떼면 그 각도로 남는다",(await gz())[0]===g1[0],await gz());
await K("Backquote",40);await T(2500);const g2=await gz();ok("톡 치면 처음 각도로 돌아온다",Math.abs(g2[0]-g0[0])<0.01&&Math.abs(g2[1]-g0[1])<0.01,g2);
// 하나뿐이던 키를 빼앗으면 맞바꾸고, 둘째 키는 그대로다
await p.evaluate(()=>{__play.front.go("pause",false);__play.front.go("keys")});await T(200);await p.click('[data-act="bind"][data-k="act"][data-at="0"]');await K("KeyG");await T(200);s=await p.evaluate(()=>[...document.querySelectorAll('[data-act=bind]')].filter(e=>["act","grab"].includes(e.dataset.k)).map(e=>e.textContent).join(" "));ok("키를 맞바꾼다",s==="G 오른쪽 클릭 F 없음",s);
console.log("실패",bad);await b.close();process.exit(bad ? 1 : 0);
