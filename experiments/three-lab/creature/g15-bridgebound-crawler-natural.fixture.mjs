import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundIngress} from './animation/bridgebound-ingress.mjs';
import {createBridgeboundStoneBridge} from '../world/bridgebound-stone-bridge.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
test('G15 natural admission and blocked retreat compose actual stone and crawler geometry',()=>{
 const scene=new THREE.Scene(),bridge=createBridgeboundStoneBridge(THREE,scene,BRIDGEBOUND_V1.bounds,BRIDGEBOUND_ANCHORS),crawler=createBridgeboundCrawler(THREE,mergeGeometries);scene.add(crawler.root);
 const v=new THREE.Vector3(),box=new THREE.Box3(),stats={frames:0,admitted:0,requeued:0,gripContacts:0,maxEndpointError:0,belowDeckBodySamples:0};
 try{
  for(const blocked of [false,true]){
   const run=new BridgeboundRun(blocked?'blocked':'natural',1),seen=new Set();
   for(let i=0;i<160;i++){
    const events=run.step(blocked&&i>=1&&i<=22?{autoEngage:false,movement:{x:0,y:-1}}:{autoEngage:false}),s=run.snapshot(),a=s.creatures.find(c=>c.id===1);
    if(!a)continue;seen.add(a.state);
    const e=bridge.layout.entries.find(e=>e.index===a.anchor),f=sampleBridgeboundIngress(s,1,e);
    if(!f){assert.equal(crawler.update(null),false);if(a.state==='active'){stats.admitted++;break;}if(a.state==='queued'&&seen.has('retract')){stats.requeued++;break;}continue;}
    assert.equal(a.targetable,false);assert.equal(a.attack,null);assert.equal(crawler.update(f),true);crawler.root.updateMatrixWorld(true);stats.frames++;
    for(const [kind,list] of [['arm',f.arms],['leg',f.legs]])for(let k=0;k<list.length;k++){
     const end=crawler.root.getObjectByName('crawler-'+kind+'-'+k+'-end'),err=end.getWorldPosition(v).distanceTo(new THREE.Vector3(...list[k].end));
     stats.maxEndpointError=Math.max(stats.maxEndpointError,err);assert.ok(err<1e-5);
     if(kind==='arm'&&e.grips.some(g=>Math.abs(g[1]-v.y)<1e-5&&Math.abs(g[2]-v.z)<1e-5&&Math.abs(g[0]-v.x)<=12))stats.gripContacts++;
    }
    const core=box.setFromObject(crawler.root.getObjectByName('crawler-core'),true);assert.ok([...core.min.toArray(),...core.max.toArray()].every(Number.isFinite));
    if(core.min.y<0)stats.belowDeckBodySamples++;
    assert.ok(!events.some(e=>e.kind==='contact'||e.kind==='kill'||e.kind==='attackStarted'));
   }
   assert.ok(seen.has('climb')&&seen.has('crest')&&seen.has('land'));
  }
  assert.equal(stats.admitted,1);assert.equal(stats.requeued,1);assert.ok(stats.gripContacts>0&&stats.belowDeckBodySamples>0);
  console.log('G15_C06_NATURAL_CRAWLER '+JSON.stringify(stats));
 }finally{crawler.dispose();bridge.dispose();}
 assert.equal(scene.children.length,0);
});
