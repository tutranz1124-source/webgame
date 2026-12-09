// Run explicitly after B and D are available together. No WebGL dependency.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreaturePool} from '../engine/creature-pool.mjs';
import {createCreatureLimbRig} from './creature-rig-lifecycle.mjs';

class Value {
  clone(){return new Value();}
  copy(){return this;}
}
function node(){
  return {visible:true,position:new Value(),quaternion:new Value(),scale:new Value(),children:[],
    traverse(fn){fn(this);for(const child of this.children)child.traverse(fn);}};
}
function fixture(budget){
  const attached=new Set(),resources=[];
  const scene={add(o){attached.add(o);},remove(o){attached.delete(o);}};
  const create=kind=>{
    const root=node(),body=node(),warning={root:node()};root.children.push(body);
    const legs=Array.from({length:kind==='reject'?6:4},()=>[node(),node()]);
    const arms=Array.from({length:2},()=>[node(),node(),node(),node()]);
    root.children.push(...legs.flat());body.children.push(...arms.flat());
    const actor={kind,root,body,warning,legs,arms};
    actor.limbRig=createCreatureLimbRig(actor,parent=>{
      const mesh=node();parent.children.push(mesh);
      const resource={mesh,disposals:0,dispose(){this.disposals++;parent.children.splice(parent.children.indexOf(mesh),1);}};
      resources.push(resource);return resource;
    });
    return actor;
  };
  const pool=createCreaturePool({scene,create,maxIdlePerKind:budget,maxIdleTotal:budget,
    onReuse:actor=>actor.limbRig.reset(),onDiscard:actor=>actor.limbRig.dispose()});
  return {pool,resources,attached};
}
test('idle lease reuse retains private geometry and restores visibility',()=>{
  const {pool,resources,attached}=fixture(1),a=pool.acquire('enemy');
  for(const resource of resources)resource.mesh.visible=true;
  a.gait={stale:true};a.feet={stale:true};
  assert.equal(pool.release(a),true);assert.equal(attached.size,0);
  assert.equal(pool.acquire('enemy'),a);assert.equal(resources.length,6);
  assert.ok(resources.every(r=>r.disposals===0&&!r.mesh.visible));
  assert.equal(a.gait,null);assert.equal(a.feet,null);
  assert.ok(a.legs.flat().every(n=>!n.visible));
});
test('active corpse lease is not reused before release',()=>{
  const {pool,resources}=fixture(2),a=pool.acquire('enemy'),b=pool.acquire('enemy');
  assert.notEqual(a,b);assert.equal(resources.length,12);
  assert.ok(resources.every(r=>r.disposals===0));
  assert.equal(pool.release(a),true);assert.equal(pool.release(a),false);
  assert.equal(pool.acquire('enemy'),a);
});
test('zero-budget discard disposes each private limb exactly once',()=>{
  const {pool,resources,attached}=fixture(0),a=pool.acquire('reject');
  assert.equal(resources.length,8);assert.equal(pool.release(a),true);
  assert.equal(pool.release(a),false);assert.equal(attached.size,0);
  assert.equal(pool.snapshot().discarded,1);
  assert.ok(resources.every(r=>r.disposals===1));
});
test('overflow disposes only the rejected lease',()=>{
  const {pool,resources}=fixture(1),a=pool.acquire('enemy'),b=pool.acquire('enemy');
  pool.release(a);pool.release(b);
  assert.ok(resources.slice(0,6).every(r=>r.disposals===0));
  assert.ok(resources.slice(6).every(r=>r.disposals===1));
  assert.equal(pool.acquire('enemy'),a);
});
test('reuse callback resets non-node rig state',()=>{
  const {pool}=fixture(1),a=pool.acquire('enemy');
  let resets=0;const reset=a.limbRig.reset;
  a.limbRig.reset=()=>{resets++;return reset();};
  pool.release(a);pool.acquire('enemy');assert.equal(resets,1);
});
