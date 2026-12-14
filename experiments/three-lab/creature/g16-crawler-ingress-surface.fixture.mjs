import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BridgeboundRun,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundIngress} from '../../../bridgebound/owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs';
import {createBridgeboundCrawler} from './bridgebound-crawler-model.mjs';
import {grandCrossingLayout} from '../world/bridgebound-grand-crossing.mjs';
import {crossingArtSolids,measureCrossingSurfaceIntrusions} from '../world/bridgebound-crossing-clearance.mjs';
export function replayIngressControl(visit){
 const run=new BridgeboundRun('c-ingress-surface-control',0,'steady');
 const initial=run.snapshot(),layout=grandCrossingLayout(initial.bounds,BRIDGEBOUND_ANCHORS);
 const sampled=new Set();
 for(let i=0;i<1100;i++){
  const events=run.step({autoEngage:true}),snapshot=run.snapshot();
  if(snapshot.status!=='running')break;
  for(const a of snapshot.creatures){
   if(a.species!=='abyssCrawler'||!['climb','crest','land','retract'].includes(a.state))continue;
   const entry=layout.entries.find(e=>e.index===a.anchor);
   assert.ok(entry);assert.equal(a.targetable,false);assert.equal(a.attack,null);
   const age=snapshot.tick-a.stageTick;
   // Fixed cadence plus stage endpoints, never synthetic stage or position.
   if(age%6!==0&&age!==a.stageDuration-1)continue;
   const key=entry.side+':'+a.state+':'+age;
   if(sampled.has(key))continue;sampled.add(key);
   const frame=sampleBridgeboundIngress(snapshot,a.id,entry);
   assert.ok(frame,'actual ingress frame rejected');assert.equal(frame.anchor,a.anchor);
   visit({snapshot,events,frame,entry,layout});
  }
 }
}
test('actual G15 ingress: paired classic and tapered pads on identical solved frames and exact world geometry',()=>{
 const rigs=['classic','tapered'].map(ingressContactProfile=>createBridgeboundCrawler(THREE,mergeGeometries,{ingressContactProfile}));
 const rows=new Map();let solids=null,frames=0;
 try{
  replayIngressControl(({snapshot,frame,entry,layout})=>{
   solids??=crossingArtSolids(layout);frames++;
   const key=entry.side+':'+frame.state;
   const row=rows.get(key)??{side:entry.side,stage:frame.state,frames:0,classic:{frames:0,area:0,maxArea:0,pairs:0},tapered:{frames:0,area:0,maxArea:0,pairs:0}};row.frames++;rows.set(key,row);
   for(let i=0;i<rigs.length;i++){
    const rig=rigs[i],stats=row[i===0?'classic':'tapered'];
    assert.equal(rig.update(frame),true);assert.deepEqual(rig.root.position.toArray(),frame.root);
    rig.root.updateMatrixWorld(true);
    // Each mesh end position remains the exact B solved endpoint, independent of art profile.
    for(const [kind,list] of [['arm',frame.arms],['leg',frame.legs]])for(let j=0;j<list.length;j++){
     const end=rig.root.getObjectByName('crawler-'+kind+'-'+j+'-end'),world=end.getWorldPosition(new THREE.Vector3());
     assert.ok(world.distanceTo(new THREE.Vector3(...list[j].end))<1e-8);
    }
    const m=measureCrossingSurfaceIntrusions(THREE,rig.root,solids),area=m.solidHits.reduce((n,h)=>n+h.area,0);
    assert.ok(m.triangles>0&&Number.isFinite(area));stats.frames+=Number(area>1e-8);stats.area+=area;stats.maxArea=Math.max(stats.maxArea,area);stats.pairs+=m.solidHits.reduce((n,h)=>n+h.trianglePairs,0);
   }
   assert.equal(snapshot.bounds.minZ,layout.bounds.minZ);
  });
  assert.ok(frames>20);for(const side of ['north','south'])for(const stage of ['climb','crest','land'])assert.ok(rows.has(side+':'+stage),'missing actual '+side+':'+stage);
  console.log('G16_C_INGRESS_SURFACE_CONTROL '+JSON.stringify({frames,rows:[...rows.values()]}));
 }finally{for(const rig of rigs)rig.dispose();}
});
test('tapered profile explicit and default unchanged; invalid option rejected',()=>{
 assert.throws(()=>createBridgeboundCrawler(THREE,mergeGeometries,{ingressContactProfile:'unknown'}),RangeError);
 const a=createBridgeboundCrawler(THREE,mergeGeometries),b=createBridgeboundCrawler(THREE,mergeGeometries,{ingressContactProfile:'classic'});
 try{assert.equal(a.root.children.length,b.root.children.length);assert.equal(a.root.visible,false);}finally{a.dispose();b.dispose();}
});
