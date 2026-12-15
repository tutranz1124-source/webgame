import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BossMechanics,bossStyle,bossPhase} from './g16-pins/a/src/core/bridgebound-g38-boss.ts';
import {G21Encounters} from './g16-pins/a/src/core/bridgebound-g21-encounters.ts';
import {createG16Run} from './g16-diagnostic.mjs';
import {bossPresentation,createCombatIdentityMarkers} from './g37-combat-identity-view.mjs';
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
