// C diagnostic, exact A27 snapshot/receipt stream. No gameplay or pose authority.
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS,BRIDGEBOUND_GUARDIAN_PATTERNS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
import {captureGuardianVictory as capture,sampleGuardianVictory as salute} from './animation/bridgebound-guardian-victory.mjs';
export function replayGuardianRig({seed=0,profile='guardianPatternPractice',reduced=false},visit){
 const id='c-guardian-'+seed+'-'+profile,run=new BridgeboundRun(id,seed,'breach','riposte','viabilityTrial','momentumTrial',profile);
 const opts={eliteRules:BRIDGEBOUND_ELITE,guardianPatterns:BRIDGEBOUND_GUARDIAN_PATTERNS,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,reduced,
 neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
 let state=null;
 for(let i=0;i<(profile.includes('Practice')?12000:60000);i++){
  const before=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>before.skills.some(s=>s.id===k&&s.available));
  const events=run.step({autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill}}:before.attunementAvailable?{attune:{runId:id,element:'fire'}}:{})}),snapshot=run.snapshot();
  const out=advance(state,before,snapshot,events,opts);if(!out||out.gap)throw Error('Incomplete actual Guardian tick');state=out.state;
  const victory=capture(before,snapshot,events,out.captured),guardian=snapshot.creatures.find(a=>a.guardian===true);
  const corpse=victory?out.captured.find(c=>c.actorId===victory.actorId):null;
  if(visit({before,snapshot,events,out,guardian,victory,corpse,sampleDeath:(c,age)=>death(c,age,{reduced}),sampleSalute:(v,age)=>salute(v,age,{reduced})})===false)break;
  if(snapshot.status!=='running')break;
 }
}
