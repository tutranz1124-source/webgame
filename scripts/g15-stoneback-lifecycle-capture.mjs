import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-stoneback-lifecycle',manifest=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const reduced of [false,true]){
  const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-lifecycle-gallery.html?reduced='+(reduced?1:0));
  await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
  for(const name of ['reaction','death-0','death-12','death-27','death-54','death-69','death-83']){
   const r=await page.evaluate(n=>window.drawLifecycle(n),name);assert.equal(r.name,name);assert.equal(r.reduced,reduced);
   assert.ok(r.eventId>0&&r.actorId>0&&r.min[1]>=-1e-5);
   assert.ok(r.drawCalls>0&&r.drawCalls<40&&r.triangles>0&&r.triangles<15000);
   if(r.kind==='death'){assert.ok(r.terminalEventId>r.eventId);assert.ok(Math.abs(r.min[1])<1e-5);}
   const png=await page.locator('canvas').screenshot({path:out+'/'+name+(reduced?'-reduced':'')+'.png'});
   manifest.push({...r,hash:createHash('sha256').update(png).digest('hex')});
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 for(const a of manifest.filter(x=>!x.reduced)){const b=manifest.find(x=>x.reduced&&x.name===a.name);for(const k of ['tick','actorId','eventId','terminalEventId','root','yaw','fade'])assert.deepEqual(a[k],b[k],a.name+' '+k);}
 for(const reduced of [false,true]){const rows=manifest.filter(r=>r.reduced===reduced&&r.kind==='death');assert.equal(rows.length,6);assert.equal(new Set(rows.map(r=>r.terminalEventId)).size,1);assert.ok(new Set(rows.map(r=>r.hash)).size>=5);assert.equal(rows[0].fade,0);assert.ok(rows.at(-1).fade>.9);}
 console.log('G15_C_ACTUAL_LIFECYCLE_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
