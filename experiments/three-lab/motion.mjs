// Pure rendering math; no simulation mutation or Three.js dependency.
import {sampleBossAccent} from './creature/animation/boss-accent.mjs';
import {applyEnemyAttackSnapshot} from './creature/animation/enemy-attack-snapshot.mjs';
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const profiles={
 player:{step:20,lift:5,sway:1},enemy:{step:14,lift:4,sway:2},
 biter:{step:25,lift:6,sway:1},intern:{step:18,lift:3,sway:2.5},reject:{step:32,lift:3,sway:.6}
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
export function enemyAct(e,t,rules,world,bossWarning=null,exploderWarning=null,presentation=null){
 if(e.variant==='toxic'&&rules.variants){
  const r=rules.variants.toxic,state=e.variantState,phase=state?.phase||'approach',emerging=(e.emergesAt??0)>t;
  const wind=phase==='windup'?clamp(1-state.remaining/r.windup):0,recovery=phase==='recovery'?clamp(state.remaining/r.recovery):0;
  const warning=emerging?{kind:'spawn',radius:26,progress:clamp(1-(e.emergesAt-t)/rules.spawn)}:phase==='windup'?{kind:'circle',radius:r.radius,progress:wind}:null;
  return applyEnemyAttackSnapshot(e,{kind:'enemy',phase,wind,recovery,heading:null,emerging,warning},presentation?.attackSnapshot,t);
 }

 const kind=e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy';
 const s=e.elite||e.charger||e.shooter||e.exploder,rule=e.elite?rules.elite:e.charger?rules.charger:e.shooter?rules.shooter:e.exploder?rules.exploder:null;
 const phase=s?.phase||'approach',emerging=(e.emergesAt??0)>t;
 const wind=phase==='windup'&&rule?clamp(1-s.remaining/rule.windup):0;
 // Boss cadence is locked by gameplay at windup; ordinary elite timing is unchanged.
 const bossDuration=e.elite?e.boss?.recoveryDuration:undefined;
 const recoveryDuration=Number.isFinite(bossDuration)&&bossDuration>0?bossDuration:rule?.recovery;
 const recovery=phase==='recovery'?clamp(s.remaining/recoveryDuration):0;
 const lock=(e.charger||e.shooter)&&(phase==='windup'||phase==='charge'||phase==='recovery');
 const heading=lock&&Math.hypot(s.dx,s.dy)>1e-6?Math.atan2(s.dx,s.dy):null;
 let warning=null;
 if(emerging)warning={kind:'spawn',radius:26,progress:clamp(1-(e.emergesAt-t)/rules.spawn)};
 else if(phase==='windup'){
  if(e.exploder){
   const w=exploderWarning;
   if(w&&Number.isSafeInteger(w.id)&&w.id===e.id&&[w.x,w.y,w.radius,w.progress].every(Number.isFinite)&&w.radius>0)warning={kind:'circle',attackKind:'exploder',x:w.x,z:w.y,radius:w.radius,progress:clamp(w.progress)};
  }else if(e.elite){
   const w=bossWarning;
   if(e.boss&&w&&Number.isSafeInteger(w.id)&&w.id===e.id&&w.kind===(e.boss.laneEnd?'inspection':e.boss.reactorTarget?'reactor':'slam')&&[w.x,w.y,w.radius,w.progress].every(Number.isFinite)&&w.radius>0){
    if(w.kind==='inspection'){
     if([w.endX,w.endY].every(Number.isFinite)){const dx=w.endX-w.x,dz=w.endY-w.y;warning={kind:'lane',attackKind:w.kind,x:w.x,z:w.y,endX:w.endX,endZ:w.endY,length:Math.hypot(dx,dz),heading:Math.atan2(dx,dz),radius:w.radius,progress:clamp(w.progress)};}
    }else warning={kind:'circle',attackKind:w.kind,x:w.x,z:w.y,radius:w.radius,progress:clamp(w.progress)};
   }else if(!e.boss?.pattern&&!e.boss?.reactorTarget&&!e.boss?.laneEnd)warning={kind:'circle',radius:rule.radius,progress:wind};
   // A reactor without its authoritative warning snapshot must not show a false boss-centered slam.
  }
  else {
   const dx=s.dx,dy=s.dy;
   const edge=Math.max(0,Math.min(dx>0?(world-e.x)/dx:dx<0?-e.x/dx:Infinity,dy>0?(world-e.y)/dy:dy<0?-e.y/dy:Infinity));
   const length=e.charger?s.distance:Math.min(edge,rule.shotSpeed*rule.shotLife);
   warning={kind:'lane',length,radius:rule.hitRadius,heading:heading??0,progress:wind};
  }
 }
 const base={kind,phase,wind:phase==='windup'&&warning?.attackKind?warning.progress:wind,recovery,heading,emerging,warning,...(e.exploder?{visualKind:'exploder'}:{})};
 const act=applyEnemyAttackSnapshot(e,base,presentation?.attackSnapshot,t);
 return presentation?.bossAccent===true&&e.boss?{...act,bossPose:sampleBossAccent({act,tier:presentation.tier??e.boss.tier,stage:presentation.stage,reduced:presentation.reduced,defeated:e.hp<=0,metamorph:presentation.metamorph})}:act;
}
