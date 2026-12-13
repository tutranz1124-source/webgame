import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-stoneback';await mkdir(out,{recursive:true});const manifest=[];
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const [phase,angle,reduced] of [['move','front',false],['windup','front',false],['contact','front',false],['followThrough','front',false],['recovery','front',false],['windup','back',false],['contact','front',true]]){
  const name=phase+'-'+angle+(reduced?'-reduced':'');
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-gallery.html?'+new URLSearchParams({phase,angle,reduced:reduced?'1':'0'}));
  await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:60000});assert.deepEqual(errors,[]);
  const row=JSON.parse(await page.locator('body').getAttribute('data-evidence'));assert.equal(row.phase,phase);assert.ok(row.drawCalls>0&&row.drawCalls<40);assert.ok(row.triangles>0&&row.triangles<15000);
  if(phase==='contact')assert.ok(Number.isSafeInteger(row.contactEventId));
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});manifest.push({...row,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.equal(new Set(manifest.map(x=>x.hash)).size,7);
 const full=manifest.find(x=>x.name==='contact-front'),low=manifest.find(x=>x.name==='contact-front-reduced');assert.equal(full.tick,low.tick);assert.equal(full.contactEventId,low.contactEventId);assert.deepEqual(full.root,low.root);
 console.log('G15_C20_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
