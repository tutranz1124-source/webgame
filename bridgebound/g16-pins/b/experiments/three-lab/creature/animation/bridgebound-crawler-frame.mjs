// G15B06: active crawler world-space solved pose, no simulation authority.
import {renaissanceCrawlerRules} from './bridgebound-renaissance-contract.mjs';
import {sampleRenaissanceMotion,stepRenaissanceFeet} from './bridgebound-renaissance-motion.mjs';
import {stepFeet,solveTwoLink} from '../../ik.mjs';
import {sampleBridgeboundReaction} from './bridgebound-reactions.mjs';
export function sampleCrawlerJaw({phase,progress=0,reduced=false}={}){
 if(!['windup','contact','followThrough','recovery','stagger','idle','move'].includes(phase)||!Number.isFinite(progress)||progress<0||progress>1)return 0;
 const smooth=t=>t*t*(3-2*t);
 // Open in anticipation, snap mostly closed at the real contact tick.
 // No jaw strike or timing authority; stagger cancels the bite channel.
 let open=0;
 if(phase==='windup')open=progress<=.7?smooth(progress/.7):1-.84*smooth((progress-.7)/.3);
 else if(phase==='contact')open=.16;
 else if(phase==='followThrough')open=.16*(1-smooth(progress));
 else if(phase==='stagger')open=.22*(1-smooth(progress));
 return open*(reduced?.45:1);
}
export function sampleBridgeboundCrawler(previous,{snapshot,actorId,rules,reactionState=null,idleHeading=0,scale=.65,reduced=false,renaissanceMotion=false,renaissanceCrawlerFootwork=false,renaissanceCrawlerCompactGait=false,renaissanceCrawlerContinuousGait=false,feelFirst=false}={}){
 const a=snapshot?.creatures?.find(c=>c.id===actorId),r=renaissanceMotion?renaissanceCrawlerRules(snapshot,a?.attack,rules?.crawler):rules?.crawler,tick=snapshot?.tick;
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.status!=='running'||typeof snapshot.runId!=='string'||!snapshot.runId||
 !Number.isSafeInteger(tick)||tick<0||!Number.isSafeInteger(actorId)||actorId<=0||!a||a.state!=='active'||a.targetable!==true||!(a.hp>0)||
 rules?.mode!=='bridgebound'||rules.version!==1||r?.id!=='abyssCrawler'||!Number.isFinite(rules.tickSeconds)||rules.tickSeconds<=0||
 typeof renaissanceMotion!=='boolean'||typeof renaissanceCrawlerFootwork!=='boolean'||typeof renaissanceCrawlerContinuousGait!=='boolean'||renaissanceCrawlerContinuousGait&&!renaissanceCrawlerCompactGait||typeof renaissanceCrawlerCompactGait!=='boolean'||renaissanceCrawlerCompactGait&&(!renaissanceMotion||renaissanceCrawlerFootwork)||renaissanceCrawlerFootwork&&!renaissanceMotion||renaissanceMotion&&a.species!=='abyssCrawler'||
 ![a.position?.x,a.position?.y,idleHeading,scale].every(Number.isFinite)||scale<.55||scale>.8)return null;
 if(typeof feelFirst!=='boolean'||feelFirst&&!renaissanceCrawlerContinuousGait)return null;
 const b=snapshot.bounds;
 if(![b?.minX,b?.maxX,b?.minZ,b?.maxZ].every(Number.isFinite)||b.minX>=b.maxX||b.minZ>=b.maxZ||a.position.x<b.minX||a.position.x>b.maxX||a.position.y<b.minZ||a.position.y>b.maxZ)return null;
 const old=previous?.runId===snapshot.runId&&previous.actorId===actorId&&previous.tick<=tick&&previous.scale===scale?previous:null;
 if(old&&(Boolean(old.renaissanceMotion)!==renaissanceMotion||Boolean(old.renaissanceCrawlerFootwork)!==renaissanceCrawlerFootwork||Boolean(old.renaissanceCrawlerCompactGait)!==renaissanceCrawlerCompactGait||Boolean(old.renaissanceCrawlerContinuousGait)!==renaissanceCrawlerContinuousGait||Boolean(old.feelFirst)!==feelFirst))return null;
 const x=a.position.x,z=a.position.y,dx=old?x-old.x:0,dz=old?z-old.z:0;
 const elapsed=old?tick-old.tick:0,travel=Math.hypot(dx,dz),maxTravel=Math.max(2.5,(r.speed??54)*rules.tickSeconds);
 // Direct positive hero receipts can move a crawler farther than its normal
 // one-tick gait budget. Only classify a bounded, aligned, current receipt;
 // generic teleports, stale receipts and ordinary locomotion keep old rules.
 const hit=feelFirst&&reactionState?.runId===snapshot.runId&&reactionState.tick===tick?reactionState.hits.find(h=>h.targetId===actorId&&h.sourceId===0&&h.tick===tick):null;
 const impactDisplacement=Boolean(feelFirst&&old&&(elapsed===0?old.impactDisplacement:elapsed===1&&hit&&travel>maxTravel+1e-6&&travel<=maxTravel+5&&dx*hit.dx+dz*hit.dz>=.8*travel));
 const speed=impactDisplacement?0:elapsed>0?Math.min(5,travel/elapsed/scale):old?.speed??0;
 let yaw=impactDisplacement?old.motionInputHeading??old.yaw:travel>1e-6?Math.atan2(dx,dz):old?.yaw??idleHeading;
 let phase='idle',attackId=null,attackProgress=0,drive=0,load=0;
 const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
 const staggerUntil=a.staggerUntil??0;
 if(!Number.isSafeInteger(staggerUntil)||staggerUntil<0)return null;
 const stagger=tick<staggerUntil;
 if(stagger){
  if(a.attack!==null||!Number.isSafeInteger(r.interruptRecovery)||r.interruptRecovery<=0||staggerUntil-tick>r.interruptRecovery)return null;
  phase='stagger';attackProgress=1-(staggerUntil-tick)/r.interruptRecovery;
 }else if(a.attack){
  const q=a.attack;
  if(q.definitionId!=='crawlerBite'||q.targetId!==0||q.hand!==null||!Number.isSafeInteger(q.id)||q.id<=0||
    ![q.startTick,q.contactTick,q.endTick,r.windup,r.followThrough,r.duration].every(Number.isSafeInteger)||r.windup<2||r.followThrough<1||r.duration<=r.windup+r.followThrough||
    q.contactTick!==q.startTick+r.windup||q.endTick!==q.startTick+r.duration||tick<q.startTick||tick>=q.endTick||
    ![q.heading?.x,q.heading?.y].every(Number.isFinite)||Math.abs(Math.hypot(q.heading.x,q.heading.y)-1)>1e-5)return null;
  const age=tick-q.startTick,expected=age<r.windup?'windup':age===r.windup?'contact':age<=r.windup+r.followThrough?'followThrough':'recovery';
  if(q.phase!==expected)return null;
  phase=expected;attackId=q.id;yaw=Math.atan2(q.heading.x,q.heading.y);
  const gather=Math.floor(r.windup*.55);
  if(age<=gather){load=smooth(age/gather);attackProgress=age/r.windup;}
  else if(age<=r.windup){drive=smooth((age-gather)/(r.windup-gather));load=1-drive;attackProgress=age/r.windup;}
  else if(age<=r.windup+r.followThrough){attackProgress=(age-r.windup)/r.followThrough;drive=1-.65*smooth(attackProgress);}
  else{attackProgress=(age-r.windup-r.followThrough)/Math.max(1,r.duration-1-r.windup-r.followThrough);drive=.35*(1-smooth(attackProgress));}
 }else if(speed>1e-6)phase='move';
 // Preserve the original input heading on a repeated presentation sample.
 // The solved visual yaw may differ from travel heading while turning.
 if(renaissanceCrawlerContinuousGait&&old&&elapsed===0&&travel===0&&!a.attack)yaw=old.motionInputHeading??yaw;
 const motionInputHeading=yaw;
 const motion=renaissanceMotion?sampleRenaissanceMotion(old?.motion,{runId:snapshot.runId,tick,x,z,heading:yaw,attack:a.attack,reduced,maxTravel,impactDisplacement}):null;
 if(renaissanceMotion&&!motion)return null;
 if(motion)yaw=motion.frame.heading;
 const reaction=renaissanceMotion&&phase==='contact'?null:sampleBridgeboundReaction(reactionState,{runId:snapshot.runId,tick,actorId,heading:yaw,reduced,committed:attackId!==null&&phase!=='recovery',feelFirst});
 // C crawler body supports pitch only. Side recoil moves arms, not actor root.
 const gain=reduced?.45:1,stun=stagger?1-smooth(attackProgress):0;
 const movementWeight=motion?.frame.motionWeight??0,braking=motion?.frame.mode==='stop';
 const accent=feelFirst?gain*(-.065*load+.065*drive*(1-drive)-.055*stun+.035*movementWeight*(braking?-1:1)):0;
 const pitch=gain*(.28*drive-.12*load-.20*stun+.035*Math.min(motion?motion.frame.blendedSpeed/5:speed,1))+(reaction?.pitch??0)+accent;
 const root=[x,0,z],c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const world=(v,body=true)=>{
  const [lx,ly,lz]=v.map(n=>n*scale),Y=body?cp*ly-sp*lz:ly,Z=body?sp*ly+cp*lz:lz;
  return [x+c*lx+s*Z,Y,z-s*lx+c*Z];
 };
 const time=tick*rules.tickSeconds;
 // Same-tick render/pause does not advance feet or resample movement.
 const footInput={x,z,heading:yaw,scale,t:time,count:4,speed,world:Infinity,reduced,quadrupedCompact:renaissanceCrawlerCompactGait,quadrupedContinuous:renaissanceCrawlerContinuousGait};
 // A missed simulation sample is not a continuous planted-foot trajectory.
 const priorFeet=renaissanceCrawlerContinuousGait&&elapsed>1?undefined:old?.feet;
 const feet=old&&elapsed===0&&travel===0&&old.yaw===yaw?old.feet:renaissanceCrawlerFootwork?stepRenaissanceFeet(priorFeet,footInput,b,{committed:!!a.attack}):stepFeet(priorFeet,footInput);
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const solve=(v,target,side,arm)=>{
  const start=world(v),pole=[c*side-s*.35,0,-s*side-c*.35];
  const q=solveTwoLink(start,target,pole,(arm?16:15)*scale,(arm?12:16)*scale,1);
  return {root:start,joint:q.knee,end:q.foot,target,clamped:q.clamped};
 };
 const arms=[1,-1].map(side=>{
  const spread=(reaction?.roll??0)*side*(feelFirst?12:8);
  const carry=feelFirst&&phase==='move'?(side===1?1:-1)*(feet.group===0?1:feet.group===1?-1:0)*movementWeight*gain:0;
  return solve([side*9,25,1],world([side*(16-4*drive+3*load+3*stun)+spread,15+5*drive+3*stun+carry,4+12*drive-4*load-3*stun+1.2*carry]),side,true);
 });
 const legs=[1,-1,1,-1].map((side,i)=>{
  const f=feet.feet[i],target=[clamp(f.x,b.minX,b.maxX),Math.max(0,f.y),clamp(f.z,b.minZ,b.maxZ)];
  return solve([side*6,17,5-Math.floor(i/2)*8],target,side,false);
 });
 return {state:{runId:snapshot.runId,actorId,tick,x,z,yaw,scale,feet,speed,...(feelFirst?{feelFirst:true}:{}),...(motion?{renaissanceMotion:true,motion:motion.state,...(renaissanceCrawlerFootwork?{renaissanceCrawlerFootwork:true}:{}),...(renaissanceCrawlerCompactGait?{renaissanceCrawlerCompactGait:true}:{}),...(renaissanceCrawlerContinuousGait?{renaissanceCrawlerContinuousGait:true,motionInputHeading,...(impactDisplacement?{impactDisplacement:true}:{})}:{})}:{})},frame:{runId:snapshot.runId,actorId,root,yaw,pitch,scale,arms,legs,phase,attackId,attackProgress,jawOpen:sampleCrawlerJaw({phase,progress:feelFirst&&phase==='windup'?Math.pow(attackProgress,1.18):attackProgress,reduced}),staggerUntil,...(motion?{locomotion:motion.frame}:{}),reactionEventId:reaction?.eventId??null,...(impactDisplacement?{impactDisplacement:true}:{}),unreachable:[...arms,...legs].filter(q=>q.clamped).length}};
}
