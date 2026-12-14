import test from 'node:test';import assert from 'node:assert/strict';import {createRenaissanceCueStream} from './renaissance-cues.mjs';import {createFrameSamples,movementVector} from './renaissance-performance.mjs';
const s=(tick,status='running',runId='r')=>({runId,tick,status,player:{position:{x:600,y:600}}});
const e=(tick,eventId,rest)=>({runId:'r',tick,eventId,...rest});
test('receipt-only blessing and mitigation cues, terminal priority, replay and expiry',()=>{const c=createRenaissanceCueStream();c.update(s(0),[]);c.update(s(1),[e(1,1,{kind:'blessingChosen',choice:'vitality',actualHeal:0}),e(1,2,{kind:'blessingChosen',choice:'vitality',actualHeal:8})]);assert.equal(c.read().rows.length,1);assert.equal(c.read().rows[0].eventId,2);c.update(s(1),[]);assert.equal(c.read().accepted,1);c.update(s(2),[e(2,3,{kind:'contact',targetId:0,hpDamage:0,g16:{graceMitigation:3}}),e(2,4,{kind:'contact',targetId:0,hpDamage:4,g16:{graceMitigation:2,blessingMitigation:1}})]);assert.equal(c.read().rows.length,2);assert.equal(c.read().rows[1].amount,3);for(let i=3;i<=31;i++)c.update(s(i),[]);assert.equal(c.read().rows.length,0);assert.throws(()=>c.update(s(32),[e(32,6,{kind:'blessingOffered'})]));assert.equal(c.read().cursor,4);c.update(s(32,'defeat'),[e(32,5,{kind:'blessingChosen',choice:'fury',buff:{id:'fury',startTick:32,endTick:752}})]);assert.equal(c.read().rows.length,0);c.update(s(0,'running','retry'),[]);assert.equal(c.read().accepted,0);});
test('sample storage bounded and aliases do not amplify directions',()=>{const p=createFrameSamples(3);for(const x of [5,20,10,30])p.frame(x);p.submit(4);p.frame(NaN);assert.deepEqual(p.read().rafMs,{samples:3,p50:20,p95:30,max:30});assert.equal(p.read().framesSeen,4);p.reset();assert.equal(p.read().rafMs,null);const v={a:[-1,0],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1]};assert.deepEqual(movementVector(['a','ArrowLeft','w'],['ArrowLeft'],v),{x:-1,y:-1});assert.deepEqual(movementVector(['a'],['ArrowRight'],v),{x:0,y:0});});

// Stable windup geometry is uploaded only when its actual clipped footprint changes.
import * as THREE from 'three';
import {createStonebackTelegraph,warningPolygon} from './stoneback-telegraph.mjs';
import {BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
test('Stoneback warning reuses static footprint but follows position, heading, bounds and expiry',()=>{
 const scene=new THREE.Scene(),view=createStonebackTelegraph(THREE,scene),root=scene.getObjectByName('d-stoneback-warnings');
 const bounds={...R.bounds},actor={id:9,species:'stoneback',state:'active',targetable:true,position:{x:bounds.maxX-2,y:(bounds.minZ+bounds.maxZ)/2},attack:{definitionId:'stonebackSlam',phase:'windup',id:1,heading:{x:1,y:0},contactTick:20}};
 const snapshot=(tick,b=bounds)=>({status:'running',tick,bounds:b,creatures:[actor]});
 try{
  assert.equal(root.visible,false);view.update(snapshot(1));const mesh=root.children[0],attr=mesh.geometry.attributes.position,version=attr.version;
  const check=b=>{const points=warningPolygon(view.diagnostics().rows[0],b),expected=[];for(let i=1;i+1<points.length;i++)for(const p of [points[0],points[i],points[i+1]])expected.push(p[0],.12,p[1]);assert.equal(mesh.geometry.drawRange.count,expected.length/3);assert.deepEqual(attr.array.slice(0,expected.length),Float32Array.from(expected));};
  assert.equal(root.visible,true);check(bounds);view.update(snapshot(2));assert.equal(attr.version,version);assert.equal(view.diagnostics().rows[0].remaining,18);
  actor.position.x-=1;view.update(snapshot(3));assert.equal(attr.version,version+1);check(bounds);
  actor.attack.heading={x:0,y:1};view.update(snapshot(4));assert.equal(attr.version,version+2);check(bounds);
  const clipped={...bounds,maxX:bounds.maxX-1};view.update(snapshot(5,clipped));assert.equal(attr.version,version+3);check(clipped);
  actor.attack.phase='recovery';view.update(snapshot(20));assert.equal(root.visible,false);assert.equal(root.children.length,0);assert.equal(view.diagnostics().meshes,0);
  view.reset();assert.equal(root.visible,false);
 }finally{view.dispose();}assert.equal(scene.children.length,0);
});
