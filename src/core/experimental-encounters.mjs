// Experimental, opt-in practice encounter roles. Baseline spawn rules stay authoritative.
export const VARIANT_RULES=Object.freeze({
 swarm:Object.freeze({hp:12,speed:82,damage:6,threat:1,cap:5}),
 armored:Object.freeze({hp:64,speed:30,damage:10,threat:3,cap:2}),
 toxic:Object.freeze({hp:32,speed:42,damage:10,threat:3,cap:2,range:65,radius:76,windup:1.15,recovery:2}),
 support:Object.freeze({hp:28,speed:40,damage:0,threat:3,cap:1,range:110,heal:5,interval:2.5})
});
const roles=Object.keys(VARIANT_RULES);
export function selectVariant(elapsed,spawned,budget,enemies){
 if(elapsed<60||!Number.isSafeInteger(spawned)||spawned<0||spawned%3!==1)return null;
 const role=roles[Math.floor(spawned/3)%roles.length],rule=VARIANT_RULES[role];
 return budget>=rule.threat&&enemies.filter(e=>e.hp>0&&e.variant===role).length<rule.cap?role:null;
}
export function toxicStep(state,dt,distance){
 const r=VARIANT_RULES.toxic;
 if(state.phase==='windup'){
  const remaining=Math.max(0,state.remaining-dt);
  return remaining>1e-8?{phase:'windup',remaining,pulse:false}:{phase:'recovery',remaining:r.recovery,pulse:true};
 }
 if(state.phase==='recovery'){
  const remaining=Math.max(0,state.remaining-dt);
  return remaining>1e-8?{phase:'recovery',remaining,pulse:false}:{phase:'approach',remaining:0,pulse:false};
 }
 return distance<=r.range?{phase:'windup',remaining:r.windup,pulse:false}:{phase:'approach',remaining:0,pulse:false};
}
export function supportTarget(self,enemies,elapsed){
 let best=null,distance=Infinity;
 for(const e of enemies){
  if(e===self||e.id===self.id||e.hp<=0||e.variant==='support'||e.boss||e.elite||e.shooter||e.charger||(e.emergesAt??0)>elapsed)continue;
  const max=e.variant?VARIANT_RULES[e.variant]?.hp:20,d=Math.hypot(e.x-self.x,e.y-self.y);
  if(!Number.isFinite(max)||e.hp>=max||d>VARIANT_RULES.support.range)continue;
  if(d<distance||d===distance&&e.id<best.id){best=e;distance=d;}
 }
 return best;
}

// Support is a tactical priority only within the weapon's real targeting range.
export function priorityTarget(enemies,origin,elapsed,range){
 let best=null,score=Infinity;
 for(const e of enemies){
  if(e.hp<=0||(e.emergesAt??0)>elapsed)continue;
  const distance=Math.hypot(e.x-origin.x,e.y-origin.y);
  if(!Number.isFinite(distance)||distance>=range)continue;
  const weight=e.variant==='support'?.55:1,value=distance*weight;
  if(value<score||value===score&&e.id<best.id){best=e;score=value;}
 }
 return best;
}
