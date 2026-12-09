import {samplePlayerPresentation} from './creature-presentation.mjs';
import {sampleEnemyTransition} from './combat-transition.mjs';
import {sampleBossDetails} from './run-combat-details.mjs';
// G03.B28: deterministic art fixtures. No simulation, wallet, storage or live gameplay.
const kinds=['enemy','biter','intern','reject','professor'];
const weapons=['spit','slappy','bubble','wiring','shock','slobber'];
export function previewFixtures(){
 const out=[{id:'player-base',kind:'player',progression:{},mode:'idle'}];
 for(const weapon of weapons)for(let rank=1;rank<=5;rank++)out.push({id:weapon+'-'+rank,kind:'player',progression:{[weapon]:rank},mode:'attack'});
 out.push({id:'dual-fusion',kind:'player',progression:{shock:5,slobber:5},mode:'attack'},
 {id:'fusion-morph',kind:'player',progression:{shock:3,slobber:3},mode:'fusion'},
 {id:'rank-growth',kind:'player',progression:{shock:5,slobber:5},mode:'growth'},
 {id:'defeat',kind:'player',progression:{shock:5,slobber:5},mode:'defeat'},
 {id:'victory',kind:'player',progression:{shock:5,slobber:5},mode:'victory'});
 for(const kind of kinds)for(const mode of ['idle','windup','recovery',...(kind==='biter'?['charge']:[])])out.push({id:kind+'-'+mode,kind,mode,progression:{}});
 for(const tier of [2,3])out.push({id:'professor-tier-'+tier,kind:'professor',mode:'windup',tier,progression:{}});
 return out;
}
export function sampleFixture(previous,fixture,time,reduced=false){
 const t=Number.isFinite(time)?Math.max(0,time):0;
 const old=previous?.id===fixture.id&&t>=previous.time?previous:null;
 const dt=old?Math.min(.1,t-old.time):0;
 const q=(1+Math.sin(t*5))/2;
 if(fixture.kind==='player'){
  let progression={...fixture.progression};
  if(fixture.mode==='fusion'&&t<.5)progression={spit:3,slappy:3,bubble:3,wiring:3};
  if(fixture.mode==='growth'&&t<.5)progression={slobber:2,shock:2};
  const attack=fixture.mode!=='idle'&&fixture.mode!=='growth';
  const defeated=fixture.mode==='defeat'&&t>=.6,won=fixture.mode==='victory'&&t>=.6;
  const p=samplePlayerPresentation(old?.visual?.state,{progression,time:(defeated||won)? .6:t,dt,heading:0,reduced,defeated,runPhase:won?'victory':defeated?'defeat':'running',runOutcome:won?'victory':defeated?'defeat':undefined,cues:attack?{spitCharge:q,spitRelease:1-q,slapCharge:q,slapReach:1-q,slapWorldHeading:.8,bubbleCharge:q,bubbleRelease:1-q,electricCharge:q,electricRelease:1-q}:{},fatalImpact:defeated?{target:-1,dead:true,dx:1,dy:0}:null});
  return {id:fixture.id,time:t,kind:fixture.kind,progression,visual:p};
 }
 const kind=fixture.kind==='professor'?'reject':fixture.kind;
 const phase=fixture.mode==='idle'?'approach':fixture.mode;
 const act={phase,wind:phase==='windup'?q:0,recovery:phase==='recovery'?1-q:0};
 const visual=sampleEnemyTransition(old?.visual?.state,{kind,act,time:t,reduced});
 const bossDetail=fixture.kind==='professor'?sampleBossDetails({tier:fixture.tier||1,attackTier:fixture.tier||1},act,reduced):null;
 return {id:fixture.id,time:t,kind:fixture.kind,progression:{},visual,bossDetail};
}
export function seekFixture(fixture,time,reduced=false){
 // Reconstruct transitions instead of jumping into their settled first-sample pose.
 const target=Number.isFinite(time)?Math.max(0,Math.min(12,time)):0;
 let p=null;const steps=Math.floor(target*60);
 for(let i=0;i<=steps;i++)p=sampleFixture(p,fixture,i/60,reduced);
 if(steps/60<target)p=sampleFixture(p,fixture,target,reduced);
 return p;
}
