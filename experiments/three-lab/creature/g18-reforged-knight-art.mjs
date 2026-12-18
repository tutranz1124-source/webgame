// C art only. Caller owns lifetime and authoritative placement; no animation or hit logic.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {resolveKnightMaterialFinish} from './knight-material-finish.mjs';
import {createKnightMaterialFinish} from './g43-character-art.mjs';
import {addFittedKnightArmor} from './knight-fitted-armor.mjs';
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
  // Preserve G43's physical clearcoat/sheen and source texture maps, then
  // apply G21's material-family response to the per-lease clone only.
  const materialProfiles=Object.create(null);
  root.traverseVisible(o=>{if(!o.isMesh||!o.material)return;const old=o.material;
   const tint=m=>{
    const n=own(createKnightMaterialFinish(THREE,m)),finish=resolveKnightMaterialFinish(m.name,m);
    if('metalness'in n)n.metalness=finish.metalness;
    if('roughness'in n)n.roughness=finish.roughness;
    if('envMapIntensity'in n)n.envMapIntensity=finish.envMapIntensity;
    materialProfiles[finish.family]=(materialProfiles[finish.family]??0)+1;
    return n;
   };
   o.material=Array.isArray(old)?old.map(tint):tint(old);restore.push(()=>{o.material=old;});
  });
  const body=visibleBounds(root),fallback=visibleBounds(fallbackRoot),height=fallback.max.y-fallback.min.y,sourceHeight=body.max.y-body.min.y;
  if(!(height>0&&sourceHeight>0))throw Error('Invalid body normalization');
  root.scale.multiplyScalar(height/sourceHeight);root.updateWorldMatrix(true,true);
  const grounded=visibleBounds(root);root.position.y-=grounded.min.y;root.updateWorldMatrix(true,true);
  const metal=own(new THREE.MeshStandardMaterial({color:0x3f5361,metalness:.74,roughness:.38}));
  const edge=own(new THREE.MeshStandardMaterial({color:0xa9c1c9,metalness:.83,roughness:.27}));
  const brass=own(new THREE.MeshStandardMaterial({color:0x9b673d,metalness:.68,roughness:.44}));
  const dark=own(new THREE.MeshStandardMaterial({color:0x241e24,metalness:.22,roughness:.86}));
  const accent=own(new THREE.MeshStandardMaterial({color:weaponId==='claws'?0x923c48:weaponId==='dualBlades'?0x557b8b:0xa86832,roughness:.48,metalness:.52}));
  const fittedArmor=addFittedKnightArmor({root,materials:{metal,edge,brass},own,generated});
  let authoredWeaponMeshes=0,packedBatches=0,weaponDetailPieces=0,sweptTalonPieces=0;
  function mesh(g,geometry,mat,x,y,z){const m=new THREE.Mesh(own(geometry),mat);m.position.set(x,y,z);g.add(m);weaponDetailPieces++;return m;}
  function box(g,w,h,d,mat,x,y,z){return mesh(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z);}
  function band(g,y,radius,width,mat){return mesh(g,new THREE.CylinderGeometry(radius,radius,width,10),mat,0,y,0);}
  function rivet(g,x,y,z,radius,mat=brass){return mesh(g,new THREE.SphereGeometry(radius,8,6),mat,x,y,z);}
  function blade(g,x,y,z,w,h,d,mat,bend=0){
   const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w*.42,h*.67);s.lineTo(bend,h);s.lineTo(-w*.46,h*.67);s.closePath();
   return mesh(g,new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:d*.17,bevelThickness:d*.16,bevelSegments:1,steps:1,curveSegments:1}),mat,x,y,z-d/2);
  }
  function sweptTalon(g,x,y,z,w,h,d,mat,bend=0){
   sweptTalonPieces++;
   // An asymmetric recurved cutting edge flows into a deliberately acute
   // point. Separate shoulder controls keep the inner hook broad while the
   // outer edge narrows continuously; this changes only the rendered mesh.
   const s=new THREE.Shape();
   s.moveTo(-w*.50,0);
   s.quadraticCurveTo(-w*.56,h*.24,-w*.31,h*.52);
   s.quadraticCurveTo(-w*.13,h*.78,bend,h);
   s.lineTo(bend+w*.012,h*.955);
   s.quadraticCurveTo(w*.31,h*.77,w*.43,h*.48);
   s.quadraticCurveTo(w*.57,h*.18,w*.50,0);
   s.quadraticCurveTo(w*.05,-h*.055,-w*.50,0);
   s.closePath();
   const geometry=new THREE.ExtrudeGeometry(s,{
    depth:d,steps:1,bevelEnabled:true,bevelSegments:3,
    bevelSize:d*.105,bevelThickness:d*.11,curveSegments:8
   });
   const talon=mesh(g,geometry,mat,x,y,z-d/2);
   talon.name='claw-swept-talon';
   return talon;
  }
  function sweptTalonInlay(g,x,y,z,w,h,d,mat,bend=0){
   sweptTalonPieces++;
   // Narrow forged inlay follows the same recurved centerline as the blade.
   // Its width tapers toward the point so it reads as a central fuller/ridge,
   // not a straight strip laid over the cutting edge.
   const s=new THREE.Shape();
   s.moveTo(-w*.34,0);
   s.quadraticCurveTo(-w*.31,h*.24,-w*.19,h*.48);
   s.quadraticCurveTo(-w*.08,h*.72,bend-w*.006,h*.94);
   s.quadraticCurveTo(bend+w*.006,h*.72,w*.17,h*.47);
   s.quadraticCurveTo(w*.30,h*.20,w*.34,0);
   s.quadraticCurveTo(0,-h*.025,-w*.34,0);
   s.closePath();
   const geometry=new THREE.ExtrudeGeometry(s,{
    depth:d,steps:1,bevelEnabled:true,bevelSegments:3,
    bevelSize:d*.10,bevelThickness:d*.10,curveSegments:8
   });
   const inlay=mesh(g,geometry,mat,x,y,z-d/2);
   inlay.name='claw-talon-inlay';
   return inlay;
  }
  function forgedPalm(g,x,y,z,w,h,d,mat,name){
   const s=new THREE.Shape();
   s.moveTo(-w*.50,-h*.42);
   s.quadraticCurveTo(-w*.54,-h*.22,-w*.38,h*.30);
   s.quadraticCurveTo(-w*.30,h*.48,-w*.12,h*.50);
   s.lineTo(w*.12,h*.50);
   s.quadraticCurveTo(w*.30,h*.48,w*.38,h*.30);
   s.quadraticCurveTo(w*.54,-h*.22,w*.50,-h*.42);
   s.quadraticCurveTo(0,-h*.54,-w*.50,-h*.42);
   s.closePath();
   const geometry=new THREE.ExtrudeGeometry(s,{
    depth:d,steps:1,bevelEnabled:true,bevelSegments:3,
    bevelSize:d*.16,bevelThickness:d*.14,curveSegments:7
   });
   geometry.translate(0,0,-d/2);
   const plate=mesh(g,geometry,mat,x,y,z);
   plate.name=name;
   return plate;
  }
  function sweptBlade(g,x,y,z,w,h,d,mat,bend=0){
   // Long, subtly recurved cutting edge and offset point distinguish the
   // paired blades from generic straight triangular sword props.
   const s=new THREE.Shape();
   s.moveTo(-w*.50,0);
   s.quadraticCurveTo(-w*.58,h*.36,-w*.18,h*.78);
   s.quadraticCurveTo(bend*.55,h*.94,bend,h);
   s.quadraticCurveTo(w*.40,h*.72,w*.50,0);
   s.quadraticCurveTo(w*.08,-h*.035,-w*.50,0);
   s.closePath();
   const geometry=new THREE.ExtrudeGeometry(s,{
    depth:d,steps:1,bevelEnabled:true,bevelSegments:3,
    bevelSize:d*.17,bevelThickness:d*.14,curveSegments:7
   });
   const result=mesh(g,geometry,mat,x,y,z-d/2);
   result.name='dual-blade-swept-blade';
   return result;
  }
  // Merge only same-material geometry within one socket; preserve independently animated hands.
  // Source rig and shared cache-owned meshes are never merged or disposed here.
  function batchSocket(g){
   const original=[...g.children],buckets=new Map();authoredWeaponMeshes+=original.length;
   for(const m of original){if(!buckets.has(m.material))buckets.set(m.material,[]);buckets.get(m.material).push(m);}
   for(const [mat,meshes] of buckets){
    // Emit one mesh per material even for singleton pieces; otherwise the hand's
    // draw-call ceiling depends on how many decorative details use unique materials.
    if(meshes.length===0)continue;
    const parts=[];
    try{
     for(const m of meshes){m.updateMatrix();const p=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();parts.push(p);p.applyMatrix4(m.matrix);}
     const expanded=mergeGeometries(parts,false);if(!expanded)throw Error('Unable to batch socket geometry');
     own(expanded);
     const combined=packGeometry?packExactGeometry(expanded):expanded;
     if(combined!==expanded){own(combined);owned.splice(owned.indexOf(expanded),1);expanded.dispose();packedBatches++;}
     combined.computeBoundingBox();combined.computeBoundingSphere();
     const merged=new THREE.Mesh(combined,mat);
     merged.name='reforged-batched-'+g.name;
     // Keep semantic part identity after draw-call batching so runtime
     // diagnostics and regression tests can still inspect authored details.
     merged.userData.reforgedParts=meshes.map(m=>m.name).filter(Boolean);
     merged.userData.reforgedPartTypes=Object.fromEntries(
      meshes.filter(m=>m.name).map(m=>[m.name,m.geometry.type])
     );
     g.add(merged);
     for(const m of meshes){m.removeFromParent();const ix=owned.indexOf(m.geometry);if(ix>=0){owned.splice(ix,1);m.geometry.dispose();}}
    }finally{for(const p of parts)p.dispose();}
   }
  }
  for(const [i,slot] of [left,right].entries()){
   const {length:L,direction}=frames[i],g=new THREE.Group();g.name='reforged-'+weaponId+'-'+(i?'right':'left');g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);slot.add(g);generated.push(g);
   if(weaponId==='warGauntlets'){
    // Layered wrist cuff, raised backhand plate and four individually readable knuckles.
    mesh(g,new THREE.CylinderGeometry(L*.135,L*.16,L*.22,10),dark,0,-L*.07,0);
    band(g,-L*.16,L*.165,L*.035,brass);
    band(g,L*.035,L*.155,L*.028,edge);
    // Two overlapping dorsal wrist lames bridge the cuff into the palm shell.
    // The offset plates create a readable articulated transition instead of
    // leaving a single uninterrupted cylindrical wrist-to-hand silhouette.
    for(const side of [-1,1]){
     const lameShape=new THREE.Shape();
     lameShape.moveTo(-L*.030,-L*.075);
     lameShape.quadraticCurveTo(-L*.040,-L*.020,-L*.022,L*.060);
     lameShape.quadraticCurveTo(0,L*.080,L*.022,L*.060);
     lameShape.lineTo(L*.030,-L*.050);
     lameShape.quadraticCurveTo(0,-L*.090,-L*.030,-L*.075);
     lameShape.closePath();
     const lameDepth=L*.032;
     const lameGeometry=new THREE.ExtrudeGeometry(lameShape,{
      depth:lameDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.006,bevelThickness:L*.005,curveSegments:5
     });
     lameGeometry.translate(0,0,-lameDepth/2);
     const lame=mesh(g,lameGeometry,edge,side*L*.115,-L*.055,L*.105);
     lame.name='gauntlet-wrist-lame';
    }
    forgedPalm(g,0,L*.075,L*.035,L*.34,L*.25,L*.27,metal,'gauntlet-forged-palm');
    blade(g,0,L*.09,L*.14,L*.27,L*.26,L*.06,edge,0);
    box(g,L*.07,L*.17,L*.028,accent,0,L*.23,L*.19);
    for(const x of [-.12,-.04,.04,.12]){
     // Individual beveled knuckle caps replace plain rectangular finger bars.
     const plateShape=new THREE.Shape();
     plateShape.moveTo(-L*.026,-L*.042);
     plateShape.quadraticCurveTo(-L*.030,-L*.052,-L*.018,-L*.052);
     plateShape.lineTo(L*.018,-L*.052);
     plateShape.quadraticCurveTo(L*.030,-L*.052,L*.026,-L*.042);
     plateShape.lineTo(L*.022,L*.040);
     plateShape.quadraticCurveTo(0,L*.052,-L*.022,L*.040);
     plateShape.closePath();
     const plateDepth=L*.045;
     const plateGeometry=new THREE.ExtrudeGeometry(plateShape,{
      depth:plateDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.006,bevelThickness:L*.005,curveSegments:4
     });
     plateGeometry.translate(0,0,-plateDepth/2);
     const plate=mesh(g,plateGeometry,edge,x,-L*.12,L*.17);
     plate.name='gauntlet-knuckle-plate';
     rivet(g,x,-L*.06,L*.205,L*.018,brass);
     // A smaller distal joint scale separates the finger articulation from
     // the main knuckle cap while retaining the same forged plate language.
     const jointShape=new THREE.Shape();
     jointShape.moveTo(-L*.019,-L*.027);
     jointShape.quadraticCurveTo(-L*.022,-L*.034,-L*.010,-L*.036);
     jointShape.lineTo(L*.010,-L*.036);
     jointShape.quadraticCurveTo(L*.022,-L*.034,L*.019,-L*.027);
     jointShape.lineTo(L*.016,L*.026);
     jointShape.quadraticCurveTo(0,L*.034,-L*.016,L*.026);
     jointShape.closePath();
     const jointDepth=L*.030;
     const jointGeometry=new THREE.ExtrudeGeometry(jointShape,{
      depth:jointDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.004,bevelThickness:L*.004,curveSegments:4
     });
     jointGeometry.translate(0,0,-jointDepth/2);
     const joint=mesh(g,jointGeometry,metal,x,-L*.185,L*.165);
     joint.name='gauntlet-finger-joint';
    }
    // Thumb armor closes the otherwise exposed outer edge of the palm.
    // A broad saddle and a smaller distal cap articulate each thumb without
    // changing the underlying hand rig or collision silhouette.
    for(const side of [-1,1]){
     const thumbShape=new THREE.Shape();
     thumbShape.moveTo(-L*.034,-L*.050);
     thumbShape.quadraticCurveTo(-L*.044,-L*.020,-L*.025,L*.045);
     thumbShape.quadraticCurveTo(0,L*.064,L*.025,L*.045);
     thumbShape.quadraticCurveTo(L*.040,-L*.018,L*.034,-L*.050);
     thumbShape.quadraticCurveTo(0,-L*.068,-L*.034,-L*.050);
     thumbShape.closePath();
     const thumbDepth=L*.038;
     const thumbGeometry=new THREE.ExtrudeGeometry(thumbShape,{
      depth:thumbDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.005,bevelThickness:L*.004,curveSegments:5
     });
     thumbGeometry.translate(0,0,-thumbDepth/2);
     const thumb=mesh(g,thumbGeometry,edge,side*L*.205,-L*.095,L*.135);
     thumb.name='gauntlet-thumb-saddle';
     const tipShape=new THREE.Shape();
     tipShape.moveTo(-L*.022,-L*.032);
     tipShape.quadraticCurveTo(-L*.026,-L*.040,0,-L*.044);
     tipShape.quadraticCurveTo(L*.026,-L*.040,L*.022,-L*.032);
     tipShape.lineTo(L*.017,L*.030);
     tipShape.quadraticCurveTo(0,L*.040,-L*.017,L*.030);
     tipShape.closePath();
     const tipDepth=L*.030;
     const tipGeometry=new THREE.ExtrudeGeometry(tipShape,{
      depth:tipDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.004,bevelThickness:L*.004,curveSegments:4
     });
     tipGeometry.translate(0,0,-tipDepth/2);
     const tip=mesh(g,tipGeometry,metal,side*L*.215,-L*.145,L*.151);
     tip.name='gauntlet-thumb-tip';
     rivet(g,side*L*.145,L*.055,L*.13,L*.022,edge);
    }
   }else if(weaponId==='dualBlades'){
    // Distinct grip wrap, swept guard, forged blade, fuller and edge details.
    mesh(g,new THREE.CylinderGeometry(L*.038,L*.038,L*.23,10),dark,0,-L*.07,0);
    // A continuous helical leather inlay replaces the purely stacked grip rings.
    const wrapPoints=[];
    for(let step=0;step<=48;step++){
     const t=step/48,angle=t*Math.PI*6;
     wrapPoints.push(new THREE.Vector3(
      Math.cos(angle)*L*.044,
      -L*.16+t*L*.17,
      Math.sin(angle)*L*.044
     ));
    }
    const wrapCurve=new THREE.CatmullRomCurve3(wrapPoints);
    const wrapGeometry=new THREE.TubeGeometry(wrapCurve,48,L*.008,5,false);
    const wrap=mesh(g,wrapGeometry,accent,0,0,0);
    wrap.name='dual-blade-grip-wrap';
    for(const y of [-.15,-.105,-.06,-.015])band(g,L*y,L*.045,L*.016,brass);
    // A swept crossguard replaces the generic rectangular bar. The curved
    // quillons rise toward their tips, giving each blade a forged silhouette.
    const guardShape=new THREE.Shape();
    guardShape.moveTo(-L*.245,L*.045);
    guardShape.quadraticCurveTo(-L*.16,L*.005,0,L*.035);
    guardShape.quadraticCurveTo(L*.16,L*.005,L*.245,L*.045);
    guardShape.lineTo(L*.215,L*.105);
    guardShape.quadraticCurveTo(0,L*.075,-L*.215,L*.105);
    guardShape.closePath();
    const guardDepth=L*.075;
    const guardGeometry=new THREE.ExtrudeGeometry(guardShape,{
     depth:guardDepth,steps:1,bevelEnabled:true,bevelSegments:2,
     bevelSize:L*.012,bevelThickness:L*.01,curveSegments:5
    });
    guardGeometry.translate(0,0,-guardDepth/2);
    const guard=mesh(g,guardGeometry,brass,0,L*.075,0);
    guard.name='dual-blade-swept-guard';
    sweptBlade(g,0,L*.11,0,L*.17,L*.80,L*.05,edge,i?L*.022:-L*.022);
    blade(g,0,L*.15,L*.031,L*.034,L*.59,L*.012,metal,0);
    blade(g,0,L*.16,L*.040,L*.012,L*.54,L*.006,accent,0);
    // A forged ricasso bridges guard to blade: wider at the shoulder and
    // tapered into the cutting plane, rather than leaving a hard visual seam.
    const ricassoShape=new THREE.Shape();
    ricassoShape.moveTo(-L*.066,-L*.025);
    ricassoShape.quadraticCurveTo(-L*.078,L*.010,-L*.050,L*.055);
    ricassoShape.lineTo(L*.050,L*.055);
    ricassoShape.quadraticCurveTo(L*.078,L*.010,L*.066,-L*.025);
    ricassoShape.lineTo(0,-L*.040);
    ricassoShape.closePath();
    const ricassoDepth=L*.018;
    const ricassoGeometry=new THREE.ExtrudeGeometry(ricassoShape,{
     depth:ricassoDepth,steps:1,bevelEnabled:true,bevelSegments:2,
     bevelSize:L*.004,bevelThickness:L*.003,curveSegments:5
    });
    ricassoGeometry.translate(0,0,-ricassoDepth/2);
    const ricasso=mesh(g,ricassoGeometry,brass,0,L*.145,L*.050);
    ricasso.name='dual-blade-forged-ricasso';
    // A shallow dark recessed fuller gives the long blade face a readable
    // central channel. It is a real beveled inset, not a coplanar stripe.
    const fullerShape=new THREE.Shape();
    fullerShape.moveTo(-L*.008,L*.235);
    fullerShape.quadraticCurveTo(-L*.012,L*.255,-L*.006,L*.285);
    fullerShape.lineTo(L*.006,L*.285);
    fullerShape.quadraticCurveTo(L*.012,L*.255,L*.008,L*.235);
    fullerShape.lineTo(L*.005,L*.675);
    fullerShape.quadraticCurveTo(0,L*.700,-L*.005,L*.675);
    fullerShape.closePath();
    const fullerDepth=L*.004;
    const fullerGeometry=new THREE.ExtrudeGeometry(fullerShape,{
     depth:fullerDepth,steps:1,bevelEnabled:true,bevelSegments:1,
     bevelSize:L*.0012,bevelThickness:L*.001,curveSegments:4
    });
    fullerGeometry.translate(0,0,-fullerDepth/2);
    const fuller=mesh(g,fullerGeometry,dark,0,0,L*.050);
    fuller.name='dual-blade-recessed-fuller';
    // Narrow forged edge rails catch highlights along both cutting margins.
    for(const side of [-1,1]){
     const railShape=new THREE.Shape();
     railShape.moveTo(-L*.004,L*.205);
     railShape.quadraticCurveTo(-L*.006,L*.230,-L*.003,L*.255);
     railShape.lineTo(L*.003,L*.690);
     railShape.quadraticCurveTo(0,L*.715,-L*.003,L*.690);
     railShape.closePath();
     const railDepth=L*.006;
     const railGeometry=new THREE.ExtrudeGeometry(railShape,{
      depth:railDepth,steps:1,bevelEnabled:true,bevelSegments:1,
      bevelSize:L*.001,bevelThickness:L*.001,curveSegments:4
     });
     railGeometry.translate(0,0,-railDepth/2);
     const rail=mesh(g,railGeometry,edge,side*L*.071,0,L*.046);
     rail.name='dual-blade-cutting-edge-rail';
     rivet(g,side*L*.125,L*.075,L*.048,L*.022,edge);
     blade(g,side*L*.061,L*.17,L*.027,L*.014,L*.54,L*.009,brass,side*L*.006);
    }
    // Forged faceted pommel replaces the generic sphere with a compact
    // kite-shaped counterweight that visually terminates the wrapped grip.
    const pommelShape=new THREE.Shape();
    pommelShape.moveTo(0,L*.075);
    pommelShape.quadraticCurveTo(L*.055,L*.025,L*.045,-L*.025);
    pommelShape.lineTo(0,-L*.085);
    pommelShape.lineTo(-L*.045,-L*.025);
    pommelShape.quadraticCurveTo(-L*.055,L*.025,0,L*.075);
    pommelShape.closePath();
    const pommelDepth=L*.075;
    const pommelGeometry=new THREE.ExtrudeGeometry(pommelShape,{
     depth:pommelDepth,steps:1,bevelEnabled:true,bevelSegments:3,
     bevelSize:L*.012,bevelThickness:L*.01,curveSegments:5
    });
    pommelGeometry.translate(0,0,-pommelDepth/2);
    const pommel=mesh(g,pommelGeometry,brass,0,-L*.19,0);
    pommel.name='dual-blade-forged-pommel';
   }else{
    // Three tapered talons sit over a plated knuckle shell with inset rivets.
    mesh(g,new THREE.CylinderGeometry(L*.12,L*.15,L*.20,10),dark,0,-L*.065,0);
    band(g,-L*.15,L*.16,L*.03,brass);
    // Overlapping wrist lames bridge the cuff into the claw backhand.
    // Their swept edges break up the cylindrical wrist silhouette without
    // changing the hand socket, rig, or combat envelope.
    for(const side of [-1,1]){
     const lameShape=new THREE.Shape();
     lameShape.moveTo(-L*.035,-L*.075);
     lameShape.quadraticCurveTo(-L*.045,-L*.015,-L*.025,L*.065);
     lameShape.quadraticCurveTo(0,L*.085,L*.025,L*.065);
     lameShape.lineTo(L*.035,-L*.055);
     lameShape.quadraticCurveTo(0,-L*.095,-L*.035,-L*.075);
     lameShape.closePath();
     const lameDepth=L*.035;
     const lameGeometry=new THREE.ExtrudeGeometry(lameShape,{
      depth:lameDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.006,bevelThickness:L*.005,curveSegments:5
     });
     lameGeometry.translate(0,0,-lameDepth/2);
     const lame=mesh(g,lameGeometry,edge,side*L*.125,-L*.065,L*.075);
     lame.name='claw-wrist-lame';
    }
    forgedPalm(g,0,L*.08,L*.025,L*.34,L*.19,L*.25,metal,'claw-forged-palm');
    // Paired tapered metacarpal rails bridge the palm shell into the
    // knuckle row. Their curved outline follows the gauntlet's hand axis.
    for(const side of [-1,1]){
     const railShape=new THREE.Shape();
     railShape.moveTo(-L*.018,-L*.075);
     railShape.quadraticCurveTo(-L*.026,-L*.035,-L*.019,L*.055);
     railShape.quadraticCurveTo(-L*.012,L*.083,0,L*.092);
     railShape.quadraticCurveTo(L*.012,L*.083,L*.019,L*.055);
     railShape.quadraticCurveTo(L*.026,-L*.035,L*.018,-L*.075);
     railShape.quadraticCurveTo(0,-L*.091,-L*.018,-L*.075);
     railShape.closePath();
     const railDepth=L*.016;
     const railGeometry=new THREE.ExtrudeGeometry(railShape,{
      depth:railDepth,steps:1,bevelEnabled:true,bevelSegments:3,
      bevelSize:L*.003,bevelThickness:L*.002,curveSegments:7
     });
     railGeometry.translate(0,0,-railDepth/2);
     const rail=mesh(g,railGeometry,edge,side*L*.112,L*.073,L*.125);
     rail.name='claw-metacarpal-rail';
    }
    // A shaped heel plate closes the visual gap between wrist lames and palm.
    const heelShape=new THREE.Shape();
    heelShape.moveTo(-L*.105,-L*.026);
    heelShape.quadraticCurveTo(-L*.118,L*.006,-L*.085,L*.032);
    heelShape.quadraticCurveTo(0,L*.052,L*.085,L*.032);
    heelShape.quadraticCurveTo(L*.118,L*.006,L*.105,-L*.026);
    heelShape.quadraticCurveTo(0,-L*.050,-L*.105,-L*.026);
    heelShape.closePath();
    const heelDepth=L*.018;
    const heelGeometry=new THREE.ExtrudeGeometry(heelShape,{
     depth:heelDepth,steps:1,bevelEnabled:true,bevelSegments:3,
     bevelSize:L*.003,bevelThickness:L*.002,curveSegments:7
    });
    heelGeometry.translate(0,0,-heelDepth/2);
    const heel=mesh(g,heelGeometry,brass,0,-L*.012,L*.128);
    heel.name='claw-palm-heel-plate';
    // Sculpted dorsal shield overlaps the palm shell; its tapered lower
    // point visually directs the eye into the three talon roots.
    const backhandShape=new THREE.Shape();
    backhandShape.moveTo(-L*.145,L*.115);
    backhandShape.quadraticCurveTo(-L*.155,L*.165,-L*.095,L*.205);
    backhandShape.quadraticCurveTo(0,L*.235,L*.095,L*.205);
    backhandShape.quadraticCurveTo(L*.155,L*.165,L*.145,L*.115);
    backhandShape.lineTo(L*.105,-L*.025);
    backhandShape.quadraticCurveTo(0,-L*.105,-L*.105,-L*.025);
    backhandShape.closePath();
    const backhandDepth=L*.045;
    const backhandGeometry=new THREE.ExtrudeGeometry(backhandShape,{
     depth:backhandDepth,steps:1,bevelEnabled:true,bevelSegments:3,
     bevelSize:L*.009,bevelThickness:L*.007,curveSegments:7
    });
    backhandGeometry.translate(0,0,-backhandDepth/2);
    const backhand=mesh(g,backhandGeometry,edge,0,L*.075,L*.145);
    backhand.name='claw-backhand-shield';
    // Smaller inset creates a second forged layer and a clean material break.
    const insetShape=new THREE.Shape();
    insetShape.moveTo(-L*.091,L*.112);
    insetShape.quadraticCurveTo(-L*.101,L*.153,-L*.060,L*.177);
    insetShape.quadraticCurveTo(0,L*.198,L*.060,L*.177);
    insetShape.quadraticCurveTo(L*.101,L*.153,L*.091,L*.112);
    insetShape.lineTo(L*.066,L*.005);
    insetShape.quadraticCurveTo(0,-L*.055,-L*.066,L*.005);
    insetShape.closePath();
    const insetDepth=L*.014;
    const insetGeometry=new THREE.ExtrudeGeometry(insetShape,{
     depth:insetDepth,steps:1,bevelEnabled:true,bevelSegments:2,
     bevelSize:L*.004,bevelThickness:L*.003,curveSegments:6
    });
    insetGeometry.translate(0,0,-insetDepth/2);
    const inset=mesh(g,insetGeometry,metal,0,L*.075,L*.174);
    inset.name='claw-backhand-inset';
    // A narrow raised spine terminates the layered plate before the talons.
    const spineShape=new THREE.Shape();
    spineShape.moveTo(-L*.009,-L*.015);
    spineShape.quadraticCurveTo(-L*.012,L*.075,0,L*.185);
    spineShape.quadraticCurveTo(L*.012,L*.075,L*.009,-L*.015);
    spineShape.closePath();
    const spineDepth=L*.012;
    const spineGeometry=new THREE.ExtrudeGeometry(spineShape,{
     depth:spineDepth,steps:1,bevelEnabled:true,bevelSegments:2,
     bevelSize:L*.002,bevelThickness:L*.002,curveSegments:5
    });
    spineGeometry.translate(0,0,-spineDepth/2);
    const spine=mesh(g,spineGeometry,accent,0,L*.075,L*.190);
    spine.name='claw-backhand-spine';
    for(const x of [-.12,-.04,.04,.12]){
     // Separate swept knuckle scales give the claw gauntlet a plated,
     // articulated backhand instead of a row of plain box bars.
     const scaleShape=new THREE.Shape();
     scaleShape.moveTo(-L*.024,-L*.043);
     scaleShape.quadraticCurveTo(-L*.030,-L*.052,-L*.014,-L*.052);
     scaleShape.lineTo(L*.014,-L*.052);
     scaleShape.quadraticCurveTo(L*.030,-L*.052,L*.024,-L*.043);
     scaleShape.lineTo(L*.020,L*.034);
     scaleShape.quadraticCurveTo(0,L*.050,-L*.020,L*.034);
     scaleShape.closePath();
     const scaleDepth=L*.042;
     const scaleGeometry=new THREE.ExtrudeGeometry(scaleShape,{
      depth:scaleDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.006,bevelThickness:L*.005,curveSegments:5
     });
     scaleGeometry.translate(0,0,-scaleDepth/2);
     const scale=mesh(g,scaleGeometry,edge,x,L*.085,L*.13);
     scale.name='claw-knuckle-scale';
     rivet(g,x,L*.11,L*.17,L*.018,brass);
    }
    for(let k=-1;k<=1;k++){
     const talonHeight=L*(k===0?.43:.36);
     sweptTalon(g,k*L*.095,L*.16,L*.04,L*.075,talonHeight,L*.05,edge,k*L*.018);
     sweptTalonInlay(g,k*L*.095,L*.19,L*.068,L*.018,talonHeight*.78,L*.012,metal,k*L*.018);
     // Tapered socket sleeves give each talon a forged root instead of
     // relying on a thin ring alone. The collar axis follows the blade.
     const socket=mesh(g,new THREE.CylinderGeometry(
      L*.026,L*.043,L*.052,9,1,false
     ),brass,k*L*.095,L*.177,L*.073);
     socket.name='claw-talon-root-socket';
     const ferrule=mesh(g,new THREE.TorusGeometry(L*.036,L*.008,6,12),
      edge,k*L*.095,L*.153,L*.073);
     ferrule.name='claw-talon-ferrule';
     // A short swept shoulder scale overlaps the socket and backhand,
     // hiding the blade insertion seam while preserving each claw's outline.
     const rootShape=new THREE.Shape();
     rootShape.moveTo(-L*.030,-L*.020);
     rootShape.quadraticCurveTo(-L*.034,L*.002,-L*.022,L*.026);
     rootShape.lineTo(L*.022,L*.026);
     rootShape.quadraticCurveTo(L*.034,L*.002,L*.030,-L*.020);
     rootShape.quadraticCurveTo(0,-L*.032,-L*.030,-L*.020);
     rootShape.closePath();
     const rootDepth=L*.018;
     const rootGeometry=new THREE.ExtrudeGeometry(rootShape,{
      depth:rootDepth,steps:1,bevelEnabled:true,bevelSegments:2,
      bevelSize:L*.003,bevelThickness:L*.002,curveSegments:5
     });
     rootGeometry.translate(0,0,-rootDepth/2);
     const rootScale=mesh(g,rootGeometry,metal,k*L*.095,L*.155,L*.105);
     rootScale.name='claw-talon-root-scale';
    }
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
  return Object.freeze({weaponId,root,dispose,updateIdentity,diagnostics:()=>{const weaponGroups=generated.filter(g=>g.name.startsWith('reforged-'));return {weaponId,bodyHeight:height,sourceHeight,scale:height/sourceHeight,sourceSockets:['handslot.l','handslot.r'],authoredWeaponMeshes,weaponDetailPieces,sweptTalonPieces,weaponMeshes:weaponGroups.reduce((n,g)=>n+g.children.length,0),packedBatches,fittedArmor,weaponGeometryBytes:weaponGroups.reduce((n,g)=>n+g.children.reduce((bytes,m)=>bytes+m.geometry&&geometryBytes(m.geometry)||0,0),0),materialProfiles:{...materialProfiles},identity,stockPropsHidden:props.every(p=>!root.getObjectByName(p).visible),disposed};}});
 }catch(e){dispose();throw e;}
}
