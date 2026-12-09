import test from 'node:test';
import assert from 'node:assert/strict';
import {createCreatureController} from './controller.mjs';
import {creatureMorphology} from './morphology.mjs';
import {samplePlayerPresentation} from './creature-presentation.mjs';
import {createBodySurface} from './asymmetry.mjs';
import {adjustExternalTip} from './clearance.mjs';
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
 let v=samplePlayerPresentation(null,{progression:initial,time:0});c.sync(initial,0);const before=pose(c,0,v,{protectedBounds:[]}).organs.find(o=>o.id==='spit'),origin=center(before);
 v=samplePlayerPresentation(v.state,{progression:fused,time:1});const change=c.sync(fused,1);assert.deepEqual(change.delta.removed,['spit','slappy']);
 const p=pose(c,1,v,{protectedBounds:[]}),g=p.organs.find(o=>o.id==='slobber-gland');near(center(g),origin);
 v=samplePlayerPresentation(v.state,{progression:fused,time:2,cues:{slapReach:1,slapWorldHeading:1}});
 const q=pose(c,2,v,{protectedBounds:[{id:'hand1',center:v.attachment.glandPosition,radius:20}]});
 const n=q.organs.find(o=>o.id==='slobber-gland');near(center(n),v.attachment.glandPosition);
 assert.equal(q.clearance.unresolved.some(x=>x.a==='slobber-gland'&&x.b==='hand1'),false);
 assert.equal(q.organs.find(o=>o.id==='slobber-arm').anchorMode,'existing-arm-ik');
});
test('settled Shock antenna endpoints are gut-relative, with no duplicate consumed IDs',()=>{
 const c=createCreatureController(),p={shock:3};
 const v=samplePlayerPresentation(null,{progression:p,time:0});c.sync(p,0);
 const o=pose(c,0,v,{protectedBounds:[]}).organs,gut=center(o.find(x=>x.id==='shock-gut'));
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

test('external clearance preserves unblocked endpoints and limits corrections',()=>{
 const p=[1,0,0],b=[{id:'eye',center:[0,0,0],radius:2}];
 assert.deepEqual(adjustExternalTip(p,2,[]),{position:p,shift:0});
 const a=adjustExternalTip(p,2,b);assert.ok(a.shift>0&&a.shift<=3+1e-9);
 assert.ok(Math.hypot(...a.position)>=2+2*.72+.3);
 assert.deepEqual(adjustExternalTip(p,2,b,{ignore:['eye']}),{position:p,shift:0});
 const hard=adjustExternalTip(p,20,b);assert.ok(hard.shift<=3+1e-9);
});
test('blocked Slobber endpoint moves with connected neck and leaves root fixed',()=>{
 const c=createCreatureController(),p={slobber:3},v=samplePlayerPresentation(null,{progression:p,time:0});
 c.sync(p,0);
 const r=pose(c,0,v,{protectedBounds:[{id:'eye',center:v.attachment.glandPosition,radius:1}]});
 const o=r.organs.find(o=>o.id==='slobber-gland');
 assert.ok(o.externalShift>0&&o.externalShift<=3+1e-9);near(o.frame.position,v.attachment.tethers.gland.points[0]);
 assert.ok(Math.abs(Math.hypot(...center(o).map((n,i)=>n-v.attachment.glandPosition[i]))-o.externalShift)<1e-5);
});

test('observed Shock fusion retains the last visible source centers at morph entry',()=>{
 const c=createCreatureController(),initial={bubble:3,wiring:3},fused={shock:1};
 let v=samplePlayerPresentation(null,{progression:initial,time:0});c.sync(initial,0);
 const prior=pose(c,0,v,{protectedBounds:[]}).organs.map(o=>({id:o.id,center:center(o)}));
 v=samplePlayerPresentation(v.state,{progression:fused,time:1});c.sync(fused,1);
 const a=pose(c,1,v,{protectedBounds:[]}).organs;
 for(const [old,id] of [['bubble','shock-gut'],['wiring-left','shock-left'],['wiring-right','shock-right']]){
  const o=a.find(x=>x.id===id);assert.equal(o.growth,1);near(center(o),prior.find(x=>x.id===old).center);
 }
 v=samplePlayerPresentation(v.state,{progression:fused,time:2});
 const b=pose(c,2,v,{protectedBounds:[]}).organs,gut=center(b.find(o=>o.id==='shock-gut'));
 for(const [i,id] of ['shock-left','shock-right'].entries())near(center(b.find(o=>o.id===id)),v.fusion.tips[i].end.map((x,k)=>x+gut[k]-v.fusion.center[k]));
});

test('rank changes interpolate shape only on accepted semantic transition and Reduced Motion settles',()=>{
 const c=createCreatureController();c.sync({spit:2,slappy:2},0);c.pose({elapsed:0,coreScale:[12,15,10]});
 c.sync({spit:3,slappy:3},1);
 const a=c.pose({elapsed:1,coreScale:[12,15,10]});
 assert.deepEqual(a.organs.find(o=>o.id==='spit').shapeMorph,{from:'gland',progress:0});
 assert.deepEqual(a.organs.find(o=>o.id==='slappy').shapeMorph,{from:'fist',progress:0});
 const b=c.pose({elapsed:1.16,coreScale:[12,15,10]});assert.ok(Math.abs(b.organs[0].shapeMorph.progress-.5)<1e-8);
 const d=c.pose({elapsed:1.17,coreScale:[12,15,10],reduced:true});assert.ok(d.organs.every(o=>o.shapeMorph===null));
 assert.ok(c.pose({elapsed:1.18,coreScale:[12,15,10]}).organs.every(o=>o.shapeMorph===null));
});
