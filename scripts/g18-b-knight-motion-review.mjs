import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir='g18-b-evidence';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
 for(const weapon of ['warGauntlets','dualBlades','claws']){
  const context=await browser.newContext({viewport:{width:720,height:520},recordVideo:{dir,size:{width:720,height:520}}});
  try{
   const page=await context.newPage(),errors=[],unexpected=[];
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))unexpected.push(r.url());});
   await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/g18-knight-motion-review.html');
   await page.waitForFunction(()=>window.g18BReady===true,{},{timeout:45000});
   const result=await page.evaluate(w=>window.g18BReview(w),weapon);
   assert.equal(result.ticks,18000);assert.ok(result.webgl2);
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
   results.push(result);console.log('G18_B_ACTUAL '+JSON.stringify(result));
   for(const [name,url] of Object.entries(await page.evaluate(()=>window.g18BImages))){
    await writeFile(dir+'/'+weapon+'-'+name+'.png',Buffer.from(url.split(',')[1],'base64'));
   }
  }finally{await context.close();}
 }
 await writeFile(dir+'/manifest.json',JSON.stringify({scope:'isolated actual source Knight skeletal driver, not integrated host',results},null,2));
}finally{await browser.close();}
