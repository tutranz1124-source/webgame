import test from 'node:test';
import assert from 'node:assert/strict';
import {duelCameraEnabled,duelDiagnosticsEnabled,duelCameraTarget,combatCameraOffset} from './duel-camera.mjs';
test('duel view is explicit unsaved practice with full hero danger framing',()=>{
 const p=new URLSearchParams('practice=1&combatStage=duel'),g={piston:true,heroFraming:true,heroDanger:true};
 assert.equal(duelCameraEnabled(p,g),true);
 for(const k of Object.keys(g))assert.equal(duelCameraEnabled(p,{...g,[k]:false}),false);
 p.set('benchmark','1');assert.equal(duelCameraEnabled(p,g),false);
 p.delete('benchmark');p.delete('practice');assert.equal(duelCameraEnabled(p,g),false);
});
test('close duel framing retains danger, crowd and boss safety envelope',()=>{
 const t={mode:'hero',distance:.43,fov:45,targetY:24};
 assert.equal(duelCameraTarget(t,{nearby:1},1280,800).distance,.38);
 assert.equal(duelCameraTarget({...t,distance:.61},{nearby:1},390,844).distance,.52);
 for(const threat of [{danger:true},{boss:true},{nearby:16}])assert.equal(duelCameraTarget(t,threat,1280,800),t);
 assert.equal(duelCameraTarget(t,{nearby:1},0,800),t);
 assert.deepEqual(combatCameraOffset(1),[0,410,385]);assert.deepEqual(combatCameraOffset(1,true),[430,285,225]);
 assert.throws(()=>combatCameraOffset(0),RangeError);
});

test('exact duel capture must be explicitly enabled and never opens a disabled duel',()=>{
 const p=new URLSearchParams('practice=1&combatStage=duel');
 assert.equal(duelDiagnosticsEnabled(p,true),false);
 for(const value of ['0','true','']){p.set('duelEvidence',value);assert.equal(duelDiagnosticsEnabled(p,true),false);}
 p.set('duelEvidence','1');assert.equal(duelDiagnosticsEnabled(p,true),true);
 for(const gate of [false,undefined,null,1])assert.equal(duelDiagnosticsEnabled(p,gate),false);
});
