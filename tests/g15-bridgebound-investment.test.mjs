import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {planBridgeboundInvestment as plan} from '../src/core/bridgebound-investment.ts';

const input={autoEngage:true};
function runPolicy(runId,seed,profile,kind,element){
  const run=new BridgeboundRun(runId,seed,profile);
  const policy=kind?Object.freeze({runId,plan:kind,element}):null;
  const actions=[],owned=new Set(),dead=new Set();
  let cursor=0,xp=0,spent=0,taken=0,releases=0,ward=0,guard=0,selected=null;
  for(let i=0;i<18000;i++){
    const before=run.snapshot(),command=plan(before,policy,input);
    assert.equal(command.autoEngage,true);
    assert.ok(!(command.purchase&&command.attune));
    if(command.purchase){
      assert.equal(command.purchase.runId,runId);
      assert.ok(before.skills.some(k=>k.id===command.purchase.skillId&&k.available));
    }
    if(command.attune){
      assert.equal(command.attune.runId,runId);
      assert.equal(command.attune.element,element);
      assert.ok(before.attunementAvailable);
    }
    const es=run.step(command),after=run.snapshot();
    let accepted=0;
    for(const e of es){
      assert.equal(e.eventId,++cursor);assert.equal(e.runId,runId);assert.equal(e.tick,after.tick);
      if(e.kind==='skillPurchased'){
        assert.equal(e.skillId,command.purchase?.skillId);assert.ok(!owned.has(e.skillId));
        owned.add(e.skillId);spent+=e.cost;accepted++;actions.push([e.tick,e.skillId]);
      }
      if(e.kind==='elementSelected'){
        assert.equal(e.element,command.attune?.element);assert.equal(selected,null);
        selected=e.element;accepted++;actions.push([e.tick,e.element]);
      }
      if(e.kind==='kill'){assert.ok(!dead.has(e.actorId));dead.add(e.actorId);xp+=e.xp;}
      if(e.kind==='contact'&&e.targetId===0){
        taken+=e.hpDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;
        assert.equal(e.mitigatedDamage,e.guardMitigation+e.earthMitigation);
      }
      if(e.kind==='signatureReleased')releases++;
    }
    assert.equal(accepted,command.purchase||command.attune?1:0);
    assert.equal(after.xp,xp);assert.equal(after.kills,dead.size);
    assert.equal(after.availableSkillPoints,after.earnedSkillPoints-spent);
    assert.equal(after.player.hp,R.player.hp-taken);
    assert.equal(after.element,selected);
    if(after.status==='defeat')break;
  }
  const q=run.snapshot();
  if(q.status==='defeat')assert.equal(plan(q,policy,input),input);
  return {seed,profile,kind,element,tick:q.tick,hp:q.player.hp,kills:q.kills,spent,banked:q.availableSkillPoints,actions,owned:[...owned],selected,releases,ward,guard};
}

test('planner is pure, off by default, validates policy, and never overrides a manual command',()=>{
  const r=new BridgeboundRun('manual',1,'masteryTrial');
  const p={runId:'manual',plan:'technique',element:'fire'};
  for(let i=0;i<3000&&r.snapshot().earnedSkillPoints===0;i++)r.step();
  const s=r.snapshot();assert.ok(s.skills.some(k=>k.id==='doubleStrike'&&k.available));
  const copy=structuredClone(s); // actual immutable-by-convention snapshot input
  assert.equal(plan(s,null,input),input);
  for(const bad of [{...p,runId:'old'},{...p,plan:'constructor'},{...p,element:'water'}])assert.equal(plan(s,bad,input),input);
  const manual={autoEngage:false,movement:{x:1,y:0},purchase:{runId:'manual',skillId:'ironGuard'}};
  assert.equal(plan(s,p,manual),manual);
  const stale={purchase:{runId:'old',skillId:'ironGuard'}};
  assert.equal(plan(s,p,stale),stale);
  const attune={attune:{runId:'manual',element:'earth'}};
  assert.equal(plan(s,p,attune),attune);
  const auto=plan(s,p,input);
  assert.deepEqual(auto,{autoEngage:true,purchase:{runId:'manual',skillId:'doubleStrike'}});
  assert.deepEqual(s,copy);assert.deepEqual(input,{autoEngage:true});
  r.setPaused(true);assert.equal(plan(r.snapshot(),p,input),input);
  r.setPaused(false);assert.deepEqual(plan(r.snapshot(),p,input),auto);
  r.step(manual);assert.equal(r.snapshot().skills.find(k=>k.id==='ironGuard').owned,true);
  const retry=new BridgeboundRun('retry',1,'masteryTrial');
  assert.equal(plan(retry.snapshot(),p,input),input);
});

test('manual element remains authoritative and a conflicting policy does not spend',()=>{
  const r=new BridgeboundRun('element',0,'masteryTrial');
  for(let i=0;i<7200;i++){
    const s=r.snapshot();
    if(s.attunementAvailable){r.step({attune:{runId:s.runId,element:'earth'}});break;}
    r.step(plan(s,{runId:s.runId,plan:'technique',element:null},input));
  }
  const s=r.snapshot();assert.equal(s.element,'earth');
  assert.equal(plan(s,{runId:s.runId,plan:'technique',element:'fire'},input),input);
  assert.equal(plan(s,null,input),input);
});

test('real earned opt-in plans preserve idle isolation and distinct mastery builds',()=>{
  const rows=[];
  for(const seed of [0,1,2]){
    rows.push(runPolicy('off-'+seed,seed,'baseline',null,null));
    rows.push(runPolicy('manual-element-'+seed,seed,'baseline','technique',null));
    for(const element of ['fire','earth']){
      rows.push(runPolicy('technique-'+seed+'-'+element,seed,'baseline','technique',element));
      rows.push(runPolicy('mastery-'+seed+'-'+element,seed,'masteryTrial','mastery',element));
    }
  }
  assert.equal(rows.length,18);
  for(const row of rows){
    if(!row.kind){
      assert.equal(row.actions.length,0);assert.equal(row.selected,null);assert.equal(row.hp,0);
    }else{
      assert.equal(row.tick,18000);assert.ok(row.hp>0);
      assert.equal(row.selected,row.element);
      assert.equal(row.owned.includes('doubleStrike'),row.kind==='technique');
      assert.ok(row.owned.includes('ironGuard'));
      if(row.element!==null){assert.ok(row.owned.includes('resonantImpact'));assert.ok(row.releases>0);}
      else {assert.equal(row.releases,0);assert.equal(row.owned.includes('resonantImpact'),false);}
      if(row.kind==='mastery'&&row.element==='earth')assert.ok(row.ward>0);
      assert.ok(row.actions.every((x,i)=>i===0||x[0]>row.actions[i-1][0]));
    }
  }
  console.log('G15_INVESTMENT_POLICY',JSON.stringify(rows));
});
