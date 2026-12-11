import test from 'node:test';
import assert from 'node:assert/strict';
import {combatTraceEnabled,traceTargets,traceActor,createCombatTrace} from './combat-trace-host.mjs';
test('trace is explicit profiled bridge practice only',()=>{
 const p=new URLSearchParams('combatTrace=1');assert.equal(combatTraceEnabled(p,true,true),true);
 assert.equal(combatTraceEnabled(p,false,true),false);assert.equal(combatTraceEnabled(p,true,false),false);assert.equal(combatTraceEnabled(new URLSearchParams(),true,true),false);
});
test('trace target selection prefers actual live impact targets without mutating core arrays',()=>{
 const e=[{id:1,x:1,y:0,hp:1},{id:2,x:2,y:0,hp:1},{id:3,x:100,y:0,hp:1},{id:4,x:0,y:0,hp:0}];
 assert.deepEqual([...traceTargets(e,{x:0,y:0},[{target:3},{target:-1},{target:4}],2)],[3,1]);assert.deepEqual(e.map(x=>x.id),[1,2,3,4]);
});
test('trace keeps distinct monotonic simulation samples and a bounded ring',()=>{
 const t=createCombatTrace();assert.equal(t.due(0,[]),true);assert.equal(t.append({time:0}),true);assert.equal(t.due(0,[{}]),false);assert.equal(t.due(.01,[]),false);assert.equal(t.due(.01,[{}]),true);assert.equal(t.append({time:0}),false);
 for(let i=1;i<=100;i++)t.append({time:i});assert.equal(t.snapshot().length,90);assert.equal(t.snapshot()[0].time,11);t.reset();assert.deepEqual(t.snapshot(),[]);assert.equal(t.due(0,[]),true);
});
test('trace samples actual pose and target-specific impact ids without inventing attacker identity',()=>{
 const v=a=>({toArray:()=>a.slice()}),root={position:v([1,0,2]),rotation:{y:.5},visible:true},body={position:v([2,3,4]),rotation:v([.1,.2,.3,'XYZ'])};
 const a={root,body,core:{scale:v([1,2,3])},arms:[[0,0,0,{position:v([4,5,6])}]],visualKind:'enemy',gait:{moving:true,phase:2,lift:3}};
 const row=traceActor(a,7,9,[{id:11}],{phase:'approach'});assert.deepEqual(row.body,[2,3,4]);assert.deepEqual(row.impactIds,[11]);assert.equal(row.attackId,null);assert.equal(row.target,7);assert.equal(row.gait.moving,true);
});

test('fixture trace requires explicit profiled authorization',()=>{const p=new URLSearchParams('combatTrace=1');assert.equal(combatTraceEnabled(p,false,true,true),true);assert.equal(combatTraceEnabled(p,false,false,true),false);assert.equal(combatTraceEnabled(p,false,true,1),false);assert.equal(combatTraceEnabled(new URLSearchParams(),false,true,true),false);});
