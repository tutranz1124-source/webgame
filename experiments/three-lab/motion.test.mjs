import test from 'node:test';
import assert from 'node:assert/strict';
import {gaitSample,enemyAct} from './motion.mjs';
const rules={charger:{windup:.9,recovery:1.05,hitRadius:26},shooter:{windup:.85,recovery:1.4,hitRadius:18,shotSpeed:190,shotLife:1.6},elite:{windup:1.3,recovery:1.8,radius:84},spawn:.45};
test('distance-driven gait is stable between simulation steps',()=>{const a=gaitSample(null,0,0,0,'player'),b=gaitSample(a,3,0,.02,'player'),c=gaitSample(b,3,0,.02,'player');assert.equal(b.phase,c.phase);assert.equal(c.moving,true);assert.equal(b.swing,c.swing);assert.equal(gaitSample(c,3,0,.04,'player').moving,false);});
test('reduced effects and restart are neutral',()=>{const a=gaitSample(null,0,0,2,'biter');assert.equal(gaitSample(a,4,0,3,'biter',true).swing,0);assert.equal(gaitSample(a,4,0,0,'biter').phase,0);});
test('charger warning retains locked world heading and exact reach',()=>{const a=enemyAct({x:20,y:20,charger:{phase:'windup',remaining:.45,dx:1,dy:0,distance:110}},1,rules,1800);assert.equal(a.heading,Math.PI/2);assert.equal(a.warning.length,110);assert.equal(a.warning.radius,26);assert.equal(a.wind,.5);});
test('shooter warning is clipped at world boundary',()=>{const a=enemyAct({x:1790,y:50,shooter:{phase:'windup',remaining:.425,dx:1,dy:0}},1,rules,1800);assert.equal(a.warning.length,10);assert.equal(a.warning.radius,18);});
test('elite and spawn circles are distinct and recovery has no warning',()=>{const e={x:20,y:20,elite:{phase:'windup',remaining:.65}};assert.equal(enemyAct(e,1,rules,1800).warning.radius,84);assert.equal(enemyAct({...e,emergesAt:1.2},1,rules,1800).warning.kind,'spawn');assert.equal(enemyAct({...e,elite:{phase:'recovery',remaining:.9}},1,rules,1800).warning,null);});
test('all ordinary states finite; no mutation',()=>{const e=Object.freeze({x:1,y:2});const a=enemyAct(e,0,rules,1800);assert.equal(a.kind,'enemy');assert.equal(a.heading,null);assert.equal(a.wind,0);});

test('boss recovery normalizes against its locked attack duration',()=>{
 for(const duration of [1.8,1.35,.9]){
  const e={x:20,y:20,elite:{phase:'recovery',remaining:duration},boss:{recoveryDuration:duration}};
  const start=enemyAct(e,1,rules,900);
  assert.equal(start.kind,'reject');assert.equal(start.recovery,1);assert.equal(start.warning,null);
  assert.equal(enemyAct({...e,elite:{...e.elite,remaining:duration/2}},1,rules,900).recovery,.5);
  assert.equal(enemyAct({...e,elite:{...e.elite,remaining:0}},1,rules,900).recovery,0);
 }
});
test('ordinary elite and invalid boss duration use elite recovery',()=>{
 const e={x:20,y:20,elite:{phase:'recovery',remaining:.9}};
 assert.equal(enemyAct(e,1,rules,900).recovery,.5);
 for(const recoveryDuration of [0,-1,NaN,Infinity,undefined]){
  assert.equal(enemyAct({...e,boss:{recoveryDuration}},1,rules,900).recovery,.5);
 }
});
test('boss windup retains original elite circle and ignores recovery duration',()=>{
 const e=Object.freeze({x:20,y:20,elite:Object.freeze({phase:'windup',remaining:.65}),boss:Object.freeze({recoveryDuration:.9})});
 const a=enemyAct(e,1,rules,900);
 assert.equal(a.wind,.5);assert.equal(a.recovery,0);assert.equal(a.warning.radius,84);
 assert.equal(a.warning.kind,'circle');assert.equal(a.heading,null);
});
test('boss duration cannot affect charger or shooter',()=>{
 for(const [key,duration] of [['charger',1.05],['shooter',1.4]]){
  const e={x:20,y:20,[key]:{phase:'recovery',remaining:duration/2,dx:1,dy:0},boss:{recoveryDuration:.9}};
  assert.equal(enemyAct(e,1,rules,900).recovery,.5);
 }
});

test('reactor warning uses exact locked world-space center, radius and progress',()=>{
 const e={id:7,x:20,y:20,elite:{phase:'windup',remaining:.65},boss:{reactorTarget:{x:100,y:200}}};
 const w=Object.freeze({id:7,kind:'reactor',x:100,y:200,radius:62,progress:.4});
 const p=enemyAct(e,1,rules,900,w);
 assert.deepEqual(p.warning,{kind:'circle',attackKind:'reactor',x:100,z:200,radius:62,progress:.4});
 assert.equal(enemyAct(e,1,rules,900,null).warning,null);
 assert.equal(enemyAct(e,1,rules,900,{...w,id:8}).warning,null);
 assert.equal(enemyAct(e,1,rules,900,{...w,x:NaN}).warning,null);
 assert.equal(enemyAct(e,1,rules,900,{...w,kind:'slam'}).warning,null);
 assert.equal(enemyAct({...e,elite:{phase:'recovery',remaining:.9}},1,rules,900,w).warning,null);
});
test('slam snapshot works without altering ordinary elite warning',()=>{
 const e={id:7,x:20,y:20,elite:{phase:'windup',remaining:.65},boss:{}};
 const w={id:7,kind:'slam',x:20,y:20,radius:84,progress:.5};
 assert.equal(enemyAct(e,1,rules,900,w).warning.attackKind,'slam');
 assert.equal(enemyAct({...e,boss:undefined},1,rules,900,w).warning.attackKind,undefined);
});
