// Shared low-cost species ornaments. One merged static shell per species, posed
// with the same body-local center and scale as the torso. D owns attachment and pool.
import {sculptPoint,anatomyProfile} from '../anatomy.mjs';
const parts=Object.freeze({
 swarm:[[-.6,.05,-.8,3,4,7],[.6,.05,-.8,3,4,7]],
 armored:[[-.64,.25,-.65,5,3,7],[.64,.25,-.65,5,3,7],[0,.72,-.7,7,3,6]],
 toxic:[[-.6,.4,-.55,5,6,5],[.5,.6,-.6,6,7,6],[0,-.2,-1,5,6,5]],
 support:[[-.65,.6,-.4,3,7,4],[.65,.6,-.4,3,7,4]],
 professor:[[-.32,.86,-.4,3,5,3],[.32,.86,-.4,3,5,3],[0,.5,-1,5,4,4]]
});
export const ORNAMENT_KINDS=Object.freeze(Object.keys(parts));
export function ornamentLayout(kind,coreScale=anatomyProfile(kind).core,center=[0,24,0],cue={}){
 const tier=Number.isInteger(cue.tier)?Math.max(1,Math.min(3,cue.tier)):1,crest=Number.isFinite(cue.crestScale)?Math.max(1,Math.min(1.75,cue.crestScale)):1;
 return (parts[kind]??[]).map(([x,y,z,sx,sy,sz],i)=>{
  const len=Math.hypot(x,y,z),d=[x/len,y/len,z/len],surface=sculptPoint(...d,kind);
  // Embed the ellipsoid center slightly into the body, rather than float outside.
  return {id:kind+'-'+i,center:surface.map((v,j)=>center[j]+v*coreScale[j]-.65*d[j]),scale:[sx,sy*(kind==='professor'?crest:1),sz],tier};
 });
}
export function createOrnamentBank(unit,mergeGeometries){
 const cache=new Map();let disposed=false;
 return {get(kind){
  if(disposed)throw Error('Ornament bank disposed');
  if(!parts[kind])return null;
  if(!cache.has(kind)){
   const list=[];try{
    for(const p of ornamentLayout(kind)){const g=unit.clone();list.push(g);g.scale(...p.scale);g.translate(p.center[0],p.center[1]-24,p.center[2]);}
    const merged=mergeGeometries(list);if(!merged)throw Error('Ornament merge failed');merged.computeBoundingSphere();cache.set(kind,merged);
   }finally{for(const g of list)g.dispose();}
  }
  return cache.get(kind);
 },get size(){return cache.size;},dispose(){if(disposed)return;disposed=true;for(const g of cache.values())g.dispose();cache.clear();}};
}
