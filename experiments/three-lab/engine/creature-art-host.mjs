// The art bank owns shared geometry; actor/pool and renderer cleanup must not dispose it.
export function createCreatureArtHost({params,g08,THREE,faceFactory,spineSampler}){
 const requested=g08&&params.get('practice')==='1'&&params.get('creatureArt')==='1'&&params.get('benchmark')!=='1';
 const bank=requested&&typeof faceFactory==='function'?faceFactory(THREE):null;
 // Explicit paired review only; ordinary and existing benchmark art routes stay unchanged.
 const heroParam=params.get('heroFace'),heroRequested=g08&&params.get('practice')==='1'&&(heroParam==='0'||heroParam==='1');
 const heroBank=heroRequested&&typeof faceFactory==='function'?faceFactory(THREE,{heroDetail:heroParam==='1'}):null;
 const heroOwned=new Set(),owned=new Set();let disposed=false,spineSamples=0;
 const sampleSpine=requested&&typeof spineSampler==='function'?function(neutral,response,reduced){
  const posed=spineSampler(neutral,response,reduced);
  // Diagnostic only: C still validates returned slot identity, roots and bounds.
  if(!reduced&&Array.isArray(posed)&&posed.length===neutral.length&&posed.some((v,i)=>v.length!==neutral[i].length||v.radius!==neutral[i].radius))spineSamples++;
  return posed;
 }:undefined;
 return {faceEnabled:!!bank,spineEnabled:!!sampleSpine,sampleSpine,
  geometry(kind,part,fallback){if(disposed)return fallback;if(kind==='player'&&heroBank){const g=heroBank.get(kind,part);heroOwned.add(g);owned.add(g);return g;}if(!bank)return fallback;const g=bank.get(kind,part);owned.add(g);return g;},
  heroFaceSnapshot(){let vertices=0,triangles=0;for(const g of heroOwned){vertices+=g.attributes?.position?.count??0;triangles+=(g.index?.count??0)/3;}return {mode:heroBank&&!disposed?(heroParam==='1'?'premium':'baseline'):'off',geometries:heroOwned.size,vertices,triangles};},
  owns:g=>owned.has(g),
  snapshot:()=>({faceGeometries:owned.size,spineSamples}),
  reset(){spineSamples=0;},
  dispose(){if(disposed)return;disposed=true;try{bank?.dispose();}finally{try{heroBank?.dispose();}finally{owned.clear();heroOwned.clear();}}}
 };
}
// Only a captured live actor has reliable species identity; the receipt's
// coarse fallback rig cannot establish boss/role-specific collapse.
export function corpsePresentation(g08,liveActor){
 return g08&&liveActor&&typeof liveActor.visualKind==='string'&&Number.isFinite(liveActor.root?.rotation?.y)?Object.freeze({visualKind:liveActor.visualKind,heading:liveActor.root.rotation.y}):undefined;
}
