const pw=require(require('os').homedir() + '/.npm/_npx/e41f203b7505f1fb/node_modules/playwright');const fs=require('fs');
const eng=process.argv[2];const OUT='/mnt/nvme/local-llm-learning/output/playwright/2026-11-01/frontier';const log=[];const L=s=>{log.push(s);console.log(s)};
const five='harnesses/who-supplies-the-harness harnesses/ecosystem harness-instructions-mcp/what-else-a-harness-does harness-instructions-mcp/skills harness-instructions-mcp/mcp serving/api-generations agents/tool-call-dialects'.split(' ');
(async()=>{const b=await pw[eng].launch();L('engine '+eng+' '+b.version());
const c0=await b.newContext();const p0=await c0.newPage();await p0.goto('http://127.0.0.1:4181/');await p0.waitForTimeout(400);const IDS=await p0.evaluate(()=>window.LOCAL_AI_COURSE.modules.map(m=>m.id));await c0.close();
const c=await b.newContext({viewport:{width:1280,height:800}});
await c.addInitScript(ids=>{try{if(!localStorage.getItem('local-ai-course-progress-v2'))localStorage.setItem('local-ai-course-progress-v2',JSON.stringify({version:2,done:{},answers:{},results:{},history:[],attempts:{},structure:1,inherited:ids}))}catch(e){}},IDS);
const p=await c.newPage();
for(const r of five){await p.goto('http://127.0.0.1:4181/#/module/'+r.split('/')[0]+'/lesson/'+r.split('/')[1]);await p.reload();await p.waitForTimeout(600);
 await p.evaluate(()=>{document.activeElement&&document.activeElement.blur();window.scrollTo(0,0)});
 const target=await p.evaluate(()=>{const a=document.querySelector('#moduleContent .content-section')&&document.querySelector('#moduleContent .content-section').querySelector('a[href], button, [tabindex="0"]');if(!a)return null;a.setAttribute('data-probe','1');return a.textContent.trim().slice(0,40)});
 let n=0,hit=false;if(target){for(;n<150;n++){await p.keyboard.press('Tab');if(await p.evaluate(()=>document.activeElement&&document.activeElement.hasAttribute('data-probe'))){hit=true;break}}}
 const callout=await p.evaluate(()=>{const e=[...document.querySelectorAll('.lesson-page-body *')].find(e=>/^Checked on/.test(e.textContent.trim())&&e.children.length<4&&e.textContent.length<600);return e?{tag:e.tagName+'.'+e.className,vis:e.offsetParent!==null,ariaHidden:!!e.closest('[aria-hidden=true]'),text:e.textContent.trim().slice(0,70)}:null});
 let inTree='n/a';try{const s=await p.locator('.lesson-page-body').ariaSnapshot();inTree=callout?(s.includes(callout.text.slice(0,25))?'callout-in-tree':'callout-NOT-in-tree'):'no-callout';inTree+=' reviewed-note:'+(/version-sensitive details checked on/.test(s)?'in-tree':'NOT')}catch(e){inTree='err'}
 L(`${eng} kbd ${r}: firstBodyLink=${JSON.stringify(target)} reachedByTab=${hit} tabs=${n+1} callout=${JSON.stringify(callout)} a11y=${inTree}`);}
// quiz: correct answer
{const q=await p.evaluate(()=>0);
 await p.goto('http://127.0.0.1:4181/#/module/harnesses/quiz');await p.reload();await p.waitForTimeout(800);
 const n=await p.locator('.quiz-question').count();const ids=await p.$$eval('.quiz-question',f=>f.map(x=>x.dataset.questionId));
 const txt=await p.evaluate(()=>[...document.querySelectorAll('#moduleContent *')].map(e=>e.children.length===0?e.textContent:'').filter(t=>/(of|\/)\s*12\b|12 questions/i.test(t)).slice(0,3));
 L(`${eng} quiz fieldsets=${n} 12-text=${JSON.stringify(txt)} fm=${ids.filter(i=>i.startsWith('fm2611-'))}`);
 const id=ids.find(i=>i.startsWith('fm2611-'));
 if(id){const key=await p.evaluate(id=>{const m=window.LOCAL_AI_COURSE.modules.find(m=>m.id==='harnesses');const qs=(m.quiz&&m.quiz.questions)||m.quiz||[];const all=Array.isArray(qs)?qs:[];const q=all.find(q=>q.id===id);return q?q.answer:null},id);
  const idx=ids.indexOf(id);await p.evaluate(i=>{const d=document.querySelector('.quiz-step-dot[data-quiz-jump="'+i+'"]');if(d)d.click()},idx);await p.waitForTimeout(300);
  L(`${eng} quiz key for ${id} from LOCAL_AI_COURSE: ${key}`);
  const fs_=p.locator(`.quiz-question[data-question-id="${id}"]`);
  await fs_.locator('input').nth(key===null?2:key).check({force:true});await fs_.locator('[data-quiz-action=check]').click();await p.waitForTimeout(400);
  L(`${eng} quiz correct-option feedback: ${JSON.stringify((await fs_.locator('.feedback').innerText()).slice(0,100))}`);
  L(`${eng} quiz stored: ${await p.evaluate(()=>{const j=JSON.parse(localStorage.getItem('local-ai-course-progress-v2'));return JSON.stringify(Object.entries(j.answers).filter(([k])=>k.includes('fm2611')))})}`);}}
await b.close();fs.writeFileSync(`${OUT}/${eng}-supplement-log.txt`,log.join('\n')+'\n')})()
