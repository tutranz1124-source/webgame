import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const port=4181,url='http://127.0.0.1:'+port+'/bridgebound/g18-reforged-review.html?feel=1';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.g18.config.mjs','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const results=[];
 for(const weapon of ['warGauntlets','dualBlades','claws']){
  const page=await browser.newPage({viewport:{width:1100,height:800}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  try{
   await page.goto(url);await page.bringToFront();assert(await page.locator('#playtest-feel').isChecked());
   await page.locator('#starter').selectOption(weapon);await page.locator('#start').click({timeout:30000});
   await page.waitForFunction(()=>{try{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.visual.warrior.skinned.active&&s.recentReceipts.some(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);}catch{return false;}},{},{timeout:60000});
   const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent));
   const s=await read();assert.equal(s.weaponId,weapon);assert.equal(s.visual.warrior.skinned.visualScale,.95);assert.equal(errors.length,0,errors.join('\n'));
   assert((await page.locator('#deck-profile').textContent()).includes('Tuned playtest'));
   await page.locator('#pause').click();const stopped=await read();await page.waitForTimeout(400);assert.equal((await read()).tick,stopped.tick);
   await page.locator('#setup > summary').click();await page.locator('#camera-mode').selectOption('wide');const wide=await read();assert.equal(wide.tick,stopped.tick);assert.equal(wide.camera.mode,'wide');assert.ok(wide.camera.distance>stopped.camera.distance);assert.equal(wide.visual.warrior.skinned.visualScale,.95);
   results.push({weapon,tick:s.tick,scale:s.visual.warrior.skinned.visualScale,pausedTick:stopped.tick,wideDistance:wide.camera.distance});
  }finally{await page.close();}
 }
 console.log('G18_USER_FEEL_BROWSER '+JSON.stringify(results));
}finally{await browser?.close();server.kill();}
