import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureMorphology,morphologyDelta} from './creature/morphology.mjs';
const plan=(p={})=>creatureMorphology(p);

test('zero ranks hide mutation organs; input is not modified',()=>{
  const p=Object.freeze({spit:1,level:8});
  assert.equal(plan().organs.length,0);assert.deepEqual(plan(p).organs.map(o=>o.id),['spit']);
  assert.deepEqual(p,{spit:1,level:8});
});
test('all five weapon ranks change silhouette details with stable organ identities',()=>{
  for(const key of ['spit','slappy','bubble','wiring','shock']) {
    let old=plan({[key]:1});
    for(let r=2;r<=5;r++) {
      const next=plan({[key]:r});
      assert.deepEqual(next.organs.map(o=>o.id),old.organs.map(o=>o.id));
      for(let i=0;i<next.organs.length;i++) {
        const a=old.organs[i],b=next.organs[i];
        assert.ok(b.details.length>a.details.length);assert.ok(b.neckSize>a.neckSize);
        assert.ok(a.details.every(d=>b.details.some(n=>n.id===d.id)));
      }
      const delta=morphologyDelta(old,next);assert.deepEqual(delta.added,[]);assert.deepEqual(delta.removed,[]);assert.deepEqual(delta.changed,next.organs.map(o=>o.id));old=next;
    }
  }
});
test('confirmed fusion snapshot replaces consumed organs and preserves unrelated ones',()=>{
  const a=plan({spit:2,slappy:1,bubble:3,wiring:3}),b=plan({spit:2,slappy:1,shock:1});
  assert.deepEqual(morphologyDelta(a,b),{added:['shock-gut','shock-left','shock-right'],removed:['bubble','wiring-left','wiring-right'],changed:[],bodyChanged:false});
  assert.equal(b.organs.find(o=>o.id==='shock-gut').shape,'resonator');
  assert.throws(()=>plan({bubble:3,shock:1}),RangeError);assert.throws(()=>plan({wiring:3,shock:1}),RangeError);
});
test('passives affect body only, with bounded render parameters',()=>{
  const a=plan({spit:1}),b=plan({spit:1,health:3,speed:3,attack:3});
  assert.deepEqual(a.organs,b.organs);assert.ok(b.body.scale.every(x=>x>1&&x<1.2));assert.ok(b.body.legTaper>.8&&b.body.legTaper<1);
  assert.deepEqual([b.body.skinPlates,b.body.legBands,b.body.nerveRidges],[3,3,3]);assert.equal(morphologyDelta(a,b).bodyChanged,true);
  assert.equal(morphologyDelta(a,plan({spit:1})).bodyChanged,false);
});
test('all 1476 valid weapon combinations have unique IDs, sockets and bounded finite dimensions',()=>{
  let count=0;
  for(let spit=0;spit<=5;spit++) for(let slappy=0;slappy<=5;slappy++) for(let bubble=0;bubble<=5;bubble++) for(let wiring=0;wiring<=5;wiring++) for(let shock=0;shock<=5;shock++) {
    if(shock&&(bubble||wiring))continue;
    const {organs}=plan({spit,slappy,bubble,wiring,shock});count++;
    assert.ok(organs.length<=5);assert.equal(new Set(organs.map(o=>o.id)).size,organs.length);assert.equal(new Set(organs.map(o=>o.socket)).size,organs.length);
    for(const o of organs) {
      assert.ok(o.scale.every(x=>Number.isFinite(x)&&x>0&&x<=12));assert.ok(o.neckSize<=1.5);
      assert.equal(new Set(o.details.map(d=>d.id)).size,o.details.length);
      for(const d of o.details) {assert.ok(d.offset.every(Number.isFinite));assert.ok(d.scale.every(x=>Number.isFinite(x)&&x>0));assert.ok(d.offset.some((x,i)=>Math.abs(x)+d.scale[i]>o.scale[i]));}
    }
  }
  assert.equal(count,1476);
});
test('invalid rank input rejected and each plan is independent',()=>{
  for(const p of [{spit:-1},{spit:6},{spit:1.5},{spit:'1'},{spit:null},{health:4},{speed:NaN},null,[]]) assert.throws(()=>plan(p));
  const a=plan({spit:5});a.organs[0].details[0].scale[0]=999;assert.notEqual(plan({spit:5}).organs[0].details[0].scale[0],999);
});
