import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleEvolutionResponse as sample} from './animation/evolution-response.mjs';
import {sampleSpinePose,sampleTendrilAnchors} from './animation/appendage-pose.mjs';
const target={id:1,x:640,y:600,hpDamage:0};
const receipt=(weapon,specialization,extra={})=>({id:1,born:2,x:600,y:600,weapon,phase:'release',angle:0,radius:weapon==='bone'?96:128,halfAngle:weapon==='bone'?Math.PI:Math.PI/6,targets:[target],...(specialization?{specialization}:{}),...extra});
const run=(weapon,specialization,t=2,extra={})=>sample(null,{time:t,heading:0,progression:{[weapon]:3},receipts:[receipt(weapon,specialization)],...extra}).pose;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
test('Tendril styles release immediately, have different recovery and keep exact receipt radius',()=>{
 const a=run('tendril','long-tendril'),b=run('tendril','forked-tendril');
 assert.equal(a.cues.tendrilRelease,1);assert.equal(b.cues.tendrilRelease,1);assert.notDeepEqual(a.body,b.body);
 assert.equal(a.tendrilGeometry.radius,128);assert.equal(b.tendrilGeometry.radius,128);
 assert.ok(run('tendril','long-tendril',2.14).cues.tendrilRelease>run('tendril','forked-tendril',2.14).cues.tendrilRelease);
 for(const v of ['long-tendril','forked-tendril'])assert.equal(run('tendril',v,2.29).cues.tendrilRelease,0);
});
test('Bone style changes recoil but never range or release window',()=>{
 const d=run('bone','dense-spikes'),e=run('bone','expanding-spikes');assert.ok(d.body.y<e.body.y);assert.ok(d.body.pitch<e.body.pitch);assert.equal(d.boneGeometry.radius,e.boneGeometry.radius);
 assert.ok(run('bone','dense-spikes',2.19).cues.boneRelease<run('bone','expanding-spikes',2.19).cues.boneRelease);
 assert.equal(run('bone','expanding-spikes',2.39).cues.boneRelease,0);
});
test('spine pose preserves slot roots/axes and applies bounded variant deformation independent of range',()=>{
 const spines=[{id:'spine-0',root:[1,2,3],axis:[0,1,0],length:8,radius:2}];const before=JSON.stringify(spines),d=run('bone','dense-spikes'),e=run('bone','expanding-spikes');
 const a=sampleSpinePose(spines,d),b=sampleSpinePose(spines,e);
 assert.ok(a[0].length<8&&a[0].radius>2);assert.ok(b[0].length>8&&b[0].radius<2);
 for(const p of [a,b]){assert.equal(p.length,1);assert.deepEqual(p[0].root,spines[0].root);assert.deepEqual(p[0].axis,spines[0].axis);assert.equal(p[0].id,'spine-0');}
 assert.equal(JSON.stringify(spines),before);assert.deepEqual(b,sampleSpinePose(spines,{...e,boneGeometry:{...e.boneGeometry,radius:999}}));assert.equal(sampleSpinePose(spines,e,true),spines);
 assert.equal(sampleSpinePose(spines,run('bone','expanding-spikes',2.39)),spines);
});
test('membrane reads accepted rank and choice, actual meter and absorb only',()=>{
 const base={time:2,shield:6,maxShield:12,receipts:[]};
 const run=(id,extra={})=>sample(null,{...base,progression:{membrane:3,specializations:{membrane:id}},...extra}).pose;
 const a=run('thick-membrane'),b=run('quick-membrane');assert.equal(a.membraneRatio,.5);assert.equal(b.membraneRatio,.5);assert.equal(a.cues.membraneAbsorb,0);assert.ok(a.body.y<b.body.y);
 const absorb={id:2,born:2,x:600,y:600,weapon:'membrane',phase:'absorb',absorbed:3};
 const d=run('thick-membrane',{receipts:[absorb],time:2.09}),e=run('quick-membrane',{receipts:[absorb],time:2.09});
 assert.ok(d.cues.membraneAbsorb>e.cues.membraneAbsorb);assert.equal(run('wrong').membraneSpecialization,null);
 assert.equal(run('thick-membrane',{progression:{membrane:2,specializations:{membrane:'thick-membrane'}}}).membraneSpecialization,null);
 assert.equal(run('thick-membrane',{reduced:true,receipts:[absorb]}).body.y,0);
 assert.equal(run('quick-membrane',{runPhase:'victory',receipts:[absorb]}).cues.membraneAbsorb,0);
});
test('specialization temporal samples remain finite and geometry preserves neutral anchors',()=>{
 const neutral=[[10,23,-2],[13,24,-2],[16,22,-3],[18,20,-1],[20,22,2]];
 for(const variant of ['long-tendril','forked-tendril']){let state=null;for(let i=0;i<=120;i++){const r=sample(state,{time:2+i/120,heading:i/100,progression:{tendril:3},receipts:i===0?[receipt('tendril',variant)]:[]});const p=sampleTendrilAnchors(neutral,r.pose,i/100);assert.deepEqual(p[0],neutral[0]);assert.ok(p.flat().every(Number.isFinite));for(let j=1;j<5;j++)near(Math.hypot(...p[j].map((x,k)=>x-p[j-1][k])),Math.hypot(...neutral[j].map((x,k)=>x-neutral[j-1][k])));state=r.state;}}
});
