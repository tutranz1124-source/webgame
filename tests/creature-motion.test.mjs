import test from 'node:test';
import assert from 'node:assert/strict';
import { enemyFrame, healthRatio, armSwing, bubblePose } from '../src/render/lab-layout.ts';
test('all enemy HP ratios are clamped and exact',()=>{for(const hp of [20,48,36,180]){assert.equal(healthRatio(hp,hp),1);assert.equal(healthRatio(hp/2,hp),.5);assert.equal(healthRatio(-1,hp),0);assert.equal(healthRatio(hp+1,hp),1);}assert.equal(healthRatio(1,0),0);});
test('attack poses remain readable with reduced motion',()=>{for(const key of ['biter','intern','reject'])assert.equal(enemyFrame(key,'windup',0,1,true),key+'Tell');assert.equal(enemyFrame('enemy','approach',0,1,false),'enemyStep');assert.equal(enemyFrame('enemy','approach',0,1,true),'enemy');});
test('arm swing and bubble deformation are bounded',()=>{assert.equal(armSwing(0,0,1,true),1);assert.ok(Math.abs(armSwing(.09,0,1,false)-1)<1e-9);assert.equal(bubblePose(2,1,true),1);assert.ok(bubblePose(2,1,false)>=.915&&bubblePose(2,1,false)<=1.085);});
