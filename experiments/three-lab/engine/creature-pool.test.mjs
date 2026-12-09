import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreaturePool} from './creature-pool.mjs';

class Value {
  constructor(v) { this.v=v; }
  clone() { return new Value(this.v); }
  copy(other) { this.v=other.v; return this; }
}
function node(material, children=[]) {
  return {position:new Value(0),quaternion:new Value(0),scale:new Value(1),visible:true,material,
    traverse(fn) { fn(this); for (const child of children) child.traverse(fn); }};
}
function harness(options={}) {
  const attached=new Set(), skin={}, warningMat={};
  const scene={add:n=>attached.add(n),remove:n=>attached.delete(n)};
  const create=kind=>{
    const core=node(skin),shadow=node(skin),root=node(undefined,[core,shadow]);
    const near=node(warningMat),warning={root:node(undefined,[near]),parts:[near]};
    warning.root.visible=false;
    return {kind,root,core,shadow,warning,gait:null,feet:null};
  };
  return {pool:createCreaturePool({scene,create,...options}),attached,skin,warningMat};
}
test('active actors including corpses cannot be reused until release',()=>{
  const {pool,attached}=harness(),a=pool.acquire('enemy'),b=pool.acquire('enemy');
  assert.notEqual(a,b); assert.equal(attached.size,4);
  assert.equal(pool.release(a),true); assert.equal(attached.size,2);
  assert.equal(pool.acquire('enemy'),a); assert.equal(attached.size,4);
});
test('reacquire restores death transforms, shadow, material, warning and gait',()=>{
  const {pool,skin,warningMat}=harness(),a=pool.acquire('biter');
  a.root.position.v=99; a.root.quaternion.v=42; a.root.scale.v=0; a.root.visible=false;
  a.core.material={flash:true}; a.core.scale.v=3; a.shadow.visible=false;
  a.warning.root.visible=true; a.warning.parts[0].material={spawn:true};
  a.warning.parts[0].position.v=100; a.gait={phase:4}; a.feet={old:true};
  pool.release(a); const b=pool.acquire('biter'); assert.equal(a,b);
  assert.deepEqual([b.root.position.v,b.root.quaternion.v,b.root.scale.v,b.root.visible],[0,0,1,true]);
  assert.equal(b.core.material,skin); assert.equal(b.core.scale.v,1); assert.equal(b.shadow.visible,true);
  assert.equal(b.warning.root.visible,false); assert.equal(b.warning.parts[0].material,warningMat);
  assert.equal(b.warning.parts[0].position.v,0); assert.equal(b.gait,null); assert.equal(b.feet,null);
});
test('kind isolation and double release protection',()=>{
  const {pool}=harness(),a=pool.acquire('enemy'); pool.release(a);
  assert.equal(pool.release(a),false); assert.equal(pool.release({}),false);
  assert.notEqual(pool.acquire('intern'),a); assert.equal(pool.acquire('enemy'),a);
});
test('idle budgets never limit simultaneous live actors',()=>{
  const {pool,attached}=harness({maxIdlePerKind:1,maxIdleTotal:2});
  const actors=['enemy','enemy','intern','reject'].map(k=>pool.acquire(k));
  assert.equal(attached.size,8); actors.forEach(a=>pool.release(a)); assert.equal(attached.size,0);
  assert.deepEqual(pool.snapshot(),{created:4,reused:0,discarded:2,idle:2});
  assert.equal(pool.acquire('enemy'),actors[0]); assert.equal(pool.acquire('intern'),actors[2]);
  assert.equal(pool.snapshot().idle,0);
});
test('zero idle budget disables retention',()=>{
  const {pool}=harness({maxIdleTotal:0}),a=pool.acquire('enemy'); pool.release(a);
  assert.notEqual(pool.acquire('enemy'),a); assert.equal(pool.snapshot().discarded,1);
});
test('invalid limits are rejected',()=>{
  assert.throws(()=>harness({maxIdlePerKind:-1}),RangeError);
  assert.throws(()=>harness({maxIdleTotal:1.5}),RangeError);
});
test('reuse hook runs after restore and before attach; discard only on overflow',()=>{
  const events=[];let h;
  h=harness({maxIdleTotal:1,onReuse:a=>{assert.equal(a.gait,null);assert.equal(h.attached.has(a.root),false);events.push(['reuse',a]);},onDiscard:a=>events.push(['discard',a])});
  const a=h.pool.acquire('enemy'),b=h.pool.acquire('enemy');a.gait={old:true};
  h.pool.release(a);h.pool.release(b);assert.deepEqual(events,[['discard',b]]);
  assert.equal(h.pool.acquire('enemy'),a);assert.deepEqual(events,[['discard',b],['reuse',a]]);
});
test('failed reuse discards detached lease and does not requeue it',()=>{
  const discarded=[];const h=harness({onReuse:()=>{throw Error('reset');},onDiscard:a=>discarded.push(a)});
  const a=h.pool.acquire('enemy');h.pool.release(a);assert.throws(()=>h.pool.acquire('enemy'),/reset/);
  assert.deepEqual(discarded,[a]);assert.equal(h.attached.size,0);assert.equal(h.pool.release(a),false);
  assert.notEqual(h.pool.acquire('enemy'),a);assert.equal(h.pool.snapshot().reused,0);
});
test('drainIdle disposes all idle leases but keeps active ones',()=>{
  const discarded=[];const h=harness({onDiscard:a=>discarded.push(a)});
  const a=h.pool.acquire('enemy'),b=h.pool.acquire('intern'),c=h.pool.acquire('reject');
  h.pool.release(a);h.pool.release(b);h.pool.drainIdle();h.pool.drainIdle();
  assert.deepEqual(discarded,[a,b]);assert.equal(h.attached.size,2);assert.equal(h.pool.snapshot().idle,0);assert.equal(h.pool.release(c),true);
});
test('drainIdle attempts remaining cleanup after one callback fails',()=>{
  const seen=[];const h=harness({onDiscard:a=>{seen.push(a);if(a.kind==='enemy')throw Error('dispose');}});
  const a=h.pool.acquire('enemy'),b=h.pool.acquire('intern');h.pool.release(a);h.pool.release(b);
  assert.throws(()=>h.pool.drainIdle(),AggregateError);assert.deepEqual(seen,[a,b]);assert.equal(h.pool.snapshot().idle,0);h.pool.drainIdle();
});
test('cleanup failure during reuse reports both errors and never reuses failed lease',()=>{
  const h=harness({onReuse:()=>{throw Error('reset');},onDiscard:()=>{throw Error('dispose');}});
  const a=h.pool.acquire('enemy');h.pool.release(a);assert.throws(()=>h.pool.acquire('enemy'),e=>e instanceof AggregateError&&e.errors.map(x=>x.message).join(',')==='reset,dispose');
  assert.equal(h.pool.snapshot().idle,0);assert.equal(h.attached.size,0);
});
