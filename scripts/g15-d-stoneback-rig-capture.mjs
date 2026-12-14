import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='preview/g15-d-real-rig',rows=[];await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4173/bridgebound/stoneback-rig-review.html');await page.waitForFunction(()=>document.body.dataset.ready==='true');
 for(const kind of ['ingress','active','reaction','death']){
  const r=await page.evaluate(k=>window.nextStage(k),kind);assert.equal(r.kind,kind);assert.ok(r.drawCalls>0&&r.triangles>0);assert.ok(r.diagnostics.actors.some(a=>a.actorId===r.actorId&&a.visible));
  assert.ok(!rows.length||r.tick>rows.at(-1).tick);rows.push(r);await page.locator('canvas').screenshot({path:dir+'/'+kind+'.png'});
 }
 const end=await page.evaluate(()=>window.finishReview());assert.equal(end.actors,null);assert.equal(end.bridge,null);assert.equal(end.counts.created,end.counts.disposed);assert.deepEqual(errors,[]);
 console.log('G15_D_REAL_RIG_WEBGL '+JSON.stringify({rows,end}));
}finally{await writeFile(dir+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
