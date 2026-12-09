// G03.B5 — visual-only defeat clock and connected collapse pose.
// Never advance authoritative simulation after defeat; clock uses clamped presentation dt.
export function playerDeathPose(previous,input={}){
 const duration=1.05;
 const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:0));
 const smooth=v=>v*v*(3-2*v);
 const heading=Number.isFinite(input.heading)?input.heading:0;
 const inactive={state:null,active:false,done:false,phase:'alive',progress:0,bodyY:0,pitch:0,roll:0,bodyScale:[1,1,1],eyeOpen:1,curl:0,organPulse:0};
 if(!input.defeated)return inactive;
 // A fresh simulation must clear previous state. Only authoritative defeat begins this clock.
 const old=input.reset?null:previous;
 const event=input.fatalImpact;
 const valid=event?.target===-1&&event.dead===true;
 const lateral=valid&&Number.isFinite(event.dx)&&Number.isFinite(event.dy)?Math.cos(heading)*event.dx-Math.sin(heading)*event.dy:0;
 const side=old?.side===-1||old?.side===1?old.side:lateral<-.05?-1:1;
 const elapsed=input.reduced?duration:old?Math.min(duration,Math.max(0,Number.isFinite(old.elapsed)?old.elapsed:0)+clamp(input.dt,0,.1)):0;
 const done=elapsed>=duration-1e-9;
 const time=done?duration:elapsed,u=time/duration;
 const buckle=smooth(clamp(time/.38));
 const collapse=smooth(clamp((time-.22)/.60));
 const settle=smooth(clamp((time-.62)/.43));
 // A brief loss-of-strength pulse, followed by a stable, visible corpse.
 const pulse=input.reduced?0:Math.sin(Math.PI*clamp(time/.32))*(1-settle);
 return {state:{elapsed:time,side},active:true,done,phase:done?'fallen':time<.22?'stagger':time<.82?'collapse':'settle',progress:u,
  bodyY:-1.7*collapse,
  pitch:.12*buckle+.14*collapse,
  roll:side*(.09*buckle+.18*collapse),
  bodyScale:[1+.10*collapse,1-.46*collapse,1+.08*collapse],
  eyeOpen:1-.94*buckle,
  curl:collapse,
  organPulse:pulse
 };
}

export function deathArmPose(arm,death,side){
 const s=side===-1?-1:1,c=death.active?death.curl:0;
 const mix=(v,to)=>v+(to-v)*c;
 return {...arm,start:arm.start.slice(),middle:[mix(arm.middle[0],s*15),mix(arm.middle[1],14),mix(arm.middle[2],6)],end:[mix(arm.end[0],s*12),mix(arm.end[1],8),mix(arm.end[2],12)],tension:arm.tension*(1-c)};
}
