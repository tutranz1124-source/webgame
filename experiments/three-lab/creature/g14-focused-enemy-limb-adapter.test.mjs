import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFocusedEnemyLimbAdapter} from './focused-enemy-limb-adapter.mjs';
const options={enabled:true,batchSafe:true,critical:false};
const frame=q=>({legs:Array.from({length:4},(_,i)=>{const x=i%2?-6:6,z=i<2?5:-3;return [[x,17,z],[x*1.5,8,z+q],[x*2,0,z-q]]}),arms:[-1,1].map(s=>[[s*9,25,1],[s*15,18,3+q],[s*16,15,4+q*2]])});
function fixture(){
 const root=new THREE.Group(),body=new THREE.Group(),geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial({color:0x737b72});
 root.add(body);const mesh=(p,visible=true)=>{const m=new THREE.Mesh(geometry,material);p.add(m);m.visible=visible;return m;};
 const actor={root,body,visualKind:'enemy',kind:'enemy',core:mesh(body),jaw:mesh(body),lip:mesh(body),shadow:mesh(root),mark:mesh(body,false),legs:Array.from({length:4},()=>[mesh(root,false),mesh(root,false)]),arms:Array.from({length:2},()=>[mesh(body,false),mesh(body,false),mesh(body,false),mesh(body)])};
 actor.limbRig={legs:Array.from({length:4},()=>({mesh:mesh(root)})),arms:Array.from({length:2},()=>({mesh:mesh(body)})),disposed:false};
 actor.warning={root:new THREE.Group()};actor.eyeRigs=[mesh(body),mesh(body)];
 return {actor,material,geometry};
}
const setHands=(a,f)=>a.arms.forEach((row,i)=>row[3].position.set(...f.arms[i][2]));
const near=(a,b)=>assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<2e-6);
test('limb-only pilot retains facial expression and hands and follows accepted body transforms',()=>{
 const {actor:a,material,geometry}=fixture(),adapter=createFocusedEnemyLimbAdapter({THREE,actor:a,material}),old=[...a.limbRig.legs,...a.limbRig.arms].map(x=>x.mesh);
 let g,disposed=0;
 try{
  for(const q of [0,2,-2,1,0]){
   adapter.prepare();assert.ok(old.every(m=>m.visible));
   a.body.position.set(q,2,-q);a.body.rotation.set(q*.04,0,-q*.03);a.body.scale.set(1,1+q*.02,1);
   a.root.rotation.y=q*.5;a.root.position.set(600+q,0,600);const f=frame(q);setHands(a,f);
   const before=JSON.stringify(f),rootBefore=a.root.position.toArray(),face=[a.core,a.jaw,a.lip,...a.eyeRigs,...a.arms.map(r=>r[3]),a.shadow,a.mark,a.warning.root],vis=face.map(m=>m.visible);
   const result=adapter.apply({...options,...f});assert.equal(result.mode,'articulated');assert.equal(result.triangles,144);assert.ok(old.every(m=>!m.visible));assert.deepEqual(face.map(m=>m.visible),vis);
   assert.equal(JSON.stringify(f),before);assert.deepEqual(a.root.position.toArray(),rootBefore);
   const m=a.root.getObjectByName('focused-enemy-limbs');assert.ok(m.visible);
   if(!g){g=m.geometry;g.addEventListener('dispose',()=>disposed++);}assert.equal(m.geometry,g);
   const p=g.attributes.position.array;
   for(let i=0;i<2;i++){const target=a.arms[i][3].position.clone().applyMatrix4(a.body.matrix).toArray(),center=[0,0,0],seg=9+2*i;for(let j=0;j<6;j++)for(let k=0;k<3;k++)center[k]+=p[(seg*12+6+j)*3+k]/6;near(center,target);}
   assert.equal(a.root.children.filter(n=>n.name==='focused-enemy-limbs').length,1);
  }
  adapter.reset();assert.ok(old.every(m=>m.visible));assert.equal(a.root.getObjectByName('focused-enemy-limbs').visible,false);
  adapter.dispose();adapter.dispose();assert.equal(disposed,1);assert.equal(a.root.getObjectByName('focused-enemy-limbs'),undefined);
 }finally{adapter.dispose();geometry.dispose();material.dispose();}
});
test('adapter fails closed on critical states, missing/mismatched anchors and changed rig',()=>{
 const {actor:a,material,geometry}=fixture(),adapter=createFocusedEnemyLimbAdapter({THREE,actor:a,material}),f=frame(0),old=[...a.limbRig.legs,...a.limbRig.arms].map(x=>x.mesh);setHands(a,f);
 try{
  assert.equal(adapter.apply({...options,...f}).mode,'articulated');
  assert.equal(adapter.apply({...options,...f,critical:true}).mode,'legacy');assert.ok(old.every(m=>m.visible));
  assert.equal(adapter.apply({...options,...f,batchSafe:false}).mode,'legacy');
  assert.equal(adapter.apply({...options,legs:f.legs}).reason,'anchors');
  a.arms[0][3].position.x+=1;assert.equal(adapter.apply({...options,...f}).reason,'anchors');setHands(a,f);
  a.body.scale.y=0;assert.equal(adapter.apply({...options,...f}).reason,'body-matrix');a.body.scale.y=1;
  old[0].visible=false;assert.equal(adapter.apply({...options,...f}).reason,'changed-rig');assert.equal(old[0].visible,false);old[0].visible=true;
  a.legs[0][0].visible=true;assert.equal(adapter.apply({...options,...f}).reason,'changed-rig');a.legs[0][0].visible=false;
  assert.equal(adapter.apply({...options,...f}).mode,'articulated');adapter.prepare();assert.ok(old.every(m=>m.visible));
  a.visualKind='biter';assert.equal(adapter.apply({...options,...f}).mode,'legacy');assert.throws(()=>createFocusedEnemyLimbAdapter({THREE,actor:a,material}));
 }finally{adapter.dispose();geometry.dispose();material.dispose();}
});
