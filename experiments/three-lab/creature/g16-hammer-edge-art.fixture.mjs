import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection,renderedBootMetrics} from './bridgebound-contact-geometry.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
const strike=m=>['hammer-striking-head','hammer-striking-face'].includes(m.name);
const stats=()=>({hits:0,gaps:0,sumGap:0,maxGap:0,headGaps:0,headSumGap:0,headMaxGap:0,torsoSAT:0,armSAT:0,maxDepth:0,maxForward:0});
test('matched actual G16 hammer art alternatives with fixed sockets; no gameplay change',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'});
 const profiles=['classic','longHaft','broadHead'],rigs=profiles.map(hammerProfile=>createArsenalCombatRig(THREE,mergeGeometries,{id:'warhammer',equipmentBank:bank,hammerProfile}));
 const rows=profiles.map(profile=>({profile,...stats()})),examples=[];
 try{
 replayGrandCrossingRig({id:'warhammer'},({snapshot:s,events,frame:f,prior})=>{
  for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)){
   const a=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(a&&a.radius>0);
   const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:a.radius,hand:e.hand};
   const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y;
   const lateral=dx*Math.cos(f.heading)-dz*Math.sin(f.heading),forward=dx*Math.sin(f.heading)+dz*Math.cos(f.heading);
   const per=[];
   for(let i=0;i<rigs.length;i++){
    const rig=rigs[i],q=rows[i];assert.ok(rig.update(f).ok);assert.deepEqual(rig.attachment.grips,rigs[0].attachment.grips);
    const p=renderedWeaponProjection(THREE,rig,input),h=renderedWeaponProjection(THREE,rig,{...input,meshFilter:strike}),c=rig.clearance();
    q.hits++;q.gaps+=Number(p.diskGap>1e-5);q.sumGap+=p.diskGap;q.maxGap=Math.max(q.maxGap,p.diskGap);q.headGaps+=Number(h.diskGap>1e-5);q.headSumGap+=h.diskGap;q.headMaxGap=Math.max(q.headMaxGap,h.diskGap);q.maxForward=Math.max(q.maxForward,h.forward);q.torsoSAT+=c.torsoSAT;q.armSAT+=c.armSAT;q.maxDepth=Math.max(q.maxDepth,c.maxDepth);
    per.push({profile:q.profile,gap:p.diskGap,headGap:h.diskGap,headForward:h.forward,headBack:h.backward});
   }
   examples.push({tick:s.tick,eventId:e.eventId,attackId:e.attackId,targetId:e.targetId,reach:e.g16.reach,forward,lateral,per});
  }
 });
 assert.ok(rows[0].hits>0);assert.ok(rows.every(r=>r.hits===rows[0].hits));
 console.log('G16_C_HAMMER_ART_COMPARISON '+JSON.stringify({rows,examples:examples.sort((a,b)=>b.per[0].gap-a.per[0].gap).slice(0,8)}));
 }finally{rigs.forEach(r=>r.dispose());bank.dispose();}
});
test('same actual six G16 movement traces, compact boot versus edgeCompact with unchanged sole height',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[];
 try{for(const id of ['warGauntlets','dualBlades','claws','warhammer','chainWhip','spear']){
  const rigs=['compact','edgeCompact'].map(bootProfile=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank,bootProfile})),q={id,samples:0,compactMax:0,edgeCompactMax:0,compactFrames:0,edgeCompactFrames:0,minFloor:Infinity,maxFloorDifference:0};
  try{replayGrandCrossingRig({id,horizon:3600},({snapshot:s,frame:f})=>{
   if(s.tick%4!==0)return;const a=rigs.map(r=>{assert.ok(r.update(f).ok);return renderedBootMetrics(THREE,r.root,s.bounds);});q.samples++;
   q.compactMax=Math.max(q.compactMax,a[0].overhang);q.edgeCompactMax=Math.max(q.edgeCompactMax,a[1].overhang);
   q.compactFrames+=Number(a[0].overhang>1e-5);q.edgeCompactFrames+=Number(a[1].overhang>1e-5);q.minFloor=Math.min(q.minFloor,...a.map(v=>v.minY));q.maxFloorDifference=Math.max(q.maxFloorDifference,Math.abs(a[0].minY-a[1].minY));
  });assert.ok(q.samples&&q.maxFloorDifference<1e-8);rows.push(q);}finally{rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 console.log('G16_C_BOOT_ART_COMPARISON '+JSON.stringify(rows));
});
