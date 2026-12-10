import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_STREAKS,effectBudget,sampleStreaks,createCombatStreaks} from './combat-streaks.mjs';
const p=Object.freeze({x:30,y:40,vx:300,vy:0,life:.5});
const e=Object.freeze({id:2,x:4,y:8,dx:0,dy:1,born:1,amount:9,target:7,kind:'slap'});
test('effects setting is bounded and reduced motion overrides every level',()=>{
 for(const mode of ['minimal','standard','enhanced','unknown','__proto__'])assert.deepEqual(effectBudget(mode,true),{particles:0,streaks:0});
 assert.deepEqual(effectBudget('minimal'),{particles:0,streaks:0});assert.equal(effectBudget('enhanced').streaks,MAX_STREAKS);assert.deepEqual(effectBudget('unknown'),effectBudget('standard'));assert.equal(effectBudget('standard').particles,4);
});
test('velocity streak is behind real projectile and never mutates input',()=>{
 const a=sampleStreaks({shots:Object.freeze([p]),elapsed:1});assert.equal(a.length,1);assert.ok(a[0].x<p.x);assert.equal(a[0].z,p.y);assert.equal(a[0].dx,1);assert.equal(a[0].dz,0);assert.equal(p.x,30);
});
test('actual bubble flags select distinct visual colors; hostile receives separate color',()=>{
 const a=sampleStreaks({hostileShots:[p],bubbles:[p,{...p,acid:true},{...p,charge:{damage:2}}],elapsed:1});assert.equal(new Set(a.map(s=>s.color)).size,4);
});
test('impact direction and lifetime use actual receipt not an attack prediction',()=>{
 const a=sampleStreaks({impacts:[e],elapsed:1.1});assert.equal(a.length,1);assert.equal(a[0].x,e.x);assert.ok(a[0].z>e.y);assert.equal(a[0].dz,1);assert.equal(sampleStreaks({impacts:[e],elapsed:2}).length,0);assert.equal(sampleStreaks({impacts:[e],elapsed:.9}).length,0);
});
test('hard cap preserves hurt and hostile priority, reuses output array',()=>{
 const out=[{}],a=sampleStreaks({shots:Array(300).fill(p),hostileShots:[p],impacts:[e,{...e,target:-1}],elapsed:1.1,limit:10000},out);assert.equal(a,out);assert.equal(a.length,MAX_STREAKS);assert.equal(a[0].color,0xff9385);assert.equal(a[1].color,0xf19677);assert.equal(sampleStreaks({elapsed:1,limit:0},out).length,0);
});
test('invalid and inactive descriptors are rejected',()=>{
 assert.equal(sampleStreaks({elapsed:1,shots:[null,{...p,life:0},{...p,vx:NaN},{...p,vx:0}],impacts:[{...e,amount:0},{...e,dx:Infinity},{...e,dy:0}]}).length,0);
});
test('streak rig reuses one allocation and disposes owned resources once',()=>{
 const resources=[],nodes=[];class Resource{constructor(){resources.push(this);this.disposals=0;}dispose(){this.disposals++;}}
 class Mesh extends Resource{constructor(){super();this.instanceMatrix={setUsage(){}};}setColorAt(){this.instanceColor??={setUsage(){}};}setMatrixAt(){}}
 class Transform{constructor(){this.position=this.rotation=this.scale={set(){}};this.matrix={};}updateMatrix(){}}
 const THREE={SphereGeometry:Resource,MeshBasicMaterial:Resource,InstancedMesh:Mesh,Object3D:Transform,Color:class{setHex(){return this;}},DynamicDrawUsage:1};
 const scene={add(n){nodes.push(n);},remove(n){nodes.splice(nodes.indexOf(n),1);}};
 const rig=createCombatStreaks({THREE,scene});assert.equal(rig.sync({shots:Array(100).fill(p),elapsed:1,limit:48}),48);assert.equal(nodes[0].count,48);assert.equal(rig.sync({elapsed:1}),0);assert.equal(nodes[0].visible,false);assert.equal(resources.length,3);rig.clear();rig.dispose();rig.dispose();assert.equal(nodes.length,0);assert.ok(resources.every(r=>r.disposals===1));assert.equal(rig.sync({elapsed:1}),0);
});
