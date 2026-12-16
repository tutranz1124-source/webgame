import {WeaponChain} from './g16-pins/a/src/core/bridgebound-g42-chain.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {TimedCounter,timedCounterDamage} from './g16-pins/a/src/core/bridgebound-g41-counter.ts';
import {BossMechanics,bossStyle,bossPhase} from './g16-pins/a/src/core/bridgebound-g38-boss.ts';
import {inBlast,G21Encounters} from './g16-pins/a/src/core/bridgebound-g21-encounters.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {createCombatIdentityHud,bossPresentation,createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';
import {createG21Markers} from './g21-content-view.mjs';
const noop=()=>{},p={x:600,y:600},bounds={minX:330,maxX:870,minZ:460,maxZ:740};
test('boss families have distinct break thresholds, phases and commitment-safe exposure',()=>{
 const b=new BossMechanics(),events=[],emit=e=>events.push(e);
 const families=[[5,false,'bulwark',4,150],[10,false,'ravager',5,120],[15,false,'hexlord',6,120],[50,true,'guardian',8,90]];
 for(const [stage,guardian,style,threshold,duration] of families){
  assert.equal(bossStyle(stage,guardian),style);b.enter(stage,stage,guardian,100,100,emit);
  assert.equal(b.snapshot(0).find(x=>x.actorId===stage).threshold,threshold);
  for(let i=1;i<=threshold;i++){b.contact(stage,i,false,i);b.contact(stage,i,false,i);}
  assert.equal(b.snapshot(10).find(x=>x.actorId===stage).pending,true);
  assert.equal(b.exposedBonus(stage,10,100),0);
  assert.equal(b.ready(stage,20,emit),true);assert.equal(b.exposedBonus(stage,21,100),20);
  assert.equal(b.armor(stage,21,100),0);assert.equal(b.ready(stage,20+duration,emit),false);
  b.enter(stage,stage,guardian,60,100,emit);assert.equal(b.snapshot(200).find(x=>x.actorId===stage).phase,2);
  b.enter(stage,stage,guardian,30,100,emit);assert.equal(b.snapshot(200).find(x=>x.actorId===stage).phase,3);
  assert.ok(b.attackBonus(stage)>0);b.remove(stage);
 }
 assert.equal(b.snapshot(1000).length,0);assert.equal(bossPhase(61,100),1);assert.equal(bossPhase(31,100),2);
});
test('ultimate adds three poise once, opening armor and hazard alternation differ',()=>{
 const b=new BossMechanics();b.enter(1,5,false,100,100,noop);assert.equal(b.armor(1,1,100),6);
 b.contact(1,1,true,1);b.contact(1,1,true,2);assert.equal(b.snapshot(2)[0].poise,3);
 b.contact(1,2,false,3);assert.equal(b.ready(1,4,noop),true);assert.equal(b.armor(1,5,100),0);
 b.enter(2,10,false,60,100,noop);assert.equal(b.hazard(2),null);b.enter(2,10,false,30,100,noop);assert.equal(b.hazard(2),'guardianPulse');
 b.enter(3,15,false,60,100,noop);assert.equal(b.hazard(3),'guardianPulse');b.cast(3);assert.equal(b.hazard(3),'guardianRing');
 b.enter(4,50,true,60,100,noop);b.cast(4);assert.equal(b.hazard(4),'guardianPulse');b.enter(4,50,true,30,100,noop);assert.equal(b.hazard(4),'guardianRing');
});
test('ring collision matches annular warning including player radius; warning cancellation is safe',()=>{
 for(const [d,hit] of [[0,false],[17,false],[18,true],[50,true],[80,true],[81,false]]){
  const e=new G21Encounters(),events=[];let damage=0;
  assert.ok(e.cast(100,1,'guardianRing',p,{x:p.x+d,y:p.y},bounds,0,v=>events.push(v)));
  const h=e.snapshot()[0];assert.equal(h.innerRadius,30);assert.equal(h.radius,68);assert.equal(h.releaseTick,184);
  e.advance(183,{x:p.x+d,y:p.y},12,()=>true,()=>{damage++;return false;},v=>events.push(v));assert.equal(damage,0);
  e.advance(184,{x:p.x+d,y:p.y},12,()=>true,()=>{damage++;return false;},v=>events.push(v));assert.equal(damage,hit?1:0);assert.equal(e.snapshot().length,0);
  assert.equal(events.find(x=>x.kind==='g21HazardEnded').reason,hit?'hit':'miss');
 }
 const e=new G21Encounters(),events=[];e.cast(1,1,'guardianRing',p,p,bounds,0,noop);e.removeSource(1,v=>events.push(v));assert.equal(events[0].reason,'cancelled');
});
test('boss presentation prioritizes warning; pooled markers do not allocate per tick',()=>{
 const b={actorId:2,style:'hexlord',name:'Hollow Hexlord',description:'Phase mechanics',phase:3,poise:0,threshold:6,pending:false,exposed:false,enraged:true};
 const s={status:'running',tick:20,idle:{endless:true},creatures:[{id:2,state:'active',hp:25,maxHp:100,position:p}],bossMechanics:[b],player:{position:p},contentProgression:{hazards:[{sourceId:2,kind:'guardianRing',phase:'warning'}]}};
 assert.match(bossPresentation(s).instruction,/RING/);
 const scene=new THREE.Scene(),markers=createCombatIdentityMarkers(THREE,scene);markers.update(s);
 let count=0;scene.traverse(()=>count++);for(let i=0;i<100;i++)markers.update(s);
 let after=0;scene.traverse(()=>after++);assert.equal(count,after);markers.dispose();assert.equal(scene.children.length,0);
 const g=createG21Markers(THREE,scene);const hazard={...s.contentProgression.hazards[0],target:p,radius:68,innerRadius:30};
 g.update({...s,contentProgression:{abilities:[],hazards:[hazard]}});
 const donut=scene.getObjectByName('G21 objective and archetype markers').children.find(o=>o.visible&&o.geometry.type==='RingGeometry'&&o.scale.x===80);
 assert.ok(donut);assert.equal(donut.geometry.parameters.innerRadius,18/80);g.dispose();assert.equal(scene.children.length,0);
});
const camp={materials:20,attackRank:0,hpRank:0,goldRank:0},opts={runId:'g37-boss',seed:0,weaponId:'warGauntlets',profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:true,contentProgression:true,expeditionContent:true,idleProgression:true,camp,endless:true};
test('real frontier boss receives armor receipts and exposure without fake kills',()=>{
 const cp=JSON.parse(JSON.stringify(createG16Run(opts).checkpoint()));cp.idle.stage=5;cp.idle.cleared=4;cp.idle.progress=5;cp.idle.preset='manual';cp.idle.workshop={vitality:20,defense:20,regen:20};cp.hp=250;
 const r=createG16Run({...opts,policy:cp.policy,loadout:cp.loadout,checkpoint:cp});let phase=false,armor=false,cleared=false,cursor=0;
 for(let i=0;i<24000;i++){
  for(const e of r.step({autoEngage:true})){assert.equal(e.eventId,++cursor);if(e.kind==='bossPhase'&&e.style==='bulwark')phase=true;if(e.kind==='contact'&&e.bossArmorMitigation>0)armor=true;if(e.kind==='idleStage'&&e.cleared===5)cleared=true;}
  if(cleared)break;
 }
 assert.ok(phase);assert.ok(armor);assert.ok(cleared);assert.equal(r.snapshot().idle.stage,6);assert.equal(r.snapshot().bossMechanics.length,0);
 const legacy=createG16Run({...opts,endless:false});assert.equal(legacy.snapshot().bossMechanics,undefined);
});

test('break rewards a threatened dodge once, with capped gain and deferred exposure',()=>{
 const b=new BossMechanics(),boss=()=>b.snapshot(12)[0];
 b.enter(7,10,false,20,100,noop);
 for(const [id,result] of [[1,'hit'],[2,'cancelled'],[3,'miss']]){
  b.cast(7,id===3?null:id);b.resolveCast(7,id,result,10);b.resolveCast(7,id,'miss',11);
 }
 assert.equal(boss().poise,0);
 b.cast(7,4);b.resolveCast(7,3,'miss',11);assert.equal(boss().evadable,true);
 b.resolveCast(7,4,'miss',12);b.resolveCast(7,4,'miss',12);
 assert.equal(boss().poise,2);assert.equal(boss().dodgeGain,2);
 b.contact(7,1,false,12);b.contact(7,2,false,12);
 b.cast(7,5);b.resolveCast(7,5,'miss',12);
 assert.equal(boss().dodgeGain,1);assert.equal(boss().pending,true);assert.equal(boss().exposed,false);
 assert.equal(b.ready(7,13,noop),true);assert.equal(b.snapshot(72)[0].dodgeGain,0);
 b.cast(7,6);b.resolveCast(7,6,'miss',73);assert.equal(b.snapshot(73)[0].poise,0);
});
test('initial threat matches ring and pulse boundaries',()=>{
 for(const [d,expected] of [[17,false],[18,true],[80,true],[81,false]])
  assert.equal(inBlast({target:p,radius:68,innerRadius:30},{...p,x:p.x+d},12),expected);
 assert.equal(inBlast({target:p,radius:35},{...p,x:p.x+47},12),true);
 assert.equal(inBlast({target:p,radius:35},{...p,x:p.x+48},12),false);
});
test('inventory and details respond synchronously even between simulation frames',()=>{
 const nodes=new Map(),by=id=>{
  if(!nodes.has(id))nodes.set(id,{dataset:{},setAttribute(k,v){this[k]=v;}});
  return nodes.get(id);
 };
 createCombatIdentityHud({getElementById:by,querySelector:by}).reset();
 for(const [toggle,panel] of [['management-toggle','management-panel'],['progression-toggle','progression-details']]){
  for(const open of [true,false,true,false]){
   by(toggle).onclick();assert.equal(by(panel).hidden,!open);assert.equal(by(toggle)['aria-expanded'],String(open));
  }
 }
});

test('manual brace grants only one timed counter, expires and resets on retreat',()=>{
 const c=new TimedCounter();
 assert.equal(c.blocked(10,8),false);
 c.manualBrace(20,38);assert.equal(c.blocked(38,6),false);
 c.manualBrace(50,68);assert.equal(c.blocked(59,0),false);assert.equal(c.blocked(60,6),true);
 assert.equal(c.blocked(61,6),false);assert.ok(c.snapshot(61).ready);
 assert.equal(c.commit(239),true);assert.equal(c.commit(239),false);
 c.manualBrace(250,268);assert.equal(c.blocked(261,6),true);assert.equal(c.commit(441),false);
 c.manualBrace(450,468);c.blocked(451,2);c.reset();assert.equal(c.commit(452),false);
 assert.deepEqual([timedCounterDamage(2),timedCounterDamage(40),timedCounterDamage(200)],[1,10,25]);
 const b=new BossMechanics();b.enter(1,5,false,100,100,noop);b.contact(1,1,false,1,true);b.contact(1,1,false,2,true);assert.equal(b.snapshot(2)[0].poise,2);
});
test('timed guard in a real expedition rewards manual input without changing checkpoint state',()=>{
 const r=createG16Run({...opts,runId:'g41-manual'});
 let blocked=false,boosted=false;
 for(let i=0;i<24000;i++){
  const s=r.snapshot(),brace=s.contentProgression.abilities.find(a=>a.id==='brace');
  const threatened=s.creatures.some(a=>a.state==='active'&&a.attack?.targetId===0&&a.attack.contactTick>s.tick&&a.attack.contactTick-s.tick<=10);
  const cmds={autoEngage:true,...(i===0?{idle:{runId:s.runId,autoCast:false}}:{}),...(brace.ready&&threatened?{ability:{runId:s.runId,id:'brace'}}:{})};
  for(const e of r.step(cmds)){
   if(e.kind==='contact'&&e.targetId===0&&e.g21BraceMitigation>0)blocked=true;
   if(e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0&&e.timedCounterBonus>0){assert.ok(blocked);assert.ok(e.timedCounterBonus<=25);boosted=true;}
  }
  if(boosted)break;
 }
 assert.ok(blocked,'manual brace mitigated a real contact');assert.ok(boosted,'follow-up attack received the counter bonus');
 const cp=r.checkpoint();const restored=createG16Run({...opts,runId:cp.runId,policy:cp.policy,loadout:cp.loadout,checkpoint:cp});assert.equal(restored.snapshot().timedCounter.ready,false);
});

test('weapon chains have distinct timing, target and counter rules',()=>{
 const b=new WeaponChain('warGauntlets'),d=new WeaponChain('dualBlades'),c=new WeaponChain('claws');
 const hit=(w,t,id,target=1,counter=false,art=false,step=0,focus=0,guard=0)=>w.strike(t,id,target,50,counter,art,step,focus,guard);
 assert.equal(hit(b,1,1,1,true),0);assert.equal(hit(b,2,1),0);assert.equal(hit(b,3,2),14);
 hit(c,1,1);assert.equal(hit(c,5,2,2),0);assert.equal(hit(c,6,3,2),8);
 hit(d,1,1);hit(d,121,2);assert.equal(d.snapshot(121).count,1);
 hit(d,122,3,2,false,true,1,1);assert.equal(hit(d,252,4),21);
 assert.equal(hit(c,300,4,3,true,false,0,0,1),8);
 c.clear();assert.equal(c.snapshot(301).bonus,0);
});
test('expedition chains trigger in simulation and stay out of legacy mode',()=>{
 const run=createG16Run(opts);let landed=false;
 for(let i=0;i<12000&&!landed;i++)for(const e of run.step({autoEngage:true})){
  if(e.kind==='contact'&&e.chainBonus){assert.equal(e.sourceId,0);assert.ok(e.hpDamage>0);landed=true;}
 }
 assert.ok(landed);assert.equal(createG16Run({...opts,endless:false}).snapshot().weaponChain,undefined);
});
