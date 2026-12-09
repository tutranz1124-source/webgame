// Explicit combined B/D suite; import actual D pool rather than a reimplementation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreaturePool} from '../engine/creature-pool.mjs';
import {creatureRenderIdentity,createPresentationLifecycle} from './renderer-contract.mjs';
import {createCreatureLimbRig} from './creature-rig-lifecycle.mjs';
class Value{clone(){return new Value();}copy(){return this;}}
function node(){return {position:new Value(),quaternion:new Value(),scale:new Value(),visible:true,children:[],traverse(fn){fn(this);for(const n of this.children)n.traverse(fn);}};}
function setup(budget=8){
 const attached=new Set(),made=[],scene={add(n){attached.add(n);},remove(n){attached.delete(n);}};
 const pool=createCreaturePool({scene,maxIdlePerKind:budget,maxIdleTotal:budget,create(kind){
  const root=node(),body=node(),warning={root:node()},actor={root,body,warning,visualKind:kind};root.children.push(body);
  const detail={resets:0,disposals:0,reset(){this.resets++;},dispose(){this.disposals++;}};
  actor.detail=detail;actor.lifecycle=createPresentationLifecycle(actor,[detail]);made.push(actor);return actor;
 },onReuse:a=>a.lifecycle.reset(),onDiscard:a=>a.lifecycle.dispose()});
 return {pool,made,attached};
}
test('different face variants cannot share the wrong pool bucket',()=>{
 const {pool,made}=setup(),acquire=species=>pool.acquire(creatureRenderIdentity(species).poolKey);
 const parent=acquire('splitter-parent');pool.release(parent);const child=acquire('splitter-child');assert.notEqual(parent,child);
 pool.release(child);assert.equal(acquire('splitter-parent'),parent);
 const blunder=acquire('blunder');pool.release(blunder);assert.notEqual(acquire('overseer'),blunder);
 assert.equal(made.length,4);
});
test('reused lease clears stale appearance and warning state',()=>{
 const {pool}=setup(),a=pool.acquire('enemy');a.enemyTransitionState={old:true};a.detailGrowthState={old:true};a.presentationState={old:true};a.warning.root.visible=true;
 pool.release(a);assert.equal(pool.acquire('enemy'),a);assert.equal(a.detail.resets,1);assert.equal(a.enemyTransitionState,null);assert.equal(a.detailGrowthState,null);assert.equal(a.presentationState,null);assert.equal(a.warning.root.visible,false);
});
test('ordinary and exploder share resources but not personality identity',()=>{
 const {pool}=setup(),normal=creatureRenderIdentity('normal'),exploder=creatureRenderIdentity('exploder');
 const a=pool.acquire(normal.poolKey);pool.release(a);assert.equal(pool.acquire(exploder.poolKey),a);assert.notEqual(normal.personalityKind,exploder.personalityKind);
});
test('drain idle releases each adapter exactly once without touching active lease',()=>{
 const {pool,attached}=setup(),a=pool.acquire('enemy'),b=pool.acquire('gloopChild'),c=pool.acquire('overseer');pool.release(a);pool.release(b);pool.drainIdle();pool.drainIdle();
 assert.equal(a.detail.disposals,1);assert.equal(b.detail.disposals,1);assert.equal(c.detail.disposals,0);assert.ok(attached.has(c.root));assert.equal(pool.snapshot().idle,0);
});
test('limb cleanup continues after a faulty dispose',()=>{
 const actor={root:node(),body:node(),legs:[[node()],[node()]],arms:[]},limbs=[];
 const rig=createCreatureLimbRig(actor,()=>{const i=limbs.length,l={mesh:node(),count:0,dispose(){this.count++;if(i===0)throw Error('fault');}};limbs.push(l);return l;});
 assert.throws(()=>rig.dispose(),AggregateError);assert.ok(limbs.every(l=>l.count===1));assert.equal(rig.dispose(),false);
});
test('initial limb reset failure rolls back every allocated limb',()=>{
 const actor={root:node(),body:node(),legs:[[node()],[node()]],arms:[]},limbs=[];
 assert.throws(()=>createCreatureLimbRig(actor,()=>{const i=limbs.length,l={mesh:node(),count:0,reset(){if(i===0)throw Error('reset failed');},dispose(){this.count++;}};limbs.push(l);return l;}),AggregateError);
 assert.ok(limbs.every(l=>l.count===1));
});
