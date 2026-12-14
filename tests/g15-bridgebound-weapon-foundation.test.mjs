import test from 'node:test';
import assert from 'node:assert/strict';
import {BRIDGEBOUND_V1,BridgeboundRun} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster,BRIDGEBOUND_WEAPON_SKILLS as skills,weaponSpec,previewWeaponCommitment,previewWeaponTargets,validateWeaponSkillGraph,previewSkillAvailability} from '../src/core/bridgebound-weapon-foundation.ts';
test('six stable unique melee IDs; exact gauntlet contract and no runtime selection change',()=>{
 assert.equal(Object.keys(roster).length,6);assert.equal(new Set(Object.values(roster).map(w=>w.attackId)).size,6);
 assert.deepEqual(roster.warGauntlets,{...BRIDGEBOUND_V1.weapon,maxTargets:1,status:'implemented'});
 assert.equal(new BridgeboundRun('default').snapshot().weaponId,'warGauntlets');
 for(const w of Object.values(roster)){assert.ok(Object.isFrozen(w));assert.ok(w.windup+w.followThrough<w.duration&&w.reach>0&&w.damage>0&&w.maxTargets>=1&&w.maxTargets<=3&&w.arcCos>=-1&&w.arcCos<=1);assert.equal(w.rank,1);}
 for(const x of ['constructor','__proto__','legacySpit',null])assert.throws(()=>weaponSpec(x),RangeError);
});
test('all six commitments lock heading, timing and deterministic bounded target previews',()=>{
 const origin={x:0,y:0},heading={x:2,y:0};
 const actors=[{id:4,position:{x:20,y:0},active:true,hp:10},{id:2,position:{x:20,y:0},active:true,hp:10},{id:3,position:{x:25,y:0},active:true,hp:10},{id:1,position:{x:-20,y:0},active:true,hp:10},{id:5,position:{x:10,y:0},active:false,hp:10},{id:6,position:{x:10,y:0},active:true,hp:0},{id:7,position:{x:100,y:0},active:true,hp:10}];
 for(const w of Object.values(roster)){
  const c=previewWeaponCommitment(w.id,100,origin,heading);
  assert.equal(c.contactTick,100+w.windup);assert.equal(c.endTick,100+w.duration);assert.deepEqual(c.heading,{x:1,y:0});assert.ok(Object.isFrozen(c.heading));
  assert.deepEqual(previewWeaponTargets(c,c.contactTick-1,origin,actors),[]);
  assert.deepEqual(previewWeaponTargets(c,c.contactTick,origin,actors),[2,4,3].slice(0,w.maxTargets));
  assert.deepEqual(previewWeaponTargets(c,c.contactTick,origin,[...actors].reverse(),3),[3,2,4].slice(0,w.maxTargets));
  assert.throws(()=>previewWeaponTargets(c,c.contactTick,origin,[actors[0],actors[0]]),RangeError);
 }
 assert.throws(()=>previewWeaponCommitment('spear',0,origin,{x:0,y:0}),RangeError);
 assert.throws(()=>previewWeaponCommitment('spear',Number.MAX_SAFE_INTEGER,origin,heading),RangeError);
});
test('reach and directional geometry distinguish the draft archetypes',()=>{
 const o={x:0,y:0},targets=[{id:1,position:{x:55,y:0},hp:1,active:true},{id:2,position:{x:20,y:30},hp:1,active:true}];
 const select=id=>{const c=previewWeaponCommitment(id,0,o,{x:1,y:0});return previewWeaponTargets(c,c.contactTick,o,targets);};
 assert.deepEqual(select('spear'),[1]);assert.deepEqual(select('chainWhip'),[2,1]);assert.deepEqual(select('warhammer'),[2]);assert.deepEqual(select('claws'),[]);
});
test('all six skill graphs are valid, namespaced by weapon and fail closed on bad dependencies',()=>{
 for(const id of Object.keys(roster)){validateWeaponSkillGraph(skills[id]);assert.deepEqual(new Set(skills[id].map(n=>n.branch)),new Set(['technique','mastery','element']));
 const p=previewSkillAvailability(id,[],1,1,false);assert.equal(p.filter(n=>n.eligible).length,2);assert.equal(p.filter(n=>n.runtimeImplemented).length,id==='warGauntlets'?4:0);}
 const a=skills.warGauntlets[0];assert.throws(()=>validateWeaponSkillGraph([a,a]),RangeError);assert.throws(()=>validateWeaponSkillGraph([{...a,requires:['missing']}]),RangeError);assert.throws(()=>validateWeaponSkillGraph([{...a,requires:[a.id]}]),RangeError);
 const p=previewSkillAvailability('warGauntlets',['ironGuard'],2,5,true);assert.ok(p.find(n=>n.id==='counterPunch').eligible);assert.ok(p.find(n=>n.id==='resonantImpact').eligible);
 assert.throws(()=>previewSkillAvailability('warGauntlets',['counterPunch'],0,1,false),RangeError);assert.throws(()=>previewSkillAvailability('spear',['ironGuard'],1,1,false),RangeError);
});
