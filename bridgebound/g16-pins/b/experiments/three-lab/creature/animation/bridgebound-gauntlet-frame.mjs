// G15B02: candidate V1 adapter; renderer-only, no events, damage, time integration or root movement.
import {feelFirstBoxer,feelFirstLocomotion,feelFirstFootprint,feelFirstSupport} from './bridgebound-feel-first.mjs';
import {renaissanceContract} from './bridgebound-renaissance-contract.mjs';
import {sampleRenaissanceMotion,renaissanceFocus,renaissanceFootSolver,validRenaissanceBounds} from './bridgebound-renaissance-motion.mjs';
import {sampleWarriorGait} from './bridgebound-warrior-gait.mjs';
import {stepWarriorFeet} from './bridgebound-warrior-footwork.mjs';
import {sampleWarriorLocomotion} from './bridgebound-warrior-locomotion.mjs';
import {sampleWeightedGauntletPose} from './bridgebound-gauntlet-weighted.mjs';
import {sampleGauntletPose} from './bridgebound-gauntlet-pose.mjs';
import {sampleHumanoidPosture,humanoidBodyVector} from './humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './humanoid-kinematics.mjs';
import {sampleBridgeboundReaction} from './bridgebound-reactions.mjs';
export function sampleGauntletWindow(a,tick,w,earthExtra=0,{allowZeroEarth=false,comboDuration=null,comboSecondContact=null}={}){
 if(!a||a.definitionId!==w.attackId||!['right','left'].includes(a.hand)||
 ![w.windup,w.followThrough,w.duration,a.startTick,a.contactTick,a.endTick,a.id,tick].every(Number.isSafeInteger)||
 w.windup<2||w.followThrough<2||w.duration<=w.windup+w.followThrough||a.id<=0||a.startTick<0||tick<a.startTick||tick>=a.endTick||
 ![a.heading?.x,a.heading?.y].every(Number.isFinite)||Math.abs(Math.hypot(a.heading.x,a.heading.y)-1)>1e-5)return null;
 const element=a.element??null;
 if(![null,'fire','earth'].includes(element)||element==='earth'&&(!Number.isSafeInteger(earthExtra)||earthExtra<0||earthExtra===0&&!allowZeroEarth))return null;
 const extra=element==='earth'?earthExtra:0;
 const legacy=a.windows===undefined;
 const lead=a.counterLeadTicks===undefined?0:a.counterLeadTicks;
 if(!Number.isSafeInteger(lead)||lead<0||w.windup-lead<2||lead>0&&(legacy||!Number.isSafeInteger(a.counterOriginEventId)||a.counterOriginEventId<=0))return null;
 const first=a.startTick+w.windup-lead;
 let windowId=0,start=a.startTick,contact=first,hasNext=false;
 if(legacy){
  if(element!==null||a.windowId!==undefined||a.doubleStrike===true||a.contactTick!==first||a.endTick!==a.startTick+w.duration)return null;
 }else{
  const all=a.windows;
  if(!Array.isArray(all)||typeof a.doubleStrike!=='boolean'||all.length!==(a.doubleStrike?2:1)||
    all[0]?.windowId!==0||all[0].tick!==first||!['left','right'].includes(all[0].hand))return null;
  if(a.doubleStrike){
   if(comboDuration!==null&&(!Number.isSafeInteger(comboDuration)||a.endTick!==a.startTick+comboDuration+extra-lead))return null;
   if(comboSecondContact!==null&&(!Number.isSafeInteger(comboSecondContact)||all[1]?.tick!==a.startTick+comboSecondContact-lead))return null;
   const second=all[1],nextStart=first+w.followThrough+1;
   if(second?.windowId!==1||second.hand===all[0].hand||!['left','right'].includes(second.hand)||
     !Number.isSafeInteger(second.tick)||second.tick-nextStart<2||a.endTick<=second.tick+w.followThrough+1)return null;
   if(tick>=nextStart){windowId=1;start=nextStart;contact=second.tick;}else hasNext=true;
  }else if(a.endTick!==a.startTick+w.duration+extra-lead)return null;
  if(a.windowId!==windowId||a.hand!==all[windowId].hand||a.contactTick!==contact)return null;
 }
 const expected=tick<contact?'windup':tick===contact?'contact':tick<=contact+w.followThrough?'followThrough':'recovery';
 if(a.phase!==expected)return null;
 const phaseStart=expected==='windup'?start:expected==='contact'?contact:expected==='followThrough'?contact+1:contact+w.followThrough+1;
 if(!legacy&&a.phaseStartTick!==phaseStart)return null;
 const load=Math.max(1,Math.floor((contact-start)*.55));
 let phase,progress;
 if(tick<=start+load){phase='windup';progress=(tick-start)/load;}
 else if(tick<=contact){phase='contact';progress=(tick-start-load)/(contact-start-load);}
 else if(tick<=contact+w.followThrough){
  const age=tick-contact;
  // First punch retracts to guard within its legal follow-through, so the
  // second hand can load without a discontinuous pose or an extra clock.
  const follow=hasNext?Math.floor(w.followThrough/2):w.followThrough;
  if(age<=follow){phase='follow-through';progress=age/follow;}
  else{phase='recovery';progress=(age-follow)/(w.followThrough-follow);}
 }else{
  phase='recovery';progress=Math.min(1,(tick-contact-w.followThrough)/Math.max(1,a.endTick-1-contact-w.followThrough));
 }
 return {phase,progress,hand:a.hand,windowId,heading:Math.atan2(a.heading.x,a.heading.y)};
}
// A20 declares a separate single Earth recovery field in the selected run profile.
// Never infer a different duration from a short/invalid attack snapshot.
export function sampleGauntletWindowForSnapshot(snapshot,w,{renaissanceMotion=false}={}){
 const a=snapshot?.player?.attack;if(!a)return null;
 if((a.counterLeadTicks??0)>0&&snapshot.counter?.style!=='riposte')return null;
 const profile=snapshot.balanceProfile??'baseline';
 const compatible=renaissanceMotion&&renaissanceContract(snapshot);
 if(!['baseline','masteryTrial',...(compatible?['viabilityTrial','riposteTrial']:[])].includes(profile))return null;
 const earth=snapshot.elements?.find(e=>e.id==='earth');
 const combo=snapshot.skills?.find(s=>s.id==='doubleStrike');
 const explicitSingle=profile!=='baseline'&&a.element==='earth'&&a.doubleStrike===false;
 if(explicitSingle&&(!Number.isSafeInteger(earth?.singleExtraRecovery)||earth.singleExtraRecovery<0))return null;
 const extra=explicitSingle?earth.singleExtraRecovery:earth?.extraRecovery??0;
 return sampleGauntletWindow(a,snapshot.tick,w,extra,{allowZeroEarth:explicitSingle,
  comboDuration:combo?.duration??null,comboSecondContact:combo?.secondContact??null});
}
export function sampleBridgeboundDefense(previous,{player,tick,phase,reduced=false}){
 // Readiness is charge expiry, not a claim that the next hit was blocked.
 const guardReady=Number.isSafeInteger(player.guardUntil)&&player.guardUntil>tick;
 const wardReady=Number.isSafeInteger(player.wardUntil)&&player.wardUntil>tick;
 const same=previous?.tick===tick;
 // Paused A04 snapshots suppress guarding/warding flags. Keep the prior
 // sampled target on the same tick instead of turning a pause into motion.
 const target=same?previous.target:((phase===null||phase==='recovery')&&(player.guarding===true||player.warding===true)?1:0);
 const old=previous?.weight??0,dt=previous?Math.max(0,tick-previous.tick):1;
 const weight=same?old:old+Math.max(-dt/5,Math.min(dt/5,target-old));
 // Never obscure committed attack endpoints or the opposite-hand transition.
 const effective=phase===null?weight:phase==='recovery'?weight:0;
 const k=effective*(reduced?.35:1);
 return {state:{tick,target,weight},guardReady,wardReady,weight:effective,bodyY:-.4*k,pitch:-.035*k,wristOffsets:[[ -.035*k,.055*k,.025*k],[.035*k,.055*k,.025*k]]};
}
export function sampleBridgeboundGauntletFrame(previous,{snapshot,rules,joints,anchors,reactionState=null,idleHeading=0,scale=1,reduced=false,speed=0,world=Infinity,weightedChoreography=false,observedLocomotion=false,boundedFootwork=false,smoothAttackTurn=false,guardedGait=false,renaissanceMotion=false,feelFirst=false}={}){
  // Approved A01/A02 V1 read-only adapter. Unknown version/technique is unsupported.
  if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.weaponId!=='warGauntlets'||rules?.mode!=='bridgebound'||rules.version!==1||rules.weapon?.attackId!=='gauntletStraight')return null;
  if(snapshot.status!=='running')return null;
  const {runId,tick,player}=snapshot,w=rules.weapon;
  if(typeof runId!=='string'||!runId||!Number.isSafeInteger(tick)||tick<0||!Number.isFinite(rules.tickSeconds)||rules.tickSeconds<=0||
    !player||player.id!==0||![player.position?.x,player.position?.y,idleHeading].every(Number.isFinite))return null;
  const a=player.attack;
  let phase='guard',progress=0,hand='right',heading=idleHeading,windowId=null;
  if(a){
    const window=sampleGauntletWindowForSnapshot(snapshot,w,{renaissanceMotion});
    if(!window)return null;
    ({phase,progress,hand,heading,windowId}=window);
  }
  const element=a?(a.element??null):(snapshot.element??null);
  if(![null,'fire','earth'].includes(element))return null;
  const reset=previous?.runId!==runId||tick<(previous?.tick??0);
  if(typeof weightedChoreography!=='boolean'||!reset&&Boolean(previous?.weightedChoreography)!==weightedChoreography)return null;
  if(typeof observedLocomotion!=='boolean'||!reset&&Boolean(previous?.observedLocomotion)!==observedLocomotion)return null;
  if(typeof boundedFootwork!=='boolean'||boundedFootwork&&!observedLocomotion||!reset&&Boolean(previous?.boundedFootwork)!==boundedFootwork)return null;
  if(typeof smoothAttackTurn!=='boolean'||smoothAttackTurn&&!observedLocomotion||!reset&&Boolean(previous?.smoothAttackTurn)!==smoothAttackTurn)return null;
  if(typeof guardedGait!=='boolean'||guardedGait&&!observedLocomotion||!reset&&Boolean(previous?.guardedGait)!==guardedGait)return null;
  if(typeof renaissanceMotion!=='boolean'||renaissanceMotion&&(!observedLocomotion||!boundedFootwork||!validRenaissanceBounds(snapshot.bounds))||!reset&&Boolean(previous?.renaissanceMotion)!==renaissanceMotion)return null;
  if(typeof feelFirst!=='boolean'||feelFirst&&(!renaissanceMotion||!weightedChoreography||!guardedGait)||!reset&&Boolean(previous?.feelFirst)!==feelFirst)return null;
  const motionArgs={runId,tick,x:player.position.x,z:player.position.y,heading,attack:a??null,reduced,smoothAttackTurn};
  const focus=renaissanceMotion&&!a?renaissanceFocus(snapshot,reset?null:previous?.locomotion?.frame?.focusId):null;
  const motion=observedLocomotion?(renaissanceMotion?sampleRenaissanceMotion(reset?null:previous?.locomotion,{...motionArgs,focus}):sampleWarriorLocomotion(reset?null:previous?.locomotion,motionArgs)):null;
  if(observedLocomotion&&!motion)return null;
  if(motion)heading=motion.frame.heading;
  const gait=guardedGait?sampleWarriorGait(reset?null:previous?.gait,{runId,tick,x:player.position.x,z:player.position.y,attack:a??null,motion:motion.frame,reduced}):null;
  if(guardedGait&&!gait)return null;
  const defense=sampleBridgeboundDefense(reset?null:previous?.defense,{player,tick,phase:a?.phase??null,reduced});
  const poseVariant=a?.doubleStrike===true&&windowId===1?'followup':'standard';
  const poseInput={phase,progress,hand,reduced,variant:poseVariant};
  let cue=weightedChoreography?sampleWeightedGauntletPose({...poseInput,element}):sampleGauntletPose(poseInput);
  if(feelFirst)cue=feelFirstBoxer(cue,poseInput);
  const free=phase==='contact'?1-(progress*progress*(3-2*progress)):phase==='follow-through'?progress*progress*(3-2*progress):1;
  const supportWeight=reset?0:previous?.tick===tick?previous.feelSupportWeight??0:feelFirstSupport(previous?.kinematics?.feet);
  const authored=feelFirst?feelFirstLocomotion('warGauntlets',motion?.frame,{free,reduced,supportWeight}):null;
  // Attack-locked element and a restrained defense overlay; neither changes
  // the striking wrist at contact nor implies that mitigation was consumed.
  const accent=phase==='windup'?Math.sin(Math.PI*progress):phase==='follow-through'?Math.sin(Math.PI*progress):0;
  if(element==='earth')cue.bodyY-=.35*accent*(reduced?.35:1);
  if(element==='fire')cue.pitch+=.025*accent*(reduced?.35:1);
  cue.bodyY+=defense.bodyY+(motion?.frame.bodyY??0);cue.pitch+=defense.pitch+(motion?.frame.pitch??0);cue.roll+=motion?.frame.roll??0;
  if(authored){cue.bodyY+=authored.bodyY;cue.pitch+=authored.pitch;cue.roll+=authored.roll;}
  cue.wrists=cue.wrists.map((v,i)=>v.map((n,k)=>n+defense.wristOffsets[i][k]+(gait?.frame.wrists[i][k]??0)));
  // Existing C render-frame contract supports pitch/roll but not torso yaw.
  // Do not silently rotate the torso or root independently of the sockets.
  const reaction=renaissanceMotion&&a?.phase==='contact'?null:sampleBridgeboundReaction(reactionState,{runId,tick,actorId:0,heading,reduced,committed:!!a&&a.phase!=='recovery',feelFirst,weaponId:'warGauntlets'});
  const posture=sampleHumanoidPosture({joints,anchors,...(authored?{shoulderDeltas:authored.shoulderDeltas}:{}),body:{y:cue.bodyY+(reaction?.bodyY??0),pitch:cue.pitch+(reaction?.pitch??0),roll:cue.roll+(reaction?.roll??0),scale:[1,1,1]}});
  const length=posture.profile.upperArm+posture.profile.forearm;
  const handTargets=cue.wrists.map((v,i)=>{
    const delta=humanoidBodyVector(v.map(x=>x*length),posture.body);
    return posture.shoulders[i].map((x,k)=>x+delta[k]);
  });
  const solved=sampleHumanoidKinematics(reset?null:previous.kinematics,{
    ...posture,x:player.position.x,z:player.position.y,heading,scale,time:tick*rules.tickSeconds,
    world,speed:motion?.frame.speed??speed,stance:motion?.frame.stance,reduced,paused:snapshot.paused===true,handTargets,...(boundedFootwork?{footSolver:renaissanceMotion?renaissanceFootSolver(snapshot.bounds,{committed:!!a,feelFootprint:feelFirst?feelFirstFootprint('warGauntlets'):null}):stepWarriorFeet}:{})
  });
  return {state:{runId,tick,...(feelFirst?{feelFirst:true,feelSupportWeight:supportWeight}:{}),kinematics:solved.state,defense: defense.state,...(renaissanceMotion?{renaissanceMotion:true}:{}),...(weightedChoreography?{weightedChoreography:true}:{}),...(motion?{observedLocomotion:true,locomotion:motion.state}:{}),...(boundedFootwork?{boundedFootwork:true}:{}),...(smoothAttackTurn?{smoothAttackTurn:true}:{}),...(gait?{guardedGait:true,gait:gait.state}:{})},frame:{
    body:posture.body,heading,...(authored?{feelFirst:authored}:{}),arms:solved.pose.arms,legs:solved.pose.legs,unreachable:solved.pose.unreachable,
    element,guardReady:defense.guardReady,wardReady:defense.wardReady,defenseWeight:defense.weight,reactionEventId:reaction?.eventId??null,attackId:a?.id??null,windowId,hand:a?.hand??null,phase:a?.phase??null,posePhase:phase,poseProgress:progress,poseVariant,...(motion?{locomotion:motion.frame}:{}),...(gait?{gait:gait.frame}:{})
  }};
}
