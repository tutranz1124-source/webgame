// Isolated diagnostic only. A approved core, B native-tested candidate.
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from './g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {createGrandCrossingSession} from './renaissance-session.mjs';
export {R};
export function createG16Run({runId,seed=0,policy='balanced',profile='grandCrossingHammerTrial',weaponId='warGauntlets',finale='none'}){if(!['grandCrossing','grandCrossingHammerTrial'].includes(profile))throw RangeError('Unsupported G16 profile');if(!['warGauntlets','dualBlades','claws'].includes(weaponId))throw RangeError('Unsupported G16 diagnostic starter');const g=weaponId==='warGauntlets';if(!['none','guardianTrial'].includes(finale)||finale!=='none'&&!g)throw RangeError('Guardian host candidate is gauntlet-only');return new BridgeboundRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial',finale,weaponId,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,policy);}
export function createG16Diagnostic(THREE,scene,{compactCrawler=true,profile='grandCrossingHammerTrial',weaponId='warGauntlets',heroFactory,heroFatalFactory,finale='none',elitePresentation,...options}={}){
 if(finale!=='none'&&!elitePresentation)throw Error('Missing exact Guardian presentation');
 if(typeof compactCrawler!=='boolean')throw TypeError('Invalid crawler gait selection');
 const gait={compact:compactCrawler,frames:0,legClamps:0,armClamps:0,maxFootStep:0},positions=new Map();
 const crawlerSampler=(previous,args)=>{
  const result=sampleBridgeboundCrawler(previous,{...args,renaissanceCrawlerCompactGait:compactCrawler});
  if(!result)return result;
  const f=result.frame,ends=f.legs.map(l=>l.end),old=positions.get(f.actorId);
  if(previous&&old&&previous.tick<args.snapshot.tick)for(let i=0;i<ends.length;i++)gait.maxFootStep=Math.max(gait.maxFootStep,Math.hypot(ends[i][0]-old[i][0],ends[i][2]-old[i][2]));
  positions.set(f.actorId,ends.map(e=>[...e]));gait.frames++;gait.legClamps+=f.legs.filter(l=>l.clamped).length;gait.armClamps+=f.arms.filter(l=>l.clamped).length;
  return result;
 };
 const session=createGrandCrossingSession(THREE,scene,{...options,createRun:args=>createG16Run({...args,profile,weaponId,finale}),expectedProfile:profile,expectedWeapon:weaponId,heroFactory,heroFatalFactory,elitePresentation,rules:R,warriorSampler:sampleBridgeboundGauntletFrame,crawlerSampler});
 return {...session,step(input){const events=session.step(input),active=new Set(session.snapshot().creatures.filter(a=>a.state==='active').map(a=>a.id));for(const id of positions.keys())if(!active.has(id))positions.delete(id);return events;},dispose(){positions.clear();session.dispose();},diagnostics(){const d=session.diagnostics();return {...d,visual:{...d.visual,crawlerGait:{...gait,trackedActors:positions.size}}};}};
}
