import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-warrior-forged',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const element of ['fire','earth'])for(const tier of ['initiate','adept','master']){
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/bridgebound-warrior-forged-gallery.html?'+new URLSearchParams({element,tier}));
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const [name,angle] of (tier==='initiate'?[['move','front'],['windup','front'],['neutral','front'],['neutral','back'],['element','front'],['element','back']]:[['element','front'],['element','back']]))for(const profile of ['classic','abyssForged']){
  const r=await page.evaluate(args=>window.drawWarrior(...args),[name,profile,angle]);assert.equal(r.name,name);assert.equal(r.profile,profile);assert.equal(r.angle,angle);assert.equal(r.tier,tier);assert.ok(r.drawCalls>0&&r.drawCalls<45);if(name==='element')assert.equal(r.element,element);
  const file=[element,tier,name,angle,profile].join('-'),png=await page.locator('canvas').screenshot({path:out+'/'+file+'.png'});rows.push({...r,selectedElement:element,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,40);for(let i=0;i<rows.length;i+=2){const a=rows[i],b=rows[i+1];for(const k of ['tier','tick','root','yaw','attackId','element','drawCalls'])assert.deepEqual(a[k],b[k]);assert.notEqual(a.hash,b.hash);assert.ok(b.triangles<=a.triangles*1.65);}
console.log('G15_C_FORGED_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
