// Matched real-time UI on the built candidate; software WebGL metrics, not hardware FPS.
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const port=4179,origin='http://127.0.0.1:'+port,url=origin+'/bridgebound/g18-reforged-review.html';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--config','vite.g18.config.mjs','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
const folder='g18-d-evidence/comparison';await mkdir(folder,{recursive:true});let browser;
const results=[];
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===99)throw Error('built preview unavailable');await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const viewport of [{width:1100,height:800},{width:390,height:844}])for(const weapon of ['warGauntlets','dualBlades','claws'])for(const reforged of [false,true]){
  const label=viewport.width+'-'+weapon+'-'+(reforged?'g18':'g17'),errors=[],external=[],bad=[];
  const context=await browser.newContext({viewport,deviceScaleFactor:1,recordVideo:{dir:folder, size:viewport}});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&u.origin!==origin)external.push(u.href);});page.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url()]);});
  let data,video=page.video();
  try{
   await page.goto(url);await page.bringToFront();
   await page.locator('#starter').selectOption(weapon);await page.locator('#reforged').setChecked(reforged);
   await page.locator('#start').click({timeout:30000});
   const read=()=>page.evaluate(()=>JSON.parse(document.querySelector('#telemetry').textContent));
   await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#telemetry').textContent).tick>=1;}catch{return false;}});
   // Same legal UI input: automatic engagement, same seed and no manual purchase override.
   const begin=await read();assert.equal(await page.locator('#setup').evaluate(e=>e.open),false,'setup must collapse on start');const arenaBox=await page.locator('#arena').boundingBox();assert(arenaBox&&arenaBox.height>=220,'arena not usable');if(viewport.width<600)assert(arenaBox.y+arenaBox.height<=viewport.height+1,'portrait arena not above fold');const wall=Date.now();await page.waitForTimeout(12000);
   data=await read();const wallMs=Date.now()-wall;
   assert(data.tick>begin.tick&&data.weaponId===weapon,'playable progression stopped '+label);
   assert.equal(Boolean(data.visual.warrior.skinned?.active),reforged,'unexpected hero mode '+label);
   assert.equal(errors.length,0,errors.join('\n'));assert.equal(external.length,0,'unexpected external requests');assert.equal(bad.length,0,JSON.stringify(bad));
   assert(data.performance.rafMs?.samples>0,'missing RAF samples');
   await page.locator('#pause').click();const paused=await read();await page.waitForTimeout(400);assert.equal((await read()).tick,paused.tick,'pause advanced');
   await page.screenshot({path:folder+'/'+label+'.png'});
   results.push({label,viewport,weapon,reforged,wallMs,startTick:begin.tick,tick:data.tick,hp:data.hp,xp:data.xp,raf:data.performance.rafMs,submit:data.performance.cpuSubmitMs,drawCalls:data.drawCalls,triangles:data.triangles,visual:data.visual.warrior.skinned??null,arenaBox,external,bad});
  }finally{await context.close();if(video)await video.saveAs(folder+'/'+label+'.webm');}
 }
 const pairs=results.filter(r=>r.reforged).map(r=>{const base=results.find(b=>!b.reforged&&b.weapon===r.weapon&&b.viewport.width===r.viewport.width);const ratio=r.raf.p95/base.raf.p95;return {label:r.label,g17P95:base.raf.p95,g18P95:r.raf.p95,ratio,within20Percent:ratio<=1.2};});
 const report={scope:'12s real-time wall segments, same legal inputs, variable active tick counts; exact tick parity tested separately; SwiftShader only',results,pairs,budgetMet:pairs.every(p=>p.within20Percent)};
 await writeFile(folder+'/report.json',JSON.stringify(report,null,2));console.log('G18_D_COMPARISON '+JSON.stringify({pairs,budgetMet:report.budgetMet,results:results.map(({label,tick,hp,xp,raf,submit,drawCalls,triangles})=>({label,tick,hp,xp,raf,submit,drawCalls,triangles}))}));
}finally{await browser?.close();server.kill();}
