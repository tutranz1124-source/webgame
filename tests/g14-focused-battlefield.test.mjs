import test from 'node:test';
import assert from 'node:assert/strict';
import {Foundation,STEP,RADIUS,battlefieldBounds,battlefieldRay,bridgeSpawnAnchor,withinBattlefield} from '../src/core/feasibility.ts';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {autoPilot} from '../src/core/auto-pilot.ts';
import {spawnAnchor} from '../src/core/challenges.ts';
import {launchSpine,spineSegment} from '../src/core/returning-spine.ts';
import {beginAdvancedBossAttack,newBoss} from '../src/core/boss-director.ts';
const b=battlefieldBounds('bridge'),zero={x:0,y:0};
const start=(options={})=>{const s=new VisualCombat(true,new GoldWallet(0),false,false,{battlefield:'bridge',cosmeticOnlyGold:true,pauseOnLevelUp:false,...options},true,true,true);s.setPause('start',false);return s;};
test('immutable bounds, legacy defaults and bridge wall movement',()=>{
 assert.deepEqual(b,{minX:420,maxX:780,minZ:530,maxZ:670});assert.ok(Object.isFrozen(b));
 assert.throws(()=>new Foundation('invalid'),RangeError);
 const legacy=new Foundation(),bridge=new Foundation('bridge');
 for(const s of [legacy,bridge]){s.setPause('start',false);for(let i=0;i<300;i++)s.advance(STEP,{x:1,y:1});}
 assert.deepEqual(bridge.position,{x:768,y:658});assert.ok(legacy.position.x>768&&legacy.position.y>658);
 for(let i=0;i<400;i++)bridge.advance(STEP,{x:-1,y:-1});
 assert.deepEqual(bridge.position,{x:432,y:542});
 bridge.setPause('manual',true);const p={...bridge.position};bridge.advance(.1,{x:1,y:1});assert.deepEqual(bridge.position,p);
});
test('seeded anchors cover both ends and eight safe entry points',()=>{
 for(const seed of [0,1,17,4294967295]){
  const anchors=Array.from({length:16},(_,i)=>bridgeSpawnAnchor(spawnAnchor(i,seed)));
  assert.equal(new Set(anchors.map(p=>p.x+','+p.y)).size,8);
  assert.ok(anchors.every(p=>withinBattlefield(p,b,24)&&Math.hypot(p.x-600,p.y-600)>120));
 }
});
test('actual stationary rank-one Piston encounters spawn from the deck, hit and collect XP',()=>{
 const s=start({pistonFist:true,starterWeapon:'pistonFist',selectableStartersOnly:true,seed:17});
 let hits=0,spawned=0;const ids=new Set();
 for(let i=0;i<60*35&&!s.defeated;i++){
  s.advance(STEP,zero);
  for(const e of s.enemies){assert.ok(withinBattlefield(e,b,RADIUS));if(!ids.has(e.id)){ids.add(e.id);assert.ok(e.x===448||e.x===752);spawned++;}}
  hits+=s.drainArsenalPresentation().pistonReceipts.filter(r=>r.target.hpDamage>0).length;
  assert.deepEqual(s.position,{x:600,y:600});
  assert.ok(s.pickups.every(p=>withinBattlefield(p,b)));
 }
 assert.ok(spawned>0&&hits>0&&s.kills>0&&s.runStats.xpCollected>0);assert.equal(s.progression.pistonFist,1);
});
test('bridge idle auto suggestion is still; arena retains center-seeking behavior',()=>{
 const s=start();assert.deepEqual(autoPilot(s),zero);
 const arena=start({battlefield:'arena'});assert.notDeepEqual(autoPilot(arena),zero);
});
test('ray, returning projectile and locked inspection endpoint use the same bounds',()=>{
 assert.equal(battlefieldRay({x:600,y:600},0,1,b,300),70);
 const f=launchSpine(1,1,1,0,{x:600,y:600},Math.PI/2,b);
 assert.equal(f.remaining,70);const p=spineSegment(f,{x:600,y:600},1,b);assert.equal(p.y,670);assert.ok(p.arrived);
 const boss=beginAdvancedBossAttack(newBoss(),100,{x:600,y:600},{x:600,y:650},b);
 assert.equal(boss.pattern.kind,'inspection');assert.equal(boss.pattern.endY,670);
});
test('actual bridge combat with automatic steering remains bounded and deterministic',()=>{
 const a=start({seed:123,returningSpine:true,starterWeapon:'returningSpine'}),c=start({seed:123,returningSpine:true,starterWeapon:'returningSpine'});
 for(let i=0;i<60*25;i++){
  for(const s of [a,c]){
   s.advance(STEP,autoPilot(s));assert.ok(withinBattlefield(s.position,b,RADIUS));
   assert.ok(s.enemies.every(e=>withinBattlefield(e,b,RADIUS)));
   assert.ok(s.shots.every(q=>withinBattlefield(q,b)));const p=s.drainArsenalPresentation();if(p.spine)assert.ok(withinBattlefield(p.spine,b));
  }
  assert.deepEqual(a.position,c.position);assert.deepEqual(a.runStats,c.runStats);
 }
 assert.ok(a.kills>0);
});

test('compact bridge anchors maintain separation and a legal initial spawn from either end',()=>{
 const anchors=Array.from({length:8},(_,i)=>bridgeSpawnAnchor(i));
 for(const p of [{x:600,y:600},{x:432,y:542},{x:768,y:658},{x:432,y:658},{x:768,y:542}]){
  assert.ok(anchors.some(q=>Math.hypot(q.x-p.x,q.y-p.y)>=120));
 }
 for(let i=0;i<anchors.length;i++)for(let j=i+1;j<anchors.length;j++)assert.ok(Math.hypot(anchors[i].x-anchors[j].x,anchors[i].y-anchors[j].y)>=30);
});
