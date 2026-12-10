import test from 'node:test';
import assert from 'node:assert/strict';
import {createEvolutionHost,validEvolutionReceipt,releaseOutline,SEGMENTS,createEvolutionEffects} from './evolution-host.mjs';
import {specializationCards,chooseUpgrade,buyUpgrade} from '../ui/specialization-ui.mjs';
const targets=Array.from({length:5},(_,id)=>({id,x:id,y:0,hpDamage:0}));
const e={id:1,born:1,x:10,y:20,weapon:'tendril',phase:'release',angle:0,radius:112,halfAngle:Math.PI/6,specialization:'forked-tendril',targets};
test('A3 exact forked targets accepted, wrong specialization and duplicate targets rejected',()=>{assert.ok(validEvolutionReceipt(e,1));assert.equal(validEvolutionReceipt({...e,specialization:'long-tendril'},1),false);assert.equal(validEvolutionReceipt({...e,specialization:'dense-spikes'},1),false);assert.equal(validEvolutionReceipt({...e,targets:[targets[0],targets[0]]},1),false);assert.equal(validEvolutionReceipt(e,.9),false);});
test('independent cue channel drains once and preserves absorbed amount without additional hit',()=>{const h=createEvolutionHost(),s={elapsed:1,membraneShield:4,maxMembraneShield:16,drainEvolutionCues:()=>[e,e,{id:2,born:1,x:10,y:20,weapon:'membrane',phase:'absorb',absorbed:4}]};assert.equal(h.sample(s).length,2);assert.equal(h.response(s).receipts[0],e);assert.equal(h.response(s).shield,4);assert.equal(h.releases().length,1);assert.equal(h.sample(s).length,0);s.elapsed=1.3;h.sample(s);assert.equal(h.releases().length,0);h.reset();s.elapsed=1;assert.equal(h.sample(s).length,2);s.runResult={};h.sample(s);assert.equal(h.releases().length,0);});
test('legacy host without evolution drain is neutral',()=>{const h=createEvolutionHost();assert.deepEqual(h.sample({elapsed:1}),[]);assert.deepEqual(h.releases(),[]);});
test('world outline uses authoritative radius and sector endpoints, not target positions',()=>{const p=releaseOutline(e,[]);assert.equal(p.length,(SEGMENTS+2)*6);assert.ok(Math.abs(Math.hypot(p[0]-10,p[2]-20)-112)<1e-8);assert.ok(Math.abs(p[2]-20+56)<1e-8);assert.equal(p.at(-6),10);assert.equal(releaseOutline({...e,halfAngle:Math.PI},[]).length,SEGMENTS*6);});
test('two fixed buffers render bounded releases and clear/dispose',()=>{const resources=[],nodes=[];class R{constructor(){resources.push(this);this.n=0;}dispose(){this.n++;}}class G extends R{setAttribute(k,v){this[k]=v;}setDrawRange(a,b){this.count=b;}}class A{constructor(array){this.array=array;}setUsage(){return this;}}class L{constructor(geometry,material){this.geometry=geometry;this.material=material;}}const THREE={BufferGeometry:G,BufferAttribute:A,LineBasicMaterial:R,LineSegments:L,DynamicDrawUsage:1},scene={add(n){nodes.push(n);},remove(n){nodes.splice(nodes.indexOf(n),1);}};const rig=createEvolutionEffects({THREE,scene});assert.equal(rig.sync(Array(100).fill(e)),24);assert.equal(nodes[0].geometry.count,24*(SEGMENTS+2)*2);assert.equal(nodes[1].visible,false);assert.equal(rig.sync([e],true),0);assert.ok(nodes.every(n=>!n.visible));rig.dispose();rig.dispose();assert.equal(nodes.length,0);assert.ok(resources.every(r=>r.n===1));});
const choice={id:'bone',cost:84,specializationOptions:[{id:'dense-spikes',name:'Dense Spikes',description:'+25% damage; radius 80'},{id:'expanding-spikes',name:'Expanding Spikes',description:'Radius 120; −20% damage'}]};
const card={tag:'Gold upgrade',rank:'Rank 2 → 3',description:'Core quote',confirmation:'Core quote'};
test('specializations display exact alternatives and same quote price, no generic default',()=>{const rows=specializationCards(choice,card);assert.deepEqual(rows.map(r=>r.id),['dense-spikes','expanding-spikes']);assert.equal(rows[0].card.title,'Dense Spikes · 84 Gold');assert.equal(rows[1].card.description,choice.specializationOptions[1].description);assert.equal(specializationCards({...choice,specializationOptions:[]},card).length,0);assert.equal(specializationCards({},card)[0].id,undefined);});
test('XP and Gold pass exact chosen IDs and reject absent, stale and wrong alternatives',()=>{const offer={id:5,choices:[choice]},calls=[],sim={progression:{offer},shopOpen:true,shopOffers:[choice],choose(...a){calls.push(a);return true;},buyShopUpgrade(...a){calls.push(a);return true;}};assert.equal(chooseUpgrade(sim,offer,choice,undefined,undefined),false);assert.equal(buyUpgrade(sim,choice,'long-tendril'),false);assert.equal(chooseUpgrade(sim,offer,choice,undefined,'dense-spikes'),true);assert.deepEqual(calls[0],[5,'bone',true,undefined,'dense-spikes']);assert.equal(buyUpgrade(sim,choice,'expanding-spikes'),true);assert.deepEqual(calls[1],[choice,true,'expanding-spikes']);sim.progression.offer={...offer};sim.shopOffers=[];assert.equal(chooseUpgrade(sim,offer,choice,undefined,'dense-spikes'),false);assert.equal(buyUpgrade(sim,choice,'dense-spikes'),false);assert.equal(calls.length,2);});

test('defensive-only release accepted only with real interception metadata',()=>{assert.ok(validEvolutionReceipt({...e,targets:[],intercepted:{projectileId:7,x:40,y:50}},1));assert.equal(validEvolutionReceipt({...e,targets:[]},1),false);assert.equal(validEvolutionReceipt({...e,intercepted:{projectileId:7,x:NaN,y:50}},1),false);});

test('A5.1 exact wide lash accepts one extra target only at installed rank five',()=>{
 for(const [specialization,cap] of [[undefined,4],['long-tendril',3],['forked-tendril',6]]){
  const row={...e,specialization,capstone:'wide-lash',halfAngle:Math.PI/4,targets:Array.from({length:cap},(_,id)=>({id,x:id,y:0,hpDamage:1}))};
  assert.ok(validEvolutionReceipt(row,1,{tendril:5}));assert.equal(validEvolutionReceipt(row,1,{tendril:4}),false);assert.equal(validEvolutionReceipt(row,1),false);
  assert.equal(validEvolutionReceipt({...row,halfAngle:Math.PI/6},1,{tendril:5}),false);
  assert.equal(validEvolutionReceipt({...row,targets:[...row.targets,{id:90,x:0,y:0,hpDamage:0}]},1,{tendril:5}),false);
  assert.equal(validEvolutionReceipt({...row,capstone:undefined},1,{tendril:5}),false);
 }
});
test('spike ring retains actual inner radius with strict metadata and bounded double outline',()=>{
 const ring={...e,weapon:'bone',specialization:'dense-spikes',capstone:'spike-ring',radius:108,innerRadius:80,halfAngle:Math.PI};
 assert.ok(validEvolutionReceipt(ring,1,{bone:5}));for(const innerRadius of [undefined,0,108,109,NaN])assert.equal(validEvolutionReceipt({...ring,innerRadius},1,{bone:5}),false);
 assert.equal(validEvolutionReceipt({...ring,capstone:undefined},1,{bone:5}),false);assert.equal(validEvolutionReceipt({...ring,weapon:'tendril'},1,{tendril:5}),false);
 assert.equal(validEvolutionReceipt({id:1,born:1,x:0,y:0,weapon:'membrane',phase:'absorb',absorbed:2,capstone:'spike-ring'},1,{membrane:5}),false);
 const points=releaseOutline(ring,[]);assert.equal(points.length,SEGMENTS*2*6);assert.ok(Math.abs(Math.hypot(points[SEGMENTS*6]-ring.x,points[SEGMENTS*6+2]-ring.y)-80)<1e-8);
 const host=createEvolutionHost(),sim={elapsed:1,progression:{bone:5},drainEvolutionCues:()=>[ring]};assert.equal(host.sample(sim)[0],ring);assert.equal(host.sample(sim).length,0);
});
test('24 spike ring outlines fit one fixed bone batch, no second release or extra mesh',()=>{
 const nodes=[];class G{setAttribute(){}setDrawRange(a,b){this.count=b;}dispose(){}}class A{constructor(array){this.array=array;}setUsage(){return this;}}class L{constructor(geometry,material){this.geometry=geometry;this.material=material;}}class M{dispose(){}}
 const rig=createEvolutionEffects({THREE:{BufferGeometry:G,BufferAttribute:A,LineBasicMaterial:M,LineSegments:L,DynamicDrawUsage:1},scene:{add(n){nodes.push(n);},remove(n){nodes.splice(nodes.indexOf(n),1);}}});
 const ring={...e,weapon:'bone',capstone:'spike-ring',radius:108,innerRadius:80,halfAngle:Math.PI};
 assert.equal(rig.sync(Array(100).fill(ring)),24);assert.equal(nodes.length,2);assert.equal(nodes[1].geometry.count,24*SEGMENTS*4);assert.equal(rig.sync([ring],true),0);rig.dispose();assert.equal(nodes.length,0);
});
