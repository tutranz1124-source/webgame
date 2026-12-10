import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCreatureClearance} from './creature/clearance.mjs';
import {createCreatureController} from './creature/controller.mjs';

const part=(id,x,{mode='neck-tip',r=2,details=[],visible=true}={})=>({
  id,anchorMode:mode,visible,growth:visible?1:0,scale:[r,r,r],neck:{tip:[0,2,0]},
  frame:{position:[x,0,0],surfacePosition:[x,0,0],x:[1,0,0],y:[0,1,0],z:[0,0,1]},descriptor:{details}
});
const d=(id,offset)=>({id,offset,scale:[1,1,1]});
const get=(p,id)=>p.layouts.find(l=>l.id===id);
test('nonoverlapping organs retain dimensions, detail order and input',()=>{
  const a=part('a',0,{details:[d('lobe',[0,3,0])]}),b=part('b',12),old=JSON.stringify([a,b]);
  const p=resolveCreatureClearance([a,b]);
  assert.equal(get(p,'a').factor,1);assert.deepEqual(get(p,'a').visibleDetailIds,['lobe']);assert.deepEqual(p.unresolved,[]);
  assert.equal(JSON.stringify([a,b]),old);
});
test('pair clearance is deterministic and shrinks uniformly without moving anchors',()=>{
  const a=part('a',0),b=part('b',3.5),p=resolveCreatureClearance([a,b]),q=resolveCreatureClearance([b,a]);
  assert.deepEqual(p,q);assert.ok(get(p,'a').factor<1);assert.ok(get(p,'a').factor>=.72);assert.deepEqual(p.unresolved,[]);
  assert.equal(get(p,'a').coreScale[0],get(p,'a').coreScale[2]);assert.deepEqual(a.frame.position,[0,0,0]);
});
test('unsolvable overlaps are reported rather than hiding the main organ',()=>{
  const a=part('a',0),b=part('b',.1),p=resolveCreatureClearance([a,b],{protectedBounds:[{id:'eye',center:[0,2,0],radius:3}]});
  assert.equal(get(p,'a').factor,.72);assert.ok(p.unresolved.some(v=>v.kind==='protected'));assert.ok(p.unresolved.some(v=>v.kind==='organ'));
});
test('decorative details yield to protected regions and other organs; own overlap allowed',()=>{
  const a=part('a',0,{details:[d('own',[0,0,0]),d('eye',[0,4,0]),d('neighbor',[5,0,0]),d('buried',[0,-8,0])]}),b=part('b',5);
  const p=resolveCreatureClearance([a,b],{protectedBounds:[{id:'eye',center:[0,6,0],radius:1}]});
  assert.deepEqual(get(p,'a').visibleDetailIds,['own']);
  assert.deepEqual(get(p,'a').hiddenDetails,[{id:'eye',reason:'eye'},{id:'neighbor',reason:'b'},{id:'buried',reason:'socket-plane'}]);
});
test('IK arms and dormant organs are not repositioned or shrunk',()=>{
  const a=part('arm',0,{mode:'existing-arm-ik',details:[d('crest',[0,1,0])]}),b=part('b',0),c=part('c',0,{visible:false});
  const p=resolveCreatureClearance([a,b,c]);assert.deepEqual(p.excluded,['arm']);assert.equal(get(p,'arm').factor,1);assert.deepEqual(get(p,'arm').visibleDetailIds,['crest']);assert.equal(get(p,'b').factor,1);assert.deepEqual(get(p,'c').visibleDetailIds,[]);
});
test('invalid options and protected bounds fail explicitly',()=>{
  for(const opt of [{gap:-1},{minScale:0},{protectedBounds:[{id:'eye',center:[0,NaN,0],radius:1}]},{protectedBounds:[{id:'eye',center:[0,0,0],radius:1},{id:'eye',center:[0,0,0],radius:1}]}])assert.throws(()=>resolveCreatureClearance([],opt));
  assert.throws(()=>resolveCreatureClearance([part('a',0),part('a',3)]));
});
test('all numeric/exclusivity weapon builds generate bounded compatible layout advice',()=>{
  let count=0;
  for(let spit=0;spit<=5;spit++)for(let slappy=0;slappy<=5;slappy++)for(let bubble=0;bubble<=5;bubble++)for(let wiring=0;wiring<=5;wiring++)for(let shock=0;shock<=5;shock++){
    if(shock&&(bubble||wiring))continue;
    const c=createCreatureController();c.sync({spit,slappy,bubble,wiring,shock},0);
    const p=c.pose({elapsed:0,coreScale:[12,15,10]});
    assert.equal(p.clearance.layouts.length,p.organs.length);
    for(const l of p.clearance.layouts){
      const o=p.organs.find(o=>o.id===l.id);assert.ok(l.factor>=.72&&l.factor<=1);assert.ok(l.coreScale.every((v,i)=>Number.isFinite(v)&&v<=o.scale[i]));
      assert.equal(l.visibleDetailIds.length+l.hiddenDetails.length,o.descriptor.details.length);
    }
    for(const r of p.clearance.unresolved)if(r.penetration!==undefined)assert.ok(r.penetration>0&&Number.isFinite(r.penetration));
    count++;
  }
  assert.equal(count,1476);
});
