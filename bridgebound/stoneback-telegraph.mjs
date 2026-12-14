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
 const material=new THREE.MeshBasicMaterial({color:0xe59a55,transparent:true,opacity:reduced?.32:.38,depthWrite:false,side:THREE.DoubleSide});
 // The clipped sector is planar, so the two faces of a transparent pass never overlap.
 material.forceSinglePass=true;
 const active=new Map();let spare=null,disposed=false,rows=[];
 function release(mesh){mesh.removeFromParent();mesh.geometry.dispose();}
 function reset(){for(const entry of active.values())release(entry.mesh);active.clear();if(spare){release(spare);spare=null;}root.visible=false;rows=[];}
 function takeMesh(){
  if(spare){const mesh=spare;spare=null;return mesh;}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(54*9),3).setUsage(THREE.DynamicDrawUsage));
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;return mesh;
 }
 function updateSector(entry,w,bounds){
  const old=entry.sector,clip=entry.bounds;
  // Windup countdown changes each tick. Only changed geometry needs clipping or an upload.
  if(old&&old.x===w.x&&old.z===w.z&&old.heading===w.heading&&old.reach===w.reach&&old.halfAngle===w.halfAngle&&
   clip.minX===bounds.minX&&clip.maxX===bounds.maxX&&clip.minZ===bounds.minZ&&clip.maxZ===bounds.maxZ)return;
  const points=warningPolygon(w,bounds),mesh=entry.mesh,attr=mesh.geometry.attributes.position;let n=0;
  if(points.length>=3){
   const first=points[0];
   for(let i=1;i+1<points.length;i++){
    const a=points[i],b=points[i+1];
    attr.setXYZ(n++,first[0],.12,first[1]);attr.setXYZ(n++,a[0],.12,a[1]);attr.setXYZ(n++,b[0],.12,b[1]);
   }
  }
  mesh.geometry.setDrawRange(0,n);mesh.visible=n>0;
  if(n>0){attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true;}
  entry.sector=w;entry.bounds={minX:bounds.minX,maxX:bounds.maxX,minZ:bounds.minZ,maxZ:bounds.maxZ};
 }
 function update(s){
  if(disposed)throw Error('Warning disposed');
  rows=stonebackWarnings(s);
  for(const [id,{mesh}] of active)if(!rows.some(w=>w.actorId===id)){
   active.delete(id);
   if(!spare&&s?.status==='running'){mesh.removeFromParent();spare=mesh;}
   else release(mesh);
  }
  if(s?.status!=='running'&&spare){release(spare);spare=null;}
  for(const w of rows){
   let entry=active.get(w.actorId);
   if(!entry){const mesh=takeMesh();entry={mesh,sector:null,bounds:null};active.set(w.actorId,entry);root.add(mesh);}
   updateSector(entry,w,s.bounds??BRIDGEBOUND_V1.bounds);
  }
  root.visible=rows.length>0;
 }
 function dispose(){if(disposed)return;disposed=true;reset();root.removeFromParent();material.dispose();}
 return {update,reset,dispose,diagnostics:()=>({rows:rows.map(w=>({...w})),meshes:active.size})};
}
