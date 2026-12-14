import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createThreeStarterReview,earnedStarterIntent} from './g16-three-starter.mjs';
import {createG16Run} from './g16-diagnostic.mjs';
import {g16DefenseReceipt} from './g16-defense-receipt.mjs';
import {createWeaponTipTrails} from './g17-weapon-tip-trails.mjs';
import {createRenaissanceReport} from './renaissance-model.mjs';
for(const weaponId of ['dualBlades','claws'])test('actual authored trail lifecycle '+weaponId,()=>{
 const scene=new THREE.Scene(),opts={weaponId,profile:'g17OpenCrossing',runId:'trail-'+weaponId},h=createThreeStarterReview(THREE,scene,opts),c=createG16Run(opts);let seen=0;
 try{for(let i=0;i<4500;i++){const input={autoEngage:true,...earnedStarterIntent(h.snapshot())},ev=h.step(input);assert.deepEqual(ev,c.step(input));assert.deepEqual(h.snapshot(),c.snapshot());const d=h.diagnostics().visual.warrior.tipTrails;assert.ok(d.maxPoints<=6);assert.equal(d.tipCount,weaponId==='dualBlades'?2:6);seen+=Number(d.active>0);}
 assert.ok(seen>0);console.log('G17_D_TIPS '+JSON.stringify({weaponId,seen,trail:h.diagnostics().visual.warrior.tipTrails}));}finally{h.dispose();}assert.equal(scene.children.length,0);
});
test('tip history uses actual local-to-world landmarks, reduced motion off and reset',()=>{
 const scene=new THREE.Scene(),parts=[new THREE.Group(),new THREE.Group()];parts.forEach(p=>scene.add(p));parts[0].position.set(10,20,30);
 const t=createWeaponTipTrails(THREE,scene,{weaponId:'dualBlades',parts}),s={runId:'tips',tick:0,status:'running'},f={weaponId:'dualBlades',attackId:1,windowId:0,phase:'windup'};
 try{t.update(s,f);parts[0].position.x=13;t.update({...s,tick:1},{...f,phase:'contact'});const line=scene.getObjectByName('g17-actual-weapon-tips').children[0],a=line.geometry.attributes.position;
 assert.ok(Math.abs(a.getX(0)-11.4)<1e-5&&Math.abs(a.getX(1)-14.4)<1e-5);assert.equal(a.getY(0),56);assert.equal(a.getZ(0),30);assert.equal(t.diagnostics().active,2);
 t.update({...s,tick:1},{...f,phase:'contact'});assert.equal(t.diagnostics().maxPoints,2);t.update({...s,tick:2},{...f,windowId:1});assert.equal(t.diagnostics().active,0);
 for(let tick=3;tick<=10;tick++){parts[0].position.x=tick;t.update({...s,tick},{...f,windowId:1,phase:'contact'});}
  assert.equal(t.diagnostics().maxPoints,6);assert.equal(line.geometry.drawRange.count,6);assert.ok(Math.abs(a.getX(0)-6.4)<1e-5&&Math.abs(a.getX(5)-11.4)<1e-5);
  t.update({...s,tick:11},{...f,phase:'recovery'});assert.equal(line.parent.visible,false);assert.equal(line.geometry.drawRange.count,0);const idle=a.version;
  t.update({...s,tick:12},{...f,phase:'recovery'});assert.equal(a.version,idle);
  t.reset();assert.equal(t.diagnostics().maxPoints,0);}finally{t.dispose();}
 const reduced=createWeaponTipTrails(THREE,scene,{weaponId:'dualBlades',parts,reduced:true});try{reduced.update(s,f);reduced.update({...s,tick:1},{...f,phase:'contact'});assert.equal(reduced.diagnostics().samples,0);}finally{reduced.dispose();}
 assert.equal(scene.children.length,2);
});
test('natural manual Earth Fortitude receipts reach actual host report and paired source cues',()=>{
 const scene=new THREE.Scene(),opts={runId:'defense-natural',profile:'grandCrossingHammerTrial',policy:'manual',seed:0},h=createThreeStarterReview(THREE,scene,opts),c=createG16Run(opts);let total=0,fortitude=0,grace=0,crawlers=0;
 try{for(let i=0;i<18000;i++){const s=h.snapshot(),offer=s.g16.blessings.offer,input={autoEngage:true,...earnedStarterIntent(s),...(s.attunementAvailable?{attune:{runId:s.runId,element:'earth'}}:{})};
 const choice=offer&&offer.sequence%2===1?'fortitude':null;if(choice)assert.equal(h.requestBlessing(choice),true);
 const ev=h.step(input),expected=c.step({...input,...(choice?{blessing:{runId:s.runId,sequence:offer.sequence,choice}}:{})});assert.deepEqual(ev,expected);assert.deepEqual(h.snapshot(),c.snapshot());
 for(const e of ev)if(e.kind==='contact'&&e.targetId===0){total+=e.mitigatedDamage;fortitude+=e.g16.blessingMitigation;grace+=e.g16.graceMitigation;if(g16DefenseReceipt(e)&&e.definitionId==='crawlerBite')crawlers++;}
 }const d=h.diagnostics();assert.ok(fortitude>0&&crawlers>0);assert.equal(d.report.totalMitigated,total);assert.equal(d.report.blessings.fortitude,fortitude);assert.equal(d.report.blessings.grace,grace);assert.equal(d.visual.paired.g16Accepted,crawlers);assert.equal(d.visual.paired.cursor,d.report.cursor);console.log('G17_D_DEFENSE '+JSON.stringify({total,fortitude,grace,crawlers,hp:h.snapshot().player.hp}));}finally{h.dispose();}assert.equal(scene.children.length,0);
});
test('actual G17 boxer fatal lifecycle with frozen core and matched art',()=>{
 const scene=new THREE.Scene(),h=createThreeStarterReview(THREE,scene,{profile:'g17OpenCrossing',runId:'boxer-fatal',policy:'manual'});try{for(let i=0;i<18000&&h.snapshot().status==='running';i++)h.step({autoEngage:false});const s=h.snapshot();assert.equal(s.status,'defeat');const row=()=>h.diagnostics().visual.fatal.rows.find(r=>r.actorId===0);assert.equal(row().artProfile,'boxer');for(let i=0;i<20;i++){h.advanceTerminal(.1);assert.deepEqual(h.snapshot(),s);assert.ok(Math.abs(row().floor)<1e-5);}assert.equal(row().finished,true);assert.equal(row().age,72);}finally{h.dispose();}assert.equal(scene.children.length,0);
});
