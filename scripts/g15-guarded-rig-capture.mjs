import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-guarded-rig',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const element of ['fire','earth']){
 const page=await browser.newPage({viewport:{width:900,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/bridgebound-guarded-rig-gallery.html?element='+element);
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const stage of ['gait','contact'])for(const view of [0,1])for(const variant of ['base','gait']){
  const {canvas,...r}=await page.evaluate(([s,v,i])=>window.drawGuarded(s,v,i),[stage,variant,view]);assert.ok(r.draws>0&&r.draws<45&&r.triangles<10000);
  const png=Buffer.from(canvas.split(',')[1],'base64');await writeFile(out+'/'+[element,stage,view,variant].join('-')+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,16);
for(let i=0;i<rows.length;i+=2){const a=rows[i],b=rows[i+1];for(const k of ['stage','view','element','tick','attackId','draws','triangles'])assert.equal(a[k],b[k]);if(a.stage==='contact')assert.equal(a.hash,b.hash);else assert.notEqual(a.hash,b.hash);}
console.log('G15_C_GUARDED_RIG_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
