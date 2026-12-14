import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_PACING_PROFILES as profiles,BRIDGEBOUND_SIEGE,bridgeboundPacingInterval,bridgeboundSiegeOrder} from '../src/core/bridgebound.ts';

const orders={technique:['doubleStrike','ironGuard','resonantImpact','counterPunch'],
  mastery:['ironGuard','counterPunch','resonantImpact']};

function simulate(seed,kind,element,pacing,balance){
  const run=new BridgeboundRun('wave-'+seed,seed,'breach','riposte',balance,pacing);
  const config=profiles[pacing],active=new Set(),elite=new Set(),dead=new Set();
  const primes=new Map(),consumed=new Set();let counterDamage=0,counterUses=0;
  let second=0,guard=0,ward=0,outgoing=0,peakEmpty=0,emptyStreak=0;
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
        assert.equal(e.nextOrderTick-e.tick,bridgeboundPacingInterval(pacing,bridgeboundSiegeOrder(seed,e.orderId)));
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
      if(e.kind==='contact'&&e.targetId===0){taken+=e.hpDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;assert.ok(e.result==='miss'||e.hpDamage>=1);}
      if(e.kind==='contact'&&e.sourceId===0){outgoing+=e.hpDamage;if(e.windowId===1&&e.hpDamage>0)second++;}
      if(e.kind==='counterPrimed'){assert.equal(e.cooldownUntil-e.tick,balance==='riposteTrial'?180:360);primes.set(e.originEventId,e);}
      if(e.kind==='counterConsumed'){assert.ok(primes.has(e.originEventId)&&!consumed.has(e.originEventId));consumed.add(e.originEventId);assert.ok(e.hpDamage>0&&e.hpDamage<=(balance==='riposteTrial'?16:8));counterDamage+=e.hpDamage;counterUses++;}
      if(e.kind==='defeat')defeats++;
    }
    if(q.earnedSkillPoints>0&&firstPoint===null)firstPoint=q.tick;
    if(q.creatures.length===0){empty++;peakEmpty=Math.max(peakEmpty,++emptyStreak);}else emptyStreak=0;
    assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);assert.equal(q.player.hp,100-taken);
    assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
    assert.ok(q.availableSkillPoints>=0&&q.creatures.length<=8);
    if(q.status==='defeat')break;
  }
  const q=run.snapshot();assert.equal(defeats,q.status==='defeat'?1:0);
  if(q.status==='defeat'){run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);}
  return {seed,kind,element,pacing,balance,counterDamage,counterUses,second,guard,ward,outgoing,peakEmpty,tick:q.tick,hp:q.player.hp,firstPoint,attune,eliteKills,north,south,breathers,emptyFraction:empty/q.tick};
}
test('riposte balance is an explicit counter reward experiment with earned prerequisites',()=>{
 const p=new BridgeboundRun('a',0,'breach','riposte','riposteTrial','momentumTrial').snapshot();
 const skill=p.skills.find(s=>s.id==='counterPunch');assert.equal(skill.bonusDamage,16);assert.equal(skill.cooldownTicks,180);assert.equal(skill.available,false);
 const rows=[];for(const seed of [0,1,2])for(const kind of ['technique','mastery'])for(const element of ['fire','earth'])for(const balance of ['viabilityTrial','riposteTrial'])rows.push(simulate(seed,kind,element,'momentumTrial',balance));
 assert.equal(rows.length,24);assert.ok(rows.some(r=>r.balance==='riposteTrial'&&r.counterUses>0));
 for(const row of rows.filter(r=>r.balance==='riposteTrial')){const base=rows.find(r=>r.seed===row.seed&&r.kind===row.kind&&r.element===row.element&&r.balance==='viabilityTrial');assert.equal(row.firstPoint,base.firstPoint);}
 console.log('G15_RIPOSTE_VIABILITY',JSON.stringify(rows));
});
