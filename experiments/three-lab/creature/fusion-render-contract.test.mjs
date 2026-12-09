import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './controller.mjs';
import {creatureMorphology} from './morphology.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {createBodySurface} from './asymmetry.mjs';
const center=o=>o.frame.position.map((v,i)=>v+o.frame.x[i]*o.neck.tip[0]+o.frame.y[i]*o.neck.tip[1]+o.frame.z[i]*o.neck.tip[2]);
const near=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-5));
const pose=(c,t,v,extra={})=>c.pose({elapsed:t,coreScale:[12,15,10],attachment:v.attachment,fusion:v.fusion,shockProgress:v.fusion.progress,...extra});
test('Slobber snapshot consumes source IDs, preserves other weapons and rejects conflicts',()=>{
 const p=creatureMorphology({slobber:3,bubble:2});
 assert.deepEqual(p.organs.map(o=>o.id),['slobber-arm','slobber-gland','bubble']);
 assert.throws(()=>creatureMorphology({spit:1,slobber:1}),RangeError);
 assert.throws(()=>createBodySurface({slappy:1,slobber:1}),RangeError);
 assert.notEqual(createBodySurface({slobber:1}).key,createBodySurface({}).key);
});
test('accepted Slobber organ follows exact moving Branch 2 hand gland endpoint',()=>{
 const c=createCreatureController(),initial={spit:3,slappy:3},fused={slobber:1};
 let v=samplePlayerPresentation(null,{progression:initial,time:0});c.sync(initial,0);pose(c,0,v);
 v=samplePlayerPresentation(v.state,{progression:fused,time:1});const change=c.sync(fused,1);assert.deepEqual(change.delta.removed,['spit','slappy']);
 const p=pose(c,1,v),g=p.organs.find(o=>o.id==='slobber-gland');near(center(g),v.attachment.glandPosition);
 v=samplePlayerPresentation(v.state,{progression:fused,time:2,cues:{slapReach:1,slapWorldHeading:1}});
 const q=pose(c,2,v,{protectedBounds:[{id:'hand1',center:v.attachment.glandPosition,radius:20}]});
 const n=q.organs.find(o=>o.id==='slobber-gland');near(center(n),v.attachment.glandPosition);
 assert.equal(q.clearance.unresolved.some(x=>x.a==='slobber-gland'&&x.b==='hand1'),false);
 assert.equal(q.organs.find(o=>o.id==='slobber-arm').anchorMode,'existing-arm-ik');
});
test('settled Shock antenna endpoints are gut-relative, with no duplicate consumed IDs',()=>{
 const c=createCreatureController(),p={shock:3};
 const v=samplePlayerPresentation(null,{progression:p,time:0});c.sync(p,0);
 const o=pose(c,0,v).organs,gut=center(o.find(x=>x.id==='shock-gut'));
 for(const [i,id] of ['shock-left','shock-right'].entries()){
  const n=o.find(x=>x.id===id),expected=v.fusion.tips[i].end.map((x,k)=>x+gut[k]-v.fusion.center[k]);
  near(center(n),expected);
 }
 assert.deepEqual(o.map(x=>x.id),['shock-gut','shock-left','shock-right']);
});
test('defeat settles both fusions and keeps visual coordinates finite',()=>{
 const c=createCreatureController();const p={shock:1,slobber:1};
 let v=samplePlayerPresentation(null,{progression:p,time:0,defeated:true,reduced:true});c.sync(p,0,{reduced:true});
 const a=pose(c,0,v,{reduced:true});assert.ok(a.organs.every(o=>o.growth===1&&center(o).every(Number.isFinite)));
 assert.throws(()=>c.pose({elapsed:0,coreScale:[12,15,10]}),RangeError);
});
