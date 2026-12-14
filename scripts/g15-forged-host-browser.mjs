import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base=process.env.G15_PLAYTEST_URL??'http://127.0.0.1:4175/preview/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const out='artifacts/g15-shell';await mkdir(out,{recursive:true});
try{
 const context=await browser.newContext({viewport:{width:1000,height:820},reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=new URL('bridgebound/simulation-review.html',base);
 await page.goto(url.href);assert.equal(await page.locator('#art-current').textContent(),'Classic');
 await page.locator('#art-forged').click();assert.equal(await page.locator('#art-current').textContent(),'Abyss Forged (review)');
 for(const profile of ['abyssForged','classic']){
  if(profile==='classic'){await page.goto(url.href+'?art=unknown');assert.equal(await page.locator('#art-current').textContent(),'Classic');}
  await page.locator('#arena-review canvas').waitFor();
  await page.getByRole('button',{name:'Start simulation',exact:true}).click();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('#telemetry').textContent).outgoing>0,{},{timeout:90000});
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  const s=JSON.parse(await page.locator('#telemetry').textContent());
  assert.equal(s.visual.warrior.artProfile,profile);assert.ok(s.visual.warrior.visible&&s.visual.contacts>0);
  assert.ok(await page.locator('#art-choices').isHidden());
  await page.locator('#arena-review canvas').screenshot({path:out+'/host-'+profile+'.png'});
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Restart simulation',exact:true}).click();
  const r=JSON.parse(await page.locator('#telemetry').textContent());assert.notEqual(r.runId,s.runId);assert.equal(r.visual.warrior.artProfile,profile);
 }
 assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);assert.deepEqual(errors,[]);
 await context.close();
}finally{await browser.close();}
