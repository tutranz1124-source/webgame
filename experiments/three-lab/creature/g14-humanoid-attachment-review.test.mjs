import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './controller.mjs';
import {createSocketSampler} from './sockets.mjs';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from './hero-humanoid-study.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {humanoidMixedOrganGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
// Characterization, not actual mesh collision. Conservative bounding spheres
// use nominal shoulder/hand envelopes and the preview's exact root shift.
function sweep(mode,rank,mixed){
 const center=[0,24,0],baseScale=anatomyProfile('player').core;
 const ranks=mixed?{bioelectricHorn:rank,acidTrail:rank,parasiteSeeds:rank,toxicGlands:rank}:{bioelectricHorn:rank};
 const controller=createCreatureController({heroDetail:true,heroForm:'athletic',heroTorsoStudy:mode,bodyDuration:.45});
 controller.sync({},0);controller.sync(ranks,1);
 const counts={head:0,full:0},pairs={};let worst=0,minFactor=1,maxDelta=0;
 for(let i=0;i<=30;i++){
  const t=1+i/30,{surface,bodyVisual}=controller.sync(ranks,t),scale=baseScale.map((v,k)=>v*bodyVisual.scale[k]);
  const proxies=[{id:'humanoid-head',radius:11,center:HUMANOID_JOINTS.head}],extended=proxies.slice();
  for(const side of [-1,1]){
   const a=humanoidLimbAnchors(side).arm,name=side<0?'armLeft':'armRight';
   const p=createSocketSampler('player',name,surface.sculpt)(scale,{center,inset:0}).position,b=createSocketSampler('player',name)(baseScale,{center,inset:0}).position;
   const d=p.map((v,k)=>v-b[k]);maxDelta=Math.max(maxDelta,Math.hypot(...d));
   extended.push({id:'shoulder'+side,center:a.start.map((v,k)=>v+.45*d[k]),radius:5.7},{id:'hand'+side,center:a.end,radius:4});
  }
  for(const [key,bounds] of [['head',proxies],['full',extended]]){
   const p=controller.pose({elapsed:t,coreScale:scale,center,protectedBounds:bounds,weapon:{bioelectricHornRelease:(1+Math.sin(i))/2,acidTrailRelease:.5,toxicGlandsRelease:.5,parasiteSeedsRelease:.5}});
   counts[key]+=p.clearance.unresolved.length;
   for(const u of p.clearance.unresolved){
    const id=key+':'+u.a+'/'+u.b;const q=pairs[id]??={count:0,max:0};
    q.count++;q.max=Math.max(q.max,u.penetration??0);worst=Math.max(worst,q.max);
   }
   for(const l of p.clearance.layouts){assert.ok(Number.isFinite(l.factor)&&l.factor>=.72&&l.factor<=1);minFactor=Math.min(minFactor,l.factor);}
   for(const o of p.organs){
    assert.deepEqual(o.frame,createSocketSampler('player',o.descriptor.socket,surface.sculpt)(scale,{center,inset:.75}));
    assert.ok(o.neck.positions.every(Number.isFinite));
   }
  }
 }
 return {mode,rank,mixed,counts,pairs,worst,minFactor,maxDelta,samples:31,clearanceCalls:62};
}
test('humanoid torso attachment sweep characterizes shoulder risks without altering accepted socket frames',()=>{
 const rows=[];
 for(const rank of [1,3,5])for(const mixed of [false,true]){
  const a=sweep('baseline',rank,mixed),b=sweep('integrated',rank,mixed);rows.push(a,b);
  assert.ok(b.worst<=a.worst+1e-8,'integrated torso must not worsen sampled maximum');
  assert.ok(b.counts.head<=a.counts.head&&b.counts.full<=a.counts.full);
  assert.ok([a.maxDelta,b.maxDelta,a.worst,b.worst].every(Number.isFinite));
 }
 assert.equal(rows.reduce((s,r)=>s+r.samples,0),372);assert.equal(rows.reduce((s,r)=>s+r.clearanceCalls,0),744);
 console.log('G14_ATTACHMENT_PROXY_REVIEW '+JSON.stringify(rows));
});
test('mixed direct organ gallery pairs preserve rank snapshots and synthetic pose inputs',()=>{
 const rows=humanoidMixedOrganGalleryFixtures(),all=previewFixtures();
 assert.equal(rows.length,6);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 for(const rank of [1,3,5]){
  const a=rows.find(x=>x.id==='g14-hero-carapace-mixed-'+rank),b=rows.find(x=>x.id==='g14-hero-integrated-mixed-'+rank);
  assert.ok(a&&b);assert.equal(heroStudyRigOptions(a).heroHumanoidTorso,undefined);assert.equal(heroStudyRigOptions(b).heroHumanoidTorso,'integrated');
  for(const id of ['bioelectricHorn','chitinBlades','acidTrail','parasiteSeeds','toxicGlands'])assert.equal(a.progression[id],rank);
  for(const time of [0,1,2])for(const reduced of [false,true]){
   const x=seekFixture(a,time,reduced),y=seekFixture(b,time,reduced);assert.deepEqual({...y,id:x.id},x);
  }
 }
});
