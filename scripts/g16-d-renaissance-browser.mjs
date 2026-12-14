import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir} from 'node:fs/promises';
const dir='artifacts/g16-d';await mkdir(dir,{recursive:true});const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const mobile of [false,true]){const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:2,hasTouch:mobile,isMobile:mobile,acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4174/bridgebound/renaissance-review.html');await page.locator('#start').click();const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=30);const s=await read();assert.equal(s.bounds.maxX-s.bounds.minX,460);assert.equal(s.bounds.maxZ-s.bounds.minZ,140);assert.ok(s.camera.distance<=310);assert.equal(await page.locator('canvas').count(),1);assert.match(await page.locator('#blessing-status').textContent(),/Not enabled/);
 await page.locator('#pause').click();const p=await read();await page.waitForTimeout(200);assert.deepEqual(await read(),p);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:dir+'/'+(mobile?'portrait':'desktop')+'.png'});
 const d=page.waitForEvent('download');await page.locator('#export').click();assert.match((await d).suggestedFilename(),/^renaissance-control-/);
 await page.locator('#retry').click();assert.notEqual((await read()).runId,p.runId);assert.deepEqual(errors,[]);await page.close();console.log('G16_D_CONTROL '+JSON.stringify({mobile,tick:p.tick,drawCalls:p.drawCalls,triangles:p.triangles,distance:p.camera.distance}));
}}finally{await browser.close();}
