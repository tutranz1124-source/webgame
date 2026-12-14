import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {crawlerFootMetrics} from './bridgebound-crawler-foot-metrics.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
// Exact B 49209860529 results, both seeds. No new quality claims inferred
// from pose data; rendered geometry is independently measured here.
const cases={
 warGauntlets:{hp:[68,93],xp:1290,contacts:223,clamps:0,deltas:[10.061299453547626,9.39733080232952],focus:[]},
 dualBlades:{hp:[66,91],xp:1290,contacts:257,clamps:1,deltas:[9.512336415919568,9.147226059896633],focus:[[9028,62],[9610,66]]},
 claws:{hp:[62,87],xp:1300,contacts:258,clamps:0,deltas:[8.999375758608918,7.833865046092504],focus:[]},
 warhammer:{hp:[80,80],xp:1300,contacts:142,clamps:2,deltas:[19.19538985323747,7.638094395083978],focus:[[734,3],[735,3],[736,3]]},
 chainWhip:{hp:[80,77],xp:1270,contacts:252,clamps:0,deltas:[9.368088984354237,8.25102746755327],focus:[]},
 spear:{hp:[74,99],xp:1290,contacts:256,clamps:0,deltas:[18.439469772396414,9.835774766114472],focus:[[14707,104]]}
};
const fresh=()=>({samples:0,clamps:0,minFloor:Infinity,maxOverhang:0,penetrationFrames:0,overhangFrames:0,maxStateDelta:0,maxSolvedDelta:0,maxTargetError:0,groundedSoles:0,maxSolved:null});
const planar=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
test('exact continuous candidate paired against compact control on 12 held-out rendered sole trajectories',()=>{
 const rows=[];
 for(const [id,expected] of Object.entries(cases))for(const seed of [1,7]){
  const rigs=[0,1].map(()=>createBridgeboundCrawler(THREE,mergeGeometries)),stats=[fresh(),fresh()],focus=[];let prev=new Map(),contacts=0,choices=0;
  try{
   const result=replayGrandCrossingRig({id,seed,earned:true,profile:'grandCrossingHammerTrial',heldoutManual:seed===1,heldoutSurvival:seed===7,compareCrawlerCompact:true,compareCrawlerContinuous:true},({snapshot:s,events,actors})=>{
    contacts+=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length;choices+=events.filter(e=>e.kind==='blessingChosen').length;
    const next=new Map();
    for(const a of actors.filter(x=>x.actor.state==='active')){
     const frames=[a.frame,a.compact],feet=[a.feet,a.compactFeet],old=prev.get(a.actor.id);assert.ok(frames[1]&&feet.every(f=>f?.length===4));
     for(const k of ['root','yaw','attackId','phase'])assert.deepEqual(frames[0][k],frames[1][k]);next.set(a.actor.id,{frames,feet});
     const near=expected.focus.some(([tick,actor])=>a.actor.id===actor&&Math.abs(tick-s.tick)<=3);
     const deltas=[0,0];
     for(let i=0;i<2;i++){
      const f=frames[i],q=stats[i];q.clamps+=f.legs.filter(l=>l.clamped).length;
      for(let k=0;k<4;k++){const l=f.legs[k];q.maxTargetError=Math.max(q.maxTargetError,Math.hypot(...l.end.map((x,j)=>x-l.target[j])));
       if(old){q.maxStateDelta=Math.max(q.maxStateDelta,Math.hypot(feet[i][k].x-old.feet[i][k].x,feet[i][k].z-old.feet[i][k].z));const delta=planar(l.end,old.frames[i].legs[k].end);deltas[i]=Math.max(deltas[i],delta);
        if(delta>q.maxSolvedDelta){q.maxSolvedDelta=delta;q.maxSolved={tick:s.tick,actorId:a.actor.id,foot:k,delta};}}
      }
      if(s.tick%30!==0&&!near&&!frames.some(f=>f.unreachable))continue;
      assert.ok(rigs[i].update(f));const m=crawlerFootMetrics(THREE,rigs[i].root,s.bounds);
      q.samples++;q.minFloor=Math.min(q.minFloor,m.minY);q.maxOverhang=Math.max(q.maxOverhang,m.overhang);q.penetrationFrames+=Number(m.minY< -1e-5);q.overhangFrames+=Number(m.overhang>1e-5);q.groundedSoles+=m.grounded;
      if(near&&expected.focus.some(([tick,actor])=>tick===s.tick&&actor===a.actor.id))focus.push({tick:s.tick,actorId:a.actor.id,variant:i?'continuous':'compact',clamps:f.unreachable,maxSolvedDelta:deltas[i],soles:m.feet});
     }
    }
    prev=next;
   });
   assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.player.hp,expected.hp[seed===1?0:1]);assert.equal(result.snapshot.xp,expected.xp);assert.equal(contacts,expected.contacts);assert.equal(choices,seed===1?11:12);
   assert.deepEqual(stats.map(s=>s.clamps),[expected.clamps,0]);assert.equal(stats[0].samples,stats[1].samples);assert.ok(stats[0].samples>0);
   for(let i=0;i<2;i++)assert.ok(Math.abs(stats[i].maxStateDelta-expected.deltas[i])<1e-6);
   rows.push({id,seed,contacts,choices,compact:stats[0],continuous:stats[1],focus});
  }finally{rigs.forEach(r=>r.dispose());}
 }
 for(const row of rows)console.log('G16_C_CONTINUOUS_SOLE '+JSON.stringify(row));
});
