import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
import {newCharger,newShooter,newElite} from '../src/core/encounters.ts';
import {newBoss,BOSS_RULES} from '../src/core/boss-director.ts';
const zero={x:0,y:0};
const start=()=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false,advancedBoss:true},false,true,false);s.spawnTimer=1000;s.setPause('start',false);return s;};
function until(s,predicate,limit=240,input=zero){
 for(let i=0;i<limit&&!predicate();i++)s.advance(STEP,input);
 assert.ok(predicate(),'condition reached within step budget');
}
function verify(s,actor,attack,kind){
 const [q]=s.enemyAttackDamageReceipts();assert.ok(q);assert.equal(q.actorId,actor);assert.equal(q.attackId,attack.id);assert.equal(q.attackKind,kind);
 assert.equal(q.targetId,-1);assert.ok(q.born>=q.releasedAt&&q.releasedAt>=attack.startedAt);assert.ok(q.hpDamage>0);
 const hit=s.drainImpacts().find(i=>i.id===q.impactId);assert.ok(hit);assert.equal(hit.target,-1);assert.equal(hit.amount,q.hpDamage);assert.equal(hit.born,q.born);
 assert.ok(Object.isFrozen(q)&&Object.isFrozen(q.target));assert.deepEqual(s.enemyAttackDamageReceipts(q.id),[]);assert.deepEqual(s.enemyAttackDamageReceipts(),[q]);return q;
}
test('charger uses locked attack ID on real swept contact, not ordinary melee receipt',()=>{
 const s=start(),e={id:920,x:700,y:600,hp:10000,charger:newCharger()};s.enemies=[e];
 s.advance(STEP,zero);const a=s.enemyAttackSnapshots[0];assert.equal(a.phase,'anticipation');
 until(s,()=>s.enemyAttackDamageReceipts().length>0);
 const q=verify(s,e.id,a,'charger');assert.equal(q.projectileId,null);assert.deepEqual(s.enemyContactReceipts(),[]);
});
test('shooter impact keeps original actor and projectile after shooter is removed',()=>{
 const s=start(),e={id:921,x:740,y:600,hp:10000,shooter:newShooter()};s.enemies=[e];s.advance(STEP,zero);
 const a=s.enemyAttackSnapshots[0];assert.equal(a.kind,'shooter');until(s,()=>s.hostileShots.length>0);
 const shot=s.hostileShots[0];s.enemies=[];until(s,()=>s.enemyAttackDamageReceipts().length>0);
 const q=verify(s,e.id,a,'shooter');assert.equal(q.projectileId,shot.id);assert.ok(q.born>q.releasedAt);assert.deepEqual(s.enemyAttackSnapshots,[]);
});
test('advanced boss real windup and release identify source even for a lethal player hit',()=>{
 const s=start(),e={id:922,x:650,y:600,hp:BOSS_RULES.hp,elite:newElite(),boss:newBoss()};s.enemies=[e];s.hp=1;s.advance(STEP,zero);
 const a=s.enemyAttackSnapshots[0];assert.equal(a.kind,'boss');assert.equal(a.pattern,'slam');
 until(s,()=>s.defeated);const q=verify(s,e.id,a,'boss');assert.equal(q.fatal,true);assert.equal(q.hpDamage,1);assert.equal(q.projectileId,null);assert.equal(q.releasedAt,q.born);
});
test('locked charger whiff and untracked legacy projectile cannot invent source-linked damage',()=>{
 const s=start(),e={id:923,x:700,y:600,hp:10000,charger:newCharger()};s.enemies=[e];s.advance(STEP,zero);
 assert.equal(s.enemyAttackSnapshots[0].kind,'charger');
 // Move perpendicular to the locked charge while still in its real windup.
 for(let i=0;i<24;i++)s.advance(STEP,{x:0,y:1});
 until(s,()=>e.charger.phase==='recovery');assert.deepEqual(s.enemyAttackDamageReceipts(),[]);
 s.enemies=[];s.hostileShots.push({id:999,x:s.position.x+1,y:s.position.y,vx:-60,vy:0,life:1,damage:7});
 const hp=s.hp;s.advance(STEP,zero);assert.ok(s.hp<hp);assert.deepEqual(s.enemyAttackDamageReceipts(),[]);
 assert.ok(s.drainImpacts().some(i=>i.target===-1&&i.kind==='hostile'));assert.deepEqual(start().enemyAttackDamageReceipts(),[]);
});
