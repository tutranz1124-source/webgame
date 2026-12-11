// G13B8: replace, rather than stack, the hero's vertical locomotion bob.
// Clock and distance phase are observed simulation inputs; no root or foot writes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
const finite=Number.isFinite;
const freeze=Object.freeze;
const ZERO=freeze({y:0,move:0,breath:0,stride:0});
export function sampleHeroLocomotion(previous,{time,gait,bounce=0,combatLoad=0,neutral=false,paused=false,reset=false}={}){
 if(!finite(time)||time<0||!finite(gait?.x)||!finite(gait?.y)||!finite(gait?.phase)||
    !finite(gait?.t)||Math.abs(gait.t-time)>1e-8)return {state:null,pose:ZERO};
 const moveTarget=gait.moving===true?1:0;
 const fresh=reset||!previous||previous.neutral||time<previous.time||time-previous.time>.25;
 const dt=fresh?0:time-previous.time;
 const displacement=fresh?0:Math.hypot(gait.x-previous.x,gait.y-previous.y);
 const jump=!fresh&&displacement>Math.max(24,480*dt);
 const load=clamp(combatLoad,0,1);
 const finish=(move,breath,stride,y)=>({
  state:freeze({time,x:gait.x,y:gait.y,move,breath,stride,neutral,paused,pose:freeze({y,move,breath,stride})}),
  pose:freeze({y,move,breath,stride})
 });
 if(neutral)return finish(0,0,0,0);
 if(fresh||jump){
  // First sample has no inferred stride velocity.
  const breath=.45*Math.sin(time*2.4);
  return finish(0,breath,0,breath*(1-.6*load));
 }
 if(paused||dt===0||previous.paused){
  // Do not resample a phase or position change at the same simulation time.
  return finish(previous.move,previous.breath,previous.stride,previous.pose.y);
 }
 const alpha=1-Math.exp(-12*dt);
 const move=clamp(previous.move+(moveTarget-previous.move)*alpha,0,1);
 // Breathing uses the original idle clock and amplitude. Movement uses existing
 // fixed-step gait phase and host bounce, not a second independently running gait.
 const breath=.45*Math.sin(time*2.4);
 const targetStride=gait.moving===true?clamp(bounce,-4,6):0;
 const stride=previous.stride+(targetStride-previous.stride)*(1-Math.exp(-20*dt));
 const y=clamp(((1-move)*breath+move*stride)*(1-.6*load),-4,6);
 return finish(move,breath,stride,y);
}
