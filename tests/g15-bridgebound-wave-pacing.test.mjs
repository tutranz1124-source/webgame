import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_PACING_PROFILES as profiles,BRIDGEBOUND_SIEGE} from '../src/core/bridgebound.ts';

const orders={technique:['doubleStrike','ironGuard','resonantImpact','counterPunch'],
  mastery:['ironGuard','counterPunch','resonantImpact']};

function simulate(seed,kind,element,pacing){
  const run=new BridgeboundRun('wave-'+seed,seed,'breach','riposte','masteryTrial',pacing);
  const config=profiles[pacing],active=new Set(),elite=new Set(),dead=new Set();
  let cursor=0,xp=0,spent=0,taken=0,issued=0,breathers=0,empty=0,eliteKills=0,north=0,south=0,firstPoint=null,attune=null,defeats=0;
  for(let i=0;i<54000;i++){
    const p=run.snapshot(),next=orders[kind].find(id=>!p.skills.find(k=>k.id===id).owned);
    const skill=p.skills.find(k=>k.id===next&&k.available);
    const es=run.step({autoEngage:true,...(skill?{purchase:{runId:p.runId,skillId:next}}:
      p.attunementAvailable?{attune:{runId:p.runId,element}}:{})});
    const q=run.snapshot();assert.equal(q.tick,p.tick+1);
    for(const e of es){
      assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);assert.equal(e.runId,q.runId);
      if(e.kind==='siegeOrder'){
        assert.equal(e.orderId,issued++);
        assert.equal(e.nextOrderTick-e.tick,BRIDGEBOUND_SIEGE.motifs[e.motif][e.slot]+(e.slot===3?config.waveBreather:0));
        if(e.slot===3)breathers++;
      }
      if(e.kind==='eliteBreach'){
        assert.ok(!elite.has(e.actorId)&&e.tick>=config.eliteStartTick);
        assert.equal(e.nextEligibleTick-e.tick,config.eliteInterval);elite.add(e.actorId);
      }
      if(e.kind==='ingress'&&e.state==='active'){
        assert.ok(!active.has(e.actorId));active.add(e.actorId);
        if(elite.has(e.actorId)){assert.ok(Number.isInteger(e.anchor)&&e.anchor>=0&&e.anchor<6);if(e.anchor<3)north++;else south++;}
      }
      if(e.kind==='kill'){
        assert.ok(active.has(e.actorId)&&!dead.has(e.actorId));dead.add(e.actorId);
        assert.equal(e.xp,elite.has(e.actorId)?30:10);xp+=e.xp;
        if(elite.has(e.actorId))eliteKills++;
      }
      if(e.kind==='skillPurchased'){assert.equal(e.skillId,next);assert.ok(skill&&p.availableSkillPoints>=e.cost);spent+=e.cost;}
      if(e.kind==='elementSelected'){assert.equal(e.element,element);assert.equal(attune,null);attune=e.tick;}
      if(e.kind==='contact'&&e.targetId===0)taken+=e.hpDamage;
      if(e.kind==='defeat')defeats++;
    }
    if(q.earnedSkillPoints>0&&firstPoint===null)firstPoint=q.tick;
    if(q.creatures.length===0)empty++;
    assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);assert.equal(q.player.hp,100-taken);
    assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
    assert.ok(q.availableSkillPoints>=0&&q.creatures.length<=8);
    if(q.status==='defeat')break;
  }
  const q=run.snapshot();assert.equal(defeats,q.status==='defeat'?1:0);
  if(q.status==='defeat'){run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);}
  return {seed,kind,element,pacing,tick:q.tick,hp:q.player.hp,firstPoint,attune,eliteKills,north,south,breathers,emptyFraction:empty/q.tick};
}
test('pacing profiles are explicit, breach-only and preserve the opening and default constructor',()=>{
  const a=new BridgeboundRun('same',0,'breach','riposte','masteryTrial');
  const b=new BridgeboundRun('same',0,'breach','riposte','masteryTrial','baseline');
  assert.deepEqual(a.snapshot(),b.snapshot());
  for(let i=0;i<3600;i++){assert.deepEqual(a.step(),b.step());assert.deepEqual(a.snapshot(),b.snapshot());}
  const t=new BridgeboundRun('trial',0,'breach','riposte','masteryTrial','waveTrial').snapshot();
  assert.equal(t.pacingProfile,'waveTrial');assert.equal(t.elite.nextEligibleTick,18001);
  assert.equal(t.pacing.waveBreather,720);
  for(const bad of ['unknown','constructor','__proto__',null])
    assert.throws(()=>new BridgeboundRun('bad',0,'breach','riposte','masteryTrial',bad),RangeError);
  assert.throws(()=>new BridgeboundRun('bad',0,'steady','riposte','masteryTrial','waveTrial'),RangeError);
});
test('wave trial measures real breathers, earned progression and elite admissions without free healing',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const kind of ['technique','mastery'])for(const element of ['fire','earth'])
    for(const pacing of ['baseline','waveTrial'])rows.push(simulate(seed,kind,element,pacing));
  assert.equal(rows.length,24);
  for(const seed of [0,1,2])for(const kind of ['technique','mastery'])for(const element of ['fire','earth']){
    const a=rows.find(r=>r.seed===seed&&r.kind===kind&&r.element===element&&r.pacing==='baseline');
    const b=rows.find(r=>r.seed===seed&&r.kind===kind&&r.element===element&&r.pacing==='waveTrial');
    assert.equal(b.firstPoint,a.firstPoint);
    assert.ok(b.tick>a.tick&&b.breathers>0&&b.north>0&&b.south>0);
    assert.ok(b.eliteKills>0&&b.emptyFraction>a.emptyFraction);
  }
  // These are measured pacing controls, not victory or artistic acceptance.
  console.log('G15_WAVE_PACING_TRIAL',JSON.stringify(rows));
});
