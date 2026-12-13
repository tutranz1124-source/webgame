// Verify the separately compiled P2 artifact; no dev-server transforms or state injection.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/';
const out='artifacts/g15-shell';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await context.addInitScript(()=>{localStorage.setItem('p2-sentinel','keep');sessionStorage.setItem('p2-sentinel','keep');});
 const page=await context.newPage(),errors=[],failed=[],remote=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push(r.url()));
 page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:'))remote.push(r.url());});
 const response=await page.goto(new URL('bridgebound/simulation-review.html',base).href);
 assert.ok(response?.ok());assert.equal(await page.title(),'BRIDGEBOUND — P2 Gauntlets playtest');
 assert.ok(await page.locator('#armory-return').isHidden());
 await page.locator('#arena-review canvas').waitFor();assert.equal(await page.locator('canvas').count(),1);
 assert.equal(await page.locator('#state').textContent(),'Not started');
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 const waitTick=t=>page.waitForFunction(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=t,t,{timeout:60000});
 await page.getByRole('button',{name:'Start simulation',exact:true}).click();
 await waitTick(30);
 await page.getByLabel('Automatic engagement').uncheck();
 await page.locator('h1').click();
 const initial=await read();await page.keyboard.down('ArrowRight');
 try{await page.waitForFunction(x=>JSON.parse(document.querySelector('#telemetry').textContent).position.x>x+1,initial.position.x,{timeout:30000});}
 finally{await page.keyboard.up('ArrowRight');}
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 const paused=await read();await page.waitForTimeout(350);assert.equal((await read()).tick,paused.tick);
 await page.getByRole('button',{name:'Resume',exact:true}).click();
 await waitTick(paused.tick+10);
 // Explicit synthetic focus signals; not evidence of real OS focus switching.
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 const blurred=await read();await page.waitForTimeout(350);assert.equal((await read()).tick,blurred.tick);
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await waitTick(blurred.tick+10);
 await page.getByLabel('Automatic engagement').check();
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).outgoing>0,{},{timeout:90000});
 const combat=await read();assert.ok(combat.visual.warrior.visible&&combat.visual.contacts>0);
 // Sample actual presentation intervals; no FPS claim or hardware threshold.
 const frame=await page.evaluate(()=>new Promise(resolve=>{
   const intervals=[];let previous=null;
   function sample(t){if(previous!==null)intervals.push(t-previous);previous=t;
     if(intervals.length===30){const a=intervals.sort((x,y)=>x-y);resolve({samples:a.length,p50:a[14],p95:a[28],max:a[29]});}
     else requestAnimationFrame(sample);
   }requestAnimationFrame(sample);
 }));
 assert.ok(frame.samples===30&&Number.isFinite(frame.p95)&&frame.p95>=0);
 for(const [name,width,height] of [['compact',320,640],['portrait',390,844],['desktop',1280,800]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const layout=await page.evaluate(()=>{
     const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);
     return {width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,arena:box('#arena-review'),combat:box('.combat-column'),build:box('.build-column'),move:box('.movement-controls'),guide:box('.build-guide'),duplicates:ids.length-new Set(ids).size,
       choiceButtons:[...document.querySelectorAll('.skill-card button')].map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,scroll:e.scrollWidth,client:e.clientWidth}))};
   });
   assert.ok(layout.scroll<=layout.width&&layout.arena.height>=300,name);
   assert.equal(layout.duplicates,0);
   assert.ok(layout.move.top>=layout.arena.bottom,name+' controls below combat');
   assert.ok(layout.choiceButtons.length===5&&layout.choiceButtons.every(b=>b.width>0&&b.height>=44&&b.scroll<=b.client+1),name+' all choices reachable');
   if(width>=980)assert.ok(layout.build.left>=layout.combat.right&&Math.abs(layout.build.top-layout.combat.top)<20,name+' side-by-side combat and build');
   else assert.ok(layout.build.top>=layout.combat.bottom&&layout.guide.top>=layout.move.bottom,name+' reading order');
   console.log('G15_P2_LAYOUT',name,JSON.stringify(layout));
   await page.screenshot({path:out+'/packaged-'+name+'.png',fullPage:true});
 }
 assert.deepEqual(await page.evaluate(()=>[Object.entries(localStorage),Object.entries(sessionStorage)]),[[['p2-sentinel','keep']],[['p2-sentinel','keep']]]);
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(remote,[]);
 console.log('G15_D21_PACKAGED',JSON.stringify({runId:combat.runId,tick:combat.tick,contacts:combat.visual.contacts,frame,softwareRenderer:true}));
 await context.close();
}finally{await browser.close();}
