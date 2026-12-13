import test from 'node:test';
import assert from 'node:assert/strict';
import { BridgeboundRun, BRIDGEBOUND_V1 as R, BRIDGEBOUND_ANCHORS, bridgeboundCrowdStep, BRIDGEBOUND_ELITE } from '../src/core/bridgebound.ts';

function simulate(seed,ticks,input=()=>({})){
  const run=new BridgeboundRun('g15-test',seed),events=[];
  for(let i=0;i<ticks;i++)events.push(...run.step(input(i)));
  return {snapshot:run.snapshot(),events};
}
test('G15 is a fresh isolated gauntlet run on candidate extended bounds',()=>{
  const run=new BridgeboundRun('fresh');
  const s=run.snapshot();
  assert.equal(s.mode,'bridgebound');assert.equal(s.version,1);
  assert.equal(s.weaponId,'warGauntlets');assert.equal(s.xp,0);
  assert.equal(s.creatures.length,0);assert.deepEqual(s.bounds,{minX:370,maxX:830,minZ:530,maxZ:670});
  assert.equal(BRIDGEBOUND_ANCHORS.length,6);
  assert.throws(()=>new BridgeboundRun('',0));
});
test('natural ingress is ordered and pre-admission creatures cannot attack or grant XP',()=>{
  const run=new BridgeboundRun('ingress'),states=[];
  for(let i=0;i<97;i++){
    const events=run.step({autoEngage:false});
    states.push(...events.filter(e=>e.kind==='ingress').map(e=>e.state));
    assert.equal(events.some(e=>e.kind==='contact'||e.kind==='kill'||e.kind==='attackStarted'),false);
    if(i<96)assert.equal(run.snapshot().creatures[0].targetable,false);
  }
  assert.deepEqual(states,['queued','climb','crest','land','active']);
  assert.equal(run.snapshot().creatures[0].targetable,true);
  assert.equal(run.snapshot().xp,0);
});
test('natural combat receipts, earned XP, admission and identities reconcile',()=>{
  const {snapshot:s,events}=simulate(0,3600);
  const contacts=events.filter(e=>e.kind==='contact'),kills=events.filter(e=>e.kind==='kill');
  const starts=new Map(events.filter(e=>e.kind==='attackStarted').map(e=>[e.attack.id,e]));
  const admitted=new Map(events.filter(e=>e.kind==='ingress'&&e.state==='active').map(e=>[e.actorId,e.tick]));
  assert.ok(contacts.some(e=>e.sourceId===0&&e.hpDamage>0));
  assert.ok(contacts.some(e=>e.targetId===0&&e.hpDamage>0));
  assert.ok(kills.length>0);
  assert.equal(new Set(events.map(e=>e.eventId)).size,events.length);
  assert.equal(new Set(contacts.map(e=>e.attackId)).size,contacts.length);
  for(const c of contacts){
    const start=starts.get(c.attackId);
    assert.ok(start);assert.equal(c.tick,start.attack.contactTick);
    assert.equal(c.sourceId,start.sourceId);
    assert.equal(c.targetId,start.attack.targetId);
    assert.ok(admitted.get(c.sourceId||c.targetId)<=c.tick);
    assert.equal(c.result==='miss',c.hpDamage===0);
  }
  for(const k of kills)assert.ok(contacts.some(c=>c.attackId===k.attackId&&c.targetId===k.actorId&&c.result==='fatal'));
  assert.equal(s.xp,kills.reduce((sum,k)=>sum+k.xp,0));
  assert.equal(s.kills,kills.length);assert.equal(s.player.hp,R.player.hp-contacts.filter(c=>c.targetId===0).reduce((sum,c)=>sum+c.hpDamage,0));
  console.log('G15_GAUNTLET_NATURAL',JSON.stringify({tick:s.tick,status:s.status,kills:s.kills,xp:s.xp,hp:s.player.hp,contacts:contacts.length}));
});
test('seeded replay, pause and caller mutation isolation',()=>{
  assert.deepEqual(simulate(17,1800),simulate(17,1800));
  const run=new BridgeboundRun('pause',17);
  for(let i=0;i<40;i++)run.step();
  const before=run.snapshot();run.setPaused(true);
  for(let i=0;i<120;i++)assert.deepEqual(run.step(),[]);
  run.setPaused(false);assert.deepEqual(run.snapshot(),before);
  before.player.position.x=-100;before.creatures[0].position.x=-100;
  assert.notEqual(run.snapshot().player.position.x,-100);
  assert.notEqual(run.snapshot().creatures[0].position.x,-100);
});
test('manual movement overrides auto and stays inside the deck; actor budget is bounded',()=>{
  const run=new BridgeboundRun('manual',2027);
  for(let i=0;i<18000;i++){
    run.step({movement:{x:1,y:0}});
    const s=run.snapshot();
    assert.ok(s.player.position.x<=R.bounds.maxX-R.player.radius);
    assert.ok(s.creatures.length<=R.ingress.maxActors);
    assert.ok(s.creatures.filter(a=>a.state!=='queued').length<=R.ingress.maxCommitted);
    if(s.status==='defeat'){assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),s);break;}
  }
  assert.ok(run.snapshot().player.position.x>600);
});
test('occupied landing retracts instead of admitting through the player',()=>{
  const run=new BridgeboundRun('blocked',1);
  run.step({autoEngage:false});
  // First reservation is x600, z544; walk to it during the climb.
  for(let i=0;i<22;i++)run.step({movement:{x:0,y:-1},autoEngage:false});
  const events=[];
  for(let i=0;i<115;i++)events.push(...run.step({autoEngage:false}));
  assert.ok(events.some(e=>e.kind==='ingress'&&e.actorId===1&&e.state==='retract'));
  assert.ok(!events.some(e=>e.kind==='ingress'&&e.actorId===1&&e.state==='active'));
  assert.equal(run.snapshot().xp,0);
});

test('earned purchases are run-local, non-pausing, and lock new combo windows at attack start',()=>{
  const run=new BridgeboundRun('skills',0),events=[];
  const purchase={runId:'skills',skillId:'doubleStrike'};
  const early=run.step({purchase});
  assert.ok(!early.some(e=>e.kind==='skillPurchased'));
  for(let i=0;i<3600&&run.snapshot().availableSkillPoints===0;i++)events.push(...run.step());
  const before=run.snapshot();
  assert.ok(before.availableSkillPoints>=1,'natural kills must earn a point');
  assert.ok(before.xp>=R.xpPerLevel);
  assert.equal(run.step({purchase:{...purchase,runId:'stale'}}).some(e=>e.kind==='skillPurchased'),false);
  const purchased=run.step({purchase});
  assert.equal(purchased.filter(e=>e.kind==='skillPurchased').length,1);
  assert.equal(run.snapshot().availableSkillPoints,before.availableSkillPoints-1);
  assert.equal(run.snapshot().paused,false);
  assert.equal(run.step({purchase}).some(e=>e.kind==='skillPurchased'),false);
  for(let i=0;i<3600;i++)events.push(...run.step({purchase}));
  const combos=events.filter(e=>e.kind==='attackStarted'&&e.attack.doubleStrike);
  assert.ok(combos.length>0);
  let complete=0;
  for(const e of combos){
    const w=e.attack.windows;
    assert.equal(w.length,2);assert.notEqual(w[0].hand,w[1].hand);
    assert.equal(w[1].tick-e.tick,42);assert.equal(e.attack.endTick-e.tick,84);
    const hits=events.filter(c=>c.kind==='contact'&&c.attackId===e.attack.id);
    assert.equal(new Set(hits.map(c=>c.windowId)).size,hits.length);
    for(const hit of hits){
      assert.equal(hit.tick,w[hit.windowId].tick);assert.equal(hit.hand,w[hit.windowId].hand);
      assert.ok(hit.hpDamage<=w[hit.windowId].damage);
    }
    if(hits.length===2&&hits.every(c=>c.hpDamage>0))complete++;
  }
  assert.ok(complete>0,'at least one natural two-hit combo');
  assert.equal(run.snapshot().skills.find(s=>s.id==='doubleStrike').owned,true);
  assert.equal(new BridgeboundRun('fresh').snapshot().skills.some(s=>s.owned),false);
});
test('Iron Guard is earned, conditional, and accounted in real incoming receipts',()=>{
  const run=new BridgeboundRun('guard',0),events=[];
  for(let i=0;i<3600&&run.snapshot().availableSkillPoints===0;i++)run.step({autoEngage:false});
  assert.ok(run.snapshot().availableSkillPoints>=1);
  const p=run.step({autoEngage:false,purchase:{runId:'guard',skillId:'ironGuard'}});
  assert.equal(p.filter(e=>e.kind==='skillPurchased').length,1);
  const hp=run.snapshot().player.hp;
  let guarded=0;
  for(let i=0;i<18000;i++){
    const es=run.step({autoEngage:false});
    for(const e of es){
      if(e.kind==='contact'&&e.targetId===0){
        events.push(e);
        if(e.mitigatedDamage>0){
          guarded++;assert.equal(e.mitigatedDamage,3);
          assert.ok(e.hpDamage>0&&e.hpDamage<=5);
          assert.equal(e.guardMitigation,3);assert.equal(run.snapshot().player.guardUntil,0);
        }
      }
    }
    if(run.snapshot().status==='defeat')break;
  }
  assert.ok(guarded>0,'natural recovery must mitigate at least one bite');
  assert.equal(run.snapshot().player.hp,hp-events.reduce((sum,e)=>sum+e.hpDamage,0));
  console.log('G15_IRON_GUARD_NATURAL',JSON.stringify({guarded,contacts:events.length,hp:run.snapshot().player.hp}));
});
test('skill choices reject unknown IDs and paused commands without spending or advancing',()=>{
  const run=new BridgeboundRun('paused',17);
  for(let i=0;i<3600&&run.snapshot().availableSkillPoints===0;i++)run.step();
  assert.ok(run.snapshot().availableSkillPoints>=1);
  run.setPaused(true);
  const before=run.snapshot();
  assert.deepEqual(run.step({purchase:{runId:'paused',skillId:'doubleStrike'}}),[]);
  assert.deepEqual(run.snapshot(),before);
  run.setPaused(false);
  const count=run.snapshot().availableSkillPoints;
  assert.ok(!run.step({purchase:{runId:'paused',skillId:'toString'}}).some(e=>e.kind==='skillPurchased'));
  assert.equal(run.snapshot().availableSkillPoints,count);
});

test('real interrupts cancel only uncommitted crawler attacks once per actor',()=>{
  const {snapshot:s,events}=simulate(0,3600);
  const starts=new Map(events.filter(e=>e.kind==='attackStarted').map(e=>[e.attack.id,e]));
  const contacts=new Map(events.filter(e=>e.kind==='contact').map(e=>[e.eventId,e]));
  const interrupts=events.filter(e=>e.kind==='attackInterrupted');
  assert.ok(interrupts.length>0);
  assert.equal(new Set(interrupts.map(e=>e.actorId)).size,interrupts.length);
  for(const e of interrupts){
    const start=starts.get(e.attackId),hit=contacts.get(e.causedByEventId);
    assert.ok(start&&hit);assert.equal(start.sourceId,e.actorId);
    assert.equal(hit.sourceId,0);assert.equal(hit.targetId,e.actorId);
    assert.equal(hit.result,'hit');assert.ok(hit.hpDamage>0);
    assert.equal(hit.tick,e.tick);assert.ok(e.tick<start.attack.contactTick);
    assert.equal(e.untilTick-e.tick,R.crawler.interruptRecovery);
    assert.ok(!events.some(c=>c.kind==='contact'&&c.attackId===e.attackId));
    assert.ok(!events.some(c=>c.kind==='attackStarted'&&c.sourceId===e.actorId&&c.tick>=e.tick&&c.tick<e.untilTick));
  }
  assert.equal(s.xp,s.kills*R.crawler.xp);
});
test('matched natural 300s opening probes preserve earned XP, bounded ingress and real damage',()=>{
  const rows=[];
  for(const seed of [0,17,2027])for(const autoEngage of [true,false])for(const first of ['doubleStrike','ironGuard']){
    const run=new BridgeboundRun('pacing-'+seed+'-'+autoEngage+'-'+first,seed);
    let firstPoint=null,purchases=0,damage=0,interrupts=0,guarded=0,contacts=0,comboContacts=0;
    for(let i=0;i<18000;i++){
      const before=run.snapshot();
      const next=before.skills.find(s=>s.id===first&&!s.owned)??before.skills.find(s=>s.id!=='counterPunch'&&!s.owned);
      const es=run.step({autoEngage,purchase:next&&next.available?{runId:before.runId,skillId:next.id}:undefined});
      const s=run.snapshot();
      if(firstPoint===null&&s.earnedSkillPoints>0)firstPoint=s.tick;
      for(const e of es){
        if(e.kind==='skillPurchased')purchases++;
        if(e.kind==='attackInterrupted')interrupts++;
        if(e.kind==='contact'&&e.targetId===0){damage+=e.hpDamage;if(e.mitigatedDamage)guarded++;}
        if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage){contacts++;if(e.windowId===1)comboContacts++;}
      }
      assert.ok(s.creatures.length<=R.ingress.maxActors);
      assert.ok(s.creatures.filter(a=>a.state!=='queued').length<=R.ingress.maxCommitted);
      assert.equal(s.xp,s.kills*R.crawler.xp);
      assert.equal(s.availableSkillPoints,s.earnedSkillPoints-purchases);
      assert.equal(s.player.hp,R.player.hp-damage);
      if(s.status==='defeat')break;
    }
    const s=run.snapshot();
    assert.ok(contacts>0&&interrupts>0);
    // Pacing objective for this auto-engagement candidate, not a stationary
    // survival requirement. Stationary controls must still report failures.
    if(autoEngage){assert.ok(firstPoint>=1800&&firstPoint<=3600);assert.ok(s.tick>=3600);}
    rows.push({seed,autoEngage,first,seconds:s.tick/60,status:s.status,kills:s.kills,xp:s.xp,hp:s.player.hp,
      firstPointSeconds:firstPoint===null?null:firstPoint/60,purchases,damage,interrupts,guarded,contacts,comboContacts});
  }
  console.log('G15_PACING_MATRIX',JSON.stringify(rows));
});

test('earned Fire/Earth attunement is exclusive, run-scoped and never spends skill points',()=>{
  for(const element of ['fire','earth']){
    const run=new BridgeboundRun('element-'+element,0),command={runId:'element-'+element,element};
    assert.ok(!run.step({attune:command}).some(e=>e.kind==='elementSelected'));
    const events=[];
    for(let i=0;i<18000&&!run.snapshot().attunementAvailable;i++){
      const s=run.snapshot(),skill=s.skills.find(k=>k.id!=='counterPunch'&&k.available&&k.id!=='resonantImpact');
      events.push(...run.step({purchase:skill?{runId:s.runId,skillId:skill.id}:undefined}));
    }
    const before=run.snapshot();
    assert.equal(before.level,4);assert.equal(before.element,null);
    run.setPaused(true);assert.deepEqual(run.step({attune:command}),[]);run.setPaused(false);
    assert.ok(!run.step({attune:{...command,runId:'stale'}}).some(e=>e.kind==='elementSelected'));
    assert.ok(!run.step({attune:{...command,element:'toString'}}).some(e=>e.kind==='elementSelected'));
    const es=run.step({attune:command});assert.equal(es.filter(e=>e.kind==='elementSelected').length,1);
    assert.equal(run.snapshot().availableSkillPoints,before.availableSkillPoints);
    assert.equal(run.snapshot().element,element);assert.equal(run.snapshot().attunementAvailable,false);
    assert.ok(!run.step({attune:{...command,element:element==='fire'?'earth':'fire'}}).some(e=>e.kind==='elementSelected'));
    assert.equal(run.snapshot().element,element);assert.equal(run.snapshot().paused,false);
    assert.equal(new BridgeboundRun('new').snapshot().element,null);
  }
});
test('natural Fire burns are finite, traceable and cannot duplicate earned kills',()=>{
  const run=new BridgeboundRun('fire',0),events=[];
  for(let i=0;i<18000;i++){
    const s=run.snapshot(),skill=s.skills.find(k=>k.id!=='counterPunch'&&k.available&&k.id!=='resonantImpact');
    events.push(...run.step({purchase:skill?{runId:s.runId,skillId:skill.id}:undefined,
      attune:s.attunementAvailable?{runId:s.runId,element:'fire'}:undefined}));
    if(run.snapshot().status==='defeat')break;
  }
  const applied=events.filter(e=>e.kind==='burnApplied'),damage=events.filter(e=>e.kind==='elementDamage');
  const index=new Map(events.map(e=>[e.eventId,e]));
  assert.ok(applied.length>0&&damage.length>0);
  for(const e of applied){
    const cause=index.get(e.originEventId);
    assert.equal(cause.kind,'contact');assert.equal(cause.result,'hit');assert.equal(cause.element,'fire');
    assert.equal(cause.targetId,e.actorId);assert.equal(cause.attackId,e.attackId);
    const ticks=damage.filter(d=>d.originEventId===e.originEventId);
    assert.ok(ticks.length<=4);
    ticks.forEach((d,i)=>{assert.equal(d.tick,e.tick+(i+1)*12);assert.ok(d.hpDamage>0&&d.hpDamage<=4);});
  }
  const kills=events.filter(e=>e.kind==='kill');
  assert.equal(new Set(kills.map(e=>e.actorId)).size,kills.length);
  for(const k of kills){const cause=index.get(k.causeEventId);assert.equal(cause.result,'fatal');assert.ok(cause.kind==='contact'||cause.kind==='elementDamage');}
  assert.equal(run.snapshot().xp,kills.length*R.crawler.xp);
  console.log('G15_FIRE_NATURAL',JSON.stringify({applications:applied.length,ticks:damage.length,damage:damage.reduce((n,e)=>n+e.hpDamage,0),kills:kills.length,hp:run.snapshot().player.hp,seconds:run.snapshot().tick/60}));
});
test('Earth trades recovery time for one contact-earned ward, never elemental damage',()=>{
  const run=new BridgeboundRun('earth',1),events=[];
  for(let i=0;i<18000;i++){
    const s=run.snapshot(),skill=s.skills.find(k=>k.id!=='counterPunch'&&k.available&&k.id!=='resonantImpact');
    events.push(...run.step({purchase:skill?{runId:s.runId,skillId:skill.id}:undefined,
      attune:s.attunementAvailable?{runId:s.runId,element:'earth'}:undefined}));
    if(run.snapshot().status==='defeat')break;
  }
  const attacks=events.filter(e=>e.kind==='attackStarted'&&e.attack.element==='earth');
  const guarded=events.filter(e=>e.kind==='contact'&&e.earthMitigation>0);
  assert.ok(attacks.length>0);assert.ok(guarded.length>0);
  for(const e of attacks){assert.equal(e.sourceId,0);assert.equal(e.attack.windows[0].damage,20);if(e.attack.doubleStrike)assert.equal(e.attack.windows[1].damage,16);assert.equal(e.attack.endTick-e.tick,e.attack.doubleStrike?95:71);}
  assert.equal(events.some(e=>e.kind==='elementDamage'||e.kind==='burnApplied'),false);
  for(const e of guarded){assert.equal(e.earthMitigation,3);assert.equal(e.targetId,0);assert.ok(e.hpDamage>0);assert.ok(e.mitigatedDamage<=6);}
  assert.equal(run.snapshot().player.hp,R.player.hp-events.filter(e=>e.kind==='contact'&&e.targetId===0).reduce((n,e)=>n+e.hpDamage,0));
  console.log('G15_EARTH_NATURAL',JSON.stringify({attacks:attacks.length,warded:guarded.length,kills:run.snapshot().kills,hp:run.snapshot().player.hp,seconds:run.snapshot().tick/60}));
});

test('Fire can earn a kill from a delayed burn when a real follow-up misses',()=>{
  const run=new BridgeboundRun('burn-kill',0),events=[];
  let retreat=null,retreatUntil=0;
  for(let i=0;i<18000;i++){
    const s=run.snapshot(),skill=s.skills.find(k=>k.id!=='counterPunch'&&k.available&&k.id!=='resonantImpact');
    const es=run.step({purchase:skill?{runId:s.runId,skillId:skill.id}:undefined,
      attune:s.attunementAvailable?{runId:s.runId,element:'fire'}:undefined,
      movement:s.tick<retreatUntil?retreat:undefined,autoEngage:s.tick>=retreatUntil});
    events.push(...es);
    for(const e of es)if(e.kind==='burnApplied'&&retreat===null){
      const hit=es.find(c=>c.kind==='contact'&&c.eventId===e.originEventId);
      retreat={x:-hit.direction.x,y:-hit.direction.y};retreatUntil=e.tick+48;
    }
    if(es.some(e=>e.kind==='elementDamage'&&e.result==='fatal')||run.snapshot().status==='defeat')break;
  }
  const fatal=events.find(e=>e.kind==='elementDamage'&&e.result==='fatal');
  assert.ok(fatal,'real earned burn must complete one delayed kill');
  const kill=events.find(e=>e.kind==='kill'&&e.causeEventId===fatal.eventId);
  assert.ok(kill);assert.equal(kill.actorId,fatal.actorId);
  assert.equal(events.filter(e=>e.kind==='kill'&&e.actorId===fatal.actorId).length,1);
  assert.equal(run.snapshot().xp,events.filter(e=>e.kind==='kill').length*R.crawler.xp);
});

test('earned resonance unlock and bounded contact-driven signature matrix',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of [null,'fire','earth'])for(const resonance of element?[false,true]:[false]){
    const run=new BridgeboundRun('signature-'+seed+'-'+element+'-'+resonance,seed);
    const events=[];let selectedAt=null,unlockedAt=null,spent=0,incoming=0;
    assert.ok(!run.step({purchase:{runId:run.runId,skillId:'resonantImpact'}}).some(e=>e.kind==='skillPurchased'));
    for(let i=1;i<18000;i++){
      const before=run.snapshot();
      const skill=before.skills.find(k=>k.id!=='counterPunch'&&k.available&&(resonance||k.id!=='resonantImpact'));
      const es=run.step({purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,
        attune:element&&before.attunementAvailable?{runId:before.runId,element}:undefined});
      events.push(...es);
      const after=run.snapshot();
      for(const e of es){
        if(e.kind==='elementSelected')selectedAt=e.tick;
        if(e.kind==='skillPurchased'){spent+=e.cost;if(e.skillId==='resonantImpact'){
          unlockedAt=e.tick;assert.ok(before.level>=5);assert.equal(before.element,element);assert.equal(e.cost,2);
        }}
        if(e.kind==='contact'&&e.targetId===0)incoming+=e.hpDamage;
      }
      assert.equal(after.availableSkillPoints,after.earnedSkillPoints-spent);
      assert.equal(after.player.hp,R.player.hp-incoming);
      if(after.signature)assert.ok(after.signature.charge>=0&&after.signature.charge<=after.signature.chargeRequired);
      if(after.status==='defeat')break;
    }
    const s=run.snapshot(),index=new Map(events.map(e=>[e.eventId,e]));
    const releases=events.filter(e=>e.kind==='signatureReleased'),hits=events.filter(e=>e.kind==='signatureDamage');
    const kills=events.filter(e=>e.kind==='kill');
    assert.equal(new Set(kills.map(e=>e.actorId)).size,kills.length);
    assert.equal(s.xp,kills.length*R.crawler.xp);
    assert.equal(new Set(releases.map(e=>e.attackId)).size,releases.length);
    for(const e of releases){
      const c=index.get(e.originEventId);
      assert.equal(c.kind,'contact');assert.equal(c.sourceId,0);assert.ok(c.hpDamage>0);
      assert.equal(c.attackId,e.attackId);assert.equal(c.tick,e.tick);assert.deepEqual(c.targetPosition,e.center);
      assert.ok(e.targetIds.length>=1&&e.targetIds.length<=3);
      assert.equal(new Set(e.targetIds).size,e.targetIds.length);
      const group=hits.filter(h=>h.releaseEventId===e.eventId);
      assert.deepEqual(group.map(h=>h.actorId),e.targetIds);
      for(const h of group){assert.equal(h.originEventId,e.originEventId);assert.equal(h.tick,e.tick);assert.ok(h.hpDamage>0&&h.hpDamage<=(element==='fire'?10:16));assert.ok(Math.hypot(h.targetPosition.x-e.center.x,h.targetPosition.y-e.center.y)<=e.radius);}
    }
    for(const k of kills){const cause=index.get(k.causeEventId);assert.ok(cause);assert.equal(cause.result,'fatal');}
    let charge=0;const chargedAttacks=new Set();
    for(const e of events){
      if(e.kind==='signatureCharged'){
        const c=index.get(e.originEventId);assert.equal(c.kind,'contact');assert.ok(c.hpDamage>0);assert.equal(c.tick,e.tick);
        if(e.element==='fire'){assert.equal(c.sourceId,0);assert.equal(c.element,'fire');assert.ok(!chargedAttacks.has(c.attackId));chargedAttacks.add(c.attackId);}
        else {assert.equal(c.targetId,0);assert.ok(c.earthMitigation>0);}
        charge++;assert.equal(e.charge,charge);assert.ok(charge<=e.chargeRequired);
      }
      if(e.kind==='signatureReleased'){assert.equal(charge,e.element==='fire'?3:1);charge=0;}
      if(e.kind==='defeat')charge=0;
    }
    assert.equal(s.signature?.charge??0,charge);
    if(!resonance){assert.equal(releases.length,0);assert.equal(unlockedAt,null);}
    else {assert.ok(unlockedAt!==null);assert.ok(releases.length>0);}
    rows.push({seed,element,resonance,seconds:s.tick/60,kills:s.kills,hp:s.player.hp,selectedAt,unlockedAt,releases:releases.length,
      signatureDamage:hits.reduce((n,e)=>n+e.hpDamage,0),signatureKills:hits.filter(e=>e.result==='fatal').length,
      warded:events.filter(e=>e.kind==='contact'&&e.earthMitigation>0).length});
  }
  console.log('G15_SIGNATURE_MATRIX',JSON.stringify(rows));
});

test('siege profile preserves verified opening and bounded deterministic order budget',()=>{
  const steady=new BridgeboundRun('same',1),siege=new BridgeboundRun('same',1,'siege');
  for(let i=0;i<7200;i++){
    const s=steady.snapshot(),skill=s.skills.find(k=>k.id!=='counterPunch'&&k.available&&k.id!=='resonantImpact');
    const input={purchase:skill?{runId:s.runId,skillId:skill.id}:undefined};
    assert.deepEqual(steady.step(input),siege.step(input));
    const a=steady.snapshot(),b=siege.snapshot();
    assert.deepEqual(a.player,b.player);assert.deepEqual(a.creatures,b.creatures);assert.equal(a.xp,b.xp);
  }
  assert.equal(siege.snapshot().siege.issued,0);
  assert.throws(()=>new BridgeboundRun('bad',0,'bogus'));
});
test('siege motifs preserve ingress budgets, real overlap and elemental receipt provenance',()=>{
  const rows=[];let totalMulti=0,totalSeismicInterrupt=0;
  for(const seed of [0,1,2])for(const element of [null,'fire','earth'])for(const resonance of element?[false,true]:[false]){
    const run=new BridgeboundRun('siege-'+seed+'-'+element+'-'+resonance,seed,'siege');
    const events=[],orders=[],admitted=new Set();let maxActive=0,maxClimbing=0,incoming=0,overlapTicks=0;
    for(let i=0;i<18000;i++){
      const s=run.snapshot(),skill=s.skills.find(k=>k.id!=='counterPunch'&&k.available&&(resonance||k.id!=='resonantImpact'));
      const es=run.step({purchase:skill?{runId:s.runId,skillId:skill.id}:undefined,
        attune:element&&s.attunementAvailable?{runId:s.runId,element}:undefined});
      events.push(...es);
      for(const e of es){
        if(e.kind==='siegeOrder')orders.push(e);
        if(e.kind==='ingress'&&e.state==='active')admitted.add(e.actorId);
        if(e.kind==='contact'){
          assert.ok(e.sourceId===0||admitted.has(e.sourceId));
          assert.ok(e.targetId===0||admitted.has(e.targetId));
          if(e.targetId===0)incoming+=e.hpDamage;
        }
      }
      const p=run.snapshot(),active=p.creatures.filter(a=>a.targetable).length,climbing=p.creatures.filter(a=>a.state==='climb').length;
      if(active>1&&p.tick>=7201)overlapTicks++;
      maxActive=Math.max(maxActive,active);maxClimbing=Math.max(maxClimbing,climbing);
      assert.ok(p.creatures.length<=R.ingress.maxActors);
      assert.ok(p.creatures.filter(a=>a.state!=='queued').length<=R.ingress.maxCommitted);
      const anchors=p.creatures.filter(a=>a.anchor!==null).map(a=>a.anchor);
      assert.equal(new Set(anchors).size,anchors.length);
      assert.equal(p.player.hp,R.player.hp-incoming);
      if(p.status==='defeat')break;
    }
    const s=run.snapshot(),index=new Map(events.map(e=>[e.eventId,e]));
    assert.ok(orders.length>=8);assert.ok(maxActive>=2&&maxClimbing>=2&&overlapTicks>0);
    assert.equal(s.siege.issued,orders.length);
    assert.equal(s.siege.dropped,orders.filter(e=>e.actorId===null).length);
    assert.equal(s.siege.accepted,orders.filter(e=>e.actorId!==null).length);
    for(let i=0;i<orders.length;i++){
      const e=orders[i];assert.equal(e.orderId,i);assert.equal(e.slot,i%4);
      assert.equal(e.motif,Math.floor(i/4)%2===0?'pincer':'pack');
      assert.ok(e.preferredAnchor>=0&&e.preferredAnchor<6);
      if(i+1<orders.length)assert.equal(orders[i+1].tick,e.nextOrderTick);
      if(e.slot===0&&i+4<orders.length)assert.equal(orders[i+4].tick,e.tick+540);
      if(e.actorId!==null)assert.ok(events.some(x=>x.kind==='ingress'&&x.state==='queued'&&x.actorId===e.actorId&&x.tick===e.tick));
    }
    const kills=events.filter(e=>e.kind==='kill');
    assert.equal(new Set(kills.map(e=>e.actorId)).size,kills.length);assert.equal(s.xp,kills.length*R.crawler.xp);
    const multi=events.filter(e=>e.kind==='signatureReleased'&&e.targetIds.length>1).length;
    const seismic=events.filter(e=>e.kind==='attackInterrupted'&&index.get(e.causedByEventId)?.kind==='signatureDamage').length;
    for(const e of events.filter(e=>e.kind==='signatureDamage'))assert.ok(admitted.has(e.actorId));
    totalMulti+=multi;totalSeismicInterrupt+=seismic;
    rows.push({seed,element,resonance,seconds:s.tick/60,hp:s.player.hp,kills:s.kills,orders:orders.length,dropped:s.siege.dropped,maxActive,maxClimbing,overlapTicks,multi,seismic});
  }
  console.log('G15_SIEGE_MATRIX',JSON.stringify({rows,totalMulti,totalSeismicInterrupt}));
});

test('crowd movement slides within speed budget and never creates new circle penetration',()=>{
  const from={x:600,y:600},obstacle={position:{x:622,y:600},radius:10};
  const step=bridgeboundCrowdStep(from,{x:1,y:0},2.5,12,[obstacle]);
  assert.ok(Math.hypot(step.x-from.x,step.y-from.y)<=2.5+1e-8);
  assert.ok(Math.hypot(step.x-622,step.y-600)>=22-1e-8);
  assert.notEqual(step.y,600);
  const overlapped={x:605,y:600};
  const escaped=bridgeboundCrowdStep(overlapped,{x:-1,y:0},2.5,12,[obstacle]);
  assert.ok(Math.hypot(escaped.x-622,escaped.y-600)>17);
  const wall=bridgeboundCrowdStep({x:818,y:600},{x:1,y:0},2.5,12,[]);
  assert.ok(wall.x<=818);assert.ok(Math.hypot(wall.x-818,wall.y-600)<=2.5+1e-8);
  assert.deepEqual(bridgeboundCrowdStep(from,{x:0,y:0},2.5,12,[]),from);
});
test('formation profile uses real flanking paths and bounded active-body clearance',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of [null,'fire','earth']){
    const run=new BridgeboundRun('formation-'+seed+'-'+element,seed,'formation');
    let prior=run.snapshot(),damage=0,flankSteps=0,minGap=Infinity,overlapFrames=0,multi=0,seismic=0;
    const roles=new Set(),events=[];
    for(let i=0;i<18000;i++){
      const skill=prior.skills.find(k=>k.id!=='counterPunch'&&k.available);
      const es=run.step({purchase:skill?{runId:prior.runId,skillId:skill.id}:undefined,
        attune:element&&prior.attunementAvailable?{runId:prior.runId,element}:undefined});
      events.push(...es);
      const s=run.snapshot();
      for(const e of es){
        if(e.kind==='contact'&&e.targetId===0)damage+=e.hpDamage;
        if(e.kind==='signatureReleased'&&e.targetIds.length>1)multi++;
        if(e.kind==='attackInterrupted'&&es.some(x=>x.kind==='signatureDamage'&&x.eventId===e.causedByEventId))seismic++;
      }
      assert.equal(s.player.hp,R.player.hp-damage);assert.equal(s.xp,s.kills*R.crawler.xp);
      assert.ok(s.creatures.length<=R.ingress.maxActors);
      if(s.tick>=7201){
        const active=s.creatures.filter(a=>a.targetable);
        const all=[{...s.player,radius:R.player.radius},...active.map(a=>({...a,radius:R.crawler.radius}))];
        const old=[{...prior.player,radius:R.player.radius},...prior.creatures.filter(a=>a.targetable).map(a=>({...a,radius:R.crawler.radius}))];
        let overlapping=false;
        for(let j=0;j<all.length;j++)for(let k=j+1;k<all.length;k++){
          const a=all[j],b=all[k],d=Math.hypot(a.position.x-b.position.x,a.position.y-b.position.y),limit=a.radius+b.radius;
          minGap=Math.min(minGap,d-limit);
          if(d<limit-1e-6){
            overlapping=true;
            const oa=old.find(x=>x.id===a.id),ob=old.find(x=>x.id===b.id);
            assert.ok(oa&&ob,'newly admitted body cannot overlap');
            const oldGap=Math.hypot(oa.position.x-ob.position.x,oa.position.y-ob.position.y);
            assert.ok(d>=oldGap-1e-6&&oldGap<limit,'cannot create or deepen penetration');
          }
        }
        if(overlapping)overlapFrames++;
        for(const a of active){
          roles.add(a.role);
          const old=prior.creatures.find(b=>b.id===a.id&&b.targetable);
          if(!old)continue;
          const dx=a.position.x-old.position.x,dy=a.position.y-old.position.y;
          assert.ok(Math.hypot(dx,dy)<=R.crawler.speed*R.tickSeconds+1e-6);
          if(old.attack&&a.attack&&old.attack.id===a.attack.id)assert.ok(Math.hypot(dx,dy)<1e-8);
          if(a.role==='flanker'&&Math.abs(dx)+Math.abs(dy)>0){
            const hx=s.player.position.x-old.position.x,hy=s.player.position.y-old.position.y;
            if(Math.abs(hx*dy-hy*dx)>1e-5)flankSteps++;
          }
        }
      }
      prior=s;if(s.status==='defeat')break;
    }
    assert.ok(roles.has('pursuer')&&roles.has('flanker'));assert.ok(flankSteps>0);
    const kills=events.filter(e=>e.kind==='kill');assert.equal(new Set(kills.map(e=>e.actorId)).size,kills.length);
    rows.push({seed,element,seconds:prior.tick/60,hp:prior.player.hp,kills:prior.kills,flankSteps,minGap,overlapFrames,multi,seismic});
  }
  console.log('G15_FORMATION_MATRIX',JSON.stringify(rows));
});

test('coordinated profile preserves formation opening and grants fair bounded real attack opportunities',()=>{
  const control=new BridgeboundRun('opening',1,'formation'),candidate=new BridgeboundRun('opening',1,'coordinated');
  for(let i=0;i<7200;i++){
    const p=control.snapshot(),skill=p.skills.find(k=>k.id!=='counterPunch'&&k.available);
    const input={purchase:skill?{runId:p.runId,skillId:skill.id}:undefined};
    assert.deepEqual(control.step(input),candidate.step(input));
    assert.deepEqual(control.snapshot().player,candidate.snapshot().player);
    assert.deepEqual(control.snapshot().creatures,candidate.snapshot().creatures);
  }
  const rows=[];
  for(const seed of [0,1,2])for(const [element,stationary] of [[null,false],['fire',false],['earth',false],['earth',true]]){
    const run=new BridgeboundRun('coord-'+seed+'-'+element,seed,'coordinated');
    const events=[];let lastStart=null,maxWindups=0,maxWait=0,waited=0,waitingFrames=0,damage=0,multi=0,seismic=0;
    let previous=run.snapshot();
    for(let i=0;i<18000;i++){
      const skill=previous.skills.find(k=>k.id!=='counterPunch'&&k.available);
      const es=run.step({autoEngage:!stationary||previous.tick<7200,purchase:skill?{runId:previous.runId,skillId:skill.id}:undefined,
        attune:element&&previous.attunementAvailable?{runId:previous.runId,element}:undefined});
      events.push(...es);
      const s=run.snapshot();
      for(const e of es){
        if(e.kind==='contact'&&e.targetId===0)damage+=e.hpDamage;
        if(e.kind==='signatureReleased'&&e.targetIds.length>1)multi++;
        if(e.kind==='attackInterrupted'&&es.some(x=>x.kind==='signatureDamage'&&x.eventId===e.causedByEventId))seismic++;
        if(e.kind==='attackStarted'&&e.sourceId!==0){
          if(e.tick>=7201&&lastStart!==null)assert.ok(e.tick-lastStart>=18);
          lastStart=e.tick;
        }
        if(e.kind==='attackOpportunity'){
          const start=es.find(x=>x.kind==='attackStarted'&&x.attack.id===e.attackId);
          assert.ok(start);assert.equal(start.sourceId,e.actorId);assert.equal(start.tick,e.tick);
          assert.equal(start.attack.contactTick-e.tick,R.crawler.windup);
          assert.equal(e.waitedTicks,e.tick-e.readySince);assert.ok(e.waitedTicks>=0);
          maxWait=Math.max(maxWait,e.waitedTicks);if(e.waitedTicks)waited++;
          const earlier=previous.creatures.filter(a=>a.readySince!==null&&a.id!==e.actorId)
            .filter(a=>s.creatures.some(b=>b.id===a.id&&b.readySince!==null));
          for(const a of earlier)assert.ok(a.readySince>e.readySince||(a.readySince===e.readySince&&a.id>e.actorId));
        }
      }
      if(s.tick>=7201){
        const windups=s.creatures.filter(a=>a.attack?.phase==='windup').length;
        maxWindups=Math.max(maxWindups,windups);assert.ok(windups<=2);
        if(s.attackPressure.waiting)waitingFrames++;
        for(const a of s.creatures.filter(a=>a.readySince!==null)){
          assert.ok(a.targetable&&!a.attack&&a.readySince<=s.tick);
          assert.ok(Math.hypot(a.position.x-s.player.position.x,a.position.y-s.player.position.y)<=R.crawler.reach+1e-8);
        }
      }
      assert.equal(s.player.hp,R.player.hp-damage);assert.equal(s.xp,s.kills*R.crawler.xp);
      previous=s;if(s.status==='defeat')break;
    }
    const starts=events.filter(e=>e.kind==='attackStarted'&&e.sourceId!==0&&e.tick>=7201);
    const grants=events.filter(e=>e.kind==='attackOpportunity');
    assert.ok(starts.length>0);assert.equal(starts.length,grants.length);
    if(stationary){assert.ok(waitingFrames>0&&waited>0);assert.equal(maxWindups,2);}
    else assert.equal(previous.tick,18000);
    const ids=new Set(grants.map(e=>e.attackId));assert.equal(ids.size,grants.length);
    rows.push({seed,element,stationary,seconds:previous.tick/60,hp:previous.player.hp,kills:previous.kills,grants:grants.length,
      maxWindups,maxWait,waited,waitingFrames,multi,seismic});
  }
  console.log('G15_COORDINATED_MATRIX',JSON.stringify(rows));
});

test('elite breach uses earned encounters and distinct heavy attack receipts',()=>{
  const control=new BridgeboundRun('same',0,'coordinated'),candidate=new BridgeboundRun('same',0,'breach');
  for(let i=0;i<14400;i++){
    const p=control.snapshot(),skill=p.skills.find(k=>k.id!=='counterPunch'&&k.available);
    const input={purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,attune:p.attunementAvailable?{runId:p.runId,element:'earth'}:undefined};
    assert.deepEqual(control.step(input),candidate.step(input));
    assert.deepEqual(control.snapshot().player,candidate.snapshot().player);
    assert.deepEqual(control.snapshot().creatures,candidate.snapshot().creatures);
  }
  assert.equal(candidate.snapshot().tick,14400);
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
    const run=new BridgeboundRun('breach-'+seed+'-'+element,seed,'breach');
    const events=[];let previous=run.snapshot(),damage=0,eliteFrames=0,maxConcurrent=0;
    for(let i=0;i<18000;i++){
      const skill=previous.skills.find(k=>k.id!=='counterPunch'&&k.available);
      const es=run.step({purchase:skill?{runId:previous.runId,skillId:skill.id}:undefined,
        attune:previous.attunementAvailable?{runId:previous.runId,element}:undefined});
      events.push(...es);
      const s=run.snapshot(),elite=s.creatures.find(a=>a.species==='stoneback');
      if(elite){
        eliteFrames++;maxConcurrent=Math.max(maxConcurrent,s.creatures.length);
        assert.equal(elite.maxHp,BRIDGEBOUND_ELITE.hp);
        assert.ok(elite.hp>0&&elite.hp<=elite.maxHp);
        assert.equal(s.creatures.filter(a=>a.species==='stoneback').length,1);
      }
      for(const e of es)if(e.kind==='contact'&&e.targetId===0)damage+=e.hpDamage;
      assert.equal(s.player.hp,R.player.hp-damage);
      previous=s;if(s.status==='defeat')break;
    }
    const index=new Map(events.map(e=>[e.eventId,e]));
    const breaches=events.filter(e=>e.kind==='eliteBreach'),ids=new Set(breaches.map(e=>e.actorId));
    assert.ok(breaches.length>0&&eliteFrames>0);assert.ok(maxConcurrent<=2);
    const admitted=new Map(events.filter(e=>e.kind==='ingress'&&e.state==='active').map(e=>[e.actorId,e.tick]));
    for(const e of breaches){assert.ok(e.tick>=BRIDGEBOUND_ELITE.startTick);assert.ok(admitted.get(e.actorId)>e.tick);}
    const starts=events.filter(e=>e.kind==='attackStarted'&&ids.has(e.sourceId));
    assert.ok(starts.length>0);
    for(const e of starts){
      assert.ok(e.tick>admitted.get(e.sourceId));
      assert.equal(e.attack.definitionId,'stonebackSlam');
      assert.equal(e.attack.contactTick-e.tick,BRIDGEBOUND_ELITE.windup);
      assert.equal(e.attack.endTick-e.tick,BRIDGEBOUND_ELITE.duration);
      assert.equal(e.attack.windows[0].damage,BRIDGEBOUND_ELITE.damage);
    }
    const hits=events.filter(e=>e.kind==='contact'&&ids.has(e.sourceId));
    for(const e of hits){const start=starts.find(a=>a.attack.id===e.attackId);assert.ok(start);assert.equal(e.tick,start.attack.contactTick);}
    const kills=events.filter(e=>e.kind==='kill');
    assert.equal(new Set(kills.map(e=>e.actorId)).size,kills.length);
    for(const k of kills){assert.equal(k.xp,ids.has(k.actorId)?BRIDGEBOUND_ELITE.xp:R.crawler.xp);assert.equal(index.get(k.causeEventId).result,'fatal');}
    assert.equal(previous.xp,kills.reduce((n,k)=>n+k.xp,0));
    const bonus=events.filter(e=>e.kind==='contact'&&e.recoveryBonus>0);
    for(const e of bonus){assert.equal(e.sourceId,0);assert.ok(ids.has(e.targetId));assert.equal(e.recoveryBonus,BRIDGEBOUND_ELITE.recoveryBonus);assert.ok(starts.some(a=>a.sourceId===e.targetId&&e.tick>a.attack.contactTick+BRIDGEBOUND_ELITE.followThrough&&e.tick<a.attack.endTick));}
    assert.ok(kills.some(k=>ids.has(k.actorId)));
    assert.ok(!events.some(e=>e.kind==='attackInterrupted'&&ids.has(e.actorId)&&index.get(e.causedByEventId)?.kind==='contact'));
    for(const e of events.filter(e=>e.kind==='contact'&&ids.has(e.targetId)))assert.ok(e.tick>=admitted.get(e.targetId));
    rows.push({seed,element,seconds:previous.tick/60,hp:previous.player.hp,kills:previous.kills,xp:previous.xp,breaches:breaches.length,
      eliteKills:kills.filter(k=>ids.has(k.actorId)).length,eliteAttacks:starts.length,eliteHits:hits.filter(h=>h.hpDamage>0).length,bonus:bonus.length,maxConcurrent});
  }
  console.log('G15_ELITE_MATRIX',JSON.stringify(rows));
});

test('Counter Punch requires earned Iron Guard and actual surviving guard receipts',()=>{
  const rows=[];let consumedTotal=0;
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const counter of [false,true]){
    const run=new BridgeboundRun('counter-'+seed+'-'+element+'-'+counter,seed,'breach'),events=[];
    let p=run.snapshot(),spent=0,incoming=0;
    assert.ok(!run.step({purchase:{runId:p.runId,skillId:'counterPunch'}}).some(e=>e.kind==='skillPurchased'));
    for(let i=1;i<18000;i++){
      p=run.snapshot();
      const skill=p.skills.find(k=>k.available&&k.id==='doubleStrike')??p.skills.find(k=>k.available&&k.id==='ironGuard')??
        p.skills.find(k=>k.available&&k.id==='resonantImpact')??p.skills.find(k=>counter&&k.available&&k.id==='counterPunch');
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined});
      events.push(...es);
      for(const e of es){
        if(e.kind==='skillPurchased'){
          spent+=e.cost;
          if(e.skillId==='counterPunch'){assert.ok(p.skills.find(k=>k.id==='ironGuard').owned);assert.equal(e.cost,1);}
        }
        if(e.kind==='contact'&&e.targetId===0)incoming+=e.hpDamage;
      }
      p=run.snapshot();assert.equal(p.availableSkillPoints,p.earnedSkillPoints-spent);assert.equal(p.player.hp,R.player.hp-incoming);
      if(p.status==='defeat')break;
    }
    const index=new Map(events.map(e=>[e.eventId,e])),starts=new Map(events.filter(e=>e.kind==='attackStarted').map(e=>[e.attack.id,e]));
    const primes=events.filter(e=>e.kind==='counterPrimed'),uses=events.filter(e=>e.kind==='counterConsumed');
    const purchase=events.find(e=>e.kind==='skillPurchased'&&e.skillId==='counterPunch');
    if(counter)assert.ok(purchase);else {assert.equal(primes.length,0);assert.equal(uses.length,0);}
    let last=-Infinity;
    for(const e of primes){
      const c=index.get(e.originEventId);
      assert.ok(purchase&&purchase.tick<=e.tick);assert.equal(c.kind,'contact');assert.equal(c.targetId,0);
      assert.ok(c.guardMitigation>0&&c.hpDamage>0&&c.targetHp>0);
      assert.equal(e.tick,c.tick);assert.equal(e.expiresTick,e.tick+240);assert.equal(e.cooldownUntil,e.tick+360);
      assert.ok(e.tick-last>=360);last=e.tick;
    }
    assert.equal(new Set(uses.map(e=>e.originEventId)).size,uses.length);
    for(const e of uses){
      const prime=primes.find(x=>x.originEventId===e.originEventId),c=index.get(e.contactEventId),start=starts.get(e.attackId);
      assert.ok(prime&&c&&start);assert.ok(start.eventId>prime.eventId);assert.ok(e.tick<prime.expiresTick);
      assert.equal(start.attack.counterOriginEventId,e.originEventId);
      assert.equal(c.kind,'contact');assert.equal(c.sourceId,0);assert.equal(c.attackId,e.attackId);assert.equal(c.counterOriginEventId,e.originEventId);
      assert.equal(c.counterBonus,e.hpDamage);assert.ok(e.hpDamage>0&&e.hpDamage<=8&&c.hpDamage>=e.hpDamage);
    }
    assert.equal(events.filter(e=>e.kind==='contact'&&e.counterBonus>0).length,uses.length);
    const kills=events.filter(e=>e.kind==='kill');
    assert.equal(p.xp,kills.reduce((n,e)=>n+e.xp,0));assert.equal(new Set(kills.map(e=>e.actorId)).size,kills.length);
    consumedTotal+=uses.length;
    rows.push({seed,element,counter,seconds:p.tick/60,hp:p.player.hp,kills:p.kills,primes:primes.length,uses:uses.length,bonus:uses.reduce((n,e)=>n+e.hpDamage,0)});
  }
  assert.ok(consumedTotal>0,'natural earned counter must actually add HP damage');
  console.log('G15_COUNTER_MATRIX',JSON.stringify(rows));
});

test('earned Counter Punch survives pause and misses, expires exactly, and can re-prime after cooldown',()=>{
  const rows=[];
  for(const seed of [0,1,2]){
    const run=new BridgeboundRun('counter-lifecycle-'+seed,seed,'breach');
    let prime=null,nextPrime=null,dir=0,locked=new Set(),misses=0,consumed=0,expired=false;
    for(let i=0;i<18000;i++){
      const p=run.snapshot();
      const skill=p.skills.find(k=>k.available&&k.id==='doubleStrike')??
        p.skills.find(k=>k.available&&k.id==='ironGuard')??
        p.skills.find(k=>k.available&&k.id==='counterPunch');
      let movement;
      // Real manual movement only: keep moving between the legal deck ends.
      // No XP grants, private state writes, forced contacts or clock jumps.
      if(prime&&p.tick<prime.expiresTick){
        if(!dir)dir=p.player.position.x>600?-1:1;
        if(p.player.position.x>=815)dir=-1;
        if(p.player.position.x<=385)dir=1;
        movement={x:dir,y:0};
        assert.equal(p.counter.ready,true);
        assert.equal(p.counter.originEventId,prime.originEventId);
      }
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element:'earth'}:undefined,
        movement,autoEngage:!movement});
      for(const e of es){
        if(e.kind==='counterPrimed'){
          if(!prime){
            prime=e;
            const beforePause=run.snapshot();
            assert.equal(beforePause.counter.ready,true);
            run.setPaused(true);
            for(let n=0;n<300;n++)assert.deepEqual(run.step({movement:{x:1,y:0}}),[]);
            const paused=run.snapshot();
            assert.equal(paused.tick,beforePause.tick);
            assert.equal(paused.counter.ready,false);
            assert.equal(paused.counter.originEventId,prime.originEventId);
            assert.equal(paused.counter.expiresTick,prime.expiresTick);
            run.setPaused(false);
            assert.deepEqual(run.snapshot(),beforePause);
          }else if(!nextPrime){
            assert.ok(expired);
            assert.ok(e.tick>=prime.cooldownUntil);
            assert.notEqual(e.originEventId,prime.originEventId);
            nextPrime=e;
          }
        }
        if(!prime)continue;
        if(e.kind==='attackStarted'&&e.sourceId===0&&e.attack.counterOriginEventId===prime.originEventId){
          assert.ok(e.tick<prime.expiresTick);
          locked.add(e.attack.id);
        }
        if(e.kind==='contact'&&e.sourceId===0&&locked.has(e.attackId)){
          assert.equal(e.counterBonus,0);
          if(e.result==='miss')misses++;
        }
        if(e.kind==='counterConsumed'){
          assert.notEqual(e.originEventId,prime.originEventId,'expired charge must never be spent');
          if(nextPrime&&e.originEventId===nextPrime.originEventId)consumed++;
        }
      }
      const after=run.snapshot();
      if(prime&&after.tick===prime.expiresTick){
        assert.equal(after.counter.ready,false);
        assert.equal(after.counter.originEventId,null);
        assert.equal(after.counter.expiresTick,0);
        assert.equal(after.counter.cooldownUntil,prime.cooldownUntil);
        expired=true;
      }
      if(consumed||after.status==='defeat')break;
    }
    assert.ok(prime&&expired&&nextPrime,'natural guard, expiration and re-prime required');
    assert.ok(locked.size>0&&misses>0,'actual committed counter must miss during retreat');
    assert.equal(consumed,1);
    rows.push({seed,prime:prime.tick,expires:prime.expiresTick,misses,
      nextPrime:nextPrime.tick,consumedAt:run.snapshot().tick,hp:run.snapshot().player.hp});
  }
  console.log('G15_COUNTER_LIFECYCLE',JSON.stringify(rows));
});

test('matched earned mastery policies measure enemy pressure and heavy recovery opportunity',()=>{
  // Strict priority means points are banked for a more expensive next node.
  // These are comparisons, not claims of equal cost or a final balance target.
  const policies={
    bank:[],counterOnly:['counterPunch'],resonanceOnly:['resonantImpact'],
    counterFirst:['counterPunch','resonantImpact'],resonanceFirst:['resonantImpact','counterPunch']
  };
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const [policy,extra] of Object.entries(policies)){
    const run=new BridgeboundRun('mastery-'+seed+'-'+element,seed,'breach');
    const order=['doubleStrike','ironGuard',...extra],purchased=[],purchaseTicks={};
    const actors=new Map(),killed=new Set();
    let pressureTicks=0,killLifetimeTicks=0,killCombatTicks=0,contactCount=0,
      enemyStarts=0,bonus=0,signature=0,mitigated=0,incoming=0,spent=0,earnedXp=0,elite=null;
    for(let i=0;i<18000;i++){
      const p=run.snapshot(),next=order.find(id=>!p.skills.find(k=>k.id===id).owned);
      const skill=p.skills.find(k=>k.id===next&&k.available);
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined});
      const q=run.snapshot();
      for(const e of es){
        if(e.kind==='skillPurchased'){
          assert.equal(e.skillId,order[purchased.length]);
          assert.ok(skill&&skill.cost<=p.availableSkillPoints);
          purchased.push(e.skillId);purchaseTicks[e.skillId]=e.tick;spent+=e.cost;
        }
        if(e.kind==='ingress'&&e.state==='active'){
          assert.ok(!actors.has(e.actorId));
          const a=q.creatures.find(a=>a.id===e.actorId);
          assert.ok(a&&a.targetable);
          actors.set(e.actorId,{species:a.species,admit:e.tick,first:null,contacts:0,bonus:0,recovery:0});
        }
        if(e.kind==='attackStarted'&&e.sourceId!==0)enemyStarts++;
        if(e.kind==='contact'&&e.targetId===0){mitigated+=e.mitigatedDamage;incoming+=e.hpDamage;}
        if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){
          const a=actors.get(e.targetId);assert.ok(a&&!killed.has(e.targetId));
          a.first??=e.tick;a.contacts++;a.bonus+=e.counterBonus;a.recovery+=e.recoveryBonus;
          bonus+=e.counterBonus;contactCount++;
        }
        if(e.kind==='signatureDamage'||e.kind==='elementDamage'){
          const a=actors.get(e.actorId);assert.ok(a&&!killed.has(e.actorId));
          a.first??=e.tick;if(e.kind==='signatureDamage')signature+=e.hpDamage;
        }
        if(e.kind==='kill'){
          const a=actors.get(e.actorId);assert.ok(a&&a.first!==null&&!killed.has(e.actorId));
          killed.add(e.actorId);earnedXp+=e.xp;
          const lifetime=e.tick-a.admit,combat=e.tick-a.first;
          assert.ok(lifetime>=combat&&combat>=0);
          killLifetimeTicks+=lifetime;killCombatTicks+=combat;
          if(a.species==='stoneback'){
            assert.equal(elite,null);
            elite={lifetime,combat,contacts:a.contacts,counterBonus:a.bonus,recoveryBonus:a.recovery};
          }
        }
      }
      // End-of-tick targetable actor count integrated over actual simulation time.
      pressureTicks+=q.creatures.filter(a=>a.targetable).length;
      assert.equal(q.xp,earnedXp);assert.equal(q.kills,killed.size);
      assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      assert.equal(q.player.hp,R.player.hp-incoming);
      if(q.status==='defeat')break;
    }
    const q=run.snapshot();
    assert.deepEqual(purchased,order);
    assert.ok(elite&&killed.size>0&&pressureTicks>0);
    assert.equal(pressureTicks,killLifetimeTicks+[...actors].filter(([id])=>!killed.has(id))
      .reduce((n,[,a])=>n+q.tick-a.admit+1,0));
    if(!extra.includes('counterPunch'))assert.equal(bonus,0);
    if(!extra.includes('resonantImpact'))assert.equal(signature,0);
    rows.push({seed,element,policy,tick:q.tick,hp:q.player.hp,kills:q.kills,spent,
      purchaseTicks,pressureTicks,killCombatTicks,contactCount,enemyStarts,bonus,signature,mitigated,elite});
  }
  assert.equal(rows.length,30);
  // Guard the comparison design, not a specific tuning outcome.
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
    const matched=rows.filter(r=>r.seed===seed&&r.element===element);
    assert.equal(new Set(matched.map(r=>r.purchaseTicks.doubleStrike)).size,1);
    assert.equal(new Set(matched.map(r=>r.purchaseTicks.ironGuard)).size,1);
    const c=matched.find(r=>r.policy==='counterFirst'),e=matched.find(r=>r.policy==='resonanceFirst');
    assert.equal(c.spent,e.spent);
    assert.ok(c.purchaseTicks.counterPunch<e.purchaseTicks.counterPunch);
    assert.ok(e.purchaseTicks.resonantImpact<c.purchaseTicks.resonantImpact);
  }
  console.log('G15_MASTERY_POLICY_MATRIX',JSON.stringify(rows));
});

test('opt-in riposte locks faster windows once per genuine guard charge',()=>{
  assert.throws(()=>new BridgeboundRun('invalid',0,'steady','unknown'));
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const style of ['classic','riposte']){
    const run=new BridgeboundRun('riposte-'+seed+'-'+element,seed,'breach',style);
    const primes=new Map(),starts=new Map(),accelerated=new Set(),spentOrigins=new Set();
    let pressure=0,bonus=0,incoming=0,tempoHits=0,spent=0,xp=0;
    for(let i=0;i<18000;i++){
      const p=run.snapshot(),order=['doubleStrike','ironGuard','counterPunch'];
      const next=order.find(id=>!p.skills.find(k=>k.id===id).owned);
      const skill=p.skills.find(k=>k.id===next&&k.available);
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined});
      for(const e of es){
        if(e.kind==='skillPurchased')spent+=e.cost;
        if(e.kind==='kill')xp+=e.xp;
        if(e.kind==='counterPrimed'){
          const guard=es.find(c=>c.eventId===e.originEventId);
          assert.ok(guard&&guard.kind==='contact'&&guard.guardMitigation>0&&guard.targetHp>0);
          primes.set(e.originEventId,e);
        }
        if(e.kind==='attackStarted'){
          const a=e.attack;starts.set(a.id,a);
          if(e.sourceId!==0){assert.equal(a.counterLeadTicks,0);continue;}
          const lead=a.counterLeadTicks;
          assert.ok(lead===0||lead===6);
          assert.equal(a.windows[0].tick,a.startTick+18-lead);
          assert.equal(a.windows[0].damage,20);
          if(a.doubleStrike){
            assert.equal(a.windows[1].tick,a.startTick+42-lead);
            assert.equal(a.windows[1].damage,16);
          }
          assert.equal(a.endTick,a.startTick+(a.doubleStrike?84:60)+(a.element==='earth'?11:0)-lead);
          if(lead){
            assert.equal(style,'riposte');
            const prime=primes.get(a.counterOriginEventId);
            assert.ok(prime&&prime.tick<=e.tick&&e.tick<prime.expiresTick);
            assert.ok(!accelerated.has(prime.originEventId));
            accelerated.add(prime.originEventId);
          }
        }
        if(e.kind==='contact'){
          const a=starts.get(e.attackId);assert.ok(a);
          assert.equal(e.tick,a.windows[e.windowId].tick);
          if(e.targetId===0)incoming+=e.hpDamage;
          if(e.sourceId===0){bonus+=e.counterBonus;if(a.counterLeadTicks&&e.hpDamage>0)tempoHits++;}
        }
        if(e.kind==='counterConsumed'){
          assert.ok(primes.has(e.originEventId)&&!spentOrigins.has(e.originEventId));
          spentOrigins.add(e.originEventId);
          assert.ok(e.hpDamage>0&&e.hpDamage<=8);
        }
      }
      const q=run.snapshot();
      pressure+=q.creatures.filter(a=>a.targetable).length;
      assert.equal(q.xp,xp);assert.equal(q.player.hp,R.player.hp-incoming);
      assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      assert.equal(q.counter.style,style);
      if(q.status==='defeat')break;
    }
    const q=run.snapshot();
    if(style==='riposte')assert.ok(accelerated.size>0&&tempoHits>0);
    else assert.equal(accelerated.size,0);
    rows.push({seed,element,style,tick:q.tick,hp:q.player.hp,kills:q.kills,pressure,bonus,
      accelerated:accelerated.size,tempoHits});
  }
  // Real manual retreat: first window can land faster, second can miss.
  // Neither the miss nor the follow-up can grant another tempo commitment.
  const run=new BridgeboundRun('riposte-miss',0,'breach','riposte');
  let prime=null,dir=0,accelerated=0,misses=0,locked=null,finished=false,uses=0;
  for(let i=0;i<18000;i++){
    const p=run.snapshot(),order=['doubleStrike','ironGuard','counterPunch'];
    const next=order.find(id=>!p.skills.find(k=>k.id===id).owned);
    const skill=p.skills.find(k=>k.id===next&&k.available);
    let movement;
    if(prime){
      if(!dir)dir=p.player.position.x>600?-1:1;
      if(p.player.position.x>=815)dir=-1;
      if(p.player.position.x<=385)dir=1;
      movement={x:dir,y:0};
    }
    const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
      attune:p.attunementAvailable?{runId:p.runId,element:'earth'}:undefined,movement,autoEngage:!movement});
    for(const e of es){
      if(e.kind==='counterPrimed'&&!prime){
        prime=e;assert.equal(run.snapshot().counter.tempoAvailable,true);
      }
      if(!prime)continue;
      if(e.kind==='attackStarted'&&e.sourceId===0&&e.attack.counterOriginEventId===prime.originEventId&&e.attack.counterLeadTicks){
        accelerated++;locked=e.attack.id;
        assert.equal(run.snapshot().counter.tempoAvailable,false);
      }
      if(e.kind==='contact'&&e.sourceId===0&&e.attackId===locked&&e.result==='miss'){
        misses++;assert.equal(e.counterBonus,0);
      }
      if(e.kind==='counterConsumed'&&e.originEventId===prime.originEventId)uses++;
    }
    const q=run.snapshot();
    if(prime&&q.tick===prime.expiresTick){
      assert.equal(q.counter.ready,false);assert.equal(q.counter.tempoAvailable,false);finished=true;break;
    }
    if(q.status==='defeat')break;
  }
  assert.ok(finished&&misses>0);assert.equal(accelerated,1);assert.equal(uses,1);
  console.log('G15_RIPOSTE_MATRIX',JSON.stringify(rows));
});

test('riposte completely missed commitments do not consume damage or regrant tempo',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
    const run=new BridgeboundRun('riposte-full-miss-'+seed+'-'+element,seed,'breach','riposte');
    const primes=new Map();let locked=null,misses=0,finished=false,retry=null,uses=0,retained=false;
    for(let i=0;i<18000;i++){
      const p=run.snapshot(),order=['doubleStrike','ironGuard','counterPunch'];
      const next=order.find(id=>!p.skills.find(k=>k.id===id).owned);
      const skill=p.skills.find(k=>k.id===next&&k.available);
      let movement;
      // Retreat only after actual accelerated commitment, away from its target.
      if(locked&&!finished){
        const target=p.creatures.find(a=>a.id===locked.targetId);
        if(target){
          const x=p.player.position.x-target.position.x,y=p.player.position.y-target.position.y,d=Math.hypot(x,y)||1;
          movement={x:x/d,y:y/d};
        }else movement={x:-locked.heading.x,y:-locked.heading.y};
      }
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined,movement,autoEngage:!movement});
      for(const e of es){
        if(e.kind==='counterPrimed')primes.set(e.originEventId,e);
        if(e.kind==='attackStarted'&&e.sourceId===0&&e.attack.counterLeadTicks&&!locked){
          locked=e.attack;assert.ok(primes.has(locked.counterOriginEventId));
        }
        if(!locked)continue;
        if(e.kind==='attackStarted'&&e.sourceId===0&&e.attack.counterOriginEventId===locked.counterOriginEventId&&e.attack.id!==locked.id){
          assert.equal(e.attack.counterLeadTicks,0);retry??=e.attack.id;
        }
        if(e.kind==='contact'&&e.sourceId===0&&e.attackId===locked.id){
          assert.equal(e.result,'miss');assert.equal(e.hpDamage,0);assert.equal(e.counterBonus,0);misses++;
        }
        if(e.kind==='counterConsumed'&&e.originEventId===locked.counterOriginEventId){
          assert.ok(finished&&retry!==null);uses++;
        }
      }
      const q=run.snapshot();
      if(locked&&!finished){
        const prime=primes.get(locked.counterOriginEventId);
        if(q.tick<prime.expiresTick){
          assert.equal(q.counter.originEventId,locked.counterOriginEventId);
          assert.equal(q.counter.ready,true);assert.equal(q.counter.tempoAvailable,false);
          if(misses===locked.windows.length)retained=true;
        }else assert.notEqual(q.counter.originEventId,locked.counterOriginEventId);
        if(q.tick>=locked.endTick){
          assert.equal(misses,locked.windows.length);assert.equal(uses,0);finished=true;
        }
      }
      if(locked&&finished&&(uses||q.tick>=primes.get(locked.counterOriginEventId).expiresTick)){
        if(!uses)assert.notEqual(q.counter.originEventId,locked.counterOriginEventId);
        break;
      }
      if(q.status==='defeat')break;
    }
    assert.ok(locked&&finished);assert.equal(misses,2);assert.ok(uses<=1);
    rows.push({seed,element,start:locked.startTick,misses,retained,retry:retry!==null,uses});
  }
  assert.ok(rows.some(r=>r.retained));
  console.log('G15_RIPOSTE_FULL_MISS',JSON.stringify(rows));
});

test('matched stationary pressure comparison uses earned counter styles and real attack contention',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const style of ['classic','riposte']){
    const run=new BridgeboundRun('pressure-'+seed+'-'+element,seed,'coordinated',style);
    let overlap=0,overlapDamage=0,pressure=0,incoming=0,bonus=0,primed=0,accelerated=0,wait=0,xp=0,spent=0,common=null;
    const origins=new Set();
    for(let i=0;i<18000;i++){
      const p=run.snapshot(),order=['doubleStrike','ironGuard','counterPunch'];
      const next=order.find(id=>!p.skills.find(k=>k.id===id).owned);
      const skill=p.skills.find(k=>k.id===next&&k.available);
      const beforeCount=p.creatures.filter(a=>a.targetable).length;
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined,autoEngage:p.tick<7200});
      const q=run.snapshot(),count=q.creatures.filter(a=>a.targetable).length;
      pressure+=count;if(count>=2)overlap++;
      for(const e of es){
        if(e.kind==='kill')xp+=e.xp;
        if(e.kind==='skillPurchased')spent+=e.cost;
        if(e.kind==='contact'){
          if(e.targetId===0){incoming+=e.hpDamage;if(beforeCount>=2)overlapDamage+=e.hpDamage;}
          bonus+=e.counterBonus;
        }
        if(e.kind==='counterPrimed')primed++;
        if(e.kind==='attackStarted'&&e.attack.counterLeadTicks){
          assert.equal(style,'riposte');assert.equal(e.sourceId,0);
          assert.ok(!origins.has(e.attack.counterOriginEventId));
          origins.add(e.attack.counterOriginEventId);accelerated++;
        }
        if(e.kind==='attackOpportunity'&&e.waitedTicks>0)wait++;
      }
      assert.equal(q.xp,xp);assert.equal(q.player.hp,R.player.hp-incoming);
      assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      if(q.tick===9000)common={hp:q.player.hp,kills:q.kills,pressure,overlap,overlapDamage};
      if(q.status==='defeat')break;
    }
    const q=run.snapshot();
    assert.ok(common&&overlap>0&&wait>0&&primed>0);
    assert.ok(accelerated<=primed);assert.ok(overlapDamage<=incoming);
    if(style==='riposte')assert.ok(accelerated>0);else assert.equal(accelerated,0);
    rows.push({seed,element,style,tick:q.tick,hp:q.player.hp,kills:q.kills,pressure,overlap,overlapDamage,bonus,primed,accelerated,wait,common});
  }
  assert.equal(rows.length,12);
  console.log('G15_RIPOSTE_PRESSURE',JSON.stringify(rows));
});

test('advanced encounter batch: alternating elite ingress and actual terminal receipt integrity',()=>{
  const rows=[],sides=new Set();let repeated=0,terminal=0;
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
    const run=new BridgeboundRun('full-elite-'+seed+'-'+element,seed,'breach','classic');
    const elites=new Map(),active=new Map(),starts=new Map(),events=new Map(),killed=new Set();
    let cursor=0,xp=0,incoming=0,spent=0,direct=0,secondary=0,mitigation=0,
      ordinal=0,eliteHits=0,eliteKills=0,defeats=0,eliteContacts=0;
    for(let i=0;i<54000;i++){
      const p=run.snapshot(),order=['doubleStrike','ironGuard','resonantImpact','counterPunch'];
      const next=order.find(id=>!p.skills.find(k=>k.id===id).owned),skill=p.skills.find(k=>k.id===next&&k.available);
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined});
      const q=run.snapshot();
      for(const e of es){
        assert.equal(e.runId,p.runId);assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);
        events.set(e.eventId,e);
        if(e.kind==='eliteBreach'){
          const a=q.creatures.find(a=>a.id===e.actorId);
          assert.ok(a&&a.species==='stoneback'&&!a.targetable);
          const preferred=1+3*((seed%2+ordinal++)%2);
          assert.equal(a.preferredAnchor,preferred);assert.equal(e.nextEligibleTick,e.tick+BRIDGEBOUND_ELITE.interval);
          elites.set(e.actorId,{preferred,issued:e.tick,climb:null,admitted:null,killed:false});
        }
        if(e.kind==='ingress'&&e.state==='climb'&&elites.has(e.actorId)){
          assert.ok(Number.isInteger(e.anchor)&&e.anchor>=0&&e.anchor<6);
          elites.get(e.actorId).climb=e.anchor;
        }
        if(e.kind==='ingress'&&e.state==='active'){
          assert.ok(!active.has(e.actorId));active.set(e.actorId,e.tick);
          if(elites.has(e.actorId)){
            const a=elites.get(e.actorId);assert.equal(e.anchor,a.climb);
            assert.ok(a.climb!==null&&e.tick>a.issued);a.admitted=e.tick;
            sides.add(BRIDGEBOUND_ANCHORS[e.anchor].side);
          }
        }
        if(e.kind==='attackStarted'){
          starts.set(e.attack.id,e);
          if(elites.has(e.sourceId)){
            assert.ok(active.has(e.sourceId)&&e.tick>active.get(e.sourceId));
            assert.equal(e.attack.definitionId,'stonebackSlam');
            assert.equal(e.attack.contactTick-e.tick,BRIDGEBOUND_ELITE.windup);
          }
        }
        if(e.kind==='contact'){
          const start=starts.get(e.attackId);assert.ok(start);
          assert.equal(e.tick,start.attack.windows[e.windowId].tick);
          if(e.sourceId===0&&e.hpDamage>0){
            assert.ok(active.has(e.targetId)&&!killed.has(e.targetId));direct+=e.hpDamage;
            if(elites.has(e.targetId))eliteHits++;
          }
          if(e.targetId===0){
            assert.ok(active.has(e.sourceId)&&!killed.has(e.sourceId));
            incoming+=e.hpDamage;mitigation+=e.mitigatedDamage;
            if(elites.has(e.sourceId)&&e.hpDamage>0)eliteContacts++;
            if(e.result==='fatal'){
              assert.ok(!es.some(c=>c.kind==='signatureCharged'&&c.originEventId===e.eventId));
              assert.ok(!es.some(c=>c.kind==='counterPrimed'&&c.originEventId===e.eventId));
            }
          }
        }
        if(e.kind==='elementDamage'||e.kind==='signatureDamage'){
          assert.ok(active.has(e.actorId)&&!killed.has(e.actorId));secondary+=e.hpDamage;
        }
        if(e.kind==='kill'){
          assert.ok(active.has(e.actorId)&&!killed.has(e.actorId));
          const cause=events.get(e.causeEventId);assert.ok(cause&&cause.result==='fatal');
          assert.equal(cause.kind==='contact'?cause.targetId:cause.actorId,e.actorId);
          assert.equal(e.xp,elites.has(e.actorId)?BRIDGEBOUND_ELITE.xp:R.crawler.xp);
          if(elites.has(e.actorId)){eliteKills++;elites.get(e.actorId).killed=true;}
          killed.add(e.actorId);xp+=e.xp;
        }
        if(e.kind==='skillPurchased')spent+=e.cost;
        if(e.kind==='defeat'){defeats++;assert.equal(e,es.at(-1));}
      }
      assert.equal(q.player.hp,R.player.hp-incoming);assert.equal(q.xp,xp);
      assert.equal(q.kills,killed.size);assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      assert.ok(q.creatures.length<=R.ingress.maxActors);
      assert.ok(q.creatures.filter(a=>a.species==='stoneback').length<=1);
      assert.equal(q.siege.issued,q.siege.accepted+q.siege.dropped);
      if(q.status==='defeat')break;
    }
    const final=run.snapshot();
    assert.ok(elites.size>0&&eliteHits>0&&eliteKills>0);
    assert.equal(defeats,final.status==='defeat'?1:0);
    if(elites.size>1)repeated++;
    if(final.status==='defeat'){
      terminal++;
      assert.equal(final.player.hp,0);assert.equal(final.player.attack,null);
      assert.equal(final.signature.charge,0);assert.equal(final.counter.ready,false);
      assert.equal(final.counter.originEventId,null);assert.equal(final.counter.tempoAvailable,false);
      assert.ok(final.creatures.every(a=>a.attack===null&&a.burn===null&&a.readySince===null));
      for(let j=0;j<120;j++){
        run.setPaused(j%2===0);
        assert.deepEqual(run.step({movement:{x:1,y:0},purchase:{runId:run.runId,skillId:'counterPunch'}}),[]);
        assert.deepEqual(run.snapshot(),final);
      }
    }else assert.equal(final.tick,54000);
    const retry=new BridgeboundRun('retry-'+run.runId,seed,'breach','classic');
    const fresh=retry.snapshot();
    assert.equal(fresh.tick,0);assert.equal(fresh.xp,0);assert.equal(fresh.player.hp,R.player.hp);
    assert.equal(fresh.element,null);assert.equal(fresh.counter.originEventId,null);
    assert.ok(fresh.skills.every(k=>!k.owned));assert.equal(fresh.creatures.length,0);
    const receipts=retry.step({purchase:{runId:run.runId,skillId:'counterPunch'},attune:{runId:run.runId,element}});
    assert.ok(receipts.length>0);assert.equal(receipts[0].eventId,1);
    assert.ok(receipts.every(e=>e.runId===retry.runId&&e.kind!=='skillPurchased'&&e.kind!=='elementSelected'));
    rows.push({seed,element,status:final.status,tick:final.tick,hp:final.player.hp,kills:final.kills,xp,
      direct,secondary,incoming,mitigation,eliteHits,eliteContacts,eliteKills,elites:[...elites.values()]});
  }
  assert.ok(repeated>0&&terminal>0);
  assert.deepEqual([...sides].sort(),['north','south']);
  console.log('G15_ADVANCED_COMPLETE_BATCH',JSON.stringify(rows));
});
