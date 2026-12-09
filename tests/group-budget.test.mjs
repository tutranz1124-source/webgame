import test from 'node:test';
import assert from 'node:assert/strict';
import {compactRig} from '../src/render/group-budget.ts';
const base={x:0,y:0,w:70,h:70,rotation:0};
test('normal layered rig fits smaller buffer',()=>{assert.ok(compactRig([base,{...base,x:-15,y:20,rotation:.5}]));});
test('large rotated, mirrored or low parts fall back',()=>{for(const p of [{...base,x:85},{...base,x:-85},{...base,w:145,h:145,rotation:Math.PI/4,x:9},{...base,y:85},{...base,y:-110},{...base,rotation:NaN}])assert.equal(compactRig([p]),false);});
test('compact rectangle reserves four units of safe margin',()=>{assert.ok(compactRig([{...base,x:73,y:-77}]));assert.equal(compactRig([{...base,x:73.01}]),false);});
