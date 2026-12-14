import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ARSENAL_ART_IDS} from '../experiments/three-lab/creature/bridgebound-arsenal-art.mjs';
const out='preview/g16-contact-geometry',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const id of ARSENAL_ART_IDS){
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g16-contact-geometry-gallery.html?weapon='+id);await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const view of ['top','side']){
 const {canvas,...r}=await page.evaluate(v=>window.drawContact(v),view);assert.equal(r.id,id);assert.ok(r.tick>0&&r.eventId>0&&r.attackId>0&&r.targetId>0&&r.projection.diskGap>=0&&r.draws<=65&&r.triangles<13000);
 const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+id+'-'+view+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,12);for(let i=0;i<12;i+=2){assert.equal(rows[i].eventId,rows[i+1].eventId);assert.deepEqual(rows[i].projection,rows[i+1].projection);assert.notEqual(rows[i].hash,rows[i+1].hash);}
console.log('G16_C_CONTACT_GEOMETRY_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
