import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g16-calibrated-contact-pairs',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [id,ticks] of Object.entries({warhammer:[162,262],spear:[146,216]})){
  const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
  try{
   page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g16-calibrated-contact-pairs.html?weapon='+id);
   await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:120000});
   for(const tick of ticks){
    let identity=null;
    for(const variant of ['baseline','refined'])for(const view of ['top','side']){
     const r=await page.evaluate(([t,v,w])=>window.drawG16Pair(t,v,w),[tick,variant,view]);
     assert.equal(r.id,id);assert.equal(r.tick,tick);assert.equal(r.variant,variant);assert.equal(r.view,view);
     assert.equal(r.area,96000);assert.ok(r.striking.triangles>0&&r.draws>0&&r.draws<75&&r.triangles<17000);
     const key=[r.eventId,r.attackId,r.targetId,r.windowId];if(identity)assert.deepEqual(key,identity);else identity=key;
     if(id==='warhammer')assert.equal(r.surface.torso.length,variant==='baseline'?0:3);
     else assert.equal(r.surface.torso.length,3);
     const file=id+'-'+tick+'-'+variant+'-'+view+'.png',png=await page.screenshot({path:out+'/'+file});
     assert.ok(png.length>1000);rows.push({...r,file,sha256:createHash('sha256').update(png).digest('hex')});
    }
   }
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 assert.equal(rows.length,16);console.log('G16_C_CALIBRATED_CONTACT_CAPTURES '+JSON.stringify(rows.map(({surface,...r})=>({...r,regions:Object.fromEntries(Object.entries(surface).map(([k,v])=>[k,v.length]))}))));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
