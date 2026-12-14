import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {renderedWeaponProjection,renderedBootMetrics} from './bridgebound-contact-geometry.mjs';
import {crawlerFootMetrics} from './bridgebound-crawler-foot-metrics.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
const fresh=()=>({clamps:0,samples:0,minFloor:Infinity,maxOverhang:0,penetrationFrames:0,overhangFrames:0,groundedSoles:0,maxFootDelta:0});
test('actual earned G16 six-weapon mesh contact and paired active crawler soles on exact compact candidate',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[];
 try{for(const id of ['warGauntlets','dualBlades','claws','warhammer','chainWhip','spear']){
  const hero=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank}),rigs=[createBridgeboundCrawler(THREE,mergeGeometries),createBridgeboundCrawler(THREE,mergeGeometries)];
  const row={id,frames:0,contacts:0,secondContacts:0,gaps:0,maxGap:0,sumGap:0,blessings:0,heroMinFloor:Infinity,heroOverhang:0,baseline:fresh(),compact:fresh(),examples:[]};
  let old=new Map();
  try{
   const result=replayGrandCrossingRig({id,earned:true,compareCrawlerCompact:true},({snapshot:s,events,frame:f,actors,prior})=>{
    row.frames++;row.blessings+=events.filter(e=>e.kind==='blessingChosen').length;
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
    if(hits.length||s.tick%30===0){assert.ok(hero.update(f).ok);const b=renderedBootMetrics(THREE,hero.root,s.bounds);row.heroMinFloor=Math.min(row.heroMinFloor,b.minY);row.heroOverhang=Math.max(row.heroOverhang,b.overhang);
     for(const e of hits){const actor=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(actor&&actor.radius>0);assert.equal(f.attackId,e.attackId);assert.equal(f.windowId,e.windowId);
      const p=renderedWeaponProjection(THREE,hero,{source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:actor.radius,hand:e.hand});
      row.contacts++;row.secondContacts+=Number(e.windowId===1);row.gaps+=Number(p.diskGap>1e-5);row.sumGap+=p.diskGap;
      if(p.diskGap>row.maxGap){row.maxGap=p.diskGap;row.examples.push({tick:s.tick,eventId:e.eventId,attackId:e.attackId,targetId:e.targetId,reach:e.g16.reach,projection:p});}
     }
    }
    const next=new Map();
    for(const a of actors.filter(a=>a.actor.state==='active')){
     assert.ok(a.compact);const frames=[a.frame,a.compact];assert.deepEqual(frames[0].root,frames[1].root);assert.equal(frames[0].yaw,frames[1].yaw);assert.equal(frames[0].attackId,frames[1].attackId);
     const before=old.get(a.actor.id);next.set(a.actor.id,frames);
     for(let i=0;i<2;i++){
      const q=i?row.compact:row.baseline,frame=frames[i];q.clamps+=frame.unreachable;
      if(before)for(let j=0;j<4;j++){const p=before[i].legs[j].end,v=frame.legs[j].end;q.maxFootDelta=Math.max(q.maxFootDelta,Math.hypot(v[0]-p[0],v[2]-p[2]));}
      if(s.tick%30!==0&&!frames.some(f=>f.unreachable))continue;
      assert.ok(rigs[i].update(frame));const m=crawlerFootMetrics(THREE,rigs[i].root,s.bounds);
      q.samples++;q.minFloor=Math.min(q.minFloor,m.minY);q.maxOverhang=Math.max(q.maxOverhang,m.overhang);q.penetrationFrames+=Number(m.minY< -1e-5);q.overhangFrames+=Number(m.overhang>1e-5);q.groundedSoles+=m.grounded;
     }
    }
    old=next;
   });
   assert.equal(result.snapshot.tick,18000);assert.equal(result.snapshot.status,'running');assert.equal(row.blessings,12);assert.ok(row.contacts&&row.baseline.samples&&row.compact.samples);assert.equal(row.baseline.samples,row.compact.samples);
   assert.equal(row.compact.clamps,0);rows.push({...row,examples:row.examples.slice(-3),hp:result.snapshot.player.hp,xp:result.snapshot.xp,meanGap:row.sumGap/row.contacts});
  }finally{hero.dispose();rigs.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 console.log('G16_C_EARNED_GEOMETRY '+JSON.stringify(rows));
});
