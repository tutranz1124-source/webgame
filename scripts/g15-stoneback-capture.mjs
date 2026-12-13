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
 let failPage=null;const recordError=e=>{errors.push(String(e));failPage?.(new Error(String(e)));};
 page.on('pageerror',recordError);page.on('console',m=>{if(m.type()==='error')recordError(m.text());});
 const requests=[...selections.map(a=>[...a,false,0,false]),...selections.map(a=>[...a,true,0,false]),...Array.from({length:6},(_,i)=>i).flatMap(i=>[false,true].map(reduced=>['move','front',reduced,true,i,true]))];
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const [phase,angle,reduced,walking,stride,sequence] of requests){
  const name=sequence?'sequence-'+stride+(reduced?'-reduced':''):(walking?'gait-':'')+phase+'-'+angle+(reduced?'-reduced':'');
  const url='http://127.0.0.1:4173/experiments/three-lab/creature/bridgebound-stoneback-gallery.html?'+new URLSearchParams({phase,angle,reduced:reduced?'1':'0',gait:walking?'1':'0',stride:String(stride),sequence:sequence?'1':'0'});
  try{await Promise.race([new Promise((_,reject)=>{failPage=reject;}),(async()=>{await page.goto(url);await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:60000});})()]);}
  catch(e){throw new Error(name+' failed: '+errors.join('; ')+' '+e.message,{cause:e});}finally{failPage=null;}assert.deepEqual(errors,[]);
  const row=JSON.parse(await page.locator('body').getAttribute('data-evidence'));
  assert.equal(row.requestedPhase,phase);assert.equal(row.sequence,sequence);if(!sequence)assert.equal(row.phase,phase);else assert.ok(['idle','move','waiting','windup','contact','followThrough','recovery','stagger'].includes(row.phase));assert.equal(row.angle,angle);assert.equal(row.reduced,reduced);assert.equal(row.walking,walking);assert.equal(row.stride,stride);
  assert.ok(Number.isSafeInteger(row.tick)&&row.tick>=0);assert.ok(Number.isSafeInteger(row.actorId)&&row.actorId>0);
  assert.ok(Number.isFinite(row.yaw)&&Number.isFinite(row.progress)&&row.progress>=0&&row.progress<=1);
  for(const v of [row.root,row.min,row.max])assert.ok(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite));
  assert.equal(row.root[1],0);assert.equal(row.floorY,0);
  assert.ok(row.min.every((v,i)=>v<row.max[i]),name+' nondegenerate bounds');
  assert.ok(row.min[1]>=row.floorY-epsilon,name+' model penetrates the actual floor: '+row.min[1]);
  assert.ok(row.min[1]<=row.floorY+epsilon,name+' model floats above the actual floor: '+row.min[1]);
  assert.ok(row.drawCalls>0&&row.drawCalls<40);assert.ok(row.triangles>0&&row.triangles<15000);
  if(['idle','move','waiting','stagger'].includes(row.phase))assert.equal(row.attackId,null);
  else assert.ok(Number.isSafeInteger(row.attackId)&&row.attackId>0);
  if(!sequence&&phase==='contact')assert.ok(Number.isSafeInteger(row.contactEventId)&&row.contactEventId>0);
  if(walking){assert.equal(row.feet.length,2);for(const f of row.feet){assert.ok(distance(f.local,f.target)<1e-6);assert.ok(f.minY>=-epsilon);if(f.locked){assert.ok(f.anchor);assert.ok(distance(f.world,f.anchor)<1e-6);}}if(phase==='move'&&!sequence)assert.ok(row.feet.some(f=>f.local[1]>2.4+1e-6));}else assert.equal(row.feet,null);
  const png=await page.locator('canvas').screenshot({path:out+'/'+name+'.png'});
  manifest.push({...row,name,hash:createHash('sha256').update(png).digest('hex')});
 }
 const lookup=name=>{const row=manifest.find(x=>x.name===name);assert.ok(row,name);return row;};
 const match=(a,b)=>{for(const k of ['tick','actorId','attackId','contactEventId','root','yaw','progress'])assert.deepEqual(a[k],b[k],a.name+' / '+b.name+' '+k);};
 assert.equal(manifest.length,36);
 for(const prefix of ['','gait-']){
  assert.equal(new Set(manifest.filter(x=>x.walking===(prefix==='gait-')&&!x.reduced&&!x.sequence).map(x=>x.hash)).size,7);
  for(const phase of phases)match(lookup(prefix+phase+'-front'),lookup(prefix+phase+'-front-reduced'));
  for(const phase of ['windup','contact']){const front=lookup(prefix+phase+'-front'),back=lookup(prefix+phase+'-back');match(front,back);assert.deepEqual(front.min,back.min);assert.deepEqual(front.max,back.max);}
 }
 for(const reduced of [false,true]){
  const suffix=reduced?'-reduced':'',rows=Array.from({length:6},(_,i)=>lookup('sequence-'+i+suffix));
  assert.equal(new Set(rows.map(r=>r.hash)).size,6);assert.ok(distance(rows[0].root,rows.at(-1).root)>0);assert.equal(rows[0].phase,'move');assert.ok(rows.some(r=>r.feet.some(f=>f.local[1]>2.4+1e-6)));
  for(let i=0;i<rows.length;i++){assert.equal(rows[i].tick,rows[0].tick+i);assert.deepEqual(rows[i].strideStart,rows[0].strideStart);assert.equal(rows[i].actorId,rows[0].actorId);if(!reduced){const low=lookup('sequence-'+i+'-reduced');match(rows[i],low);assert.equal(rows[i].phase,low.phase);}}
 }
 console.log('G15_C29_RENDER '+JSON.stringify(manifest));
}finally{await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2));await browser.close();}
