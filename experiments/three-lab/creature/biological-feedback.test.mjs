import test from 'node:test';
import assert from 'node:assert/strict';
import {ecosystemVisualKind,visualRigKind,visualBulk,muscleRadiusScale,localDirection,eyeLook,directionalMark,roleAccentScale,ROLE_KEYS} from './biological-feedback.mjs';
import {anatomyProfile} from '../anatomy.mjs';
import {faceLayout} from './species-face.mjs';
test('finite pool identities use authoritative role and prioritize actual bosses',()=>{
 assert.equal(ecosystemVisualKind({boss:{},elite:{},variant:'toxic'}),'professor');
 assert.equal(ecosystemVisualKind({variant:'constructor'}),'enemy');
 for(const role of ROLE_KEYS){assert.equal(ecosystemVisualKind({variant:role}),role);assert.notEqual(anatomyProfile(role),anatomyProfile('enemy'));assert.ok(faceLayout(role).eyes.length>0);assert.ok(visualBulk(role)>0);}
 assert.equal(visualRigKind('armored'),'reject');
});
test('bounded muscle response and toxin windup respect reduced motion',()=>{
 assert.equal(muscleRadiusScale(1,5,true),1);assert.ok(muscleRadiusScale(1,5)<=1.121);
 assert.equal(muscleRadiusScale(NaN,NaN),1);assert.equal(roleAccentScale('toxic',{phase:'windup',wind:1}),1.18);
 assert.equal(roleAccentScale('support',{phase:'windup',wind:1}),1);assert.equal(roleAccentScale('toxic',{phase:'windup',wind:1},true),1);
});
test('eye tracking is front constrained and neutral without valid target',()=>{
 assert.deepEqual(localDirection(0,1,0),[0,0,1]);assert.equal(localDirection(0,0,0),null);
 assert.deepEqual(eyeLook(null,4),[0,0,3]);assert.deepEqual(eyeLook([1,0,-1],4),[0,0,3]);
 const p=eyeLook([.6,0,.8],4);assert.ok(p[0]>0&&p[0]<.88);assert.ok(Math.abs(Math.hypot(...p)-3)<1e-9);
 assert.deepEqual(eyeLook([1,0,1],4,true),[0,0,3]);
});
test('directional feedback uses source-facing impact vector, expires, never fabricates hits',()=>{
 const e={dx:1,dy:0,born:1,amount:25,dead:false};const mark=directionalMark(e,1,0);
 assert.ok(mark.direction[0]<0);assert.ok(mark.scale[0]>directionalMark(e,1.1,0).scale[0]);
 assert.equal(directionalMark(e,1.33,0),null);assert.equal(directionalMark(e,.9,0),null);
 assert.equal(directionalMark({...e,dead:true},1,0),null);assert.equal(directionalMark(e,1,0,true),null);assert.equal(directionalMark(null,1,0),null);
});
