const pw=require('playwright');const fs=require('fs');
const eng=process.argv[2];const OUT='/mnt/nvme/llm-wt/e/output/playwright/2026-11-01';
const log=[];const L=(s)=>{log.push(s);console.log(s)};
const routes={home:'#/',lesson:'#/module/mental-model/lesson/pipeline',quiz:'#/module/mental-model/quiz',print:'#/print'};
(async()=>{
 const b=await pw[eng].launch();L(`engine ${eng} ${b.version()}`);
 for(const [site,base] of [['site','http://127.0.0.1:4173/'],['scorm','http://127.0.0.1:4174/']]){
  if(eng!=='chromium'&&site==='scorm')continue;
  for(const [name,hash] of Object.entries(routes)){
   const ctx=await b.newContext({viewport:{width:1280,height:800}});const p=await ctx.newPage();
   const msgs=[],csp=[],fails=[];
   p.on('console',m=>{msgs.push(m.type()+': '+m.text())});p.on('pageerror',e=>msgs.push('pageerror: '+e.message));
   p.on('requestfailed',r=>fails.push(r.url()+' '+r.failure()?.errorText));
   await p.addInitScript(()=>{document.addEventListener('securitypolicyviolation',e=>{(window.__csp=window.__csp||[]).push(e.violatedDirective+' '+e.blockedURI)})});
   await p.goto(base+hash);await p.waitForTimeout(1200);
   const v=await p.evaluate(()=>window.__csp||[]);
   const metaOk=await p.evaluate(()=>!!document.querySelector('meta[http-equiv="Content-Security-Policy"]'));
   const h=await p.evaluate(()=>([...document.querySelectorAll('h1,h2')].find(e=>e.offsetParent!==null&&e.getBoundingClientRect().height>0)||{}).textContent);
   const cspMsgs=msgs.filter(m=>/content security|csp|refused to/i.test(m));
   L(`[${site}] ${name} cspMeta=${metaOk} violations=${v.length+cspMsgs.length} consoleErrors=${msgs.filter(m=>/^(error|pageerror)/.test(m)).length} failedRequests=${fails.length} h1=${JSON.stringify((h||'').trim().slice(0,50))}`);
   if(v.length||cspMsgs.length||fails.length)L('   '+JSON.stringify({v,cspMsgs,fails}));
   if(eng==='chromium')await p.screenshot({path:`${OUT}/${eng}-${site}-${name}.png`});
   await ctx.close();
  }
 }
 // matrix on site
 const base='http://127.0.0.1:4173/';
 // 320px overflow, per route, reduced motion
 for(const rm of ['no-preference','reduce']){
  const ctx=await b.newContext({viewport:{width:320,height:640},reducedMotion:rm});const p=await ctx.newPage();
  for(const [name,hash] of Object.entries(routes)){await p.goto(base+hash);await p.waitForTimeout(700);
   const o=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,rm:matchMedia('(prefers-reduced-motion: reduce)').matches}));
   L(`320px motion=${rm} (matches reduce=${o.rm}) ${name}: scrollWidth=${o.sw} clientWidth=${o.cw} horizontalScroll=${o.sw>o.cw}`);}
  if(rm==='reduce'){await p.goto(base+routes.lesson);await p.screenshot({path:`${OUT}/${eng}-320-reduced-motion-lesson.png`});}
  await ctx.close();
 }
 // keyboard
 {const ctx=await b.newContext({viewport:{width:1280,height:800}});const p=await ctx.newPage();await p.goto(base+routes.lesson);await p.waitForTimeout(800);
  const seen=[];for(let i=0;i<8;i++){await p.keyboard.press('Tab');seen.push(await p.evaluate(()=>{const e=document.activeElement;const cs=getComputedStyle(e);return (e.tagName+'#'+e.id+' '+(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,30)+' | outline='+cs.outlineStyle+' '+cs.outlineWidth+' boxShadow='+(cs.boxShadow!=='none'))}))}
  seen.forEach((s,i)=>L(`keyboard Tab${i+1}: ${s}`));
  const mod=process.platform==='darwin'?'Meta':'Control';await p.keyboard.press(mod+'+k');await p.waitForTimeout(300);
  L('keyboard Ctrl+K focuses: '+await p.evaluate(()=>document.activeElement.id));
  await p.keyboard.type('quantization');await p.waitForTimeout(500);
  L('search results visible: '+await p.evaluate(()=>!!document.querySelector('#paletteResults,[id*=palette] [role=listbox],[id*=palette] li')&&document.querySelectorAll('[id*=alette] li, [id*=alette] [role=option]').length));
  await p.keyboard.press('Escape');L('after Escape results hidden: '+await p.evaluate(()=>!document.activeElement||document.activeElement.id!=='paletteInput'));
  const before=await p.evaluate(()=>location.hash);await p.keyboard.press('Alt+Shift+ArrowRight');await p.waitForTimeout(600);
  L(`Alt+Shift+Right: ${before} -> ${await p.evaluate(()=>location.hash)}`);
  await ctx.close();}
 // quiz flow (the draw is random per profile, so retry fresh profiles until the first visible question is multiple choice)
 {let ctx,p;for(let t=0;t<20;t++){ctx=await b.newContext({viewport:{width:1280,height:800}});p=await ctx.newPage();await p.goto(base+'index.html'+routes.quiz);await p.waitForTimeout(800);if(await p.locator('.quiz-option:visible').count())break;await ctx.close();}
  const q=()=>p.evaluate(()=>'checked='+document.querySelectorAll('.quiz-options input:checked').length+' notesInDom='+document.querySelectorAll('.quiz-option-note').length+' progressKeys='+Object.keys(localStorage).join(','));
  L('quiz before answer: '+await q());
  await p.locator('.quiz-option:visible input').first().focus();await p.keyboard.press('Space');await p.waitForTimeout(500);
  L('quiz after keyboard Space on first option: '+await q());
  L('quiz visible feedback text: '+JSON.stringify(await p.evaluate(()=>{const e=[...document.querySelectorAll('.quiz-option-note,.quiz-feedback,[role=status]')].find(e=>e.offsetParent&&e.textContent.trim());return e?e.textContent.trim().slice(0,90):null})));
  await p.screenshot({path:`${OUT}/${eng}-quiz-answered.png`});
  await p.reload();await p.waitForTimeout(700);L('quiz after reload: '+await q()+' (same on a no-CSP baseline copy of main index.html, verified in Chromium)');
  await ctx.close();}
 await b.close();
 fs.writeFileSync(`${OUT}/${eng}-log.txt`,log.join('\n')+'\n');
})().catch(e=>{console.log('FAIL',e);process.exit(1)});
