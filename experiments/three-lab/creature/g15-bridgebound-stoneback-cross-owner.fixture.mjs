// G15B21 cross-owner acceptance only: exact C25 model is supplied on the review branch.
// No runtime rig, gameplay, host or geometry edits.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1,BRIDGEBOUND_ELITE,BRIDGEBOUND_ANCHORS} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundStonebackPresentation as advance,sampleStonebackHeavyDeath as death} from './animation/bridgebound-stoneback-presentation.mjs';
import {createBridgeboundStoneback} from './bridgebound-stoneback-model.mjs';

const neutralFeet=f=>[-1,1].map(side=>({side,target:[side*(8+1.5*f.brace),2.4,-7]}));
const options={eliteRules:BRIDGEBOUND_ELITE,ingressRules:BRIDGEBOUND_V1.ingress,anchors:BRIDGEBOUND_ANCHORS,neutralFeet};
const EPS=1e-6;
const vector=new THREE.Vector3(),box=new THREE.Box3();
function vertices(model,stats){
 model.root.updateMatrixWorld(true);
 let min=Infinity;
 model.root.traverse(o=>{
  if(!o.isMesh)return;
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
   vector.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
   assert.ok(vector.toArray().every(Number.isFinite));
   min=Math.min(min,vector.y);stats.vertices++;
  }
 });
 assert.ok(Number.isFinite(min));return min;
}
function feet(model,stance,stats,world=false){
 for(const f of stance.feet){
  const foot=model.root.getObjectByName('stoneback-leg-'+f.side+'-foot');assert.ok(foot);
  const error=foot.position.distanceTo(new THREE.Vector3(...f.target));
  stats.maxTargetError=Math.max(stats.maxTargetError,error);assert.ok(error<EPS);
  if(world&&f.locked){
   const drift=foot.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...f.anchor));
   stats.maxAnchorError=Math.max(stats.maxAnchorError,drift);assert.ok(drift<EPS);stats.locked++;
  }
  if(f.target[1]>2.4+EPS)stats.lifted++;
 }
}
function segments(model){
 for(const side of [-1,1])for(const [kind,lengths] of [['arm',[14,14]],['leg',[10,12]]]){
  for(const [i,part] of ['upper','lower'].entries()){
   const o=model.root.getObjectByName('stoneback-'+kind+'-'+side+'-'+part);
   assert.ok(Math.abs(o.scale.y-lengths[i])<EPS,kind+' '+part);
  }
 }
}
test('actual B20 lifecycle drives exact C25 active rig and fatal frozen targets',()=>{
 const stats={frames:0,ingressIntents:0,locked:0,lifted:0,captures:0,deathSamples:0,vertices:0,
  maxTargetError:0,maxAnchorError:0,minActiveY:Infinity,maxGroundError:0,reducedFrames:0,disposed:0};
 const scene=new THREE.Scene();
 for(const seed of [0,1,2])for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const id='cross-'+seed+'-'+element+'-'+reduced,run=new BridgeboundRun(id,seed,'breach'),control=new BridgeboundRun(id,seed,'breach');
  let state=null;const model=createBridgeboundStoneback(THREE);scene.add(model.root);
  try{
   for(let i=0;i<18000;i++){
    const b=run.snapshot(),skill=b.skills.find(k=>k.available);
    const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
    const events=run.step(input),s=run.snapshot();
    assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
    const r=advance(state,b,s,events,{...options,reduced});assert.ok(r);assert.equal(r.gap,false);state=r.state;
    stats.ingressIntents+=r.ingress.length;
    if(r.active.length){
     assert.equal(r.active.length,1);const row=r.active[0],before=JSON.stringify(row);
     assert.ok(row.stance);assert.ok(model.update(row.pose,row.stance));
     assert.equal(JSON.stringify(row),before);
     assert.deepEqual(model.root.position.toArray(),row.pose.root);assert.equal(model.root.rotation.y,row.pose.yaw);
     const min=vertices(model,stats);stats.minActiveY=Math.min(stats.minActiveY,min);assert.ok(min>=-1e-5);
     feet(model,row.stance,stats,true);segments(model);stats.frames++;if(reduced)stats.reducedFrames++;
    }else{assert.equal(model.update(null),false);assert.equal(model.root.visible,false);}
    for(const c of r.captured){
     stats.captures++;assert.ok(!r.active.some(x=>x.actorId===c.actorId));assert.ok(c.feet);
     const body=createBridgeboundStoneback(THREE);scene.add(body.root);
     try{
      for(const age of [0,12,27,54,69,84]){
       const d=death(c,age,{reduced});assert.ok(d);assert.equal(d.visible,age<84);
       // Reconstruct C25's exact stance identity from the frozen pose and local targets.
       const st={runId:d.pose.runId,actorId:d.pose.actorId,tick:d.pose.tick,root:d.pose.root,yaw:d.pose.yaw,feet:d.feet};
       const unchanged=JSON.stringify(d);assert.ok(body.update(d.pose,st));assert.equal(JSON.stringify(d),unchanged);
       feet(body,st,stats);segments(body);
       // Diagnostic host transform only: preserve yaw then apply local tilt and align actual mesh bounds.
       const tilt=new THREE.Quaternion().setFromEuler(new THREE.Euler(d.tilt.pitch,0,d.tilt.roll,'XYZ'));
       body.root.quaternion.multiply(tilt);body.root.updateMatrixWorld(true);
       const min=box.setFromObject(body.root,true).min.y;assert.ok(Number.isFinite(min));
       body.root.position.y-=min;
       const ground=vertices(body,stats);stats.maxGroundError=Math.max(stats.maxGroundError,Math.abs(ground));
       assert.ok(Math.abs(ground)<EPS);assert.equal(body.root.position.x,c.position.x);assert.equal(body.root.position.z,c.position.y);
       assert.ok(d.deathFade>=0&&d.deathFade<=1);stats.deathSamples++;
      }
     }finally{body.dispose();body.dispose();stats.disposed++;}assert.equal(scene.children.length,1);
    }
    if(s.status==='defeat')break;
   }
  }finally{model.dispose();}assert.equal(scene.children.length,0);
 }
 for(const k of ['frames','ingressIntents','locked','lifted','captures','deathSamples','reducedFrames'])assert.ok(stats[k]>0,k);
 assert.equal(stats.disposed,stats.captures);assert.equal(stats.deathSamples,stats.captures*6);
 console.log('G15_B21_C25_CROSS '+JSON.stringify(stats));
});
