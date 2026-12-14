// G16 B: presentation-only observed locomotion and rectangular ground contacts.
// No root motion, gameplay facing/target selection, damage or wall-clock integration.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
const smooth=v=>{const u=clamp(v,0,1);return u*u*(3-2*u);};
export const RENAISSANCE_MOTION=Object.freeze({micro:.12,walk:1.55,turn:.18,riposteTurn:.27,maxTravel:2.5,footStep:6,focusRange:112});
export function validRenaissanceBounds(b){return [b?.minX,b?.maxX,b?.minZ,b?.maxZ].every(Number.isFinite)&&b.minX<b.maxX&&b.minZ<b.maxZ;}
// Cosmetic nearest-threat facing only; no target selection or attack input.
export function renaissanceFocus(snapshot,previousId=null,range=RENAISSANCE_MOTION.focusRange){
 const p=snapshot?.player?.position;if(![p?.x,p?.y,range].every(Number.isFinite)||range<=0)return null;
 const rows=(snapshot.creatures??[]).filter(a=>a.state==='active'&&a.targetable===true&&a.hp>0&&[a.position?.x,a.position?.y].every(Number.isFinite))
 .map(a=>({id:a.id,dx:a.position.x-p.x,dz:a.position.y-p.y})).map(a=>({...a,d:Math.hypot(a.dx,a.dz)})).filter(a=>a.d>1e-6&&a.d<=range).sort((a,b)=>a.d-b.d||a.id-b.id);
 const nearest=rows[0],old=rows.find(a=>a.id===previousId),a=old&&old.d<=nearest.d*1.2+4?old:nearest;
 return a?{id:a.id,heading:Math.atan2(a.dx,a.dz)}:null;
}
export function sampleRenaissanceMotion(previous,{runId,tick,x,z,heading,attack=null,reduced=false,focus=null,maxTravel=2.5,impactDisplacement=false}={}){
 if(typeof runId!=='string'||!runId||!Number.isSafeInteger(tick)||tick<0||![x,z,heading,maxTravel].every(Number.isFinite)||maxTravel<=0||typeof reduced!=='boolean'||typeof impactDisplacement!=='boolean'||
 attack!==null&&(!Number.isSafeInteger(attack.id)||attack.id<=0||!['windup','contact','followThrough','recovery'].includes(attack.phase)||
 !Number.isSafeInteger(attack.contactTick)||attack.phase==='windup'&&attack.contactTick<=tick)||
 focus!==null&&(!Number.isSafeInteger(focus.id)||!Number.isFinite(focus.heading)))return null;
 const key=JSON.stringify([x,z,heading,attack?.id??null,attack?.phase??null,attack?.contactTick??null,attack?.windowId??null,focus,reduced,maxTravel,...(impactDisplacement?[true]:[])]);
 const old=previous?.runId===runId&&tick>=previous.tick&&tick-previous.tick<=1?previous:null;
 if(old?.tick===tick)return old.key===key?{state:old,frame:old.frame}:null;
 const dx=old?x-old.x:0,dz=old?z-old.z:0,d=Math.hypot(dx,dz),continuous=!!old&&(impactDisplacement||d<=maxTravel+1e-6),travel=continuous&&!impactDisplacement?d:0;
 // A confirmed external displacement is not an authored gait step. Keep
 // the observed world root, previous visual turn and stride continuity;
 // committed attack heading still takes precedence below.
 const moving=travel>RENAISSANCE_MOTION.micro;
 const target=attack?heading:focus?.heading??(moving?Math.atan2(dx,dz):continuous?old.frame.targetHeading:heading);
 const start=continuous?old.frame.heading:target,delta=wrap(target-start),committed=!!attack&&attack.phase!=='windup';
 const budget=attack?.counterLeadTicks===6&&attack.windowId===0?RENAISSANCE_MOTION.riposteTurn:RENAISSANCE_MOTION.turn;
 const step=committed?delta:clamp(delta,-budget,budget),visual=committed?heading:wrap(start+step);
 const raw=clamp(travel/maxTravel*5,0,5),oldSpeed=continuous?old.frame.blendedSpeed:0;
 const blendedSpeed=oldSpeed+clamp(raw-oldSpeed,-.85,.85);
 const weight=clamp((continuous?old.frame.motionWeight:0)+(moving?1:-1)/6,0,1);
 const localX=moving?(Math.cos(visual)*dx-Math.sin(visual)*dz)/travel:0,localZ=moving?(Math.sin(visual)*dx+Math.cos(visual)*dz)/travel:0;
 const stride=continuous?(old.frame.stridePhase+(moving&&!attack?travel*.19:0))%(2*Math.PI):0;
 const mode=attack?attack.phase==='recovery'?'recovery':moving?'stepIn':'attack':moving?(weight<.5?'start':Math.abs(localX)>.72?'strafe':localZ<-.55?'backstep':travel<.45?'adjust':travel<RENAISSANCE_MOTION.walk?'walk':'run'):weight>0?'stop':Math.abs(step)>.035?'pivot':'idle';
 const gain=reduced?0:1,free=attack?0:1,moveGain=free*weight*gain;
 const bodyY=-.16*moveGain+.055*Math.sin(stride*2)*moveGain+(mode==='idle'?.045*Math.sin(tick*.035)*gain:0);
 const frame={heading:visual,targetHeading:target,authoritativeHeading:attack?heading:null,speed:moving?raw:0,blendedSpeed,moving,motionWeight:weight,stridePhase:stride,mode,localX,localZ,travel,focusId:focus?.id??null,
 stance:{brace:attack?attack.phase==='recovery'?.4:.75:.15*weight,weightShift:free*clamp(localX*weight*.45,-.65,.65)},angularStep:step,attackAlignment:committed&&Math.abs(delta)>budget+1e-9,
 deadlineCorrection:committed&&Math.abs(delta)>budget+1e-9,turnBudget:budget,remaining:wrap(target-visual),turningWindup:attack?.phase==='windup'&&Math.abs(step)>1e-9,
 bodyY,pitch:free*.028*localZ*moveGain,roll:-free*.038*localX*moveGain};
 const state={runId,tick,x,z,key,frame};return {state,frame};
}
// One alternating biped foot or quadruped diagonal group swings at a time.
// Real deck rectangle clamps contact targets; an already planted foot is never dragged.
export function stepRenaissanceFeet(previous,input,bounds,{committed=false,maxTravel=2.5,feelFootprint=null}={}){
 const {x,z,heading,scale,t,count,speed=0,reduced=false,biped,stance}=input;
 if(!validRenaissanceBounds(bounds)||![x,z,heading,scale,t,speed,maxTravel].every(Number.isFinite)||scale<=0||maxTravel<=0||
 ![2,4].includes(count)||count===2&&!biped)throw RangeError('Invalid renaissance ground contract');
 const key=JSON.stringify([count,biped??null,scale,bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ,feelFootprint??null]),c=Math.cos(heading),s=Math.sin(heading);
 const groupFor=i=>(i%2+Math.floor(i/2))%2;
 const brace=clamp(stance?.brace??0,0,1),weight=clamp(stance?.weightShift??0,-.65,.65);
 // Classic C boot local envelope: half-width 3.354, front <=7.6 from
 // solved foot including +1.4 boot-center offset. Nine units conservatively
 // covers any yaw (including pivots while planted); never drag planted feet.
 const margin=count===2&&feelFootprint?9*scale:0;
 if(bounds.maxX-bounds.minX<2*margin||bounds.maxZ-bounds.minZ<2*margin)throw RangeError('Deck too small for authored boot envelope');
 const desired=(i,leadX=0,leadZ=0)=>{
  const side=i%2?-1:1,authored=count===2?feelFootprint:null,localX=count===2?side*((authored?.width??biped.halfWidth)+speed*.25+brace*1.2)+weight:side*(16+speed*.55+brace);
  const localZ=count===2?authored?authored.forward+side*authored.lead*authored.stagger*(1-.35*clamp(speed/5,0,1)):biped.forward:5-Math.floor(i/2)*8;
  return {x:clamp(x+leadX+scale*(c*localX+s*localZ),bounds.minX+margin,bounds.maxX-margin),z:clamp(z+leadZ+scale*(-s*localX+c*localZ),bounds.minZ+margin,bounds.maxZ-margin)};
 };
 const rest=reason=>({t,x,z,heading,scale,group:null,feet:Array.from({length:count},(_,i)=>({...desired(i),y:0,step:null})),reduced,renaissance:true,key,resetReason:reason});
 if(!previous?.renaissance||previous.key!==key||previous.reduced!==reduced)return rest('initial');
 const dt=t-previous.t,dx=x-previous.x,dz=z-previous.z,travel=Math.hypot(dx,dz);
 if(dt<0||dt>1/60+1e-8||travel>maxTravel+1e-6)return rest('discontinuity');
 if(dt===0)return previous;
 if(reduced)return rest(null);
 const feet=previous.feet.map(f=>({...f,step:f.step?{...f.step}:null}));let group=previous.group;
 if(group!==null&&feet.filter((_,i)=>groupFor(i)===group).every(f=>f.step?.landed)){
  for(let i=0;i<count;i++)if(groupFor(i)===group){feet[i].step=null;feet[i].y=0;}group=null;
 }
 if(group===null){
  const scores=[0,0];for(let i=0;i<count;i++)scores[groupFor(i)]=Math.max(scores[groupFor(i)],Math.hypot(feet[i].x-desired(i).x,feet[i].z-desired(i).z));
  const next=scores[1]>scores[0]?1:0,threshold=scale*(count===2?(feelFootprint?2.65:3.1)+speed*.25:4.8+speed*.3)+(committed&&travel<.12?2:0);
  if(scores[next]>threshold){group=next;for(let i=0;i<count;i++)if(groupFor(i)===group)feet[i].step={age:0,duration:Math.max(3,Math.round(6-speed*.55)),landed:false};}
 }
 if(group!==null){
  const lead=Math.min(1,scale*3/Math.max(1e-6,travel*2));
  for(let i=0;i<count;i++)if(groupFor(i)===group){
   const f=feet[i],q=f.step;if(!q||q.landed)continue;
   const target=desired(i,dx*2*lead,dz*2*lead),dist=Math.hypot(target.x-f.x,target.z-f.z),age=++q.age,u=Math.min(1,age/q.duration),prev=smooth((age-1)/q.duration);
   const portion=u>=1?1:(smooth(u)-prev)/Math.max(1e-9,1-prev);
   const budget=RENAISSANCE_MOTION.footStep*scale,amount=Math.min(dist,dist*portion,budget),ratio=dist>1e-9?amount/dist:1;
   f.x+=(target.x-f.x)*ratio;f.z+=(target.z-f.z)*ratio;
   q.landed=u>=1&&dist-amount<1e-6;
   f.y=q.landed?0:scale*(count===2?(feelFootprint?1.65:2.2)+speed*.16:1.8+speed*.2)*Math.sin(Math.PI*Math.min(u,.92))*(1-.3*brace);
  }
 }
 return {t,x,z,heading,scale,group,feet,reduced:false,renaissance:true,key,resetReason:null};
}
export function renaissanceFootSolver(bounds,opts={}){return (previous,input)=>stepRenaissanceFeet(previous,input,bounds,opts);}
// Fixed-length chain secondary bend from measured local lateral motion.
// No lag at the actual contact or follow-through, and no detached links.
export function sampleRenaissanceChain(previous,points,{motion,attack,tick,reduced=false}={}){
 if(!Array.isArray(points)||points.length!==13||!points.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))return null;
 const continuous=previous&&tick===previous.tick+1,old=continuous?previous.bend:0;
 const carry=attack?.phase==='windup'&&attack.windowId===0?clamp(1-(tick-attack.startTick)/4,0,1):0;
 const bend=reduced?0:attack?old*carry:clamp(old+clamp(-.16*(motion?.localX??0)*(motion?.motionWeight??0)-old,-.045,.045),-.16,.16);
 if(bend===0)return {state:{tick,bend},points};
 const out=[points[0].slice()];
 for(let i=1;i<13;i++){const a=points[i-1],b=points[i],v=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],angle=bend*i/12,c=Math.cos(angle),s=Math.sin(angle),p=out.at(-1);
  out.push([p[0]+c*v[0]+s*v[1],p[1]-s*v[0]+c*v[1],p[2]+v[2]]);}
 return {state:{tick,bend},points:out};
}
