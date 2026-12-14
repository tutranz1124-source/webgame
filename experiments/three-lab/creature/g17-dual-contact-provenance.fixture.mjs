// C-only targeted provenance for the one known Dual Blades projected gap.
// Reuses the actual accepted replay; no new target selection, mesh edits or hit detection.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection} from './bridgebound-contact-geometry.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
test('G17C exact historical dual blade receipt: decompose committed target arc and rendered sweep',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'feelForged'});
 const rigs=[false,true].map(feelFirstArt=>createArsenalCombatRig(THREE,mergeGeometries,{id:'dualBlades',equipmentBank:bank,feelFirstArt}));
 const rows=[];let receipt=null,lastTarget=null;
 try{
  replayGrandCrossingRig({id:'dualBlades',profile:'g17OpenCrossing',earned:true,feelFirstPreview:true,compareCrawlerCompact:true,compareCrawlerContinuous:true,compareFeelFirst:true,horizon:315},({snapshot:s,events,frame,authored,prior})=>{
   const liveTarget=s.creatures.find(a=>a.id===2)??prior.creatures.find(a=>a.id===2);if(liveTarget)lastTarget=liveTarget;
   if(s.tick<291)return;
   const attack=s.player.attack,target=lastTarget;
   assert.ok(target?.radius);
   const actual=events.find(e=>e.kind==='contact'&&e.sourceId===0&&e.eventId===21);
   if(actual){assert.equal(s.tick,303);assert.equal(actual.attackId,3);assert.equal(actual.windowId,0);assert.equal(actual.targetId,2);assert.ok(actual.hpDamage>0);receipt=actual;}
   const source=actual?.sourcePosition??s.player.position,point=actual?.targetPosition??target.position;
   const targetYaw=Math.atan2(point.x-source.x,point.y-source.y);
   const frames=[frame,authored],geometry=frames.map((f,i)=>{
    const r=rigs[i];assert.ok(r.update(f).ok);
    const input={source,target:point,heading:f.heading,targetRadius:target.radius,hand:null};
    const both=renderedWeaponProjection(THREE,r,input),parts=r.attachment.parts.map(part=>renderedWeaponProjection(THREE,r,{...input,meshFilter:m=>{for(let p=m;p;p=p.parent)if(p===part)return true;return false;}}));
    return {heading:f.heading,angleToTarget:Math.atan2(Math.sin(targetYaw-f.heading),Math.cos(targetYaw-f.heading)),phase:f.phase,attackId:f.attackId,windowId:f.windowId,root:f.root,reactionEventId:f.reactionEventId,gripCorrection:f.gripCorrection,sockets:f.sockets,both,parts};
   });
   rows.push({tick:s.tick,primaryTarget:attack?.targetId??null,attackHeading:attack?.heading??null,targetId:2,targetInSnapshot:s.creatures.some(a=>a.id===2),targetPosition:point,sourcePosition:source,targetRadius:target.radius,targetYaw,events:events.filter(e=>e.kind==='contact').map(e=>({eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,sourceId:e.sourceId,targetId:e.targetId,hpDamage:e.hpDamage})),geometry});
  });
  assert.equal(rows.length,25);assert.ok(receipt);
  const contact=rows.find(r=>r.tick===303);
  assert.ok(contact.geometry.every(g=>g.phase==='contact'&&g.attackId===3&&g.windowId===0));
  assert.ok(Math.abs(contact.geometry[1].both.diskGap-29.768356284091873)<1e-5);
  assert.ok(Math.abs(contact.geometry[0].both.diskGap-contact.geometry[1].both.diskGap)<1e-5);
  console.log('G17_C_CONTACT_RECEIPT '+JSON.stringify({receipt,contact}));
  console.log('G17_C_CONTACT_SWEEP '+JSON.stringify(rows.map(r=>({tick:r.tick,primaryTarget:r.primaryTarget,events:r.events,angles:r.geometry.map(g=>g.angleToTarget),phases:r.geometry.map(g=>g.phase),gap:r.geometry.map(g=>g.both.diskGap),parts:r.geometry.map(g=>g.parts.map(p=>p.diskGap))}))));
 }finally{rigs.forEach(r=>r.dispose());bank.dispose();}
});
