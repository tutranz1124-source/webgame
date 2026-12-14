import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g16-crawler-ingress-surface',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/g16-crawler-ingress-surface-gallery.html');await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const side of ['north','south'])for(const stage of ['climb','crest','land'])for(const profile of ['classic','tapered']){
  const {canvas,...r}=await page.evaluate(([a,b,c])=>window.drawIngress(a,b,c),[side,stage,profile]);
  assert.equal(r.side,side);assert.equal(r.stage,stage);assert.equal(r.profile,profile);assert.ok(r.tick>0&&r.actorId>0&&r.draws>0&&r.draws<70&&r.triangles<16000);
  const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+side+'-'+stage+'-'+profile+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.deepEqual(errors,[]);assert.equal(rows.length,12);
 for(let i=0;i<rows.length;i+=2){const a=rows[i],b=rows[i+1];for(const k of ['tick','actorId','anchor','root'])assert.deepEqual(a[k],b[k]);}
 console.log('G16_C_INGRESS_SURFACE_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
