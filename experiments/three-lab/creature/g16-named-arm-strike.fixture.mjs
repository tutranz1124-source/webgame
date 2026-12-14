import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {segmentCrossesTriangle,trianglesCross,weaponTorsoSurfaceCrossings,weaponUpperBodySurfaceCrossings} from './bridgebound-surface-crossings.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
test('strict transverse crossing, separate, tangent and coplanar policy',()=>{
 const a=[[0,0,0],[2,0,0],[0,2,0]];
 assert.equal(segmentCrossesTriangle([.5,.5,-1],[.5,.5,1],...a),true);
 assert.equal(segmentCrossesTriangle([3,3,-1],[3,3,1],...a),false);
 assert.equal(segmentCrossesTriangle([.5,.5,0],[.5,.5,1],...a),false);
 assert.equal(trianglesCross(a,[[.5,.5,-1],[.5,.5,1],[1,.5,1]]),true);
 assert.equal(trianglesCross(a,a),false);
});
const regions=['torso','arm','grip','neck'];
const stat=()=>({hits:0,gaps:0,maxGap:0,strikeGaps:0,strikeGapSum:0,maxStrikeGap:0,torsoSAT:0,armSAT:0,maxDepth:0,maxGrip:0,regions:Object.fromEntries(regions.map(k=>[k,{frames:0,pairs:0,triangles:0,named:{}}]))});
const strikeFilter=id=>m=>id==='warhammer'?['hammer-striking-head','hammer-striking-face'].includes(m.name):m.geometry.type==='ExtrudeGeometry';
function accumulate(q,surf,tick,attackId){
 for(const k of regions){const s=q.regions[k],pairs=surf[k];s.frames+=Number(pairs.length>0);
 for(const p of pairs){s.pairs++;s.triangles+=p.trianglePairs;const key=p.weapon+' / '+p.body;
 const row=s.named[key]??={frames:0,triangles:0,firstTick:tick,firstAttackId:attackId,maxTriangles:0};
 row.frames++;row.triangles+=p.trianglePairs;row.maxTriangles=Math.max(row.maxTriangles,p.trianglePairs);}}
}
test('calibrated actual hammer/spear: named upper-body crossings and striking surface projection',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const id of ['warhammer','spear']){
  const rigs=[0,1].map(()=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank})),stats=[stat(),stat()];
  try{
   const result=replayGrandCrossingRig({id,earned:true,profile:'grandCrossingHammerTrial',compareContactAlignment:true},({snapshot:s,events,frame,aligned,prior})=>{
    assert.ok(aligned);assert.deepEqual(aligned.root,frame.root);assert.equal(aligned.heading,frame.heading);assert.equal(aligned.attackId,frame.attackId);assert.equal(aligned.windowId,frame.windowId);
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);if(!hits.length)return;
    for(let i=0;i<2;i++){
     const f=i?aligned:frame,rig=rigs[i],q=stats[i];assert.ok(rig.update(f).ok);
     const sat=rig.clearance(),surf=weaponUpperBodySurfaceCrossings(THREE,rig);
     q.torsoSAT+=sat.torsoSAT;q.armSAT+=sat.armSAT;q.maxDepth=Math.max(q.maxDepth,sat.maxDepth);q.maxGrip=Math.max(q.maxGrip,f.gripCorrection??0);
     accumulate(q,surf,s.tick,f.attackId);
     for(const e of hits){const a=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(a&&a.radius>0);const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:a.radius,hand:e.hand};const p=renderedWeaponProjection(THREE,rig,input);q.hits++;q.gaps+=Number(p.diskGap>1e-5);q.maxGap=Math.max(q.maxGap,p.diskGap);const strike=renderedWeaponProjection(THREE,rig,{...input,meshFilter:strikeFilter(id)});q.strikeGaps+=Number(strike.diskGap>1e-5);q.strikeGapSum+=strike.diskGap;q.maxStrikeGap=Math.max(q.maxStrikeGap,strike.diskGap);}
    }
   });assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.status,'running');assert.equal(stats[0].hits,id==='warhammer'?141:258);assert.equal(stats[0].hits,stats[1].hits);
   for(const q of stats)for(const k of regions){const rows=Object.values(q.regions[k].named);assert.equal(rows.reduce((n,x)=>n+x.frames,0),q.regions[k].pairs);assert.equal(rows.reduce((n,x)=>n+x.triangles,0),q.regions[k].triangles);}
   assert.deepEqual(stats.map(q=>q.regions.torso.frames),id==='warhammer'?[0,135]:[258,258]);
   assert.deepEqual(stats.map(q=>q.regions.torso.triangles),id==='warhammer'?[0,30105]:[66369,78573]);report.push({id,hp:result.snapshot.player.hp,xp:result.snapshot.xp,baseline:stats[0],refined:stats[1]});
  }finally{rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 console.log('G16_C_NAMED_ARM_STRIKE '+JSON.stringify(report));
});
