import test from 'node:test';
import assert from 'node:assert/strict';
import {bridgePracticeEnabled,bridgeCoreOptions,createBridgeHost,bridgeObservation,bridgeAutoMode,bridgeOpeningOptions,bridgeSizeOptions,bridgeDeckLabel} from './bridge-practice-host.mjs';
test('bridge is opt-in unsaved duel mode without injected fixtures',()=>{
 const p=new URLSearchParams('battlefield=bridge'),g={duel:true,practice:true,deck:true};
 assert.equal(bridgePracticeEnabled(p,g),true);for(const k of Object.keys(g))assert.equal(bridgePracticeEnabled(p,{...g,[k]:false}),false);
 for(const k of ['benchmark','pistonFixture','spineFixture']){p.set(k,'1');assert.equal(bridgePracticeEnabled(p,g),false);p.delete(k);}
 assert.deepEqual(bridgeCoreOptions(true,'piston-fist'),{battlefield:'bridge',cosmeticOnlyGold:true});assert.deepEqual(bridgeCoreOptions(true,'returning-spine'),bridgeCoreOptions(true,'piston-fist'));assert.deepEqual(bridgeCoreOptions(true,'base'),{});assert.deepEqual(bridgeCoreOptions(false,'piston-fist'),{});
});
test('deck matches actual bounds, retains original visibility and disposes once',()=>{
 const b=Object.freeze({minX:300,maxX:900,minZ:510,maxZ:690}),legacy=[{visible:true},{visible:false},{visible:true}];let made=0,disposed=0;
 const host=createBridgeHost({legacy,factory:bounds=>{made++;return {group:{},layout:{bounds:{...bounds},instanceCount:21},drawBudget:3,dispose(){disposed++;}};}});
 const sim={battlefield:'bridge',battleBounds:b};assert.deepEqual(host.sync(sim).bounds,b);assert.deepEqual(legacy.map(n=>n.visible),[false,false,false]);host.sync(sim);assert.equal(made,1);assert.equal(host.sync({battlefield:'arena'}).mode,'arena');assert.deepEqual(legacy.map(n=>n.visible),[true,false,true]);assert.equal(disposed,1);host.dispose();assert.equal(disposed,1);
 const bad=createBridgeHost({legacy,factory:()=>({group:{},layout:{bounds:{...b,maxX:901}},dispose(){disposed++;}})});assert.throws(()=>bad.sync(sim),/mismatch/);assert.deepEqual(legacy.map(n=>n.visible),[true,false,true]);
});
test('observation reports out-of-bounds entities without hiding or moving them',()=>{
 const s={battleBounds:{minX:300,maxX:900,minZ:510,maxZ:690},elapsed:1,position:{x:600,y:600},enemies:[{x:901,y:600,hp:1},{x:100,y:100,hp:0}],pickups:[{x:700,y:600}],goldDrops:[],shots:[],hostileShots:[],kills:0,runStats:{xpCollected:0}};
 const v=bridgeObservation(s);assert.equal(v.playerInside,true);assert.equal(v.counts.enemies,1);assert.equal(v.outside.enemies,1);assert.equal(v.outside.pickups,0);assert.equal(s.enemies[0].x,901);
});

test('anchored steering is explicit and falls back on every non-bridge run',()=>{
 const p=new URLSearchParams('bridgeAuto=anchored');assert.equal(bridgeAutoMode(p,true,{battlefield:'bridge'}),'anchored');
 for(const sim of [null,{}, {battlefield:'arena'}])assert.equal(bridgeAutoMode(p,true,sim),'standard');
 assert.equal(bridgeAutoMode(p,false,{battlefield:'bridge'}),'standard');
 for(const value of ['standard','1','', 'unknown']){p.set('bridgeAuto',value);assert.equal(bridgeAutoMode(p,true,{battlefield:'bridge'}),'standard');}
});

test('opening cadence is opt-in on cosmetic-only bridge starter practice',()=>{
 const p=new URLSearchParams('bridgeOpening=paced');
 const expected={encounterWaves:true,bridgeOpeningPacing:true};
 for(const preset of ['piston-fist','returning-spine'])assert.deepEqual(bridgeOpeningOptions(p,true,preset,true),expected);
 for(const preset of ['base','all','boss',null])assert.deepEqual(bridgeOpeningOptions(p,true,preset,true),{});
 assert.deepEqual(bridgeOpeningOptions(p,false,'piston-fist',true),{});
 assert.deepEqual(bridgeOpeningOptions(p,true,'piston-fist',false),{});
 for(const value of ['1','standard','','unknown']){p.set('bridgeOpening',value);assert.deepEqual(bridgeOpeningOptions(p,true,'piston-fist',true),{});}
});

test('compact geometry is explicit and requires approved paced cosmetic-only bridge',()=>{
 const p=new URLSearchParams('bridgeSize=compact&bridgeOpening=paced');
 for(const preset of ['piston-fist','returning-spine'])assert.deepEqual(bridgeSizeOptions(p,true,preset,true),{bridgeSize:'compact'});
 assert.deepEqual(bridgeSizeOptions(p,true,'base',true),{});assert.deepEqual(bridgeSizeOptions(p,false,'piston-fist',true),{});assert.deepEqual(bridgeSizeOptions(p,true,'piston-fist',false),{});
 p.delete('bridgeOpening');assert.deepEqual(bridgeSizeOptions(p,true,'piston-fist',true),{});p.set('bridgeOpening','paced');p.set('bridgeSize','wide');assert.deepEqual(bridgeSizeOptions(p,true,'piston-fist',true),{});
 assert.equal(bridgeDeckLabel({minX:420,maxX:780,minZ:530,maxZ:670}),'Containment bridge · 360 × 140');
});
test('switching exact deck rectangles disposes the old deck and restores original visibility',()=>{
 const wide={minX:300,maxX:900,minZ:510,maxZ:690},compact={minX:420,maxX:780,minZ:530,maxZ:670},legacy=[{visible:true},{visible:false}],disposed=[];
 const host=createBridgeHost({legacy,factory:bounds=>({group:{},layout:{bounds:{...bounds},instanceCount:21},drawBudget:3,dispose(){disposed.push(bounds);}})});
 assert.deepEqual(host.sync({battlefield:'bridge',battleBounds:wide}).bounds,wide);assert.deepEqual(host.sync({battlefield:'bridge',battleBounds:compact}).bounds,compact);assert.deepEqual(disposed,[wide]);assert.deepEqual(legacy.map(n=>n.visible),[false,false]);
 host.sync({battlefield:'arena'});assert.deepEqual(disposed,[wide,compact]);assert.deepEqual(legacy.map(n=>n.visible),[true,false]);
});
