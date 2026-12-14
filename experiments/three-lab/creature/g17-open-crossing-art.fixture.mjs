import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun} from '../../../src/core/bridgebound.ts';
import {grandCrossingLayout,createGrandCrossing} from '../world/bridgebound-grand-crossing.mjs';
import {grandCrossingSnapshotInput,createGrandCrossingFromSnapshot} from '../world/bridgebound-grand-crossing-snapshot.mjs';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {renderedWeaponProjection,renderedBootMetrics} from './bridgebound-contact-geometry.mjs';
import {crawlerFootMetrics} from './bridgebound-crawler-foot-metrics.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
const snapshot=profile=>new BridgeboundRun('c-g17-world',0,'steady','classic','baseline','baseline','none','warGauntlets','none','baseline','none',profile).snapshot();
test('G17 authoritative Open Crossing: complete flush partition, six fixed ingress frames, no above-deck obstacles',()=>{
 const old=snapshot('grandCrossingHammerTrial'),s=snapshot('g17OpenCrossing'),input=grandCrossingSnapshotInput(s),legacy=grandCrossingSnapshotInput(old);
 assert.deepEqual(s.bounds,{minX:330,maxX:870,minZ:460,maxZ:740});
 assert.equal(input.style,'openCrossing');assert.equal(legacy.style,undefined);assert.equal(grandCrossingLayout(legacy.bounds,legacy.anchors).area,96000);
 assert.throws(()=>grandCrossingSnapshotInput({...s,bounds:old.bounds}));
 const rows=[];
 for(const quality of ['high','low']){
  const scene=new THREE.Scene(),world=createGrandCrossingFromSnapshot(THREE,scene,s,{quality});const l=world.layout;
  try{
   assert.equal(l.area,151200);assert.equal(l.style,'openCrossing');assert.equal(l.entries.length,6);
   assert.deepEqual(l.entries.map(e=>[e.index,e.x,e.edgeZ,e.landing.y]),s.g16.anchors.map(e=>[e.index,e.landing.x,e.edgeZ,e.landing.y]));
   const {minX,maxX,minZ,maxZ}=l.bounds;let area=0;
   for(let i=0;i<l.cells.length;i++){const a=l.cells[i];assert.ok(a.x0>=minX&&a.x1<=maxX&&a.z0>=minZ&&a.z1<=maxZ&&a.x1>a.x0&&a.z1>a.z0);area+=(a.x1-a.x0)*(a.z1-a.z0);
    for(let j=0;j<i;j++){const b=l.cells[j];assert.ok(Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)<1e-8||Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)<1e-8,'overlap');}}
   assert.ok(Math.abs(area-l.area)<1e-6);assert.ok(Object.values(l.groups).flat().every(r=>r.y+r.sy/2<0));
   assert.equal(world.group.children.length,5);const surface=world.group.getObjectByName('grand-crossing-surface'),pos=surface.geometry.attributes.position;
   assert.equal(pos.count,l.cells.length*6);for(let i=0;i<pos.count;i++)assert.equal(pos.getY(i),0);
   assert.deepEqual(surface.geometry.boundingBox.min.toArray(),[330,0,460]);assert.deepEqual(surface.geometry.boundingBox.max.toArray(),[870,0,740]);
   assert.ok(l.triangleBudget<4000);rows.push({quality,area,cells:l.cells.length,triangles:l.triangleBudget,draws:world.group.children.length});
  }finally{world.dispose();world.dispose();assert.equal(scene.children.length,0);}
 }
 console.log('G17_C_WORLD '+JSON.stringify(rows));
});
test('G17 reference starters: unchanged hand/weapon/boot matrices and actual receipt projection with optional silhouette',()=>{
 const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),rows=[];
 try{for(const id of ['warGauntlets','dualBlades','claws']){
  const rigs=[false,true].map(feelFirstArt=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank:bank,feelFirstArt})),enemy=createBridgeboundCrawler(THREE,mergeGeometries),row={id,samples:0,contacts:0,misses:0,maxGap:0,minBoot:Infinity,maxBootOverhang:0,crawlerSamples:0,crawlerFloor:Infinity,crawlerOverhang:0};
  try{
   const result=replayGrandCrossingRig({id,profile:'g17OpenCrossing',earned:true,feelFirstPreview:true,compareCrawlerCompact:true,compareCrawlerContinuous:true,horizon:3600},({snapshot:s,events,frame:f,actors,prior})=>{
    const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
    if(s.tick%12===0||hits.length){
     rigs.forEach(r=>assert.ok(r.update(f).ok));row.samples++;
     const matrices=r=>{const a=[];r.root.traverse(o=>{if(o.isMesh&&(['g15-boot','g15-gauntlet-left','g15-gauntlet-right'].includes(o.name)||r.attachment&&o.parent&&r.attachment.root.getObjectById(o.id)))a.push([o.name,o.matrixWorld.toArray()]);});return a;};
     assert.deepEqual(matrices(rigs[0]),matrices(rigs[1]));const boot=rigs.map(r=>renderedBootMetrics(THREE,r.root,s.bounds));assert.deepEqual(boot[0],boot[1]);row.minBoot=Math.min(row.minBoot,boot[1].minY);row.maxBootOverhang=Math.max(row.maxBootOverhang,boot[1].overhang);
     for(const e of hits){const t=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(t?.radius);
      const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:t.radius,hand:e.hand};const a=rigs.map(r=>renderedWeaponProjection(THREE,r,input));assert.deepEqual(a[0],a[1]);row.contacts++;row.misses+=Number(a[1].diskGap>1e-5);row.maxGap=Math.max(row.maxGap,a[1].diskGap);}
    }
    if(s.tick%30===0)for(const a of actors.filter(a=>a.actor.state==='active')){assert.ok(a.compact&&enemy.update(a.compact));const m=crawlerFootMetrics(THREE,enemy.root,s.bounds);row.crawlerSamples++;row.crawlerFloor=Math.min(row.crawlerFloor,m.minY);row.crawlerOverhang=Math.max(row.crawlerOverhang,m.overhang);}
   });
   assert.equal(result.snapshot.tick,3600);assert.ok(row.contacts>0&&row.crawlerSamples>0);rows.push({...row,hp:result.snapshot.player.hp,xp:result.snapshot.xp});
  }finally{rigs.forEach(r=>r.dispose());enemy.dispose();}
 }}finally{bank.dispose();}
 console.log('G17_C_RIG '+JSON.stringify(rows));
});
