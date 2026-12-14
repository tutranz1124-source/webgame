import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g16-hammer-edge-art',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g16-actual-rig-gallery.html?weapon=warhammer');
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const profile of ['classic','longHaft','broadHead'])for(const view of ['top','side']){
  const {canvas,...r}=await page.evaluate(([v,p])=>window.drawG16Contact(v,p),[view,profile]);
  assert.equal(r.profile,profile);assert.equal(r.area,96000);assert.ok(r.head?.triangles>0&&r.draws<75&&r.triangles<17000);
  const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+profile+'-'+view+'.png',png);
  rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.equal(rows.length,6);for(const r of rows){for(const k of ['tick','eventId','attackId','targetId','reach'])assert.equal(r[k],rows[0][k]);}
 assert.deepEqual(errors,[]);console.log('G16_C_HAMMER_ART_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
