// C diagnostic replay: B20 consumes every complete A19 tick. No invented receipts.
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as sampleDeath} from './animation/bridgebound-stoneback-presentation.mjs';
export function replayStonebackLifecycle(seed,element,reduced,visit,{turnSmoothing=false}={}){
 const run=new BridgeboundRun('c-lifecycle-'+seed+'-'+element,seed,'breach');
 const opts={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,reduced,turnSmoothing,
  neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))};
 let state=null;
 for(let i=0;i<24000;i++){
  const before=run.snapshot(),skill=before.skills.find(k=>k.available);
  const events=run.step({purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined});
  const snapshot=run.snapshot(),out=advance(state,before,snapshot,events,opts);
  if(!out||out.gap)throw Error('Missing contiguous authoritative lifecycle tick '+snapshot.tick);
  state=out.state;
  if(visit({before,snapshot,events,out,sampleDeath:c=>sampleDeath(c,84,{reduced})})===false)break;
  if(snapshot.status==='defeat')break;
 }
}
