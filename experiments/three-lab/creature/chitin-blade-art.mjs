// Original chitin crescent, local X tangent, Y up, Z radial.
// Entire blade is contained within its caller's contact radius; no mesh hit test.
// All snapshot position, rotation, count, timing and damage belong to gameplay.
export function chitinBladePoint(x,y,z){
 const taper=.65+.35*(1-x*x),curve=.23*(x*x-.35);
 return [.88*x,.16*y*taper,.32*z*taper+curve];
}
export function chitinBladeTint(x,y,z){
 const ridge=Math.pow(Math.max(0,1-Math.abs(z)*2),3),edge=Math.abs(x)**3;
 const groove=.5+.5*Math.cos(22*x+5*z);
 const shade=.77+.18*ridge+.04*edge-.045*groove*(1-ridge);
 return [shade,shade*.98,shade*.91];
}
// One bank per renderer/preview. Consumers borrow geometry/material only.
// Optional existing PBR bank outlives this bank; it is never disposed here.
export function createChitinBladeArt(THREE,skinTextures=null){
 const geometry=new THREE.SphereGeometry(1,24,12);let material=null,disposed=false;
 try{
  const p=geometry.attributes.position,colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);colors.set(chitinBladeTint(x,y,z),i*3);p.setXYZ(i,...chitinBladePoint(x,y,z));}
  p.needsUpdate=true;geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();
  material=new THREE.MeshStandardMaterial({color:0xe4e2bd,vertexColors:true,roughness:.49,metalness:0,...(skinTextures?{...skinTextures.materialParams(),normalScale:new THREE.Vector2(.42,.42)}:{})});
  return Object.freeze({geometry,material,dispose(){if(disposed)return;disposed=true;material.dispose();geometry.dispose();}});
 }catch(e){material?.dispose();geometry.dispose();throw e;}
}
// Preview reference only: use the exact A7.3 published trial dimensions.
// Runtime must NEVER call this; it consumes real chitinBladeSnapshots instead.
export function chitinReviewRows(rank,time,reduced=false){
 if(!Number.isInteger(rank)||rank<1||rank>5||!Number.isFinite(time)||time<0)return [];
 const count=2+Math.floor((rank-1)/2),radius=106+3*(rank-1),phase=reduced?0:(time%2)*Math.PI;
 return Array.from({length:count},(_,i)=>{const angle=phase+i*2*Math.PI/count;return {id:i+1,angle,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,radius,contactRadius:27};});
}
export function chitinBladeTransform(row){
 if(!row||![row.angle,row.x,row.y,row.contactRadius].every(Number.isFinite)||row.contactRadius<=0)throw new RangeError('Invalid blade art snapshot');
 // Local X lies along the tangent of the actual orbit. Fixed visual height,
 // not a hitbox change; use contactRadius as a conservative scale envelope.
 return {position:[row.x,9,row.y],yaw:-row.angle-Math.PI/2,scale:row.contactRadius};
}

// G13: three visual shell stages. Rank is authoritative; no inferred tier
// from blade count, radius or contact receipts. Unknown ranks fail closed.
export function chitinArtTier(rank){
 return Number.isInteger(rank)&&rank>=1&&rank<=5?(rank>=5?5:rank>=3?3:1):0;
}
// Tangential crescent -> ribbed shell -> swept serrated shell. All three
// remain inside the original unit contact envelope, with identical topology.
export function heroChitinPoint(x,y,z,rank){
 const tier=chitinArtTier(rank);
 if(!tier)return chitinBladePoint(x,y,z);
 const u=Math.abs(x),mid=1-x*x,thickness=.58+.42*mid;
 const edge=.5+.5*Math.cos(6*Math.PI*x);
 const rib=Math.exp(-((z/.42)**2));
 const span=tier===1?.87:tier===3?.89:.91;
 const curve=(tier===1?.24:tier===3?.33:.40)*(x*x-.34);
 const radial=(tier===1?.25:tier===3?.34:.31)*z*thickness;
 const serration=tier===5?.055*edge*mid*Math.max(0,z):0;
 const lift=tier===1?.12:tier===3?.18:.16;
 return [span*x, y*thickness*(lift+(tier===3?.07:tier===5?.045:0)*rib),radial+curve+serration];
}
export function heroChitinTint(x,y,z,rank){
 const tier=chitinArtTier(rank);
 if(!tier)return chitinBladeTint(x,y,z);
 const edge=Math.abs(x)**3,spine=Math.exp(-((z/.27)**2)),groove=(.5+.5*Math.cos(18*x+6*z))**3;
 const shell=tier===1?.68:tier===3?.61:.55;
 const v=Math.min(1,shell+.24*spine+.22*edge-.07*groove*(1-spine));
 // Warm mineral edge and deeper layered keratin, readable without maps.
 return [v,v*(.91+.07*edge),v*(.76+.15*edge)];
}
// Consume only the B-owned accepted surface cue; never change the transform,
// orbit, hit radius or count. A malformed/mismatched cue is neutral.
export function chitinSurfaceStep(rank,cue,{reduced=false,quiet=false}={}){
 if(reduced||quiet||!chitinArtTier(rank)||cue?.rank!==rank||
    !Number.isFinite(cue.surface)||cue.surface<0||cue.surface>1||
    !Array.isArray(cue.scale)||cue.scale.length!==3||cue.scale.some(v=>v!==1))return 0;
 return Math.round(cue.surface*4);
}
// Three immutable geometry variants and at most 15 shared materials. No
// per-frame allocation after warmup. Optional shared textures are borrowed.
export function createHeroChitinBank(THREE,skinTextures=null){
 const geometry=new Map(),materials=new Map();let disposed=false;
 const maps=skinTextures?.materialParams()??{};
 function get(rank,cue,options){
  if(disposed)throw Error('Hero chitin bank disposed');
  const tier=chitinArtTier(rank);
  if(!tier)throw RangeError('Invalid installed Chitin rank');
  if(!geometry.has(tier)){
   const g=new THREE.SphereGeometry(1,40,20);
   try{
    const p=g.attributes.position,colors=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
     colors.set(heroChitinTint(x,y,z,tier),i*3);p.setXYZ(i,...heroChitinPoint(x,y,z,tier));
    }
    p.needsUpdate=true;g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();geometry.set(tier,g);
   }catch(e){g.dispose();throw e;}
  }
  const step=chitinSurfaceStep(rank,cue,options),key=tier+':'+step;
  if(!materials.has(key)){
   const roughness=tier===1?.58:tier===3?.46:.37;
   const normal=tier===1?[.34,.23]:tier===3?[.56,.34]:[.69,.41];
   const m=new THREE.MeshStandardMaterial({color:0xe4d9b5,vertexColors:true,roughness,metalness:0,...maps,
    ...(skinTextures?{normalScale:new THREE.Vector2(...normal)}:{}),
    emissive:0xe8b76c,emissiveIntensity:step*.035});
   materials.set(key,Object.freeze({geometry:geometry.get(tier),material:m,tier,step}));
  }
  return materials.get(key);
 }
 return Object.freeze({get,get geometryCount(){return geometry.size;},get materialCount(){return materials.size;},
  dispose(){if(disposed)return;disposed=true;for(const g of geometry.values())g.dispose();for(const a of materials.values())a.material.dispose();geometry.clear();materials.clear();}});
}
