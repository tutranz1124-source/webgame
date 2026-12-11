import test from 'node:test';
import assert from 'node:assert/strict';
import {focusedEnemyReviewEnabled,focusedEnemyRoots,focusedEnemyCritical} from './focused-enemy-host.mjs';
test('focused enemy review is explicit bridge-only and fails closed for incompatible hosts',()=>{
 const p=new URLSearchParams('focusedEnemies=1'),base={bridge:true};
 assert.equal(focusedEnemyReviewEnabled(p,base),true);
 for(const patch of [{bridge:false},{rigid:true},{detail:true},{marks:true}])assert.equal(focusedEnemyReviewEnabled(p,{...base,...patch}),false);
 assert.equal(focusedEnemyReviewEnabled(new URLSearchParams(),base),false);
});
test('legacy allowlist covers body and every root leg, never shadow or unknown child',()=>{
 const root={children:[]},node=()=>{const n={parent:root};root.children.push(n);return n;};
 const body=node(),shadow=node(),rod=node(),organic=node();
 const actor={root,body,shadow,legs:[[rod]],limbRig:{legs:[{mesh:organic}]}};
 assert.deepEqual(focusedEnemyRoots(actor),[body,rod,organic]);
 const unknown=node();assert.equal(focusedEnemyRoots(actor),null);root.children.pop();
 organic.parent={};assert.equal(focusedEnemyRoots(actor),null);organic.parent=root;
 actor.legs[0].push(shadow);assert.equal(focusedEnemyRoots(actor),null);
});
test('all special or ambiguous states preserve the full legacy rig',()=>{
 const enemy={hp:10},act={phase:'approach'};
 assert.equal(focusedEnemyCritical(enemy,act,null,false),false);
 for(const key of ['boss','elite','charger','shooter','variant','tactical','exploder','splitter'])assert.equal(focusedEnemyCritical({...enemy,[key]:true},act,null,false),true);
 for(const patch of [{phase:'windup'},{phase:'charge'},{phase:'recovery'},{emerging:true},{warning:{}},{attackSnapshot:{}}])assert.equal(focusedEnemyCritical(enemy,{...act,...patch},null,false),true);
 assert.equal(focusedEnemyCritical(enemy,act,{},false),true);assert.equal(focusedEnemyCritical(enemy,act,null,true),true);assert.equal(focusedEnemyCritical({hp:0},act,null,false),true);
});
