// Opt-in presentation locomotion. No input prediction, root motion or attack retiming.
export const WARRIOR_TURN_STEP=.18;
export const WARRIOR_RIPOSTE_TURN_STEP=.27;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export function sampleWarriorLocomotion(previous,{runId,tick,x,z,heading,attack=null,reduced=false,smoothAttackTurn=false}={}){
 if(typeof runId!=='string'||!runId||!Number.isSafeInteger(tick)||tick<0||![x,z,heading].every(Number.isFinite)||
 typeof reduced!=='boolean'||typeof smoothAttackTurn!=='boolean'||attack!==null&&(!Number.isSafeInteger(attack.id)||attack.id<=0||
 !['windup','contact','followThrough','recovery'].includes(attack.phase)))return null;
 if(smoothAttackTurn&&attack&&(!Number.isSafeInteger(attack.contactTick)||attack.phase==='windup'&&attack.contactTick<=tick))return null;
 const old=previous?.runId===runId&&tick>=previous.tick&&tick-previous.tick<=1?previous:null;
 const key=JSON.stringify([x,z,heading,attack?.id??null,attack?.phase??null,reduced,...(smoothAttackTurn?[attack?.contactTick??null,attack?.counterLeadTicks??0,attack?.windowId??0,true]:[])]);
 if(old?.tick===tick)return old.key===key?{state:old,frame:old.frame}:null;
 const dx=old?x-old.x:0,dz=old?z-old.z:0,travel=Math.hypot(dx,dz);
 // A20 manual displacement <=2.5 per tick. Gaps/teleports are not strides.
 const continuous=!!old&&travel<=2.5+1e-6;
 const moving=continuous&&travel>1e-6;
 const target=attack?heading:moving?Math.atan2(dx,dz):continuous?old.frame.targetHeading:heading;
 const start=continuous?old.frame.heading:target,delta=wrap(target-start);
 // Existing B/C contract requires locked heading from attack start, not just impact.
 const committed=!!attack&&(!smoothAttackTurn||attack.phase!=='windup');
 // A22 shortens the first windup by six ticks. Use a bounded faster visual
 // turn only for that committed first window; no speculative anticipation.
 const accelerated=smoothAttackTurn&&attack?.windowId===0&&attack.counterLeadTicks===6;
 const turnBudget=accelerated?WARRIOR_RIPOSTE_TURN_STEP:WARRIOR_TURN_STEP;
 const step=committed?delta:clamp(delta,-turnBudget,turnBudget);
 // Keep exact authority at and after contact. Only the visual windup may turn.
 const visualHeading=committed?heading:wrap(start+step);
 const speed=moving?clamp(travel/2.5*5,0,5):0;
 const weight=clamp((continuous?old.frame.motionWeight:0)+(moving?1:-1)/6,0,1);
 const gain=reduced?.35:1;
 const lateral=moving?clamp((Math.cos(visualHeading)*dx-Math.sin(visualHeading)*dz)/travel,-1,1):0;
 const brace=attack?(attack.phase==='recovery'?.35:.7):0;
 // Only future planted-foot placements use the stance. Existing anchors stay put.
 const stance={brace,weightShift:attack?0:clamp(lateral*weight*.5,-.65,.65)};
 const frame={heading:visualHeading,targetHeading:target,speed,moving,motionWeight:weight,stance,
 angularStep:step,attackAlignment:committed&&Math.abs(delta)>turnBudget+1e-9,
 bodyY:attack?0:-.25*weight*gain,pitch:attack?0:.045*weight*gain,roll:attack?0:-.035*lateral*weight*gain,
 ...(smoothAttackTurn?{authoritativeHeading:attack?heading:null,turnBudget,remaining:wrap(target-visualHeading),deadlineCorrection:committed&&Math.abs(delta)>turnBudget+1e-9,turningWindup:!!attack&&attack.phase==='windup'&&Math.abs(step)>1e-9}:{})};
 const state={runId,tick,x,z,key,frame};
 return {state,frame};
}
