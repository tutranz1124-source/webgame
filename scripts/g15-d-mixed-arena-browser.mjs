import assert from 'node:assert/strict';import {chromium} from 'playwright';import {mkdir,writeFile} from 'node:fs/promises';
const dir='artifacts/g15-shell';await mkdir(dir,{recursive:true});const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));const base='http://127.0.0.1:4174/bridgebound/';
 await page.goto(base+'mixed-arena-review.html');await page.locator('canvas').waitFor();await page.locator('#start').click();const read=()=>page.locator('#telemetry').textContent().then(JSON.parse);
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).tick>=30,null,{timeout:60000});
 await page.locator('#pause').click();const paused=await read();await page.waitForTimeout(250);assert.equal((await read()).tick,paused.tick);
 await page.locator('#retry').click();assert.notEqual((await read()).runId,paused.runId);
 await page.goto(base+'mixed-arena-capture.html');await page.waitForFunction(()=>document.body.dataset.ready==='true');const rows=[];
 for(const kind of ['mixed','warning','death','heavy','signature','elemental']){const r=await page.evaluate(k=>window.captureMixed(k),kind);assert.equal(r.kind,kind);assert.ok(r.drawCalls>0&&r.triangles>0);
  if(kind==='mixed')assert.ok(r.visual.warrior.visible&&r.visual.crawlers.visible&&r.visual.elite.actors.some(a=>a.kind==='active'));
  rows.push(r);await page.locator('canvas').screenshot({path:dir+'/mixed-'+kind+'.png'});}
 assert.ok(await page.evaluate(()=>window.finish()));assert.deepEqual(errors,[]);await writeFile(dir+'/mixed-manifest.json',JSON.stringify(rows,null,2));console.log('G15_D_MIXED_WEBGL '+JSON.stringify(rows));
}finally{await browser.close();}
