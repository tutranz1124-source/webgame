import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraFraming,sampleCamera,heroReviewConfig} from './camera-framing.mjs';
test('tactical mode retains legacy camera; portrait widens view',()=>{
 assert.deepEqual(cameraFraming(390,844,'tactical'),{mode:'tactical',distance:1,fov:43,targetY:0});
 const a=cameraFraming(1280,720),b=cameraFraming(390,844);
 assert.ok(a.distance<b.distance&&a.distance<1&&b.distance<=1);assert.ok(b.fov>a.fov&&b.fov<=55);
 assert.equal(cameraFraming(0,NaN,'bad').mode,'adaptive');
});
test('close mode is bounded and reduced motion snaps framing',()=>{
 const a=cameraFraming(1000,600,'close'),b=cameraFraming(400,900,'close');
 assert.ok(a.distance>=.68&&b.distance<=.81);const m=sampleCamera(a,b,.016);
 assert.ok(m.distance>a.distance&&m.distance<b.distance);assert.deepEqual(sampleCamera(a,b,.016,true),b);
 assert.deepEqual(sampleCamera(a,cameraFraming(400,900,'tactical'),0),cameraFraming(400,900,'tactical'));
});

test('hero framing prioritizes player in landscape and preserves portrait horizontal context',()=>{
 const hero=cameraFraming(1280,800,'hero'),portrait=cameraFraming(390,844,'hero'),close=cameraFraming(1280,800,'close');
 assert.ok(hero.distance<close.distance);assert.equal(hero.targetY,23);assert.equal(hero.fov,43);
 assert.ok(portrait.distance>=.85&&portrait.distance<=.86);assert.ok(portrait.fov>54&&portrait.fov<=55);assert.ok(portrait.targetY>=12&&portrait.targetY<13);
 assert.deepEqual(sampleCamera(hero,portrait,.016,true),portrait);
 const smooth=sampleCamera(hero,portrait,.016);assert.ok(smooth.distance>hero.distance&&smooth.distance<portrait.distance);
});
test('hero and capture freeze require explicit G08 practice and benchmark opt in',()=>{
 const params=entries=>({get:k=>new Map(entries).get(k)??null});
 const flags=[['heroCamera','1'],['freezeCapture','1'],['benchmark','1']];
 assert.deepEqual(heroReviewConfig(params(flags),true),{hero:false,freeze:false});
 assert.deepEqual(heroReviewConfig(params([...flags,['practice','1']]),false),{hero:false,freeze:false});
 assert.deepEqual(heroReviewConfig(params([...flags,['practice','1']]),true),{hero:true,freeze:true});
 assert.deepEqual(heroReviewConfig(params([['practice','1'],['freezeCapture','1']]),true),{hero:false,freeze:false});
});
