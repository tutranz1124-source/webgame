import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundEquipmentBank} from './bridgebound-equipment-bank.mjs';
import {createBridgeboundWarrior} from './bridgebound-warrior-model.mjs';
import {createBridgeboundGauntletAttunement} from './bridgebound-gauntlet-attunement.mjs';
import {WAR_GAUNTLET_ART} from './bridgebound-warrior-art.mjs';
import {replayWarriorArt} from './bridgebound-warrior-art-replay.mjs';
test('C forged profile changes real armor silhouette and pigment without changing part count or attachment envelopes',()=>{
 const a=createBridgeboundEquipmentBank(THREE,mergeGeometries),b=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'abyssForged'}),stats=[];
 try{for(const tier of ['initiate','adept','master']){
  const x=a.acquire(tier),y=b.acquire(tier);
  try{for(const [key,g] of Object.entries(y.bundle.geometries)){
   const old=x.bundle.geometries[key];assert.notEqual(g,old);assert.notDeepEqual(g.attributes.color.array,old.attributes.color.array);
   for(const k of ['position','normal','color','uv'])assert.ok(g.attributes[k].array.every(Number.isFinite));
   const count=g.attributes.position.count,prior=old.attributes.position.count;
   console.log('G15_C_FORGED_PART '+JSON.stringify({tier,key,classic:prior/3,forged:count/3,ratio:count/prior}));
   assert.ok(count/3<2200,tier+' '+key+' absolute budget');
   assert.ok(count<=prior*1.65,tier+' '+key+' relative budget '+count/prior);
   for(const k of ['x','y','z']){assert.ok(g.boundingBox.min[k]>=old.boundingBox.min[k]-.025,key+' min '+k);assert.ok(g.boundingBox.max[k]<=old.boundingBox.max[k]+.025,key+' max '+k);}
   if(['helmet','chest','pauldron','leftGauntlet','rightGauntlet'].includes(key))assert.notDeepEqual(g.attributes.position.array,old.attributes.position.array);
   if(key.endsWith('Gauntlet')){const p=g.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=WAR_GAUNTLET_ART.maxRadius+1e-6);}
   if(key==='boot')assert.deepEqual(g.attributes.position.array,old.attributes.position.array);
   const colors=g.attributes.color.array;assert.ok(colors.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
   assert.ok(new Set(Array.from({length:colors.length/3},(_,i)=>colors.slice(i*3,i*3+3).join(','))).size>1);
   stats.push({tier,key,classic:old.attributes.position.count/3,forged:g.attributes.position.count/3});
  }}finally{x.release();y.release();}
 }for(const tier of ['initiate','adept','master']){
   // Weighted actual model: helmet/chest once, bilateral equipment twice.
   const p=stats.filter(x=>x.tier===tier),sum=k=>p.reduce((n,x)=>n+x[k]*(['helmet','chest','leftGauntlet','rightGauntlet'].includes(x.key)?1:2),0);
   assert.ok(sum('forged')<=sum('classic')*1.35,tier+' total equipment triangle budget');
   console.log('G15_C_FORGED_TOTAL '+JSON.stringify({tier,classic:sum('classic'),forged:sum('forged')}));
  }assert.deepEqual(a.stats(),b.stats());}finally{a.dispose();b.dispose();}
 assert.throws(()=>createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:'unknown'}),RangeError);
 console.log('G15_C_FORGED_ART '+JSON.stringify(stats));
});
test('C forged actual P2 motion preserves wrist/cuff/boot geometry and element attachment',()=>{
 const stats={frames:0,contacts:0,second:0,reactions:0,fire:0,earth:0};
 for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const banks=['classic','abyssForged'].map(profile=>createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile}));
  const models=banks.map(equipmentBank=>createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank}));
  const fx=models.map(m=>createBridgeboundGauntletAttunement(THREE,mergeGeometries,m.root)),box=new THREE.Box3();
  try{replayWarriorArt(0,element,reduced,({frame:f,events,root})=>{
   for(let i=0;i<2;i++){
    const m=models[i];m.root.position.set(...root);m.root.rotation.y=f.heading;assert.ok(m.update(f));fx[i].setElement(f.element??null);m.root.updateMatrixWorld(true);
    m.root.traverse(o=>{if(o.name==='g15-boot')assert.ok(box.setFromObject(o,true).min.y>=-1e-5);});
   }
   const transforms=m=>{const out=[];m.root.traverse(o=>out.push([o.name,o.matrixWorld.toArray(),o.visible]));return out;};
   assert.deepEqual(transforms(models[0]),transforms(models[1]));assert.equal(fx[0].element,fx[1].element);
   for(const n of ['right','left']){
    const hand=models[1].root.getObjectByName('g15-gauntlet-'+n),k=n==='right'?0:1;
    const target=models[1].root.localToWorld(new THREE.Vector3(...f.arms[k].end));assert.ok(hand.getWorldPosition(new THREE.Vector3()).distanceTo(target)<1e-5);
   }
   stats.frames++;if(f.element)stats[f.element]++;if(f.reactionEventId!==null)stats.reactions++;
   for(const e of events)if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){assert.equal(f.attackId,e.attackId);stats.contacts++;if(e.windowId===1)stats.second++;}
  });}finally{for(const x of fx)x.dispose();for(const x of models)x.dispose();for(const x of banks)x.dispose();}
 }
 for(const k of Object.keys(stats))assert.ok(stats[k]>0,k);console.log('G15_C_FORGED_MOTION '+JSON.stringify(stats));
});
