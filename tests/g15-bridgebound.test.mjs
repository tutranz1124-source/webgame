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
