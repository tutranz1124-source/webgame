// D read-only warning. A19 tests a center-to-center reach and locked heading cone.
import {BRIDGEBOUND_ELITE,BRIDGEBOUND_V1} from '../src/core/bridgebound.ts';
export function stonebackWarnings(s){
 if(s?.status!=='running')return [];
 return s.creatures.filter(a=>a.species==='stoneback'&&a.state==='active'&&a.targetable&&a.attack?.definitionId==='stonebackSlam'&&a.attack.phase==='windup').map(a=>{
  const t=a.attack,h=t.heading,remaining=t.contactTick-s.tick;
  if(!Number.isFinite(h.x)||!Number.isFinite(h.y)||Math.abs(Math.hypot(h.x,h.y)-1)>1e-6||remaining<=0)throw Error('Invalid Stoneback warning receipt');
  return {actorId:a.id,attackId:t.id,x:a.position.x,z:a.position.y,heading:Math.atan2(h.x,h.y),reach:BRIDGEBOUND_ELITE.reach,halfAngle:Math.acos(BRIDGEBOUND_V1.weapon.arcCos),remaining,contactTick:t.contactTick};
 });
}
// Inscribed sector approximation, clipped to the logical deck rectangle.
// This is a visual warning, not an alternate collision or damage solver.
export function warningPolygon(w,bounds=BRIDGEBOUND_V1.bounds){
 let p=[[w.x,w.z]];
 for(let i=0;i<=48;i++){const a=w.heading-w.halfAngle+2*w.halfAngle*i/48;p.push([w.x+Math.sin(a)*w.reach,w.z+Math.cos(a)*w.reach]);}
 for(const [axis,edge,sign] of [[0,bounds.minX,1],[0,bounds.maxX,-1],[1,bounds.minZ,1],[1,bounds.maxZ,-1]]){
  const next=[];for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],inside=x=>(x[axis]-edge)*sign>=0,ai=inside(a),bi=inside(b);
   if(ai)next.push(a);
   if(ai!==bi){const t=(edge-a[axis])/(b[axis]-a[axis]);next.push(a.map((v,k)=>k===axis?edge:v+(b[k]-v)*t));}
  }p=next;
 }
 return p;
}
export function createStonebackTelegraph(THREE,scene,{reduced=false}={}){
 const root=new THREE.Group();root.name='d-stoneback-warnings';root.visible=false;scene.add(root);
 const material=new THREE.MeshBasicMaterial({color:0xe59a55,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide});
 material.forceSinglePass=true; // Planar warning has no overlapping front/back faces.
 const pool=new Map();let disposed=false,rows=[];
 function reset(){for(const m of pool.values()){m.removeFromParent();m.geometry.dispose();}pool.clear();rows=[];root.visible=false;}
 function update(s){
  if(disposed)throw Error('Warning disposed');
  rows=stonebackWarnings(s);root.visible=rows.length>0;
  if(!rows.length&&!pool.size)return;
  const ids=new Set(rows.map(w=>w.actorId));
  for(const [id,m] of pool)if(!ids.has(id)){m.removeFromParent();m.geometry.dispose();pool.delete(id);}
  for(const w of rows){
   const bounds=s.bounds??BRIDGEBOUND_V1.bounds;let m=pool.get(w.actorId);
   if(!m){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(54*9),3));m=new THREE.Mesh(g,material);m.frustumCulled=false;root.add(m);pool.set(w.actorId,m);}
   // Remaining windup ticks change every step, but stationary warning geometry does not.
   // Include clipping bounds and every polygon input; never reuse a moved or turned warning.
   const shape=[w.x,w.z,w.heading,w.reach,w.halfAngle,bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ];
   if(m.userData.warningShape?.every((v,i)=>v===shape[i]))continue;
   const points=warningPolygon(w,bounds),attr=m.geometry.attributes.position;let n=0;
   for(let i=1;i+1<points.length;i++)for(const p of [points[0],points[i],points[i+1]])attr.setXYZ(n++,p[0],.12,p[1]);
   attr.needsUpdate=true;m.geometry.setDrawRange(0,n);
   m.visible=n>0;m.userData.warningShape=shape;
  }
  // Stable low-motion warning; never use wall time or visual state to trigger a hit.
  material.opacity=reduced?.32:.38;
 }
 function dispose(){if(disposed)return;disposed=true;reset();root.removeFromParent();material.dispose();}
 return {update,reset,dispose,diagnostics:()=>({rows:rows.map(w=>({...w})),meshes:pool.size})};
}
