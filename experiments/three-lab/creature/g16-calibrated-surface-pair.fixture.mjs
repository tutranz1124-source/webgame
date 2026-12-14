import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {segmentCrossesTriangle,trianglesCross,weaponTorsoSurfaceCrossings} from './bridgebound-surface-crossings.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
test('strict transverse crossing, separate, tangent and coplanar policy',()=>{
 const a=[[0,0,0],[2,0,0],[0,2,0]];
 assert.equal(segmentCrossesTriangle([.5,.5,-1],[.5,.5,1],...a),true);
 assert.equal(segmentCrossesTriangle([3,3,-1],[3,3,1],...a),false);
 assert.equal(segmentCrossesTriangle([.5,.5,0],[.5,.5,1],...a),false);
 assert.equal(trianglesCross(a,[[.5,.5,-1],[.5,.5,1],[1,.5,1]]),true);
 assert.equal(trianglesCross(a,a),false);
});
const stat=()=>({hits:0,gaps:0,maxGap:0,headGaps:0,torsoSAT:0,surfaceFrames:0,crossingPairs:0,crossingTriangles:0,maxGrip:0,examples:[]});
test('calibrated actual hammer/spear fixed mesh paired baseline vs B refined contact, narrow surface diagnostics',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const id of ['warhammer','spear']){
  const rigs=[0,1].map(()=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank})),stats=[stat(),stat()];
  try{
   const result=replayGrandCrossingRig({id,earned:true,profile:'grandCrossingHammerTrial',compareContactAlignment:true},({snapshot:s,events,frame,aligned,prior})=>{
    assert.ok(aligned);assert.deepEqual(aligned.root,frame.root);assert.equal(aligned.heading,frame.heading);assert.equal(aligned.attackId,frame.attackId);assert.equal(aligned.windowId,frame.windowId);
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);if(!hits.length)return;
    for(let i=0;i<2;i++){
     const f=i?aligned:frame,rig=rigs[i],q=stats[i];assert.ok(rig.update(f).ok);
     const sat=rig.clearance(),surf=weaponTorsoSurfaceCrossings(THREE,rig);q.torsoSAT+=sat.torsoSAT;q.surfaceFrames+=Number(surf.crossingMeshPairs>0);q.crossingPairs+=surf.crossingMeshPairs;q.crossingTriangles+=surf.crossingTrianglePairs;q.maxGrip=Math.max(q.maxGrip,f.gripCorrection??0);
     if(surf.crossingMeshPairs&&q.examples.length<5)q.examples.push({tick:s.tick,attackId:f.attackId,pairs:surf.pairs});
     for(const e of hits){const a=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(a&&a.radius>0);const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:a.radius,hand:e.hand};const p=renderedWeaponProjection(THREE,rig,input);q.hits++;q.gaps+=Number(p.diskGap>1e-5);q.maxGap=Math.max(q.maxGap,p.diskGap);if(id==='warhammer')q.headGaps+=Number(renderedWeaponProjection(THREE,rig,{...input,meshFilter:m=>['hammer-striking-head','hammer-striking-face'].includes(m.name)}).diskGap>1e-5);}
    }
   });assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.status,'running');assert.ok(stats[0].hits>0&&stats[0].hits===stats[1].hits);report.push({id,hp:result.snapshot.player.hp,xp:result.snapshot.xp,baseline:stats[0],refined:stats[1]});
  }finally{rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 console.log('G16_C_CALIBRATED_SURFACE_PAIR '+JSON.stringify(report));
});
