// Isolated diagnostic only. A approved core, B native-tested candidate.
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from './g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as authoredReactions} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createGrandCrossingSession} from './renaissance-session.mjs';
export {R};
export function createG16Run({runId,seed=0,policy='balanced',profile='grandCrossingHammerTrial',weaponId='warGauntlets'}){if(!['grandCrossing','grandCrossingHammerTrial','g17OpenCrossing'].includes(profile))throw RangeError('Unsupported G16 profile');if(!['warGauntlets','dualBlades','claws'].includes(weaponId))throw RangeError('Unsupported G16 diagnostic starter');const g=weaponId==='warGauntlets';return new BridgeboundRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial','none',weaponId,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,policy);}
export function createG16Diagnostic(THREE,scene,{compactCrawler=true,continuousCrawler=false,profile='grandCrossingHammerTrial',weaponId='warGauntlets',heroFactory,heroFatalFactory,heroDecorator,onPresentedSnapshot,...options}={}){
 if(onPresentedSnapshot!==undefined&&typeof onPresentedSnapshot!=='function')throw TypeError('Invalid presented snapshot observer');
 const feelFirst=profile==='g17OpenCrossing';
 if(feelFirst){compactCrawler=true;continuousCrawler=true;}
 if(typeof compactCrawler!=='boolean'||typeof continuousCrawler!=='boolean'||continuousCrawler&&!compactCrawler)throw TypeError('Invalid crawler gait selection');
 const gait={compact:compactCrawler,continuous:continuousCrawler,frames:0,legClamps:0,armClamps:0,maxFootStep:0},positions=new Map(),activeActors=new Set();
 const crawlerSampler=(previous,args)=>{
  const result=sampleBridgeboundCrawler(previous,{...args,renaissanceCrawlerCompactGait:compactCrawler,renaissanceCrawlerContinuousGait:continuousCrawler,feelFirst});
  if(!result)return result;
  const f=result.frame,old=positions.get(f.actorId),size=f.legs.length*2;
  // The diagnostic only compares horizontal foot displacement. Keep one reusable
  // buffer per active actor, independent of the sampler's mutable pose arrays.
  const comparable=old?.length===size,track=comparable?old:new Float64Array(size);
  const measure=previous&&comparable&&previous.tick<args.snapshot.tick;
  for(let i=0;i<f.legs.length;i++){
   const leg=f.legs[i],x=leg.end[0],z=leg.end[2],j=i*2;
   if(measure)gait.maxFootStep=Math.max(gait.maxFootStep,Math.hypot(x-track[j],z-track[j+1]));
   track[j]=x;track[j+1]=z;
   if(leg.clamped)gait.legClamps++;
  }
  if(!comparable)positions.set(f.actorId,track);
  for(const arm of f.arms)if(arm.clamped)gait.armClamps++;
  gait.frames++;
  return result;
 };
 if(heroDecorator!==undefined){if(!feelFirst||typeof heroDecorator!=='function'||typeof heroFactory!=='function')throw TypeError('G18 decorator requires explicit G17 starter presentation');const original=heroFactory;heroFactory=(T,S,R,o)=>{const fallback=original(T,S,R,o);try{return heroDecorator(fallback,S);}catch(e){fallback.dispose();throw e;}};}
 // Consume the session's already presented snapshot; no second core snapshot
 // or additional authoritative step is needed for diagnostic bookkeeping.
 function prunePositions(s){
  if(!positions.size)return;
  activeActors.clear();
  for(const a of s.creatures)if(a.state==='active')activeActors.add(a.id);
  for(const id of positions.keys())if(!activeActors.has(id))positions.delete(id);
  activeActors.clear();
 }
 const session=createGrandCrossingSession(THREE,scene,{...options,createRun:args=>createG16Run({...args,profile,weaponId}),expectedProfile:profile,expectedWeapon:weaponId,...(feelFirst?{reactionReducer:authoredReactions}:{}),heroFactory,heroFatalFactory,rules:R,warriorSampler:sampleBridgeboundGauntletFrame,crawlerSampler,onPresentedSnapshot:s=>{prunePositions(s);onPresentedSnapshot?.(s);}});
 return {...session,dispose(){positions.clear();activeActors.clear();session.dispose();},diagnostics(){const d=session.diagnostics();return {...d,visual:{...d.visual,crawlerGait:{...gait,trackedActors:positions.size}}};}};
}
