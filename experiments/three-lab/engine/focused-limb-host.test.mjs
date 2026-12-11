import test from 'node:test';
import assert from 'node:assert/strict';
import {focusedLimbEnabled,focusedLimbFrame} from './focused-limb-host.mjs';
test('focused limb gate isolates profiled bridge and excludes rigid/body replacement',()=>{
 const p=new URLSearchParams('focusedLimbs=1'),g={bridge:true,profile:true};
 assert.equal(focusedLimbEnabled(p,g),true);
 for(const patch of [{bridge:false},{profile:false},{rigid:true},{detail:true},{marks:true}])assert.equal(focusedLimbEnabled(p,{...g,...patch}),false);
 assert.equal(focusedLimbEnabled(new URLSearchParams('focusedLimbs=1&focusedEnemies=1'),g),false);
 assert.equal(focusedLimbEnabled(new URLSearchParams(),g),false);
});
test('frame evidence describes actual visible nodes and critical restoration',()=>{
 const mesh=visible=>({visible}),limbs=Array.from({length:6},()=>({mesh:mesh(false)})),replacement={name:'focused-enemy-limbs',visible:true};
 const actor={root:{children:[replacement]},body:mesh(true),core:mesh(true),arms:[[0,0,0,mesh(true)],[0,0,0,mesh(true)]],shadow:mesh(true),limbRig:{legs:limbs.slice(0,4),arms:limbs.slice(4)}};
 const a=focusedLimbFrame(actor,{mode:'articulated',triangles:144},false);assert.equal(a.visibleLimbs,0);assert.equal(a.replacementVisible,true);assert.equal(a.handsVisible,true);
 limbs.forEach(l=>l.mesh.visible=true);replacement.visible=false;const c=focusedLimbFrame(actor,{mode:'legacy'},true);assert.equal(c.visibleLimbs,6);assert.equal(c.replacementVisible,false);assert.equal(c.critical,true);
});
