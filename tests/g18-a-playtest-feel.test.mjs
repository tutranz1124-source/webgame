import assert from 'node:assert/strict';
import test from 'node:test';
import {BridgeboundRun, G18_PLAYTEST_FEEL as feel} from '../src/core/bridgebound.ts';

const weapons=['warGauntlets','dualBlades','claws'];
const make=(weapon,tuned,seed=0,id='feel')=>{
  const g=weapon==='warGauntlets';
  return new BridgeboundRun(id,seed,'breach','riposte','viabilityTrial','momentumTrial','none',
    weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',
    'g17OpenCrossing','balanced',tuned);
};
const length=(v)=>Math.hypot(v.x,v.y);

// White-box fixture intentionally places one legal ordinary enemy in a real
// committed windup; natural auto traces do not reliably exercise this branch.
function fixture(weapon,tuned,tick=500){
  const run=make(weapon,tuned);
  run.tick=tick;
  run.hero.position={x:600,y:600};
  const victim={id:1,species:'abyssCrawler',hp:36,position:{x:629,y:600},
    state:'active',stageTick:100,queuedTick:1,anchor:null,attempts:1,attack:null,
    staggerUntil:0,staggerUsed:false,burn:null,preferredAnchor:null,
    siegeOrderId:null,role:'pursuer',flankSign:1,readySince:null};
  run.actors=[victim];
  victim.attack=run.startAttack(1,0,victim.position,run.hero.position);
  const attack=run.startAttack(0,1,run.hero.position,victim.position);
  run.events=[];
  const hit=()=>run.resolve(0,attack,{windowId:0,tick:run.tick,hand:attack.hand,damage:1});
  return {run,victim,hit};
}
for(const weapon of weapons){
  test(weapon+' earned interruption is once per enemy, anchored to a real contact',()=>{
    const {run,victim,hit}=fixture(weapon,true);
    const attackId=victim.attack.id;
    hit();
    const [contact,interrupt]=run.events;
    assert.equal(contact.kind,'contact');assert.equal(contact.result,'hit');
    assert.equal(contact.hpDamage,1);
    assert.deepEqual(contact.targetPosition,{x:629,y:600});
    assert.equal(interrupt.kind,'attackInterrupted');
    assert.equal(interrupt.attackId,attackId);
    assert.equal(interrupt.causedByEventId,contact.eventId);
    assert.equal(victim.attack,null);assert(victim.staggerUsed);
    assert(victim.position.x>629);
    assert(victim.position.x<=629+feel.knockback[weapon]+1e-8);
    run.tick=victim.staggerUntil;
    victim.position={x:629,y:600};
    victim.attack=run.startAttack(1,0,victim.position,run.hero.position);
    run.events=[];
    hit();
    assert.equal(run.events.filter(e=>e.kind==='attackInterrupted').length,0);
    assert(victim.attack);
  });
  test(weapon+' miss, fatal, elite and committed contact do not acquire extra interruption',()=>{
    const miss=fixture(weapon,true);miss.victim.position={x:800,y:600};miss.hit();
    assert.equal(miss.run.events[0].result,'miss');assert.equal(miss.victim.position.x,800);
    assert(miss.victim.attack);
    const fatal=fixture(weapon,true);fatal.victim.hp=1;fatal.hit();
    assert.equal(fatal.run.events[0].result,'fatal');assert.equal(fatal.victim.position.x,629);
    assert.equal(fatal.run.events.filter(e=>e.kind==='attackInterrupted').length,0);
    const elite=fixture(weapon,true);elite.victim.species='stoneback';elite.hit();
    assert.equal(elite.victim.position.x,629);assert(elite.victim.attack);
    const committed=fixture(weapon,true);committed.run.tick+=36;committed.hit();
    assert(committed.victim.attack);
    assert.equal(committed.run.events.filter(e=>e.kind==='attackInterrupted').length,0);
  });
  test(weapon+' exact point thresholds and later intervals',()=>{
    const run=make(weapon,true);
    for(const [xp,points] of [[0,0],[109,0],[110,1],[229,1],[230,2],[349,2],[350,3]]){
      run.xp=xp;
      const s=run.snapshot();
      assert.equal(s.level,points+1);assert.equal(s.earnedSkillPoints,points);
      assert.equal(s.availableSkillPoints,points);
    }
  });
}
test('opening extension expires and control retains legacy rules',()=>{
  for(const weapon of ['dualBlades','claws']){
    for(const [tuned,tick] of [[false,500],[true,feel.openingInterruptUntil+1]]){
      const {run,victim,hit}=fixture(weapon,tuned,tick);hit();
      assert(victim.attack);
      assert.equal(run.events.filter(e=>e.kind==='attackInterrupted').length,0);
    }
  }
});

// Public API paired trace: six ingress seeds, same input per replay.
// Report balance outcomes without treating zero damage as proof of invulnerability.
function trace(weapon,tuned,seed,manual){
  const run=make(weapon,tuned,seed);
  let cursor=0,firstDamage=null,firstPoint=null,interrupts=0,misses=0,damage=0,enemyContacts=0;
  let retreatTicks=0, maxAlong=0, positiveDisplacements=0, knockSamples=0;
  for(let n=0;n<7200;n++){
    const before=run.snapshot();
    if(before.status!=='running')break;
    const threat=manual&&before.creatures.find(a=>a.state==='active'&&a.attack?.phase==='windup');
    let input={autoEngage:true};
    if(threat){
      const v={x:before.player.position.x-threat.position.x,y:before.player.position.y-threat.position.y};
      if(length(v)>0){input={autoEngage:false,movement:v};retreatTicks++;}
    }
    const events=run.step(input),after=run.snapshot();
    for(const e of events){
      assert.equal(e.eventId,++cursor);assert.equal(e.tick,after.tick);
      if(e.kind==='attackInterrupted')interrupts++;
      if(tuned&&e.kind==='contact'&&e.sourceId===0&&e.result==='hit'){
        const actor=after.creatures.find(a=>a.id===e.targetId);
        if(actor?.species==='abyssCrawler'){
          const along=(actor.position.x-e.targetPosition.x)*e.direction.x+
            (actor.position.y-e.targetPosition.y)*e.direction.y;
          maxAlong=Math.max(maxAlong,along);
          if(along>1e-6)positiveDisplacements++;
          if(along>1.1)knockSamples++;
        }
      }
      if(e.kind==='contact'&&e.targetId===0){
        enemyContacts++;damage+=e.hpDamage;
        if(e.hpDamage===0)misses++;
        else if(firstDamage===null)firstDamage=after.tick;
      }
    }
    if(firstPoint===null&&after.earnedSkillPoints>0)firstPoint=after.tick;
  }
  const end=run.snapshot();
  return {weapon,tuned,seed,manual,firstDamage,firstPoint,interrupts,misses,damage,enemyContacts,retreatTicks,maxAlong,positiveDisplacements,knockSamples,hp:end.player.hp,xp:end.xp,status:end.status,tick:end.tick};
}
test('paired deterministic opening and survival matrix',()=>{
  const rows=[];
  for(const weapon of weapons)for(const seed of [0,1,2,3,4,5])for(const tuned of [false,true])for(const manual of [false,true]){
    const row=trace(weapon,tuned,seed,manual);
    assert.deepEqual(trace(weapon,tuned,seed,manual),row);
    rows.push(row);
  }
  console.log('G18_A_FEEL_MATRIX '+JSON.stringify(rows));
  for(const row of rows.filter(r=>r.tuned&&!r.manual)){
    assert(row.firstDamage!==null,JSON.stringify(row)+'; auto trace must retain earned threat');
    assert(row.firstPoint!==null,JSON.stringify(row)+'; first earned point missing');
    // Mirror the existing D fixed-seed observable displacement gate without
    // requiring every contact (or every seed) to be unblocked by geometry.
    if(row.seed===0)assert(row.knockSamples>0,JSON.stringify(row)+'; no observable hit displacement >1.1');
  }
});

// Successor adds a per-actor cooldown and caps displacement inside a pending bite.
test('knockback cooldown and pending bite range preserve earned threat',()=>{
  for(const weapon of weapons){
    const {run,victim}=fixture(weapon,true);
    victim.attack=null;
    run.applyPlaytestKnockback(victim,{x:1,y:0});
    const pushed=victim.position.x;
    assert(pushed>629);
    run.tick+=feel.knockbackCooldown-1;
    run.applyPlaytestKnockback(victim,{x:1,y:0});
    assert.equal(victim.position.x,pushed);
    run.tick++;
    run.applyPlaytestKnockback(victim,{x:1,y:0});
    assert(victim.position.x>pushed);
    const committed=fixture(weapon,true);
    committed.victim.position={x:631.9,y:600};
    committed.run.applyPlaytestKnockback(committed.victim,{x:1,y:0});
    assert(committed.victim.position.x<=631.95+1e-8);
    assert(committed.victim.attack);
  }
});
test('opening readiness delay requires continuous legal eligibility',()=>{
  const {run,victim}=fixture('dualBlades',true);
  victim.attack=null;victim.readySince=null;
  run.scheduleAttackOpportunity();assert.equal(run.attackGrant,null);
  run.tick+=feel.openingReadyDelay-1;
  run.scheduleAttackOpportunity();assert.equal(run.attackGrant,null);
  run.tick++;
  run.scheduleAttackOpportunity();assert.equal(run.attackGrant,victim.id);
  victim.position={x:700,y:600};
  run.scheduleAttackOpportunity();assert.equal(victim.readySince,null);
  victim.position={x:629,y:600};
  run.scheduleAttackOpportunity();assert.equal(run.attackGrant,null);
});

test('successful knockback survives the current tick without extending recovery',()=>{
  for(const weapon of weapons){
    const {run,victim}=fixture(weapon,true);
    victim.attack=null;victim.position={x:633,y:600};
    run.applyPlaytestKnockback(victim,{x:1,y:0});
    const pushed=victim.position.x;
    assert(pushed>633);
    const stagger=victim.staggerUntil;
    run.advanceCrawler(victim);
    assert.equal(victim.position.x,pushed);
    assert.equal(victim.staggerUntil,stagger);
    run.tick++;
    run.advanceCrawler(victim);
    assert(victim.position.x<pushed);
    assert.equal(victim.staggerUntil,stagger);
    // A pending legal bite still resolves on its original contact tick.
    const committed=fixture(weapon,true);
    const attack=committed.victim.attack;
    committed.run.tick=attack.startTick+36;
    committed.run.applyPlaytestKnockback(committed.victim,{x:1,y:0});
    committed.run.advanceCrawler(committed.victim);
    assert(committed.run.events.some(e=>e.kind==='contact'&&e.sourceId===1&&e.attackId===attack.id&&e.hpDamage>0));
  }
});
