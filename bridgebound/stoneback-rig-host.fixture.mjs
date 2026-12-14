import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {createStonebackRigHost} from './stoneback-rig-host.mjs';
test('D real rigs: every authoritative tick, ingress admission, fatal fade, resource release and core parity',()=>{
 const sums={active:0,ingress:0,death:0,reaction:0,created:0,disposed:0},sides=new Set();
 for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const id='d-rig-'+seed+'-'+element,scene=new THREE.Scene(),run=new BridgeboundRun(id,seed,'breach'),control=new BridgeboundRun(id,seed,'breach');
  const host=createStonebackRigHost(THREE,scene,{holdProfile:'stonebackSplit',turnSmoothing:true,reduced,quality:reduced?'low':'high'});
  const group=scene.getObjectByName('d-stoneback-actors'),seen=new Map(),entered=new Set();let terminal=false;
  try{
   host.step(run.snapshot(),[]);
   for(let i=0;i<24000;i++){
    const before=run.snapshot(),skill=before.skills.find(x=>x.available),input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:id,element}:undefined};
    const events=run.step(input),s=run.snapshot();
    assert.deepEqual(control.step(input),events);assert.deepEqual(control.snapshot(),s);
    const out=host.step(s,events),d=host.diagnostics(),expected=[...out.active,...out.ingress,...out.deaths.filter(x=>x.visible)];
    assert.equal(d.live,expected.length);assert.equal(group.children.length,d.live);
    assert.ok(d.live<=s.creatures.filter(x=>x.species==='stoneback').length+4);
    for(const row of out.ingress){const a=BRIDGEBOUND_ANCHORS[row.anchor];assert.ok(a);entered.add(row.actorId);sides.add(a.side);}
    for(const row of out.active)assert.ok(entered.has(row.actorId));
    for(const row of expected){
     const root=group.getObjectByName('d-stoneback-'+row.actorId);assert.ok(root?.visible);
     if(seen.has(row.actorId))assert.equal(seen.get(row.actorId),root);seen.set(row.actorId,root);
     root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root,true);
     assert.ok([...box.min.toArray(),...box.max.toArray()].every(Number.isFinite));
     if(out.active.includes(row)||out.deaths.includes(row))assert.ok(box.min.y>=-1e-5);
    }
    for(const key of seen.keys())if(!expected.some(r=>r.actorId===key))seen.delete(key);
    host.step(s,events);assert.deepEqual(host.diagnostics(),d);
    if(s.status==='defeat'){terminal=true;for(let j=0;j<15;j++)host.advanceTerminal(.1);assert.deepEqual(run.snapshot(),s);assert.equal(group.children.length,0);break;}
   }
   assert.ok(terminal);host.reset();assert.equal(group.children.length,0);
   host.step(new BridgeboundRun(id+'-retry').snapshot(),[]);assert.equal(host.diagnostics().cursor,0);
  }finally{host.dispose();host.dispose();}
  assert.equal(scene.children.length,0);
  const d=host.diagnostics();assert.equal(d.counts.created,d.counts.disposed);
  for(const k of Object.keys(sums))sums[k]+=d.counts[k];
 }
 for(const k of Object.keys(sums))assert.ok(sums[k]>0,k);
 assert.deepEqual([...sides].sort(),['north','south']);console.log('G15_D_REAL_RIG '+JSON.stringify(sums));
});
