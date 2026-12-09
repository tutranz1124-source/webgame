import test from 'node:test';
import assert from 'node:assert/strict';
import {weaponPose} from '../weapon-pose.mjs';
import {playerAttackPose} from './player-attack-pose.mjs';
const rules={bubble:{range:300,cap:12,interval:1.7},shock:{interval:1.55},acid:{interval:1.1},wiring:{range:200,visualLife:.18}};
const sim={elapsed:2,position:{x:0,y:0},progression:{acid:3,handshake:3,attackFactor:1},enemies:[{hp:100,x:20,y:0}],bubbles:[],bubbleTimer:1.1,sweep:{born:1.91,angle:0},arc:{born:2}};
test('legal Acid + Handshake pair keeps independent bubble and sweep animation',()=>{const w=weaponPose(sim,{meleeCharge:0},false,rules);assert.ok(w.bubbleRelease>.99);assert.ok(w.slapReach>.99);assert.ok(w.electricRelease>.99);assert.equal(w.spitRelease,0);const p=playerAttackPose(sim.progression,w);assert.equal(p.gut.acid,true);assert.equal(p.antenna.visible,true);assert.equal(p.gland.visible,false);assert.ok(p.arms[1].handRadius>4);});
test('reduced motion preserves both installed organs without attack deformation',()=>{const w=weaponPose(sim,{},true,rules),p=playerAttackPose(sim.progression,w,0,true);assert.equal(w.slapReach,0);assert.equal(w.electricRelease,0);assert.equal(w.bubbleRelease,0);assert.equal(p.gut.visible,true);assert.equal(p.antenna.visible,true);});
test('handshake only flashes electrical release when real arc exists',()=>{const s={...sim,progression:{handshake:3},arc:undefined};const w=weaponPose(s,{},false,rules);assert.equal(w.electricRelease,0);assert.ok(w.slapReach>.99);});
