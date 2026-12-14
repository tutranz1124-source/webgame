// D host adapter: A owns coordinates/time, B owns pose, C owns model.
import {createBridgeboundGauntletAttunement} from '../experiments/three-lab/creature/bridgebound-gauntlet-attunement.mjs';
import {createBridgeboundEquipmentBank} from '../experiments/three-lab/creature/bridgebound-equipment-bank.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createBridgeboundWarrior,BRIDGEBOUND_WARRIOR_JOINTS,bridgeboundWarriorAnchors} from '../experiments/three-lab/creature/bridgebound-warrior-model.mjs';
import {sampleBridgeboundGauntletFrame} from './owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
import {sampleBridgeboundGauntletFrame as sampleAdvanced} from './motion-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs';
export function createWarriorPresentation(THREE,scene,rules,{reduced=false,artProfile='classic',motionProfile='classic'}={}){
  if(!['classic','weighted'].includes(motionProfile))throw RangeError('Unknown motion profile');
  const advanced=motionProfile==='weighted',bootProfile=advanced?'compact':'classic',overlayProfile=advanced?artProfile:'classic';
  const sample=advanced?sampleAdvanced:sampleBridgeboundGauntletFrame;
  const bank=createBridgeboundEquipmentBank(THREE,mergeGeometries,{profile:artProfile});
  let model,attunement;
  try{
    model=createBridgeboundWarrior(THREE,mergeGeometries,{equipmentBank:bank,bootProfile});
    attunement=createBridgeboundGauntletAttunement(THREE,mergeGeometries,model.root,{profile:overlayProfile});
  }catch(e){try{model?.dispose();}finally{bank.dispose();}throw e;}
  const root=model.root;
  const anchors=bridgeboundWarriorAnchors(),joints=BRIDGEBOUND_WARRIOR_JOINTS;
  scene.add(root);root.scale.setScalar(1);
  let pose=null,prior=null,runId=null,tick=-1,frames=0,contactFrames=0,reactionFrames=0,secondWindows=0,disposed=false;
  function reset(){
    pose=null;prior=null;runId=null;tick=-1;frames=contactFrames=reactionFrames=secondWindows=0;
    attunement.setElement(null);model.update(null);
  }
  function step(snapshot,reactionState){
    if(disposed)return;
    if(snapshot.runId!==runId||snapshot.tick<tick){reset();runId=snapshot.runId;}
    if(snapshot.tick===tick)return;
    tick=snapshot.tick;
    const p=snapshot.player.position;
    const dx=prior?p.x-prior.x:0,dz=prior?p.y-prior.y:0,speed=Math.min(5,Math.hypot(dx,dz));
    const idleHeading=speed>.001?Math.atan2(dx,dz):pose?.frame.heading??0;
    const next=sample(pose?.state,{snapshot,rules,joints,anchors,reactionState,scale:1,speed,idleHeading,reduced,...(advanced?{weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true}:{})});
    root.position.set(p.x,0,p.y);prior={...p};
    if(!next){
      if(snapshot.status==='running')throw Error('Unsupported warrior frame');
      pose=null;attunement.setElement(null);model.update(null);return;
    }
    root.rotation.y=next.frame.heading;
    if(!model.update(next.frame))throw Error('Invalid warrior art frame');
    attunement.setElement(next.frame.element??null);pose=next;frames++;
    if(next.frame.phase==='contact'){contactFrames++;if(next.frame.windowId===1)secondWindows++;}
    if(next.frame.reactionEventId!==null)reactionFrames++;
  }
  function dispose(){if(disposed)return;disposed=true;try{attunement.dispose();}finally{try{model.dispose();}finally{bank.dispose();}}}
  return {root,step,reset,dispose,poseRows:()=>pose?[{actorId:0,frame:pose.frame}]:[],diagnostics:()=>({artProfile,motionProfile,bootProfile,locomotion:pose?.frame.locomotion??null,frames,contactFrames,reactionFrames,secondWindows,element:attunement.element,guardReady:pose?.frame.guardReady??false,wardReady:pose?.frame.wardReady??false,defenseWeight:pose?.frame.defenseWeight??0,windowId:pose?.frame.windowId??null,visible:root.visible,tick,attackId:pose?.frame.attackId??null,reactionEventId:pose?.frame.reactionEventId??null})};
}
