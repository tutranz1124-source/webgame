// G03.B3 — render-only personalities. Authoritative phases, heading and warnings remain external.
export function enemyPersonality(kind,act={},gait={},reduced=false){
 const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:0));
 const smooth=v=>v*v*(3-2*v);
 const wind=act.phase==='windup'?smooth(clamp(act.wind)):0;
 const recovery=act.phase==='recovery'?smooth(clamp(act.recovery)):0;
 const dash=act.phase==='charge'?1:0;
 const stride=gait.moving?clamp(gait.swing,-1,1):0;
 const lift=gait.moving?clamp(gait.lift,0,8):0;
 const out={bodyY:0,pitch:0,roll:0,core:[1,1,1],jaw:[1,1,1],armSpread:0,armLift:0,armForward:0,armSwing:0,handScale:1,tension:0};
 if(reduced||kind==='player'||act.emerging)return out;
 switch(kind){
 case 'swarm':
  out.bodyY=lift*.20;out.pitch=.09*Math.abs(stride);out.roll=.10*stride;
  out.core=[1+.045*Math.abs(stride),1-.055*Math.abs(stride),1+.025*Math.abs(stride)];
  out.armSwing=4*stride;out.armLift=2*Math.abs(stride);out.tension=.3*Math.abs(stride);break;
 case 'armored':
  out.bodyY=lift*.025-1.2*wind;out.roll=.025*stride;out.pitch=-.06*wind;
  out.core=[1+.07*wind,1-.045*wind,1+.04*wind];out.armSpread=2.5+2*wind;
  out.armSwing=1.2*stride;out.handScale=1.08;out.tension=.25+.5*wind;break;
 case 'toxic':
  out.bodyY=lift*.06-1.4*wind;out.pitch=-.10*wind+.08*recovery;out.roll=.045*stride*(1-wind);
  out.core=[1+.10*wind,1+.08*wind,1+.10*wind];out.jaw=[1,1+.16*wind,1];
  out.armSpread=2.5*wind;out.armLift=2*wind;out.armSwing=2*stride*(1-wind);out.tension=.7*wind;break;
 case 'support':
  // Upright, restrained movement; no inferred heal cast or invented healing event.
  out.bodyY=lift*.08;out.pitch=-.035*Math.abs(stride);out.roll=.035*stride;
  out.core=[1-.025*Math.abs(stride),1+.035*Math.abs(stride),1];
  out.armSpread=-1;out.armSwing=2*stride;out.armLift=1;break;
 case 'exploder':
  // Panic Button: swollen stationary windup; no renderer-owned explosion.
  out.bodyY=-2*wind;out.pitch=-.12*wind;out.core=[1+.28*wind,1+.18*wind,1+.28*wind];out.jaw=[1+.12*wind,1+.32*wind,1];out.armSpread=3*wind;out.armLift=4*wind;out.tension=wind;break;
 case 'biter':
  // Predatory crouch, forward extension, then a low settling recovery.
  out.bodyY=lift*.10-4*wind-2*dash-2.2*recovery;
  out.pitch=-.34*wind+.42*dash+.18*recovery;
  out.roll=.035*stride*(1-wind)*(1-dash);
  out.core=[1+.16*wind-.06*dash,1-.23*wind-.10*dash,1+.16*dash];
  out.jaw=[1+.22*wind,1+.45*wind+.25*dash,1+.13*dash];
  out.armSpread=3*wind-2*dash;out.armLift=2*wind-3*dash;
  out.armForward=-3*wind+10*dash+4*recovery;
  out.armSwing=2*stride*(1-wind)*(1-dash);
  out.handScale=1+.10*wind;out.tension=Math.max(wind,dash,.4*recovery);break;
 case 'intern':
  // A narrow, braced shooter; antenna and weapon cues remain separately owned.
  out.bodyY=lift*.12+2*wind-1.4*recovery;
  out.pitch=-.16*wind-.29*recovery;
  out.roll=.11*stride*(1-wind)*(1-recovery);
  out.core=[1-.07*wind+.09*recovery,1+.15*wind-.10*recovery,1+.10*wind];
  out.jaw=[1+.08*wind,1+.18*wind+.13*recovery,1+.10*wind];
  out.armSpread=-4*wind+2*recovery;out.armLift=5*wind+2*recovery;
  out.armForward=4*wind-3*recovery;out.armSwing=3*stride*(1-wind)*(1-recovery);
  out.handScale=1-.08*wind;out.tension=Math.max(.65*wind,.5*recovery);break;
 case 'reject':
  // Heavy preparation and broad arms; no fictional charge phase.
  out.bodyY=lift*.04-4*wind-4*recovery;
  out.pitch=-.18*wind+.24*recovery;
  out.roll=.025*stride*(1-wind)*(1-recovery);
  out.core=[1+.24*wind+.14*recovery,1-.15*wind-.20*recovery,1+.10*wind];
  out.jaw=[1+.14*wind,1+.30*wind+.12*recovery,1];
  out.armSpread=8*wind+4*recovery;out.armLift=7*wind-3*recovery;
  out.armForward=-2*wind+6*recovery;out.armSwing=.8*stride*(1-wind)*(1-recovery);
  out.handScale=1+.15*wind;out.tension=Math.max(wind,.65*recovery);break;
 default:
  // Irregular scavenger gait, driven by distance rather than wall clock.
  out.bodyY=lift*.16;out.pitch=.07*Math.abs(stride);out.roll=.12*stride;
  out.core=[1+.035*Math.abs(stride),1-.035*Math.abs(stride),1];
  out.armSwing=5*stride;out.armLift=1.5*Math.abs(stride);
 }
 return out;
}

export function enemyArmOffsets(pose,side){
 const sign=side===-1?-1:1;
 return {x:sign*pose.armSpread,y:pose.armLift,z:pose.armForward+sign*pose.armSwing,handScale:pose.handScale,tension:pose.tension};
}
