// Isolated A19 mixed scene. All owners retain their existing contracts.
import {BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS as anchors} from '../src/core/bridgebound.ts';
import {createGrandCrossing,grandCrossingLayout} from './world-pins/bridgebound-grand-crossing.mjs';
import {createRenaissanceCues} from './renaissance-cues.mjs';
import {bridgeboundStoneLayout} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {sampleBridgeboundIngress} from './owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {sampleBridgeboundGauntletFrame} from './owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundCrawler} from './owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
import {createCrawlerIngressPresentation} from './crawler-ingress-presentation.mjs';
import {createFatalPresentation} from './fatal-presentation.mjs';
import {createStonebackRigHost} from './stoneback-rig-host.mjs';
import {createStonebackTelegraph} from './stoneback-telegraph.mjs';
import {createPairedImpactPresentation} from './paired-impact-presentation.mjs';
import {createSignaturePresentation} from './signature-presentation.mjs';
import {createBridgeboundElementalImpacts} from '../experiments/three-lab/creature/bridgebound-elemental-impacts.mjs';
import {createStonebackImpact} from './stoneback-impact.mjs';
import {measureHeroProjection} from './g17-feel-camera.mjs';
import {bridgeboundCameraFrame} from './combat-camera.mjs';
export function mixedCameraFrame(s,aspect){
 const f=bridgeboundCameraFrame(s,R.bounds,aspect);
 if(!s||s.status!=='running')return f;
 const p=s.player.position,a=s.creatures.filter(c=>c.species==='stoneback'&&c.state==='active')
  .map(c=>({c,d:Math.hypot(c.position.x-p.x,c.position.y-p.y)})).sort((a,b)=>a.d-b.d||a.c.id-b.c.id)[0];
 if(!a||a.d>90)return f;
 const u=Math.max(0,Math.min(1,(90-a.d)/30)),k=.32*u,target=[p.x+(a.c.position.x-p.x)*k,19+3*u,p.y+(a.c.position.y-p.y)*k],distance=f.distance*(1+.18*u);
 return {target,position:[target[0],target[1]+.6*distance,target[2]+.8*distance],distance};
}
export function createRenaissanceArena(THREE,scene,{reduced=false,rules=R,layoutAnchors=anchors,worldProfile='classic',warriorSampler=sampleBridgeboundGauntletFrame,warriorSamplerOptions={},crawlerSampler=sampleBridgeboundCrawler,heroFactory=createWarriorPresentation,heroFatalFactory=null,worldFactory=null,reactionReducer=advanceBridgeboundReactions}={}){
 if(!['classic','crossing','openCrossing'].includes(worldProfile))throw RangeError('Invalid world profile');
 const owned=[];let disposed=false,previous=null,reaction=null,visible=new Set(),faulted=false;
 const own=x=>(owned.push(x),x);let hero,crawlers,fatal,elite,warning,paired,signature,elemental,heavy,cues,layout;
 function dispose(){if(disposed)return;disposed=true;const errors=[];for(const r of owned.reverse())try{r.dispose();}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Mixed arena cleanup');}
 try{
  const crossing=worldProfile!=='classic',style=worldProfile==='openCrossing'?'openCrossing':'grandCrossing';
  layout=(crossing?grandCrossingLayout:bridgeboundStoneLayout)(rules.bounds,layoutAnchors,{holdProfile:'classic',quality:'high',style});
  elite=own(createStonebackRigHost(THREE,scene,{holdProfile:'classic',turnSmoothing:true,reduced,bounds:rules.bounds,anchors:layoutAnchors,...(crossing?{bridgeFactory:(T,S,b,a,o)=>(worldFactory&&style==='openCrossing'?worldFactory(T,S,b,a,o):createGrandCrossing(T,S,b,a,{...o,style}))}:{})}));
  cues=own(createRenaissanceCues(THREE,scene,{reduced}));
  hero=own(heroFactory(THREE,scene,rules,{reduced,sampler:warriorSampler,samplerOptions:warriorSamplerOptions}));
  crawlers=own(createCrawlerIngressPresentation(THREE,scene,layout,sampleBridgeboundIngress,{rules,reduced,activeSampler:crawlerSampler}));
  fatal=own(createFatalPresentation(THREE,scene,{reduced,heroFatalFactory}));
  warning=own(createStonebackTelegraph(THREE,scene,{reduced}));
  paired=own(createPairedImpactPresentation(THREE,scene,{reduced}));
  signature=own(createSignaturePresentation(THREE,scene,{reduced}));
  elemental=own(createBridgeboundElementalImpacts(THREE,scene));elemental.root.visible=false;
  heavy=own(createStonebackImpact(THREE,scene,{reduced}));
 }catch(e){dispose();throw e;}
 function reset(){hero.reset();crawlers.reset();fatal.reset();elite.reset();warning.reset();paired.reset();signature.reset();elemental.root.visible=false;heavy.reset();cues.reset();previous=null;reaction=null;visible=new Set();faulted=false;}
 function step(s,events){
  if(disposed||faulted)throw Error('Mixed arena unavailable');
  try{
   if(previous&&previous.runId!==s.runId)reset();
   if(previous?.tick===s.tick){if(events.some(e=>e.runId!==s.runId||e.eventId>reaction.cursor))throw Error('New receipt on replay');return;}
   if(s.tick!==(previous?previous.tick+1:0)&&!(!previous&&s.checkpointRestored&&events.length===0&&s.creatures.length===0))throw Error('Mixed arena tick discontinuity');
   if(!s.bounds||['minX','maxX','minZ','maxZ'].some(k=>s.bounds[k]!==rules.bounds[k]))throw Error('Snapshot/world bounds mismatch');
   if(s.g16?.anchors&&(s.g16.anchors.length!==layoutAnchors.length||s.g16.anchors.some(a=>{const b=layoutAnchors.find(x=>x.index===a.index);return !b||a.side!==b.side||a.edgeZ!==b.edgeZ||a.landing.x!==b.landing.x||a.landing.y!==b.landing.y;})))throw Error('Snapshot/world anchor mismatch');
   if(s.creatures.some(a=>!['abyssCrawler','stoneback'].includes(a.species)))throw Error('Unsupported species');
   let cursor=reaction?.cursor??0;
   for(const e of events)if(e.runId!==s.runId||e.tick!==s.tick||e.eventId!==++cursor)throw Error('Mixed receipt discontinuity');
   const next=reactionReducer(reaction,s,events);if(!next||next.gap)throw Error('Reaction discontinuity');
   // Capture reads the previous poses only on a kill or defeat receipt.
   const fatalFrames=events.some(e=>e.kind==='kill'||e.kind==='defeat')?[...hero.poseRows(),...crawlers.poseRows()]:[];
   fatal.step(previous,s,events,fatalFrames);
   elite.step(s,events);warning.update(s);
   const releases=signature.update(s,events);paired.update(s,events,releases);
   elemental.root.visible=true;elemental.update(s,events,{reduced});heavy.update(s,events);cues.update(s,events);
   reaction=next.state;hero.step(s,reaction,events);
   if(hero.hasSkeletalTerminal?.())fatal.setHeroVisible(false);
   visible=crawlers.update({...s,creatures:s.creatures.filter(a=>a.species==='abyssCrawler')},reaction);previous=s;
  }catch(e){faulted=true;throw e;}
 }
 function advanceTerminal(seconds){if(previous?.status!=='defeat')return false;const skinned=hero.advanceTerminal?.(seconds)??false;
  // Keep the fallback fully sampled (its floor calculation needs visible vertices).
  // No draw occurs between the temporary reveal and restoring its final visibility.
  if(hero.hasSkeletalTerminal)fatal.setHeroVisible(true);
  try{const a=fatal.advanceTerminal(seconds),b=elite.advanceTerminal(seconds);return a||b||skinned;}finally{if(hero.hasSkeletalTerminal?.())fatal.setHeroVisible(false);}
 }
 function diagnostics(){return {tick:previous?.tick??null,cursor:reaction?.cursor??0,faulted,world:{profile:worldProfile,bounds:layout.bounds,area:(layout.bounds.maxX-layout.bounds.minX)*(layout.bounds.maxZ-layout.bounds.minZ),anchors:layout.entries.length},cues:cues.diagnostics(),warrior:hero.diagnostics(),crawlers:crawlers.diagnostics(),crawlerIds:[...visible],elite:elite.diagnostics(),fatal:fatal.diagnostics(),warning:warning.diagnostics(),paired:paired.diagnostics(),signature:signature.diagnostics(),elemental:elemental.root.visible?elemental.stats():null,heavy:heavy.diagnostics()};}
 return {step,reset,dispose,advanceTerminal,diagnostics,measureHero:(camera,width,height)=>disposed||faulted?null:measureHeroProjection(THREE,hero.root,camera,width,height)};
}
