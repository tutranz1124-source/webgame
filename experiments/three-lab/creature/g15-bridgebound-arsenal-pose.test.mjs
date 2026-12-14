import test from 'node:test';
import assert from 'node:assert/strict';
// Synthetic rank-one timing inputs for the plain-JS native suite.
// The separate actual A29 fixture imports the authoritative TS roster.
const roster=Object.fromEntries([
 ['dualBlades','bladeCrossCut',14,10,52,14],['claws','clawRake',12,9,44,16],
 ['warhammer','hammerCrush',32,18,100,32],['chainWhip','chainArcLash',24,15,78,12],
 ['spear','spearThrust',20,12,70,22]
].map(([id,attackId,windup,followThrough,duration,damage])=>[id,{id,attackId,windup,followThrough,duration,damage}]));
import {sampleArsenalGripIntent as sample} from './animation/bridgebound-arsenal-pose.mjs';
const ids=Object.keys(roster).filter(id=>id!=='warGauntlets');
function snapshot(id,age){
 const w=roster[id],phase=age<w.windup?'windup':age===w.windup?'contact':age<=w.windup+w.followThrough?'followThrough':'recovery';
 return {mode:'bridgebound',version:1,runId:'r',tick:100+age,status:'running',weaponId:id,player:{position:{x:600,y:600},attack:{id:2,weaponId:id,definitionId:w.attackId,hand:null,doubleStrike:false,element:null,counterLeadTicks:0,startTick:100,contactTick:100+w.windup,endTick:100+w.duration,windowId:0,windows:[{windowId:0,tick:100+w.windup,damage:w.damage,hand:null}],phase,phaseStartTick:phase==='windup'?100:phase==='contact'?100+w.windup:phase==='followThrough'?101+w.windup:101+w.windup+w.followThrough,heading:{x:0,y:1}}}};
}
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
test('five distinct pose intents preserve contact, fixed grips and chain link lengths',()=>{
 const keys=new Set();
 for(const id of ids){
  const w=roster[id];
  for(let age=0;age<w.duration;age++){
   const s=snapshot(id,age),q=sample(s,roster),r=sample(s,roster,{reduced:true});assert.ok(q);assert.deepEqual(sample(s,roster),q);assert.deepEqual(q.targetSockets,r.targetSockets);assert.deepEqual(q.chainPoints,r.chainPoints);
   assert.equal(q.contact,age===w.windup);assert.equal(q.heading,0);
   for(const k of Object.values(q.targetSockets)){assert.ok(k.position.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...k.quaternion)-1)<1e-9);}
   if(id==='warhammer'||id==='spear')assert.ok(Math.abs(distance(q.targetSockets.right.position,q.targetSockets.left.position)-(id==='spear'?14:9))<1e-9);
   if(id==='chainWhip'){assert.deepEqual(q.chainPoints[0],[0,5.65,0]);assert.equal(q.chainPoints.length,13);for(let i=1;i<13;i++)assert.ok(Math.abs(distance(q.chainPoints[i-1],q.chainPoints[i])-3.1)<1e-9);}
   if(q.contact)keys.add(JSON.stringify(q.targetSockets));
  }
 }
 assert.equal(keys.size,5);
});
test('rank-one intent rejects inconsistent commitments and unsupported weapon state',()=>{
 for(const id of ids){const s=snapshot(id,0);assert.ok(sample(s,roster));assert.equal(sample({...s,status:'defeat'},roster),null);assert.equal(sample({...s,weaponId:'unknown'},roster),null);
 for(const patch of [{contactTick:999},{hand:'right'},{counterLeadTicks:6},{doubleStrike:true},{phase:'contact'},{weaponId:'spearX'}])assert.equal(sample({...s,player:{...s.player,attack:{...s.player.attack,...patch}}},roster),null);}
});
