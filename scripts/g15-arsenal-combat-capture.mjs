import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ARSENAL_ART_IDS} from '../experiments/three-lab/creature/bridgebound-arsenal-art.mjs';
const out='preview/g15-arsenal-combat-rig',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const id of ARSENAL_ART_IDS)for(const reduced of [false,true]){
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/bridgebound-arsenal-combat-gallery.html?weapon='+id+'&reduced='+Number(reduced));
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const stage of ['windup','contact']){
  const {canvas,...r}=await page.evaluate(s=>window.drawArsenalCombat(s),stage);assert.equal(r.id,id);assert.equal(r.stage,stage);assert.ok(r.draws>0&&r.draws<=60&&r.triangles<12000);
  const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+[id,Number(reduced),stage].join('-')+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,24);
for(let i=0;i<rows.length;i+=4){const [a,b,c,d]=rows.slice(i,i+4);assert.equal(a.attackId,b.attackId);assert.equal(c.attackId,d.attackId);assert.ok(a.tick<b.tick&&c.tick<d.tick);assert.notEqual(a.hash,b.hash);assert.notEqual(c.hash,d.hash);for(const [x,y] of [[a,c],[b,d]])for(const k of ['tick','attackId','windowId','draws','triangles'])assert.equal(x[k],y[k]);}
console.log('G15_C_ARSENAL_COMBAT_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
