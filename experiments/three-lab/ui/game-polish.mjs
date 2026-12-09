// Presentation-only: aggregate authoritative hit events, never infer critical damage.
export function createCombatFeedback(capacity=24){
 if(!Number.isSafeInteger(capacity)||capacity<1||capacity>128)throw new RangeError('Invalid feedback capacity');
 const items=[];let clock=0;
 return {
  push(events){
   const grouped=new Map();
   for(const e of events){
    if(!Number.isFinite(e.amount)||e.amount<=0||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isSafeInteger(e.target))continue;
    const key=e.target+':'+e.kind,old=grouped.get(key);
    if(old){old.amount+=e.amount;old.dead||=!!e.dead;old.x=e.x;old.y=e.y;}
    else grouped.set(key,{target:e.target,kind:e.kind,amount:e.amount,dead:!!e.dead,x:e.x,y:e.y,born:clock});
   }
   items.push(...grouped.values());
   if(items.length>capacity)items.splice(0,items.length-capacity);
  },
  sample(dt,reduced=false){
   clock+=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
   while(items.length&&clock-items[0].born>=.7)items.shift();
   return items.map(e=>{const u=(clock-e.born)/.7;return {...e,text:(e.target===-1?'-':'')+Math.round(e.amount*10)/10+(e.dead&&e.target!==-1?'!':''),height:40+(reduced?0:u*24),opacity:reduced?1:Math.min(1,(1-u)*3)};});
  },
  clear(){items.length=0;clock=0;}
 };
}
export function edgeThreat(enemies,position,elapsed,project){
 let best=null;
 for(const e of enemies){
  if(e.hp<=0||(e.emergesAt??0)>elapsed||!Number.isFinite(e.x)||!Number.isFinite(e.y))continue;
  const phase=(e.elite||e.charger||e.shooter||e.variantState)?.phase;
  if(phase!=='windup'&&phase!=='charge')continue;
  const p=project(e.x,20,e.y);
  if(!p||![p.x,p.y,p.z].every(Number.isFinite)||p.z< -1||p.z>1||Math.max(Math.abs(p.x),Math.abs(p.y))<=1)continue;
  const distance=Math.hypot(e.x-position.x,e.y-position.y);
  if(!Number.isFinite(distance)||best&&distance>=best.distance)continue;
  const scale=.88/Math.max(Math.abs(p.x),Math.abs(p.y));
  best={x:p.x*scale,y:p.y*scale,angle:Math.atan2(-p.y,p.x)*180/Math.PI,distance,kind:e.boss?'Boss':e.elite?'Elite':e.charger?'Charge':e.variant==='toxic'?'Toxic':'Ranged'};
 }
 return best;
}
export function milestoneKey(sim){
 const boss=sim.bossEncounter;
 if(sim.runResult)return 'result:'+sim.runResult.outcome;
 if(sim.runPhase==='settlement'||sim.runPhase==='aftermath')return sim.runPhase;
 if(boss.status==='active')return 'boss:'+boss.tier;
 if(boss.status==='emerging')return 'boss-emerging';
 if(sim.machinePosition)return 'machine';
 return 'survive';
}
export function fusionGuide(progression,catalog,resolve,experimental=false,neural=false,passive=false){
 return catalog.map(recipe=>{
  const ranks=recipe.inputs.map(id=>({id,rank:progression[id]??0}));
  const resultRank=progression[recipe.result]??0;
  const enabled=recipe.gate==='passive'?passive:recipe.gate==='neural'?neural:!recipe.experimental||experimental;
  const preview=enabled?resolve(progression,...recipe.inputs,experimental,neural,passive):null;
  return {name:recipe.name,recipe:recipe.recipe,ranks,resultRank,preview,status:!enabled?'experimental':resultRank>0?'equipped':preview?'ready':'locked'};
 });
}
