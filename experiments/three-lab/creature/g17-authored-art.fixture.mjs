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
const positions=r=>{const rows=[];r.root.traverse(o=>{if(o.name==='g15-pauldron')rows.push({p:o.position.toArray(),q:o.quaternion.toArray()});});return rows;};
test('G17 actual authored pose and C articulated art: preserve grip/receipt projection and verify rendered footing',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),report=[];
 try{for(const id of ['warGauntlets','dualBlades','claws']){
  const rigs=[false,true].map(feelFirstArt=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank,feelFirstArt})),artControl=createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank}),enemies=[0,1].map(()=>createBridgeboundCrawler(THREE,mergeGeometries));
  const row={id,frames:0,meshSamples:0,contacts:0,misses:[0,0],worst:[0,0],maxContactDelta:0,shoulderSamples:0,maxShoulderSwing:0,heroClamps:[0,0],enemyClamps:[0,0],minBoot:[Infinity,Infinity],bootPenetration:[0,0],bootOverhang:[0,0],crawlerSamples:0,crawlerFloor:[Infinity,Infinity],crawlerPenetration:[0,0],crawlerOverhang:[0,0],reactions:[0,0],phases:{},worstReceipts:[]};
  try{
   const result=replayGrandCrossingRig({id,profile:'g17OpenCrossing',earned:true,feelFirstPreview:true,compareCrawlerCompact:true,compareCrawlerContinuous:true,compareFeelFirst:true,horizon:18000},({snapshot:s,events,frame,authored,actors,prior})=>{
    const frames=[frame,authored];assert.ok(authored);assert.deepEqual(authored.root,frame.root);assert.equal(authored.attackId,frame.attackId);assert.equal(authored.windowId,frame.windowId);
    row.frames++;for(let j=0;j<2;j++){row.heroClamps[j]+=frames[j].unreachable??0;row.reactions[j]+=Number(frames[j].reactionEventId!=null);}
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0),phase=s.player.attack?.phase??'guard';row.phases[phase]=(row.phases[phase]??0)+1;
    if(s.tick%12===0||hits.length){
     rigs.forEach((r,j)=>assert.ok(r.update(frames[j]).ok));assert.ok(artControl.update(authored).ok);row.meshSamples++;
     const a=positions(artControl),b=positions(rigs[1]);assert.equal(a.length,2);assert.equal(b.length,2);
     for(let k=0;k<2;k++){assert.deepEqual(a[k].p,b[k].p);const angle=2*Math.acos(Math.min(1,Math.abs(b[k].q[3])));assert.ok(angle<=.22000001);row.maxShoulderSwing=Math.max(row.maxShoulderSwing,angle);row.shoulderSamples+=Number(angle>1e-6);}
     for(let j=0;j<2;j++){const m=renderedBootMetrics(THREE,rigs[j].root,s.bounds);row.minBoot[j]=Math.min(row.minBoot[j],m.minY);row.bootPenetration[j]+=Number(m.minY< -1e-5);row.bootOverhang[j]=Math.max(row.bootOverhang[j],m.overhang);}
     assert.deepEqual(renderedBootMetrics(THREE,artControl.root,s.bounds),renderedBootMetrics(THREE,rigs[1].root,s.bounds));
     for(const e of hits){const t=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(t?.radius);
      const input={source:e.sourcePosition,target:e.targetPosition,heading:frame.heading,targetRadius:t.radius,hand:e.hand};
      const a=renderedWeaponProjection(THREE,rigs[0],input),q={...input,heading:authored.heading},b=renderedWeaponProjection(THREE,rigs[1],q),c=renderedWeaponProjection(THREE,artControl,q);
      assert.deepEqual(b,c);row.contacts++;row.maxContactDelta=Math.max(row.maxContactDelta,Math.abs(a.diskGap-b.diskGap));
      for(const [j,m] of [a,b].entries()){row.misses[j]+=Number(m.diskGap>1e-5);row.worst[j]=Math.max(row.worst[j],m.diskGap);}
      if(b.diskGap>1e-5||Math.abs(a.diskGap-b.diskGap)>1e-5)row.worstReceipts.push({tick:s.tick,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,targetId:e.targetId,phase,baseline:a.diskGap,authored:b.diskGap});
     }
    }
    for(const a of actors.filter(a=>a.actor.state==='active')){
     assert.ok(a.compact);const f=[a.frame,a.compact];assert.deepEqual(f[0].root,f[1].root);assert.equal(f[0].attackId,f[1].attackId);
     for(let j=0;j<2;j++)row.enemyClamps[j]+=f[j].unreachable??0;
     if(s.tick%30===0||f.some(q=>q.unreachable)){
      row.crawlerSamples++;for(let j=0;j<2;j++){assert.ok(enemies[j].update(f[j]));const m=crawlerFootMetrics(THREE,enemies[j].root,s.bounds);row.crawlerFloor[j]=Math.min(row.crawlerFloor[j],m.minY);row.crawlerPenetration[j]+=Number(m.minY< -1e-5);row.crawlerOverhang[j]=Math.max(row.crawlerOverhang[j],m.overhang);}
     }
    }
   });
   assert.equal(result.snapshot.tick,18000);assert.ok(row.contacts>0&&row.shoulderSamples>0&&row.crawlerSamples>0);
   report.push({...row,hp:result.snapshot.player.hp,xp:result.snapshot.xp});
  }finally{rigs.forEach(r=>r.dispose());artControl.dispose();enemies.forEach(r=>r.dispose());}
 }}finally{bank.dispose();}
 for(const row of report)console.log('G17_C_AUTHORED_ART '+JSON.stringify(row));
 // Preserve contact coverage rather than silently approving a visual regression.
 for(const row of report){assert.ok(row.misses[1]<=row.misses[0],row.id+' new projected misses');assert.ok(row.worst[1]<=row.worst[0]+1e-5,row.id+' larger projected gap');}
});
