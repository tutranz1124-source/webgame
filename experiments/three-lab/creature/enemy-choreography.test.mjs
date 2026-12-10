import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEnemyChoreography as accent} from './animation/enemy-choreography.mjs';
import {enemyPersonality} from './enemy-personality.mjs';
import {sampleEnemyTransition} from './combat-transition.mjs';
import {applyEnemyAttackSnapshot} from './animation/enemy-attack-snapshot.mjs';
const mapping={charger:'biter',shooter:'intern',elite:'reject',toxic:'toxic',exploder:'enemy',controller:'enemy'};
const snap=(kind,extra={})=>({id:11,actorId:7,kind,phase:'anticipation',progress:1,startedAt:1,...extra});
const frame=(kind,extra={})=>({phase:'windup',wind:1,attackSnapshot:snap(kind),...extra});
const run=(kind,act,extra={})=>{const base=enemyPersonality(kind,act);return accent(base,{kind,act,time:2,...extra});};
test('six accepted enemy tells are distinct, bounded and leave unrelated jaw/tension channels unchanged',()=>{
 const poses=[];
 for(const [id,kind] of Object.entries(mapping)){
  const act=frame(id),base=enemyPersonality(kind,act),p=accent(base,{kind,act,time:2});
  assert.notDeepEqual(p,base);poses.push(p);
  assert.equal(p.jaw,base.jaw);assert.equal(p.tension,base.tension);
 }
 assert.equal(new Set(poses.map(p=>JSON.stringify(p))).size,6);
});
test('shooter recoil requires actual projectile identity; canceled release and boss stay on original path',()=>{
 const base={phase:'recovery',recovery:1};
 const s=snap('shooter',{phase:'recovery',progress:0,releasedAt:1.8});
 for(const extra of [{},{projectileId:-1},{projectileId:1.5}]){
  const act={...base,attackSnapshot:{...s,...extra}};assert.deepEqual(run('intern',act),enemyPersonality('intern',act));
 }
 const act={...base,attackSnapshot:{...s,projectileId:99}};
 assert.ok(run('intern',act).pitch<enemyPersonality('intern',act).pitch);
 for(const extra of [{releasedAt:undefined},{releasedAt:3},{releasedAt:.5}]){
  const q={...act,attackSnapshot:{...act.attackSnapshot,...extra}};assert.deepEqual(run('intern',q),enemyPersonality('intern',q));
 }
 const boss=frame('boss');assert.deepEqual(run('reject',boss),enemyPersonality('reject',boss));
});
test('charger active and controller sustained posture are separate from recovery and never infer release',()=>{
 const a={phase:'charge',attackSnapshot:snap('charger',{phase:'active',progress:.2,releasedAt:1.8})};
 assert.ok(run('biter',a).armForward>enemyPersonality('biter',a).armForward);
 const q={...a,attackSnapshot:{...a.attackSnapshot,releasedAt:undefined}};assert.deepEqual(run('biter',q),enemyPersonality('biter',q));
 const control={phase:'control-active',attackSnapshot:snap('controller',{phase:'active',progress:.5})};
 assert.ok(run('enemy',control).armLift>0);
 const wrong={...control,phase:'approach'};assert.deepEqual(run('enemy',wrong),enemyPersonality('enemy',wrong));
});
test('malformed snapshot, unrelated visual role, emerging and reduced leave existing pose untouched',()=>{
 const a=frame('charger');
 for(const extra of [{id:-1},{actorId:NaN},{startedAt:3},{progress:NaN},{phase:'active'},{releasedAt:1.8},{kind:'unknown'}]){
  const act={...a,attackSnapshot:{...a.attackSnapshot,...extra}};assert.deepEqual(run('biter',act),enemyPersonality('biter',act));
 }
 assert.deepEqual(run('intern',a),enemyPersonality('intern',a));
 assert.deepEqual(run('biter',a,{reduced:true}),enemyPersonality('biter',a));
 const emerging={...a,emerging:true};assert.deepEqual(run('biter',emerging),enemyPersonality('biter',emerging));
});
test('all accepted phase samples have finite bounded accents and no mutation of original pose or warning',()=>{
 for(const [id,kind] of Object.entries(mapping))for(let i=0;i<=100;i++){
  for(const phase of ['anticipation','recovery']){
   const act=phase==='anticipation'?frame(id,{attackSnapshot:snap(id,{progress:i/100})}):{phase:'recovery',recovery:1-i/100,attackSnapshot:snap(id,{phase,progress:i/100,releasedAt:1.8,projectileId:99})};
   const base=enemyPersonality(kind,act),copy=JSON.stringify(base),p=accent(base,{kind,act,time:2});
   assert.equal(JSON.stringify(base),copy);
   assert.ok(Object.values(p).flat().every(Number.isFinite));
   assert.ok(p.core.every(v=>v>=.72&&v<=1.42)&&Math.abs(p.pitch)<=.48);
   assert.equal(p.jaw,base.jaw);assert.equal(p.tension,base.tension);assert.equal(p.handScale,base.handScale);
  }
 }
});
test('actual accepted adapter and transition preserve locked warning and discard stale accent at identity loss',()=>{
 const actor={id:7,hp:100,charger:{}};
 const base={phase:'windup',wind:.8,recovery:0,warning:null};
 const s=snap('charger',{progress:.8,windup:1,x:40,y:50,radius:26,heading:Math.PI/2,length:100});
 const act=applyEnemyAttackSnapshot(actor,base,s,2),before=JSON.stringify(act);
 const a=sampleEnemyTransition(null,{kind:'biter',act,time:2});
 assert.ok(a.state.basePose);assert.notDeepEqual(a.pose,a.state.basePose);assert.equal(JSON.stringify(act),before);
 assert.deepEqual(act.warning,{kind:'lane',attackKind:'charger',x:40,z:50,endX:140,endZ:50+Math.cos(Math.PI/2)*100,length:100,heading:Math.PI/2,radius:26,progress:.8});
 const gone=sampleEnemyTransition(a.state,{kind:'biter',act:base,time:2.01});
 assert.deepEqual(gone.pose,enemyPersonality('biter',base));
 const stopped=sampleEnemyTransition(a.state,{kind:'biter',act:{phase:'approach'},time:2.01});
 assert.deepEqual(stopped.pose,a.state.basePose);
 const repeat=sampleEnemyTransition(a.state,{kind:'biter',act,time:2});assert.deepEqual(repeat.pose,a.pose);
});
