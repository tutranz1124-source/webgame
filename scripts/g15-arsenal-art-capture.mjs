import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ARSENAL_ART_IDS} from '../experiments/three-lab/creature/bridgebound-arsenal-art.mjs';
const out='preview/g15-arsenal-art',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:800,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/bridgebound-arsenal-art-gallery.html');
 await page.waitForFunction(()=>document.body.dataset.ready==='true');
 for(const id of ARSENAL_ART_IDS)for(let view=0;view<3;view++){
  const {canvas,...r}=await page.evaluate(([id,v])=>window.drawArsenal(id,v),[id,view]);
  assert.equal(r.id,id);assert.equal(r.view,view);assert.ok(r.draws>0&&r.draws<=24&&r.triangles>0&&r.triangles<10000);
  const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+id+'-'+view+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.equal(rows.length,18);assert.equal(new Set(rows.map(r=>r.hash)).size,18);assert.deepEqual(errors,[]);
 console.log('G15_C_ARSENAL_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
