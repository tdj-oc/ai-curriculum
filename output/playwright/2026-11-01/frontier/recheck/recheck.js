const pw=require(require('os').homedir() + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');const fs=require('fs');
const eng=process.argv[2];const OUT='/mnt/nvme/local-llm-learning/output/playwright/2026-11-01/frontier/recheck';const log=[];const L=s=>{log.push(s);console.log(s)};
const routes='serving/gateway-controls observability-cost/cost-model-lab harnesses/who-supplies-the-harness harnesses/ecosystem harness-instructions-mcp/skills reasoning-custom/compute reasoning-custom/opaque-reasoning-state build-agent-harness/limits-and-takeaways build-agent-harness/cli-and-real-endpoint'.split(' ');
(async()=>{const b=await pw[eng].launch();L('engine '+eng+' '+b.version());
const c0=await b.newContext();const p0=await c0.newPage();await p0.goto('http://127.0.0.1:4181/');await p0.waitForTimeout(400);const IDS=await p0.evaluate(()=>window.LOCAL_AI_COURSE.modules.map(m=>m.id));await c0.close();
const c=await b.newContext({viewport:{width:320,height:640}});
await c.addInitScript(ids=>{try{window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective));if(!localStorage.getItem('local-ai-course-progress-v2'))localStorage.setItem('local-ai-course-progress-v2',JSON.stringify({version:2,done:{},answers:{},results:{},history:[],attempts:{},structure:1,inherited:ids}))}catch(e){}},IDS);
const p=await c.newPage();let msgs=[];p.on('console',m=>{if(m.type()==='error'||/content security|refused to/i.test(m.text()))msgs.push(m.text())});p.on('pageerror',e=>msgs.push(e.message));
for(const r of routes){msgs=[];await p.goto('http://127.0.0.1:4181/#/module/'+r.split('/')[0]+'/lesson/'+r.split('/')[1]);await p.reload();await p.waitForTimeout(700);
 const o=await p.evaluate(()=>{const mc=document.querySelector('#moduleContent');const tx=mc.innerText;
  const tabs=[...mc.querySelectorAll('table')].map(t=>{const w=t.closest('.table-wrap');const cs=w&&getComputedStyle(w);
   // scroll to the far right and test the last cell's right edge
   let reach=null;if(w){w.scrollLeft=w.scrollWidth;const last=t.querySelector('tr:first-child').lastElementChild;const wr=w.getBoundingClientRect(),lr=last.getBoundingClientRect();reach=Math.round(lr.right)<=Math.round(wr.right)+1;w.scrollLeft=0}
   const stacked=getComputedStyle(t).display==='block';
   return {first:(t.querySelector('th')||{}).textContent.trim().slice(0,28),wrapped:!!w,inline:!!(w&&w.classList.contains('table-wrap-inline')),ox:cs&&cs.overflowX,tabindex:w&&w.getAttribute('tabindex'),role:w&&w.getAttribute('role'),label:w&&(w.getAttribute('aria-label')||'').slice(0,40),sw:w&&w.scrollWidth,cw:w&&w.clientWidth,tableW:Math.round(t.getBoundingClientRect().width),stackedBlock:stacked,rightEdgeReachable:reach}});
  return {sw:document.documentElement.scrollWidth,iw:innerWidth,tabs,ent:(tx.match(/&(rsquo|ldquo|rdquo|lsquo|amp|lt|gt|quot);/g)||[]),code:(tx.match(/<\/?code>/g)||[]).length,csp:window.__csp.length}});
 let tree='';try{const s=await p.locator('#moduleContent').ariaSnapshot();tree=o.tabs.filter(t=>t.label).map(t=>s.includes(t.label.slice(0,20))?'in-tree':'NOT-in-tree').join(',')}catch(e){tree='err'}
 L(`${eng} ${r}: scroll=${o.sw===o.iw?'ok':'FAIL '+o.sw+'/'+o.iw} entities=${JSON.stringify(o.ent)} literalCode=${o.code} console=${msgs.length}${msgs.length?JSON.stringify(msgs):''} csp=${o.csp} a11yWrapperLabels=${tree||'n/a'}\n   tables=${JSON.stringify(o.tabs)}`);
 if(['serving/gateway-controls','reasoning-custom/opaque-reasoning-state'].includes(r)){
  await p.evaluate(()=>{const t=document.querySelector('#moduleContent table');const w=t.closest('.table-wrap')||t;w.scrollIntoView({block:'start'});window.scrollBy(0,-90)});await p.screenshot({path:`${OUT}/${eng}-320-${r.replace('/','__')}-table-left.png`});
  await p.evaluate(()=>{const t=document.querySelector('#moduleContent table');const w=t.closest('.table-wrap');if(w)w.scrollLeft=w.scrollWidth});await p.screenshot({path:`${OUT}/${eng}-320-${r.replace('/','__')}-table-right.png`});}
 // keyboard: focus wrapper
 const f=await p.evaluate(()=>{const w=document.querySelector('#moduleContent .table-wrap-inline');if(!w)return null;w.focus();return document.activeElement===w});
 if(f!==null)L(`   wrapper.focus() ok=${f}`);
}
await b.close();fs.writeFileSync(`${OUT}/${eng}-recheck-log.txt`,log.join('\n')+'\n')})().catch(e=>{console.log('FAIL',e);process.exit(1)})
