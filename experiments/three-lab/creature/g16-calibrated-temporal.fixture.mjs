import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';

const strike=m=>['hammer-striking-head','hammer-striking-face'].includes(m.name);
const radiusTicks=4,eps=1e-5;
const initial=()=>({receipts:0,exactGaps:0,nearFrameRescues:0,unresolved:0,maxExact:0,maxBest:0,headExactGaps:0,headNearFrameRescues:0,headMaxBest:0,offsets:{},incompleteWindows:0});
function measure(THREE,rig,receipt,targetRadius,samples){
 const rows=[];
 for(const q of samples){
  const f=q.frame;if(f.attackId!==receipt.attackId||f.windowId!==receipt.windowId)continue;
  assert.ok(rig.update(f).ok);
  // Freeze the authoritative receipt target at contact time. This is a
  // discrete timing diagnostic, NOT moving-target or swept collision.
  const input={source:receipt.sourcePosition,target:receipt.targetPosition,heading:f.heading,targetRadius,hand:receipt.hand};
  const p=renderedWeaponProjection(THREE,rig,input),head=rig.id==='warhammer'?renderedWeaponProjection(THREE,rig,{...input,meshFilter:strike}):null;
  rows.push({offset:q.tick-receipt.tick,gap:p.diskGap,headGap:head?.diskGap??null});
 }
 const exact=rows.find(r=>r.offset===0);assert.ok(exact,'missing exact contact sample');
 const best=rows.reduce((a,b)=>b.gap<a.gap?b:a,exact),headBest=exact.headGap===null?null:rows.reduce((a,b)=>b.headGap<a.headGap?b:a,exact);
 return {exact,best,headBest,rows};
}
test('calibrated actual six starter earned trajectories: temporal contact diagnostics and source-linked worst examples',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const id of ['warGauntlets','dualBlades','claws','warhammer','chainWhip','spear']){
  const rig=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank}),stats=initial(),examples=[];let ring=[],pending=[],blessings=0;
  const finish=p=>{
   const x=measure(THREE,rig,p.receipt,p.radius,p.samples);stats.receipts++;stats.exactGaps+=Number(x.exact.gap>eps);stats.nearFrameRescues+=Number(x.exact.gap>eps&&x.best.gap<=eps);stats.unresolved+=Number(x.best.gap>eps);stats.maxExact=Math.max(stats.maxExact,x.exact.gap);stats.maxBest=Math.max(stats.maxBest,x.best.gap);stats.offsets[x.best.offset]=(stats.offsets[x.best.offset]??0)+1;
   if(p.samples.at(-1).tick<p.receipt.tick+radiusTicks||p.samples[0].tick>p.receipt.tick-radiusTicks)stats.incompleteWindows++;
   if(x.headBest){stats.headExactGaps+=Number(x.exact.headGap>eps);stats.headNearFrameRescues+=Number(x.exact.headGap>eps&&x.headBest.headGap<=eps);stats.headMaxBest=Math.max(stats.headMaxBest,x.headBest.headGap);}
   if(x.exact.gap>eps){examples.push({tick:p.receipt.tick,eventId:p.receipt.eventId,attackId:p.receipt.attackId,windowId:p.receipt.windowId,targetId:p.receipt.targetId,reach:p.receipt.g16.reach,primary:p.primary,angle:p.angle,...x});examples.sort((a,b)=>b.exact.gap-a.exact.gap);if(examples.length>6)examples.pop();}
  };
  try{
   const result=replayGrandCrossingRig({id,earned:true,profile:'grandCrossingHammerTrial'},({snapshot:s,events,frame:f,prior})=>{
    const q={tick:s.tick,frame:f};ring.push(q);if(ring.length>radiusTicks+1)ring.shift();
    for(const p of pending)p.samples.push(q);
    const ready=pending.filter(p=>s.tick>=p.receipt.tick+radiusTicks);pending=pending.filter(p=>s.tick<p.receipt.tick+radiusTicks);ready.forEach(finish);
    blessings+=events.filter(e=>e.kind==='blessingChosen').length;
    for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)){
     const a=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(a&&a.radius>0);
     assert.equal(f.attackId,e.attackId);assert.equal(f.windowId,e.windowId);
     const dx=e.targetPosition.x-e.sourcePosition.x,dz=e.targetPosition.y-e.sourcePosition.y;
     const angle=Math.atan2(dx*Math.cos(f.heading)-dz*Math.sin(f.heading),dx*Math.sin(f.heading)+dz*Math.cos(f.heading))*180/Math.PI;
     pending.push({receipt:e,radius:a.radius,samples:ring.slice(),primary:s.player.attack.targetId===e.targetId,angle});
    }
   });
   pending.forEach(finish);assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.status,'running');assert.equal(blessings,12);assert.ok(stats.receipts>0);assert.equal(stats.exactGaps,stats.nearFrameRescues+stats.unresolved);report.push({id,profile:'grandCrossingHammerTrial',hp:result.snapshot.player.hp,xp:result.snapshot.xp,blessings,...stats,examples});
  }finally{rig.dispose();}
 }}finally{bank.dispose();}
 console.log('G16_C_CALIBRATED_TEMPORAL '+JSON.stringify(report));
});
