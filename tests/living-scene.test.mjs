import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, Foundation, STEP } from '../src/core/feasibility.ts';
import { labProps, playerFrame, actorPose } from '../src/render/lab-layout.ts';
test('expanded arena has original spawn room and accessible new sectors',()=>{const s=new Foundation();assert.equal(WORLD,1800);assert.deepEqual(s.position,{x:600,y:600});s.setPause('start',false);for(let i=0;i<480;i++)s.advance(STEP,{x:1,y:0});assert.ok(s.position.x>1200);assert.ok(s.position.x<=WORLD-12);});
test('all decorative landmarks are inside new world and extra sectors populated',()=>{assert.ok(labProps.every(p=>p.x>=0&&p.x<=WORLD&&p.y>=0&&p.y<=WORLD));assert.ok(labProps.some(p=>p.key==='portal'&&p.x>1200&&p.y>1200));});
test('motion frames and poses are deterministic and reduced motion is neutral',()=>{assert.equal(playerFrame(.1,true,false),'strideA');assert.equal(playerFrame(.26,true,false),'strideB');assert.equal(playerFrame(4.7,false,false),'blink');assert.equal(playerFrame(4.7,true,true),'nib');assert.deepEqual(actorPose(4,8,'charge',true),{sx:1,sy:1,lift:0,tilt:0});assert.notDeepEqual(actorPose(4,8,'charge',false),actorPose(4,8,'windup',false));});
