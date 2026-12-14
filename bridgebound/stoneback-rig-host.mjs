// D integration only. The approved C bridge and actor must share one hold profile.
import {BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as sampleDeath} from '../experiments/three-lab/creature/animation/bridgebound-stoneback-presentation.mjs';
import {createBridgeboundStoneback} from '../experiments/three-lab/creature/bridgebound-stoneback-model.mjs';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {createStonebackViewHost} from './stoneback-view-host.mjs';

export function createStonebackRigHost(THREE,scene,{quality='high',holdProfile='classic',turnSmoothing=false,feelFirst=false,reduced=false,bounds=BRIDGEBOUND_V1.bounds,anchors=BRIDGEBOUND_ANCHORS,bridgeFactory=createBridgeboundStoneBridge}={}){
 if(!['classic','stonebackSplit'].includes(holdProfile)||typeof turnSmoothing!=='boolean'||typeof feelFirst!=='boolean'||typeof reduced!=='boolean')throw TypeError('Invalid Stoneback rig options');
 if(typeof bridgeFactory!=='function')throw TypeError('Invalid bridge factory');
 const bridge=bridgeFactory(THREE,scene,bounds,anchors,{quality,holdProfile});
 const group=new THREE.Group();group.name='d-stoneback-actors';scene.add(group);
 const live=new Map(),counts={active:0,ingress:0,death:0,reaction:0,created:0,disposed:0};let disposed=false;
 const host=createStonebackViewHost({advance,sampleDeath,options:{eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors,reduced,turnSmoothing,feelFirst,neutralFeet:f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}))},
 createView(id){
  if(live.has(id))throw Error('Duplicate Stoneback rig');
  const model=createBridgeboundStoneback(THREE),entry={model,kind:null};model.root.name='d-stoneback-'+id;
  group.add(model.root);live.set(id,entry);counts.created++;
  function apply(kind,row,fn){
   if(row.actorId!==id||live.get(id)!==entry||!fn())return false;
   entry.kind=kind;entry.pose=kind==='active'?{actorId:id,tick:row.pose.tick,phase:row.pose.phase,attackId:row.pose.attackId,progress:row.pose.progress,root:[...row.pose.root],yaw:row.pose.yaw,brace:row.pose.brace,armRaise:row.pose.armRaise,slamDrive:row.pose.slamDrive}:null;counts[kind]++;if(kind==='active'&&row.reaction)counts.reaction++;
   return true;
  }
  return {active:row=>apply('active',row,()=>model.updateReaction(row.pose,row.stance,row.reaction)),
   ingress:row=>apply('ingress',row,()=>{const a=anchors.find(x=>x.index===row.anchor);return !!a&&model.updateIngress(row,a.edgeZ,{holdProfile});}),
   death:row=>apply('death',row,()=>model.updateDeath(row)),
   dispose(){live.delete(id);model.root.removeFromParent();model.dispose();counts.disposed++;}};
 }});
 function dispose(){if(disposed)return;disposed=true;try{host.dispose();}finally{group.removeFromParent();bridge.dispose();}}
 return Object.freeze({step:host.step,advanceTerminal:host.advanceTerminal,reset:host.reset,dispose,
  diagnostics:()=>({...host.diagnostics(),counts:{...counts},holdProfile,turnSmoothing,reduced,feelFirst,
   actors:[...live].map(([actorId,e])=>({actorId,kind:e.kind,visible:e.model.root.visible,pose:e.pose?{...e.pose,root:[...e.pose.root]}:null}))})});
}
