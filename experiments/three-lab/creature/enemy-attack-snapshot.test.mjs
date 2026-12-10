import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyAct} from '../motion.mjs';
import {indexEnemyAttackSnapshots} from './animation/enemy-attack-snapshot.mjs';
import {normalizeCreatureWarning} from './renderer-contract.mjs';
const rules={spawn:.45,elite:{windup:1.3,recovery:1.8,radius:84},charger:{windup:.9,recovery:1.05,hitRadius:26},shooter:{windup:.85,recovery:1.4,hitRadius:18,shotSpeed:190,shotLife:1.6},exploder:{windup:1,recovery:1,radius:60},variants:{toxic:{windup:1,recovery:1,radius:60}}};
const actor={id:7,x:40,y:50,hp:100};
const snap=(kind,extra={})=>({id:11,actorId:7,kind,phase:'anticipation',progress:.4,startedAt:1,windup:1,x:20,y:30,radius:24,...extra});
const act=(e,s,w=null)=>enemyAct(e,2,rules,1800,w,null,{attackSnapshot:s});
test('actual boss warning progress replaces legacy slam timing, locked reactor center stays fixed',()=>{
 const e={...actor,elite:{phase:'windup',remaining:1},boss:{pattern:{kind:'reactor'},reactorTarget:{x:100,y:200},tier:2}};
 const w={id:7,kind:'reactor',x:100,y:200,radius:62,progress:.375};
 assert.equal(enemyAct(e,2,rules,1800,w).wind,.375);
 assert.equal(enemyAct(e,2,rules,1800).warning,null);
 const p=act(e,snap('boss',{pattern:'reactor',attackTier:2,x:100,y:200,radius:62,windup:1.6,progress:.375}),w);
 assert.equal(p.wind,.375);assert.equal(p.attackSnapshot.id,11);assert.deepEqual(p.warning,{kind:'circle',attackKind:'reactor',x:100,z:200,radius:62,progress:.375});
});
test('inspection snapshot retains exact finite capsule endpoints and locked tier',()=>{
 const e={...actor,elite:{phase:'windup',remaining:.8},boss:{tier:3,pattern:{kind:'inspection'},laneEnd:{x:180,y:30}}};
 const s=snap('boss',{pattern:'inspection',attackTier:2,heading:Math.PI/2,length:160,endX:180,endY:30});
 const p=act(e,s),w=normalizeCreatureWarning(e,p.warning);
 assert.equal(w.x,20);assert.equal(w.z,30);assert.equal(w.endX,180);assert.equal(w.endZ,30);assert.equal(w.radius,24);assert.equal(p.attackSnapshot.attackTier,2);assert.equal(p.heading,Math.PI/2);
});
test('charger/shooter locked rays retain origin and actual phase, recovery removes warning',()=>{
 for(const kind of ['charger','shooter']){
 const e={...actor,[kind]:{phase:'windup',remaining:.4,dx:1,dy:0,distance:100}},s=snap(kind,{heading:Math.PI/2,length:100});
 const p=act(e,s),w=normalizeCreatureWarning(e,p.warning);assert.equal(w.x,20);assert.equal(w.endX,120);assert.ok(Math.abs(w.endZ-30)<1e-8);assert.equal(p.wind,.4);
 const r=act({...e,[kind]:{...e[kind],phase:'recovery'}},{...s,phase:'recovery',progress:.25,releasedAt:1.8});
 assert.equal(r.recovery,.75);assert.equal(r.warning,null);assert.equal(r.heading,Math.PI/2);
 }
 const e={...actor,charger:{phase:'charge',distance:50,dx:1,dy:0}};
 const r=act(e,snap('charger',{phase:'active',progress:.5,heading:Math.PI/2,length:100,releasedAt:1.8}));
 assert.equal(r.phase,'charge');assert.equal(r.warning,null);assert.equal(r.attackSnapshot.progress,.5);
});
test('toxic and exploder use locked circle; controller retains zone warning ownership',()=>{
 for(const kind of ['toxic','exploder']){
 const e=kind==='toxic'?{...actor,variant:'toxic',variantState:{phase:'windup',remaining:.6}}:{...actor,exploder:{phase:'windup',remaining:.6}};
 const p=act(e,snap(kind));assert.equal(p.wind,.4);assert.equal(p.warning.x,20);assert.equal(p.warning.attackKind,kind);
 }
 const e={...actor,tactical:{kind:'controller'}};
 const p=act(e,snap('controller'));assert.equal(p.phase,'windup');assert.equal(p.warning,null);
 const r=act(e,snap('controller',{phase:'active',progress:.5}));assert.equal(r.phase,'control-active');assert.equal(r.wind,0);assert.equal(r.warning,null);
});
test('invalid, mismatched, dead or emerging snapshots cannot override legacy pose',()=>{
 const e={...actor,charger:{phase:'windup',remaining:.45,dx:1,dy:0,distance:100}},s=snap('charger',{heading:Math.PI/2,length:100}),legacy=enemyAct(e,2,rules,1800);
 for(const bad of [{...s,actorId:8},{...s,kind:'shooter'},{...s,startedAt:3},{...s,progress:NaN},{...s,radius:-1},{...s,phase:'recovery'},{...s,length:-1},{...s,releasedAt:1.9}])assert.deepEqual(act(e,bad),legacy);
 for(const a of [{...e,hp:0},{...e,emergesAt:3}])assert.deepEqual(act(a,s),enemyAct(a,2,rules,1800));
 assert.deepEqual(act(e,null),legacy);assert.deepEqual(act(e,s),act(e,s));assert.ok(Object.isFrozen(act(e,s).attackSnapshot));
});
test('frame index rejects duplicate actors and instance IDs without disturbing unrelated entries',()=>{
 const a=snap('charger'),b={...a,id:12,actorId:8},c={...a,id:13,actorId:9};
 assert.deepEqual([...indexEnemyAttackSnapshots([a,b,c]).keys()],[7,8,9]);
 assert.deepEqual([...indexEnemyAttackSnapshots([a,b,{...c,id:11}]).keys()],[8]);
 assert.deepEqual([...indexEnemyAttackSnapshots([a,{...a,id:15},b]).keys()],[8]);
});
