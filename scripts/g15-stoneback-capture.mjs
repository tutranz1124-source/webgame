import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='preview/g15-stoneback';await mkdir(out,{recursive:true});const manifest=[];
const phases=['move','windup','contact','followThrough','recovery'];
const selections=[...phases.map(p=>[p,'front',false]),['windup','back',false],['contact','back',false],...phases.map(p=>[p,'front',true])];
const epsilon=1e-5;
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:980,height:700},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 for(const [phase,angle,reduced] of selections){
  const name=phase+'-'+angle+(reduced?'-reduced':'');
  await page.goto('http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-gallery.html?'+new URLSearchParams({phase,angle,reduced:reduced?'1':'0'}));
  await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:60000});assert.deepEqual(errors,[]);
  const row=JSON.parse(await page.locator('body').getAttribute('data-evidence'));
  assert.equal(row.phase,phase);assert.equal(row.angle,angle);assert.equal(row.reduced,reduced);
  assert.ok(Number.isSafeInteger(row.tick)&&row.tick>=0);assert.ok(Number.isSafeInteger(row.actorId)&&row.actorId>0);
  assert.ok(Number.isFinite(row.yaw)&&Number.isFinite(row.progress)&&row.progress>=0&&row.progress<=1);
  for(const v of [row.root,row.min,row.max])assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
  assert.equal(row.root[1],0);assert.equal(row.floorY,0);
  assert.ok(row.min.every((v,i)=>v<row.max[i]),name+' nondegenerate bounds');
  assert.ok(row.min[1]>=row.floorY-epsilon,name+' model penetrates the actual floor: '+row.min[1]);
  assert.ok(row.min[1]<=row.floorY+epsilon,name+' model floats above the actual floor: '+row.min[1]);
  assert.ok(row.drawCalls>0&&row.drawCalls<40);assert.ok(row.triangles>0&&row.triangles<15000);
  if(phase==='move')assert.equal(row.attackId,null);
  else assert.ok(Number.isSafeInteger(row.attackId)&&row.attackId>0);
  if(phase==='contact')assert.ok(Number.isSafeInteger(row.contactEventId)&&row.contactEventId>0);
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});
  manifest.push({...row,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 const lookup=name=>{const row=manifest.find(x=>x.name===name);assert.ok(row,name);return row;};
 const match=(a,b)=>{for(const k of ['tick','actorId','attackId','contactEventId','root','yaw','progress'])assert.deepEqual(a[k],b[k],a.name+' / '+b.name+' '+k);};
 assert.equal(manifest.length,12);
 assert.equal(new Set(manifest.filter(x=>!x.reduced).map(x=>x.hash)).size,7);
 for(const phase of phases)match(lookup(phase+'-front'),lookup(phase+'-front-reduced'));
 for(const phase of ['windup','contact']){const front=lookup(phase+'-front'),back=lookup(phase+'-back');match(front,back);assert.deepEqual(front.min,back.min);assert.deepEqual(front.max,back.max);}
 console.log('G15_C22_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
