import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';

const start=(extra={})=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false,...extra},false,true,false);s.spawnTimer=1000;s.setPause('start',false);return s;};
const zero={x:0,y:0};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('motion snapshots measure actual clamped player and enemy displacement, not input intent',()=>{
 const s=start(),e={id:900,x:740,y:600,hp:10000};s.enemies.push(e);
 const p={...s.position},q={...e};s.advance(STEP,{x:1,y:0});
 const m=s.playerMotionSnapshot,n=s.enemyMotionSnapshots[0];
 near(m.vx,(s.position.x-p.x)/STEP);near(m.vy,(s.position.y-p.y)/STEP);assert.ok(m.speed>0);
 assert.equal(n.actorId,900);near(n.vx,(e.x-q.x)/STEP);near(n.vy,(e.y-q.y)/STEP);assert.ok(n.speed>0);
 assert.ok(Object.isFrozen(m)&&Object.isFrozen(n)&&Object.isFrozen(s.enemyMotionSnapshots));
 assert.equal(m.sampledAt,s.elapsed);assert.equal(n.sampledAt,s.elapsed);
 s.setPause('test',true);s.advance(.1,zero);assert.deepEqual(s.playerMotionSnapshot,m);assert.deepEqual(s.enemyMotionSnapshots[0],n);
 s.setPause('test',false);s.enemies=[];for(let i=0;i<180;i++)s.advance(STEP,{x:1,y:0});
 assert.equal(s.position.x,768);assert.equal(s.playerMotionSnapshot.speed,0);assert.deepEqual(s.enemyMotionSnapshots,[]);
});
test('ordinary enemy contact receipt links exact accepted player HP impact and does not repeat during immunity',()=>{
 const s=start(),e={id:901,x:620,y:600,hp:10000};s.enemies.push(e);
 const hp=s.hp;s.advance(STEP,zero);const hits=s.enemyContactReceipts();
 assert.equal(hits.length,1);const c=hits[0],impact=s.drainImpacts().find(i=>i.id===c.impactId);
 assert.equal(c.actorId,e.id);assert.equal(c.targetId,-1);assert.equal(c.hpDamage,hp-s.hp);assert.ok(c.hpDamage>0);
 assert.equal(impact.target,-1);assert.equal(impact.amount,c.hpDamage);assert.equal(impact.born,c.born);
 assert.equal(c.fatal,false);assert.ok(Object.isFrozen(c)&&Object.isFrozen(c.target)&&Object.isFrozen(hits));
 assert.deepEqual(s.enemyContactReceipts(),hits);assert.deepEqual(s.enemyContactReceipts(c.id),[]);
 for(let i=0;i<15;i++)s.advance(STEP,zero);
 assert.deepEqual(s.enemyContactReceipts(),hits);assert.equal(s.hp,hp-c.hpDamage);
});
test('out-of-range and emerging enemies generate no contact receipt; fatal contact survives terminal state',()=>{
 const s=start();s.enemies.push({id:902,x:740,y:600,hp:10000},{id:903,x:600,y:600,hp:10000,emergesAt:10});
 s.advance(STEP,zero);assert.deepEqual(s.enemyContactReceipts(),[]);assert.ok(!s.enemyMotionSnapshots.some(q=>q.actorId===903));
 s.enemies=[{id:904,x:600,y:600,hp:10000}];s.hp=1;s.advance(STEP,zero);
 const [c]=s.enemyContactReceipts();assert.equal(c.actorId,904);assert.equal(c.hpDamage,1);assert.equal(c.fatal,true);assert.equal(c.heading,null);
 assert.equal(s.runResult?.outcome,'defeat');assert.ok(s.drainImpacts().some(i=>i.id===c.impactId&&i.dead&&i.target===-1));
 assert.deepEqual(s.enemyContactReceipts(c.id),[]);assert.deepEqual(start().enemyContactReceipts(),[]);
});

test('player membrane contact is accepted without a fabricated HP impact',()=>{
 const s=start();s.progression.membrane=1;s.membraneState={value:8,delay:0};
 s.enemies=[{id:905,x:620,y:600,hp:10000}];
 const hp=s.hp;s.advance(STEP,zero);
 const [c]=s.enemyContactReceipts();assert.ok(c);assert.equal(c.hpDamage,0);assert.equal(c.impactId,null);
 assert.equal(c.fatal,false);assert.equal(s.hp,hp);assert.equal(s.membraneShield,0);
 assert.ok(!s.drainImpacts().some(i=>i.target===-1));assert.ok(s.drainEvolutionCues().some(i=>i.weapon==='membrane'&&i.absorbed===8));
});
test('paired Piston and Spine combat receipts remain identical across fixed and batched host updates',()=>{
 function run(starter,batch){
  const s=start({starterWeapon:starter,returningSpine:true});
  const e={id:910,x:650,y:600,hp:10000};s.enemies=[e];
  const impacts=[],contacts=[],piston=[],spine=[];let cursor=0;
  // Real onStep collision and attacks; host frame partition alone differs.
  for(let i=0;i<120/batch;i++){
   s.advance(STEP*batch,zero);
   const packet=s.drainArsenalPresentation();
   piston.push(...packet.pistonReceipts);spine.push(...packet.spineReceipts);impacts.push(...s.drainImpacts());
   const next=s.enemyContactReceipts(cursor);contacts.push(...next);if(next.length)cursor=next.at(-1).id;
  }
  assert.ok(contacts.length>=1);assert.ok(impacts.some(i=>i.target===910));
  const byId=new Map(impacts.map(i=>[i.id,i]));assert.equal(byId.size,impacts.length);
  const outgoing=starter==='pistonFist'?piston:spine.filter(q=>q.phase==='hit');
  assert.ok(outgoing.length>=1);
  for(const q of outgoing){
   const i=byId.get(q.target.impactId);assert.ok(i);assert.equal(i.target,q.target.id);assert.equal(i.amount,q.target.hpDamage);assert.equal(i.born,q.born);
  }
  for(const c of contacts){
   const i=byId.get(c.impactId);assert.ok(i);assert.equal(i.target,-1);assert.equal(i.amount,c.hpDamage);assert.equal(i.born,c.born);assert.equal(c.actorId,910);
  }
  if(starter==='returningSpine'){
   const first=spine.find(q=>q.phase==='launch'),flight=spine.filter(q=>q.projectileId===first.projectileId);
   assert.ok(flight.some(q=>q.phase==='turn'));assert.ok(flight.some(q=>q.phase==='catch'));
   assert.equal(flight.filter(q=>q.phase==='hit'&&q.target.id===910).length,1);
   assert.ok(flight.every(q=>q.attackId===first.attackId));
  }
  assert.deepEqual(s.enemyContactReceipts(cursor),[]);assert.deepEqual(s.drainImpacts(),[]);
  return {hp:s.hp,enemyHp:e.hp,impacts,contacts,piston,spine,xp:s.xpEconomy,gold:s.gold};
 }
 for(const starter of ['pistonFist','returningSpine'])assert.deepEqual(run(starter,1),run(starter,4));
});
test('player motion changes direction and stops on actual simulated steps',()=>{
 const s=start();assert.equal(s.playerMotionSnapshot.speed,0);
 s.advance(STEP,{x:1,y:0});assert.ok(s.playerMotionSnapshot.vx>0);assert.equal(s.playerMotionSnapshot.vy,0);
 s.advance(STEP,{x:0,y:-1});assert.equal(s.playerMotionSnapshot.vx,0);assert.ok(s.playerMotionSnapshot.vy<0);
 s.advance(STEP,zero);assert.equal(s.playerMotionSnapshot.speed,0);
});
