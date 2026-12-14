// Isolated real-time comparison: actual natural elite pose samples, not a gameplay host.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {createG16Run} from '../../../bridgebound/g16-diagnostic.mjs';
import {earnedStarterIntent} from '../../../bridgebound/g16-three-starter.mjs';
import {BRIDGEBOUND_ELITE} from '../../../bridgebound/g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as pose} from './animation/bridgebound-stoneback.mjs';
import {sampleBridgeboundStonebackGait as gait} from './animation/bridgebound-stoneback-gait.mjs';
import {sampleBridgeboundStonebackStance as stance} from './animation/bridgebound-stoneback-stance.mjs';
const out='preview/g17-b-stoneback-motion';
mkdirSync(out,{recursive:true});
const clips=[];
for(const weaponId of ['warGauntlets','dualBlades','claws']){
 const run=createG16Run({runId:'g17-heavy-motion-'+weaponId,profile:'g17OpenCrossing',weaponId,seed:0});
 const states=[new Map(),new Map()], tracks=new Map();
 for(let i=0;i<21600&&run.snapshot().status==='running';i++){
  const before=run.snapshot(),moves=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}],movement=i<240?moves[Math.floor(i/60)]:undefined;
  run.step({autoEngage:i>=240,...(movement?{movement}:{}),...earnedStarterIntent(before)});
  const s=run.snapshot();
  if(s.status!=='running')break;
  for(const a of s.creatures.filter(a=>a.species==='stoneback'&&a.state==='active'&&a.targetable&&a.hp>0)){
   const pair=[];
   for(let j=0;j<2;j++){
    const old=states[j].get(a.id);
    const p=pose(old?.pose,{snapshot:s,actorId:a.id,rules:BRIDGEBOUND_ELITE,feelFirst:j===1});assert.ok(p);
    const g=gait(old?.gait,p.frame);assert.ok(g);
    const feet=[-1,1].map(side=>({side,target:[side*(8+1.5*p.frame.brace),2.4,-7]}));
    const q=stance(old?.stance,g.frame,feet);assert.ok(q);
    states[j].set(a.id,{pose:p.state,gait:g.state,stance:q.state});
    pair.push({pose:p.frame,stance:q.frame});
   }
   const [a0,b]=pair.map(x=>x.pose);
   assert.deepEqual([a0.root,a0.yaw,a0.phase,a0.progress,a0.attackId],[b.root,b.yaw,b.phase,b.progress,b.attackId]);
   if(b.phase==='contact')assert.deepEqual(a0,b);
   const track=tracks.get(a.id)??[];assert.ok(!track.length||track.at(-1)[0].pose.tick+1===s.tick,'noncontiguous active track');
   track.push(pair);tracks.set(a.id,track);
  }
 }
 const ordered=[...tracks.values()].sort((a,b)=>b.length-a.length);
 const track=ordered.find(x=>x.some(p=>p[0].pose.phase==='contact'))??ordered[0];
 assert.ok(track?.length>=36,'insufficient natural active trajectory '+weaponId);
 const contact=track.findIndex(p=>p[0].pose.phase==='contact');
 const start=contact<0?0:Math.max(0,contact-70);
 const frames=track.slice(start,Math.max(start+1,Math.min(track.length,start+240)));
 clips.push({weaponId,actorId:frames[0][0].pose.actorId,contactObserved:frames.some(p=>p[0].pose.phase==='contact'),frames});
}
assert.ok(clips.filter(c=>c.contactObserved).length>=2,'expected two natural contact clips');
writeFileSync(out+'/source-frames.json',JSON.stringify(clips));
const html=`<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#121923;color:white;font:16px system-ui}header{display:flex;justify-content:space-around;padding:10px}canvas{display:block}footer{text-align:center;padding:8px}
</style><header><span>Baseline</span><span>Weighted Stoneback</span></header><div id="view"></div><footer id="info"></footer><script type="module">
import * as THREE from 'three';
import {createBridgeboundStoneback} from '/experiments/three-lab/creature/bridgebound-stoneback-model.mjs';
const clips=${JSON.stringify(clips)};
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(960,540);renderer.setPixelRatio(1);renderer.setScissorTest(true);document.querySelector('#view').append(renderer.domElement);
const sides=Array.from({length:2},()=>{const scene=new THREE.Scene();scene.background=new THREE.Color(0x202b36);const model=createBridgeboundStoneback(THREE);scene.add(model.root);
scene.add(new THREE.HemisphereLight(0xeaf3ff,0x3b3028,2.1));const key=new THREE.DirectionalLight(0xffe4c2,3);key.position.set(60,90,40);scene.add(key);
const grid=new THREE.GridHelper(1600,80,0x63798a,0x344452);grid.position.y=-.02;scene.add(grid);
const camera=new THREE.PerspectiveCamera(42,480/540,.1,1500);return {scene,model,camera};});
const context=renderer.getContext();const results=[];
function draw(clip,i){const pair=clip.frames[i];for(let j=0;j<2;j++){const {scene,model,camera}=sides[j],row=pair[j],p=row.pose.root;if(!model.update(row.pose,row.stance))throw Error('model rejected '+row.pose.tick);
camera.position.set(p[0]+72,57,p[2]+94);camera.lookAt(p[0],18,p[2]);renderer.setViewport(j*480,0,480,540);renderer.setScissor(j*480,0,480,540);renderer.render(scene,camera);}
document.querySelector('#info').textContent=clip.weaponId+' | actor '+clip.actorId+' | tick '+pair[0].pose.tick+' | '+pair[0].pose.phase;}
window.review={ready:true,webgl2:context instanceof WebGL2RenderingContext,draw:(c,i)=>draw(clips[c],i),clips:clips.map(c=>({weaponId:c.weaponId,frames:c.frames.length,contactObserved:c.contactObserved,contactIndex:c.frames.findIndex(p=>p[0].pose.phase==='contact')})),
async play(c){const clip=clips[c],seen=new Set();let started=null;return new Promise((resolve,reject)=>{function frame(now){try{started??=now;const elapsed=now-started,i=Math.min(clip.frames.length-1,Math.floor(elapsed*60/1000));draw(clip,i);seen.add(i);if(elapsed>=clip.frames.length*1000/60){resolve({weaponId:clip.weaponId,sourceFrames:clip.frames.length,presentedUnique:seen.size,elapsedMs:elapsed,firstTick:clip.frames[0][0].pose.tick,lastTick:clip.frames.at(-1)[0].pose.tick,contactObserved:clip.contactObserved});}else requestAnimationFrame(frame);}catch(e){reject(e);}}requestAnimationFrame(frame);});}};
draw(clips[0],0);
</script>`;
writeFileSync(out+'/index.html',html);
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let ctx;const rows=[],errors=[];
try{
 ctx=await browser.newContext({viewport:{width:960,height:630},recordVideo:{dir:out,size:{width:960,height:630}}});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4174/'+out+'/index.html');await page.waitForFunction(()=>window.review?.ready,{timeout:60000});
 const meta=await page.evaluate(()=>({webgl2:window.review.webgl2,clips:window.review.clips}));assert.ok(meta.webgl2,'WebGL2 required');
 for(let c=0;c<meta.clips.length;c++){
  const row=await page.evaluate(c=>window.review.play(c),c);rows.push(row);
  const clip=meta.clips[c];for(const [label,i] of [['start',0],['contact',clip.contactIndex],['end',clip.frames-1]])if(i>=0){
   await page.evaluate(([c,i])=>window.review.draw(c,i),[c,i]);await page.screenshot({path:out+'/'+clip.weaponId+'-'+label+'.png'});
  }
 }
 writeFileSync(out+'/manifest.json',JSON.stringify({meta,rows,errors},null,2));
 assert.deepEqual(errors,[]);
 for(const row of rows){assert.ok(row.elapsedMs>=row.sourceFrames*1000/60-1);assert.ok(row.presentedUnique>=Math.max(8,Math.floor(row.sourceFrames*.15)),JSON.stringify(row));}
 console.log('G17_B_STONEBACK_WEBGL '+JSON.stringify(rows));
}finally{await ctx?.close();await browser.close();}
