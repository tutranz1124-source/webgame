// Isolated diagnostic only. A approved core, B native-tested candidate.
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from './g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as authoredReactions} from './g16-pins/b/experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createGrandCrossingSession} from './renaissance-session.mjs';
export {R};
export function createG16Run({runId,seed=0,policy='balanced',profile='grandCrossingHammerTrial',weaponId='warGauntlets',playtestFeel=false,combatEvolution=false,contentProgression=false,loadout,expeditionContent=false,idleProgression=false,camp,endless=false,checkpoint}){if(!['grandCrossing','grandCrossingHammerTrial','g17OpenCrossing'].includes(profile))throw RangeError('Unsupported G16 profile');if(!['warGauntlets','dualBlades','claws'].includes(weaponId))throw RangeError('Unsupported G16 diagnostic starter');const g=weaponId==='warGauntlets';return new BridgeboundRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial',contentProgression?'guardianPatternTrial':'none',weaponId,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,policy,playtestFeel,combatEvolution,contentProgression,loadout,expeditionContent,idleProgression,camp,endless,checkpoint);}
export function createG16Diagnostic(THREE,scene,{compactCrawler=true,continuousCrawler=false,profile='grandCrossingHammerTrial',weaponId='warGauntlets',heroFactory,heroFatalFactory,heroDecorator,playtestFeel=false,combatEvolution=false,contentProgression=false,loadout,expeditionContent=false,idleProgression=false,camp,endless=false,checkpoint,...options}={}){
 const feelFirst=profile==='g17OpenCrossing';
 if(feelFirst){compactCrawler=true;continuousCrawler=true;}
 if(typeof compactCrawler!=='boolean'||typeof continuousCrawler!=='boolean'||continuousCrawler&&!compactCrawler)throw TypeError('Invalid crawler gait selection');
 const gait={compact:compactCrawler,continuous:continuousCrawler,frames:0,legClamps:0,armClamps:0,maxFootStep:0},positions=new Map();
 const crawlerSampler=(previous,args)=>{
  const result=sampleBridgeboundCrawler(previous,{...args,renaissanceCrawlerCompactGait:compactCrawler,renaissanceCrawlerContinuousGait:continuousCrawler,feelFirst});
  if(!result)return result;
  const f=result.frame,ends=f.legs.map(l=>l.end),old=positions.get(f.actorId);
  if(previous&&old&&previous.tick<args.snapshot.tick)for(let i=0;i<ends.length;i++)gait.maxFootStep=Math.max(gait.maxFootStep,Math.hypot(ends[i][0]-old[i][0],ends[i][2]-old[i][2]));
  positions.set(f.actorId,ends.map(e=>[...e]));gait.frames++;gait.legClamps+=f.legs.filter(l=>l.clamped).length;gait.armClamps+=f.arms.filter(l=>l.clamped).length;
  return result;
 };
 if(heroDecorator!==undefined){if(!feelFirst||typeof heroDecorator!=='function'||typeof heroFactory!=='function')throw TypeError('G18 decorator requires explicit G17 starter presentation');const original=heroFactory;heroFactory=(T,S,R,o)=>{const fallback=original(T,S,R,o);try{return heroDecorator(fallback,S);}catch(e){fallback.dispose();throw e;}};}
 const session=createGrandCrossingSession(THREE,scene,{...options,createRun:args=>createG16Run({...args,profile,weaponId,playtestFeel,combatEvolution,contentProgression,loadout,expeditionContent,idleProgression,camp,endless,checkpoint}),expectedProfile:profile,expectedWeapon:weaponId,...(feelFirst?{reactionReducer:authoredReactions}:{}),heroFactory,heroFatalFactory,rules:R,warriorSampler:sampleBridgeboundGauntletFrame,crawlerSampler});
 return {...session,step(input){const events=session.step(input),active=new Set(session.snapshot().creatures.filter(a=>a.state==='active').map(a=>a.id));for(const id of positions.keys())if(!active.has(id))positions.delete(id);return events;},dispose(){positions.clear();session.dispose();},diagnostics(){const d=session.diagnostics();return {...d,visual:{...d.visual,crawlerGait:{...gait,trackedActors:positions.size}}};}};
}
