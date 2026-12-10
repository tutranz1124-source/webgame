import test from 'node:test';
import assert from 'node:assert/strict';
import {Progression} from '../src/core/progression.ts';
import {DEFAULT_AUTO_UPGRADE,validPolicy,upgradeScore,chooseAutoXp} from '../src/core/auto-upgrade.ts';
test('slobber strategy targets rank-three inputs without automatic fusion',()=>{const p=new Progression(true,true),ctx={progression:p,hp:p.maxHp,nearbyEnemies:0},policy={...DEFAULT_AUTO_UPGRADE,xp:true,style:'slobber-prep'};assert.equal(validPolicy(policy),true);assert.ok(upgradeScore('slappy',ctx,'slobber-prep')>upgradeScore('slappy',ctx,'balanced'));p.slappy=3;assert.equal(upgradeScore('slappy',ctx,'slobber-prep'),upgradeScore('slappy',ctx,'balanced'));assert.equal(chooseAutoXp({id:1,level:2,choices:[{id:'fusion',name:'Fusion',description:'Confirm'},{id:'spit',name:'Spit',description:'Upgrade'}]},ctx,policy),null);});
