// G08 practice is available only when all reviewed core/art seams are present.
export function g08PracticeConfig(params,core,modules){
 const keys=['biome','boss','surface','tendril','bossAccent'];
 const supported=typeof core?.prototype?.drainEvolutionCues==='function'&&typeof core.prototype.drainFusionCues==='function'&&keys.every(k=>typeof modules[k]==='function');
 const requested=params.get('practice')==='1'&&params.get('g08')==='1';
 const enabled=requested&&supported;
 return {requested,supported,enabled,theme:enabled&&params.get('biome')==='containment'?'containment':'laboratory'};
}
export function bossArtLifecycle(rig){
 let state=null,disposed=false;
 return {update(sample,input,options){
  if(disposed)return;
  state=sample(state,input);rig.update(state,{...options,visible:!!state});
 },reset(){if(disposed)return;state=null;rig.clear();},dispose(){if(disposed)return;disposed=true;state=null;rig.dispose();}};
}
