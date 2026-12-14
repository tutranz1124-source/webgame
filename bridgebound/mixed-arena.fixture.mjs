import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {BridgeboundRun} from '../src/core/bridgebound.ts';
import {createMixedArena,mixedCameraFrame} from './mixed-arena.mjs';
test('actual A19 mixed scene, species separation, core parity, reset and disposal',()=>{
 const totals={frames:0,mixed:0,eliteActive:0,eliteIngress:0,eliteDeath:0,warnings:0,contacts:0,heavy:0,paired:0,elemental:0,signature:0};
 for(const element of ['fire','earth'])for(const reduced of [false,true]){
  const scene=new THREE.Scene(),id='mixed-'+element+'-'+reduced,run=new BridgeboundRun(id,0,'breach'),control=new BridgeboundRun(id,0,'breach'),arena=createMixedArena(THREE,scene,{reduced});
  try{
   arena.step(run.snapshot(),[]);let heavyCount=0,signatureCount=0;
   for(let i=0;i<24000;i++){
    const b=run.snapshot(),skill=b.skills.find(x=>x.available),input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
    const ev=run.step(input),s=run.snapshot();assert.deepEqual(control.step(input),ev);assert.deepEqual(control.snapshot(),s);
    arena.step(s,ev);const d=arena.diagnostics();totals.frames++;
    assert.equal(d.tick,s.tick);assert.equal(d.cursor,d.elite.cursor);
    assert.equal(d.cursor,d.paired.cursor);assert.equal(d.cursor,d.signature.cursor);assert.equal(d.cursor,d.elemental.cursor);assert.equal(d.cursor,d.heavy.cursor);
    const slams=ev.filter(e=>e.kind==='contact'&&e.definitionId==='stonebackSlam'&&e.hpDamage>0);
    heavyCount+=slams.length;signatureCount+=ev.filter(e=>e.kind==='signatureReleased').length;
    assert.equal(d.heavy.accepted,heavyCount);assert.equal(d.signature.releases,signatureCount);
    assert.ok(d.heavy.active<=8&&d.paired.active<=16&&d.elemental.instances<=48&&d.signature.active<=8);
    for(const e of slams)if(s.status==='running')assert.ok(d.heavy.rows.some(r=>r.eventId===e.eventId&&r.hpDamage===e.hpDamage));
    totals.heavy+=slams.length;totals.paired+=d.paired.active;totals.elemental+=d.elemental.active;totals.signature+=d.signature.active;
    const crawlerIds=new Set(s.creatures.filter(a=>a.species==='abyssCrawler'&&a.state!=='queued'&&s.status==='running').map(a=>a.id));
    assert.deepEqual(new Set(d.crawlerIds),crawlerIds);assert.ok(d.elite.actors.every(a=>!crawlerIds.has(a.actorId)));
    assert.ok(d.fatal.rows.every(a=>!d.elite.actors.some(e=>e.actorId===a.actorId)));
    assert.equal(scene.children.filter(o=>o.name==='bridgebound-stone-bridge').length,1);assert.equal(d.warrior.visible,s.status==='running');
    if(d.warrior.visible&&d.crawlers.visible&&d.elite.actors.some(a=>a.kind==='active'))totals.mixed++;
    for(const a of d.elite.actors)totals[a.kind==='active'?'eliteActive':a.kind==='ingress'?'eliteIngress':'eliteDeath']++;
    totals.warnings+=d.warning.rows.length;totals.contacts+=ev.filter(e=>e.kind==='contact'&&e.hpDamage>0).length;
    const c=mixedCameraFrame(s,1.4);assert.ok([...c.target,...c.position,c.distance].every(Number.isFinite));
    if(i%120===0){arena.step(s,ev);assert.deepEqual(arena.diagnostics(),d);}
    if(s.status==='defeat'){for(let j=0;j<15;j++)arena.advanceTerminal(.1);assert.deepEqual(run.snapshot(),s);break;}
   }
   arena.reset();assert.equal(arena.diagnostics().elite.live,0);assert.equal(arena.diagnostics().crawlers.visible,0);
   arena.step(new BridgeboundRun(id+'-retry',0,'breach').snapshot(),[]);assert.equal(arena.diagnostics().cursor,0);
  }finally{arena.dispose();arena.dispose();}
  assert.equal(scene.children.length,0);
 }
 for(const [k,v] of Object.entries(totals))assert.ok(v>0,k);console.log('G15_D_MIXED_ARENA '+JSON.stringify(totals));
});
