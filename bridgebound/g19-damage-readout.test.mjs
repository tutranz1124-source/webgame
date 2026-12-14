import test from 'node:test';
import assert from 'node:assert/strict';
import {createDamageReadout,DAMAGE_READOUT_CAP,DAMAGE_READOUT_TICKS} from './g19-damage-readout.mjs';
const state=(tick,status='running',runId='a')=>({runId,tick,status});
const contact=(tick,eventId,overrides={})=>({runId:'a',tick,eventId,kind:'contact',result:'hit',sourceId:0,targetId:1,hpDamage:7,targetPosition:{x:12,y:-3},...overrides});
test('numbers come only from actual player damage receipts; replay does not duplicate',()=>{
 const m=createDamageReadout();m.reset(state(0));
 const events=[contact(1,1),contact(1,2,{hpDamage:0}),contact(1,3,{sourceId:4,targetId:5}),contact(1,4,{sourceId:2,targetId:0,hpDamage:3}),contact(1,5,{kind:'attackStarted'}),contact(1,6,{result:'fatal',hpDamage:9})];
 m.consume(state(1),events);m.consume(state(1),events);
 const v=m.read();assert.deepEqual(v.rows.map(r=>[r.amount,r.incoming,r.fatal]),[[7,false,false],[3,true,false],[9,false,true]]);assert.equal(v.danger,1);
 for(let tick=2;tick<=1+DAMAGE_READOUT_TICKS;tick++)m.consume(state(tick),[]);
 assert.deepEqual(m.read(),{rows:[],danger:0});
});
test('bounded rows, strict prevalidation, detached read, terminal and retry reset',()=>{
 const m=createDamageReadout();m.reset(state(0));
 assert.throws(()=>m.consume(state(1),[contact(1,2)]),/receipt gap/);
 const events=Array.from({length:20},(_,i)=>contact(1,i+1));
 m.consume(state(1),events);assert.equal(m.read().rows.length,DAMAGE_READOUT_CAP);assert.equal(m.read().rows[0].eventId,9);
 m.read().rows[0].amount=123;assert.equal(m.read().rows[0].amount,7);
 assert.throws(()=>m.consume(state(3),[]),/tick gap/);
 m.consume(state(2,'defeat'),[]);assert.equal(m.read().rows.length,0);
 m.reset(state(0,'running','b'));assert.deepEqual(m.read(),{rows:[],danger:0});
 assert.throws(()=>m.consume(state(1),[]),/run mismatch/);
});
test('malformed anchor cannot generate a projected number; incoming damage still has a danger cue',()=>{
 const m=createDamageReadout();m.reset(state(0));m.consume(state(1),[contact(1,1,{sourceId:2,targetId:0,targetPosition:null})]);
 assert.equal(m.read().rows.length,0);assert.equal(m.read().danger,1);
});
