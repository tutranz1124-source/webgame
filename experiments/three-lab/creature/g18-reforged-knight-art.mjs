// C art only. Caller owns lifetime and authoritative placement; no animation or hit logic.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const KNIGHT_ART_SOURCE=Object.freeze({ref:'672074b73ba276876a19e8816ecdc5241817ab47',sha256:'60428e3abc09ba83e595d256e3af8c5c976b46cdae599f0802fc82b4a3445168',bytes:3659532,clips:76,bones:41});
const weapons=['warGauntlets','dualBlades','claws'];
const props=['1H_Sword_Offhand','Badge_Shield','Rectangle_Shield','Round_Shield','Spike_Shield','1H_Sword','2H_Sword'];
function visibleBounds(root){
 root.updateWorldMatrix(true,true);const b=new THREE.Box3();
 root.traverseVisible(o=>{if(!o.isMesh)return;if(o.isSkinnedMesh){o.computeBoundingBox();b.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));}else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
 if(b.isEmpty()||!Number.isFinite(b.max.y-b.min.y))throw Error('Empty art envelope');
 return b;
}
function socket(root,name){const decoded=THREE.PropertyBinding.sanitizeNodeName(name),matches=[];root.traverse(o=>{if(o.isBone&&o.name===decoded)matches.push(o);});if(matches.length!==1)throw Error('Knight socket missing or ambiguous: '+name+' (decoded '+decoded+')');return matches[0];}
function propFrame(slot,prop){
 // Grip axis derived from the actual source sword mesh envelope in socket space.
 slot.updateWorldMatrix(true,true);const inverse=slot.matrixWorld.clone().invert(),local=new THREE.Box3(),v=new THREE.Vector3();
 prop.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.getAttribute('position'),m=inverse.clone().multiply(o.matrixWorld);for(let i=0;i<p.count;i++)local.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m));});
 if(local.isEmpty())throw Error('Missing source prop geometry');
 const size=local.getSize(new THREE.Vector3()),center=local.getCenter(new THREE.Vector3());
 const axes=['x','y','z'].sort((a,b)=>size[b]-size[a]),axis=axes[0],length=size[axis];if(!Number.isFinite(length)||length<1e-5)throw Error('Invalid sword reference envelope');
 const direction=new THREE.Vector3();direction[axis]=center[axis]<0?-1:1;
 return {length,direction};
}
// Re-index expanded triangle streams using full Float32 bit tuples, not
// approximate welding. Preserve UV/normal seams, signed zero and triangle order.
function geometryBytes(g){
 return Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index?.array.byteLength??0);
}
function packExactGeometry(g){
 if(g.index||g.groups.length||Object.keys(g.morphAttributes).length)return g;
 const entries=Object.entries(g.attributes),count=g.getAttribute('position').count;
 if(!entries.length||entries.some(([,a])=>a.isInterleavedBufferAttribute||!(a.array instanceof Float32Array)||a.count!==count))return g;
 const bits=entries.map(([,a])=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length));
 const seen=new Map(),unique=[],indices=[];
 for(let i=0;i<count;i++){
  const tuple=[];
  for(let j=0;j<entries.length;j++){const size=entries[j][1].itemSize;for(let k=0;k<size;k++)tuple.push(bits[j][i*size+k]);}
  const key=tuple.join(',');let index=seen.get(key);
  if(index===undefined){index=unique.length;seen.set(key,index);unique.push(i);}
  indices.push(index);
 }
 const Index=unique.length>=65535?Uint32Array:Uint16Array;
 const stride=entries.reduce((n,[,a])=>n+a.itemSize*4,0);
 if(unique.length*stride+count*Index.BYTES_PER_ELEMENT>=geometryBytes(g))return g;
 const result=new THREE.BufferGeometry();
 for(const [name,a] of entries){
  const array=new Float32Array(unique.length*a.itemSize);
  const dst=new Uint32Array(array.buffer),src=new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length);
  unique.forEach((i,j)=>dst.set(src.subarray(i*a.itemSize,(i+1)*a.itemSize),j*a.itemSize));
  const attr=new THREE.BufferAttribute(array,a.itemSize,a.normalized);attr.name=a.name;attr.setUsage(a.usage);result.setAttribute(name,attr);
 }
 result.setIndex(new THREE.BufferAttribute(new Index(indices),1));
 return result;
}
// Shape highlights in view space after skinning. No extra pass or texture fetch.
function knightFinish(material,weaponId){
 if(!material.isMeshStandardMaterial)return material;
 const accent=weaponId==='claws'?0xff5266:weaponId==='dualBlades'?0x52e3fa:0xffae43;
 material.roughness=.54;
 material.metalness=.12;
 material.customProgramCacheKey=()=> 'knight-finish-43';
 material.onBeforeCompile=shader=>{
  shader.uniforms.knightAccent={value:new THREE.Color(accent)};
  shader.fragmentShader='uniform vec3 knightAccent;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Isolate cool armour from warm leather and brass in the embedded atlas.
   vec3 paint=diffuseColor.rgb;
   float steel=smoothstep(-.012,.026,paint.b-paint.r)*smoothstep(.01,.08,paint.g);
   float trim=smoothstep(.035,.17,paint.r-paint.b)*smoothstep(.12,.45,paint.r);
   vec3 eyeDir=normalize(vViewPosition);
   float rim=pow(1.0-clamp(dot(normal,eyeDir),0.0,1.0),3.0);
   float topLight=smoothstep(-.45,.8,normal.y);
   float glint=pow(max(0.0,dot(reflect(-eyeDir,normal),normalize(vec3(-.52,.75,.4)))),9.0);
   vec3 graded=mix(outgoingLight*vec3(.74,.93,1.18),outgoingLight*vec3(1.14,1.19,1.26),topLight);
   outgoingLight=mix(outgoingLight,graded,steel);
   outgoingLight+=steel*(vec3(.15,.26,.39)*topLight*topLight+vec3(.58,.80,1.)*glint);
   outgoingLight+=trim*vec3(.26,.125,.018)*(.35+topLight);
   outgoingLight+=rim*mix(knightAccent,vec3(.52,.8,1.),smoothstep(-.25,.55,normal.x))*(.16+.48*steel);
   #include <opaque_fragment>
  `);
 };
 return material;
}
export function decorateReforgedKnight(root,fallbackRoot,weaponId,{packGeometry=true}={}){
 if(!weapons.includes(weaponId))throw RangeError('Unknown starter art');
 // Normalize in actor-local space; reject transformed parents instead of silently mixing spaces.
 if(root.parent)throw Error('Decorate detached Knight clone before attaching to actor');
 const owned=[],generated=[],ornaments=[],restore=[],originalScale=root.scale.clone(),originalPosition=root.position.clone();let disposed=false;
 const own=x=>(owned.push(x),x);
 function dispose(){if(disposed)return;disposed=true;for(const g of [...generated,...ornaments])g.removeFromParent();for(const undo of restore.reverse())undo();root.scale.copy(originalScale);root.position.copy(originalPosition);for(const o of owned.reverse())o.dispose();}
 try{
  const left=socket(root,'handslot.l'),right=socket(root,'handslot.r');
  const sourceL=root.getObjectByName('1H_Sword_Offhand'),sourceR=root.getObjectByName('1H_Sword');
  if(!sourceL||!sourceR)throw Error('Missing source sword references');
  const frames=[propFrame(left,sourceL),propFrame(right,sourceR)];
  for(const name of props){const node=root.getObjectByName(name);if(!node)throw Error('Missing pinned prop '+name);const old=node.visible;restore.push(()=>{node.visible=old;});node.visible=false;}
  // Preserve embedded palette and texture. Clone per-lease materials, never mutate cache-owned originals.
  root.traverseVisible(o=>{if(!o.isMesh||!o.material)return;const old=o.material;
   const finishes=new Map();const tint=m=>{if(!finishes.has(m))finishes.set(m,knightFinish(own(m.clone()),weaponId));return finishes.get(m);};
   o.material=Array.isArray(old)?old.map(tint):tint(old);restore.push(()=>{o.material=old;});
  });
  const body=visibleBounds(root),fallback=visibleBounds(fallbackRoot),height=fallback.max.y-fallback.min.y,sourceHeight=body.max.y-body.min.y;
  if(!(height>0&&sourceHeight>0))throw Error('Invalid body normalization');
  root.scale.multiplyScalar(height/sourceHeight);root.updateWorldMatrix(true,true);
  const grounded=visibleBounds(root);root.position.y-=grounded.min.y;root.updateWorldMatrix(true,true);
  const metal=own(new THREE.MeshStandardMaterial({color:0x496c85,metalness:.42,roughness:.38}));
  const edge=own(new THREE.MeshStandardMaterial({color:0xe3f6ff,emissive:0x304759,metalness:.46,roughness:.27}));
  const brass=own(new THREE.MeshStandardMaterial({color:0xe2a34d,metalness:.44,roughness:.44}));
  const dark=own(new THREE.MeshStandardMaterial({color:0x241e24,metalness:.22,roughness:.86}));
  const accent=own(new THREE.MeshStandardMaterial({color:weaponId==='claws'?0xc73350:weaponId==='dualBlades'?0x219aba:0xd88021,roughness:.48,metalness:.52}));
  function mesh(g,geometry,mat,x,y,z){const m=new THREE.Mesh(own(geometry),mat);m.position.set(x,y,z);g.add(m);return m;}
  function box(g,w,h,d,mat,x,y,z){return mesh(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);}
  function blade(g,x,y,z,w,h,d,mat,bend=0){
   const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w*.42,h*.67);s.lineTo(bend,h);s.lineTo(-w*.46,h*.67);s.closePath();
   return mesh(g,new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:d*.17,bevelThickness:d*.16,bevelSegments:1,steps:1,curveSegments:1}),mat,x,y,z-d/2);
  }
  let authoredWeaponMeshes=0,packedBatches=0;
  // Merge only same-material geometry within one socket; preserve independently animated hands.
  // Source rig and shared cache-owned meshes are never merged or disposed here.
  function batchSocket(g){
   const original=[...g.children],buckets=new Map();authoredWeaponMeshes+=original.length;
   for(const m of original){if(!buckets.has(m.material))buckets.set(m.material,[]);buckets.get(m.material).push(m);}
   for(const [mat,meshes] of buckets){
    if(meshes.length<2)continue;
    const parts=[];
    try{
     for(const m of meshes){m.updateMatrix();const p=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();parts.push(p);p.applyMatrix4(m.matrix);}
     const expanded=mergeGeometries(parts,false);if(!expanded)throw Error('Unable to batch socket geometry');
     own(expanded);
     const combined=packGeometry?packExactGeometry(expanded):expanded;
     if(combined!==expanded){own(combined);owned.splice(owned.indexOf(expanded),1);expanded.dispose();packedBatches++;}
     combined.computeBoundingBox();combined.computeBoundingSphere();
     const merged=new THREE.Mesh(combined,mat);merged.name='reforged-batched-'+g.name;g.add(merged);
     for(const m of meshes){m.removeFromParent();const ix=owned.indexOf(m.geometry);if(ix>=0){owned.splice(ix,1);m.geometry.dispose();}}
    }finally{for(const p of parts)p.dispose();}
   }
  }
  for(const [i,slot] of [left,right].entries()){
   const {length:L,direction}=frames[i],g=new THREE.Group();g.name='reforged-'+weaponId+'-'+(i?'right':'left');g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);slot.add(g);generated.push(g);
   if(weaponId==='warGauntlets'){
    mesh(g,new THREE.CylinderGeometry(L*.12,L*.145,L*.19,8),dark,0,-L*.07,0);
    mesh(g,new THREE.CylinderGeometry(L*.16,L*.14,L*.075,8),brass,0,-L*.10,0);
    box(g,L*.28,L*.24,L*.23,metal,0,L*.07,0);
    for(let k=-1;k<=1;k++)box(g,L*.073,L*.07,L*.25,edge,k*L*.09,L*.205,0);
    box(g,L*.12,L*.12,L*.245,accent,0,L*.06,0);
   }else if(weaponId==='dualBlades'){
    // Reuse actual KayKit grip orientation with an original forged blade silhouette.
    mesh(g,new THREE.CylinderGeometry(L*.038,L*.038,L*.21,8),dark,0,-L*.07,0);
    box(g,L*.24,L*.055,L*.075,brass,0,L*.065,0);
    blade(g,0,L*.09,0,L*.15,L*.76,L*.045,edge,i?L*.022:-L*.022);
    box(g,L*.045,L*.51,L*.051,accent,0,L*.35,0);
    mesh(g,new THREE.SphereGeometry(L*.06,8,5),brass,0,-L*.19,0);
   }else{
    mesh(g,new THREE.CylinderGeometry(L*.12,L*.15,L*.20,8),dark,0,-L*.065,0);
    box(g,L*.28,L*.17,L*.20,metal,0,L*.09,0);
    box(g,L*.24,L*.05,L*.22,accent,0,L*.15,0);
    for(let k=-1;k<=1;k++)blade(g,k*L*.095,L*.15,0,L*.055,L*(k===0?.36:.30),L*.045,edge,k*L*.018);
   }
   batchSocket(g);
   // Lease-owned, socket-local evolution ornaments. Hidden until an evolution
   // is earned; fixed allocation, never touch rig transforms or contact geometry.
   const ornament=new THREE.Group();ornament.name='evolution-ornament-'+i;ornament.quaternion.copy(g.quaternion);slot.add(ornament);ornaments.push(ornament);ornament.visible=false;
   const y=weaponId==='dualBlades'?L*.17:L*.18;
   const forms=Array.from({length:3},(_,variant)=>{
    const shape=new THREE.Group();ornament.add(shape);shape.visible=false;
    if(variant===0){
     for(const side of [-1,1]){const m=mesh(shape,new THREE.ConeGeometry(L*.065,L*.22,4),brass,side*L*.15,y,0);m.rotation.z=side*-.6;}
    }else if(variant===1){
     const m=mesh(shape,new THREE.TorusGeometry(L*.14,L*.021,5,16),accent,0,y,0);m.rotation.x=Math.PI/2;
     mesh(shape,new THREE.OctahedronGeometry(L*.052),edge,0,y+L*.12,0);
    }else{
     for(const side of [-1,1]){const m=box(shape,L*.065,L*.22,L*.12,accent,side*L*.14,y,0);m.rotation.z=side*.25;}
    }
    return shape;
   });
   ornament.userData.forms=forms;
  }
  const baseColors=[metal,edge,brass,dark,accent].map(m=>m.color.clone());
  const rarityColors=[0x9daab0,0x78b889,0x548fcc,0xaa82d9,0xe6b85c,0xe66b77];
  const evolutionColors={titanBrawler:0xffd88b,flameMonk:0xff692b,counterGuardian:0xf2dfb3,bladeDancer:0x82dcff,stormAssassin:0x789dff,bloodSwordsman:0xe54969,apexPredator:0xffa054,venomReaper:0x8be069,shadowBeast:0xbb8afa};
  const evolutionForms={titanBrawler:0,flameMonk:1,counterGuardian:2,bladeDancer:2,stormAssassin:1,bloodSwordsman:0,apexPredator:0,venomReaper:1,shadowBeast:2};
  let identityKey='',identity=null;
  function updateIdentity(s){
   const loot=s.idle?.endless?s.idle.loot:null,gear=loot?.items.find(i=>i.slot==='weapon'&&i.equipped),evolution=loot?s.contentProgression?.evolution?.id:null,primed=!!loot&&s.ultimate?.primedUntil>s.tick;
   const key=[gear?.rarity??-1,evolution??'',primed].join(':');if(key===identityKey)return;identityKey=key;
   [metal,edge,brass,dark,accent].forEach((m,i)=>m.color.copy(baseColors[i]));
   if(gear){const hue=rarityColors[gear.rarity]??rarityColors[0];edge.color.lerp(new THREE.Color(hue),.72);metal.color.lerp(new THREE.Color(hue),.27);brass.color.lerp(new THREE.Color(hue),.28);}
   if(evolution&&evolutionColors[evolution])accent.color.setHex(evolutionColors[evolution]);
   edge.emissive.setHex(primed?0xffdba0:0x000000);edge.emissiveIntensity=primed?.65:0;
   const form=evolutionForms[evolution];for(const g of ornaments){g.visible=form!==undefined;g.userData.forms.forEach((m,i)=>m.visible=i===form);}
   identity=loot?{rarity:gear?.rarity??null,evolution:evolution??null,primed,ornament:form??null}:null;
  }
  return Object.freeze({weaponId,root,dispose,updateIdentity,diagnostics:()=>({bodyHeight:height,sourceHeight,scale:height/sourceHeight,sourceSockets:['handslot.l','handslot.r'],authoredWeaponMeshes,weaponMeshes:generated.reduce((n,g)=>n+g.children.length,0),packedBatches,weaponGeometryBytes:generated.reduce((n,g)=>n+g.children.reduce((bytes,m)=>bytes+geometryBytes(m.geometry),0),0),identity,stockPropsHidden:props.every(p=>!root.getObjectByName(p).visible),disposed})});
 }catch(e){dispose();throw e;}
}
