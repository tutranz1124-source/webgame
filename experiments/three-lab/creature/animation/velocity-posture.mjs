// G14B24: visual inertia from authoritative fixed-step ActorMotionSnapshot.
// Run identity and simulation time are supplied by the host; no render clock,
// root translation, gait oscillator, foot placement or gameplay mutation.
const finite=Number.isFinite,freeze=Object.freeze;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const zero=()=>freeze({pitch:0,roll:0,bodyY:0,moving:false,settling:false});
const neutral=(state=null)=>freeze({state,pose:zero()});
const validToken=x=>(typeof x==='string'&&x.length>0&&x.length<=128)||Number.isSafeInteger(x);
const valid=(s,id,time)=>s&&s.actorId===id&&[s.x,s.y,s.vx,s.vy,s.speed,s.sampledAt].every(finite)&&
 s.sampledAt===time&&s.speed>=0&&Math.abs(Math.hypot(s.vx,s.vy)-s.speed)<=1e-6*Math.max(1,s.speed);
const same=(a,b)=>['x','y','vx','vy','speed','sampledAt'].every(k=>a[k]===b[k]);
const response=(dt,tau)=>-Math.expm1(-dt/tau);
export function sampleVelocityPosture(previous,{enabled=false,runId,actorId,time,heading,snapshot,
 referenceSpeed=180,paused=false,reduced=false,quiet=false,terminal=false,emerging=false}={}){
 if(enabled!==true||!validToken(runId)||!Number.isSafeInteger(actorId)||actorId< -1||
 !finite(time)||time<0||!finite(heading)||!finite(referenceSpeed)||referenceSpeed<1||referenceSpeed>10000||
 !valid(snapshot,actorId,time)||terminal||emerging)return neutral();
 const old=previous?.runId===runId&&previous.actorId===actorId&&previous.referenceSpeed===referenceSpeed?previous:null;
 const fresh=()=>freeze({runId,actorId,referenceSpeed,time,snapshot:freeze({...snapshot}),x:0,z:0});
 if(reduced||quiet)return neutral(fresh());
 if(old&&time<old.time)return neutral();
 // Repeated samples can reproject the same world-space accent into a new
 // heading, but never advance the filter. Contradictory same-time input fails closed.
 if(paused&&(!old||time!==old.time||!same(old.snapshot,snapshot)))return neutral();
 if(old&&time===old.time&&!same(old.snapshot,snapshot))return neutral();
 let state;
 if(!old||time-old.time>.1+1e-9)state=fresh();
 else if(time===old.time)state=old;
 else {
  const dt=time-old.time;
  const vx=snapshot.vx/referenceSpeed,vz=snapshot.vy/referenceSpeed;
  const mag=Math.max(1,Math.hypot(vx,vz));
  // Small bounded acceleration contribution, including braking and turns.
  const ax=clamp((snapshot.vx-old.snapshot.vx)/referenceSpeed*.3,-.45,.45);
  const az=clamp((snapshot.vy-old.snapshot.vy)/referenceSpeed*.3,-.45,.45);
  const targetX=clamp(vx/mag+ax,-1,1),targetZ=clamp(vz/mag+az,-1,1);
  const k=response(dt,snapshot.speed>1e-5?.065:.085);
  state=freeze({...fresh(),x:old.x+(targetX-old.x)*k,z:old.z+(targetZ-old.z)*k});
 }
 const c=Math.cos(heading),s=Math.sin(heading),x=c*state.x-s*state.z,z=s*state.x+c*state.z;
 const moving=snapshot.speed>1e-5,settling=!moving&&Math.hypot(x,z)>1e-3;
 if(!moving&&!settling)return neutral(state);
 return freeze({state,pose:freeze({pitch:clamp(.085*z,-.085,.085)||0,roll:clamp(-.075*x,-.075,.075)||0,
  bodyY:(-.35*Math.min(1,Math.hypot(x,z)))||0,moving,settling})});
}
