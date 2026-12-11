import test from 'node:test';
import assert from 'node:assert/strict';
import {HUMANOID_JOINTS,humanoidLimbAnchors} from '../creature/hero-humanoid-study.mjs';
import {sampleHumanoidPosture} from '../creature/animation/humanoid-posture.mjs';
import {reviewHumanoidJointContract} from './humanoid-joint-contract.mjs';
const anchors=[humanoidLimbAnchors(1),humanoidLimbAnchors(-1)];
test('upright art and animation agree on transformed sockets and exactly-once ankle lift',()=>{
 let count=0;
 for(const pitch of [-.3,0,.3])for(const roll of [-.25,0,.25])for(const scale of [[1,1,1],[.8,1.2,1.1]])for(const bodyOffset of [[0,0],[2,-3]]){
  const hipDeltas=[[1,-2,3],[-2,1,-1]],shoulderDeltas=[[2,1,-1],[-1,3,2]];
  const posture=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body:{y:3,pitch,roll,scale},hipDeltas,shoulderDeltas});
  const result=reviewHumanoidJointContract(posture,{hipDeltas,shoulderDeltas,bodyOffset});
  assert.equal(result.coordinatesAgree,true);assert.deepEqual(result.ankleTargets,[[8,2.4,2.5],[-8,2.4,2.5]]);
  assert.equal(result.neutralArmGeometryAgrees,true);assert.equal(result.neutralArmError,0);assert.equal(result.armLengthsAgree,false);assert.ok(result.armLengthDelta.upper>0&&result.armLengthDelta.forearm>0);count++;
 }
 assert.equal(count,36);
});
test('bridge reports a mismatched foot convention or socket instead of silently accepting it',()=>{
 const p=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
 const wrongFoot=reviewHumanoidJointContract({...p,profile:{...p.profile,footHeight:4.8}});
 assert.equal(wrongFoot.coordinatesAgree,false);assert.equal(wrongFoot.ankleError,2.4);
 const wrongSocket=reviewHumanoidJointContract({...p,hips:p.hips.map(v=>[v[0]+1,v[1],v[2]])});
 assert.equal(wrongSocket.coordinatesAgree,false);assert.equal(wrongSocket.maxSocketError,1);
});

test('provisional arm profile must not silently override the exact neutral geometry',()=>{
 const p=sampleHumanoidPosture({joints:HUMANOID_JOINTS,anchors,body:{y:0,pitch:0,roll:0,scale:[1,1,1]}});
 const exact=reviewHumanoidJointContract(p);
 assert.equal(exact.neutralArmGeometryAgrees,true);
 assert.deepEqual(exact.neutralArmLengths,[exact.animationArmLengths,exact.animationArmLengths]);
 assert.deepEqual(exact.provisionalArmLengths,{upper:13,forearm:13});
 const provisional=reviewHumanoidJointContract({...p,profile:{...p.profile,upperArm:13,forearm:13}});
 assert.equal(provisional.armLengthsAgree,true);
 assert.equal(provisional.neutralArmGeometryAgrees,false);
 assert.ok(provisional.neutralArmError>1);
 assert.equal(provisional.coordinatesAgree,true);
});
