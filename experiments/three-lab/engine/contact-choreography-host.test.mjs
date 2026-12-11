import test from 'node:test';
import assert from 'node:assert/strict';
import {createContactChoreographyHost} from './contact-choreography-host.mjs';
test('contact host retains accepted recent rows, expires them, and resets run cursor',()=>{
 const h=createContactChoreographyHost(true),row={id:1,born:1},sim={enemyContactReceiptWindow:c=>({latestId:1,gap:false,receipts:c===0?[row]:[]})};
 assert.deepEqual(h.read(sim,1),[row]);assert.deepEqual(h.read(sim,1.1),[row]);assert.deepEqual(h.read(sim,1.25),[]);h.reset();assert.deepEqual(h.read(sim,1),[row]);
});
test('gaps clear retained contacts and never replay stale events',()=>{
 const h=createContactChoreographyHost(true);let cursor;
 const sim={enemyContactReceiptWindow:c=>{cursor=c;return {latestId:1,gap:false,receipts:[{id:1,born:1}]};}};
 h.read(sim,1);sim.enemyContactReceiptWindow=c=>({latestId:200,gap:true,receipts:[{id:199,born:1}]});
 assert.deepEqual(h.read(sim,1.1),[]);sim.enemyContactReceiptWindow=c=>{cursor=c;return {latestId:201,gap:false,receipts:[{id:201,born:1.1}]};};
 assert.deepEqual(h.read(sim,1.1),[{id:201,born:1.1}]);assert.equal(cursor,200);
 assert.deepEqual(createContactChoreographyHost(false).read({enemyContactReceiptWindow(){throw Error('disabled');}},1),[]);
});
