import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R,BRIDGEBOUND_ANCHORS} from '../src/core/bridgebound.ts';
import {createBridgeboundStoneBridge} from '../experiments/three-lab/world/bridgebound-stone-bridge.mjs';
import {sampleBridgeboundIngress} from './owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {createCrawlerIngressPresentation} from './crawler-ingress-presentation.mjs';
test('approved real ingress follows core and releases on admission/requeue; duplicate renders do not resample',()=>{
 const scene=new THREE.Scene(),stone=createBridgeboundStoneBridge(THREE,scene,R.bounds,BRIDGEBOUND_ANCHORS);
 const view=createCrawlerIngressPresentation(THREE,scene,stone.layout,sampleBridgeboundIngress);
 try{
  for(const blocked of [false,true]){
   const run=new BridgeboundRun('ingress-'+blocked,1);let seen=new Set(),requeued=false;
   for(let i=0;i<145;i++){
    const events=run.step({autoEngage:false,movement:blocked&&i>0&&i<=22?{x:0,y:-1}:{x:0,y:0}}),s=run.snapshot(),ids=view.update(s),diag=view.diagnostics();
    assert.deepEqual(view.update(s),ids);assert.deepEqual(view.diagnostics(),diag);
    for(const a of s.creatures){seen.add(a.state);assert.equal(ids.has(a.id),a.state!=='queued'&&a.state!=='active');}
    if(events.some(e=>e.kind==='ingress'&&e.state==='queued'&&e.tick>1))requeued=true;
    assert.ok(diag.visible<=R.ingress.maxCommitted);
    assert.equal(diag.created-diag.removed,diag.visible);
   }
   assert.ok(seen.has('climb')&&seen.has('crest')&&seen.has('land'));
   if(blocked){assert.ok(seen.has('retract')&&requeued);}else{assert.ok(seen.has('active'));assert.equal(view.diagnostics().admissions,1);}
   view.update(null);assert.equal(view.diagnostics().visible,0);
  }
 }finally{view.dispose();stone.dispose();}
 assert.equal(scene.children.length,0);
});
