import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {previewFixtures,seekFixture,sampleFixture} from './preview-fixtures.mjs';
import {createPreviewRig} from './preview-rig.mjs';
import {createPreviewStaticMaterialBank,PREVIEW_COMMON_COLORS} from './preview-static-material.mjs';
import {createPreviewStaticGeometryBank,STATIC_PREVIEW_KINDS} from './preview-static-geometry.mjs';
import {createChitinBladeArt,chitinBladeTransform} from './chitin-blade-art.mjs';
import {reviewSkinOptions} from './preview-review.mjs';
import {createSkinTextureBank,createOrganSurfaceParams} from './skin-textures.mjs';
import {createFloorSurface} from '../world/floor-surface.mjs';
import {createAcidPoolArt} from '../world/acid-pool-art.mjs';
import {createNeck,poseNeck} from './growth.mjs';
import {createNeckUVGeometry,neckUVTopology} from './neck-uv.mjs';
import {ART_THEME_IDS,createBiomeDressing} from '../world/biome-dressing.mjs';

// Actual Three.js CPU scene graph and geometry; no WebGL context or FPS claim.
function trackResources(){
 const resources=new Map();
 const observe=r=>{
  if(!r||resources.has(r))return;
  const record={count:0};resources.set(r,record);
  r.addEventListener('dispose',()=>record.count++);
 };
 return {resources,inspect(root,label){
  root.updateMatrixWorld(true);
  root.traverse(node=>{
   assert.ok(node.matrixWorld.elements.every(Number.isFinite),label+' world transform');
   if(!node.isMesh)return;
   const geometry=node.geometry;
   observe(geometry);for(const m of Array.isArray(node.material)?node.material:[node.material])observe(m);
   if(node.isInstancedMesh){observe(node);assert.ok(node.count<=node.instanceMatrix.count,label+' instance capacity');assert.ok(node.instanceMatrix.array.every(Number.isFinite),label+' instance transform');}
   for(const [key,a] of Object.entries(geometry.attributes))assert.ok(a.array.every(Number.isFinite),label+' '+key);
   if(geometry.index)assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count),label+' index bounds');
   if(node.visible){
    geometry.computeBoundingSphere();
    assert.ok(Number.isFinite(geometry.boundingSphere.radius)&&geometry.boundingSphere.center.toArray().every(Number.isFinite),label+' sphere');
   }
  });
 },assertDisposed(label){assert.ok(resources.size>0,label+' resources observed');for(const record of resources.values())assert.equal(record.count,1,label+' resource disposed exactly once');}};
}
function options(f){return {adaptive:true,morphology:!!f.art&&!f.appendage,appendage:f.appendage,bossMetamorph:!!f.bossArt,chitinArt:!!f.chitinArt};}
const fixtures=previewFixtures().filter(f=>f.art||f.bossArt||['swarm','armored','toxic','support'].includes(f.kind));
test('actual Three.js gallery covers G08 anatomy, specializations and boss fixtures',()=>{
 assert.ok(fixtures.length>=78);
 for(const f of fixtures){
  const scene=new THREE.Scene(),track=trackResources(),rig=createPreviewRig(THREE,mergeGeometries,scene,f.kind,options(f));
  // Include a frozen repeated pose, reduced motion, and rewind, not merely a
  // legacy rig with ignored G08 options. New rank nodes may allocate on first pose.
  try{
   for(const [t,reduced,accents] of [[0,false,true],[1,false,true],[1,false,true],[3,true,true],[.3,false,false],[.3,false,true]]){
    const p=seekFixture(f,t,reduced);
    rig.update(p,{reduced,accents,allowLow:true,projectedPixels:40});
    track.inspect(rig.root,f.id+'@'+t);
   }
  }finally{rig.dispose();rig.dispose();}
  assert.equal(scene.children.length,0,f.id+' scene detached');
  track.assertDisposed(f.id);
 }
});
test('actual Three.js biome dressing retains four bounded instance batches and cleans up',()=>{
 for(const theme of ART_THEME_IDS)for(const depth of ['baseline','layered'])for(const quality of ['low','high']){
  const scene=new THREE.Scene(),track=trackResources(),art=createBiomeDressing(THREE,scene,theme,400,{quality,depth});
  try{assert.equal(art.group.children.length,4);assert.equal(art.drawBudget,4);track.inspect(art.group,theme);}
  finally{art.dispose();art.dispose();}
  assert.equal(scene.children.length,0);track.assertDisposed(theme);
 }
});

// Compare actual geometry/pose and all non-skin materials across explicit art palettes.
test('player preview palette preserves mutation geometry and non-skin material cues',()=>{
 const f=fixtures.find(f=>f.kind==='player'&&f.art&&!f.appendage&&Object.keys(f.progression).length>0);
 assert.ok(f);
 const aScene=new THREE.Scene(),bScene=new THREE.Scene(),aTrack=trackResources(),bTrack=trackResources(),color=0x9859b8;
 const a=createPreviewRig(THREE,mergeGeometries,aScene,'player',options(f)),b=createPreviewRig(THREE,mergeGeometries,bScene,'player',{...options(f),playerSkinColor:color});
 const collect=root=>{const out=[];root.updateMatrixWorld(true);root.traverse(n=>{if(n.isMesh)out.push(n);});return out;};
 let changed=0;
 try{for(const time of [0,.7,1.3,3]){
  const p=seekFixture(f,time);a.update(p);b.update(p);aTrack.inspect(a.root,'default');bTrack.inspect(b.root,'palette');
  const x=collect(a.root),y=collect(b.root);assert.equal(x.length,y.length);
  for(let i=0;i<x.length;i++){
   assert.deepEqual(x[i].matrixWorld.elements,y[i].matrixWorld.elements);
   assert.equal(x[i].visible,y[i].visible);
   for(const key of Object.keys(x[i].geometry.attributes))assert.deepEqual(x[i].geometry.attributes[key].array,y[i].geometry.attributes[key].array);
   const old=x[i].material.color.getHex(),next=y[i].material.color.getHex();
   if(old===0x687d5d){assert.equal(next,color);changed++;}else assert.equal(next,old);
   assert.equal(x[i].material.vertexColors,y[i].material.vertexColors);assert.equal(x[i].material.emissive.getHex(),y[i].material.emissive.getHex());
  }
 }}finally{a.dispose();b.dispose();}
 assert.ok(changed>0);aTrack.assertDisposed('default');bTrack.assertDisposed('palette');
});

// Pigment must follow the same original unit coordinates through changing ranks.
test('player torso pattern changes only vertex color across mutation, rewind and reduced motion',()=>{
 const find=id=>previewFixtures().find(f=>f.id===id);
 const cases=[['g08-spit-1',0,false],['g08-spit-5',.1,false],['g08-spit-5',.4,false],['g08-fortress-3',.6,false],['g08-fortress-3',1,true],['g08-base',0,false]];
 const aScene=new THREE.Scene(),bScene=new THREE.Scene(),aTrack=trackResources(),bTrack=trackResources();
 const a=createPreviewRig(THREE,mergeGeometries,aScene,'player',{morphology:true}),b=createPreviewRig(THREE,mergeGeometries,bScene,'player',{morphology:true,playerSkinPattern:{bands:1,mottle:1}});
 const collect=root=>{const out=[];root.updateMatrixWorld(true);root.traverse(n=>{if(n.isMesh)out.push(n);});return out;};
 try{for(const [id,time,reduced] of cases){
  const f=find(id);assert.ok(f,id);const sample=seekFixture(f,time,reduced);a.update(sample,{reduced});b.update(sample,{reduced});
  aTrack.inspect(a.root,id);bTrack.inspect(b.root,id);const x=collect(a.root),y=collect(b.root);assert.equal(x.length,y.length);let changed=0;
  for(let i=0;i<x.length;i++){
   assert.deepEqual(x[i].matrixWorld.elements,y[i].matrixWorld.elements);assert.equal(x[i].visible,y[i].visible);
   assert.equal(x[i].material.color.getHex(),y[i].material.color.getHex());
   for(const key of Object.keys(x[i].geometry.attributes)){
    const aa=x[i].geometry.attributes[key].array,bb=y[i].geometry.attributes[key].array;
    if(key!=='color')assert.deepEqual(aa,bb);
    else{assert.equal(aa.length,bb.length);for(let k=0;k<aa.length;k++){assert.ok(bb[k]<=aa[k]+1e-6&&bb[k]>=aa[k]*.8-1e-6);if(Math.abs(aa[k]-bb[k])>1e-4)changed++;}}
   }
  }
  assert.ok(changed>0,id+' pattern visible in vertex colors');
 }}finally{a.dispose();b.dispose();}
 aTrack.assertDisposed('default pattern');bTrack.assertDisposed('custom pattern');
});

test('actual Three torso PBR maps are shared across creatures and remain valid through morph',()=>{
 const bank=createSkinTextureBank(THREE,256),params=bank.materialParams(),scene=new THREE.Scene(),disposals=new Map(Object.values(params).map(tex=>[tex,0]));
 for(const tex of disposals.keys())tex.addEventListener('dispose',()=>disposals.set(tex,disposals.get(tex)+1));
 assert.equal(params.map.colorSpace,THREE.SRGBColorSpace);assert.equal(params.normalMap.colorSpace,THREE.NoColorSpace);assert.equal(params.roughnessMap.colorSpace,THREE.NoColorSpace);
 const a=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,skinTextures:bank}),b=createPreviewRig(THREE,mergeGeometries,scene,'enemy',{skinTextures:bank});
 try{
  for(const id of ['g08-spit-1','g08-spit-5','g08-fortress-3']){
   a.update(seekFixture(previewFixtures().find(f=>f.id===id),1));b.update(seekFixture(previewFixtures().find(f=>f.id==='enemy-idle'),1));
   for(const rig of [a,b]){let textured=0;rig.root.traverse(o=>{if(o.isMesh&&o.material.map){textured++;assert.equal(o.material.map,params.map);assert.equal(o.material.normalMap,params.normalMap);assert.equal(o.material.roughnessMap,params.roughnessMap);assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);assert.ok(o.geometry.attributes.uv.array.every(Number.isFinite));}});assert.equal(textured,1);}
  }
 }finally{a.dispose();b.dispose();for(const count of disposals.values())assert.equal(count,0);bank.dispose();bank.dispose();}
 for(const count of disposals.values())assert.equal(count,1);assert.equal(scene.children.length,0);
});

test('regional PBR uses only UV-bearing meshes and one borrowed map set through mutation poses',()=>{
 const bank=createSkinTextureBank(THREE,256),params=bank.materialParams(),scene=new THREE.Scene(),counts=new Map(Object.values(params).map(tex=>[tex,0]));
 for(const tex of counts.keys())tex.addEventListener('dispose',()=>counts.set(tex,counts.get(tex)+1));
 const ids=['g08-spit-5','g08-bubble-5','g08-wiring-5','g08-acid-5','g08-fortress-3','g08-bone-5','g08-tendril-5'];
 const strengths=new Set();let inspected=0;
 try{
  for(const id of ids){
   const f=previewFixtures().find(f=>f.id===id);assert.ok(f,id);
   const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,regionalTextures:true});
   try{for(const time of [0,.3,1]){
    rig.update(seekFixture(f,time));
    rig.root.traverse(o=>{
     if(!o.isMesh||!o.material.map)return;
     assert.equal(o.material.map,params.map);assert.equal(o.material.normalMap,params.normalMap);assert.equal(o.material.roughnessMap,params.roughnessMap);
     assert.ok(o.geometry.attributes.uv,id+' UV');assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);
     assert.ok(o.geometry.attributes.uv.array.every(Number.isFinite));
     const direction={'.18':.26,'.08':.08,'.22':.30,'.32':.14,'.55':.38,'.72':.45};
     const u=o.material.normalScale.x,key=String(u).replace(/^0\./,'.');
     if(Object.hasOwn(direction,key))assert.equal(o.material.normalScale.y,direction[key],id+' regional tangent strength');
     strengths.add(u);inspected++;
    });
   }}finally{rig.dispose();}
  }
  assert.ok(inspected>ids.length*3);
  assert.ok(strengths.has(.45)&&strengths.has(.18)&&strengths.has(.08)&&strengths.has(.55));
  for(const count of counts.values())assert.equal(count,0);
 }finally{bank.dispose();bank.dispose();}
 assert.equal(scene.children.length,0);for(const count of counts.values())assert.equal(count,1);
});

test('native floor maps use plane UVs and stay independent of floor material lifetime',()=>{
 const floor=createFloorSurface(THREE,2000),p=floor.materialParams(),geometry=new THREE.PlaneGeometry(2000,2000),material=new THREE.MeshStandardMaterial({...p,color:0x40534e,roughness:.95}),counts=new Map([p.map,p.normalMap,p.roughnessMap].map(t=>[t,0]));
 for(const tex of counts.keys())tex.addEventListener('dispose',()=>counts.set(tex,counts.get(tex)+1));
 try{assert.equal(geometry.attributes.uv.count,geometry.attributes.position.count);assert.equal(material.map,p.map);assert.equal(p.map.repeat.x,12.5);assert.equal(p.normalMap.colorSpace,THREE.NoColorSpace);assert.equal(p.map.colorSpace,THREE.SRGBColorSpace);assert.equal(geometry.index.count,6);}
 finally{material.dispose();geometry.dispose();for(const count of counts.values())assert.equal(count,0);floor.dispose();floor.dispose();}
 for(const count of counts.values())assert.equal(count,1);
});

test('textured limb preview shares maps on UV meshes across legacy, adaptive and mutation fixtures',()=>{
 const bank=createSkinTextureBank(THREE,256),p=bank.materialParams(),scene=new THREE.Scene(),counts=new Map([p.map,p.normalMap,p.roughnessMap].map(t=>[t,0]));
 for(const tex of counts.keys())tex.addEventListener('dispose',()=>counts.set(tex,counts.get(tex)+1));
 try{for(const id of ['enemy-idle','g08-tendril-5','g08-specialization-forked-tendril']){
  const f=previewFixtures().find(f=>f.id===id);assert.ok(f,id);
  const rig=createPreviewRig(THREE,mergeGeometries,scene,f.kind,{...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true});
  try{for(const [time,projectedPixels] of [[0,100],[.4,30],[1,100]]){
   rig.update(seekFixture(f,time),{allowLow:true,projectedPixels});
   let limbCount=0;rig.root.traverse(o=>{if(!o.isMesh||!o.material.map)return;
    assert.equal(o.material.map,p.map);assert.equal(o.material.normalMap,p.normalMap);assert.equal(o.material.roughnessMap,p.roughnessMap);
    assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);
    if(o.material.normalScale.x===.20)limbCount++;
   });assert.ok(limbCount>=6,id);
  }}finally{rig.dispose();}
 }for(const count of counts.values())assert.equal(count,0);}
 finally{bank.dispose();bank.dispose();}
 assert.equal(scene.children.length,0);for(const count of counts.values())assert.equal(count,1);
});

test('native mapped neck preserves exact weighted normals and positions over growth',()=>{
 const neck=createNeck(),top=neckUVTopology(neck),original=new THREE.BufferGeometry();
 original.setAttribute('position',new THREE.BufferAttribute(neck.positions,3));original.setIndex(new THREE.BufferAttribute(neck.indices,1));
 const mapped=createNeckUVGeometry(THREE,original,neck),g=mapped.geometry,uv=g.attributes.uv.array,copy=uv.slice();let disposed=0;
 g.addEventListener('dispose',()=>disposed++);
 try{for(const [growth,flex,straightLength] of [[0,0,undefined],[.4,.6,undefined],[1,-.8,undefined],[1,.5,12]]){
  poseNeck(neck,'gland',{growth,flex,straightLength});original.computeVertexNormals();mapped.update();
  assert.deepEqual(uv,copy);assert.equal(g.index.count,original.index.count);
  for(const key of ['position','normal'])for(let i=0;i<top.source.length;i++)for(let j=0;j<3;j++)assert.equal(g.attributes[key].array[i*3+j],original.attributes[key].array[top.source[i]*3+j]);
  assert.ok(Number.isFinite(g.boundingSphere.radius));
 }}finally{mapped.dispose();original.dispose();}
 assert.equal(disposed,1);
});
test('textured mutation necks borrow limb maps and retain valid UVs',()=>{
 const bank=createSkinTextureBank(THREE,256),scene=new THREE.Scene(),f=previewFixtures().find(f=>f.id==='g08-spit-5'),p=bank.materialParams();
 const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,limbTextures:true,regionalTextures:true});
 try{for(const time of [0,.3,1]){
  rig.update(seekFixture(f,time));let necks=0;
  rig.root.traverse(o=>{if(!o.isMesh||o.material.map!==p.map||o.geometry.attributes.position.count!==99)return;
   assert.equal(o.material.normalScale.x,.20);assert.equal(o.geometry.attributes.uv.count,99);assert.equal(o.geometry.index.count,420);necks++;
  });assert.ok(necks>0);
 }}finally{rig.dispose();bank.dispose();}
 assert.equal(scene.children.length,0);
});

test('native Acid Trail secretion gallery supports ranks and mixed Acid Pop without texture allocation',()=>{
 const bank=createSkinTextureBank(THREE,256),scene=new THREE.Scene(),maps=bank.materialParams();
 try{for(const id of ['g10-acidTrail-1','g10-acidTrail-3','g10-acidTrail-5','g10-acidTrail-mixed']){
  const f=previewFixtures().find(f=>f.id===id),track=trackResources();assert.ok(f,id);
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,limbTextures:true,regionalTextures:true});
  try{for(const [time,reduced] of [[0,false],[.3,false],[1,false],[.1,true]]){
   rig.update(seekFixture(f,time,reduced),{reduced});track.inspect(rig.root,id);let acid=0;
   rig.root.traverse(o=>{if(!o.isMesh||o.material.color.getHex()!==0xa2c54c)return;assert.equal(o.material.map,maps.map);assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);acid++;});assert.ok(acid>0,id);
  }}finally{rig.dispose();}track.assertDisposed(id);assert.equal(scene.children.length,0);
 }}finally{bank.dispose();}
});

test('native Acid Trail pool art is one borrowed map on exact unit disk UVs',()=>{
 const bank=createAcidPoolArt(THREE),g=new THREE.CircleGeometry(1,32),m=new THREE.MeshBasicMaterial({map:bank.map,transparent:true,opacity:.23,depthWrite:false});let disposed=0;bank.map.addEventListener('dispose',()=>disposed++);
 try{assert.equal(g.attributes.uv.count,g.attributes.position.count);assert.equal(m.map,bank.map);assert.equal(m.opacity,.23);assert.equal(m.depthWrite,false);assert.equal(bank.map.image.data.length,65536);g.computeBoundingSphere();assert.ok(Math.abs(g.boundingSphere.radius-1)<1e-6);}
 finally{g.dispose();m.dispose();assert.equal(disposed,0);bank.dispose();bank.dispose();}assert.equal(disposed,1);
});

test('native textured Acid Trail skin study preserves geometry, organ color and map identity',()=>{
 const f=previewFixtures().find(f=>f.id==='g10-acidTrail-mixed'),bank=createSkinTextureBank(THREE,256),maps=bank.materialParams(),aScene=new THREE.Scene(),bScene=new THREE.Scene();
 const opts={...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true};
 const a=createPreviewRig(THREE,mergeGeometries,aScene,'player',opts),b=createPreviewRig(THREE,mergeGeometries,bScene,'player',{...opts,...reviewSkinOptions({skin:'9859b8',bands:65,mottle:85})});
 const collect=rig=>{rig.root.updateMatrixWorld(true);const out=[];rig.root.traverse(o=>{if(o.isMesh)out.push(o);});return out;};
 try{for(const [time,reduced] of [[0,false],[.4,false],[1,false],[.1,true]]){
  const sample=seekFixture(f,time,reduced);a.update(sample,{reduced});b.update(sample,{reduced});
  const x=collect(a),y=collect(b);assert.equal(x.length,y.length);let changed=0,pigment=0,acid=0;
  for(let i=0;i<x.length;i++){
   const u=x[i],v=y[i];assert.deepEqual(u.matrixWorld.elements,v.matrixWorld.elements);assert.equal(u.visible,v.visible);
   for(const key of Object.keys(u.geometry.attributes)){const old=u.geometry.attributes[key].array,next=v.geometry.attributes[key].array;if(key==='color'){if(old.some((w,j)=>w!==next[j]))pigment++;}else assert.deepEqual(old,next);}
   const old=u.material.color.getHex(),next=v.material.color.getHex();
   if(old===0x687d5d){assert.equal(next,0x9859b8);changed++;}else assert.equal(next,old);
   if(old===0xa2c54c){acid++;assert.equal(v.material.map,maps.map);}
   assert.equal(u.material.map,v.material.map);assert.equal(u.material.normalMap,v.material.normalMap);assert.equal(u.material.roughnessMap,v.material.roughnessMap);
  }assert.ok(changed>0&&pigment>0&&acid>0);
 }}finally{a.dispose();b.dispose();bank.dispose();}
 assert.equal(aScene.children.length,0);assert.equal(bScene.children.length,0);
});

test('native Parasite Seeds gallery retains shared texture and finite rank geometry',()=>{
 const bank=createSkinTextureBank(THREE,256),scene=new THREE.Scene(),maps=bank.materialParams();
 try{for(const id of ['g10-parasiteSeeds-1','g10-parasiteSeeds-3','g10-parasiteSeeds-5','g10-parasiteSeeds-mixed']){
  const f=previewFixtures().find(f=>f.id===id),track=trackResources();assert.ok(f,id);
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true});
  try{for(const [time,reduced] of [[0,false],[.3,false],[1,false],[.1,true]]){
   rig.update(seekFixture(f,time,reduced),{reduced});track.inspect(rig.root,id);let pods=0;
   rig.root.traverse(o=>{if(!o.isMesh||o.material.color.getHex()!==0x9bbd67||!o.visible)return;if(o.material.map===maps.map){assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);pods++;}});assert.ok(pods>0,id);
  }}finally{rig.dispose();}track.assertDisposed(id);assert.equal(scene.children.length,0);
 }}finally{bank.dispose();}
});

test('native chitin art shares one closed blade geometry/material and borrowed PBR maps',()=>{
 const bank=createSkinTextureBank(THREE,256),art=createChitinBladeArt(THREE,bank),maps=bank.materialParams(),g=art.geometry;
 let geoDisposed=0,matDisposed=0,mapDisposed=0;g.addEventListener('dispose',()=>geoDisposed++);art.material.addEventListener('dispose',()=>matDisposed++);maps.map.addEventListener('dispose',()=>mapDisposed++);
 try{assert.equal(art.material.map,maps.map);assert.equal(g.attributes.uv.count,g.attributes.position.count);assert.equal(g.attributes.color.count,g.attributes.position.count);
  const p=g.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i),p.getZ(i))<=1);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
 }finally{art.dispose();art.dispose();assert.equal(mapDisposed,0);bank.dispose();}
 assert.equal(geoDisposed,1);assert.equal(matDisposed,1);assert.equal(mapDisposed,1);
});
test('native chitin gallery uses exact synthetic blade centers, shared resources and bounded visibility',()=>{
 const bank=createSkinTextureBank(THREE,256),scene=new THREE.Scene(),maps=bank.materialParams();
 try{for(const id of ['g10-chitinBlades-1','g10-chitinBlades-3','g10-chitinBlades-5','g10-chitinBlades-mixed']){
  const f=previewFixtures().find(x=>x.id===id),track=trackResources();assert.ok(f,id);
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true});
  try{for(const [time,reduced,accents] of [[0,false,true],[.4,false,true],[1,true,true],[.1,false,false]]){
   const sample=seekFixture(f,time,reduced);rig.update(sample,{reduced,accents});track.inspect(rig.root,id);
   const blades=rig.root.children.filter(o=>o.isMesh&&o.material.normalScale.x===.42&&o.material.map===maps.map);
   assert.equal(blades.length,4);assert.ok(blades.every(o=>o.geometry===blades[0].geometry&&o.material===blades[0].material));
   assert.equal(blades.filter(o=>o.visible).length,accents?sample.chitinBladeReview.length:0);
   if(accents)for(const row of sample.chitinBladeReview){const p=chitinBladeTransform(row),b=blades[row.id-1];assert.deepEqual(b.position.toArray(),p.position);assert.equal(b.rotation.y,p.yaw);assert.deepEqual(b.scale.toArray(),[27,27,27]);}
  }}finally{rig.dispose();}track.assertDisposed(id);assert.equal(scene.children.length,0);
 }}finally{bank.dispose();}
});

test('native Toxic Glands rank and four-weapon gallery keeps texture, materials and disposal bounded',()=>{
 const bank=createSkinTextureBank(THREE,256),scene=new THREE.Scene(),maps=bank.materialParams();
 try{for(const id of ['g10-toxicGlands-1','g10-toxicGlands-3','g10-toxicGlands-5','g10-toxicGlands-mixed']){
  const f=previewFixtures().find(f=>f.id===id),track=trackResources();assert.ok(f,id);
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true});
  try{for(const [time,reduced] of [[0,false],[.3,false],[1,false],[.1,true]]){
   rig.update(seekFixture(f,time,reduced),{reduced});track.inspect(rig.root,id);let pods=0;
   rig.root.traverse(o=>{if(!o.isMesh||o.material.color.getHex()!==0xa67cba||!o.visible)return;assert.equal(o.material.map,maps.map);assert.equal(o.material.normalScale.x,.24);assert.equal(o.material.normalScale.y,.16);assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);pods++;});assert.ok(pods>0,id);
  }}finally{rig.dispose();}track.assertDisposed(id);assert.equal(scene.children.length,0);
 }}finally{bank.dispose();}
});

test('native Bioelectric Horn rank gallery borrows existing electric material maps and disposes resources',()=>{
 const bank=createSkinTextureBank(THREE,256),scene=new THREE.Scene(),maps=bank.materialParams();
 try{for(const id of ['g10-bioelectricHorn-1','g10-bioelectricHorn-3','g10-bioelectricHorn-5','g10-bioelectricHorn-mixed']){
  const f=previewFixtures().find(f=>f.id===id),track=trackResources();assert.ok(f,id);
  const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true});
  try{for(const [time,reduced] of [[0,false],[.3,false],[1,false],[.1,true]]){
   rig.update(seekFixture(f,time,reduced),{reduced});track.inspect(rig.root,id);let horns=0;
   rig.root.traverse(o=>{if(!o.isMesh||o.material.color.getHex()!==0x93d8e9||!o.visible)return;assert.equal(o.material.map,maps.map);assert.equal(o.material.normalScale.x,.32);assert.equal(o.material.normalScale.y,.14);assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);horns++;});assert.ok(horns>0,id);
  }}finally{rig.dispose();}track.assertDisposed(id);assert.equal(scene.children.length,0);
 }}finally{bank.dispose();}
});

test('native mixed direct rank studies preserve finite meshes, shared maps and stable orbit slots through upgrades',()=>{
 const rows=previewFixtures().filter(f=>f.directRankStudy);assert.equal(rows.length,5);
 const bank=createSkinTextureBank(THREE,256),maps=bank.materialParams();let disposed=0;maps.map.addEventListener('dispose',()=>disposed++);
 try{for(const f of rows){
  const scene=new THREE.Scene(),track=trackResources(),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{...options(f),skinTextures:bank,regionalTextures:true,limbTextures:true});
  let previous=null,bladeGeometry=null;
  try{for(const [time,reduced] of [[0,false],[.59,false],[.6,false],[.8,false],[1.39,false],[1.4,false],[1.6,false],[2,false],[2,false],[2,true],[.2,false]]){
   const sample=sampleFixture(previous,f,time,reduced);previous=sample;rig.update(sample,{reduced});track.inspect(rig.root,f.id+'@'+time);
   let mapped=0;rig.root.traverse(o=>{if(o.isMesh&&o.material.map){assert.equal(o.material.map,maps.map);assert.equal(o.material.normalMap,maps.normalMap);assert.equal(o.material.roughnessMap,maps.roughnessMap);assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);mapped++;}});assert.ok(mapped>0);
   if(f.chitinArt){const blades=rig.root.children.filter(o=>o.isMesh&&o.material.normalScale.x===.42&&o.material.map===maps.map);assert.equal(blades.length,4);assert.equal(blades.filter(o=>o.visible).length,sample.chitinBladeReview.length);assert.ok(blades.every(o=>o.geometry===blades[0].geometry));bladeGeometry??=blades[0].geometry;assert.equal(blades[0].geometry,bladeGeometry);}
  }}finally{rig.dispose();rig.dispose();}track.assertDisposed(f.id);assert.equal(scene.children.length,0);assert.equal(disposed,0);
 }}finally{bank.dispose();}assert.equal(disposed,1);
});

test('native crowd static geometry sharing preserves exact meshes and reduces unique geometry at 12/24/36 actors',()=>{
 const bank=createPreviewStaticGeometryBank(THREE,mergeGeometries),owned=new Map(),texture=createSkinTextureBank(THREE,256);
 const collect=root=>{root.updateMatrixWorld(true);const out=[];root.traverse(o=>{if(o.isMesh)out.push(o);});return out;};
 try{
  for(const count of [12,24,36]){
   const sceneA=new THREE.Scene(),sceneB=new THREE.Scene(),as=[],bs=[],aSet=new Set(),bSet=new Set();
   try{
    for(let i=0;i<count-1;i++){
     const kind=STATIC_PREVIEW_KINDS[i%4],f=previewFixtures().find(x=>x.kind===kind&&x.mode==='idle'),opts={adaptive:true,skinTextures:texture,limbTextures:true};
     const a=createPreviewRig(THREE,mergeGeometries,sceneA,kind,opts);as.push(a);
     const b=createPreviewRig(THREE,mergeGeometries,sceneB,kind,{...opts,staticGeometryBank:bank});bs.push(b);
     for(const [time,projectedPixels] of [[0,100],[.4,30],[1,100]]){
      const sample=seekFixture(f,time);a.update(sample,{allowLow:true,projectedPixels});b.update(sample,{allowLow:true,projectedPixels});
      const x=collect(a.root),y=collect(b.root);assert.equal(x.length,y.length);
      for(let j=0;j<x.length;j++){
       const u=x[j],v=y[j];assert.equal(u.visible,v.visible);assert.deepEqual(u.matrixWorld.elements,v.matrixWorld.elements);
       assert.equal(u.material.color.getHex(),v.material.color.getHex());assert.equal(u.material.map,v.material.map);
       assert.deepEqual(Object.keys(u.geometry.attributes),Object.keys(v.geometry.attributes));
       for(const k of Object.keys(u.geometry.attributes))assert.deepEqual(u.geometry.attributes[k].array,v.geometry.attributes[k].array);
       assert.deepEqual(u.geometry.index?.array,v.geometry.index?.array);aSet.add(u.geometry);bSet.add(v.geometry);
      }
     }
    }
    assert.equal(bank.size,22);assert.equal(aSet.size-bSet.size,8*(count-1)-22);
    for(const kind of STATIC_PREVIEW_KINDS)for(const part of ['ball','rod','core','teeth','socket','eye','pupil','lip']){
     const g=bank.get(kind,part);if(!owned.has(g)){owned.set(g,0);g.addEventListener('dispose',()=>owned.set(g,owned.get(g)+1));}
    }
   }finally{for(const r of as)r.dispose();for(const r of bs)r.dispose();}
   assert.equal(sceneA.children.length,0);assert.equal(sceneB.children.length,0);for(const count of owned.values())assert.equal(count,0);
  }
  assert.equal(owned.size,22);assert.throws(()=>bank.get('player','core'));assert.throws(()=>bank.get('enemy','unknown'));
 }finally{bank.dispose();bank.dispose();texture.dispose();}
 for(const count of owned.values())assert.equal(count,1);assert.equal(bank.size,0);assert.throws(()=>bank.get('enemy','core'));
});

test('native static material bank preserves exact enemy render parameters across tiers and crowd rebuilds',()=>{
 for(const tier of [0,256,512]){
  const texture=tier?createSkinTextureBank(THREE,tier):null,bank=createPreviewStaticMaterialBank(THREE,texture,!!texture),owned=new Map();
  const maps=texture?.materialParams(),mapDisposals=[],serializationMeta={textures:{},images:{}};if(maps)for(const map of Object.values(maps)){const row={count:0};map.addEventListener('dispose',()=>row.count++);mapDisposals.push(row);}
  try{for(const count of [12,24,36]){
   const sceneA=new THREE.Scene(),sceneB=new THREE.Scene(),as=[],bs=[],before=new Set(),after=new Set();
   const collect=root=>{root.updateMatrixWorld(true);const out=[];root.traverse(o=>{if(o.isMesh)out.push(o);});return out;};
   try{for(let i=0;i<count-1;i++){
    const kind=STATIC_PREVIEW_KINDS[i%4],f=previewFixtures().find(x=>x.kind===kind&&x.mode==='idle'),opts={adaptive:true,skinTextures:texture,limbTextures:!!texture};
    const a=createPreviewRig(THREE,mergeGeometries,sceneA,kind,opts);as.push(a);
    const b=createPreviewRig(THREE,mergeGeometries,sceneB,kind,{...opts,staticMaterialBank:bank});bs.push(b);
    for(const [time,projectedPixels] of [[0,100],[.4,30],[1,100]]){
     const sample=seekFixture(f,time);a.update(sample,{allowLow:true,projectedPixels});b.update(sample,{allowLow:true,projectedPixels});
     const x=collect(a.root),y=collect(b.root);assert.equal(x.length,y.length);
     for(let j=0;j<x.length;j++){
      const u=x[j],v=y[j];assert.equal(u.visible,v.visible);assert.deepEqual(u.matrixWorld.elements,v.matrixWorld.elements);
      const am=u.material,bm=v.material;before.add(am);after.add(bm);
      // Compare every serialized material field except generated identity.
      // Three r180 non-root serialization stores texture/image payloads once
      // per shared meta cache, not once per mesh; map identity stays explicit.
      const ap=am.toJSON(serializationMeta),bp=bm.toJSON(serializationMeta);delete ap.uuid;delete bp.uuid;assert.deepEqual(ap,bp);
      for(const k of ['map','normalMap','roughnessMap'])assert.equal(am[k],bm[k]);
     }
    }
   }
   assert.equal(bank.size,tier?20:16);assert.ok(before.size>after.size);assert.equal(after.size,tier?19:15);
   for(const kind of STATIC_PREVIEW_KINDS)for(const role of ['skin','core','limb',...Object.keys(PREVIEW_COMMON_COLORS)]){
    const mat=bank.get(kind,role);if(!owned.has(mat)){owned.set(mat,0);mat.addEventListener('dispose',()=>owned.set(mat,owned.get(mat)+1));}
   }
   }finally{for(const r of as)r.dispose();for(const r of bs)r.dispose();}
   assert.equal(sceneA.children.length,0);assert.equal(sceneB.children.length,0);for(const count of owned.values())assert.equal(count,0);
  }
  assert.equal(owned.size,tier?20:16);
  assert.equal(Object.keys(serializationMeta.textures).length,tier?3:0);
  assert.equal(Object.keys(serializationMeta.images).length,tier?3:0);
  }finally{bank.dispose();bank.dispose();for(const row of mapDisposals)assert.equal(row.count,0);texture?.dispose();}
  for(const count of owned.values())assert.equal(count,1);for(const row of mapDisposals)assert.equal(row.count,1);
 }
});

test('native Serrated Tissue uses six bounded rank-three passive nodes and shared geometry/material ownership',()=>{
 const scene=new THREE.Scene(),texture=createSkinTextureBank(THREE,256),track=trackResources(),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,skinTextures:texture,regionalTextures:true,limbTextures:true});
 const rows=previewFixtures().filter(f=>/^g10-serratedTissue-[123]$/.test(f.id));
 assert.equal(rows.length,3);
 try{
  const collect=()=>{const found=[];rig.root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position&&o.material.color.getHex()===0xe4e2bd&&Math.abs(o.scale.x-.72)<1e-8&&Math.abs(o.scale.z-.95)<1e-8)found.push(o);});return found;};
  let earlier=[];
  for(let rank=1;rank<=3;rank++){
   const f=rows.find(f=>f.progression.serratedTissue===rank);rig.update(seekFixture(f,rank*.7),{reduced:true});track.inspect(rig.root,f.id);
   const nodes=collect();assert.equal(nodes.length,2*rank);assert.deepEqual(nodes.slice(0,earlier.length),earlier);assert.ok(nodes.every(o=>o.geometry===nodes[0].geometry&&o.material===nodes[0].material));earlier=nodes;
  }
  const base=previewFixtures().find(f=>f.id==='g08-slappy-3');rig.update(seekFixture(base,3),{reduced:true});assert.equal(collect().length,0);track.inspect(rig.root,'serrated removed');
 }finally{rig.dispose();texture.dispose();}
 track.assertDisposed('serrated');assert.equal(scene.children.length,0);
});

test('native preview applies accepted direct spring to real organ mesh and restores neutral at same time',()=>{
 const f=previewFixtures().find(f=>f.id==='g10-acidTrail-5'),scene=new THREE.Scene(),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',options(f)),track=trackResources();
 try{
  const sample=seekFixture(f,1),collect=()=>{const rows=[];rig.root.traverse(o=>{if(o.isMesh&&o.visible&&o.material.color.getHex()===0xa2c54c)rows.push(o);});return rows.sort((a,b)=>b.scale.length()-a.scale.length())[0];};
  rig.update(sample);const core=collect();assert.ok(core);const neutral=core.scale.toArray(),geometry=core.geometry;
  const x=1.035,y=.935,scale=[x,y,1/(x*y)],posed={...sample,visual:{...sample.visual,organMotion:{acidTrail:{strain:1,scale}}}};
  rig.update(posed);assert.equal(collect(),core);assert.equal(core.geometry,geometry);for(let i=0;i<3;i++)assert.ok(Math.abs(core.scale.toArray()[i]-neutral[i]*scale[i])<1e-8);
  track.inspect(rig.root,'spring');
  rig.update(sample);assert.deepEqual(core.scale.toArray(),neutral);track.inspect(rig.root,'neutral');
 }finally{rig.dispose();}track.assertDisposed('spring');assert.equal(scene.children.length,0);
});

test('native Adaptive Membrane rank panels retain mesh identity and shared PBR maps',()=>{
 const scene=new THREE.Scene(),bank=createSkinTextureBank(THREE,256),maps=bank.materialParams(),track=trackResources(),rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{morphology:true,skinTextures:bank,regionalTextures:true,limbTextures:true});
 const fixtures=previewFixtures();
 const panels=()=>{const found=[];rig.root.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0xc4a477)found.push(o);});return found;};
 try{
  let earlier=[];
  for(let rank=1;rank<=3;rank++){
   const f=fixtures.find(f=>f.id==='g11-adaptiveMembrane-'+rank);assert.ok(f);rig.update(seekFixture(f,rank*.7,true),{reduced:true});track.inspect(rig.root,f.id);
   const nodes=panels();assert.equal(nodes.length,2*rank);for(let i=0;i<earlier.length;i++)assert.equal(nodes[i],earlier[i]);
   for(const o of nodes){assert.equal(o.geometry,nodes[0].geometry);assert.equal(o.material,nodes[0].material);assert.equal(o.material.map,maps.map);assert.equal(o.material.normalScale.x,.12);assert.equal(o.material.normalScale.y,.30);assert.equal(o.material.emissiveIntensity,0);assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);}
   earlier=nodes;
  }
  const base=fixtures.find(f=>f.id==='g08-base');rig.update(seekFixture(base,3,true),{reduced:true});assert.equal(panels().length,0);track.inspect(rig.root,'adaptive removed');
 }finally{rig.dispose();bank.dispose();}
 track.assertDisposed('adaptive');assert.equal(scene.children.length,0);
});

test('native mixed direct organs and adaptive panels keep resource identity through spring, rank growth and rewind',()=>{
 const scene=new THREE.Scene(),bank=createSkinTextureBank(THREE,256),maps=bank.materialParams(),track=trackResources();
 const rig=createPreviewRig(THREE,mergeGeometries,scene,'player',{adaptive:true,morphology:true,skinTextures:bank,regionalTextures:true,limbTextures:true});
 const colors={acidTrail:0xa2c54c,parasiteSeeds:0x9bbd67,toxicGlands:0xa67cba,bioelectricHorn:0x93d8e9};
 const ids=Object.keys(colors),profiles=[[.035,-.065],[-.024,.045],[.046,-.075],[.020,-.032]];
 const mapDisposals=new Map(Object.values(maps).map(m=>[m,0]));
 for(const m of mapDisposals.keys())m.addEventListener('dispose',()=>mapDisposals.set(m,mapDisposals.get(m)+1));
 const collect=()=>{
  const cores={},panels=[];
  rig.root.traverse(o=>{
   if(!o.isMesh||!o.visible)return;
   const color=o.material.color.getHex();
   if(color===0xc4a477)panels.push(o);
   for(const id of ids)if(color===colors[id]&&(!cores[id]||cores[id].scale.length()<o.scale.length()))cores[id]=o;
   if(o.material.map){
    assert.equal(o.material.map,maps.map);assert.equal(o.material.normalMap,maps.normalMap);assert.equal(o.material.roughnessMap,maps.roughnessMap);
    assert.equal(o.geometry.attributes.uv.count,o.geometry.attributes.position.count);
   }
  });
  return {cores,panels};
 };
 const make=(rank,time,reduced=false)=>seekFixture({id:'g11-combined-native-study',kind:'player',art:true,mode:'idle',secretionArt:true,seedArt:true,toxicArt:true,hornArt:true,
  progression:{...Object.fromEntries(ids.map(id=>[id,rank])),adaptiveMembrane:Math.min(3,(rank+1)/2),membrane:3,regeneration:3}},time,reduced);
 try{
  let earlier=[];
  for(const [rank,time] of [[1,0],[3,.65],[5,1.4],[5,2]]){
   const sample=make(rank,time),label='rank '+rank+' @ '+time;
   rig.update(sample);track.inspect(rig.root,label);
   const a=collect(),neutral={};assert.equal(a.panels.length,Math.min(3,(rank+1)/2)*2);
   for(let i=0;i<earlier.length;i++)assert.equal(a.panels[i],earlier[i]);earlier=a.panels;
   for(const id of ids){const m=a.cores[id];assert.ok(m,id);neutral[id]={mesh:m,geometry:m.geometry,scale:m.scale.toArray()};}
   for(const m of a.panels){assert.equal(m.material.normalScale.x,.12);assert.equal(m.material.normalScale.y,.30);assert.equal(m.material.emissiveIntensity,0);}
   const motion=Object.fromEntries(ids.map((id,i)=>{const [u,v]=profiles[i],x=1+u,y=1+v;return [id,{strain:1,scale:[x,y,1/(x*y)]}];}));
   rig.update({...sample,visual:{...sample.visual,organMotion:motion}});track.inspect(rig.root,label+' spring');
   const b=collect();let changed=0;
   for(const id of ids){const m=b.cores[id],old=neutral[id];assert.equal(m,old.mesh);assert.equal(m.geometry,old.geometry);if(m.scale.toArray().some((v,i)=>Math.abs(v-old.scale[i])>1e-8))changed++;}
   assert.ok(changed>0);assert.deepEqual(b.panels,a.panels);
   rig.update(sample);const c=collect();
   for(const id of ids){assert.equal(c.cores[id],neutral[id].mesh);assert.deepEqual(c.cores[id].scale.toArray(),neutral[id].scale);}
   assert.deepEqual(c.panels,a.panels);track.inspect(rig.root,label+' neutral');
  }
  rig.update(make(1,0,true),{reduced:true});track.inspect(rig.root,'rewind');assert.equal(collect().panels.length,2);
  const base=previewFixtures().find(f=>f.id==='g08-base');rig.update(seekFixture(base,0,true),{reduced:true});track.inspect(rig.root,'removed');
  assert.equal(collect().panels.length,0);
 }finally{rig.dispose();rig.dispose();for(const n of mapDisposals.values())assert.equal(n,0);bank.dispose();bank.dispose();}
 track.assertDisposed('combined direct art');for(const n of mapDisposals.values())assert.equal(n,1);assert.equal(scene.children.length,0);
});
