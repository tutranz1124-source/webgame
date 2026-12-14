import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_BALANCE_PROFILES as PROFILES} from '../src/core/bridgebound.ts';

// Explicit opt-in; default remains the A18 contract. No seeded XP or forced contact.
const plans=[
  {id:'idle',order:[],element:null,delay:0},
  {id:'double',order:['doubleStrike'],element:null,delay:0},
  {id:'guard',order:['ironGuard'],element:null,delay:0},
  {id:'guard-fire',order:['ironGuard','resonantImpact'],element:'fire',delay:0},
  {id:'guard-earth',order:['ironGuard','resonantImpact'],element:'earth',delay:0},
  {id:'guard-fire-delay',order:['ironGuard','resonantImpact'],element:'fire',delay:900},
  {id:'guard-earth-delay',order:['ironGuard','resonantImpact'],element:'earth',delay:900},
  {id:'full-fire',order:['doubleStrike','ironGuard','resonantImpact'],element:'fire',delay:0},
  {id:'full-earth',order:['doubleStrike','ironGuard','resonantImpact'],element:'earth',delay:0},
];
function simulate(seed,plan,profile){
  const run=new BridgeboundRun('trial-'+seed+'-'+plan.id,seed,profile);
  const readySince=new Map(),starts=new Map(),active=new Set(),dead=new Set();
  let xp=0,taken=0,spent=0,guard=0,ward=0,releases=0,cursor=0,defeats=0,earthCharges=0;
  const config=PROFILES[profile];
  for(let i=0;i<18000;i++){
    const p=run.snapshot();
    const next=plan.order.find(id=>!p.skills.find(k=>k.id===id).owned);
    const skill=p.skills.find(k=>k.id===next);
    function ready(key,eligible){
      if(!eligible){readySince.delete(key);return false;}
      if(!readySince.has(key))readySince.set(key,p.tick);
      return p.tick-readySince.get(key)>=plan.delay;
    }
    const buy=next&&ready(next,skill.available);
    const attune=plan.element&&ready('element',p.attunementAvailable);
    const es=run.step({autoEngage:true,...(buy?{purchase:{runId:p.runId,skillId:next}}:{}),
      ...(attune?{attune:{runId:p.runId,element:plan.element}}:{})});
    const q=run.snapshot();
    assert.equal(q.tick,p.tick+1);
    for(const e of es){
      assert.equal(e.eventId,++cursor);assert.equal(e.tick,q.tick);assert.equal(e.runId,q.runId);
      if(e.kind==='ingress'&&e.state==='active'){assert.ok(!active.has(e.actorId));active.add(e.actorId);}
      if(e.kind==='attackStarted'){
        assert.ok(!starts.has(e.attack.id));starts.set(e.attack.id,e.attack);
        if(e.sourceId===0){
          const duration=e.attack.doubleStrike?84:60;
          const extra=e.attack.element==='earth'?(e.attack.doubleStrike?config.earthComboRecovery:config.earthSingleRecovery):0;
          assert.equal(e.attack.endTick-e.attack.startTick,duration+extra);
          assert.equal(e.attack.windows[0].tick-e.attack.startTick,18);
          if(e.attack.doubleStrike)assert.equal(e.attack.windows[1].tick-e.attack.startTick,42);
        }
      }
      if(e.kind==='skillPurchased'){assert.ok(buy&&e.skillId===next);assert.ok(p.availableSkillPoints>=e.cost);spent+=e.cost;}
      if(e.kind==='elementSelected')assert.ok(attune&&e.element===plan.element);
      if(e.kind==='contact'){
        const a=starts.get(e.attackId);assert.ok(a);assert.equal(a.windows[e.windowId].tick,e.tick);
        if(e.sourceId===0&&e.hpDamage>0)assert.ok(active.has(e.targetId)&&!dead.has(e.targetId));
        if(e.targetId===0){
          taken+=e.hpDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;
          assert.equal(e.mitigatedDamage,e.guardMitigation+e.earthMitigation);
          assert.ok(e.guardMitigation<=config.guardMitigation&&e.earthMitigation<=3&&e.mitigatedDamage<=7);
          if(e.guardMitigation>0&&e.earthMitigation>0&&profile==='masteryTrial')assert.equal(e.earthMitigation,1);
        }
      }
      if(e.kind==='signatureCharged'&&e.element==='earth'){
        const origin=es.find(x=>x.eventId===e.originEventId);
        assert.ok(origin?.kind==='contact'&&origin.earthMitigation>0&&origin.result!=='fatal');
        earthCharges++;
      }
      if(e.kind==='signatureReleased')releases++;
      if(e.kind==='kill'){assert.ok(active.has(e.actorId)&&!dead.has(e.actorId));dead.add(e.actorId);xp+=e.xp;}
      if(e.kind==='defeat')defeats++;
    }
    assert.equal(q.xp,xp);assert.equal(q.kills,dead.size);
    assert.equal(q.player.hp,R.player.hp-taken);assert.equal(q.availableSkillPoints,q.earnedSkillPoints-spent);
    assert.ok(q.availableSkillPoints>=0&&q.creatures.length<=R.ingress.maxActors);
    if(q.status==='defeat')break;
  }
  const q=run.snapshot();
  assert.equal(defeats,q.status==='defeat'?1:0);
  if(!plan.order.includes('resonantImpact'))assert.equal(releases,0);
  if(plan.element!=='earth'){assert.equal(ward,0);assert.equal(earthCharges,0);}
  if(q.status==='defeat'){
    run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),q);
  }
  return {seed,plan:plan.id,profile,tick:q.tick,hp:q.player.hp,kills:q.kills,guard,ward,releases,earthCharges};
}
test('balance selection is explicit, immutable, and scoped to a fresh run',()=>{
  assert.ok(Object.isFrozen(PROFILES)&&Object.isFrozen(PROFILES.masteryTrial));
  for(const invalid of ['unknown','constructor','__proto__',null,{}])assert.throws(()=>new BridgeboundRun('invalid',0,invalid),RangeError);
  const baseline=new BridgeboundRun('same',1),explicit=new BridgeboundRun('same',1,'baseline'),trial=new BridgeboundRun('trial',1,'masteryTrial');
  assert.deepEqual(baseline.snapshot(),explicit.snapshot());assert.equal(baseline.snapshot().balanceProfile,undefined);
  const q=trial.snapshot();assert.equal(q.balanceProfile,'masteryTrial');
  assert.equal(q.skills.find(k=>k.id==='ironGuard').mitigation,6);
  assert.equal(q.elements.find(k=>k.id==='earth').singleExtraRecovery,0);
  assert.equal(q.elements.find(k=>k.id==='earth').extraRecovery,11);
  q.skills.find(k=>k.id==='ironGuard').mitigation=99;
  assert.equal(trial.snapshot().skills.find(k=>k.id==='ironGuard').mitigation,6);
  assert.equal(baseline.snapshot().skills.find(k=>k.id==='ironGuard').mitigation,3);
  for(let i=0;i<3600;i++){
    assert.deepEqual(baseline.step(),explicit.step());
    assert.deepEqual(baseline.snapshot(),explicit.snapshot());
  }
});
test('bounded natural mastery build matrix preserves earned receipts and actual ward provenance',()=>{
  const rows=[];
  for(const seed of [0,1,2])for(const plan of plans)for(const profile of ['baseline','masteryTrial']){
    rows.push(simulate(seed,plan,profile));
  }
  assert.equal(rows.length,54);
  for(const seed of [0,1,2]){
    const get=(plan,profile)=>rows.find(r=>r.seed===seed&&r.plan===plan&&r.profile===profile);
    for(const plan of ['idle','double','full-fire']){
      const a=get(plan,'baseline'),b=get(plan,'masteryTrial');
      for(const key of ['tick','hp','kills','releases'])assert.equal(a[key],b[key]);
    }
    for(const plan of ['guard-fire','guard-earth','full-earth']){
      const a=get(plan,'baseline'),b=get(plan,'masteryTrial');
      assert.equal(b.tick,18000);assert.ok(b.hp>0&&b.releases>0);
      assert.ok(b.hp>a.hp);
    }
    for(const plan of ['guard-earth','full-earth']){
      const row=get(plan,'masteryTrial');assert.ok(row.ward>0&&row.earthCharges>0);
    }
    // Delayed alternatives are diagnostic, not required to survive.
  }
  console.log('G15_MASTERY_TRIAL',JSON.stringify(rows));
});
