// C visual evidence only, not B timing or D live host acceptance.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
import {createReforgedCrossing} from './world-pins/g18-reforged-crossing.mjs';
import {createThreeStarterReview} from './g16-three-starter.mjs';
import {feelFirstCamera} from './g17-feel-camera.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const render=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});render.setSize(960,540);document.body.append(render.domElement);
const camera=new THREE.PerspectiveCamera(40,960/540,1,3000);
function scene(){const s=new THREE.Scene();s.background=new THREE.Color(0x1b232d);s.fog=new THREE.FogExp2(0x1b232d,.0017);s.add(new THREE.HemisphereLight(0xd5eaff,0x514039,2.1));const key=new THREE.DirectionalLight(0xffe4c4,2.6);key.position.set(100,180,60);s.add(key);return s;}
const weapons={warGauntlets:'Unarmed_Melee_Attack_Punch_A',dualBlades:'Dualwield_Melee_Attack_Slice',claws:'1H_Melee_Attack_Slice_Diagonal'};
function draw(s){render.render(s,camera);return render.domElement.toDataURL('image/png');}
// Reconstruct the prior three-material split with identical geometry and colors.
function reviewArchitectureBatch(s,world,quality){
 const batch=world.group.getObjectByName('reforged-architecture'),matrix=new THREE.Matrix4(),color=new THREE.Color();
 assert(batch?.isInstancedMesh&&batch.instanceColor?.count===batch.count,'missing architecture instance colors');
 const palette=[0x4c5459,0x84745d,0x303b45].map(hex=>new THREE.Color(hex)),parts=palette.map(()=>[]);
 for(let i=0;i<batch.count;i++){
  batch.getColorAt(i,color);const p=palette.findIndex(c=>Math.abs(c.r-color.r)<1e-6&&Math.abs(c.g-color.g)<1e-6&&Math.abs(c.b-color.b)<1e-6);
  assert(p>=0,'unexpected architecture palette');batch.getMatrixAt(i,matrix);parts[p].push(matrix.clone());
 }
 assert(parts.every(p=>p.length>0),'missing architecture color group');
 const canvas=document.createElement('canvas');canvas.width=render.domElement.width;canvas.height=render.domElement.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});assert(ctx,'pixel comparison context');
 const capture=()=>{render.render(s,camera);ctx.drawImage(render.domElement,0,0);return {pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data,calls:render.info.render.calls,triangles:render.info.render.triangles};};
 const combined=capture(),split=[];
 try{
  batch.removeFromParent();
  for(let i=0;i<parts.length;i++){
   const mat=new THREE.MeshStandardMaterial({color:palette[i],roughness:.95}),m=new THREE.InstancedMesh(batch.geometry,mat,parts[i].length);
   split.push(m);parts[i].forEach((v,j)=>m.setMatrixAt(j,v));m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();world.group.add(m);
  }
  const previous=capture();let sum=0,changed=0;
  for(let i=0;i<combined.pixels.length;i+=4){
   let max=0;for(let c=0;c<3;c++){const d=Math.abs(combined.pixels[i+c]-previous.pixels[i+c]);sum+=d;max=Math.max(max,d);}if(max>3)changed++;
  }
  const meanRgbDelta=sum/(canvas.width*canvas.height*3),changedPixelFraction=changed/(canvas.width*canvas.height);
  assert(previous.calls-combined.calls===2,'actual architecture draw savings '+quality);
  assert(previous.triangles===combined.triangles,'architecture triangle parity '+quality);
  assert(meanRgbDelta<=.25&&changedPixelFraction<=.005,'architecture visual parity '+quality+' '+meanRgbDelta+' '+changedPixelFraction);
  return {previousCalls:previous.calls,combinedCalls:combined.calls,triangles:combined.triangles,meanRgbDelta,changedPixelFraction,colorCounts:parts.map(p=>p.length)};
 }finally{
  for(const m of split){m.removeFromParent();m.material.dispose();m.dispose();}
  world.group.add(batch);
 }
}
// Compare the single-channel texture against the former RGBA height texture
// using the same actual source heights, sampler, material and camera.
function reviewReliefPacking(s,mat,quality){
 const packed=mat.bumpMap;
 if(!packed)return null;
 const {data,width,height}=packed.image;
 assert(packed.format===THREE.RedFormat&&packed.type===THREE.UnsignedByteType&&data.byteLength===width*height,'single-channel relief '+quality);
 assert(packed.unpackAlignment===1,'relief unpack alignment');
 const rgba=new Uint8Array(width*height*4);
 for(let i=0;i<data.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=data[i];rgba[i*4+3]=255;}
 const prior=new THREE.DataTexture(rgba,width,height,THREE.RGBAFormat,packed.type);
 for(const key of ['colorSpace','wrapS','wrapT','magFilter','minFilter','generateMipmaps','unpackAlignment','flipY','anisotropy'])prior[key]=packed[key];
 prior.needsUpdate=true;
 const canvas=document.createElement('canvas');canvas.width=render.domElement.width;canvas.height=render.domElement.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});assert(ctx,'relief pixel comparison context');
 const capture=()=>{render.render(s,camera);ctx.drawImage(render.domElement,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data;};
 try{
  const current=capture();mat.bumpMap=prior;mat.needsUpdate=true;
  const previous=capture();let sum=0,changed=0;
  for(let i=0;i<current.length;i+=4){let max=0;for(let c=0;c<3;c++){const d=Math.abs(current[i+c]-previous[i+c]);sum+=d;max=Math.max(max,d);}if(max>3)changed++;}
  const meanRgbDelta=sum/(canvas.width*canvas.height*3),changedPixelFraction=changed/(canvas.width*canvas.height);
  assert(meanRgbDelta<=.25&&changedPixelFraction<=.005,'relief visual parity '+quality+' '+meanRgbDelta+' '+changedPixelFraction);
  return {priorReliefBytes:rgba.byteLength,packedReliefBytes:data.byteLength,meanRgbDelta,changedPixelFraction};
 }finally{mat.bumpMap=packed;mat.needsUpdate=true;prior.dispose();}
}
// Compare expanded triangle attributes and render both representations on
// the same animated meshes and camera, independent of animation phase.
function reviewWeaponPacking(s,root,fallback,gltf,weaponId,stats){
 const reference=clone(gltf.scene),legacy=decorateReforgedKnight(reference,fallback,weaponId,{packGeometry:false}),swaps=[];
 try{
  let triangles=0;
  for(const hand of ['left','right']){
   const name='reforged-'+weaponId+'-'+hand,current=root.getObjectByName(name),previous=reference.getObjectByName(name);
   assert(current.children.length===previous.children.length,'packing changed mesh count');
   for(let i=0;i<current.children.length;i++){
    const m=current.children[i],p=previous.children[i];
    m.updateMatrix();p.updateMatrix();assert(m.matrix.equals(p.matrix),'packing changed local transform');
    const a=m.geometry.index?m.geometry.toNonIndexed():m.geometry,b=p.geometry.index?p.geometry.toNonIndexed():p.geometry;
    try{
     assert(JSON.stringify(Object.keys(a.attributes))===JSON.stringify(Object.keys(b.attributes)),'packing attribute schema');
     for(const key of Object.keys(a.attributes)){
      const x=a.attributes[key],y=b.attributes[key];
      assert(x.itemSize===y.itemSize&&x.normalized===y.normalized&&x.array.length===y.array.length&&x.array.every((v,j)=>Object.is(v,y.array[j])),'triangle stream mismatch '+weaponId+' '+key);
     }
     triangles+=a.attributes.position.count/3;
    }finally{if(a!==m.geometry)a.dispose();if(b!==p.geometry)b.dispose();}
    swaps.push([m,m.geometry,p.geometry]);
   }
  }
  const prior=legacy.diagnostics();
  assert(stats.weaponGeometryBytes<=prior.weaponGeometryBytes,'packing increased geometry bytes');
  assert(stats.weaponMeshes===prior.weaponMeshes,'packing changed mesh count');
  const before=draw(s),calls=render.info.render.calls,renderedTriangles=render.info.render.triangles;
  for(const [m,,old] of swaps)m.geometry=old;
  const after=draw(s);
  assert(calls===render.info.render.calls&&renderedTriangles===render.info.render.triangles,'packing draw/triangle parity');
  assert(before===after,'packing rendered pixel parity '+weaponId);
  return {priorBytes:prior.weaponGeometryBytes,packedBytes:stats.weaponGeometryBytes,packedBatches:stats.packedBatches,triangles,pixelEqual:true};
 }finally{
  for(const [m,current] of swaps)m.geometry=current;
  legacy.dispose();reference.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});
 }
}
function reviewQuality(snap,images){
 const reports=[],matrix=new THREE.Matrix4(),box=new THREE.Box3(),unit=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
 const expected={low:[64,16384,false],medium:[128,81920,true],high:[256,327680,true]};
 for(const quality of ['low','medium','high']){
  const s=scene(),world=createReforgedCrossing(s,snap.bounds,snap.g16.anchors,{quality});
  const stats=world.diagnostics(),surface=world.base.group.getObjectByName('grand-crossing-surface'),mat=surface.material;
  const [resolution,bytes,bump]=expected[quality];
  assert(stats.area===151200&&stats.anchors===6,'quality geometry '+quality);
  assert(stats.textureResolution===resolution&&stats.textureBytes===bytes&&stats.bump===bump,'quality texture budget '+quality);
  assert(mat.map.image.width===resolution&&Boolean(mat.bumpMap)===bump,'actual texture profile '+quality);
  assert(!bump||mat.bumpMap.colorSpace===THREE.NoColorSpace,'relief map must be linear data');
  assert(stats.additionalDrawCalls===1,'quality draw budget '+quality);
  assert(stats.additionalInstances==={low:70,medium:128,high:196}[quality],'architecture instance count '+quality);
  const batchEvidence=reviewArchitectureBatch(s,world,quality);
  const reliefEvidence=reviewReliefPacking(s,mat,quality);
  const colors=surface.geometry.getAttribute('color'),positions=surface.geometry.getAttribute('position');
  const paving=world.layout.cells.filter(c=>c.kind==='stone'),joints=world.layout.cells.filter(c=>c.kind==='joint');
  assert(stats.pavingCells===paving.length&&stats.jointCells===joints.length&&joints.length===2*paving.length,'paving cell inventory '+quality);
  assert(positions.count===world.layout.cells.length*6,'paving topology '+quality);
  let darkestStone=Infinity,brightestJoint=0;const tones=new Set();
  for(let i=0;i<world.layout.cells.length;i++){
   const c=world.layout.cells[i],k=i*6;
   for(let j=0;j<6;j++){const x=positions.getX(k+j),z=positions.getZ(k+j);
    assert(Math.min(Math.abs(x-c.x0),Math.abs(x-c.x1))<.001&&Math.min(Math.abs(z-c.z0),Math.abs(z-c.z1))<.001&&positions.getY(k+j)===0,'paving position changed');}
   const lum=.2126*colors.getX(k)+.7152*colors.getY(k)+.0722*colors.getZ(k);
   if(c.kind==='stone'){darkestStone=Math.min(darkestStone,lum);tones.add(lum);}
   if(c.kind==='joint')brightestJoint=Math.max(brightestJoint,lum);
  }
  assert(tones.size>=4&&brightestJoint<darkestStone*.6,'paving separation '+quality);
  const rgba=mat.map.image.data;let min=255,max=0;
  for(let i=0;i<rgba.length;i+=4){min=Math.min(min,rgba[i]);max=Math.max(max,rgba[i]);}
  assert(max-min<=36,'excessive floor albedo noise '+quality);
  const {minX,maxX,minZ,maxZ}=snap.bounds;
  for(const mesh of world.group.children){for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);box.copy(unit).applyMatrix4(matrix);
   assert(!(box.max.y>0&&box.max.x>minX&&box.min.x<maxX&&box.max.z>minZ&&box.min.z<maxZ),'architecture overlaps floor '+quality);
  }}
  images['world-'+quality]=draw(s);
  assert(render.info.render.calls>0,'quality WebGL '+quality);
  let released=0;const resources=[mat,mat.map,...(mat.bumpMap?[mat.bumpMap]:[])];
  resources.forEach(o=>o.addEventListener('dispose',()=>released++));
  world.dispose();world.dispose();
  assert(released===resources.length&&world.diagnostics().disposed,'quality resources not released exactly once');
  reports.push({...stats,batchEvidence,reliefEvidence});
 }
 assert(reports[0].archBlocks===0&&reports[1].archBlocks>0&&reports[2].archBlocks>reports[1].archBlocks,'arcade quality progression');
 assert(reports[0].additionalInstances<reports[1].additionalInstances&&reports[1].additionalInstances<reports[2].additionalInstances,'architecture quality progression');
 const a=createReforgedCrossing(scene(),snap.bounds,snap.g16.anchors),b=createReforgedCrossing(scene(),snap.bounds,snap.g16.anchors);
 try{for(const key of ['map','bumpMap']){
  const av=a.base.group.getObjectByName('grand-crossing-surface').material[key].image.data;
  const bv=b.base.group.getObjectByName('grand-crossing-surface').material[key].image.data;
  assert(av.length===bv.length&&av.every((v,i)=>v===bv[i]),'non-deterministic '+key);
 }}finally{a.dispose();b.dispose();}
 return reports;
}
window.g18CReview=async()=>{
 const url=new URL('./g18-local-assets/Knight.glb',import.meta.url),response=await fetch(url);assert(response.ok,'GLB unavailable');const bytes=await response.arrayBuffer();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 assert(sha==='60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168','source digest');
 const gltf=await new GLTFLoader().parseAsync(bytes,''),images={},reports=[];let qualityReports;
 for(const [weaponId,clipName] of Object.entries(weapons)){
  const baseline=scene(),host=createThreeStarterReview(THREE,baseline,{weaponId,profile:'g17OpenCrossing',runId:'g18-c-art-'+weaponId,seed:0});
  const snap=host.snapshot(),fallback=baseline.getObjectByName('bridgebound-warrior');assert(fallback,'G17 reference body missing');
  const f=feelFirstCamera(null,snap,camera.aspect,snap.bounds,'default');camera.position.set(...f.position);camera.lookAt(...f.target);camera.updateMatrixWorld(true);
  images[weaponId+'-g17']=draw(baseline);
  if(!qualityReports)qualityReports=reviewQuality(snap,images);
  const s=scene(),world=createReforgedCrossing(s,snap.bounds,snap.g16.anchors),root=clone(gltf.scene),art=decorateReforgedKnight(root,fallback,weaponId),holder=new THREE.Group();
  holder.position.copy(fallback.position);holder.quaternion.copy(fallback.quaternion);holder.add(root);s.add(holder);
  const mixer=new THREE.AnimationMixer(root),clip=gltf.animations.find(c=>c.name===clipName);assert(clip,'missing '+clipName);
  const bone=root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('upperarm.r'));assert(bone,'missing animated arm');mixer.clipAction(clip).play();
  let motion=0,frames=0,prior=null,first=null;
  for(let i=0;i<60;i++){mixer.setTime(clip.duration*i/60);root.updateWorldMatrix(true,true);if(prior)motion+=bone.quaternion.angleTo(prior);prior=bone.quaternion.clone();
   if(i%3===0){const img=draw(s);if(i===0)first=img;if(i===30)images[weaponId+'-g18-mid']=img;frames++;await new Promise(requestAnimationFrame);}}
  assert(motion>1e-4,'no source skeletal motion');assert(first!==images[weaponId+'-g18-mid'],'no image change');
  const stats=art.diagnostics(),worldStats=world.diagnostics();assert(stats.stockPropsHidden&&stats.weaponMeshes>=6,'art inventory');assert(stats.authoredWeaponMeshes>stats.weaponMeshes,'socket batching did not reduce mesh count');
  for(const hand of ['left','right']){const g=root.getObjectByName('reforged-'+weaponId+'-'+hand);assert(g?.parent?.isBone,'weapon detached from socket');assert(new Set(g.children.map(m=>m.material)).size===g.children.length,'redundant socket draw');for(const m of g.children){m.geometry.computeBoundingBox();assert(!m.geometry.boundingBox.isEmpty(),'invalid batched geometry');}}assert(worldStats.area===151200&&worldStats.anchors===6,'world geometry');assert(render.info.render.calls>0,'no actual WebGL calls');
  const packingEvidence=reviewWeaponPacking(s,root,fallback,gltf,weaponId,stats);
  reports.push({weaponId,clip:clipName,clipSeconds:clip.duration,motion,frames,art:stats,world:worldStats,drawCalls:render.info.render.calls,packingEvidence});
  mixer.stopAllAction();mixer.uncacheRoot(root);art.dispose();art.dispose();assert(art.diagnostics().disposed,'art disposal');holder.removeFromParent();root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});world.dispose();world.dispose();host.dispose();
 }
 assert(reports.some(r=>r.packingEvidence.packedBytes<r.packingEvidence.priorBytes),'no net weapon geometry reduction');
 const resources={geometries:new Set(),materials:new Set(),textures:new Set(),skeletons:new Set()};gltf.scene.traverse(o=>{if(o.geometry)resources.geometries.add(o.geometry);if(o.skeleton)resources.skeletons.add(o.skeleton);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){resources.materials.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.textures.add(v);}});for(const set of Object.values(resources))for(const r of set)r.dispose();
 render.dispose();window.g18CImages=images;return {sha256:sha,webgl2:render.capabilities.isWebGL2,reports,qualityReports,scope:'matched initial camera and actual skinned clip art review; not live combat or B timing acceptance'};
};