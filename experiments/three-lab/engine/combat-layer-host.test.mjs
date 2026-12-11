import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleEnemyLayer,resetEnemyLayer,layerReviewEnabled} from './combat-layer-host.mjs';
const base={y:2,pitch:.03,roll:.01,scale:[1,1,1]};
const input={enabled:true,ordinary:true,runId:1,actorId:9,time:1,heading:0,snapshot:{actorId:9,x:0,y:0,vx:0,vy:0,speed:0,sampledAt:1}};
const event={id:3,target:9,born:1,amount:20,dx:1,dy:0,dead:false,kind:'slap'};
test('replace accepted angular reaction once, preserve legacy fallback and scale',()=>{
 const actor={kind:'enemy',visualKind:'enemy'};
 const r=sampleEnemyLayer(actor,{...input,impacts:[event]},base,.12);
 assert.equal(actor.layerEvidence.impactId,3);assert.equal(actor.layerEvidence.angularMode,'replace');assert.equal(actor.layerEvidence.legacyRollApplied,0);
 assert.equal(r.body.roll,base.roll+r.accent.roll);assert.equal(r.body.scale,base.scale);assert.ok(r.accent.roll>0);
 const fallback=sampleEnemyLayer(actor,{...input,impacts:[]},base,.12);assert.equal(actor.layerEvidence.angularMode,'legacy');assert.ok(Math.abs(fallback.body.roll-.13)<1e-12);assert.equal(actor.layerEvidence.legacyRollApplied,.12);assert.deepEqual(actor.layerEvidence.base,[2,.03,.01]);
 assert.deepEqual(base,{y:2,pitch:.03,roll:.01,scale:[1,1,1]});
 resetEnemyLayer(actor);assert.equal(actor.layerState,null);assert.equal(actor.layerEvidence,null);
});
test('gate is explicit and no player or special rig is treated as ordinary clean body',()=>{
 const p=new URLSearchParams('combatLayering=1');assert.equal(layerReviewEnabled(p,true),true);assert.equal(layerReviewEnabled(p,false),false);assert.equal(layerReviewEnabled(new URLSearchParams(),true),false);
 for(const actor of [{kind:'player',visualKind:'enemy'},{kind:'enemy',visualKind:'armored'}])assert.equal(sampleEnemyLayer(actor,input,base,.12),null);
 const actor={kind:'enemy',visualKind:'enemy'};assert.equal(sampleEnemyLayer(actor,{...input,ordinary:false},base,.12),null);assert.equal(sampleEnemyLayer(actor,{...input,actorId:-1},base,.12),null);
 const reduced=sampleEnemyLayer(actor,{...input,reduced:true,impacts:[event]},base,0);assert.deepEqual(reduced.body,base);assert.equal(actor.layerEvidence.impactId,null);
});
