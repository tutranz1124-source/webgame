import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,readFile,writeFile} from 'node:fs/promises';
const dir='artifacts/g16-d-crossing';await mkdir(dir,{recursive:true});const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];
try{for(const [mobile,deck] of [[false,'classic'],[false,'crossing'],[true,'crossing']]){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:2,hasTouch:mobile,isMobile:mobile,acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4174/bridgebound/renaissance-review.html?deck='+deck);if(mobile)await page.locator('#auto').uncheck();await page.locator('#start').click();
 const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=10);
 if(mobile){
  const before=await read(),right=page.getByRole('button',{name:'Move right'});await right.scrollIntoViewIfNeeded();const b=await right.boundingBox(),session=await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:1}]});
  await page.waitForFunction(x=>JSON.parse(document.querySelector('#telemetry').textContent).position.x>x+5,before.position.x,{timeout:60000});
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(()=>document.querySelector('[data-move=ArrowRight]').getAttribute('aria-pressed')==='false');
  const released=await read();await page.waitForFunction(t=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=t+12,released.tick);
  assert.equal((await read()).position.x,released.position.x);await page.locator('#auto').check();
 }
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).metrics.contactsOut>0,null,{timeout:120000});
 await page.locator('#pause').click();const p=await read(),count=Number(await page.locator('#render-count').textContent());
 await page.waitForTimeout(200);assert.deepEqual(await read(),p);assert.equal(Number(await page.locator('#render-count').textContent()),count);
 assert.equal(p.bounds.maxX-p.bounds.minX,460);assert.equal(p.bounds.maxZ-p.bounds.minZ,140);assert.equal(p.visual.world.profile,deck);assert.equal(p.visual.world.area,64400);assert.equal(p.visual.cues.cursor,p.visual.cursor);assert.equal(p.visual.cues.accepted,0);assert.ok(p.camera.distance<=310);assert.equal(await page.locator('canvas').count(),1);assert.match(await page.locator('#blessing-status').textContent(),/Not enabled/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('#hp-meter').evaluate(el=>el.value),p.hp);await page.locator('canvas').screenshot({path:dir+'/'+(mobile?'portrait':deck)+'-combat.png'});await page.screenshot({path:dir+'/'+(mobile?'portrait':deck)+'-hud.png',fullPage:true});
 const d=page.waitForEvent('download');await page.locator('#export').click();const dl=await d;assert.match(dl.suggestedFilename(),/^renaissance-control-/);const report=JSON.parse(await readFile(await dl.path(),'utf8'));assert.equal(report.tick,p.tick);assert.equal(report.worldProfile,deck);assert.ok(report.performance.rafMs.samples>0&&report.performance.rafMs.samples<=240);assert.ok(report.performance.cpuSubmitMs.p95>=report.performance.cpuSubmitMs.p50);
 rows.push({mobile,deck,tick:p.tick,drawCalls:p.drawCalls,triangles:p.triangles,contacts:p.metrics.contactsOut,performance:report.performance,droppedSeconds:report.droppedSeconds});
 await page.locator('#retry').click();assert.notEqual((await read()).runId,p.runId);assert.deepEqual(errors,[]);await page.close();
}await writeFile(dir+'/manifest.json',JSON.stringify(rows,null,2));console.log('G16_D_CROSSING_BROWSER '+JSON.stringify(rows));}finally{await browser.close();}
