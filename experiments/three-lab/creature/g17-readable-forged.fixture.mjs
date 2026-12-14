import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createArsenalCombatRig} from './bridgebound-arsenal-combat-rig.mjs';
import {renderedWeaponProjection,renderedBootMetrics} from './bridgebound-contact-geometry.mjs';
import {replayGrandCrossingRig} from './bridgebound-g16-rig-replay.mjs';
test('G17 readable forged pigments preserve all positions, normals, weapon geometry and final A gameplay receipts',()=>{
 const banks=['abyssForged','feelForged'].map(profile=>createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile}));
 const leases=banks.map(b=>b.acquire()),rows=[];
 try{
  const [a,b]=leases.map(l=>l.bundle);let changed=0;
  for(const name of Object.keys(a.geometries)){
   const [x,y]=[a.geometries[name],b.geometries[name]];assert.deepEqual(x.attributes.position.array,y.attributes.position.array);assert.deepEqual(x.attributes.normal.array,y.attributes.normal.array);
   assert.deepEqual(x.boundingBox,y.boundingBox);assert.notDeepEqual(x.attributes.color.array,y.attributes.color.array);changed++;
  }
  assert.equal(changed,9);assert.ok(b.lining.color.getHex()!==a.lining.color.getHex());assert.ok(b.material.metalness<a.material.metalness);
  for(const id of ['warGauntlets','dualBlades','claws']){
   const rigs=banks.map(equipmentBank=>createArsenalCombatRig(THREE,mergeGeometries,{id,equipmentBank,feelFirstArt:true})),row={id,contacts:0,misses:0,worstGap:0,samples:0,bootOverhang:0,edge:null};
   try{
    const result=replayGrandCrossingRig({id,profile:'g17OpenCrossing',earned:true,feelFirstPreview:true,compareCrawlerCompact:true,compareCrawlerContinuous:true,compareFeelFirst:true,horizon:18000},({snapshot:s,events,authored:f,prior})=>{
     const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);if(s.tick%12!==0&&!hits.length)return;
     rigs.forEach(r=>assert.ok(r.update(f).ok));row.samples++;
     const matrices=r=>{const a=[];r.root.traverse(o=>{if(o.isMesh)a.push([o.name,o.matrixWorld.toArray()]);});return a;};
     assert.deepEqual(matrices(rigs[0]),matrices(rigs[1]));const m=rigs.map(r=>renderedBootMetrics(THREE,r.root,s.bounds));assert.deepEqual(m[0],m[1]);
     if(m[0].overhang>row.bootOverhang){row.bootOverhang=m[0].overhang;row.edge={tick:s.tick,root:f.root,heading:f.heading,phase:s.player.attack?.phase??'guard',feet:f.legs.map(l=>({end:l.end,target:l.target})),bounds:s.bounds};}
     for(const e of hits){const t=s.creatures.find(a=>a.id===e.targetId)??prior.creatures.find(a=>a.id===e.targetId);assert.ok(t?.radius);
      const input={source:e.sourcePosition,target:e.targetPosition,heading:f.heading,targetRadius:t.radius,hand:e.hand},[a,b]=rigs.map(r=>renderedWeaponProjection(THREE,r,input));assert.deepEqual(a,b);row.contacts++;row.misses+=Number(a.diskGap>1e-5);row.worstGap=Math.max(row.worstGap,a.diskGap);}
    });
    assert.equal(result.snapshot.tick,18000);assert.ok(row.contacts>0);rows.push({...row,hp:result.snapshot.player.hp,xp:result.snapshot.xp});
   }finally{rigs.forEach(r=>r.dispose());}
  }
 }finally{leases.forEach(l=>l.release());banks.forEach(b=>b.dispose());}
 for(const row of rows)console.log('G17_C_READABLE_FORGED '+JSON.stringify(row));
});
