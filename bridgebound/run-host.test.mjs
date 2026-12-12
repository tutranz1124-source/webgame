import test from 'node:test';
import assert from 'node:assert/strict';
import {createRunHost} from './run-host.mjs';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
const tick=R.tickSeconds;
test('actual host matches authoritative core at varied render partition and drains all receipts once',()=>{
  const events=[];
  const h=createRunHost({onStep:(s,e)=>events.push(...e)});
  const first=h.start(0,{scheduleFrames:false});
  const direct=new BridgeboundRun(first.runId,0),expected=[];
  for(let i=0;i<1200;i++){
    const count=h.advance(i%2?tick*2.5:tick*.5);
    for(let j=0;j<count;j++)expected.push(...direct.step());
  }
  assert.deepEqual(h.snapshot(),direct.snapshot());
  assert.deepEqual(events,expected);
  assert.ok(events.some(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0));
  assert.ok(events.some(e=>e.kind==='contact'&&e.targetId===0&&e.hpDamage>0));
  assert.ok(h.snapshot().xp>0);
  assert.equal(h.diagnostics().cursor,events.at(-1).eventId);
  assert.equal(h.snapshot().bounds.maxX-h.snapshot().bounds.minX,460);
  assert.equal(h.snapshot().bounds.maxZ-h.snapshot().bounds.minZ,140);
  h.dispose();
});
test('pause reasons, bounded catchup, manual movement and fresh restart',()=>{
  const h=createRunHost();
  const first=h.start(17,{scheduleFrames:false});
  h.setMovement(1,0);
  assert.equal(h.advance(5),6);
  assert.ok(h.snapshot().player.position.x>600);
  assert.ok(h.diagnostics().droppedSeconds>=4.9);
  h.setPause('manual',true);h.setPause('hidden',true);
  const frozen=h.snapshot();
  assert.equal(h.advance(3),0);
  h.setPause('manual',false);
  assert.deepEqual(h.snapshot(),frozen);
  h.setPause('hidden',false);
  // Native test uses manual advancement; browser scheduling is separate.
  h.end();
  const second=h.start(17,{scheduleFrames:false});
  assert.notEqual(first.runId,second.runId);
  assert.equal(second.tick,0);assert.equal(second.xp,0);assert.equal(second.player.hp,100);
  assert.equal(h.diagnostics().cursor,0);
  h.dispose();h.dispose();
});
test('terminal run freezes and renderer exception fails closed without replay',()=>{
  const h=createRunHost();
  h.start(0,{scheduleFrames:false});
  h.setAutoEngage(false);
  for(let i=0;i<1800&&h.snapshot().status==='running';i++)h.advance(.1);
  const terminal=h.snapshot();assert.equal(terminal.status,'defeat');
  assert.equal(h.advance(.1),0);assert.deepEqual(h.snapshot(),terminal);
  h.dispose();
  let failures=0,calls=0;
  const broken=createRunHost({onStep:()=>{calls++;throw Error('render failure');},onError:()=>failures++});
  broken.start(0,{scheduleFrames:false});
  broken.advance(.1);
  assert.equal(failures,1);assert.equal(calls,1);assert.equal(broken.diagnostics().faulted,true);
  assert.equal(broken.advance(.1),0);assert.equal(calls,1);
  broken.dispose();
});

test('earned purchase intent is bounded, non-pausing, and cleared by pause/restart',()=>{
  const receipts=[];const h=createRunHost({onStep:(s,e)=>receipts.push(...e)});
  const first=h.start(0,{scheduleFrames:false});
  assert.equal(h.requestPurchase(first.runId,'doubleStrike'),false);
  while(h.snapshot().availableSkillPoints===0&&h.snapshot().status==='running')h.advance(.1);
  const s=h.snapshot();assert.ok(s.availableSkillPoints>0);assert.equal(h.requestPurchase('stale','doubleStrike'),false);
  assert.equal(h.requestPurchase(s.runId,'doubleStrike'),true);assert.equal(h.requestPurchase(s.runId,'ironGuard'),false);
  h.setPause('manual',true);assert.equal(h.diagnostics().pendingSkill,null);h.setPause('manual',false);
  assert.equal(h.requestPurchase(s.runId,'doubleStrike'),true);assert.equal(h.snapshot().paused,false);
  h.advance(.1);assert.ok(h.snapshot().skills.find(n=>n.id==='doubleStrike').owned);
  assert.equal(receipts.filter(e=>e.kind==='skillPurchased').length,1);
  assert.equal(h.requestPurchase(s.runId,'doubleStrike'),false);
  h.end();const fresh=h.start(0,{scheduleFrames:false});assert.notEqual(fresh.runId,s.runId);assert.equal(fresh.availableSkillPoints,0);assert.equal(h.diagnostics().pendingSkill,null);h.dispose();
});
