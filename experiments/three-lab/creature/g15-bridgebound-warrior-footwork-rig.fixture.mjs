import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
import {replayFootwork} from './bridgebound-warrior-footwork-replay.mjs';
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const box=new THREE.Box3(),v=new THREE.Vector3();
test('actual Warrior bounded feet: boot attachment, floor, movement cap and diagnostic leg clearance',()=>{
 const stats={normalFrames:0,reducedFrames:0,contacts:0,reset:0,baseMax:0,boundedMax:0,baseBootMax:0,boundedBootMax:0,baseJumps:0,boundedJumps:0,baseAabbOverlap:0,boundedAabbOverlap:0,baseCrossed:0,boundedCrossed:0,minFloor:Infinity,maxSocketError:0,baseClamps:0,boundedClamps:0,swings:0};
 for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']])for(const reduced of [false,true]){
  const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),models=[0,1].map(()=>createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank})),fx=models.map(m=>createBridgeboundGauntletAttunement(THREE,mergeGeometries,m.root,{profile:'abyssForged'}));
  let prior=null;
  try{replayFootwork({element,profile,reduced},x=>{
   const frames=[x.base,x.bounded],states=[x.baseFeet,x.boundedFeet],samples=[];
   for(const key of ['heading','attackId','windowId','phase','poseProgress','element','reactionEventId'])assert.equal(frames[0][key],frames[1][key]);
   assert.deepEqual(frames[0].arms,frames[1].arms);assert.deepEqual(frames[0].body,frames[1].body);
   if(reduced)assert.deepEqual(frames[0],frames[1]);
   for(let j=0;j<2;j++){
    const m=models[j],f=frames[j],feet=states[j],boots=[],prefix=j?'bounded':'base';
    m.root.position.set(...x.root);m.root.rotation.y=f.heading;assert.ok(m.update(f));fx[j].setElement(f.element);m.root.updateMatrixWorld(true);
    m.root.traverse(o=>{if(o.name==='g15-boot')boots.push(o);});assert.equal(boots.length,2);
    const points=[],ankles=[],bounds=[];
    for(let k=0;k<2;k++){
     const boot=boots[k],leg=f.legs[k],target=m.root.localToWorld(new THREE.Vector3(leg.end[0],leg.end[1],leg.end[2]+1.4));
     const p=boot.getWorldPosition(v).toArray(),error=v.distanceTo(target);stats.maxSocketError=Math.max(stats.maxSocketError,error);assert.ok(error<1e-5);
     const ankle=m.root.localToWorld(new THREE.Vector3(...leg.end)).toArray();assert.ok(distance(ankle,[feet.feet[k].x,0,feet.feet[k].z])<1e-5||leg.clamped);
     const b=box.setFromObject(boot,true).clone();assert.ok(b.min.y>=-1e-5);stats.minFloor=Math.min(stats.minFloor,b.min.y);
     assert.ok(leg.stretch<=1.12+1e-8);if(!reduced)stats[prefix+'Clamps']+=Number(leg.clamped);
     points.push(p);ankles.push(ankle);bounds.push(b);
    }
    // Broad-phase diagnostics only: overlapping AABBs are NOT mesh collisions.
    if(!reduced){const b=bounds[0].clone().intersect(bounds[1]);if(!b.isEmpty()&&b.getSize(v).toArray().every(n=>n>1e-5))stats[prefix+'AabbOverlap']++;
     if(f.legs[0].end[0]<f.legs[1].end[0])stats[prefix+'Crossed']++;
     if(prior)for(let k=0;k<2;k++){
      const d=distance(ankles[k],prior[j].ankles[k]),bootD=distance(points[k],prior[j].points[k]);
      stats[prefix+'Max']=Math.max(stats[prefix+'Max'],d);stats[prefix+'BootMax']=Math.max(stats[prefix+'BootMax'],bootD);
      if(!feet.feet[k].step&&!prior[j].steps[k]&&d>1e-5)stats[prefix+'Jumps']++;
      if(j===1&&!feet.resetReason)assert.ok(d<=6+1e-5);
     }
    }
    samples.push({points,ankles,steps:feet.feet.map(q=>!!q.step)});
   }
   if(!reduced){assert.ok(x.boundedFeet.feet.filter(q=>q.step).length<=1);stats.swings+=x.boundedFeet.feet.filter(q=>q.y>0).length;stats.reset+=Number(!!x.boundedFeet.resetReason);}
   prior=samples;stats[reduced?'reducedFrames':'normalFrames']++;
   for(const e of x.events)if(e.kind==='contact'&&e.sourceId===0){assert.equal(x.bounded.attackId,e.attackId);assert.equal(x.bounded.windowId,e.windowId);stats.contacts++;}
  });}finally{for(const f of fx)f.dispose();for(const m of models)m.dispose();bank.dispose();}
 }
 assert.ok(stats.normalFrames>0&&stats.reducedFrames>0&&stats.contacts>0&&stats.swings>0);
 assert.ok(stats.boundedMax<stats.baseMax);assert.equal(stats.boundedJumps,0);assert.ok(stats.boundedClamps<=stats.baseClamps);
 console.log('G15_C_FOOTWORK_RIG '+JSON.stringify(stats));
});
