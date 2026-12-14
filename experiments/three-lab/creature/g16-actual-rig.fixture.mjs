import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {renderedWeaponProjection,renderedBootMetrics} from './bridgebound-contact-geometry.mjs';
import {crossingArtSolids,measureCrossingSurfaceIntrusions} from '../world/bridgebound-crossing-clearance.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
test('actual G16 candidate six starter rigs, boots, contacts, crawler and blessing receipts',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[];
 try{for(const id of Object.keys(roster)){
  const rig=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank}),enemy=['classic','tapered'].map(ingressContactProfile=>createBridgeboundCrawler(THREE,mergeGeometries,{ingressContactProfile}));
  const stats={id,frames:0,heroSamples:0,contacts:0,gaps:0,maxGap:0,sumGap:0,maxReach:0,maxGrip:0,bootFloor:Infinity,bootOverhang:0,blessings:0,activeCrawlerFrames:0,activeClamps:0,ingressSamples:0,classicArea:0,taperedArea:0,classicMax:0,taperedMax:0};
  const seen=new Set();let solids=null;
  try{
   const result=replayGrandCrossingRig({id},({snapshot:s,events,frame:f,actors,layout,prior})=>{
    stats.frames++;assert.deepEqual(f.root,[s.player.position.x,0,s.player.position.y]);assert.equal(f.attackId,s.player.attack?.id??null);assert.equal(f.windowId,s.player.attack?.windowId??null);
    stats.maxGrip=Math.max(stats.maxGrip,f.gripCorrection??0);
    const contacts=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
    stats.blessings+=events.filter(e=>e.kind==='blessingChosen').length;
    if(s.tick%12===0||contacts.length){
     const u=rig.update(f);assert.ok(u.ok,JSON.stringify({id,tick:s.tick,u}));stats.heroSamples++;
     const b=renderedBootMetrics(THREE,rig.root,s.bounds);stats.bootFloor=Math.min(stats.bootFloor,b.minY);stats.bootOverhang=Math.max(stats.bootOverhang,b.overhang);
     for(const e of contacts){
      assert.equal(f.attackId,e.attackId);assert.equal(f.windowId,e.windowId);
      const actor=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(actor&&actor.radius>0);
      const p=renderedWeaponProjection(THREE,rig,{source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:actor.radius,hand:e.hand});
      assert.ok(Number.isFinite(e.g16?.reach)&&e.g16.reach>0);stats.maxReach=Math.max(stats.maxReach,e.g16.reach);
      stats.contacts++;stats.gaps+=Number(p.diskGap>1e-5);stats.maxGap=Math.max(stats.maxGap,p.diskGap);stats.sumGap+=p.diskGap;
     }
    }
    for(const {actor:a,frame} of actors){
     if(a.state==='active'){stats.activeCrawlerFrames++;stats.activeClamps+=frame.unreachable;assert.deepEqual(frame.root,[a.position.x,0,a.position.y]);if(s.tick%60===0)assert.ok(enemy[0].update(frame));continue;}
     const age=s.tick-a.stageTick,key=a.anchor+':'+a.state+':'+age;
     if((age%12!==0&&age!==a.stageDuration-1)||seen.has(key))continue;seen.add(key);
     assert.equal(a.targetable,false);assert.equal(a.attack,null);solids??=crossingArtSolids(layout);stats.ingressSamples++;
     for(let i=0;i<2;i++){assert.ok(enemy[i].update(frame));const m=measureCrossingSurfaceIntrusions(THREE,enemy[i].root,solids),area=m.solidHits.reduce((n,h)=>n+h.area,0),k=i?'tapered':'classic';stats[k+'Area']+=area;stats[k+'Max']=Math.max(stats[k+'Max'],area);}
    }
   });
   assert.ok(stats.contacts&&stats.heroSamples&&stats.activeCrawlerFrames&&stats.ingressSamples,JSON.stringify(stats));
   rows.push({...stats,endTick:result.snapshot.tick,status:result.snapshot.status,meanGap:stats.sumGap/stats.contacts});
  }finally{rig.dispose();enemy.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 console.log('G16_C_ACTUAL_RIG_DIAGNOSTIC '+JSON.stringify(rows));
});
