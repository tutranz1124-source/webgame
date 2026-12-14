import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {crawlerFootMetrics} from './bridgebound-crawler-foot-metrics.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
// Exact B localization run 49208314772, seed1. State deltas and rendered
// solved endpoints are different quantities; retain both.
const cases={
 dualBlades:{hp:66,xp:1290,contacts:257,clamps:[83,1],events:[[9028,62]],steps:[[2868,19,1,18.727748190900567],[9610,66,3,9.512336415919568]]},
 warhammer:{hp:80,xp:1300,contacts:142,clamps:[46,2],events:[[734,3],[735,3]],steps:[[733,3,2,20.459082454656738],[736,3,0,19.19538985323747]]},
 spear:{hp:74,xp:1290,contacts:256,clamps:[36,0],events:[],steps:[[9815,68,0,10.435741241322596],[14707,104,1,18.439469772396414]]}
};
const fresh=()=>({samples:0,clamps:0,minFloor:Infinity,maxOverhang:0,penetrationFrames:0,overhangFrames:0,maxStateDelta:0,maxSolvedDelta:0,maxTargetError:0,groundedSoles:0});
const planar=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
test('exact B held-out seed1 anomalies: actual paired rendered crawler sole clearance',()=>{
 const rows=[];
 for(const [id,expected] of Object.entries(cases)){
  const rigs=[0,1].map(()=>createBridgeboundCrawler(THREE,mergeGeometries)),stats=[fresh(),fresh()],details=[],clampEvents=[],maxSteps=[null,null];let prev=new Map(),contacts=0,choices=0;
  const focus=[...expected.events,...expected.steps.map(([t,a])=>[t,a])];
  try{
   const result=replayGrandCrossingRig({id,seed:1,earned:true,profile:'grandCrossingHammerTrial',heldoutManual:true,compareCrawlerCompact:true},({snapshot:s,events,actors})=>{
    contacts+=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length;choices+=events.filter(e=>e.kind==='blessingChosen').length;
    const next=new Map();
    for(const a of actors.filter(x=>x.actor.state==='active')){
     const frames=[a.frame,a.compact],feet=[a.feet,a.compactFeet],old=prev.get(a.actor.id);assert.ok(frames[1]&&feet.every(f=>f?.length===4));
     assert.deepEqual(frames[0].root,frames[1].root);assert.equal(frames[0].yaw,frames[1].yaw);assert.equal(frames[0].attackId,frames[1].attackId);
     next.set(a.actor.id,{frames,feet});
     if(frames[1].unreachable)clampEvents.push([s.tick,a.actor.id]);
     const near=focus.some(([t,actor])=>a.actor.id===actor&&Math.abs(t-s.tick)<=3);
     for(let i=0;i<2;i++){
      const f=frames[i],q=stats[i];q.clamps+=f.legs.filter(l=>l.clamped).length;
      for(let k=0;k<4;k++){
       const l=f.legs[k];q.maxTargetError=Math.max(q.maxTargetError,Math.hypot(...l.end.map((x,j)=>x-l.target[j])));
       if(old){const delta=Math.hypot(feet[i][k].x-old.feet[i][k].x,feet[i][k].z-old.feet[i][k].z);if(delta>q.maxStateDelta){q.maxStateDelta=delta;maxSteps[i]=[s.tick,a.actor.id,k,delta];}q.maxSolvedDelta=Math.max(q.maxSolvedDelta,planar(l.end,old.frames[i].legs[k].end));}
      }
      if(s.tick%30!==0&&!near&&!frames.some(f=>f.unreachable))continue;
      assert.ok(rigs[i].update(f));const m=crawlerFootMetrics(THREE,rigs[i].root,s.bounds);q.samples++;q.minFloor=Math.min(q.minFloor,m.minY);q.maxOverhang=Math.max(q.maxOverhang,m.overhang);q.penetrationFrames+=Number(m.minY< -1e-5);q.overhangFrames+=Number(m.overhang>1e-5);q.groundedSoles+=m.grounded;
      if(near)details.push({tick:s.tick,actorId:a.actor.id,variant:i?'compact':'baseline',phase:f.phase,clamps:f.unreachable,soles:m.feet,legs:f.legs.map((l,k)=>({index:k,clamped:l.clamped,target:l.target,end:l.end,stateDelta:old?Math.hypot(feet[i][k].x-old.feet[i][k].x,feet[i][k].z-old.feet[i][k].z):null,solvedDelta:old?planar(l.end,old.frames[i].legs[k].end):null}))});
     }
    }
    prev=next;
   });
   assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.player.hp,expected.hp);assert.equal(result.snapshot.xp,expected.xp);assert.equal(contacts,expected.contacts);assert.equal(choices,11);
   assert.deepEqual(stats.map(s=>s.clamps),expected.clamps);assert.deepEqual(clampEvents,expected.events);assert.equal(stats[0].samples,stats[1].samples);
   for(let i=0;i<2;i++){assert.deepEqual(maxSteps[i].slice(0,3),expected.steps[i].slice(0,3));assert.ok(Math.abs(maxSteps[i][3]-expected.steps[i][3])<1e-6);}
   rows.push({id,contacts,choices,baseline:stats[0],compact:stats[1],maxSteps,clampEvents,details});
  }finally{rigs.forEach(r=>r.dispose());}
 }
 for(const {details,...row} of rows){console.log('G16_C_HELDOUT_SOLE '+JSON.stringify(row));for(const d of details)if(d.clamps||cases[row.id].steps.some(([t,a])=>t===d.tick&&a===d.actorId))console.log('G16_C_HELDOUT_SOLE_EVENT '+JSON.stringify({id:row.id,...d}));}
});
