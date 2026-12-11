import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {heroFaceStudyProfile} from './hero-face-study.mjs';
import {heroFaceGalleryFixtures,heroStudyRigOptions} from './gallery-catalog.mjs';
import {previewFixtures,seekFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
const opts={kind:'player',heroDetail:true,morphology:true,heroForm:'athletic',heroFaceStudy:'integrated'};
test('face study is explicitly opt-in, immutable and reduces the axial eye and lip envelope',()=>{
 const a=heroFaceStudyProfile(),b=heroFaceStudyProfile(opts);
 assert.notEqual(a,b);
 for(const [key,value] of Object.entries({kind:'enemy',heroDetail:false,morphology:false,heroForm:'classic',heroFaceStudy:'unknown'}))assert.equal(heroFaceStudyProfile({...opts,[key]:value}),a);
 for(const p of [a,b]){assert.ok(Object.isFrozen(p));for(const k of ['socket','white','pupil','lip'])assert.ok(Object.isFrozen(p[k])&&p[k].every(v=>v>0&&Number.isFinite(v)));}
 assert.ok(b.socket[2]<a.socket[2]&&b.socket[0]>a.socket[0]&&b.socket[1]>a.socket[1]);
 assert.ok(b.eyeDepth+b.pupilDepth+b.pupil[2]<a.eyeDepth+a.pupilDepth+a.pupil[2]);
 assert.ok(b.lip[2]<a.lip[2]);
});
test('four matched Athletic face fixtures leave accepted ranks and animation inputs unchanged',()=>{
 const all=previewFixtures(),rows=heroFaceGalleryFixtures();
 assert.equal(rows.length,4);assert.equal(new Set(all.map(f=>f.id)).size,all.length);
 for(const f of rows){const base=all.find(x=>x.id===f.id.replace('-face-','-'));assert.ok(base);
  assert.equal(heroStudyRigOptions(f).heroFaceStudy,'integrated');assert.equal(heroStudyRigOptions(base).heroFaceStudy,undefined);
  for(const time of [0,1,2,3])for(const reduced of [true,false]){const a=seekFixture(base,time,reduced),b=seekFixture(f,time,reduced);assert.deepEqual({...b,id:a.id},a);}
 }
});
test('native face comparison preserves core, jaw and socket anchors, geometry and visible triangle count',()=>{
 const scene=new THREE.Scene(),all=previewFixtures();
 const inspect=rig=>{const body=rig.root.children[0],parts=body.children;let triangles=0,meshes=0;
  rig.root.traverseVisible(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});
  return {parts,meshes,triangles};
 };
 for(const f of heroFaceGalleryFixtures()){
  const base=all.find(x=>x.id===f.id.replace('-face-','-'));
  const make=x=>createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,...heroStudyRigOptions(x),chitinArt:!!x.chitinArt});
  const a=make(base),b=make(f);
  try{for(const time of [0,1,2]){
   a.update(seekFixture(base,time,true),{reduced:true,accents:true});b.update(seekFixture(f,time,true),{reduced:true,accents:true});
   const x=inspect(a),y=inspect(b);assert.equal(x.meshes,y.meshes);assert.equal(x.triangles,y.triangles);
   // Body children: core, jaw, lip, first orbital socket and eye group, second socket and group.
   for(const i of [0,1,2,3,5])assert.deepEqual(x.parts[i].position.toArray(),y.parts[i].position.toArray());
   for(const i of [0,1])assert.deepEqual(x.parts[i].scale.toArray(),y.parts[i].scale.toArray());
   assert.deepEqual(x.parts[0].geometry.attributes.position.array,y.parts[0].geometry.attributes.position.array);
   for(const i of [3,5]){assert.ok(y.parts[i].scale.z<x.parts[i].scale.z);assert.ok(y.parts[i].scale.x>x.parts[i].scale.x);}
   for(const i of [4,6]){assert.ok(y.parts[i].position.z<x.parts[i].position.z);assert.equal(y.parts[i].scale.y,x.parts[i].scale.y);}
   assert.ok(y.parts[2].scale.z<x.parts[2].scale.z);
  }}finally{a.dispose();b.dispose();}
  assert.equal(scene.children.length,0);
 }
});
