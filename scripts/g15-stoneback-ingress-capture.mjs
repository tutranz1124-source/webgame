import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-stoneback-ingress';await mkdir(out,{recursive:true});const manifest=[];
const selections=[['climb',.2],['climb',.8],['crest',.25],['crest',.75],['land',.7]];
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const side of ['north','south'])for(const [stage,threshold] of selections)for(const reduced of [false,true]){
  const name=side+'-'+stage+'-'+threshold+(reduced?'-reduced':'');
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-ingress-gallery.html?'+new URLSearchParams({stage,side,progress:String(threshold),reduced:reduced?'1':'0'}));
  await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:60000});assert.deepEqual(errors,[]);
  const row=JSON.parse(await page.locator('body').getAttribute('data-evidence'));
  assert.equal(row.side,side);assert.equal(row.stage,stage);assert.equal(row.threshold,threshold);assert.equal(row.reduced,reduced);assert.ok(row.progress>=threshold&&row.progress<1);
  assert.ok(Number.isSafeInteger(row.actorId)&&row.actorId>0&&Number.isSafeInteger(row.tick));assert.ok(row.vertices>0);assert.equal(row.penetrations,0,name);assert.equal(row.maxDepth,0);
  assert.ok(row.drawCalls>0&&row.drawCalls<40&&row.triangles>0&&row.triangles<15000);
  for(const v of [row.root,row.landing,row.min,row.max])assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});manifest.push({...row,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 assert.equal(manifest.length,20);for(const side of ['north','south'])assert.equal(new Set(manifest.filter(x=>x.side===side&&!x.reduced).map(x=>x.hash)).size,5);
 for(let i=0;i<manifest.length;i+=2)for(const k of ['tick','actorId','anchor','root','yaw','landing','progress','edge','side'])assert.deepEqual(manifest[i][k],manifest[i+1][k],k);
 for(const side of ['north','south']){const rows=manifest.filter(x=>x.side===side&&!x.reduced);for(let i=1;i<rows.length;i++){assert.ok(rows[i].tick>rows[i-1].tick);assert.equal(rows[i].actorId,rows[0].actorId);}}
 console.log('G15_C_ADVANCED_INGRESS_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
