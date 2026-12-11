import test from 'node:test';
import assert from 'node:assert/strict';
import {createMutationReceiptHost} from './mutation-receipt-host.mjs';
const make=()=>{
 const rows=[];const sim={elapsed:1,progression:{chitinBlades:0,bioelectricHorn:0},
  mutationReceipts(after){return {latestId:rows.length,gap:false,receipts:rows.slice(after)};}};
 const add=(id,from,to,at=sim.elapsed)=>{sim.progression[id]=to;rows.push({id:rows.length+1,at,changes:[{id,from,to}]});};
 return {sim,add,rows};
};
const on={enabled:true};
test('first binding drains history and accepted same-time upgrades remain ordered and exactly once',()=>{
 const h=createMutationReceiptHost(),{sim,add}=make();add('chitinBlades',0,1);
 assert.deepEqual(h.sample(sim,on).events,[]);
 add('chitinBlades',1,2);add('chitinBlades',2,3);add('bioelectricHorn',0,1);
 const r=h.sample(sim,on);
 assert.deepEqual(r.events.map(e=>[e.receiptId,e.id,e.from,e.to,e.at]),[[2,'chitinBlades',1,2,1],[3,'chitinBlades',2,3,1],[4,'bioelectricHorn',0,1,1]]);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.events)&&Object.isFrozen(r.events[0]));
 assert.deepEqual(h.sample(sim,on).events,[]);
});
test('disabled, reduced, quiet and terminal sampling drain without replay',()=>{
 const h=createMutationReceiptHost(),{sim,add}=make();h.sample(sim,on);
 for(const options of [{enabled:false},{enabled:true,reduced:true},{enabled:true,quiet:true}]){
  add('chitinBlades',sim.progression.chitinBlades,sim.progression.chitinBlades+1);
  assert.deepEqual(h.sample(sim,options).events,[]);
  assert.deepEqual(h.sample(sim,on).events,[]);
 }
 sim.defeated=true;add('bioelectricHorn',0,1);
 assert.deepEqual(h.sample(sim,on).events,[]);sim.defeated=false;
 assert.deepEqual(h.sample(sim,on).events,[]);
});
test('run replacement, explicit reset, cursor gap and clock rewind resync',()=>{
 const h=createMutationReceiptHost(),a=make(),b=make();h.sample(a.sim,on);a.add('chitinBlades',0,1);
 assert.equal(h.sample(a.sim,on).events.length,1);
 b.add('bioelectricHorn',0,1);assert.deepEqual(h.sample(b.sim,on).events,[]);
 h.reset();b.add('bioelectricHorn',1,2);assert.deepEqual(h.sample(b.sim,on).events,[]);
 const original=b.sim.mutationReceipts;b.sim.mutationReceipts=()=>({latestId:3,gap:true,receipts:[]});
 b.add('bioelectricHorn',2,3);assert.deepEqual(h.sample(b.sim,on).events,[]);
 b.sim.mutationReceipts=original;b.sim.elapsed=.5;b.add('bioelectricHorn',3,4);
 assert.deepEqual(h.sample(b.sim,on).events,[]);
});
test('expired, fixture-only and later consumed ranks never animate',()=>{
 const h=createMutationReceiptHost(),{sim,add}=make();h.sample(sim,on);
 add('chitinBlades',0,1);sim.elapsed=2;
 add('bioelectricHorn',0,1);add('bioelectricHorn',1,0);add('bioelectricHorn',0,1);
 sim.progression.chitinBlades=5;
 assert.deepEqual(h.sample(sim,on).events.map(e=>e.receiptId),[4]);
 sim.progression.chitinBlades=4;assert.deepEqual(h.sample(sim,on).events,[]);
});
test('legacy is available only when API absent; malformed present API fails closed',()=>{
 const h=createMutationReceiptHost();
 assert.equal(h.sample({},on).mode,'legacy');assert.equal(h.sample({},{enabled:true,reduced:true}).mode,'quiet');
 const {sim,add,rows}=make();h.sample(sim,on);add('chitinBlades',0,1);
 rows[0].id=99;assert.deepEqual(h.sample(sim,on),{mode:'receipt',events:[]});
 sim.mutationReceipts=()=>null;assert.equal(h.sample(sim,on).mode,'quiet');
});
