import {bossPatternWarning} from '../../src/core/boss-patterns.mjs';
// Pure rendering math; no simulation mutation or Three.js dependency.
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const profiles={
 player:{step:20,lift:5,sway:1},enemy:{step:14,lift:4,sway:2},
 biter:{step:25,lift:6,sway:1},intern:{step:18,lift:3,sway:2.5},reject:{step:32,lift:3,sway:.6},swarm:{step:12,lift:4,sway:2},armored:{step:36,lift:2,sway:.5},toxic:{step:22,lift:2,sway:2},support:{step:26,lift:3,sway:1}
};
export function gaitSample(previous,x,y,t,kind,reduced=false){
 const p=profiles[kind]||profiles.enemy;
 const dt=previous?t-previous.t:0,reset=!previous||dt<0;
 const distance=reset?0:Math.hypot(x-previous.x,y-previous.y);
 const phase=reset?0:previous.phase+distance/p.step*Math.PI*2;
 // Retain the last fixed-step velocity on render-only frames.
 const moving=reset?false:dt>1e-9?distance>1e-5:previous.moving;
 const swing=reduced||!moving?0:Math.sin(phase);
 return {x,y,t,phase,moving,swing,lift:Math.abs(swing)*p.lift,sway:swing*p.sway};
}
export function enemyAct(e,t,rules,world){
 if(e.variant==='toxic'&&rules.variants){
  const r=rules.variants.toxic,state=e.variantState,phase=state?.phase||'approach',emerging=(e.emergesAt??0)>t;
  const wind=phase==='windup'?clamp(1-state.remaining/r.windup):0,recovery=phase==='recovery'?clamp(state.remaining/r.recovery):0;
  const warning=emerging?{kind:'spawn',radius:26,progress:clamp(1-(e.emergesAt-t)/rules.spawn)}:phase==='windup'?{kind:'circle',radius:r.radius,progress:wind}:null;
  return {kind:'enemy',phase,wind,recovery,heading:null,emerging,warning};
 }
 const kind=e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy';
 const s=e.elite||e.charger||e.shooter,rule=e.elite?rules.elite:e.charger?rules.charger:e.shooter?rules.shooter:null;
 const phase=s?.phase||'approach',emerging=(e.emergesAt??0)>t;
 const wind=phase==='windup'?clamp(1-s.remaining/rule.windup):0;
 // Boss cadence is locked by gameplay at windup; ordinary elite timing is unchanged.
 const bossDuration=e.elite?e.boss?.recoveryDuration:undefined;
 const recoveryDuration=Number.isFinite(bossDuration)&&bossDuration>0?bossDuration:rule?.recovery;
 const recovery=phase==='recovery'?clamp(s.remaining/recoveryDuration):0;
 const lock=(e.charger||e.shooter)&&(phase==='windup'||phase==='charge'||phase==='recovery');
 const heading=phase==='windup'&&e.boss?.pattern?.kind==='lane'?Math.atan2(e.boss.pattern.dx,e.boss.pattern.dy):lock&&Math.hypot(s.dx,s.dy)>1e-6?Math.atan2(s.dx,s.dy):null;
 let warning=null;
 if(emerging)warning={kind:'spawn',radius:26,progress:clamp(1-(e.emergesAt-t)/rules.spawn)};
 else if(phase==='windup'){
  if(e.elite)warning=e.boss?.pattern?bossPatternWarning(e.boss.pattern,wind):{kind:'circle',radius:rule.radius,progress:wind};
  else {
   const dx=s.dx,dy=s.dy;
   const edge=Math.max(0,Math.min(dx>0?(world-e.x)/dx:dx<0?-e.x/dx:Infinity,dy>0?(world-e.y)/dy:dy<0?-e.y/dy:Infinity));
   const length=e.charger?s.distance:Math.min(edge,rule.shotSpeed*rule.shotLife);
   warning={kind:'lane',length,radius:rule.hitRadius,heading:heading??0,progress:wind};
  }
 }
 return {kind,phase,wind,recovery,heading,emerging,warning};
}
