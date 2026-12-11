// Shared low-cost species ornaments. One merged static shell per species, posed
// with the same body-local center and scale as the torso. D owns attachment and pool.
import {sculptPoint,minimalEnemyPoint,anatomyProfile} from '../anatomy.mjs';
const parts=Object.freeze({
 swarm:[[-.6,.05,-.8,3,4,7],[.6,.05,-.8,3,4,7]],
 armored:[[-.64,.25,-.65,5,3,7],[.64,.25,-.65,5,3,7],[0,.72,-.7,7,3,6]],
 toxic:[[-.6,.4,-.55,5,6,5],[.5,.6,-.6,6,7,6],[0,-.2,-1,5,6,5]],
 support:[[-.65,.6,-.4,3,7,4],[.65,.6,-.4,3,7,4]],
 professor:[[-.32,.86,-.4,3,5,3],[.32,.86,-.4,3,5,3],[0,.5,-1,5,4,4]]
});
export const ORNAMENT_KINDS=Object.freeze(Object.keys(parts));
export function ornamentLayout(kind,coreScale=anatomyProfile(kind).core,center=[0,24,0],cue={}, {enemyMinimal=false}={}){
 const tier=Number.isInteger(cue.tier)?Math.max(1,Math.min(3,cue.tier)):1,crest=Number.isFinite(cue.crestScale)?Math.max(1,Math.min(1.75,cue.crestScale)):1;
 return (Object.hasOwn(parts,kind)?parts[kind]:[]).map(([x,y,z,sx,sy,sz],i)=>{
  const len=Math.hypot(x,y,z),d=[x/len,y/len,z/len],surface=(enemyMinimal===true?minimalEnemyPoint:sculptPoint)(...d,kind);
  // Embed the ellipsoid center slightly into the body, rather than float outside.
  return {id:kind+'-'+i,center:surface.map((v,j)=>center[j]+v*coreScale[j]-.65*d[j]),scale:[sx,sy*(kind==='professor'?crest:1),sz],tier};
 });
}
// Shape existing ornament ellipsoids, not their attachment centers/scales.
// All output stays inside the original unit sphere. +Y is the long axis.
export function ornamentPoint(kind,x,y,z){
 const belt=Math.max(0,1-y*y),a=Math.atan2(z,x);
 let f=1;
 switch(kind){
  case 'swarm':f=1-.15*belt*(.5+.5*Math.cos(3*a+6*y))**2;break;
  case 'armored':f=1-.17*belt*(.5+.5*Math.cos(4*a))**3;break;
  case 'toxic':f=1-.20*belt*(.5+.5*Math.cos(3*a+2*y));break;
  case 'support':f=1-.16*(1-y)*.5-.06*belt*(.5+.5*Math.cos(2*a));break;
 }
 return [x*f,y*f,z*f];
}
export function sculptOrnamentGeometry(geometry,kind){
 const p=geometry.attributes.position;
 for(let i=0;i<p.count;i++)p.setXYZ(i,...ornamentPoint(kind,p.getX(i),p.getY(i),p.getZ(i)));
 p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}
export function createOrnamentBank(unit,mergeGeometries,{enemyMinimal=false}={}){
 const cache=new Map();let disposed=false;
 return {get(kind){
  if(disposed)throw Error('Ornament bank disposed');
  if(!Object.hasOwn(parts,kind))return null;
  if(!cache.has(kind)){
   const list=[];try{
    for(const p of ornamentLayout(kind,undefined,undefined,undefined,{enemyMinimal})){const g=unit.clone();list.push(g);sculptOrnamentGeometry(g,kind);g.scale(...p.scale);g.translate(p.center[0],p.center[1]-24,p.center[2]);}
    const merged=mergeGeometries(list);if(!merged)throw Error('Ornament merge failed');merged.computeBoundingSphere();cache.set(kind,merged);
   }finally{for(const g of list)g.dispose();}
  }
  return cache.get(kind);
 },get size(){return cache.size;},dispose(){if(disposed)return;disposed=true;for(const g of cache.values())g.dispose();cache.clear();}};
}
