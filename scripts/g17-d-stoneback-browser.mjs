// Natural unaccelerated browser lead-in; no synthetic elite or clock manipulation.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile,rm} from 'node:fs/promises';
const dir='artifacts/g17-d-feel/stoneback',tmp=dir+'/tmp';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let context,video;
try{
 context=await browser.newContext({viewport:{width:900,height:700},deviceScaleFactor:1,recordVideo:{dir:tmp,size:{width:900,height:700}}});
 const page=await context.newPage();video=page.video();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 await page.goto('http://127.0.0.1:4174/bridgebound/g16-diagnostic-review.html');
 await page.locator('#quality').selectOption('light');await page.locator('#starter').selectOption('warGauntlets');
 assert.equal(await page.locator('#arena-profile').inputValue(),'g17OpenCrossing');
 await page.locator('#start').click();await page.locator('#arena').scrollIntoViewIfNeeded();const began=Date.now();
 await page.waitForFunction(()=>{const s=JSON.parse(document.querySelector('#telemetry').textContent);return s.tick>=14100||s.status!=='running';},null,{timeout:720000,polling:500});
 let s=await read();assert.equal(s.status,'running');assert.equal(s.visual.elite.feelFirst,true);
 const startTick=s.tick,startWallMs=Date.now()-began,rows=[],receipts=new Map(),phaseTicks=new Set();
 let firstReceiptWall=null,firstWindup=false;
 const capture=()=>{const poses=s.visual.elite.actors.filter(a=>a.kind==='active').map(a=>a.pose);
  for(const p of poses){phaseTicks.add(p.tick+':'+p.actorId);if(p.phase==='windup')firstWindup=true;}
  for(const e of s.recentReceipts.filter(e=>e.kind==='contact'&&e.definitionId==='stonebackSlam')){if(!receipts.has(e.eventId)){receipts.set(e.eventId,e);firstReceiptWall??=Date.now();}}
  rows.push({tick:s.tick,wallMs:Date.now()-began,poses,receipts:[...receipts.values()],hp:s.hp});
 };
 while(s.status==='running'&&s.tick<21600&&Date.now()-began<1000000){
  capture();
  if(firstReceiptWall!==null&&Date.now()-firstReceiptWall>=12000&&firstWindup)break;
  await page.waitForTimeout(100);s=await read();
 }
 await page.locator('#pause').click();s=await read();capture();
 await page.locator('canvas').screenshot({path:dir+'/end.png'});
 const manifest={weaponId:'warGauntlets',note:'Full unaccelerated lead-in; offsets relative to Start click',video:'stoneback.webm',startTick,startWallMs,endTick:s.tick,endWallMs:Date.now()-began,activePoseSamples:phaseTicks.size,firstWindup,receiptCount:receipts.size,rows};
 await writeFile(dir+'/manifest.json',JSON.stringify(manifest,null,2));
 assert.equal(s.status,'running');assert.ok(firstWindup&&phaseTicks.size>0&&receipts.size>0,'natural Stoneback windup/contact not observed');assert.deepEqual(errors,[]);
 console.log('G17_D_HEAVY_BROWSER '+JSON.stringify({...manifest,rows:undefined}));
}finally{if(context)await context.close();if(video)await video.saveAs(dir+'/stoneback.webm');await rm(tmp,{recursive:true,force:true});await browser.close();}
