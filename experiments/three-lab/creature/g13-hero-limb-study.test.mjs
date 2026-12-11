import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {heroLimbStudyEnabled,heroLimbRadiusFactor,heroClawPoint,createHeroClawGeometry} from './hero-limb-study.mjs';
import {limbTopology,sampleOrganicLimb,createOrganicLimb} from './organic-limb.mjs';
import {heroLimbGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
test('hero limb study is opt-in and radius profiles remain bounded and distinct',()=>{
 const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroLimbStudy:'sculpted'};
 assert.equal(heroLimbStudyEnabled(opts),true);
 for(const [k,v] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroLimbStudy:'unknown'}))assert.equal(heroLimbStudyEnabled({...opts,[k]:v}),false);
 for(let i=0;i<=200;i++)for(const role of ['combat-arm','front-support','rear-support']){const f=heroLimbRadiusFactor(role,i/200);assert.ok(f>=.85&&f<=1.5);}
 assert.ok(heroLimbRadiusFactor('combat-arm',.22)>1.4);
 assert.ok(heroLimbRadiusFactor('front-support',.7)>heroLimbRadiusFactor('rear-support',.7));
 assert.equal(heroLimbRadiusFactor('unknown',.5),1);
});
test('sculpted tubes preserve endpoint rings, floor, topology, finite normals and legacy enemy vertices',()=>{
 for(const type of ['arm','leg']){
  const anchors=type==='arm'?[[0,20,0],[6,16,3],[10,12,2],[15,8,5]]:[[0,15,0],[8,7,3],[16,0,3]];
  const top=limbTopology(anchors.length),end=(top.rings-1)*top.sides*3;
  for(const role of type==='arm'?['combat-arm']:['front-support','rear-support'])for(const reduced of [true,false]){
   const options={type,kind:'player',floor:0,reduced,tension:.8,stretch:1.1},a=sampleOrganicLimb(top,anchors,options),b=sampleOrganicLimb(top,anchors,{...options,heroLimbRole:role});
   assert.notDeepEqual(a.positions,b.positions);assert.equal(a.positions.length,b.positions.length);
   assert.deepEqual(a.positions.slice(0,top.sides*3),b.positions.slice(0,top.sides*3));
   assert.deepEqual(a.positions.slice(end),b.positions.slice(end));
   assert.deepEqual(a.normals,b.normals);
   assert.ok(b.positions.every(Number.isFinite));
   if(type==='leg')assert.ok(b.positions.every((v,i)=>i%3!==1||v>=0));
   assert.deepEqual(sampleOrganicLimb(top,anchors,{...options,kind:'enemy',heroLimbRole:role}),sampleOrganicLimb(top,anchors,{...options,kind:'enemy'}));
  }
 }
});
test('claw sculpt stays within unit envelope and retains topology and rear surface',()=>{
 for(let i=0;i<=48;i++)for(let j=0;j<64;j++){
  const y=i/24-1,r=Math.sqrt(Math.max(0,1-y*y)),a=j*Math.PI/32,p=[r*Math.cos(a),y,r*Math.sin(a)],q=heroClawPoint(...p);
  assert.ok(q.every(Number.isFinite)&&Math.hypot(...q)<=1+1e-9);
  if(p[2]<=0)assert.deepEqual(q,p);
 }
 const unit=new THREE.SphereGeometry(1,16,12),claw=createHeroClawGeometry(unit);
 try{assert.deepEqual(claw.index.array,unit.index.array);assert.deepEqual(claw.attributes.uv.array,unit.attributes.uv.array);assert.notDeepEqual(claw.attributes.position.array,unit.attributes.position.array);assert.ok(claw.attributes.normal.array.every(Number.isFinite));}
 finally{claw.dispose();unit.dispose();}
});
test('limb profile changes invalidate the existing deformation cache without reallocating geometry',()=>{
 const parent=new THREE.Group(),mat=new THREE.MeshStandardMaterial(),l=createOrganicLimb(THREE,parent,mat,4,8,{uv:true}),anchors=[[0,20,0],[6,16,3],[10,12,2],[15,8,5]];
 try{const geo=l.mesh.geometry,opt={type:'arm',kind:'player'};l.update(anchors,opt);const before=geo.attributes.position.array.slice();
  l.update(anchors,{...opt,heroLimbRole:'combat-arm'});assert.equal(l.mesh.geometry,geo);assert.notDeepEqual(geo.attributes.position.array,before);
  l.update(anchors,opt);assert.deepEqual(geo.attributes.position.array,before);
 }finally{l.dispose();mat.dispose();}
});
test('native Athletic limb gallery preserves animation inputs and mesh budgets at every installed rank',()=>{
 const scene=new THREE.Scene(),all=previewFixtures(),rows=heroLimbGalleryFixtures();
 assert.equal(rows.length,4);assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 const inspect=root=>{const parts=[];root.traverseVisible(o=>{if(o.isMesh){const g=o.geometry;parts.push({p:o.position.toArray(),s:o.scale.toArray(),q:o.quaternion.toArray(),tri:(g.index?.count??g.attributes.position.count)/3,vertices:g.attributes.position.array.slice()});}});return parts;};
 for(const f of rows){const b=all.find(x=>x.id===f.id.replace('-limbs-','-face-'));assert.ok(b);
  const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
  const a=make(b),c=make(f);
  try{for(const time of [0,1,2]){
   const x=seekFixture(b,time,true),y=seekFixture(f,time,true);assert.deepEqual({...y,id:x.id},x);
   a.update(x,{reduced:true,accents:true});c.update(y,{reduced:true,accents:true});
   const aa=inspect(a.root),cc=inspect(c.root);assert.equal(aa.length,cc.length);
   let changed=0;for(let i=0;i<aa.length;i++){const {vertices:av,...at}=aa[i],{vertices:cv,...ct}=cc[i];assert.deepEqual(at,ct);assert.equal(av.length,cv.length);if(av.some((v,k)=>v!==cv[k]))changed++;}
   assert.equal(changed,8); // four support tubes, two combat tubes, two ordinary palms
  }}finally{a.dispose();c.dispose();}assert.equal(scene.children.length,0);
 }
});
