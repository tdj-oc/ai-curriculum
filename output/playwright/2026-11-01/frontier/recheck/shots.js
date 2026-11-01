const pw=require(require('os').homedir() + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');
const OUT='/mnt/nvme/local-llm-learning/output/playwright/2026-11-01/frontier/recheck';
(async()=>{for(const eng of ['chromium','firefox']){const b=await pw[eng].launch();
const c0=await b.newContext();const p0=await c0.newPage();await p0.goto('http://127.0.0.1:4181/');await p0.waitForTimeout(400);const IDS=await p0.evaluate(()=>window.LOCAL_AI_COURSE.modules.map(m=>m.id));await c0.close();
const c=await b.newContext({viewport:{width:320,height:640}});
await c.addInitScript(ids=>{try{if(!localStorage.getItem('local-ai-course-progress-v2'))localStorage.setItem('local-ai-course-progress-v2',JSON.stringify({version:2,done:{},answers:{},results:{},history:[],attempts:{},structure:1,inherited:ids}))}catch(e){}},IDS);
const p=await c.newPage();
for(const r of ['serving/gateway-controls','reasoning-custom/opaque-reasoning-state']){await p.goto('http://127.0.0.1:4181/#/module/'+r.split('/')[0]+'/lesson/'+r.split('/')[1]);await p.reload();await p.waitForTimeout(700);
 const w=p.locator('#moduleContent .table-wrap').first();await w.scrollIntoViewIfNeeded();await p.waitForTimeout(300);
 const n=r.replace('/','__');
 await p.screenshot({path:`${OUT}/${eng}-320-${n}-table-left.png`});
 await w.evaluate(e=>{e.scrollLeft=e.scrollWidth});await p.waitForTimeout(200);
 await p.screenshot({path:`${OUT}/${eng}-320-${n}-table-right.png`});
 console.log(eng,r,JSON.stringify(await w.evaluate(e=>({sl:e.scrollLeft,sw:e.scrollWidth,cw:e.clientWidth,top:Math.round(e.getBoundingClientRect().top),h:Math.round(e.getBoundingClientRect().height),inline:e.classList.contains('table-wrap-inline')}))))}
await b.close()}})()
