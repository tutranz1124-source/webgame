import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-warrior-weighted',rows=[];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const element of ['fire','earth'])for(const attunement of ['classic','abyssForged']){
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:4174/experiments/three-lab/creature/bridgebound-warrior-weighted-gallery.html?'+new URLSearchParams({element,attunement}));
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:90000});
 for(const name of (attunement==='classic'?['windup','contact','follow-through','recovery','receipt']:['windup','receipt']))for(const variant of ['base','weighted']){
  const r=await page.evaluate(([n,v])=>window.drawWeighted(n,v),[name,variant]);assert.equal(r.name,name);assert.equal(r.variant,variant);assert.equal(r.element,element);assert.ok(r.drawCalls>0&&r.drawCalls<45);
  // Capture the actual WebGL canvas, not the DOM overlay with variant text.
  const {canvas,...evidence}=r;assert.ok(canvas.startsWith('data:image/png;base64,'));
  const png=Buffer.from(canvas.slice('data:image/png;base64,'.length),'base64');
  await writeFile(out+'/'+[element,attunement,name,variant].join('-')+'.png',png);
  rows.push({...evidence,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.deepEqual(errors,[]);await page.close();
}
assert.equal(rows.length,28);
for(let i=0;i<rows.length;i+=2){const a=rows[i],b=rows[i+1];for(const k of ['tick','root','yaw','attackId','windowId','phase','progress','drawCalls','triangles'])assert.deepEqual(a[k],b[k]);if(a.name==='receipt'){assert.deepEqual(a.transforms,b.transforms);assert.equal(a.hash,b.hash,a.element+' '+a.attunement+' actual contact pixels');}else {assert.notDeepEqual(a.transforms,b.transforms);assert.notEqual(a.hash,b.hash);}}
for(const b of rows.filter(r=>r.attunement==='abyssForged')){
 const a=rows.find(r=>r.attunement==='classic'&&r.element===b.element&&r.name===b.name&&r.variant===b.variant);
 assert.ok(a);for(const k of ['tick','root','yaw','attackId','windowId','phase','progress','drawCalls','transforms'])assert.deepEqual(a[k],b[k]);assert.ok(b.triangles<=a.triangles);assert.notEqual(a.hash,b.hash);
}
console.log('G15_C_WEIGHTED_RENDER '+JSON.stringify(rows));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(rows,null,2));await browser.close();}
