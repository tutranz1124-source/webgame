import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g17-c-readable-forged',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const id of ['warGauntlets','dualBlades','claws'])for(const mode of ['forged','readable']){
  const page=await browser.newPage({viewport:{width:960,height:680},deviceScaleFactor:1}),errors=[];
  try{
   page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g17-readable-forged-gallery.html?weapon='+id+'&mode='+mode);
   await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:120000});
   for(const tick of [1,240,720,4200]){
    const m=await page.evaluate(t=>window.g17Frame(t),tick);assert.equal(m.tick,tick);assert.equal(m.area,151200);assert.ok(m.draws>0&&m.triangles>0);
    const file=id+'-'+mode+'-'+tick+'.png',png=await page.screenshot({path:out+'/'+file});assert.ok(png.length>1000);
    rows.push({id,mode,file,sha256:createHash('sha256').update(png).digest('hex'),...m});
   }
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 assert.equal(rows.length,24);
 for(const id of ['warGauntlets','dualBlades','claws'])for(const tick of [1,240,720,4200]){
  const [a,b]=rows.filter(r=>r.id===id&&r.tick===tick);for(const key of ['area','distance','draws','triangles','profile'])assert.equal(a[key],b[key]);assert.notEqual(a.sha256,b.sha256);
 }
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
