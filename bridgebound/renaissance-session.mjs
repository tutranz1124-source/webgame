// D integration boundary. A owns run construction semantics; B owns samplers; C owns layout.
// No G16 candidate runtime imported here. Caller must provide exact accepted owner pins.
import {grandCrossingSnapshotInput} from './world-pins/bridgebound-grand-crossing-snapshot.mjs';
import {createRenaissanceArena} from './renaissance-arena.mjs';
import {blessingView,blessingIntent,policyIntent,createRenaissanceReport} from './renaissance-model.mjs';
export function createGrandCrossingSession(THREE,scene,{createRun,rules,warriorSampler,crawlerSampler,reduced=false,seed=0,policy='balanced',runId,expectedProfile='grandCrossing',expectedWeapon='warGauntlets',heroFactory,heroFatalFactory,reactionReducer,worldFactory,onPresentedSnapshot}={}){
 if(!['grandCrossing','grandCrossingHammerTrial','g17OpenCrossing'].includes(expectedProfile))throw RangeError('Unsupported G16 host profile');
 if(!['warGauntlets','dualBlades','claws'].includes(expectedWeapon)||expectedWeapon!=='warGauntlets'&&typeof heroFactory!=='function')throw RangeError('Unsupported G16 host weapon');
 if(onPresentedSnapshot!==undefined&&typeof onPresentedSnapshot!=='function')throw TypeError('Invalid presented snapshot observer');
 if(typeof createRun!=='function'||typeof warriorSampler!=='function'||typeof crawlerSampler!=='function'||!rules||typeof runId!=='string'||!runId)throw TypeError('Missing exact owner adapters');
 const run=createRun({runId,seed,policy}),initial=run.snapshot(),g=initial.g16;
 if(initial.runId!==runId||initial.tick!==0||initial.status!=='running'||initial.weaponId!==expectedWeapon||g?.profile!==expectedProfile||g?.contractVersion!==1||!['arena','spacing','pressure','blessings'].every(k=>g.flags?.[k]===true)||!g.blessings||g.blessings.policy!==policy)throw Error('Expected actual G16 Grand Crossing gauntlet run');
 const input=grandCrossingSnapshotInput(initial),arena=createRenaissanceArena(THREE,scene,{reduced,rules:{...rules,bounds:input.bounds},layoutAnchors:input.anchors,worldProfile:input.style==='openCrossing'?'openCrossing':'crossing',reactionReducer,heroFactory,heroFatalFactory,worldFactory,warriorSampler,warriorSamplerOptions:{weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,renaissanceMotion:true,...(expectedProfile==='g17OpenCrossing'?{guardedGait:true,feelFirst:true}:{})},crawlerSampler:(previous,args)=>crawlerSampler(previous,{...args,renaissanceMotion:true})});
 const report=createRenaissanceReport(),pauseReasons=new Set();let disposed=false,faulted=false,choice=null,policyChange=null;
 // Only session commands need the preceding tick and blessing state. Keep a
 // private, bounded copy rather than cloning every actor and skill before each step.
 // Public snapshot() still returns a fresh core snapshot, including pause state.
 function commandState(s){
  const b=s.g16.blessings;
  return {runId:s.runId,tick:s.tick,status:s.status,g16:{blessings:{...b,
    offer:b.offer?{...b.offer,options:[...b.offer.options]}:null,
    buff:b.buff?{...b.buff}:null}}};
 }
 let committed=commandState(initial);
 function snapshot(){return run.snapshot();}
 function clear(){choice=policyChange=null;}
 function activeSnapshot(){
  if(disposed||faulted||pauseReasons.size)return null;
  return committed.status==='running'?committed:null;
 }
 function pause(reason,on){if(disposed)return;if(!['manual','blur','hidden','context'].includes(reason))throw RangeError('Unknown pause reason');if(on)pauseReasons.add(reason);else pauseReasons.delete(reason);clear();run.setPaused(pauseReasons.size>0||faulted);}
 function requestBlessing(id){const s=activeSnapshot();if(!s||choice)return false;choice=blessingIntent(blessingView(s.g16.blessings,s.tick,true),s.runId,id);return !!choice;}
 function requestPolicy(id){const s=activeSnapshot();if(!s||policyChange)return false;policyChange=policyIntent(blessingView(s.g16.blessings,s.tick,true),s.runId,id,true);return !!policyChange;}
 function step(input={}){const s=activeSnapshot();if(!s)return [];const offer=s.g16.blessings.offer,pending=choice&&offer?.sequence===choice.sequence&&s.tick<offer.expiresTick?choice:null,policy=policyChange;clear();
  // Reconstruct allowed host commands explicitly. A still validates all gameplay intent.
  const {movement,autoEngage,purchase,attune,weaponPurchase,specialize}=input;
  try{const events=run.step({movement,autoEngage,purchase,attune,...(expectedWeapon!=='warGauntlets'?{weaponPurchase,specialize}:{}),...(pending?{blessing:pending}:{}),...(policy?{blessingPolicy:policy}:{})}),next=snapshot();if(next.tick!==s.tick+1)throw Error('Unexpected core step');arena.step(next,events);report.consume(next,events);committed=commandState(next);onPresentedSnapshot?.(next);return events;}catch(e){faulted=true;clear();run.setPaused(true);throw e;}
 }
 function dispose(){if(disposed)return;disposed=true;clear();arena.dispose();}
 try{report.reset(initial);arena.step(initial,[]);}catch(e){dispose();throw e;}
 return {snapshot,step,pause,requestBlessing,requestPolicy,dispose,measureHero:arena.measureHero,advanceTerminal:seconds=>!disposed&&!faulted&&pauseReasons.size===0&&arena.advanceTerminal(seconds),diagnostics:()=>({faulted,pauseReasons:[...pauseReasons],pendingBlessing:choice?.choice??null,pendingPolicy:policyChange?.policy??null,visual:arena.diagnostics(),report:report.read()})};
}
