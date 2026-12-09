import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyPersonality,enemyArmOffsets} from './enemy-personality.mjs';
function verify(enemyPersonality,enemyArmOffsets,check){
 const neutral=enemyPersonality('player'),kinds=['enemy','biter','intern','reject'];
 const moving={moving:true,swing:.8,lift:4},wind={phase:'windup',wind:1},rec={phase:'recovery',recovery:1},dash={phase:'charge'};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const kind of kinds){
  check(kind+' idle neutral',same(enemyPersonality(kind),neutral));
  check(kind+' moving pose',!same(enemyPersonality(kind,{},moving),neutral));
  check(kind+' reduced neutral',same(enemyPersonality(kind,wind,moving,true),neutral));
  check(kind+' emerging neutral',same(enemyPersonality(kind,{...wind,emerging:true},moving),neutral));
 }
 check('biter crouches',enemyPersonality('biter',wind).bodyY<0);
 check('biter dash extends forward',enemyPersonality('biter',dash).armForward>0&&enemyPersonality('biter',dash).pitch>0);
 check('intern braces inward',enemyPersonality('intern',wind).armSpread<0&&enemyPersonality('intern',wind).armLift>0);
 check('intern recoils',enemyPersonality('intern',rec).armForward<0);
 check('reject opens wide',enemyPersonality('reject',wind).armSpread>enemyPersonality('biter',wind).armSpread);
 check('reject recovery heavy',enemyPersonality('reject',rec).bodyY<enemyPersonality('biter',rec).bodyY);
 check('reject ignores invalid charge phase',same(enemyPersonality('reject',dash),neutral));
 check('ordinary enemy does not invent windup',same(enemyPersonality('enemy',wind),neutral));
 check('phase gate rejects stale envelopes',same(enemyPersonality('biter',{phase:'approach',wind:1,recovery:1}),neutral));
 check('zero wind and recovery neutral',kinds.every(k=>same(enemyPersonality(k,{phase:'windup',wind:0}),neutral)&&same(enemyPersonality(k,{phase:'recovery',recovery:0}),neutral)));
 check('wind bounded',same(enemyPersonality('biter',{phase:'windup',wind:99}),enemyPersonality('biter',wind)));
 const values=o=>Object.values(o).flat();
 check('invalid numeric samples finite',kinds.every(k=>values(enemyPersonality(k,{phase:'windup',wind:NaN},{moving:true,swing:Infinity,lift:NaN})).every(Number.isFinite)));
 check('positive shape factors',kinds.every(k=>[wind,rec,dash].every(a=>{const p=enemyPersonality(k,a,moving);return [...p.core,...p.jaw,p.handScale].every(v=>v>0);})));
 const gaitPose=enemyPersonality('enemy',{},moving),l=enemyArmOffsets(gaitPose,-1),r=enemyArmOffsets(gaitPose,1);
 check('opposed arm swing',l.z===-r.z&&l.z!==0);
 const wide=enemyPersonality('reject',wind),left=enemyArmOffsets(wide,-1),right=enemyArmOffsets(wide,1);
 check('symmetric spread',left.x===-right.x&&right.x>0&&left.y===right.y);
 const input=Object.freeze({phase:'windup',wind:.5}),g=Object.freeze(moving);
 check('pure deterministic frozen input',same(enemyPersonality('biter',input,g),enemyPersonality('biter',input,g)));
 check('independent return arrays',enemyPersonality('biter').core!==enemyPersonality('biter').core);
}
verify(enemyPersonality,enemyArmOffsets,(name,ok)=>test(name,()=>assert.ok(ok)));
