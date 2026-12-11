import test from 'node:test';
import assert from 'node:assert/strict';
import {meleePostureEnabled,meleePostureInput} from './weapon-posture-host.mjs';
test('explicit melee review requires profiled articulated Piston',()=>{
 const p=new URLSearchParams('meleePosture=1'),g={profile:true,biped:true,arms:true,piston:true};
 assert.equal(meleePostureEnabled(p,g),true);
 for(const k of Object.keys(g))assert.equal(meleePostureEnabled(p,{...g,[k]:false}),false);
 assert.equal(meleePostureEnabled(new URLSearchParams(),g),false);
});
test('melee torso filter retains actual release identity, does not change other attack packets',()=>{
 const a={id:7,weapon:'pistonFist'},b={id:8,weapon:'returningSpine'},packet={heading:1,progression:{pistonFist:1,returningSpine:1},attacks:[a,b]},input={enabled:true,preset:'piston-fist',combat:true,visual:{animation:{heading:2}},starterInput:packet};
 const p=meleePostureInput(input);assert.deepEqual(p.attacks,[a]);assert.equal(p.attacks[0],a);assert.equal(p.progression,packet.progression);assert.equal(p.heading,2);assert.deepEqual(packet.attacks,[a,b]);
 for(const patch of [{enabled:false},{preset:'returning-spine'},{combat:false},{terminal:true},{starterInput:null},{visual:{animation:{},attack:{gland:{visible:true,attachment:'dominant-hand'}}}}])assert.equal(meleePostureInput({...input,...patch}),null);
});
