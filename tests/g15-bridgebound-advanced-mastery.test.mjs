import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun, BRIDGEBOUND_BALANCE_PROFILES as profiles} from '../src/core/bridgebound.ts';

const orders={
  technique:['doubleStrike','ironGuard','resonantImpact','counterPunch'],
  mastery:['ironGuard','counterPunch','resonantImpact']
};
function simulate(seed,element,style,kind,profile){
  const run=new BridgeboundRun('advanced-trial-'+seed,seed,'breach',style,profile);
  const config=profiles[profile];
  const events=new Map(),starts=new Map(),elite=new Set(),active=new Set(),dead=new Set();
  let cursor=0,xp=0,spent=0,taken=0,counter=0,releases=0,ward=0,north=0,south=0,eliteKills=0,defeats=0;
  for(let i=0;i<36000;i++){
    const p=run.snapshot(),next=orders[kind].find(id=>!p.skills.find(k=>k.id===id).owned);
    const skill=p.skills.find(k=>k.id===next&&k.available);
    const es=run.step({autoEngage:true,...(skill?{purchase:{runId:p.runId,skillId:next}}:
      p.attunementAvailable?{attune:{runId:p.runId,element}}:{})});
    const q=run.snapshot();
    assert.equal(q.tick,p.tick+1);
    for(const e of es){
      assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);assert.equal(e.runId,q.runId);
      events.set(e.eventId,e);
      if(e.kind==='attackStarted'){
        assert.ok(!starts.has(e.attack.id));starts.set(e.attack.id,e.attack);
        const a=e.attack;
        if(e.sourceId===0){
          const extra=a.element==='earth'?(a.doubleStrike?config.earthComboRecovery:config.earthSingleRecovery):0;
          assert.equal(a.endTick-a.startTick,(a.doubleStrike?84:60)+extra-a.counterLeadTicks);
          assert.equal(a.windows[0].tick-a.startTick,18-a.counterLeadTicks);
          if(a.doubleStrike)assert.equal(a.windows[1].tick-a.startTick,42-a.counterLeadTicks);
        }
      }
      if(e.kind==='eliteBreach'){assert.ok(!elite.has(e.actorId));elite.add(e.actorId);}
      if(e.kind==='ingress'&&e.state==='active'){
        assert.ok(!active.has(e.actorId));active.add(e.actorId);
        if(elite.has(e.actorId)){assert.ok(Number.isInteger(e.anchor)&&e.anchor>=0&&e.anchor<6);if(e.anchor<3)north++;else south++;}
      }
      if(e.kind==='kill'){
        assert.ok(active.has(e.actorId)&&!dead.has(e.actorId));
        dead.add(e.actorId);assert.equal(e.xp,elite.has(e.actorId)?30:10);xp+=e.xp;
        if(elite.has(e.actorId))eliteKills++;
      }
      if(e.kind==='skillPurchased'){assert.equal(e.skillId,next);assert.ok(skill&&p.availableSkillPoints>=e.cost);spent+=e.cost;}
      if(e.kind==='contact'){
        const a=starts.get(e.attackId);assert.ok(a);assert.equal(a.windows[e.windowId].tick,e.tick);
        if(e.targetId===0){
          taken+=e.hpDamage;ward+=e.earthMitigation;
          assert.ok(e.guardMitigation<=config.guardMitigation&&e.earthMitigation<=3);
          assert.equal(e.mitigatedDamage,e.guardMitigation+e.earthMitigation);
        }
      }
      if(e.kind==='counterConsumed'){
        const origin=events.get(e.originEventId),contact=events.get(e.contactEventId);
        assert.ok(origin?.kind==='contact'&&origin.guardMitigation>0&&origin.result!=='fatal');
        assert.ok(contact?.kind==='contact'&&contact.sourceId===0&&contact.counterBonus===e.hpDamage);
        counter++;
      }
      if(e.kind==='signatureCharged'&&e.element==='earth'){
        const origin=events.get(e.originEventId);
        assert.ok(origin?.kind==='contact'&&origin.earthMitigation>0&&origin.result!=='fatal');
      }
      if(e.kind==='signatureReleased')releases++;
      if(e.kind==='defeat')defeats++;
    }
    assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);
    assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);assert.ok(q.availableSkillPoints>=0);
    assert.equal(q.player.hp,100-taken);
    if(q.status==='defeat')break;
  }
  const q=run.snapshot();assert.equal(defeats,q.status==='defeat'?1:0);
  if(q.status==='defeat'){run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);}
  assert.equal(q.skills.find(k=>k.id==='doubleStrike').owned,kind==='technique');
  return {seed,element,style,kind,profile,tick:q.tick,hp:q.player.hp,kills:q.kills,eliteKills,north,south,counter,releases,ward};
}

test('advanced balance profile preserves constructor compatibility and run-local configuration',()=>{
  const a=new BridgeboundRun('same',2,'breach','riposte'),b=new BridgeboundRun('same',2,'breach','riposte','baseline');
  assert.deepEqual(a.snapshot(),b.snapshot());
  for(let i=0;i<3600;i++){assert.deepEqual(a.step(),b.step());assert.deepEqual(a.snapshot(),b.snapshot());}
  const t=new BridgeboundRun('trial',2,'breach','riposte','masteryTrial').snapshot();
  assert.equal(t.balanceProfile,'masteryTrial');assert.equal(t.encounterProfile,'breach');
  assert.equal(t.skills.find(k=>k.id==='ironGuard').mitigation,6);
  assert.equal(t.elements.find(k=>k.id==='earth').singleExtraRecovery,0);
  for(const bad of ['constructor','__proto__','unknown',null])assert.throws(()=>new BridgeboundRun('bad',0,'breach','classic',bad),RangeError);
});

test('advanced trial natural build matrix preserves counter, ward and elite authority',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const style of ['classic','riposte'])
    for(const kind of ['technique','mastery'])for(const profile of ['baseline','masteryTrial'])
      rows.push(simulate(seed,element,style,kind,profile));
  assert.equal(rows.length,48);
  for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const style of ['classic','riposte'])for(const kind of ['technique','mastery']){
    const a=rows.find(r=>r.seed===seed&&r.element===element&&r.style===style&&r.kind===kind&&r.profile==='baseline');
    const b=rows.find(r=>r.seed===seed&&r.element===element&&r.style===style&&r.kind===kind&&r.profile==='masteryTrial');
    assert.ok(b.tick>a.tick);assert.ok(b.counter>0&&b.releases>0);
    assert.ok(b.north+b.south>0);
    if(element==='earth')assert.ok(b.ward>0);
    if(kind==='technique')assert.ok(b.eliteKills>0&&b.north>0&&b.south>0);
  }
  console.log('G15_ADVANCED_MASTERY_TRIAL',JSON.stringify(rows));
});
