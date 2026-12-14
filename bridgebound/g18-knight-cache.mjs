// D: local pinned asset lifecycle. No clip-selection policy or simulation writes.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

export const KNIGHT_SOURCE=Object.freeze({bytes:1055944,sha256:'e05a82fa20652d8bf0cc5606fbe9387c52e54ecd9e69af838288b4ca99011f6a',clips:16,bones:41,originalSha256:'60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168'});
export const KNIGHT_CLIP_NAMES=Object.freeze(["Idle","Unarmed_Idle","Blocking","Walking_A","Running_A","Walking_Backwards","Running_Strafe_Left","Running_Strafe_Right","Unarmed_Melee_Attack_Punch_A","Unarmed_Melee_Attack_Punch_B","Dualwield_Melee_Attack_Slice","Dualwield_Melee_Attack_Chop","1H_Melee_Attack_Slice_Diagonal","Hit_A","Hit_B","Death_A"]);
function checkGlb(bytes){
 const v=new DataView(bytes);
 if(v.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==v.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid GLB');
 const n=v.getUint32(12,true);if(n>v.byteLength-20)throw Error('Invalid GLB chunk');
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 for(const item of [...(d.images??[]),...(d.buffers??[])])if(item.uri!==undefined)throw Error('External or inline URI not supported by pinned GLB loader');
 if(d.skins?.length!==1||d.animations?.length!==KNIGHT_SOURCE.clips||d.skins[0].joints.length!==KNIGHT_SOURCE.bones)throw Error('Pinned inventory mismatch');
 const names=new Set(d.animations.map(a=>a.name));
 if(names.size!==KNIGHT_CLIP_NAMES.length||KNIGHT_CLIP_NAMES.some(name=>!names.has(name)))throw Error('Pinned clip names mismatch');
 return d;
}
function resources(root){
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);
 for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m&&!materials.has(m)){materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});
 return {geometries,materials,textures,skeletons};
}
function releaseTemplate(root){const r=resources(root);for(const s of r.skeletons)s.dispose();for(const m of r.materials)m.dispose();for(const g of r.geometries)g.dispose();for(const t of r.textures){t.dispose();t.source?.data?.close?.();}}
// Share exactly equivalent bone palettes within a lease, never across leases.
function samePalette(a,b){
 return a.bones.length===b.bones.length&&a.boneInverses.length===b.boneInverses.length&&
  a.bones.every((bone,i)=>bone===b.bones[i])&&a.boneInverses.every((m,i)=>m.equals(b.boneInverses[i]));
}
function coalesceSkeletons(meshes,enabled){
 const originals=new Set(meshes.map(m=>m.skeleton)),canonical=[],mapping=new Map();
 for(const s of originals){
  const match=enabled?canonical.find(c=>samePalette(c,s)):null;
  if(match)mapping.set(s,match);else{canonical.push(s);mapping.set(s,s);}
 }
 // Preserve each mesh's own bind matrices and mode.
 for(const mesh of meshes)mesh.skeleton=mapping.get(mesh.skeleton);
 for(const s of originals)if(mapping.get(s)!==s)s.dispose();
 return {skeletons:new Set(canonical),stats:Object.freeze({original:originals.size,unique:canonical.length})};
}
export function createPinnedKnightCache({url,fetcher=globalThis.fetch.bind(globalThis)}){
 const target=new URL(url,document.baseURI);
 if(target.origin!==location.origin||!['http:','https:'].includes(target.protocol)||target.username||target.password)throw Error('Knight asset must be local');
 let template=null,pending=null,closed=false,active=0,reason=null;
 const abort=new AbortController();
 function cleanup(){if(closed&&active===0&&template){releaseTemplate(template.scene);template=null;}}
 async function load(){
  if(closed)throw Error('Cache closed');
  if(!pending)pending=(async()=>{
   try{
    const response=await fetcher(target.href,{signal:abort.signal,redirect:'error',credentials:'same-origin'});
    if(!response.ok)throw Error('Knight HTTP '+response.status);
    const reader=response.body?.getReader();if(!reader)throw Error('Missing asset body');
    const data=new Uint8Array(KNIGHT_SOURCE.bytes);let offset=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>data.length)throw Error('Knight size exceeded');data.set(value,offset);offset+=value.length;}}
    finally{if(offset!==data.length)await reader.cancel().catch(()=>{});reader.releaseLock();}
    if(offset!==data.length)throw Error('Knight length mismatch');
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
    if(digest!==KNIGHT_SOURCE.sha256)throw Error('Knight digest mismatch');
    const doc=checkGlb(data.buffer);
    const gltf=await new GLTFLoader().parseAsync(data.buffer,'');
    template=gltf;
    const skinned=[];gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skinned.push(o);});
    const names=new Set(skinned.flatMap(o=>o.skeleton.bones.map(b=>b.name)));
    const original=doc.skins[0].joints.map(i=>doc.nodes[i].name);
    const boneNames=new Map(original.map(n=>[n,THREE.PropertyBinding.sanitizeNodeName(n)]));
    const expected=new Set(boneNames.values());
    const clips=new Map(gltf.animations.map(c=>[c.name,c]));
    if(!skinned.length||names.size!==KNIGHT_SOURCE.bones||expected.size!==KNIGHT_SOURCE.bones||[...expected].some(n=>!names.has(n))||!['root','hips','handslot.l','handslot.r'].every(n=>original.includes(n))||clips.size!==KNIGHT_SOURCE.clips||doc.animations.some(a=>!clips.has(a.name)))throw Error('Decoded Knight inventory mismatch: '+JSON.stringify({names:[...names],expected:[...expected],clips:clips.size,meshes:skinned.length}));
    template.boneNames=boneNames;
    template.clips=clips;
    if(closed)throw Error('Cache closed during load');
    return true;
   }catch(e){reason=String(e?.message??e);if(template){releaseTemplate(template.scene);template=null;}throw e;}
  })();
  return pending;
 }
 function acquire({shareSkeletons=true}={}){
  if(closed||!template)throw Error('Knight cache not ready');
  const root=clone(template.scene),mixer=new THREE.AnimationMixer(root),meshes=[],byName=new Map();
  root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);if(o.isBone)byName.set(o.name,o);});
  const {skeletons,stats:skeletonStats}=coalesceSkeletons(meshes,shareSkeletons);
  // Each actor owns its skeleton/mixer; geometry, materials and textures are cache-owned.
  active++;let released=false;
  const bones=new Map();
  for(const [name,sanitized] of template.boneNames)bones.set(name,byName.get(sanitized));
  return {root,mixer,bones,clips:new Map(template.clips),skeletonStats,release(){if(released)return;released=true;mixer.stopAllAction();mixer.uncacheRoot(root);root.removeFromParent();for(const s of skeletons)s.dispose();active--;cleanup();}};
 }
 return {load,acquire,dispose(){if(closed)return;closed=true;abort.abort();cleanup();},diagnostics:()=>({ready:!!template&&!closed,active,closed,reason})};
}
