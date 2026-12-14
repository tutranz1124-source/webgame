import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createWarriorPresentation} from './guarded-warrior-host.mjs';
import {createFatalPresentation} from './guarded-fatal-host.mjs';
test('actual A22 host pairs preserve receipts, protected pose, reduced motion, reset and disposal',()=>{
 const total={frames:0,active:0,changed:0,contacts:0,deaths:0};
 for(const [profile,element] of [['baseline','fire'],['masteryTrial','earth']])for(const reduced of [false,true]){
  const scene=new THREE.Scene(),id='guarded-host-'+profile+'-'+reduced,run=new BridgeboundRun(id,0,'breach','riposte',profile),control=new BridgeboundRun(id,0,'breach','riposte',profile);
  const models=['weighted','guarded'].map(motionProfile=>createWarriorPresentation(THREE,scene,R,{reduced,artProfile:'abyssForged',motionProfile}));
  const fatal=createFatalPresentation(THREE,scene,{reduced,artProfile:'abyssForged',motionProfile:'guarded'});
  let rx=null;
  try{for(const m of models)m.step(run.snapshot(),null);fatal.step(null,run.snapshot(),[],[]);
   for(let i=0;i<12000;i++){
    const before=run.snapshot(),skill=before.skills.find(k=>k.available),input={movement:i<120?{x:0,y:i<60?-1:1}:undefined,autoEngage:true,...(skill?{purchase:{runId:id,skillId:skill.id}}:before.attunementAvailable?{attune:{runId:id,element}}:{})};
    const events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
    const r=advanceBridgeboundReactions(rx,s,events);assert.ok(r&&!r.gap);rx=r.state;
    fatal.step(before,s,events,models[1].poseRows());for(const m of models)m.step(s,rx);
    const [a,b]=models.map(m=>m.diagnostics());for(const k of ['attackId','windowId','reactionEventId','visible','contactFrames','reactionFrames'])assert.equal(a[k],b[k]);
    assert.deepEqual(models[0].root.position.toArray(),models[1].root.position.toArray());
    if(s.status!=='running'){assert.equal(fatal.diagnostics().heroCaptured,1);total.deaths++;break;}
    const [p,q]=models.map(m=>m.poseRows()[0].frame);assert.deepEqual(p.body,q.body);assert.deepEqual(p.legs,q.legs);assert.equal(p.heading,q.heading);
    const attack=s.player.attack,protectedPose=attack&&(attack.phase!=='windup'||attack.windowId!==0||s.tick-attack.startTick>=4);
    if(reduced||protectedPose)assert.deepEqual(p.arms,q.arms);
    if(!reduced){total.active+=Number(q.gait.active);total.changed+=Number(JSON.stringify(p.arms)!==JSON.stringify(q.arms));}
    for(const e of events)if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){assert.equal(q.attackId,e.attackId);assert.equal(q.windowId,e.windowId);total.contacts++;}
    total.frames++;if(i%120===0){models[1].step(s,rx);assert.deepEqual(models[1].diagnostics(),b);}
   }
   const fresh=new BridgeboundRun(id+'-retry',0).snapshot();fatal.reset();for(const m of models){m.step(fresh,null);assert.equal(m.diagnostics().frames,1);}
  }finally{fatal.dispose();for(const m of models)m.dispose();}
  assert.equal(scene.children.length,0);
 }
 assert.ok(total.frames&&total.active&&total.changed&&total.contacts);console.log('G15_D_GUARDED_HOST '+JSON.stringify(total));
});
