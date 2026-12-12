import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-crawler-material';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const manifest=[];
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const phase of ['move','windup','contact'])for(const variant of ['baseline','candidate']){
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-crawler-material-gallery.html?'+new URLSearchParams({phase,variant}));
  await page.waitForFunction(()=>document.body.dataset.ready==='true');assert.deepEqual(errors,[]);
  const evidence=JSON.parse(await page.locator('body').getAttribute('data-evidence'));const name=phase+'-'+variant;
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});manifest.push({...evidence,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 for(const fade of [.5,1]){
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-crawler-material-gallery.html?'+new URLSearchParams({phase:'contact',variant:'candidate',fade}));
  await page.waitForFunction(()=>document.body.dataset.ready==='true');assert.deepEqual(errors,[]);
  const evidence=JSON.parse(await page.locator('body').getAttribute('data-evidence'));const name='manual-fade-'+fade;
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});manifest.push({...evidence,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 for(const phase of ['move','windup','contact']){
  const [a,b]=manifest.filter(m=>m.phase===phase&&m.fade===0);
  assert.equal(a.tick,b.tick);assert.equal(a.actorId,b.actorId);assert.deepEqual(a.root,b.root);assert.notEqual(a.hash,b.hash);
 }
 assert.equal(new Set(manifest.map(m=>m.hash)).size,8);
 console.log('G15_C15_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
