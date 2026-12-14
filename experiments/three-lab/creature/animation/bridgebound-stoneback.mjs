// G15B12: Stoneback pose intent, not a solved rig or gameplay controller.
// C owns mesh, socket transforms, physical clearance and IK adaptation.
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function sampleBridgeboundStoneback(previous,{snapshot,actorId,rules,guardianPatterns=null,reduced=false,idleHeading=0}={}){
 const a=snapshot?.creatures?.find(x=>x.id===actorId),tick=snapshot?.tick;
 if(snapshot?.mode!=='bridgebound'||snapshot.version!==1||snapshot.status!=='running'||
 typeof snapshot.runId!=='string'||!snapshot.runId||!Number.isSafeInteger(tick)||tick<0||
 !Number.isSafeInteger(actorId)||actorId<=0||a?.species!=='stoneback'||a.state!=='active'||a.targetable!==true||
 !Number.isFinite(a.hp)||a.hp<=0||rules?.id!=='stoneback'||rules.attackId!=='stonebackSlam'||
 ![a.position?.x,a.position?.y,idleHeading].every(Number.isFinite)||
 ![rules.windup,rules.followThrough,rules.duration,rules.interruptRecovery].every(Number.isSafeInteger)||
 rules.windup<2||rules.followThrough<1||rules.duration<=rules.windup+rules.followThrough+1||rules.interruptRecovery<1)return null;
 const b=snapshot.bounds,x=a.position.x,z=a.position.y;
 if(![b?.minX,b?.maxX,b?.minZ,b?.maxZ].every(Number.isFinite)||x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)return null;
 const old=previous?.runId===snapshot.runId&&previous.actorId===actorId&&previous.tick<=tick?previous:null;
 const dx=old?x-old.x:0,dz=old?z-old.z:0,travel=Math.hypot(dx,dz);
 let yaw=travel>1e-6?Math.atan2(dx,dz):old?.yaw??idleHeading;
 let phase='idle',progress=0,attackId=null,brace=0,raise=0,slam=0,exposed=0,stagger=0,step=0;
 let pattern=null,commitment=null;
 const until=a.staggerUntil;
 if(!Number.isSafeInteger(until)||until<0)return null;
 if(tick<until){
  if(a.attack!==null||until-tick>rules.interruptRecovery)return null;
  phase='stagger';progress=1-(until-tick)/rules.interruptRecovery;stagger=1-smooth(progress);
 }else if(a.attack){
  const q=a.attack,age=tick-q.startTick;
  // A27 pattern is locked by the core at attack start, never inferred from current HP.
  const patterned=a.guardian===true&&['guardianPatternPractice','guardianPatternTrial'].includes(snapshot.finale?.profile)&&snapshot.finale.actorId===actorId;
  if(patterned){
   if(!['heavy','quick'].includes(q.guardianPattern)||!guardianPatterns||!Object.hasOwn(guardianPatterns,q.guardianPattern))return null;
   pattern=q.guardianPattern;
  }else if(q.guardianPattern!==undefined)return null;
  const timing=pattern?guardianPatterns[pattern]:rules,w=timing.windup,f=timing.followThrough,d=timing.duration;
  if(![w,f,d].every(Number.isSafeInteger)||w<2||f<1||d<=w+f+1||timing.attackId!==rules.attackId)return null;
  if(pattern){
   if(q.windowId!==0||q.windows?.length!==1||q.windows[0].windowId!==0||q.windows[0].tick!==q.contactTick||q.windows[0].damage!==timing.damage)return null;
   commitment=JSON.stringify([q.id,pattern,q.startTick,q.contactTick,q.endTick,q.heading?.x,q.heading?.y]);
   if(old?.attackId===q.id&&old.commitment!==commitment)return null;
  }
  if(q.definitionId!==rules.attackId||q.targetId!==0||q.hand!==null||!Number.isSafeInteger(q.id)||q.id<=0||
  ![q.startTick,q.contactTick,q.endTick].every(Number.isSafeInteger)||age<0||age>=d||
  q.contactTick!==q.startTick+w||q.endTick!==q.startTick+d||
  ![q.heading?.x,q.heading?.y].every(Number.isFinite)||Math.abs(Math.hypot(q.heading.x,q.heading.y)-1)>1e-5)return null;
  phase=age<w?'windup':age===w?'contact':age<=w+f?'followThrough':'recovery';
  if(q.phase!==phase)return null;
  if(pattern&&q.phaseStartTick!==(phase==='windup'?q.startTick:phase==='contact'?q.contactTick:phase==='followThrough'?q.contactTick+1:q.contactTick+f+1))return null;
  yaw=Math.atan2(q.heading.x,q.heading.y);attackId=q.id;
  const gather=Math.floor(w*(pattern==='heavy'?.75:pattern==='quick'?.45:.7));
  if(age<w){progress=age/w;brace=smooth(age/gather);raise=age<=gather?brace:1-smooth((age-gather)/(w-gather));slam=age<=gather?0:smooth((age-gather)/(w-gather));}
  else if(age===w){progress=1;brace=1;slam=1;}
  else if(age<=w+f){progress=(age-w)/f;brace=1-.65*smooth(progress);slam=1-.55*smooth(progress);exposed=smooth(progress);}
  else{progress=(age-w-f)/(d-1-w-f);const settle=1-smooth(progress);brace=.35*settle;slam=.45*settle;exposed=settle;}
 }else if(travel>1e-6||(old?.tick===tick&&old?.phase==='move')){
  phase='move';step=old?.tick===tick?old.step:Math.min(1,travel/Math.max(1,tick-(old?.tick??tick)));
 }else if(a.readySince!==null&&Number.isSafeInteger(a.readySince)&&a.readySince<=tick){phase='waiting';brace=.25;}
 // Heavy is a sustained full overhead load; quick uses a tighter arm lift.
 if(pattern==='quick')raise*=.68;
 const gain=reduced?.45:1;
 return {state:{runId:snapshot.runId,actorId,tick,x,z,yaw,phase,step,...(pattern?{attackId,commitment}:{})},frame:{
 runId:snapshot.runId,actorId,tick,root:[x,0,z],yaw,phase,progress,attackId,...(pattern?{guardianPattern:pattern}:{}),
 // Dimensionless local channels; never drive collision, hit or root movement.
 brace:brace*gain,armRaise:raise*gain,slamDrive:slam*gain,recoveryExposure:exposed*gain,
 stagger:stagger*gain,step:step*gain,jawOpen:0}};
}
