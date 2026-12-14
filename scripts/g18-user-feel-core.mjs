import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,G18_PLAYTEST_FEEL as feel,bridgeboundCrowdStep} from '../bridgebound/g16-pins/a/src/core/bridgebound.ts';
const weapons=['warGauntlets','dualBlades','claws'];
function construct(id,weapon,tuned){
 const g=weapon==='warGauntlets';
 return new BridgeboundRun(id,0,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','balanced',tuned);
}
const bounds={minX:0,maxX:100,minZ:0,maxZ:100};
assert.deepEqual(bridgeboundCrowdStep({x:50,y:50},{x:1,y:0},4,10,[{position:{x:70,y:50},radius:10}],1,bounds,true,true),{x:50,y:50});
assert.deepEqual(bridgeboundCrowdStep({x:89,y:50},{x:1,y:0},4,10,[],1,bounds,true,true),{x:90,y:50});
const results=[],gateFailures=[];
for(const weapon of weapons)for(const tuned of [false,true]){
 const run=construct(weapon+'-'+tuned,weapon,tuned),seen=new Set(),interrupted=new Set();
 let firstDamage=null,firstPoint=null,cursor=0,knockSamples=0,earlyInterrupts=0,maxAlong=0,positiveDisplacements=0;
 for(let n=0;n<7200;n++){
  const s0=run.snapshot();if(s0.status!=='running')break;
  const events=run.step({autoEngage:true}),s=run.snapshot();
  assert.equal(s.tick,s0.tick+1);
  const earned=tuned?(s.xp<feel.firstPointXp?0:1+Math.floor((s.xp-feel.firstPointXp)/R.xpPerLevel)):Math.floor(s.xp/R.xpPerLevel);
  assert.equal(s.earnedSkillPoints,earned);assert.equal(s.level,earned+1);assert.equal(s.availableSkillPoints,earned);
  if(firstPoint===null&&earned>0)firstPoint={tick:s.tick,xp:s.xp,hp:s.player.hp};
  for(const e of events){
   assert.equal(e.eventId,++cursor);assert.equal(e.tick,s.tick);assert(!seen.has(e.eventId));seen.add(e.eventId);
   if(e.kind==='contact'&&e.targetId===0&&e.hpDamage>0&&firstDamage===null)firstDamage={tick:s.tick,hp:s.player.hp};
   if(e.kind==='attackInterrupted'){
    assert(!interrupted.has(e.actorId),'same crawler interrupted more than once');interrupted.add(e.actorId);
    if(s.tick<=feel.openingInterruptUntil)earlyInterrupts++;
   }
   if(tuned&&e.kind==='contact'&&e.sourceId===0&&e.result==='hit'){
    const actor=s.creatures.find(a=>a.id===e.targetId);
    if(actor?.species==='abyssCrawler'){
     const dx=actor.position.x-e.targetPosition.x,dy=actor.position.y-e.targetPosition.y;
     const along=dx*e.direction.x+dy*e.direction.y;
     maxAlong=Math.max(maxAlong,along);if(along>0)positiveDisplacements++;if(along>1.1)knockSamples++;
    }
   }
  }
  for(const a of s.creatures.filter(a=>a.state==='active')){
   assert(Number.isFinite(a.position.x)&&Number.isFinite(a.position.y));
   assert(a.position.x>=s.bounds.minX+a.radius-1e-6&&a.position.x<=s.bounds.maxX-a.radius+1e-6);
   assert(a.position.y>=s.bounds.minZ+a.radius-1e-6&&a.position.y<=s.bounds.maxZ-a.radius+1e-6);
  }
 }
 const end=run.snapshot();
 assert(firstPoint,'no first upgrade in trace');
 assert.equal(firstPoint.xp,tuned?110:120);
 if(tuned){if(!(knockSamples>0))gateFailures.push(weapon+': no observable hit displacement >1.1 (max '+maxAlong+')');if(!firstDamage)gateFailures.push(weapon+': fixed seed idle trace became entirely damage-free; retune push');}
 results.push({weapon,tuned,firstDamage,firstPoint,earlyInterrupts,knockSamples,maxAlong,positiveDisplacements,endTick:end.tick,hp:end.player.hp,xp:end.xp,status:end.status});
}
console.log('G18_USER_FEEL_CORE '+JSON.stringify(results));
const manual=[];
for(const weapon of weapons)for(const tuned of [false,true]){
 const run=construct('manual-'+weapon+'-'+tuned,weapon,tuned);let firstDamage=null,retreatTicks=0;
 for(let n=0;n<900;n++){
  const s=run.snapshot();if(s.status!=='running')break;
  const p=s.player.position;
  const threats=s.creatures.filter(a=>a.state==='active'&&a.attack?.phase==='windup'&&a.attack.contactTick-s.tick<=12&&Math.hypot(p.x-a.position.x,p.y-a.position.y)<45)
    .sort((a,b)=>a.attack.contactTick-b.attack.contactTick||a.id-b.id);
  let movement;
  if(threats.length){const q=threats[0].position,dx=p.x-q.x,dy=p.y-q.y;if(Math.hypot(dx,dy)>0){movement={x:dx,y:dy};retreatTicks++;}}
  const events=run.step({autoEngage:true,...(movement?{movement}:{})});
  if(firstDamage===null&&events.some(e=>e.kind==='contact'&&e.targetId===0&&e.hpDamage>0))firstDamage=run.snapshot().tick;
 }
 const end=run.snapshot();manual.push({weapon,tuned,firstDamage,retreatTicks,hp:end.player.hp,kills:end.kills,xp:end.xp});
}
console.log('G18_USER_FEEL_MANUAL '+JSON.stringify(manual));

assert.equal(gateFailures.length,0,gateFailures.join('; '));
