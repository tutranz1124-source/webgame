import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun,BRIDGEBOUND_V1 as R} from '../src/core/bridgebound.ts';
import {advanceBridgeboundReactions} from '../experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
import {createWarriorPresentation} from './warrior-presentation.mjs';
import {createFatalPresentation} from './fatal-presentation.mjs';
test('actual A20 motion opt-in preserves root, contacts, receipts, terminal art and retry',()=>{
 const totals={frames:0,contacts:0,second:0,turns:0,changed:0,deaths:0,maxYaw:0};
 for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const scene=new THREE.Scene(),id='motion-'+element+'-'+reduced,run=new BridgeboundRun(id,0),control=new BridgeboundRun(id,0),base=createWarriorPresentation(THREE,scene,R,{reduced,artProfile:'abyssForged'}),next=createWarriorPresentation(THREE,scene,R,{reduced,artProfile:'abyssForged',motionProfile:'weighted'}),fatal=createFatalPresentation(THREE,scene,{reduced,artProfile:'abyssForged',motionProfile:'weighted'});
  let rx=null;try{
   base.step(run.snapshot(),null);next.step(run.snapshot(),null);fatal.step(null,run.snapshot(),[],[]);
   for(let i=0;i<24000;i++){
    const b=run.snapshot(),skill=b.skills.find(k=>k.available),input={movement:i<120?{x:0,y:i<60?-1:1}:undefined,autoEngage:i<10800,purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
    const ev=run.step(input),s=run.snapshot();assert.deepEqual(ev,control.step(input));assert.deepEqual(s,control.snapshot());
    const r=advanceBridgeboundReactions(rx,s,ev);assert.ok(r&&!r.gap);rx=r.state;
    fatal.step(b,s,ev,next.poseRows());base.step(s,rx);next.step(s,rx);const d=next.diagnostics(),old=base.diagnostics();
    assert.deepEqual(next.root.position.toArray(),base.root.position.toArray());assert.equal(d.visible,old.visible);assert.equal(d.attackId,old.attackId);assert.equal(d.windowId,old.windowId);assert.equal(d.reactionEventId,old.reactionEventId);
    if(s.status==='running'){
     totals.frames++;const q=next.poseRows()[0].frame,p=base.poseRows()[0].frame;
     assert.equal(d.motionProfile,'weighted');assert.equal(d.bootProfile,'compact');assert.ok(q.locomotion);assert.equal(old.locomotion,null);
     if(JSON.stringify(q.arms)!==JSON.stringify(p.arms))totals.changed++;
     if(q.locomotion.turningWindup)totals.turns++;totals.maxYaw=Math.max(totals.maxYaw,Math.abs(q.locomotion.angularStep));
     if(s.player.attack&&s.player.attack.phase!=='windup'){const h=s.player.attack.heading;assert.ok(Math.abs(Math.atan2(Math.sin(q.heading-Math.atan2(h.x,h.y)),Math.cos(q.heading-Math.atan2(h.x,h.y))))<1e-8);}
     for(const e of ev)if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0){assert.equal(q.attackId,e.attackId);assert.equal(q.windowId,e.windowId);totals.contacts++;if(e.windowId===1)totals.second++;}
     assert.ok([...q.arms,...q.legs].every(l=>[...l.root,...l.joint,...l.end].every(Number.isFinite)));
    }
    if(i%120===0){next.step(s,rx);assert.deepEqual(next.diagnostics(),d);}
    if(s.status==='defeat'){assert.equal(fatal.diagnostics().heroCaptured,1);assert.ok(scene.getObjectByName('bridgebound-fallen-warrior'));for(let j=0;j<12;j++)fatal.advanceTerminal(.1);assert.deepEqual(run.snapshot(),s);totals.deaths++;break;}
   }
   const fresh=new BridgeboundRun(id+'-retry',0).snapshot();fatal.reset();next.step(fresh,null);assert.equal(next.diagnostics().frames,1);assert.equal(next.diagnostics().motionProfile,'weighted');
  }finally{fatal.dispose();next.dispose();base.dispose();}
  assert.equal(scene.children.length,0);
 }
 assert.ok(totals.frames&&totals.contacts&&totals.second&&totals.turns&&totals.changed&&totals.deaths);console.log('G15_D_WEIGHTED_HOST '+JSON.stringify(totals));
});
