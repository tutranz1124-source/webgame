// G15B02: candidate V1 adapter; renderer-only, no events, damage, time integration or root movement.
import {sampleGauntletPose} from './bridgebound-gauntlet-pose.mjs';
import {sampleHumanoidPosture,humanoidBodyVector} from './humanoid-posture.mjs';
import {sampleHumanoidKinematics} from './humanoid-kinematics.mjs';
import {sampleBridgeboundReaction} from './bridgebound-reactions.mjs';
export function sampleBridgeboundGauntletFrame(previous,{snapshot,rules,joints,anchors,reactionState=null,idleHeading=0,scale=1,reduced=false,speed=0,world=Infinity}={}){
  // Candidate A01 V1 read-only adapter. Unknown version/technique is unsupported.
  if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.weaponId!=='warGauntlets'||rules?.mode!=='bridgebound'||rules.version!==1||rules.weapon?.attackId!=='gauntletStraight')return null;
  if(snapshot.status!=='running')return null;
  const {runId,tick,player}=snapshot,w=rules.weapon;
  if(typeof runId!=='string'||!runId||!Number.isSafeInteger(tick)||tick<0||!Number.isFinite(rules.tickSeconds)||rules.tickSeconds<=0||
    !player||player.id!==0||![player.position?.x,player.position?.y,idleHeading].every(Number.isFinite))return null;
  const a=player.attack;
  let phase='guard',progress=0,hand='right',heading=idleHeading;
  if(a){
    const {windup,followThrough,duration}=w;
    if(a.definitionId!==w.attackId||!['right','left'].includes(a.hand)||![windup,followThrough,duration,a.startTick,a.contactTick,a.endTick,a.id].every(Number.isSafeInteger)||
      windup<2||followThrough<1||duration<=windup+followThrough||a.id<=0||a.startTick<0||a.contactTick!==a.startTick+windup||a.endTick!==a.startTick+duration||
      ![a.heading?.x,a.heading?.y].every(Number.isFinite)||Math.abs(Math.hypot(a.heading.x,a.heading.y)-1)>1e-5)return null;
    const age=tick-a.startTick;
    if(age<0||age>=duration)return null;
    const expected=age<windup?'windup':age===windup?'contact':age<=windup+followThrough?'followThrough':'recovery';
    if(a.phase!==expected)return null;
    heading=Math.atan2(a.heading.x,a.heading.y);hand=a.hand;
    // A owns the contact tick. Split ONLY the visual windup into loading and
    // acceleration, reaching extension precisely on that tick (hit OR miss).
    const load=Math.max(1,Math.floor(windup*.55));
    if(age<=load){phase='windup';progress=age/load;}
    else if(age<=windup){phase='contact';progress=(age-load)/(windup-load);}
    else if(age<=windup+followThrough){phase='follow-through';progress=(age-windup)/followThrough;}
    else{phase='recovery';progress=(age-windup-followThrough)/(duration-windup-followThrough);}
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
    reactionEventId:reaction?.eventId??null,attackId:a?.id??null,hand:a?.hand??null,phase:a?.phase??null,posePhase:phase,poseProgress:progress
  }};
}
