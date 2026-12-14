// Guarded arm carriage driven by accepted root travel, not wall time.
// No strike/contact/recovery modification, root movement, or gameplay authority.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const zeros=()=>[[0,0,0],[0,0,0]];
export function sampleWarriorGait(previous,{runId,tick,x,z,attack=null,motion,reduced=false}={}){
 if(typeof runId!=='string'||!runId||!Number.isSafeInteger(tick)||tick<0||![x,z].every(Number.isFinite)||!motion||typeof reduced!=='boolean')return null;
 const old=previous?.runId===runId&&tick>=previous.tick&&tick-previous.tick<=1?previous:null;
 const key=JSON.stringify([x,z,attack?.id??null,attack?.phase??null,attack?.windowId??null,attack?.startTick??null,motion.moving,motion.speed,reduced]);
 if(old?.tick===tick)return old.key===key?{state:old,frame:old.frame}:null;
 const travel=old?Math.hypot(x-old.x,z-old.z):0;
 const continuous=!!old&&travel<=2.5+1e-6;
 const stride=!attack&&continuous&&motion.moving;
 const phase=continuous?(old.phase+(stride?travel*.22:0))%(Math.PI*2):0;
 // Carry the previous gait into only the first four windup ticks, then
 // fully restore the authored attack pose before even accelerated contact.
 const blend=attack?.phase==='windup'&&attack.windowId===0?clamp(1-(tick-attack.startTick)/4,0,1):0;
 const weight=attack?(blend>0&&continuous?Math.min(old.weight,old.weight*blend):0):
   clamp((continuous?old.weight:0)+(stride?1:-1)/6,0,1);
 const k=reduced?0:weight;
 const swing=Math.sin(phase)*k, lift=Math.cos(phase)*k;
 const wrists=k===0?zeros():[[.018*k,-.045*k+.018*lift,.065*swing],[-.018*k,-.045*k-.018*lift,-.065*swing]];
 const frame={wrists,weight:k,phase,active:k>0,carryingAttack:!!attack&&k>0};
 const state={runId,tick,x,z,key,phase,weight,frame};
 return {state,frame};
}
