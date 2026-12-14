import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createG16Diagnostic,createG16Run,R} from './g16-diagnostic.mjs';
for(const [policy,element,reduced] of [['balanced','fire',false],['manual','earth',true]])test('actual G16 300s '+policy+' '+element,()=>{const id='g16-native-'+policy,scene=new THREE.Scene(),session=createG16Diagnostic(THREE,scene,{runId:id,seed:0,policy,reduced}),control=createG16Run({runId:id,seed:0,policy});let s=session.snapshot(),offers=0,choices=0,contacts=0,ingress=0,manual=0,damage=0,heal=0;try{assert.deepEqual(s,control.snapshot());assert.equal(session.diagnostics().visual.world.area,96000);assert.equal(scene.children.filter(o=>o.name==='bridgebound-grand-crossing').length,1);for(let i=0;i<18000&&s.status==='running';i++){const skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>s.skills.some(k=>k.id===id&&k.available));const input={autoEngage:true,purchase:skill?{runId:s.runId,skillId:skill}:undefined,attune:s.attunementAvailable?{runId:s.runId,element}:undefined};const offer=s.g16.blessings.offer;let command;if(policy==='manual'&&offer){const choice=s.player.hp<70?'vitality':'fortitude';assert.equal(session.requestBlessing(choice),true);assert.equal(session.requestBlessing(choice),false);command={runId:id,sequence:offer.sequence,choice};}
 const ev=session.step(input);s=session.snapshot();assert.deepEqual(ev,control.step({...input,...(command?{blessing:command}:{})}));assert.deepEqual(s,control.snapshot());const d=session.diagnostics();assert.equal(d.visual.cursor,d.report.cursor);assert.equal(d.visual.cues.cursor,d.report.cursor);assert.ok(s.player.position.x>=s.bounds.minX+R.player.radius-1e-8&&s.player.position.x<=s.bounds.maxX-R.player.radius+1e-8);assert.ok(s.player.position.y>=s.bounds.minZ+R.player.radius-1e-8&&s.player.position.y<=s.bounds.maxZ-R.player.radius+1e-8);
 for(const e of ev){if(e.kind==='ingress'&&e.state==='active')ingress++;if(e.kind==='contact'&&e.hpDamage>0){contacts++;if(e.targetId===0)damage+=e.hpDamage;}if(e.kind==='blessingOffered'){offers++;assert.equal(e.tick,offers*1500);}if(e.kind==='blessingChosen'){choices++;heal+=e.actualHeal;assert.equal(e.hpAfter-e.hpBefore,e.actualHeal);manual+=Number(e.source==='manual');}}
 assert.equal(s.player.hp,100-damage+heal);
 if(s.tick===1499){session.pause('manual',true);control.setPaused(true);const frozen=session.snapshot();assert.deepEqual(session.step(),[]);assert.deepEqual(session.snapshot(),frozen);session.pause('manual',false);control.setPaused(false);s=session.snapshot();}
 }assert.equal(s.tick,18000);assert.equal(offers,12);assert.equal(choices,policy==='manual'?11:12);assert.ok(contacts>0&&ingress>0);if(policy==='manual')assert.equal(manual,11);const result=session.diagnostics();assert.equal(result.report.blessings.healed,heal);assert.equal(result.report.blessings.chosen,choices);assert.equal(result.visual.crawlerGait.compact,true);assert.ok(result.visual.crawlerGait.frames>0);console.log('G16_D_ACTUAL '+JSON.stringify({policy,element,tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,offers,choices,contacts,ingress,heal,damage,checkpoints:result.report.checkpoints,cues:result.visual.cues.accepted,crawlerGait:result.visual.crawlerGait}));}finally{session.dispose();}assert.equal(scene.children.length,0);});

// Exercise overlapping pause reasons and pending manual offer cleanup on an actual run.
test('actual G16 overlapping pause reasons and choice cleanup',()=>{const scene=new THREE.Scene(),session=createG16Diagnostic(THREE,scene,{runId:'g16-pause-overlap',seed:0,policy:'manual'});try{for(let i=0;i<1500;i++)session.step({autoEngage:true});const before=session.snapshot();assert.equal(before.tick,1500);assert.ok(before.g16.blessings.offer);assert.equal(session.requestBlessing('vitality'),true);session.pause('manual',true);session.pause('hidden',true);assert.equal(session.diagnostics().pendingBlessing,null);session.pause('manual',false);assert.deepEqual(session.step({autoEngage:true}),[]);assert.equal(session.snapshot().tick,1500);assert.equal(session.requestBlessing('vitality'),false);session.pause('hidden',false);assert.equal(session.requestBlessing('vitality'),true);const events=session.step({autoEngage:true});assert.equal(session.snapshot().tick,1501);assert.equal(events.filter(e=>e.kind==='blessingChosen').length,1);assert.equal(session.diagnostics().report.blessings.chosen,1);}finally{session.dispose();}assert.equal(scene.children.length,0);});

// Paired actual scene/core trajectory: identical input and events, different active crawler pose only.
test('actual G16 compact crawler host paired 300s control',()=>{const scenes=[new THREE.Scene(),new THREE.Scene()],sessions=scenes.map((scene,i)=>createG16Diagnostic(THREE,scene,{runId:'g16-gait-pair',seed:0,policy:'balanced',compactCrawler:i===1}));try{for(let tick=0;tick<18000;tick++){const s=sessions[0].snapshot();const skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>s.skills.some(k=>k.id===id&&k.available));const input={autoEngage:true,purchase:skill?{runId:s.runId,skillId:skill}:undefined,attune:s.attunementAvailable?{runId:s.runId,element:'fire'}:undefined};assert.deepEqual(sessions[0].step(input),sessions[1].step(input));assert.deepEqual(sessions[0].snapshot(),sessions[1].snapshot());}const [legacy,compact]=sessions.map(s=>s.diagnostics().visual.crawlerGait);assert.equal(sessions[1].snapshot().tick,18000);assert.equal(legacy.frames,compact.frames);assert.ok(legacy.frames>0);assert.equal(compact.armClamps,0);assert.equal(compact.legClamps,0);assert.ok(compact.maxFootStep<=legacy.maxFootStep+1e-8);console.log('G16_D_CRAWLER_PAIR '+JSON.stringify({legacy,compact}));}finally{sessions.forEach(s=>s.dispose());}for(const scene of scenes)assert.equal(scene.children.length,0);});

// Original vs calibrated gauntlet: verify equal snapshots excluding the explicit profile label.
test('actual calibrated host matches original-profile gauntlet control 300s',()=>{const scene=new THREE.Scene(),id='g16-calibrated-pair',session=createG16Diagnostic(THREE,scene,{runId:id}),control=createG16Run({runId:id,profile:'grandCrossing'});const norm=s=>({...s,g16:{...s.g16,profile:'paired'}});try{assert.equal(session.snapshot().g16.profile,'grandCrossingHammerTrial');assert.equal(control.snapshot().g16.profile,'grandCrossing');for(let i=0;i<18000;i++){const s=session.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>s.skills.some(k=>k.id===id&&k.available));const input={autoEngage:true,purchase:skill?{runId:id,skillId:skill}:undefined,attune:s.attunementAvailable?{runId:id,element:'fire'}:undefined};assert.deepEqual(session.step(input),control.step(input));assert.deepEqual(norm(session.snapshot()),norm(control.snapshot()));}assert.equal(session.snapshot().tick,18000);assert.equal(session.snapshot().player.hp,86);assert.equal(session.diagnostics().visual.crawlerGait.legClamps,0);console.log('G16_D_CALIBRATED_PAIR '+JSON.stringify({tick:session.snapshot().tick,hp:session.snapshot().player.hp,xp:session.snapshot().xp,profile:session.snapshot().g16.profile}));}finally{session.dispose();}assert.equal(scene.children.length,0);});

// The browser consumes the same successfully presented snapshot and report, not a second reducer.
test('presented snapshot observer follows committed steps and never fires while paused',()=>{
 const scene=new THREE.Scene(),observed=[];
 const opts={runId:'presented-snapshot',seed:0,profile:'g17OpenCrossing'};
 const session=createG16Diagnostic(THREE,scene,{...opts,onPresentedSnapshot:s=>observed.push(s)}),control=createG16Run(opts);
 try{
  assert.equal(observed.length,0);assert.deepEqual(session.snapshot(),control.snapshot());
  for(let i=0;i<120;i++){
   if(i===40){session.pause('manual',true);control.setPaused(true);assert.deepEqual(session.step(),[]);assert.equal(observed.length,i);assert.deepEqual(session.snapshot(),control.snapshot());session.pause('manual',false);control.setPaused(false);}
   const input={autoEngage:i>=60,...(i<60?{movement:{x:1,y:0}}:{})};
   assert.deepEqual(session.step(input),control.step(input));assert.equal(observed.length,i+1);
   const s=observed.at(-1),d=session.diagnostics();assert.deepEqual(s,control.snapshot());assert.deepEqual(s,session.snapshot());
   assert.equal(d.report.tick,s.tick);assert.equal(d.report.hp,s.player.hp);assert.equal(d.report.xp,s.xp);assert.equal(d.report.cursor,d.visual.cursor);
  }
  assert.equal(observed[0].tick,1);assert.equal(observed.at(-1).tick,120);
 }finally{session.dispose();}assert.equal(scene.children.length,0);
});

test('session command gate uses committed state, public snapshot remains independent',()=>{
 const scene=new THREE.Scene(),opts={runId:'g16-command-cache',seed:0,policy:'manual'};
 let observed=null;
 const session=createG16Diagnostic(THREE,scene,{...opts,onPresentedSnapshot:s=>{observed=s;}}),control=createG16Run(opts);
 try{
  for(let i=0;i<1500;i++){assert.deepEqual(session.step({autoEngage:true}),control.step({autoEngage:true}));}
  const s=session.snapshot();assert.deepEqual(s,control.snapshot());assert.ok(s.g16.blessings.offer);
  // The external read must remain a different object from the observer's read-only view.
  assert.notEqual(s,observed);assert.notEqual(s.g16.blessings.offer,observed.g16.blessings.offer);
  assert.equal(session.requestBlessing('vitality'),true);
  const command={runId:opts.runId,sequence:control.snapshot().g16.blessings.offer.sequence,choice:'vitality'};
  assert.deepEqual(session.step({autoEngage:true}),control.step({autoEngage:true,blessing:command}));
  assert.deepEqual(session.snapshot(),control.snapshot());
  session.pause('manual',true);control.setPaused(true);
  assert.deepEqual(session.snapshot(),control.snapshot());assert.deepEqual(session.step(),[]);
  session.pause('manual',false);control.setPaused(false);
  assert.deepEqual(session.step({autoEngage:true}),control.step({autoEngage:true}));
  assert.deepEqual(session.snapshot(),control.snapshot());
 }finally{session.dispose();}
 assert.equal(scene.children.length,0);
});
