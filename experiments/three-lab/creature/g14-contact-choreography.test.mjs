import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleContactChoreography as sample,CONTACT_FOLLOW_THROUGH as life} from './animation/contact-choreography.mjs';
import {sampleImpactAngles} from '../impact.mjs';
const impact={id:7,target:-1,born:1,amount:5,dx:1,dy:0,dead:false,kind:'slap'};
const receipt={id:2,actorId:42,targetId:-1,born:1,x:0,y:0,target:{x:10,y:0},heading:Math.PI/2,hpDamage:5,impactId:7,fatal:false};
const base={enabled:true,actorId:42,time:1,heading:0,ordinaryContacts:[receipt],impacts:[impact]};
const off={strike:null,reaction:null};
test('ordinary enemy follow-through requires exact accepted contact and never invents windup',()=>{
 const before=JSON.stringify(base);
 assert.equal(sample(base).strike.receiptId,2);
 assert.equal(sample(base).reaction,null);
 for(const patch of [{enabled:false},{reduced:true},{quiet:true},{terminal:true},{emerging:true},{specialAction:true},{actorId:43},{time:.99},{time:1+life+.001},{impacts:[]},{ordinaryContacts:[receipt,receipt]},{impacts:[impact,impact]}])assert.deepEqual(sample({...base,...patch}),off);
 for(const change of [{hpDamage:6},{impactId:8},{heading:0},{targetId:4},{fatal:true},{target:{x:0,y:0}}])assert.deepEqual(sample({...base,ordinaryContacts:[{...receipt,...change}]}),off);
 assert.equal(JSON.stringify(base),before);
});
test('shield contact animates attacker only; actual HP impact selects one victim reaction',()=>{
 const shield={...receipt,hpDamage:0,impactId:null};
 assert.ok(sample({...base,ordinaryContacts:[shield],impacts:[]}).strike);
 assert.deepEqual(sample({...base,actorId:-1,ordinaryContacts:[shield],impacts:[]}),off);
 const player=sample({...base,actorId:-1});
 assert.deepEqual(player.reaction,{impactId:7,...sampleImpactAngles(impact,1,0)});
 assert.equal(player.strike,null);
 const victim={...impact,id:8,target:42,amount:20,dx:0,dy:1};
 const enemy=sample({...base,impacts:[impact,victim]});
 assert.ok(enemy.strike);assert.deepEqual(enemy.reaction,{impactId:8,...sampleImpactAngles(victim,1,0)});
 assert.deepEqual(sample({...base,actorId:-1,impacts:[{...impact,dead:true}]}),off);
 assert.deepEqual(sample({...base,actorId:-1,impacts:[impact,impact]}),off);
 assert.equal(sample({...base,actorId:-1,time:1.23}).reaction,null);
});
test('eight headings and fixed-clock recovery are bounded and frame-rate independent',()=>{
 let frames=0;
 for(let a=0;a<8;a++)for(let h=0;h<8;h++){
  const angle=a*Math.PI/4,r={...receipt,heading:angle,target:{x:10*Math.sin(angle),y:10*Math.cos(angle)}};
  let prev=1;
  for(let j=0;j<48;j++){
   const p={...base,heading:h*Math.PI/4,time:1+life*j/48,ordinaryContacts:[r]};
   const s=sample(p).strike;assert.ok(s);assert.ok(s.weight<=prev+1e-12);prev=s.weight;
   assert.ok(Math.abs(s.pitch)<=.16&&Math.abs(s.roll)<=.12&&Math.abs(s.armForward)<=6&&Math.abs(s.armSide)<=4&&s.armLift<=3);
   assert.deepEqual(sample(p),sample(p));frames++;
  }
  assert.deepEqual(sample({...base,time:1+life+.001,ordinaryContacts:[r]}),off);
 }
 assert.equal(frames,3072);
});
