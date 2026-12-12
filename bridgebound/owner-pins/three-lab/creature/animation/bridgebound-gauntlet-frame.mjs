// G15B02: candidate V1 adapter; renderer-only, no events, damage, time integration or root movement.
import {sampleGauntletPose} from './bridgebound-gauntlet-pose.mjs';
import {sampleHumanoidPosture,humanoidBodyVector} from './humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './humanoid-kinematics.mjs';
import {sampleBridgeboundReaction} from './bridgebound-reactions.mjs';
export function sampleGauntletWindow(a,tick,w){
 if(!a||a.definitionId!==w.attackId||!['right','left'].includes(a.hand)||
 ![w.windup,w.followThrough,w.duration,a.startTick,a.contactTick,a.endTick,a.id,tick].every(Number.isSafeInteger)||
 w.windup<2||w.followThrough<2||w.duration<=w.windup+w.followThrough||a.id<=0||a.startTick<0||tick<a.startTick||tick>=a.endTick||
 ![a.heading?.x,a.heading?.y].every(Number.isFinite)||Math.abs(Math.hypot(a.heading.x,a.heading.y)-1)>1e-5)return null;
 const legacy=a.windows===undefined;
 const first=a.startTick+w.windup;
 let windowId=0,start=a.startTick,contact=first,hasNext=false;
 if(legacy){
  if(a.windowId!==undefined||a.doubleStrike===true||a.contactTick!==first||a.endTick!==a.startTick+w.duration)return null;
 }else{
  const all=a.windows;
  if(!Array.isArray(all)||typeof a.doubleStrike!=='boolean'||all.length!==(a.doubleStrike?2:1)||
    all[0]?.windowId!==0||all[0].tick!==first||!['left','right'].includes(all[0].hand))return null;
  if(a.doubleStrike){
   const second=all[1],nextStart=first+w.followThrough+1;
   if(second?.windowId!==1||second.hand===all[0].hand||!['left','right'].includes(second.hand)||
     !Number.isSafeInteger(second.tick)||second.tick-nextStart<2||a.endTick<=second.tick+w.followThrough+1)return null;
   if(tick>=nextStart){windowId=1;start=nextStart;contact=second.tick;}else hasNext=true;
  }else if(a.endTick!==a.startTick+w.duration)return null;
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
export function sampleBridgeboundGauntletFrame(previous,{snapshot,rules,joints,anchors,reactionState=null,idleHeading=0,scale=1,reduced=false,speed=0,world=Infinity}={}){
  // Approved A01/A02 V1 read-only adapter. Unknown version/technique is unsupported.
  if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.weaponId!=='warGauntlets'||rules?.mode!=='bridgebound'||rules.version!==1||rules.weapon?.attackId!=='gauntletStraight')return null;
  if(snapshot.status!=='running')return null;
  const {runId,tick,player}=snapshot,w=rules.weapon;
  if(typeof runId!=='string'||!runId||!Number.isSafeInteger(tick)||tick<0||!Number.isFinite(rules.tickSeconds)||rules.tickSeconds<=0||
    !player||player.id!==0||![player.position?.x,player.position?.y,idleHeading].every(Number.isFinite))return null;
  const a=player.attack;
  let phase='guard',progress=0,hand='right',heading=idleHeading,windowId=null;
  if(a){
    const window=sampleGauntletWindow(a,tick,w);
    if(!window)return null;
    ({phase,progress,hand,heading,windowId}=window);
  }
  const cue=sampleGauntletPose({phase,progress,hand,reduced});
  // Existing C render-frame contract supports pitch/roll but not torso yaw.
  // Do not silently rotate the torso or root independently of the sockets.
  const reaction=sampleBridgeboundReaction(reactionState,{runId,tick,actorId:0,heading,reduced,committed:!!a&&a.phase!=='recovery'});
  const posture=sampleHumanoidPosture({joints,anchors,body:{y:cue.bodyY+(reaction?.bodyY??0),pitch:cue.pitch+(reaction?.pitch??0),roll:cue.roll+(reaction?.roll??0),scale:[1,1,1]}});
  const length=posture.profile.upperArm+posture.profile.forearm;
  const handTargets=cue.wrists.map((v,i)=>{
    const delta=humanoidBodyVector(v.map(x=>x*length),posture.body);
    return posture.shoulders[i].map((x,k)=>x+delta[k]);
  });
  const reset=previous?.runId!==runId||tick<(previous?.tick??0);
  const solved=sampleHumanoidKinematics(reset?null:previous.kinematics,{
    ...posture,x:player.position.x,z:player.position.y,heading,scale,time:tick*rules.tickSeconds,
    world,speed,reduced,paused:snapshot.paused===true,handTargets
  });
  return {state:{runId,tick,kinematics:solved.state},frame:{
    body:posture.body,heading,arms:solved.pose.arms,legs:solved.pose.legs,unreachable:solved.pose.unreachable,
    reactionEventId:reaction?.eventId??null,attackId:a?.id??null,windowId,hand:a?.hand??null,phase:a?.phase??null,posePhase:phase,poseProgress:progress
  }};
}
