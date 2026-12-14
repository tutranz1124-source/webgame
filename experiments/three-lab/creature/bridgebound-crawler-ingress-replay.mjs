import {BridgeboundRun,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundIngress} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {grandCrossingLayout} from '../world/bridgebound-grand-crossing.mjs';
export function replayIngressControl(visit){
 const run=new BridgeboundRun('c-ingress-surface-control',0,'steady');
 const initial=run.snapshot(),layout=grandCrossingLayout(initial.bounds,BRIDGEBOUND_ANCHORS);
 const sampled=new Set();
 for(let i=0;i<1100;i++){
  const events=run.step({autoEngage:true}),snapshot=run.snapshot();
  if(snapshot.status!=='running')break;
  for(const a of snapshot.creatures){
   if(a.species!=='abyssCrawler'||!['climb','crest','land','retract'].includes(a.state))continue;
   const entry=layout.entries.find(e=>e.index===a.anchor);
   if(!entry||a.targetable!==false||a.attack!==null)throw Error('Invalid actual ingress actor');
   const age=snapshot.tick-a.stageTick;
   // Fixed cadence plus stage endpoints, never synthetic stage or position.
   if(age%6!==0&&age!==a.stageDuration-1)continue;
   const key=entry.side+':'+a.state+':'+age;
   if(sampled.has(key))continue;sampled.add(key);
   const frame=sampleBridgeboundIngress(snapshot,a.id,entry);
   if(!frame||frame.anchor!==a.anchor)throw Error('Actual ingress frame rejected');
   visit({snapshot,events,frame,entry,layout});
  }
 }
}
