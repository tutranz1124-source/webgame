import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createReforgedImpacts} from './g18-impact-vfx.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
import {earnedStarterIntent} from './g16-three-starter.mjs';
for(const weaponId of ['warGauntlets','dualBlades','claws'])test('G18 receipt VFX actual core '+weaponId,()=>{
 const scene=new T.Scene(),fx=createReforgedImpacts(T,scene),run=createG16Run({runId:'vfx-'+weaponId,seed:0,weaponId,profile:'g17OpenCrossing'});
 fx.update(run.snapshot(),[]);let receipts=0,observed=0;
 for(let i=0;i<1800;i++){
  const s=run.snapshot(),events=run.step({autoEngage:true,...earnedStarterIntent(s)}),next=run.snapshot();
  fx.update(next,events);const d=fx.diagnostics();
  const valid=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.targetId>0&&e.hpDamage>0&&['gauntletStraight','bladeCrossCut','clawRake'].includes(e.definitionId)&&['hit','fatal'].includes(e.result));
  receipts+=valid.length;assert.equal(d.accepted,receipts);
  for(const row of d.rows.filter(r=>r.tick===next.tick)){const e=valid.find(e=>e.eventId===row.eventId);assert.ok(e);assert.equal(row.x,e.targetPosition.x);assert.equal(row.z,e.targetPosition.y);observed++;}
  assert.ok(d.active<=8&&d.particles<=64);
  fx.update(next,events);assert.equal(fx.diagnostics().accepted,receipts);
  if(i===600)fx.setQuality('light');
  if(i>=600)assert.equal(fx.diagnostics().particles,0);
 }
 assert.ok(receipts>0&&observed>0);console.log('G18_D_VFX '+JSON.stringify({weaponId,receipts,observed}));
 fx.reset();assert.equal(fx.diagnostics().active,0);fx.dispose();fx.dispose();assert.equal(scene.children.length,0);
});
test('receipt gap fails closed before applying any effect',()=>{
 const scene=new T.Scene(),fx=createReforgedImpacts(T,scene,{reduced:true});const s={runId:'r',tick:0,status:'running'};fx.update(s,[]);
 assert.throws(()=>fx.update({...s,tick:1},[{runId:'r',tick:1,eventId:2}]),/gap/);assert.equal(fx.diagnostics().cursor,0);assert.equal(fx.diagnostics().active,0);fx.dispose();
});

test('idle and light VFX do not upload spark buffers; active prefix is restored',()=>{
 const scene=new T.Scene(),fx=createReforgedImpacts(T,scene),root=scene.getObjectByName('g18-d-receipt-vfx'),sparks=root.children.find(o=>o.isInstancedMesh);
 assert.ok(sparks);assert.ok(root.children.filter(o=>o!==sparks).every(o=>o.material.forceSinglePass));
 const snapshot=tick=>({runId:'upload',tick,status:'running'});
 fx.update(snapshot(0),[]);const idle=sparks.instanceMatrix.version;
 assert.equal(sparks.visible,false);fx.update(snapshot(1),[]);assert.equal(sparks.instanceMatrix.version,idle);
 fx.update(snapshot(2),[{runId:'upload',tick:2,eventId:1,kind:'contact',result:'hit',hpDamage:1,sourceId:0,targetId:1,attackId:1,windowId:0,definitionId:'gauntletStraight',targetPosition:{x:2,y:3},direction:{x:1,y:0}}]);
 assert.equal(sparks.count,8);assert.equal(sparks.visible,true);assert.deepEqual(sparks.instanceMatrix.updateRanges,[{start:0,count:128}]);assert.deepEqual(sparks.instanceColor.updateRanges,[{start:0,count:24}]);
 assert.equal(sparks.instanceMatrix.usage,T.DynamicDrawUsage);assert.equal(sparks.instanceColor.usage,T.DynamicDrawUsage);
 const active=sparks.instanceMatrix.version;fx.setQuality('light');assert.equal(sparks.count,0);assert.equal(sparks.visible,false);assert.equal(sparks.instanceMatrix.version,active);
 fx.setQuality('standard');assert.equal(sparks.count,8);assert.equal(sparks.visible,true);assert.ok(sparks.instanceMatrix.version>active);
 for(let tick=3;tick<=14;tick++)fx.update(snapshot(tick),[]);
 assert.equal(sparks.count,0);assert.equal(sparks.visible,false);const expired=sparks.instanceMatrix.version;
 fx.update(snapshot(15),[]);fx.setEnabled(false);fx.update(snapshot(16),[]);assert.equal(sparks.instanceMatrix.version,expired);fx.dispose();
});

test('deferred receipt meshes equal eager final tick without intermediate uploads',()=>{
 const scenes=[new T.Scene(),new T.Scene()],eager=createReforgedImpacts(T,scenes[0]),deferred=createReforgedImpacts(T,scenes[1],{deferDraw:true});
 const roots=scenes.map(s=>s.getObjectByName('g18-d-receipt-vfx')),sparks=roots.map(r=>r.children.find(o=>o.isInstancedMesh));
 const snap=tick=>({runId:'deferred',tick,status:'running'});
 const hit=(tick,eventId)=>({runId:'deferred',tick,eventId,kind:'contact',result:'hit',hpDamage:1,sourceId:0,targetId:1,attackId:eventId,windowId:0,definitionId:'gauntletStraight',targetPosition:{x:2,y:3},direction:{x:1,y:0}});
 const update=(tick,events)=>{eager.update(snap(tick),events);deferred.update(snap(tick),events);assert.deepEqual(deferred.diagnostics(),eager.diagnostics());};
 update(0,[]);const initial=sparks[1].instanceMatrix.version;
 update(1,[hit(1,1)]);update(2,[hit(2,2)]);update(3,[]);
 assert.equal(sparks[1].instanceMatrix.version,initial);assert.equal(roots[1].visible,false);
 deferred.flush();assert.equal(sparks[1].instanceMatrix.version,initial+1);assert.equal(sparks[1].count,sparks[0].count);
 for(const [attr,stride] of [['instanceMatrix',16],['instanceColor',3]])assert.deepEqual(sparks[1][attr].array.slice(0,sparks[1].count*stride),sparks[0][attr].array.slice(0,sparks[0].count*stride));
 for(let i=1;i<roots[0].children.length;i++){const a=roots[0].children[i],b=roots[1].children[i];assert.equal(a.visible,b.visible);if(a.visible){assert.deepEqual(a.position.toArray(),b.position.toArray());assert.deepEqual(a.scale.toArray(),b.scale.toArray());assert.equal(a.material.opacity,b.material.opacity);}}
 deferred.flush();assert.equal(sparks[1].instanceMatrix.version,initial+1);
 assert.throws(()=>deferred.update(snap(4),[hit(4,4)]),/gap/);assert.deepEqual(deferred.diagnostics(),eager.diagnostics());
 for(const fx of [eager,deferred])fx.setQuality('light');deferred.flush();assert.equal(sparks[1].count,0);assert.equal(sparks[1].instanceMatrix.version,initial+1);
 for(const fx of [eager,deferred])fx.setEnabled(false);deferred.flush();assert.equal(roots[1].visible,false);assert.deepEqual(deferred.diagnostics(),eager.diagnostics());
 for(const fx of [eager,deferred])fx.dispose();assert.ok(scenes.every(s=>s.children.length===0));
});
