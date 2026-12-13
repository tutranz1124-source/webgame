import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-stoneback-split-holds',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const side of ['north','south'])for(const [stage,progress] of [['climb','.35'],['climb','.65'],['crest','.3']])for(const holdProfile of ['classic','stonebackSplit']){
  const name=[side,stage,progress,holdProfile].join('-');
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-ingress-gallery.html?'+new URLSearchParams({side,stage,progress,actual:'1',holdProfile}));
  await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:60000});
  const r=JSON.parse(await page.locator('body').getAttribute('data-evidence'));
  assert.deepEqual(errors,[]);assert.equal(r.actual,true);assert.equal(r.holdProfile,holdProfile);assert.equal(r.side,side);assert.equal(r.stage,stage);
  assert.equal(r.penetrations,0);assert.ok(r.drawCalls>0&&r.drawCalls<40&&r.triangles>0&&r.triangles<15000);
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});
  rows.push({...r,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.equal(rows.length,12);
 for(const a of rows.filter(r=>r.holdProfile==='classic')){
  const b=rows.find(r=>r.holdProfile==='stonebackSplit'&&r.side===a.side&&r.stage===a.stage&&r.threshold===a.threshold);
  assert.ok(b);for(const k of ['tick','actorId','anchor','root','yaw','landing','progress'])assert.deepEqual(a[k],b[k]);assert.notEqual(a.hash,b.hash);
 }
 console.log('G15_C_SPLIT_HOLDS_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
