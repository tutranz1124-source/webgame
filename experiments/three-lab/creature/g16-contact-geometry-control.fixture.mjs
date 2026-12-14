import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BRIDGEBOUND_V1,BRIDGEBOUND_ELITE} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {replayArsenalCombat} from './bridgebound-arsenal-combat-replay.mjs';
import {projectedTriangleDistance2,renderedWeaponProjection,renderedBootMetrics} from './bridgebound-contact-geometry.mjs';
test('projected triangle handles inside, outside, reversed winding and degenerate segments',()=>{
 const a=[0,0],b=[4,0],c=[0,4];assert.equal(projectedTriangleDistance2([1,1],a,b,c),0);assert.equal(projectedTriangleDistance2([1,1],a,c,b),0);assert.equal(projectedTriangleDistance2([-2,1],a,b,c),4);assert.equal(projectedTriangleDistance2([2,3],a,b,[8,0]),9);assert.equal(projectedTriangleDistance2([2,3],a,a,a),13);
 assert.throws(()=>projectedTriangleDistance2([NaN,0],a,b,c),RangeError);
});
test('actual G15 control receipts: projected weapon-to-target disk gap and rendered boot floor/edge diagnostics',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[];
 try{for(const id of Object.keys(roster)){
 const rig=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank});
 const stats={id,reach:roster[id].reach,frames:0,bootSamples:0,minBootY:Infinity,bootPenetrationFrames:0,edgeOverhangFrames:0,maxOverhang:0,hits:0,misses:0,positiveGapHits:0,maxGap:0,sumGap:0,maxCenterDistance:0,maxForward:0,triangleSamples:0};
 let previousActors=new Map();
 try{replayArsenalCombat({id},({snapshot:s,events,frame:f})=>{
  assert.equal(rig.update(f).ok,true);stats.frames++;
  if(s.tick%4===0){const b=renderedBootMetrics(THREE,rig.root,s.bounds);stats.bootSamples++;stats.minBootY=Math.min(stats.minBootY,b.minY);stats.bootPenetrationFrames+=Number(b.minY< -1e-5);stats.edgeOverhangFrames+=Number(b.overhang>1e-5);stats.maxOverhang=Math.max(stats.maxOverhang,b.overhang);}
  for(const e of events.filter(e=>e.kind==='contact'&&e.sourceId===0)){
   if(e.hpDamage<=0){stats.misses++;continue;}
   const actor=s.creatures.find(a=>a.id===e.targetId)??previousActors.get(e.targetId);
   assert.ok(actor,'Actual target metadata required even on fatal receipt');
   const radius=actor.kind==='stoneback'||actor.type==='stoneback'||actor.definitionId==='stoneback'?BRIDGEBOUND_ELITE.radius:BRIDGEBOUND_V1.crawler.radius;
   assert.equal(f.attackId,e.attackId);assert.equal(f.windowId,e.windowId);
   const p=renderedWeaponProjection(THREE,rig,{source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:radius,hand:e.hand});
   stats.hits++;stats.positiveGapHits+=Number(p.diskGap>1e-5);stats.maxGap=Math.max(stats.maxGap,p.diskGap);stats.sumGap+=p.diskGap;stats.maxCenterDistance=Math.max(stats.maxCenterDistance,p.centerDistance);stats.maxForward=Math.max(stats.maxForward,p.forward);stats.triangleSamples+=p.triangles;
  }
  previousActors=new Map(s.creatures.map(a=>[a.id,a]));
 });assert.ok(stats.frames&&stats.hits&&stats.bootSamples&&stats.triangleSamples);rows.push({...stats,meanGap:stats.sumGap/stats.hits});
 }finally{rig.dispose();}
 }}finally{bank.dispose();}
 console.log('G16_C_CONTACT_GEOMETRY_CONTROL '+JSON.stringify(rows));
});
