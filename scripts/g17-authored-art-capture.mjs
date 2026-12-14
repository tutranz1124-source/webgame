import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g17-c-authored-art',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const id of ['warGauntlets','dualBlades','claws'])for(const mode of ['baseline','authored']){
  const context=await browser.newContext({viewport:{width:720,height:510},deviceScaleFactor:1,recordVideo:{dir:out+'/raw',size:{width:960,height:680}}});
  const page=await context.newPage(),errors=[];let video=page.video();
  try{
   page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g17-authored-art-gallery.html?weapon='+id+'&mode='+mode);
   await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:120000});
   const files=[];for(const [label,fn] of [['overview',()=>window.g17Overview()],['start',()=>window.g17Frame(1)],['combat',()=>window.g17Frame(720)],['earned',()=>window.g17Frame(4200)]]){
    const m=await page.evaluate(fn);assert.equal(m.area,151200);assert.ok(m.draws>0&&m.triangles>0);
    const file=id+'-'+mode+'-'+label+'.png',png=await page.screenshot({path:out+'/'+file});assert.ok(png.length>1000);files.push({file,sha256:createHash('sha256').update(png).digest('hex'),...m});
   }
   await page.evaluate(()=>window.g17Frame(1));
   const m=await page.evaluate(()=>window.playG17());assert.equal(m.lastTick,4500);assert.ok(m.elapsed>=25000&&m.elapsed<40000);assert.ok(m.frames>0&&m.contacts.some(e=>e.sourceId===0));assert.deepEqual(errors,[]);
   await context.close();const file=id+'-'+mode+'.webm';await video.saveAs(out+'/'+file);await video.delete();const bytes=await readFile(out+'/'+file);assert.ok(bytes.length>1000);
   rows.push({...m,files,video:{file,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length}});
   console.log('G17_C_AUTHORED_REALTIME '+JSON.stringify({...m,contacts:m.contacts.length,trace:m.trace.length}));
  }finally{await context.close();}
 }
 assert.equal(rows.length,6);for(const id of ['warGauntlets','dualBlades','claws']){const [a,b]=rows.filter(x=>x.id===id);assert.ok(Math.abs(b.distance/a.distance-1)<1e-9);assert.equal(a.runId,b.runId);assert.deepEqual(a.contacts,b.contacts);assert.deepEqual(a.clipBoundary,b.clipBoundary);}
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
