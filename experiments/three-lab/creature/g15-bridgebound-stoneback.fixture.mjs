import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_ELITE as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundStoneback as sample} from './animation/bridgebound-stoneback.mjs';
test('actual A09 elite intent preserves authority, phases, pause and control parity',()=>{
 const phases=new Set(),summary={starts:0,contacts:0,positive:0,bonuses:0,frames:0};
 for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const run=new BridgeboundRun('heavy-'+seed+'-'+element,seed,'breach'),control=new BridgeboundRun('heavy-'+seed+'-'+element,seed,'breach');
  let state=null;
  for(let i=0;i<18000;i++){
   const before=run.snapshot(),skill=before.skills.find(k=>k.available);
   const input={purchase:skill?{runId:before.runId,skillId:skill.id}:undefined,attune:before.attunementAvailable?{runId:before.runId,element}:undefined};
   const events=run.step(input),s=run.snapshot();
   assert.deepEqual(events,control.step(input));assert.deepEqual(s,control.snapshot());
   const a=s.creatures.find(a=>a.species==='stoneback');
   for(const e of events){
    if(e.kind==='attackStarted'&&e.attack.definitionId==='stonebackSlam')summary.starts++;
    if(e.kind==='contact'&&e.sourceId===a?.id){summary.contacts++;if(e.hpDamage>0)summary.positive++;}
    if(e.kind==='contact'&&e.recoveryBonus>0)summary.bonuses++;
   }
   if(a&&s.status==='running'){
    const opts={snapshot:s,actorId:a.id,rules},r=sample(state,opts);
    if(a.state!=='active'){assert.equal(r,null);state=null;}
    else{
     assert.ok(r);const f=r.frame;summary.frames++;phases.add(f.phase);
     assert.deepEqual(f.root,[a.position.x,0,a.position.y]);assert.equal(f.jawOpen,0);
     if(a.attack){assert.equal(f.attackId,a.attack.id);assert.equal(f.phase,a.attack.phase);assert.equal(f.yaw,Math.atan2(a.attack.heading.x,a.attack.heading.y));}
     const low=sample(state,{...opts,reduced:true}).frame;
     for(const k of ['brace','armRaise','slamDrive','recoveryExposure','stagger','step']){assert.ok(f[k]>=0&&f[k]<=1);assert.equal(low[k],f[k]*.45);}
     assert.deepEqual(sample(r.state,opts),r);state=r.state;
    }
   }else state=null;
   if(s.status==='defeat')break;
  }
 }
 for(const phase of ['windup','contact','followThrough','recovery'])assert.ok(phases.has(phase),phase);
 assert.ok(summary.starts>0&&summary.contacts>0&&summary.positive>0&&summary.bonuses>0);
 console.log('G15_B12_STONEBACK '+JSON.stringify({...summary,phases:[...phases]}));
});
