// G15B12: Stoneback pose intent, not a solved rig or gameplay controller.
// C owns mesh, socket transforms, physical clearance and IK adaptation.
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function sampleBridgeboundStoneback(previous,{snapshot,actorId,rules,reduced=false,idleHeading=0,feelFirst=false}={}){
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
 if(typeof feelFirst!=='boolean'||old&&Boolean(old.feelFirst)!==feelFirst)return null;
 const dx=old?x-old.x:0,dz=old?z-old.z:0,travel=Math.hypot(dx,dz);
 let yaw=travel>1e-6?Math.atan2(dx,dz):old?.yaw??idleHeading;
 let phase='idle',progress=0,attackId=null,brace=0,raise=0,slam=0,exposed=0,stagger=0,step=0;
 const until=a.staggerUntil;
 if(!Number.isSafeInteger(until)||until<0)return null;
 if(tick<until){
  if(a.attack!==null||until-tick>rules.interruptRecovery)return null;
  phase='stagger';progress=1-(until-tick)/rules.interruptRecovery;stagger=1-smooth(progress);
 }else if(a.attack){
  const q=a.attack,age=tick-q.startTick,w=rules.windup,f=rules.followThrough,d=rules.duration;
  if(q.definitionId!==rules.attackId||q.targetId!==0||q.hand!==null||!Number.isSafeInteger(q.id)||q.id<=0||
  ![q.startTick,q.contactTick,q.endTick].every(Number.isSafeInteger)||age<0||age>=d||
  q.contactTick!==q.startTick+w||q.endTick!==q.startTick+d||
  ![q.heading?.x,q.heading?.y].every(Number.isFinite)||Math.abs(Math.hypot(q.heading.x,q.heading.y)-1)>1e-5)return null;
  phase=age<w?'windup':age===w?'contact':age<=w+f?'followThrough':'recovery';
  if(q.phase!==phase)return null;
  yaw=Math.atan2(q.heading.x,q.heading.y);attackId=q.id;
  const gather=Math.floor(w*.7);
  if(age<w){progress=age/w;brace=smooth(age/gather);raise=age<=gather?brace:1-smooth((age-gather)/(w-gather));slam=age<=gather?0:smooth((age-gather)/(w-gather));}
  else if(age===w){progress=1;brace=1;slam=1;}
  else if(age<=w+f){progress=(age-w)/f;brace=1-.65*smooth(progress);slam=1-.55*smooth(progress);exposed=smooth(progress);}
  else{progress=(age-w-f)/(d-1-w-f);const settle=1-smooth(progress);brace=.35*settle;slam=.45*settle;exposed=settle;}
 }else if(travel>1e-6||(old?.tick===tick&&old?.phase==='move')){
  phase='move';step=old?.tick===tick?old.step:Math.min(1,travel/Math.max(1,tick-(old?.tick??tick)));
 }else if(a.readySince!==null&&Number.isSafeInteger(a.readySince)&&a.readySince<=tick){phase='waiting';brace=.25;}
 // Opt-in original heavy choreography, driven solely by the committed phase.
 // Full extension/contact remains the exact previous key. Hold the load longer,
 // then drive through the last windup segment; recover with a damped settle.
 if(feelFirst){
  if(phase==='windup'){
   const load=smooth(progress/.48),drive=smooth((progress-.70)/.30);
   brace=.78*load+.22*drive;raise=load*(1-drive);slam=drive;
  }else if(phase==='followThrough'){
   const release=smooth(progress);
   brace=1-.65*release;slam=1-.55*release;exposed=release;
  }else if(phase==='recovery'){
   const settle=1-smooth(progress);
   brace=.35*settle;slam=.45*settle;exposed=settle;
  }else if(phase==='move'){
   brace=.16*step;
  }
 }
 const gain=reduced?.45:1;
 return {state:{runId:snapshot.runId,actorId,tick,x,z,yaw,phase,step,...(feelFirst?{feelFirst:true}:{})},frame:{
 runId:snapshot.runId,actorId,tick,root:[x,0,z],yaw,phase,progress,attackId,
 // Dimensionless local channels; never drive collision, hit or root movement.
 brace:brace*gain,armRaise:raise*gain,slamDrive:slam*gain,recoveryExposure:exposed*gain,
 stagger:stagger*gain,step:step*gain,jawOpen:0}};
}
