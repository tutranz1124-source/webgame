import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('g18-polish-evidence',{recursive:true});
const port=4184,url='http://127.0.0.1:'+port+'/bridgebound/g18-reforged-review.html?idle=1';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.g18.config.mjs','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1200,height:820}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);await page.bringToFront();
 assert.ok(await page.locator('#idle-progression').isChecked());await page.locator('#start').click({timeout:30000});
 const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent));
 const wait=(predicate,arg,timeout=90000)=>page.waitForFunction(predicate,arg,{timeout});
 await wait(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).idle?.profile==='idle';}catch{return false;}});
 assert.match(await page.locator('#deck-profile').textContent(),/Idle RPG/);
 assert.equal(await page.locator('#idle-workshop button').count(),6);assert.equal(await page.locator('#idle-skills button').count(),36);
 await page.locator('#idle-preset').selectOption('manual');
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).idle.preset==='manual');
 await wait(()=>{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.idle.level>=2&&s.idle.workshop.find(x=>x.id==='attack').available;},null,180000);
 await page.locator('#idle-workshop > summary').click();
 const before=await read(),rank=before.idle.workshop.find(x=>x.id==='attack').rank;
 await page.locator('#idle-workshop button[data-buy="attack"]').click();
 await wait(r=>JSON.parse(document.querySelector('#telemetry').textContent).idle.workshop.find(x=>x.id==='attack').rank>r,rank);
 const after=await read();assert.ok(after.maxHp>=105);assert.ok(after.idle.gold>=0);
 await page.locator('#idle-push').uncheck();
 await wait(()=>JSON.parse(document.querySelector('#telemetry').textContent).idle.push===false);
 const farm=await read();await wait(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>t+30,farm.tick);assert.equal((await read()).idle.stage,farm.idle.stage);
 await page.locator('#idle-push').check();await page.locator('#idle-preset').selectOption('balanced');
 await page.locator('#idle-skills > summary').click();await page.locator('#idle-skills details').first().locator('summary').click();
 await page.screenshot({path:'g18-polish-evidence/idle-workshop.png'});
 await page.locator('#pause').click();const paused=await read();await page.waitForTimeout(500);assert.equal((await read()).tick,paused.tick);
 await page.locator('#retry').click();await wait(id=>JSON.parse(document.querySelector('#telemetry').textContent).runId!==id,paused.runId);
 const restart=await read();assert.equal(restart.idle.stage,1);assert.equal(restart.idle.level,1);
 assert.deepEqual(errors,[]);await page.close();
 console.log('IDLE_BROWSER '+JSON.stringify({level:after.idle.level,stage:after.idle.stage,maxHp:after.maxHp,workshopRank:after.idle.workshop.find(x=>x.id==='attack').rank}));
}finally{await browser?.close();server.kill();}
