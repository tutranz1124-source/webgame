import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g16-grand-crossing',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/world/g16-grand-crossing-gallery.html');await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const variant of ['classic','grand-fixture'])for(const [stage,portrait,quality] of [['overview',false,'high'],['overview',true,'low'],['entry',false,'high'],['move-24',false,'high'],['move-48',false,'high'],['contact',true,'low']]){
 const {canvas,...r}=await page.evaluate(x=>window.drawCrossing(...x),[variant,stage,portrait,quality]);assert.ok(r.draws>0&&r.draws<=45&&r.triangles<11000);
 const png=Buffer.from(canvas.split(',')[1],'base64');assert.ok(png.length>1000);await writeFile(out+'/'+[variant,stage,portrait?'portrait':'desktop',quality].join('-')+'.png',png);rows.push({...r,hash:createHash('sha256').update(png).digest('hex')});
 }assert.deepEqual(errors,[]);assert.equal(rows.length,12);
 for(let i=0;i<6;i++){const a=rows[i],b=rows[i+6];assert.equal(a.area,64400);assert.equal(b.area,96000);assert.equal(a.frameTick,b.frameTick);if(a.stage.startsWith('move-')||a.stage==='contact')assert.ok(Number.isSafeInteger(a.frameTick)&&a.frameTick>0);assert.notEqual(a.hash,b.hash);}
 console.log('G16_C_GRAND_CROSSING_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
