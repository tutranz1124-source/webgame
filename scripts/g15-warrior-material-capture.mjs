import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-warrior-material';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const manifest=[];
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const [phase,angle] of [['move','front'],['windup','front'],['contact','front'],['contact','back']]){
  const pair=[];
  for(const variant of ['baseline','candidate']){
   await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-warrior-material-gallery.html?'+new URLSearchParams({phase,angle,variant}));
   await page.waitForFunction(()=>document.body.dataset.ready==='true');assert.deepEqual(errors,[]);
   const evidence=JSON.parse(await page.locator('body').getAttribute('data-evidence'));const name=phase+'-'+angle+'-'+variant;
   const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});const row={...evidence,name,hash:createHash('sha256').update(png).digest('hex')};manifest.push(row);pair.push(row);
  }
  assert.equal(pair[0].tick,pair[1].tick);assert.deepEqual(pair[0].root,pair[1].root);assert.equal(pair[0].attackId,pair[1].attackId);assert.notEqual(pair[0].hash,pair[1].hash);
 }
 assert.equal(new Set(manifest.map(m=>m.hash)).size,8);console.log('G15_C16_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
