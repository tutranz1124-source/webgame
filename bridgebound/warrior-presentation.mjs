// D host adapter: A owns coordinates/time, B owns pose, C owns model.
import {createBridgeboundGauntletAttunement} from '../experiments/three-lab/creature/bridgebound-gauntlet-attunement.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundWarrior,BRIDGEBOUND_WARRIOR_JOINTS,bridgeboundWarriorAnchors} from '../experiments/three-lab/creature/bridgebound-warrior-model.mjs';
import {sampleBridgeboundGauntletFrame} from './owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
export function createWarriorPresentation(THREE,scene,rules,{reduced=false,sampler=sampleBridgeboundGauntletFrame,samplerOptions={},modelFactory=createBridgeboundWarrior}={}){
  if(typeof sampler!=='function')throw TypeError('Invalid warrior sampler');
  const model=modelFactory(THREE,mergeGeometries),root=model.root;
  const attunement=createBridgeboundGauntletAttunement(THREE,mergeGeometries,root);
  const anchors=bridgeboundWarriorAnchors(),joints=BRIDGEBOUND_WARRIOR_JOINTS;
  scene.add(root);root.scale.setScalar(1);
  let pose=null,prior=null,runId=null,tick=-1,frames=0,contactFrames=0,reactionFrames=0,secondWindows=0,disposed=false;
  function reset(){
    pose=null;prior=null;runId=null;tick=-1;frames=contactFrames=reactionFrames=secondWindows=0;
    attunement.setElement(null);model.update(null);
  }
  function step(snapshot,reactionState,_events=[],{renderPose=true}={}){
    if(disposed)return;
    if(snapshot.runId!==runId||snapshot.tick<tick){reset();runId=snapshot.runId;}
    if(snapshot.tick===tick)return;
    tick=snapshot.tick;
    const p=snapshot.player.position;
    const dx=prior?p.x-prior.x:0,dz=prior?p.y-prior.y:0,speed=Math.min(5,Math.hypot(dx,dz));
    const idleHeading=speed>.001?Math.atan2(dx,dz):pose?.frame.heading??0;
    const next=sampler(pose?.state,{...samplerOptions,snapshot,rules,joints,anchors,reactionState,scale:1,speed,idleHeading,reduced});
    root.position.set(p.x,0,p.y);prior={...p};
    if(!next){
      if(snapshot.status==='running')throw Error('Unsupported warrior frame');
      pose=null;attunement.setElement(null);model.update(null);return;
    }
    root.rotation.y=next.frame.heading;
    if(renderPose){if(!model.update(next.frame))throw Error('Invalid warrior art frame');attunement.setElement(next.frame.element??null);}else root.visible=true;
    pose=next;frames++;
    if(next.frame.phase==='contact'){contactFrames++;if(next.frame.windowId===1)secondWindows++;}
    if(next.frame.reactionEventId!==null)reactionFrames++;
  }
  function restoreVisualPose(){if(!pose||!root.visible)return;if(!model.update(pose.frame))throw Error('Invalid restored warrior art frame');attunement.setElement(pose.frame.element??null);}
  function dispose(){if(disposed)return;disposed=true;attunement.dispose();model.dispose();}
  return {root,step,reset,dispose,restoreVisualPose,poseRows:()=>pose?[{actorId:0,frame:pose.frame}]:[],diagnostics:()=>({palette:model.palette??'classic',frames,contactFrames,reactionFrames,secondWindows,element:attunement.element,guardReady:pose?.frame.guardReady??false,wardReady:pose?.frame.wardReady??false,defenseWeight:pose?.frame.defenseWeight??0,windowId:pose?.frame.windowId??null,visible:root.visible,tick,phase:pose?.frame.phase??null,attackId:pose?.frame.attackId??null,reactionEventId:pose?.frame.reactionEventId??null})};
}
