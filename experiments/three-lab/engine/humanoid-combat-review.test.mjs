import test from 'node:test';
import assert from 'node:assert/strict';
import {createHumanoidJointReview} from './humanoid-joint-review.mjs';
const input={x:500,z:500,heading:0,scale:1,time:1,world:1000,body:{y:0,pitch:0,roll:0,scale:[1,1,1]},bodyOffset:[2,-3],legacyHands:[[15,27,4],[-15,27,4]],moving:false,reduced:false,paused:false,attacks:[{id:1,weapon:'slappy',phase:'active'}],visual:{animation:{},attack:{gland:{visible:false},arms:[{end:[-16,15,4],tension:0},{end:[24,21,18],tension:1}]}}};
test('combat wrist review preserves disabled default and maps actual side plus body offset once',()=>{
 const off=createHumanoidJointReview(true),plain=off.sample(input);assert.equal(plain.combat,undefined);
 const host=createHumanoidJointReview(true,true),before=JSON.stringify(input),a=host.sample(input),v=a.combat;
 assert.equal(JSON.stringify(input),before);assert.equal(v.requested,true);assert.equal(v.targetMiss,false);assert.equal(v.targets[1],null);assert.deepEqual(v.accepted,input.attacks);
 assert.ok(Math.abs(v.bodyArms[1].end[0]+2-a.arms[0].end[0])<1e-8);
 assert.ok(Math.abs(v.bodyArms[1].end[2]-3-a.arms[0].end[2])<1e-8);
 assert.equal(host.snapshot().combat.acceptedMappedFrames,1);host.reset();assert.equal(host.snapshot().combat.acceptedMappedFrames,0);
});
test('dominant-hand attachment and reduced/terminal states never request remapped targets',()=>{
 const h=createHumanoidJointReview(true,true);
 const visual={...input.visual,attack:{...input.visual.attack,gland:{visible:true,attachment:'dominant-hand'}}};
 const blocked=h.sample({...input,visual});assert.equal(blocked.combat.attachmentBlocked,true);assert.deepEqual(blocked.combat.targets,[null,null]);
 for(const gates of [{reduced:true},{terminal:true}])assert.deepEqual(h.sample({...input,...gates}).combat.targets,[null,null]);
 assert.equal(h.snapshot().combat.attachmentBlockedFrames,1);assert.equal(h.snapshot().combat.acceptedMappedFrames,0);
});
