// G08 practice is available only when all reviewed core/art seams are present.
export function g08PracticeConfig(params,core,modules){
 const keys=['biome','boss','surface','tendril','bossAccent'];
 const supported=typeof core?.prototype?.drainEvolutionCues==='function'&&typeof core.prototype.drainFusionCues==='function'&&keys.every(k=>typeof modules[k]==='function');
 const requested=params.get('practice')==='1'&&params.get('g08')==='1';
 const enabled=requested&&supported;
 return {requested,supported,enabled,theme:enabled&&params.get('biome')==='containment'?'containment':'laboratory'};
}
export function bossArtLifecycle(rig){
 let state=null,disposed=false,visibleSlots=0;
 const advance=(sample,input)=>{if(disposed)return null;state=sample(state,input);return state;};
 const render=options=>{if(disposed)return;const layout=rig.update(state,{...options,visible:!!state});visibleSlots=Array.isArray(layout)?layout.filter(p=>p.visible).length:0;};
 return {advance,render,update(sample,input,options){advance(sample,input);render(options);},snapshot(){return {tier:state?.tier??null,visibleSlots};},reset(){if(disposed)return;state=null;visibleSlots=0;rig.clear();},dispose(){if(disposed)return;disposed=true;state=null;visibleSlots=0;rig.dispose();}};
}
