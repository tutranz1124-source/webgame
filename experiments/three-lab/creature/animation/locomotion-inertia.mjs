// G11B2: actor-local cosmetic lean from observed fixed-step displacement.
// Heading remains authoritative aim; never translate root or move foot targets.
const finite=Number.isFinite;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const zero=Object.freeze({pitch:0,roll:0});
export function sampleLocomotionInertia(previous,input={}){
 const {time,gait,heading}=input;
 if(!finite(time)||!finite(gait?.x)||!finite(gait?.y)||!finite(gait?.t)||Math.abs(gait.t-time)>1e-8||!finite(heading))return {state:null,pose:zero};
 const neutral=!!input.neutral,paused=!!input.paused;
 const finish=(pitch,roll)=>({state:Object.freeze({time,x:gait.x,y:gait.y,pitch,roll,neutral,paused}),pose:Object.freeze({pitch,roll})});
 if(neutral||input.reset||!previous||previous.neutral||time<previous.time||time-previous.time>.25)return finish(0,0);
 const dt=time-previous.time,dx=gait.x-previous.x,dz=gait.y-previous.y;
 // Same-time render samples cannot invent velocity. Unexpected jumps rebase.
 if(dt===0)return dx===0&&dz===0?finish(previous.pitch,previous.roll):finish(0,0);
 if(Math.hypot(dx,dz)>Math.max(24,480*dt))return finish(0,0);
 if(paused||previous.paused)return finish(previous.pitch,previous.roll);
 // Cosmetic reference speed only; no dependence on gameplay balance/ranks.
 const sin=Math.sin(heading),cos=Math.cos(heading);
 const forward=clamp((sin*dx+cos*dz)/(dt*120),-1,1);
 const lateral=clamp((cos*dx-sin*dz)/(dt*120),-1,1);
 const targetPitch=gait.moving?.045*forward:0,targetRoll=gait.moving?-.065*lateral:0;
 const alpha=1-Math.exp(-14*dt);
 const next=(v,goal)=>{const n=v+(goal-v)*alpha;return Math.abs(n)<1e-6?0:n;};
 return finish(next(previous.pitch,targetPitch),next(previous.roll,targetRoll));
}
