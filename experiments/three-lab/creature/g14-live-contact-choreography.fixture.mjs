import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../../../src/core/visual-combat.ts';
import {GoldWallet} from '../../../src/core/gold-economy.ts';
import {STEP} from '../../../src/core/feasibility.ts';
import {sampleContactChoreography as pose,CONTACT_FOLLOW_THROUGH as life} from './animation/contact-choreography.mjs';
const zero={x:0,y:0};
const start=(shield=false)=>{
 const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',pistonFist:true,starterWeapon:'pistonFist',cosmeticOnlyGold:true,pauseOnLevelUp:false},false,true,false);
 s.spawnTimer=1000;s.setPause('start',false);s.enemies=[{id:901,x:620,y:600,hp:10000}];
 if(shield){s.progression.membrane=1;s.membraneState={value:8,delay:0};}
 return s;
};
const read=(s)=>({ordinaryContacts:s.enemyContactReceiptWindow().receipts,impacts:s.impactReceiptWindow().receipts});
const sample=(s,actorId,patch={})=>pose({enabled:true,actorId,time:s.elapsed,heading:0,...read(s),...patch});
test('actual compact ordinary contact synchronizes source follow-through and player recoil',()=>{
 const s=start(),hp=s.hp;s.advance(STEP,zero);
 const [c]=s.enemyContactReceiptWindow().receipts;assert.ok(c&&c.hpDamage>0);assert.equal(c.hpDamage,hp-s.hp);
 assert.equal(sample(s,901).strike?.receiptId,c.id);assert.equal(sample(s,-1).reaction?.impactId,c.impactId);
 const first=sample(s,901).strike;assert.equal(first.weight,1);
 const motion=s.enemyMotionSnapshots[0];assert.equal(motion.actorId,901);assert.equal(motion.sampledAt,s.elapsed);
 const before=read(s);s.drainImpacts();assert.deepEqual(read(s),before);
 s.setPause('test',true);s.advance(.1,zero);assert.deepEqual(sample(s,901).strike,first);s.setPause('test',false);
 let prev=1,frames=0;
 while(s.elapsed-c.born<life){
  const v=sample(s,901).strike;assert.ok(v);assert.ok(v.weight<=prev+1e-12);prev=v.weight;frames++;
  assert.equal(s.hp,hp-c.hpDamage);s.advance(STEP,zero);
 }
 assert.ok(frames>5);assert.equal(sample(s,901).strike,null);assert.equal(sample(s,-1).reaction,null);
 assert.equal(s.enemyContactReceiptWindow().receipts.length,1);
});
test('actual shield-only and terminal contacts cannot invent a victim recoil',()=>{
 const s=start(true),hp=s.hp;s.advance(STEP,zero);const [c]=s.enemyContactReceiptWindow().receipts;
 assert.equal(c.hpDamage,0);assert.equal(c.impactId,null);assert.equal(s.hp,hp);
 assert.equal(sample(s,901).strike?.receiptId,c.id);assert.equal(sample(s,-1).reaction,null);
 assert.equal(sample(s,901,{reduced:true}).strike,null);
 const dead=start();dead.hp=1;dead.advance(STEP,zero);
 const [q]=dead.enemyContactReceiptWindow().receipts;assert.equal(q.fatal,true);
 assert.equal(sample(dead,-1).reaction,null);assert.equal(sample(dead,901,{terminal:true}).strike,null);
});
test('actual paired contact/impact windows are identical at matched fixed simulation time',()=>{
 function run(batch){
  const s=start();const samples=[];
  for(let i=0;i<24/batch;i++){
   s.advance(STEP*batch,zero);
   if((i+1)*batch%4===0)samples.push({time:s.elapsed,source:sample(s,901),victim:sample(s,-1),hp:s.hp,enemyHp:s.enemies[0].hp});
  }
  return samples;
 }
 const a=run(1),b=run(4);assert.equal(a.length,6);assert.ok(a.some(x=>x.source.strike&&x.victim.reaction));
 assert.deepEqual(a,b);
});
