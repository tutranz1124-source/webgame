// C30: optional low-detail enemy limb geometry from host-owned solved anchors.
// Root-local coordinates, 4 legs and 2 arms, each with root/joint/end.
// Never infer movement, attack, contact, reaction or death; invalid input
// returns false and the host must retain its full legacy rig.
const SIDES=6, SEGMENTS=12, VERTICES=SEGMENTS*SIDES*2, MAX_COORD=128;
const validPoint=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=MAX_COORD);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):null;};
export const FOCUSED_ENEMY_LIMB_VERTEX_COUNT=VERTICES;
export const FOCUSED_ENEMY_LIMB_TRIANGLE_COUNT=SEGMENTS*SIDES*2;
export function focusedEnemyLimbIndices(){
 const indices=new Uint16Array(FOCUSED_ENEMY_LIMB_TRIANGLE_COUNT*3);let i=0;
 for(let seg=0;seg<SEGMENTS;seg++){const base=seg*SIDES*2;
  for(let j=0;j<SIDES;j++){const k=(j+1)%SIDES,a=base+j,b=base+k,c=a+SIDES,d=b+SIDES;indices.set([a,b,c,b,d,c],i);i+=6;}
 }
 return indices;
}
// Scratch buffer belongs to one actor. Validate every segment before writing.
export function writeFocusedEnemyLimbs(anchors,out){
 if(!(out instanceof Float32Array)||out.length!==VERTICES*3||!Array.isArray(anchors?.legs)||anchors.legs.length!==4||!Array.isArray(anchors?.arms)||anchors.arms.length!==2)return false;
 const rows=[...anchors.legs,...anchors.arms],segments=[];
 for(let i=0;i<rows.length;i++){
  const row=rows[i],leg=i<4;
  if(!Array.isArray(row)||row.length!==3||!row.every(validPoint)||(leg&&row.some(p=>p[1]<0)))return false;
  for(let j=0;j<2;j++){
   const a=row[j],b=row[j+1],diff=b.map((v,k)=>v-a[k]),len=Math.hypot(...diff);
   if(len<.05||len>64)return false;
   const axis=unit(diff),ref=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0],u=unit(cross(axis,ref)),v=cross(axis,u);
   const radius=leg?[1.75,1.35,.65]:[2.1,1.65,1.15];
   segments.push({a,b,u,v,r0:radius[j],r1:radius[j+1],leg});
  }
 }
 let n=0;
 for(const {a,b,u,v,r0,r1,leg} of segments){
  for(const [center,radius] of [[a,r0],[b,r1]])for(let j=0;j<SIDES;j++){
   const angle=j*Math.PI*2/SIDES,c=Math.cos(angle)*radius,s=Math.sin(angle)*radius;
   for(let k=0;k<3;k++){const q=center[k]+u[k]*c+v[k]*s;out[n++]=leg&&k===1?Math.max(0,q):q;}
  }
 }
 return true;
}
// One actor-owned geometry, one borrowed renderer-owned material. Open tubes
// overlap at joints; not a watertight mesh. No per-frame resource creation.
export function createFocusedEnemyLimbVisual({THREE,material}){
 if(!THREE||!material)throw RangeError('Expected borrowed limb material');
 const geometry=new THREE.BufferGeometry(),positions=new Float32Array(VERTICES*3);
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setIndex(new THREE.BufferAttribute(focusedEnemyLimbIndices(),1));
 const mesh=new THREE.Mesh(geometry,material);mesh.name='focused-enemy-limbs';mesh.visible=false;let disposed=false;
 return {mesh,update(anchors,{enabled=false}={}){
  if(disposed)throw Error('Focused enemy limbs disposed');
  mesh.visible=false;
  if(enabled!==true||!writeFocusedEnemyLimbs(anchors,positions))return {mode:'legacy'};
  geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();geometry.computeBoundingBox();
  mesh.visible=true;return {mode:'articulated',vertices:VERTICES,triangles:FOCUSED_ENEMY_LIMB_TRIANGLE_COUNT};
 },reset(){mesh.visible=false;},dispose(){if(disposed)return;disposed=true;mesh.visible=false;mesh.removeFromParent();geometry.dispose();}};
}
