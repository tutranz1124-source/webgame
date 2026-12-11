import {tagMutationArtPart} from './mutation-art-identity.mjs';
// Original model primitives, not installed weapon IDs or gameplay hit geometry.
// Body-local coordinates, +Y up, +Z face. Caller owns clock and accepted pose.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const unit=v=>{const n=Math.hypot(...v);if(!(n>1e-8))throw new RangeError('Degenerate direction');return v.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const rankOf=r=>Number.isInteger(r)?clamp(r,1,5):1;
export function surfaceFrame(sculpt,direction,scale,center){
 if(typeof sculpt!=='function'||!vec(direction)||!vec(scale)||scale.some(v=>v<=0)||!vec(center))throw new RangeError('Invalid art surface');
 const d=unit(direction),u=unit(cross(Math.abs(d[1])>.9?[1,0,0]:[0,1,0],d)),v=cross(d,u),h=.0001;
 const point=q=>{const p=sculpt(...unit(q),'player');if(!vec(p))throw new RangeError('Invalid sculpt');return p.map((x,i)=>center[i]+x*scale[i]);};
 const sample=(a,k)=>point(d.map((x,i)=>x+a[i]*k));
 const p=point(d),du=sub(sample(u,h),sample(u,-h)),dv=sub(sample(v,h),sample(v,-h));
 let normal=unit(cross(du,dv));if(dot(normal,d)<0)normal=normal.map(x=>-x);
 return {point:p,normal,root:p.map((x,i)=>x-normal[i]*.65)};
}
// Non-colliding dorsal spines, no forward face obscuration. Fixed max 9.
export function spineArtLayout({rank=1,sculpt,scale,center=[0,24,0],specialization}){
 const r=rankOf(rank),count=r>=5?9:r>=3?5:3,out=[];
 for(let i=0;i<count;i++){
  const spread=specialization==='dense-spikes'?.76:specialization==='expanding-spikes'?1.28:1;
  const u=i/(count-1),angle=(-1.02+2.04*u)*spread;
  const frame=surfaceFrame(sculpt,[Math.sin(angle),.44+(.23*Math.sin(Math.PI*u)),-Math.cos(angle)],scale,center);
  const length=4+.8*r+2*Math.sin(Math.PI*u);
  out.push({id:'spine-'+i,root:frame.root,axis:frame.normal,length:length*(specialization==='dense-spikes'?1.16:specialization==='expanding-spikes'?.88:1),radius:(1.15+.18*r)*(specialization==='dense-spikes'?1.32:specialization==='expanding-spikes'?.8:1)});
 }
 return out;
}
// Preview-only neutral curl. Production callers must supply accepted body-local
// anchors instead; this function does not approximate attack range or hits.
export function tendrilArtAnchors({rank=1,sculpt,scale,center=[0,24,0],side=1,specialization}){
 const r=rankOf(rank),s=side<0?-1:1,frame=surfaceFrame(sculpt,[s,.18,-.22],scale,center),reach=(8+2*r)*(specialization==='long-tendril'?1.24:specialization==='forked-tendril'?.92:1);
 const a=frame.root,n=frame.normal;
 return [a,...[[.25,1,0],[.55,-1,-1],[.85,-3,1],[1,-1,4]].map(([k,y,z])=>a.map((v,i)=>v+n[i]*reach*k+(i===1?y:i===2?z:0)))];
}
// One mesh for continuous tendril skin; one bounded instanced draw for all spines.
// Inject existing organic-limb factory; never owns or disposes caller materials.
export function createAppendageArtRig({THREE,parent,skinMaterial,boneMaterial,createLimb,form}){
 if(form!=='tendril'&&form!=='spines')throw new RangeError('Unknown appendage art');
 let disposed=false,limb=null,fork=null,geo=null,mesh=null,transform=null,up=null,axis=null;
 const previous=form==='spines'?new Float64Array(9*8):null;let previousCount=-1;
 try{
  if(form==='tendril'){limb=createLimb(parent,skinMaterial,5);tagMutationArtPart(limb.mesh,'appendage','tendril','main');}
  else{geo=new THREE.ConeGeometry(1,1,8);mesh=new THREE.InstancedMesh(geo,boneMaterial,9);mesh.count=0;mesh.visible=false;tagMutationArtPart(mesh,'appendage','bone','instances');parent.add(mesh);transform=new THREE.Object3D();up=new THREE.Vector3(0,1,0);axis=new THREE.Vector3();}
 }catch(e){limb?.dispose();if(mesh){parent.remove(mesh);mesh.dispose();}geo?.dispose();throw e;}
 return {update({anchors,forkAnchors,spines,rank=1,reduced=false}={}){
  if(disposed)throw new Error('Appendage art disposed');
  if(limb){if(!Array.isArray(anchors)||anchors.length!==5||!anchors.every(vec))throw new RangeError('Expected five body-local anchors');if(forkAnchors!=null&&(!Array.isArray(forkAnchors)||forkAnchors.length!==5||!forkAnchors.every(vec)))throw new RangeError('Invalid decorative fork');limb.update(anchors,{type:'arm',kind:'player',profile:'tendril',radiusScale:.75+.13*rankOf(rank),reduced});if(forkAnchors){if(!fork){fork=createLimb(parent,skinMaterial,5);tagMutationArtPart(fork.mesh,'appendage','tendril','fork');}fork.update(forkAnchors,{type:'arm',kind:'player',profile:'tendril',radiusScale:.36+.07*rankOf(rank),reduced});}else if(fork)fork.mesh.visible=false;return;}
  if(!Array.isArray(spines)||spines.length>9||spines.some(p=>!p||!vec(p.root)||!vec(p.axis)||Math.abs(Math.hypot(...p.axis)-1)>1e-5||!Number.isFinite(p.length)||p.length<=0||!Number.isFinite(p.radius)||p.radius<=0))throw new RangeError('Invalid spine art');
  let same=previousCount===spines.length;
  for(let i=0;same&&i<spines.length;i++){const p=spines[i],k=i*8;for(let j=0;j<3;j++)if(!Object.is(previous[k+j],p.root[j])||!Object.is(previous[k+3+j],p.axis[j])){same=false;break;}if(!Object.is(previous[k+6],p.length)||!Object.is(previous[k+7],p.radius))same=false;}
  if(same){mesh.count=spines.length;mesh.visible=spines.length>0;return;}
  previousCount=-1;
  for(let i=0;i<spines.length;i++){const p=spines[i];transform.position.set(...p.root.map((v,j)=>v+p.axis[j]*p.length/2));transform.quaternion.setFromUnitVectors(up,axis.set(...p.axis));transform.scale.set(p.radius,p.length,p.radius);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);}
  mesh.count=spines.length;mesh.visible=spines.length>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.visible)mesh.computeBoundingSphere();
  for(let i=0;i<spines.length;i++){const p=spines[i],k=i*8;for(let j=0;j<3;j++){previous[k+j]=p.root[j];previous[k+3+j]=p.axis[j];}previous[k+6]=p.length;previous[k+7]=p.radius;}
  previousCount=spines.length;
 },clear(){if(disposed)return;if(limb){limb.mesh.visible=false;if(fork)fork.mesh.visible=false;}else{mesh.count=0;mesh.visible=false;}},dispose(){if(disposed)return;disposed=true;if(limb){try{limb.dispose();}finally{fork?.dispose();}}else{parent.remove(mesh);mesh.dispose();geo.dispose();}}};
}
