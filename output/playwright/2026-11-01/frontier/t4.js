const pw=require(require('os').homedir() + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');const fs=require('fs');
const routes=fs.readFileSync(process.argv[3]||'/dev/null','utf8').split(/\s+/).filter(Boolean);
(async()=>{const eng=process.argv[2];const b=await pw[eng].launch();
const c0=await b.newContext();const p0=await c0.newPage();await p0.goto('http://127.0.0.1:4181/');await p0.waitForTimeout(400);const IDS=await p0.evaluate(()=>window.LOCAL_AI_COURSE.modules.map(m=>m.id));await c0.close();
const c=await b.newContext({viewport:{width:320,height:640}});
await c.addInitScript(ids=>{try{if(!localStorage.getItem('local-ai-course-progress-v2'))localStorage.setItem('local-ai-course-progress-v2',JSON.stringify({version:2,done:{},answers:{},results:{},history:[],attempts:{},structure:1,inherited:ids}))}catch(e){}},IDS);
const p=await c.newPage();const out=[];
for(const m of routes){const [a,s]=m.split('/');await p.goto('http://127.0.0.1:4181/#/module/'+a+'/lesson/'+s);await p.reload();await p.waitForTimeout(500);
const r=await p.evaluate(()=>{const res={tables:[],ent:[],tag:[],bs:[]};
 [...document.querySelectorAll('#moduleContent table')].forEach(t=>{const w=t.closest('.table-wrap');const cr=(t.closest('.prose')||document.querySelector('#moduleContent')).getBoundingClientRect();
  res.tables.push({first:(t.querySelector('th')||{}).textContent.trim().slice(0,30),inWrap:!!w,width:Math.round(t.getBoundingClientRect().width),rightEdge:Math.round(t.getBoundingClientRect().right),vp:innerWidth,display:getComputedStyle(t).display})});
 const mc=document.querySelector('#moduleContent');
 const tx=mc.innerText;
 (tx.match(/.{0,25}(&[a-z#0-9]+;).{0,25}/g)||[]).slice(0,3).forEach(x=>res.ent.push(x));
 (tx.match(/.{0,25}<\/?[a-z][^>]*>.{0,25}/g)||[]).slice(0,3).forEach(x=>res.tag.push(x));
 res.emptyTd=mc.querySelectorAll('td:empty').length;res.undef=/undefined|NaN|\[object/.test(tx);
 return res});
out.push(m+' '+JSON.stringify(r));}
console.log(out.join('\n'));await b.close()})()
