import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {weaponUpperBodySurfaceCrossings} from './bridgebound-surface-crossings.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
const regions=['torso','arm','grip','neck'],strike=m=>['hammer-striking-head','hammer-striking-face'].includes(m.name);
const phaseStat=()=>({samples:0,regions:Object.fromEntries(regions.map(k=>[k,{frames:0,pairs:0,triangles:0,named:{}}]))});
const stat=()=>({hits:0,gaps:0,headGaps:0,maxHeadGap:0,maxGrip:0,phases:{},extreme:null});
test('exact calibrated hammer side-carry V2: actual earned/rank-one named upper-body phase and head clearance',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const earned of [false,true]){
 const rigs=[0,1].map(()=>createArsenalCombatRig(THREE,mergeGeometries,{id:'warhammer',equipmentBank:bank})),stats=[stat(),stat()];
 try{
 const result=replayGrandCrossingRig({id:'warhammer',profile:'grandCrossingHammerTrial',earned,compareHammerSideCarry:true},({snapshot:s,events,frame,aligned,prior})=>{
  assert.ok(aligned);for(const k of ['root','heading','attackId','windowId'])assert.deepEqual(aligned[k],frame[k]);
  const phase=s.player.attack?.phase??'guard',hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
  if(s.tick%6!==0&&phase!=='contact'&&!hits.length)return;
  for(let i=0;i<2;i++){
   const f=i?aligned:frame,q=stats[i],rig=rigs[i],p=q.phases[phase]??=phaseStat();
   assert.ok(rig.update(f).ok);assert.ok(Math.abs(Math.hypot(...f.sockets.right.position.map((x,k)=>x-f.sockets.left.position[k]))-9)<1e-5);
   p.samples++;q.maxGrip=Math.max(q.maxGrip,f.gripCorrection??0);const surf=weaponUpperBodySurfaceCrossings(THREE,rig);
   for(const k of regions){const g=p.regions[k],pairs=surf[k];g.frames+=Number(pairs.length>0);for(const row of pairs){g.pairs++;g.triangles+=row.trianglePairs;const name=row.weapon+' / '+row.body;const a=g.named[name]??={frames:0,triangles:0,firstTick:s.tick};a.frames++;a.triangles+=row.trianglePairs;}}
   for(const e of hits){const target=s.creatures.find(x=>x.id===e.targetId)??prior.creatures.find(x=>x.id===e.targetId);assert.ok(target?.radius);
    const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:target.radius,hand:e.hand};
    const all=renderedWeaponProjection(THREE,rig,input),head=renderedWeaponProjection(THREE,rig,{...input,meshFilter:strike});
    q.hits++;q.gaps+=Number(all.diskGap>1e-5);q.headGaps+=Number(head.diskGap>1e-5);
    if(!q.extreme||head.diskGap>q.maxHeadGap){q.maxHeadGap=head.diskGap;q.extreme={tick:s.tick,eventId:e.eventId,attackId:e.attackId,targetId:e.targetId,windowId:f.windowId};}
   }
  }
 });
 assert.equal(stats[0].hits,earned?141:22);assert.equal(stats[0].hits,stats[1].hits);
 for(const phase of Object.keys(stats[0].phases))assert.equal(stats[0].phases[phase].samples,stats[1].phases[phase].samples);
 for(const q of stats)for(const p of Object.values(q.phases))for(const g of Object.values(p.regions)){
 const rows=Object.values(g.named);assert.equal(rows.reduce((n,x)=>n+x.frames,0),g.pairs);assert.equal(rows.reduce((n,x)=>n+x.triangles,0),g.triangles);}
 if(earned){assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.player.hp,76);assert.equal(result.snapshot.xp,1300);}
 assert.equal(stats[1].phases.contact.regions.torso.frames,0);
 report.push({earned,tick:result.snapshot.tick,hp:result.snapshot.player.hp,xp:result.snapshot.xp,baseline:stats[0],sideCarry:stats[1]});
 }finally{rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 for(const row of report)console.log('G16_C_SIDE_CARRY_PHASE '+JSON.stringify(row));
});
