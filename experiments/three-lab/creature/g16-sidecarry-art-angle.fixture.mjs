// C-owned geometry comparison; no new pose, hitbox, gameplay or default.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {weaponUpperBodySurfaceCrossings} from './bridgebound-surface-crossings.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
const strike=m=>['hammer-striking-head','hammer-striking-face'].includes(m.name);
const profiles=['classic','longHaft','broadHead'];
const fresh=()=>({hits:0,gaps:0,headGaps:0,headSum:0,maxHead:0,worst:null,torsoFrames:0,armPairs:0,armTriangles:0,gripPairs:0,angles:{}});
const bins=['0-30','30-60','60-90','90+'];
function record(q,e,f,target,p,h){
 const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y;
 const lateral=dx*Math.cos(f.heading)-dz*Math.sin(f.heading),forward=dx*Math.sin(f.heading)+dz*Math.cos(f.heading);
 const angle=Math.atan2(lateral,forward)*180/Math.PI,abs=Math.abs(angle),bin=bins[abs<=30?0:abs<=60?1:abs<=90?2:3],key=bin+'/'+(angle<0?'negative':'positive');
 const identity={runId:e.runId??f.runId??null,tick:e.tick??null,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,angle,forward,lateral,radius:target.radius};
 const a=q.angles[key]??={hits:0,gaps:0,headGaps:0,maxHead:0,headSum:0};
 for(const row of [q,a]){row.hits++;row.gaps+=Number(p.diskGap>1e-5);row.headGaps+=Number(h.diskGap>1e-5);row.headSum+=h.diskGap;row.maxHead=Math.max(row.maxHead,h.diskGap);}
 if(!q.worst||h.diskGap>q.worst.gap)q.worst={...identity,gap:h.diskGap};
}
test('existing hammer art alternatives under exact calibrated side-carry V2, signed angle and phase evidence',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const earned of [false,true]){
  const rigs=profiles.map(hammerProfile=>createArsenalCombatRig(THREE,mergeGeometries,{id:'warhammer',equipmentBank:bank,hammerProfile})),stats=profiles.map(profile=>({profile,...fresh()}));
  const paired=[];
  try{
   const result=replayGrandCrossingRig({id:'warhammer',earned,profile:'grandCrossingHammerTrial',compareHammerSideCarry:true},({snapshot:s,events,frame,aligned,prior})=>{
    assert.ok(aligned);for(const k of ['root','heading','attackId','windowId'])assert.deepEqual(aligned[k],frame[k]);
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);if(!hits.length)return;
    const f=aligned,results=hits.map(e=>({tick:s.tick,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,profiles:[]}));
    for(let i=0;i<rigs.length;i++){
     const rig=rigs[i],q=stats[i];assert.ok(rig.update(f).ok);assert.deepEqual(rig.attachment.grips,rigs[0].attachment.grips);
     const surface=weaponUpperBodySurfaceCrossings(THREE,rig);q.torsoFrames+=Number(surface.torso.length>0);q.armPairs+=surface.arm.length;q.armTriangles+=surface.arm.reduce((n,p)=>n+p.trianglePairs,0);q.gripPairs+=surface.grip.length;
     for(let j=0;j<hits.length;j++){
      const e=hits[j],target=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(target?.radius);
      const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:target.radius,hand:e.hand};
      const p=renderedWeaponProjection(THREE,rig,input),h=renderedWeaponProjection(THREE,rig,{...input,meshFilter:strike});
      record(q,{...e,tick:s.tick,runId:s.runId},f,target,p,h);results[j].profiles.push({profile:q.profile,gap:p.diskGap,headGap:h.diskGap});
     }
    }
    paired.push(...results);
   });
   const n=earned?141:22;assert.ok(stats.every(q=>q.hits===n));assert.equal(paired.length,n);assert.equal(stats[0].headGaps,earned?43:2);assert.equal(stats[0].gaps,earned?4:2);
   assert.equal(stats[0].torsoFrames,0);
   if(earned){assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.player.hp,76);assert.equal(result.snapshot.xp,1300);assert.equal(stats[0].worst.eventId,22);assert.equal(stats[0].worst.targetId,2);}
   for(const q of stats){const a=Object.values(q.angles);assert.equal(a.reduce((n,x)=>n+x.hits,0),q.hits);assert.equal(a.reduce((n,x)=>n+x.headGaps,0),q.headGaps);}
   report.push({earned,tick:result.snapshot.tick,hp:result.snapshot.player.hp,xp:result.snapshot.xp,stats,examples:paired.sort((a,b)=>b.profiles[0].headGap-a.profiles[0].headGap).slice(0,10)});
  }finally{rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 for(const row of report)console.log('G16_C_V2_ART_ANGLE '+JSON.stringify(row));
});
