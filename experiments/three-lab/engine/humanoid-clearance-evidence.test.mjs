import test from 'node:test';
import assert from 'node:assert/strict';
import {scorePosedClearance,summarizeClearance} from './humanoid-clearance-evidence.mjs';
const arm=x=>({root:[x,10,0],joint:[x,7,0],end:[x,4,0],target:[x,4,0],clamped:false});
const radius={upper:1,forearm:1,hand:1};
const frame={minimumY:3,penetratingParts:0,posedClearance:{status:'sampled',time:1,paused:false,accepted:[],mutationCoverage:'partial',packet:{arms:[arm(5),arm(-5)],radii:[radius,radius],organs:[{id:'torso',center:[0,7,0],radius:1}],floor:0}}};
test('actual B13 evaluator distinguishes clear and blocked packets; no socket exemption',()=>{
 const clear=scorePosedClearance(frame);assert.equal(clear.status,'proxy-clear');assert.equal(clear.checks,21);assert.equal(clear.meshFloorMin,3);assert.equal(clear.coverage,'partial');
 const blocked=structuredClone(frame);blocked.posedClearance.packet.organs[0].center=[5,7,0];
 const hit=scorePosedClearance(blocked);assert.equal(hit.status,'proxy-blocked');assert.equal(hit.minGap,-2);assert.ok(hit.unexpected.every(r=>r.b==='torso'&&r.a.startsWith('right:')));
 blocked.posedClearance.packet.organs[0].intentionalContacts=['right:upper'];assert.throws(()=>scorePosedClearance(blocked),/Unreviewed socket/);
 assert.equal(scorePosedClearance({posedClearance:{status:'unavailable',reason:'attachment'}}).reason,'attachment');
});
test('aggregate keeps missing samples separate and retains worst pair',()=>{
 const blocked=structuredClone(frame);blocked.posedClearance.packet.organs[0].center=[5,7,0];
 const row=scorePosedClearance(blocked),summary=summarizeClearance([row,row,scorePosedClearance(frame),scorePosedClearance(null)]);
 assert.equal(summary.samples,4);assert.equal(summary.scored,3);assert.equal(summary.blocked,2);assert.equal(summary.unavailable['missing-packet'],1);assert.equal(summary.minGap,-2);assert.ok(summary.pairs.every(p=>p.samples===2));
 assert.equal(summarizeClearance([]).minGap,null);
});
