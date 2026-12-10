// The art bank owns shared geometry; actor/pool and renderer cleanup must not dispose it.
export function createCreatureArtHost({params,g08,THREE,faceFactory,spineSampler}){
 const requested=g08&&params.get('practice')==='1'&&params.get('creatureArt')==='1'&&params.get('benchmark')!=='1';
 const bank=requested&&typeof faceFactory==='function'?faceFactory(THREE):null;
 const owned=new Set();let disposed=false,spineSamples=0;
 const sampleSpine=requested&&typeof spineSampler==='function'?function(neutral,response,reduced){
  const posed=spineSampler(neutral,response,reduced);
  // Diagnostic only: C still validates returned slot identity, roots and bounds.
  if(!reduced&&Array.isArray(posed)&&posed.length===neutral.length&&posed.some((v,i)=>v.length!==neutral[i].length||v.radius!==neutral[i].radius))spineSamples++;
  return posed;
 }:undefined;
 return {faceEnabled:!!bank,spineEnabled:!!sampleSpine,sampleSpine,
  geometry(kind,part,fallback){if(disposed||!bank)return fallback;const g=bank.get(kind,part);owned.add(g);return g;},
  owns:g=>owned.has(g),
  snapshot:()=>({faceGeometries:owned.size,spineSamples}),
  reset(){spineSamples=0;},
  dispose(){if(disposed)return;disposed=true;try{bank?.dispose();}finally{owned.clear();}}
 };
}
// Only a captured live actor has reliable species identity; the receipt's
// coarse fallback rig cannot establish boss/role-specific collapse.
export function corpsePresentation(g08,liveActor){
 return g08&&liveActor&&typeof liveActor.visualKind==='string'&&Number.isFinite(liveActor.root?.rotation?.y)?Object.freeze({visualKind:liveActor.visualKind,heading:liveActor.root.rotation.y}):undefined;
}
