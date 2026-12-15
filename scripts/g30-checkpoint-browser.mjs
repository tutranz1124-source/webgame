import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('g18-polish-evidence',{recursive:true});
const port=4185,url='http://127.0.0.1:'+port+'/bridgebound/g18-reforged-review.html?endless=1';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.g18.config.mjs','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1200,height:820}}),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error('G30_PAGE_ERROR',String(e));});page.on('console',m=>{if(m.type()==='error')console.error('G30_CONSOLE_ERROR',m.text());});
 await page.addInitScript(()=>{if(!localStorage.getItem('bridgebound.camp.v1'))localStorage.setItem('bridgebound.camp.v1',JSON.stringify({version:1,bestStage:10,materials:20,embers:0,lastSeen:Date.now()}));});
 await page.goto(url);await page.bringToFront();assert.ok(await page.locator('#endless-progression').isChecked());
 await page.locator('#start').click({timeout:30000});
 const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent));
 const wait=(predicate,arg,timeout=90000)=>page.waitForFunction(predicate,arg,{timeout});
 await wait(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).idle?.endless===true;}catch{return false;}});
 assert.ok(await page.locator('#management-panel').isHidden());await page.locator('#management-toggle').click();assert.ok(await page.locator('#management-panel').isVisible());
 await page.locator('#loot-panel > summary').click();await page.locator('#loot-craft-slot').selectOption('weapon');await page.locator('#loot-craft').click();
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).idle.loot.items.some(i=>i.slot==='weapon'&&i.equipped));
 await page.locator('#loot-panel > summary').click();
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).xp>=30,null,180000);
 await page.locator('#idle-adaptive-farm').check();
 await page.locator('#idle-bounties > summary').click();await page.locator('#idle-bounty').selectOption('hunt');
 await wait(()=>{const x=JSON.parse(document.querySelector('#telemetry').textContent).idle;return x.adaptiveFarm&&x.bounties.active==='hunt';});
 await page.locator('#idle-bounties > summary').click();
 await page.locator('#loot-panel > summary').click();await page.locator('#loot-gear-policy').selectOption('assault');
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).idle.loot.gearPolicy==='assault');
 await page.locator('#loot-items button[data-loot-action="lock"]').first().click();
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).idle.loot.items.some(i=>i.locked));
 await page.locator('#loot-filter').selectOption('locked');assert.ok(await page.locator('#loot-items .loot-row:visible').count()>0);
 await page.locator('#loot-panel > summary').click();
 await page.locator('#idle-skill-policy').selectOption('survival');
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).idle.skillPolicy==='survival');
 await page.locator('#checkpoint-save').click();
 await page.locator('#pause').click();
 const old=await read();await page.reload();await page.bringToFront();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('bridgebound.endless.checkpoint.v1')));
 assert.equal(saved.runId,old.runId);assert.ok(saved.tick>0);assert.ok(saved.xp>=30);
 await page.locator('#checkpoint-resume').click({timeout:30000});
 try{await wait(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).checkpointRestored===true;}catch{return false;}},null,20000);}
 catch(e){console.error('G30_RESUME_FAILURE',await page.evaluate(()=>({status:document.querySelector('#checkpoint-status')?.textContent,stats:document.querySelector('#stats')?.textContent,telemetry:document.querySelector('#telemetry')?.textContent?.slice(0,1000)})));await page.screenshot({path:'g18-polish-evidence/endless-resume-failure.png'});throw e;}
 const n=await read();assert.equal(n.runId,saved.runId);assert.ok(n.xp>=saved.xp);assert.equal(n.idle.maxStage,200);assert.equal(n.idle.skillPolicy,'survival');assert.equal(n.idle.adaptiveFarm,true);assert.equal(n.idle.bounties.active,'hunt');assert.equal(n.idle.loot.gearPolicy,'assault');assert.ok(n.idle.loot.items.some(i=>i.locked));assert.ok(n.idle.loot.items.some(i=>i.slot==='weapon'));assert.ok(n.tick>=saved.tick);
 await wait(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>t+120,n.tick);
 await page.locator('#ultimate-panel').waitFor({state:'visible'});await page.locator('#management-panel').waitFor({state:'hidden'});await page.locator('#expedition-quick').waitFor({state:'visible'});await page.locator('#progression-details').waitFor({state:'hidden'});await page.locator('#progression-toggle').click();assert.equal(await page.locator('#progression-toggle').getAttribute('aria-expanded'),'true');await page.locator('#progression-details').waitFor({state:'visible'});await page.locator('#progression-toggle').click();assert.equal(await page.locator('#progression-toggle').getAttribute('aria-expanded'),'false');await page.locator('#progression-details').waitFor({state:'hidden'});await page.screenshot({path:'g18-polish-evidence/endless-resume.png'});
 // Fixture derived from the saved expedition: start a real Stage 5 gate, without faking boss actors or damage.
 await page.locator('#pause').click();const fresh=await page.evaluate(()=>JSON.parse(localStorage.getItem('bridgebound.endless.checkpoint.v1')));
 const bossPage=await browser.newPage({viewport:{width:1200,height:820}});bossPage.on('pageerror',e=>errors.push(String(e)));
 fresh.idle.stage=5;fresh.idle.cleared=4;fresh.idle.progress=5;fresh.idle.farmStage=null;fresh.idle.push=true;fresh.idle.retryTick=0;fresh.idle.adaptiveUntil=0;fresh.idle.preset='manual';fresh.idle.workshop={...fresh.idle.workshop,vitality:20,defense:20,regen:20};
 await bossPage.addInitScript(cp=>localStorage.setItem('bridgebound.endless.checkpoint.v1',JSON.stringify(cp)),fresh);
 await bossPage.goto(url);await bossPage.bringToFront();await bossPage.locator('#checkpoint-resume').click({timeout:30000});
 await bossPage.locator('#boss-hud').waitFor({state:'visible',timeout:120000});assert.match(await bossPage.locator('#boss-name').textContent(),/Iron Bulwark/);assert.ok(await bossPage.locator('#boss-hp').isVisible());assert.equal(await bossPage.locator('#boss-poise').getAttribute('max'),'4');
 await bossPage.screenshot({path:'g18-polish-evidence/g37-boss-hud.png'});
 await bossPage.setViewportSize({width:390,height:844});await bossPage.screenshot({path:'g18-polish-evidence/g37-boss-portrait.png'});await bossPage.close();
 assert.deepEqual(errors,[]);console.log('G30_RESUME_BROWSER '+JSON.stringify({tick:saved.tick,xp:saved.xp,stage:saved.idle.stage,resumedTick:(await read()).tick}));await page.close();
}finally{await browser?.close();server.kill();}
