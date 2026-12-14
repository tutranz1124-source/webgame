// Actual browser gameplay, including unaccelerated lead-in to earned attacks.
import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,writeFile,rm} from 'node:fs/promises';
const dir='artifacts/g17-d-feel/earned';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];
try{
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const tmp=dir+'/tmp-'+weaponId,context=await browser.newContext({viewport:{width:900,height:700},deviceScaleFactor:1,recordVideo:{dir:tmp,size:{width:900,height:700}}}),page=await context.newPage(),video=page.video(),errors=[];page.on('pageerror',e=>errors.push(e.message));const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
  try{
   await page.goto('http://127.0.0.1:4174/bridgebound/g16-diagnostic-review.html');await page.locator('#quality').selectOption('light');await page.locator('#starter').selectOption(weaponId);assert.equal(await page.locator('#arena-profile').inputValue(),'g17OpenCrossing');assert.equal(await page.locator('#export').isDisabled(),true);await page.locator('#camera-mode').selectOption('default');await page.locator('#start').click();await page.locator('#arena').scrollIntoViewIfNeeded();const began=Date.now();
   await page.waitForFunction(id=>{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.status==='running'&&s.metrics.purchases>0&&s.recentReceipts.some(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0&&(id==='dualBlades'||e.windowId===1));},weaponId,{timeout:240000,polling:150});
   const first=await read(),earnedStartWallMs=Date.now()-began;assert.equal(first.profile,'g17OpenCrossing');assert.equal(first.bounds.maxX-first.bounds.minX,540);assert.equal(first.bounds.maxZ-first.bounds.minZ,280);assert.equal(await page.locator('#export').isEnabled(),true);assert.equal(first.visual.warrior.palette,'feelForged');
   const samples=[];for(let i=0;i<12;i++){await page.waitForTimeout(1000);const s=await read();assert.equal(s.status,'running');samples.push({tick:s.tick,wallMs:Date.now()-began,phase:s.visual.warrior.phase,attackId:s.visual.warrior.attackId,windowId:s.visual.warrior.windowId,receipts:s.recentReceipts});}
   await page.locator('#pause').click();const last=await read();assert.ok(last.tick>first.tick&&last.metrics.contactsOut>first.metrics.contactsOut);assert.ok(last.metrics.purchases>0);assert.deepEqual(errors,[]);await page.locator('canvas').screenshot({path:dir+'/'+weaponId+'.png'});
   rows.push({weaponId,video:weaponId+'.webm',note:'Full unaccelerated browser session including lead-in; earned segment offsets relative to Start click.',earnedStartWallMs,earnedEndWallMs:Date.now()-began,earnedStartTick:first.tick,earnedEndTick:last.tick,purchases:last.metrics.purchases,contactsBefore:first.metrics.contactsOut,contactsAfter:last.metrics.contactsOut,palette:last.visual.warrior.palette,samples});
   await writeFile(dir+'/manifest.json',JSON.stringify(rows,null,2));
  }finally{await context.close();if(video)await video.saveAs(dir+'/'+weaponId+'.webm');await rm(tmp,{recursive:true,force:true});}
 }
 console.log('G17_D_EARNED '+JSON.stringify(rows.map(({samples,...r})=>r)));
}finally{await browser.close();}
