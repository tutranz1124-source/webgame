export function weaponPose(sim,expression,reduced,rules){
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const p=sim.progression,now=sim.elapsed,factor=Math.max(.01,p.attackFactor||1);
 const acid=p.acid>0,fusedMelee=!acid&&p.slobber>0,shock=!acid&&p.shock>0,handshake=p.handshake>0,melee=fusedMelee||p.slappy>0||handshake;
 const out={spitCharge:0,spitRelease:0,slapCharge:0,slapReach:0,slapX:0,slapY:0,bubbleCharge:0,bubbleRelease:0,electricCharge:0,electricRelease:0,spring:0};
 if(reduced)return out;
 out.spitCharge=!acid&&!fusedMelee&&p.spit?clamp(expression.charge):0;out.spitRelease=!acid&&!fusedMelee&&p.spit?clamp(expression.release):0;
 out.slapCharge=melee?clamp(expression.meleeCharge):0;
 if(melee&&sim.sweep){
  const u=clamp((now-sim.sweep.born)/.18),a=sim.sweep.angle+(2*u*u*(3-2*u)-1)*Math.PI/3;
  const x=Math.cos(a)+.22*Math.sin(a),y=.70*Math.sin(a),d=Math.hypot(x,y)||1;
  out.slapReach=Math.sin(Math.PI*u);out.slapX=x/d;out.slapY=y/d;
 }
 const ready=(timer,window)=>timer>0&&timer/factor<window?clamp(1-timer/factor/window):0;
 const released=(timer,interval,window)=>timer>0&&timer<=interval?clamp(1-(interval-timer)/factor/window):0;
 let near=Infinity;
 if(p.bubble||shock||acid||p.wiring)for(const e of sim.enemies)if(e.hp>0&&(e.emergesAt??0)<=now)near=Math.min(near,Math.hypot(e.x-sim.position.x,e.y-sim.position.y));
 if((p.bubble||shock||acid)&&(!acid||Number.isFinite(rules.acid?.interval)&&rules.acid.interval>0)){
  const interval=acid?rules.acid.interval:shock?rules.shock.interval:rules.bubble.interval;
  if(near<=rules.bubble.range&&sim.bubbles.length<rules.bubble.cap)out.bubbleCharge=ready(sim.bubbleTimer,.24);
  // Timer resets only on an actual launch, including bubbles that pop in their first step.
  out.bubbleRelease=released(sim.bubbleTimer,interval,.28);
  if(shock){out.electricCharge=out.bubbleCharge;out.electricRelease=out.bubbleRelease;}
 }
 if(handshake){out.electricCharge=out.slapCharge;if(sim.arc)out.electricRelease=clamp(1-(now-sim.arc.born)/rules.wiring.visualLife);}
 if(p.wiring&&!handshake){
  if(near<=rules.wiring.range)out.electricCharge=ready(sim.wiringTimer,.20);
  if(sim.arc)out.electricRelease=clamp(1-(now-sim.arc.born)/rules.wiring.visualLife);
 }
 out.spring=Math.min(1,(p.speed||0)/3);
 return out;
}
