import test from 'node:test';
import assert from 'node:assert/strict';
import { BridgeboundRun, BRIDGEBOUND_V1 as R, BRIDGEBOUND_ANCHORS } from '../src/core/bridgebound.ts';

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
      const next=before.skills.find(s=>s.id===first&&!s.owned)??before.skills.find(s=>!s.owned);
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
      const s=run.snapshot(),skill=s.skills.find(k=>k.available&&k.id!=='resonantImpact');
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
    const s=run.snapshot(),skill=s.skills.find(k=>k.available&&k.id!=='resonantImpact');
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
    const s=run.snapshot(),skill=s.skills.find(k=>k.available&&k.id!=='resonantImpact');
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
    const s=run.snapshot(),skill=s.skills.find(k=>k.available&&k.id!=='resonantImpact');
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
      const skill=before.skills.find(k=>k.available&&(resonance||k.id!=='resonantImpact'));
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

test('P2 earned opening milestones and first skill choice are measurable on the integrated A05 contract',()=>{
  const rows=[];
  const policies={
    doubleFirst:['doubleStrike','ironGuard','resonantImpact'],
    guardFirst:['ironGuard','doubleStrike','resonantImpact'],
    doubleBank:['doubleStrike','resonantImpact','ironGuard'],
    bankForSignature:['resonantImpact','doubleStrike','ironGuard']
  };
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const [policy,order] of Object.entries(policies)){
    // No forced XP, timer advance, purchases, invulnerability or modified encounters.
    const run=new BridgeboundRun('p2-pacing-'+seed+'-'+element,seed);
    const first={},purchases={},checkpoints={},owned=[],killed=new Set(),active=new Set();
    let spent=0,xp=0,incoming=0,guard=0,ward=0,pressure=0,contacts=0,lastKill=0,maxKillGap=0;
    for(let i=0;i<10800;i++){
      const p=run.snapshot(),next=order.find(id=>!p.skills.find(k=>k.id===id).owned);
      const skill=p.skills.find(k=>k.id===next&&k.available);
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined});
      const q=run.snapshot();
      if(p.earnedSkillPoints===0&&q.earnedSkillPoints>0)first.point=q.tick;
      if(q.attunementAvailable)first.awakening??=q.tick;
      for(const e of es){
        if(e.kind==='ingress'&&e.state==='climb')first.climb??=e.tick;
        if(e.kind==='ingress'&&e.state==='active'){
          assert.ok(!active.has(e.actorId));active.add(e.actorId);first.active??=e.tick;
        }
        if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){
          assert.ok(active.has(e.targetId)&&!killed.has(e.targetId));first.hit??=e.tick;contacts++;
          if(e.windowId===1)first.followup??=e.tick;
        }
        if(e.kind==='contact'&&e.targetId===0){
          incoming+=e.hpDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;
          if(e.guardMitigation)first.guard??=e.tick;
          if(e.earthMitigation)first.ward??=e.tick;
        }
        if(e.kind==='skillPurchased'){
          assert.equal(e.skillId,order[owned.length]);assert.ok(skill&&p.availableSkillPoints>=e.cost);
          owned.push(e.skillId);spent+=e.cost;purchases[e.skillId]=e.tick;
        }
        if(e.kind==='kill'){
          assert.ok(active.has(e.actorId)&&!killed.has(e.actorId));
          killed.add(e.actorId);xp+=e.xp;first.kill??=e.tick;
          maxKillGap=Math.max(maxKillGap,e.tick-lastKill);lastKill=e.tick;
        }
        if(e.kind==='elementSelected'){assert.ok(p.attunementAvailable);first.element=e.tick;}
        if(e.kind==='elementDamage')first.burn??=e.tick;
        if(e.kind==='signatureCharged')first.charge??=e.tick;
        if(e.kind==='signatureReleased')first.release??=e.tick;
      }
      pressure+=q.creatures.filter(a=>a.targetable).length;
      assert.equal(q.xp,xp);assert.equal(q.kills,killed.size);
      assert.equal(q.player.hp,R.player.hp-incoming);
      assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      if([3600,7200,10800].includes(q.tick))checkpoints[q.tick]={hp:q.player.hp,kills:q.kills,pressure,contacts,guard,ward};
      if(q.status==='defeat')break;
    }
    const q=run.snapshot();
    assert.ok(first.climb<first.active&&first.active<=first.hit&&first.hit<first.kill&&first.kill<first.point);
    assert.ok(checkpoints[3600]);
    if(first.followup!==undefined)assert.ok(purchases.doubleStrike<=first.followup);
    if(first.guard!==undefined)assert.ok(purchases.ironGuard<=first.guard);
    if(first.element!==undefined)assert.ok(first.awakening<first.element);
    if(first.release!==undefined)assert.ok(first.element<=purchases.resonantImpact&&purchases.resonantImpact<=first.charge&&first.charge<first.release);
    if(element==='earth')assert.equal(first.burn,undefined);
    else assert.equal(first.ward,undefined);
    // Compare actual outcomes; do not freeze balance preferences as test requirements.
    rows.push({seed,element,policy,tick:q.tick,status:q.status,hp:q.player.hp,kills:q.kills,
      spent,first,purchases,maxKillGap,checkpoints});
  }
  assert.equal(rows.length,24);
  for(const seed of [0,1,2]){
    const matched=rows.filter(r=>r.seed===seed);
    for(const key of ['climb','active','hit','kill','point'])assert.equal(new Set(matched.map(r=>r.first[key])).size,1);
  }
  console.log('G15_P2_OPENING_PACE',JSON.stringify(rows));
});

test('P2 first skill defense diagnostic separates mitigation from prevented attack opportunities',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const first of ['doubleStrike','ironGuard']){
    const run=new BridgeboundRun('first-skill-defense-'+seed,seed);
    const starts=new Map(),events=new Map(),interrupted=new Set(),killed=new Set();
    let purchase=null,preDamage=0,postDamage=0,raw=0,guarded=0,mitigation=0,
      unready=0,moving=0,enemyStarts=0,interrupts=0,positive=0,postKills=0,spent=0,xp=0;
    const phases={};
    for(let i=0;i<3600;i++){
      const p=run.snapshot(),skill=p.skills.find(k=>k.id===first&&k.available);
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined});
      const q=run.snapshot();
      for(const e of es){
        events.set(e.eventId,e);
        if(e.kind==='skillPurchased'){
          assert.equal(purchase,null);assert.equal(e.skillId,first);assert.equal(e.cost,1);
          purchase=e.tick;spent+=e.cost;
        }
        if(e.kind==='attackStarted'){
          assert.ok(!starts.has(e.attack.id));starts.set(e.attack.id,e);
          if(e.sourceId!==0&&purchase!==null)enemyStarts++;
        }
        if(e.kind==='attackInterrupted'){
          const a=starts.get(e.attackId),cause=events.get(e.causedByEventId);
          assert.ok(a&&a.sourceId===e.actorId&&cause&&cause.kind==='contact'&&cause.sourceId===0&&cause.hpDamage>0);
          assert.ok(e.tick<a.attack.windows[0].tick);
          assert.ok(!interrupted.has(e.attackId));interrupted.add(e.attackId);
          if(purchase!==null)interrupts++;
        }
        if(e.kind==='kill'){
          assert.ok(!killed.has(e.actorId));killed.add(e.actorId);xp+=e.xp;
          if(purchase!==null)postKills++;
        }
        if(e.kind==='contact'&&e.targetId===0&&e.hpDamage>0){
          const a=starts.get(e.attackId);assert.ok(a&&a.sourceId===e.sourceId);
          assert.equal(e.tick,a.attack.windows[e.windowId].tick);
          assert.ok(!interrupted.has(e.attackId));
          assert.equal(e.hpDamage+e.mitigatedDamage,a.attack.windows[e.windowId].damage);
          assert.equal(e.earthMitigation,0);
          if(purchase===null){assert.equal(e.guardMitigation,0);preDamage+=e.hpDamage;continue;}
          postDamage+=e.hpDamage;raw+=e.hpDamage+e.mitigatedDamage;
          mitigation+=e.guardMitigation;positive++;
          const changed=p.player.position.x!==q.player.position.x||p.player.position.y!==q.player.position.y;
          if(e.guardMitigation){
            assert.equal(first,'ironGuard');assert.equal(e.guardMitigation,3);assert.equal(changed,false);
            guarded++;
          }else if(changed)moving++;
          else unready++;
          const phase=q.player.attack?.phase??'idle';phases[phase]=(phases[phase]??0)+1;
        }
      }
      assert.equal(q.player.hp,R.player.hp-preDamage-postDamage);
      assert.equal(q.xp,xp);assert.equal(q.kills,killed.size);
      assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      assert.equal(q.status,'running');
    }
    const q=run.snapshot();
    assert.ok(purchase!==null);assert.equal(positive,guarded+moving+unready);
    assert.equal(raw,postDamage+mitigation);
    if(first==='doubleStrike')assert.equal(mitigation,0);
    // Fixed-trajectory accounting bound, NOT a simulated alternative mechanic:
    // even if every received post-purchase hit got the current three-point guard,
    // the existing incoming contacts would remain.
    const bestSameTrajectoryHp=q.player.hp+3*positive-mitigation;
    rows.push({seed,first,purchase,hp:q.player.hp,preDamage,postDamage,raw,positive,guarded,
      unready,moving,mitigation,enemyStarts,interrupts,postKills,phases,bestSameTrajectoryHp});
  }
  assert.equal(rows.length,6);
  for(const seed of [0,1,2]){
    const a=rows.find(r=>r.seed===seed&&r.first==='doubleStrike');
    const b=rows.find(r=>r.seed===seed&&r.first==='ironGuard');
    assert.equal(a.purchase,b.purchase);assert.equal(a.preDamage,b.preDamage);
  }
  console.log('G15_P2_GUARD_OPPORTUNITY',JSON.stringify(rows));
});

test('P2 complete run receipts conserve damage and progression through defeat and fresh retry',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
    const run=new BridgeboundRun('terminal-'+seed+'-'+element,seed);
    const events=new Map(),hp=new Map(),killed=new Set(),purchased=new Set(),released=new Set();
    let cursor=0,direct=0,burn=0,signature=0,taken=0,guard=0,ward=0,xp=0,spent=0,defeats=0;
    for(let i=0;i<36000;i++){
      const p=run.snapshot(),skill=p.skills.find(k=>k.available);
      const es=run.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:p.attunementAvailable?{runId:p.runId,element}:undefined,autoEngage:p.tick<10800});
      const q=run.snapshot();
      for(const e of es){
        assert.equal(e.runId,p.runId);assert.equal(e.tick,q.tick);assert.equal(e.eventId,++cursor);
        events.set(e.eventId,e);
        if(e.kind==='ingress'&&e.state==='active'){
          assert.ok(!hp.has(e.actorId));hp.set(e.actorId,R.crawler.hp);
        }
        if(e.kind==='contact'&&e.targetId===0){
          taken+=e.hpDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;
          assert.equal(e.mitigatedDamage,e.guardMitigation+e.earthMitigation);
          assert.equal(e.targetHp,R.player.hp-taken);
        }
        if(e.kind==='signatureReleased'){
          assert.ok(!released.has(e.eventId));released.add(e.eventId);
          const origin=events.get(e.originEventId);
          assert.ok(origin&&origin.kind==='contact'&&origin.sourceId===0&&origin.hpDamage>0);
        }
        if((e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0)||e.kind==='elementDamage'||e.kind==='signatureDamage'){
          const id=e.kind==='contact'?e.targetId:e.actorId;
          assert.ok(hp.has(id)&&!killed.has(id));
          const before=hp.get(id);assert.ok(e.hpDamage>0&&e.hpDamage<=before);
          hp.set(id,before-e.hpDamage);assert.equal(e.targetHp,hp.get(id));
          assert.equal(e.result,hp.get(id)===0?'fatal':'hit');
          if(e.kind==='contact')direct+=e.hpDamage;
          else if(e.kind==='elementDamage')burn+=e.hpDamage;
          else {signature+=e.hpDamage;assert.ok(released.has(e.releaseEventId));}
        }
        if(e.kind==='kill'){
          assert.ok(!killed.has(e.actorId));assert.equal(hp.get(e.actorId),0);
          const cause=events.get(e.causeEventId);
          assert.ok(cause&&cause.result==='fatal'&&cause.tick===e.tick);
          assert.equal(cause.kind==='contact'?cause.targetId:cause.actorId,e.actorId);
          killed.add(e.actorId);xp+=e.xp;
        }
        if(e.kind==='skillPurchased'){
          assert.ok(!purchased.has(e.skillId));purchased.add(e.skillId);spent+=e.cost;
        }
        if(e.kind==='defeat'){
          defeats++;assert.equal(taken,R.player.hp);assert.equal(e,es.at(-1));
          const fatal=es.find(c=>c.kind==='contact'&&c.targetId===0&&c.result==='fatal');
          assert.ok(fatal);assert.ok(!es.some(c=>c.kind==='signatureCharged'&&c.originEventId===fatal.eventId));
        }
      }
      assert.equal(q.xp,xp);assert.equal(q.kills,killed.size);assert.equal(q.player.hp,R.player.hp-taken);
      assert.equal(q.level,1+Math.floor(xp/R.xpPerLevel));
      assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
      assert.equal(direct+burn+signature,killed.size*R.crawler.hp+
        q.creatures.filter(a=>a.targetable).reduce((n,a)=>n+R.crawler.hp-a.hp,0));
      for(const a of q.creatures.filter(a=>a.targetable))assert.equal(a.hp,hp.get(a.id));
      if(q.status==='defeat')break;
    }
    const final=run.snapshot();
    assert.equal(final.element,element);assert.equal(purchased.size,3);assert.ok(released.size>0);
    assert.equal(defeats,final.status==='defeat'?1:0);
    if(final.status==='defeat'){
      assert.equal(final.player.hp,0);assert.equal(final.player.attack,null);
      assert.equal(final.player.guarding,false);assert.equal(final.player.warding,false);
      assert.equal(final.signature.charge,0);
      assert.ok(final.creatures.every(a=>a.attack===null&&a.burn===null));
      assert.ok(final.skills.every(k=>!k.available));assert.equal(final.attunementAvailable,false);
      for(let i=0;i<300;i++){
        run.setPaused(i%2===0);
        assert.deepEqual(run.step({purchase:{runId:run.runId,skillId:'doubleStrike'},
          attune:{runId:run.runId,element},movement:{x:1,y:0}}),[]);
        assert.deepEqual(run.snapshot(),final);
      }
    }else assert.equal(final.tick,36000);
    // Restart uses a new run identity, never the prior instance or accumulated progress.
    const retry=new BridgeboundRun('retry-'+seed+'-'+element,seed),control=new BridgeboundRun(retry.runId,seed);
    const initial=retry.snapshot();
    assert.equal(initial.tick,0);assert.equal(initial.xp,0);assert.equal(initial.kills,0);
    assert.equal(initial.player.hp,R.player.hp);assert.equal(initial.element,null);assert.equal(initial.signature,null);
    assert.ok(initial.skills.every(k=>!k.owned));assert.equal(initial.availableSkillPoints,0);
    let retryCursor=0,eligibleSkill=false;
    for(let i=0;i<5400;i++){
      const before=retry.snapshot();
      eligibleSkill||=before.skills.some(k=>k.id==='doubleStrike'&&k.available);
      // Send the old identity even when the new run genuinely becomes eligible.
      const a=retry.step({purchase:{runId:run.runId,skillId:'doubleStrike'},
        attune:{runId:run.runId,element},autoEngage:true});
      const b=control.step({autoEngage:true});
      assert.deepEqual(a,b);assert.deepEqual(retry.snapshot(),control.snapshot());
      for(const e of a)assert.equal(e.eventId,++retryCursor);
      if(retry.snapshot().status==='defeat')break;
    }
    assert.ok(eligibleSkill);
    assert.ok(retry.snapshot().skills.every(k=>!k.owned));assert.equal(retry.snapshot().element,null);
    // A no-upgrade retry can die before awakening; verify stale attunement at a
    // genuinely eligible threshold in a separate legal, upgraded fresh run.
    const awakening=new BridgeboundRun('awakening-'+seed+'-'+element,seed);
    let rejected=false;
    for(let i=0;i<7200;i++){
      const p=awakening.snapshot(),skill=p.skills.find(k=>k.available&&k.id!=='resonantImpact');
      const es=awakening.step({purchase:skill?{runId:p.runId,skillId:skill.id}:undefined,
        attune:{runId:run.runId,element}});
      assert.ok(!es.some(e=>e.kind==='elementSelected'));
      if(p.attunementAvailable){
        assert.equal(awakening.snapshot().element,null);assert.equal(awakening.snapshot().attunementAvailable,true);
        const valid=awakening.step({attune:{runId:awakening.runId,element}});
        assert.equal(valid.filter(e=>e.kind==='elementSelected').length,1);
        rejected=true;break;
      }
      if(awakening.snapshot().status==='defeat')break;
    }
    assert.ok(rejected);assert.deepEqual(run.snapshot(),final);
    rows.push({seed,element,status:final.status,tick:final.tick,kills:final.kills,xp,level:final.level,
      hp:final.player.hp,direct,burn,signature,taken,guard,ward,releases:released.size,cursor,
      retryCursor,staleSkillRejected:eligibleSkill,staleAttuneRejected:rejected});
  }
  assert.ok(rows.some(r=>r.status==='defeat'));
  console.log('G15_P2_TERMINAL_RECEIPTS',JSON.stringify(rows));
});

test('P2 earned elemental chapter is deterministic across real pause, manual override and resume',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth']){
    const run=new BridgeboundRun('p2-chapter-'+seed+'-'+element,seed),control=new BridgeboundRun(run.runId,seed);
    let pausedOnCharge=false,manualUntil=0,manual=null,manualTicks=0,firstRelease=null,cursor=0,chargedAt=null;
    const owned=new Set();
    for(let i=0;i<18000;i++){
      const before=run.snapshot();
      const skill=before.skills.find(k=>k.available);
      const input={purchase:skill?{runId:run.runId,skillId:skill.id}:undefined,
        attune:before.attunementAvailable?{runId:run.runId,element}:undefined,
        movement:before.tick<manualUntil?manual:undefined,autoEngage:before.tick>=manualUntil};
      const a=run.step(input),b=control.step(input);
      assert.deepEqual(a,b);assert.deepEqual(run.snapshot(),control.snapshot());
      for(const e of a){
        assert.equal(e.eventId,++cursor);
        if(e.kind==='skillPurchased')owned.add(e.skillId);
        if(e.kind==='signatureReleased')firstRelease??=e.tick;
      }
      const q=run.snapshot();
      if(!pausedOnCharge&&q.signature?.unlocked&&q.signature.charge===q.signature.chargeRequired){
        chargedAt=q.tick;run.setPaused(true);const frozen=run.snapshot();
        assert.equal(frozen.signature.charge,q.signature.charge);
        for(let p=0;p<180;p++){
          assert.deepEqual(run.step({movement:{x:1,y:0},purchase:{runId:run.runId,skillId:'doubleStrike'},
            attune:{runId:run.runId,element:element==='fire'?'earth':'fire'}}),[]);
          assert.deepEqual(run.snapshot(),frozen);
        }
        run.setPaused(false);assert.deepEqual(run.snapshot(),control.snapshot());
        pausedOnCharge=true;
      }
      if(firstRelease!==null&&manual===null){
        manual={x:q.player.position.x>600?-1:1,y:0};manualUntil=q.tick+60;
      }
      if(input.movement){
        manualTicks++;
        assert.ok(Math.hypot(q.player.position.x-before.player.position.x,q.player.position.y-before.player.position.y)<=R.player.speed*R.tickSeconds+1e-8);
        assert.ok(q.player.position.x>=R.bounds.minX+R.player.radius&&q.player.position.x<=R.bounds.maxX-R.player.radius);
        assert.ok(q.player.position.y>=R.bounds.minZ+R.player.radius&&q.player.position.y<=R.bounds.maxZ-R.player.radius);
      }
      if(q.status==='defeat')break;
    }
    const q=run.snapshot();
    assert.ok(pausedOnCharge&&firstRelease!==null&&chargedAt<firstRelease);
    assert.equal(manualTicks,60);assert.equal(owned.size,3);assert.equal(q.element,element);
    rows.push({seed,element,tick:q.tick,status:q.status,hp:q.player.hp,kills:q.kills,chargedAt,firstRelease,manualTicks,cursor});
  }
  console.log('G15_P2_CHAPTER_REPLAY',JSON.stringify(rows));
});
