const pw=require(require('os').homedir() + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');const fs=require('fs');
const eng=process.argv[2];const PORT=process.argv[3];const OUT='/mnt/nvme/local-llm-learning/output/playwright/2026-11-01/frontier';
const base=`http://127.0.0.1:${PORT}/`;
const routes=`serving/api-generations serving/gateway-controls serving/streaming-and-errors agents/tool-call-dialects agents/security observability-cost/cost-model-lab harnesses/who-supplies-the-harness harnesses/ecosystem harness-instructions-mcp/mcp harness-instructions-mcp/what-else-a-harness-does harness-instructions-mcp/skills context-memory/limits context-memory/manage reasoning-custom/compute reasoning-custom/opaque-reasoning-state hardware-lanes/open-weights-map-2026 gateway-labs/gateway-cache-lab gateway-labs/session-management-lab gateway-labs/gateway-security-cleanup artifacts-drivers-troubleshooting/model-licensing evaluation-regressions/judges-human architecture-families/moe build-agent-harness/limits-and-takeaways sampling/filters quantization/formats serving/api`.split(' ');
const five=new Set(['harnesses/who-supplies-the-harness','harnesses/ecosystem','harness-instructions-mcp/what-else-a-harness-does','harness-instructions-mcp/skills','harness-instructions-mcp/mcp']);
const log=[];const L=s=>{log.push(s);console.log(s)};
(async()=>{
 const b=await pw[eng].launch();
 let IDS=[];{const c0=await b.newContext();const p0=await c0.newPage();await p0.goto(base);await p0.waitForTimeout(500);IDS=await p0.evaluate(()=>window.LOCAL_AI_COURSE.modules.map(m=>m.id));await c0.close()}
 const seed=async c=>{await c.addInitScript(ids=>{try{if(!localStorage.getItem('local-ai-course-progress-v2'))localStorage.setItem('local-ai-course-progress-v2',JSON.stringify({version:2,done:{},answers:{},results:{},history:[],attempts:{},structure:1,inherited:ids}))}catch(e){}},IDS);return c};
 L(`engine ${eng} ${b.version()} port ${PORT}`);
 for(const [vw,wd,ht] of [['320',320,640],['desktop',1280,800]])for(const rm of ['no-preference','reduce']){
  const ctx=await seed(await b.newContext({viewport:{width:wd,height:ht},reducedMotion:rm}));const p=await ctx.newPage();
  let msgs=[];
  p.on('console',m=>{if(m.type()==='error'||/content security|refused to/i.test(m.text()))msgs.push(m.type()+': '+m.text())});p.on('pageerror',e=>msgs.push('pageerror: '+e.message));
  p.on('requestfailed',r=>msgs.push('reqfail: '+r.url()));
  await p.addInitScript(()=>{document.addEventListener('securitypolicyviolation',e=>{(window.__csp=window.__csp||[]).push(e.violatedDirective+' '+e.blockedURI)})});
  for(const r of routes){
   msgs=[];await p.goto(base+'index.html#/module/'+r.split('/')[0]+'/lesson/'+r.split('/')[1]);await p.evaluate(()=>{window.__csp=[]});await p.reload();await p.waitForTimeout(700);
   const o=await p.evaluate(()=>{
    const q=s=>[...document.querySelectorAll(s)];
    const main=document.querySelector('#moduleContent')||document.body;
    const tables=q('#moduleContent table').map(t=>{
      const cap=(t.querySelector('caption')||t.querySelector('th')||{}).textContent||'?';
      let w=t.parentElement;while(w&&w!==main&&!/(auto|scroll)/.test(getComputedStyle(w).overflowX))w=w.parentElement;
      const scrollable=w&&w!==main;
      const box=scrollable?w:main;
      const over=t.scrollWidth>box.clientWidth+1||t.getBoundingClientRect().width>document.documentElement.clientWidth+1;
      return {cap:cap.trim().slice(0,40),wrapped:!!scrollable,overflowsPage:t.getBoundingClientRect().right>innerWidth+1&&!scrollable,emptyCells:q('x').length+t.querySelectorAll('td:empty,th:empty').length};
    });
    const pres=q('#moduleContent pre').map(e=>({w:e.scrollWidth>e.clientWidth,overflowX:getComputedStyle(e).overflowX,pageWide:e.getBoundingClientRect().right>innerWidth+1}));
    const txt=main.innerText;const html=main.innerHTML;
    const bad=[];if(/\bundefined\b/.test(txt))bad.push('undefined');if(/\[object /.test(txt))bad.push('[object');if(/&lt;\/?[a-z]+|&amp;[a-z]+;/.test(html))bad.push('escaped-entity-in-html');if(/<\/?(p|code|em|strong|table|li)>/.test(txt))bad.push('literal-tag-in-text');if(/\\[nt"'\\]/.test(txt))bad.push('stray-backslash');
    const rn=document.querySelector('.reviewed-note');
    const sec=document.querySelector('#moduleContent h2,#moduleContent h1');
    return {sw:document.documentElement.scrollWidth,iw:innerWidth,tables,pres,bad,h:(sec||{}).textContent,reviewed:rn?(rn.offsetParent!==null?rn.textContent.slice(0,60):'HIDDEN'):null,csp:window.__csp||[],len:txt.length};
   });
   const ov=o.tables.filter(t=>!t.wrapped);const pw_=o.pres.filter(x=>x.pageWide||(x.w&&!/(auto|scroll)/.test(x.overflowX)));
   L(`${eng} ${vw} rm=${rm} ${r}: scroll=${o.sw===o.iw?'ok':'FAIL '+o.sw+'/'+o.iw} tables=${o.tables.length} unwrapped=${JSON.stringify(ov)} preIssues=${pw_.length}/${o.pres.length} console=${msgs.length}${msgs.length?JSON.stringify(msgs):''} csp=${o.csp.length} reviewed=${o.reviewed} bad=${JSON.stringify(o.bad)} h=${JSON.stringify((o.h||'').slice(0,40))} len=${o.len}`);
   if(vw==='320'&&rm==='no-preference'&&(eng==='chromium'||five.has(r)))await p.screenshot({path:`${OUT}/${eng}-320-${r.replace('/','__')}.png`,fullPage:false});
  }
  await ctx.close();
 }
 // keyboard on five new sections + a11y
 {const ctx=await seed(await b.newContext({viewport:{width:1280,height:800}}));const p=await ctx.newPage();
  for(const r of [...five,'serving/api-generations','agents/tool-call-dialects']){
   await p.goto(base+'index.html#/module/'+r.split('/')[0]+'/lesson/'+r.split('/')[1]);await p.waitForTimeout(600);
   const link=await p.evaluate(()=>{const a=document.querySelector('#moduleContent a[href]');return a?a.textContent.trim().slice(0,40):null});
   let reached=null;for(let i=0;i<60;i++){await p.keyboard.press('Tab');const s=await p.evaluate(()=>{const e=document.activeElement;return e&&e.closest&&e.closest('#moduleContent')&&e.tagName==='A'?e.textContent.trim().slice(0,40):null});if(s){reached=s;break}}
   const rn=await p.evaluate(()=>{const e=document.querySelector('.reviewed-note');if(!e)return 'none';const cs=getComputedStyle(e);return `visible=${e.offsetParent!==null} ariaHidden=${!!e.closest('[aria-hidden=true]')} display=${cs.display} vis=${cs.visibility}`});
   let tree='n/a';try{const snap=await p.locator('#moduleContent').ariaSnapshot();tree=/checked on/.test(snap)?'in-tree':'NOT-in-tree'}catch(e){tree='err '+e.message.slice(0,40)}
   L(`${eng} keyboard ${r}: firstLink=${JSON.stringify(link)} tabReached=${JSON.stringify(reached)} reviewed:${rn} a11y=${tree}`);
  }
  await ctx.close();}
 // harnesses quiz
 {let found=false;for(let t=0;t<15&&!found;t++){const ctx=await seed(await b.newContext({viewport:{width:1280,height:800}}));const p=await ctx.newPage();
  const errs=[];p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'index.html#/module/harnesses/quiz');await p.waitForTimeout(800);
  const info=await p.evaluate(()=>({n:document.querySelectorAll('.quiz-question').length,ids:[...document.querySelectorAll('.quiz-question')].map(f=>f.dataset.questionId+'|'+f.dataset.questionType),txt:(document.querySelector('.quiz-stepper,#moduleContent')||{}).innerText?.slice(0,0)}));
  if(t===0)L(`${eng} harnesses quiz attempt1: fieldsets=${info.n} ids=${info.ids.join(',')} consoleErrors=${errs.length}`);
  const fm=info.ids.find(x=>x.startsWith('fm2611-'));
  if(fm){const id=fm.split('|')[0];
   // reveal it via stepper dot
   const idx=info.ids.findIndex(x=>x===fm);
   await p.evaluate(i=>{const d=document.querySelector('.quiz-step-dot[data-quiz-jump="'+i+'"]');if(d)d.click()},idx);await p.waitForTimeout(300);
   const fs_=p.locator(`.quiz-question[data-question-id="${id}"]`);
   await fs_.locator('input').first().check({force:true}).catch(e=>L('check err '+e.message.slice(0,60)));
   await fs_.locator('[data-quiz-action=check]').click().catch(e=>L('click err '+e.message.slice(0,60)));await p.waitForTimeout(400);
   const fb=await fs_.locator('.feedback').innerText();
   const hdr=await p.evaluate(()=>document.querySelector('#moduleContent').innerText.match(/Question \d+ of \d+/)?.[0]);
   L(`${eng} harnesses quiz answered ${id} (attempt ${t+1}, option 1 chosen): feedback=${JSON.stringify(fb.slice(0,120))} header=${hdr} errs=${errs.length}`);
   await p.screenshot({path:`${OUT}/${eng}-harnesses-quiz-answered.png`});found=true;}
  await ctx.close();}
  if(!found)L(`${eng} harnesses quiz: no fm2611- question seen in 15 fresh profiles`);}
 await b.close();fs.writeFileSync(`${OUT}/${eng}-log.txt`,log.join('\n')+'\n');
})().catch(e=>{console.log('FAIL',e);process.exit(1)});
