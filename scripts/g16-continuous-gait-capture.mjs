import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g16-continuous-gait',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [id,[center,actorId]] of Object.entries({dualBlades:[9028,62],warhammer:[736,3],spear:[14707,104]})){
  const page=await browser.newPage({viewport:{width:960,height:680},deviceScaleFactor:1}),errors=[];
  try{
   page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g16-continuous-gait-gallery.html?weapon='+id);
   await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:120000});
   assert.deepEqual(await page.evaluate(()=>window.g16GaitTicks),[center-2,center-1,center,center+1,center+2]);
   for(const tick of [center-1,center,center+1]){
    let identity=null;
    for(const variant of ['compact','continuous'])for(const view of ['top','side']){
     const r=await page.evaluate(([t,v,w])=>window.drawG16Gait(t,v,w),[tick,variant,view]);
     assert.equal(r.id,id);assert.equal(r.actorId,actorId);assert.equal(r.tick,tick);assert.equal(r.variant,variant);assert.equal(r.view,view);
     const key=[r.root,r.yaw,r.phase];if(identity)assert.deepEqual(key,identity);else identity=key;
     assert.ok(r.draws>0&&r.triangles>0&&r.sole.feet.length===4&&Number.isFinite(r.delta));if(variant==='continuous')assert.equal(r.clamps,0);
     const file=id+'-'+tick+'-'+variant+'-'+view+'.png',png=await page.screenshot({path:out+'/'+file});
     assert.ok(png.length>1000);rows.push({...r,file,sha256:createHash('sha256').update(png).digest('hex')});
    }
   }
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 assert.equal(rows.length,36);console.log('G16_C_CONTINUOUS_GAIT_CAPTURE '+JSON.stringify(rows.map(({sole,...r})=>({...r,minY:sole.minY,overhang:sole.overhang}))));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
