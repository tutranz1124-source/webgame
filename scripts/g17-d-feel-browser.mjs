// Actual real-time browser capture, no simulation acceleration or synthetic hit injection.
import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,writeFile,rm} from 'node:fs/promises';
const dir='artifacts/g17-d-feel';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];
const url='http://127.0.0.1:4174/bridgebound/g16-diagnostic-review.html';
try{
 for(const weaponId of ['warGauntlets','dualBlades','claws'])for(const candidate of [false,true]){
  const name=weaponId+'-'+(candidate?'candidate':'reference'),tmp=dir+'/tmp-'+name;
  const context=await browser.newContext({viewport:{width:1100,height:780},deviceScaleFactor:1,recordVideo:{dir:tmp,size:{width:1100,height:780}}});const page=await context.newPage(),video=page.video();const errors=[];page.on('pageerror',e=>errors.push(e.message));const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
  try{
   await page.goto(url);await page.locator('#quality').selectOption('light');await page.locator('#starter').selectOption(weaponId);await page.locator('#arena-profile').selectOption(candidate?'g17OpenCrossing':'grandCrossingHammerTrial');await page.locator('#camera-mode').selectOption(candidate?'default':'reference');await page.locator('#continuous-gait').setChecked(candidate);await page.locator('#feel-feedback').setChecked(candidate);await page.locator('#start').click();await page.locator('#arena').scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).metrics.contactsOut>0,null,{timeout:180000});
   const first=await read(),began=Date.now(),phases=[];
   const mark=async(label)=>{const s=await read();phases.push({label,wallMs:Date.now()-began,tick:s.tick,position:s.position,attackId:s.visual.warrior.attackId,phase:s.visual.warrior.phase,receipts:s.recentReceipts});};
   await mark('combat-start');await page.waitForTimeout(3500);await mark('auto-contact');
   await page.locator('#auto').uncheck();await page.locator('#arena').click();
   for(const [key,label] of [['ArrowRight','right'],['ArrowLeft','reversal'],['ArrowUp','forward'],['ArrowDown','back']]){
    await page.keyboard.down(key);try{await page.waitForTimeout(1400);await mark(label);}finally{await page.keyboard.up(key);}
   }
   await page.locator('#auto').check();await page.locator('#arena').scrollIntoViewIfNeeded();await page.waitForTimeout(3500);await mark('return-to-combat');
   const wallMs=Date.now()-began;await page.locator('#pause').click();const frozen=await read();assert.ok(frozen.tick>first.tick&&frozen.metrics.contactsOut>0);assert.equal(frozen.profile,candidate?'g17OpenCrossing':'grandCrossingHammerTrial');assert.equal(frozen.bounds.maxX-frozen.bounds.minX,candidate?540:480);assert.equal(frozen.bounds.maxZ-frozen.bounds.minZ,candidate?280:200);assert.equal(frozen.visual.world.profile,candidate?'openCrossing':'crossing');assert.equal(frozen.visual.crawlerGait.continuous,candidate);assert.equal(frozen.feedback.enabled,candidate);
   const frames={};for(const mode of ['reference','default']){await page.locator('#camera-mode').selectOption(mode);const s=await read();assert.equal(s.tick,frozen.tick);assert.deepEqual(s.metrics,frozen.metrics);assert.ok(s.framing.hero?.inside&&s.framing.hero.heightPx>0);frames[mode]={camera:s.camera,framing:s.framing};await page.locator('canvas').screenshot({path:dir+'/'+name+'-'+mode+'.png'});}
   assert.ok(Math.abs(frames.default.camera.distance/frames.reference.camera.distance-1.14)<1e-8);const ratio=frames.default.framing.hero.heightPx/frames.reference.framing.hero.heightPx;assert.ok(ratio>.84&&ratio<.92);assert.ok(frames.default.framing.deckArea>=frames.reference.framing.deckArea-1e-7);assert.deepEqual(errors,[]);
   rows.push({weaponId,candidate,viewport:{width:1100,height:780},startTick:first.tick,endTick:frozen.tick,wallMs,activeSeconds:(frozen.tick-first.tick)/60,screenHeightRatio:ratio,frames,phases,performance:frozen.performance,feedback:frozen.feedback,video:name+'.webm'});
  }finally{await context.close();if(video)await video.saveAs(dir+'/'+name+'.webm');await rm(tmp,{recursive:true,force:true});}
 }
 // Portrait same-tick real scene framing, not desktop extrapolation.
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});try{await page.goto(url);await page.locator('#quality').selectOption('light');await page.locator('#arena-profile').selectOption('g17OpenCrossing');await page.locator('#start').click();await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).metrics.contactsOut>0,null,{timeout:180000});await page.locator('#pause').click();const read=()=>page.locator('#telemetry').textContent().then(JSON.parse),frames={};for(const mode of ['reference','default']){await page.locator('#camera-mode').selectOption(mode);const s=await read();assert.ok(s.framing.hero?.inside);frames[mode]={tick:s.tick,camera:s.camera,framing:s.framing};await page.locator('canvas').screenshot({path:dir+'/portrait-'+mode+'.png'});}assert.equal(frames.reference.tick,frames.default.tick);assert.ok(Math.abs(frames.default.camera.distance/frames.reference.camera.distance-1.14)<1e-8);rows.push({portrait:true,frames});}finally{await page.close();}
 await writeFile(dir+'/manifest.json',JSON.stringify(rows,null,2));console.log('G17_D_CAPTURE '+JSON.stringify(rows.map(r=>({weaponId:r.weaponId,candidate:r.candidate,portrait:r.portrait,startTick:r.startTick,endTick:r.endTick,wallMs:r.wallMs,activeSeconds:r.activeSeconds,screenHeightRatio:r.screenHeightRatio,video:r.video}))));
}finally{await browser.close();}
