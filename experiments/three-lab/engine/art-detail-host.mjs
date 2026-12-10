// Optional C geometry adapters. Keep existing live accent anchors, transforms,
// animation and mesh counts; bank ownership remains separate from actor pools.
const ROLES=Object.freeze(['swarm','armored','toxic','support']);
export function artDetailConfig(params,g08){
 const enabled=!!(g08&&params.get('practice')==='1'&&params.get('benchmark')!=='1');
 return {sculpted:enabled&&params.get('creatureArt')==='1',depth:enabled&&params.get('biomeDepth')==='layered'?'layered':'baseline'};
}
export function createArtDetailHost({enabled,unit,bossFactory,sculptOrnament}){
 const boss=enabled&&typeof bossFactory==='function'?bossFactory(unit):null;
 const sculpt=enabled&&typeof sculptOrnament==='function'?sculptOrnament:null;
 const bossOwned=new Set(),roleGeometries=new Map();let disposed=false;
 const partGeometry=boss?{get(part){if(disposed)throw Error('Art detail host disposed');const g=boss.get(part);bossOwned.add(g);return g;}}:undefined;
 return {partGeometry,roleEnabled:!!sculpt,
  ornament(kind){if(disposed||!sculpt||!ROLES.includes(kind))return unit;
   if(!roleGeometries.has(kind)){const g=unit.clone();try{sculpt(g,kind);roleGeometries.set(kind,g);}catch(error){g.dispose();throw error;}}
   return roleGeometries.get(kind);
  },
  owns:g=>bossOwned.has(g)||[...roleGeometries.values()].includes(g),
  snapshot:()=>({bossGeometries:bossOwned.size,ornamentGeometries:roleGeometries.size}),
  dispose(){if(disposed)return;disposed=true;const errors=[];for(const g of roleGeometries.values())try{g.dispose();}catch(error){errors.push(error);}roleGeometries.clear();try{boss?.dispose();}catch(error){errors.push(error);}bossOwned.clear();if(errors.length)throw new AggregateError(errors,'Art detail cleanup failed');}
 };
}
// Actual instance counts, not requested layout metadata.
export function biomeEvidence(arena){
 const batches=arena?.group?.children?.filter(o=>o.isInstancedMesh)??[];
 return {depth:arena?.layout?.depth==='layered'?'layered':'baseline',batches:batches.length,instances:batches.reduce((n,o)=>n+o.count,0)};
}
