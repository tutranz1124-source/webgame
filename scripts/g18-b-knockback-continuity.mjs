// Lane B: actual A-owned tuning trace, isolated exact D host module closure.
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../bridgebound/g16-pins/a/src/core/bridgebound.ts';
import {sampleBridgeboundCrawler as candidate} from '../bridgebound/g16-pins/b/experiments/three-lab/creature/animation/bridgebound-crawler-frame.mjs';
import {sampleBridgeboundCrawler as control} from '../bridgebound/g16-pins/b/experiments/three-lab/creature/animation/g18-b-control-crawler.mjs';
import {sampleRenaissanceMotion as motion} from '../bridgebound/g16-pins/b/experiments/three-lab/creature/animation/bridgebound-renaissance-motion.mjs';
import {advanceBridgeboundReactions as reactions} from '../bridgebound/g16-pins/b/experiments/three-lab/creature/animation/bridgebound-reactions.mjs';
const eps=1e-8;
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
const initial=motion(null,{runId:'synthetic',tick:0,x:0,z:0,heading:0});
const moving=motion(initial.state,{runId:'synthetic',tick:1,x:0,z:1,heading:0});
const push={runId:'synthetic',tick:2,x:4,z:1,heading:0,impactDisplacement:true};
const displaced=motion(moving.state,push);
assert.equal(displaced.frame.travel,0);
assert.equal(displaced.frame.stridePhase,moving.frame.stridePhase);
assert.equal(displaced.frame.heading,moving.frame.heading);
assert.equal(displaced.state.x,4);
assert.equal(motion(displaced.state,push).state,displaced.state);
assert.equal(motion(displaced.state,{...push,impactDisplacement:false}),null);
assert.equal(motion(moving.state,{...push,impactDisplacement:'true'}),null);
const teleport=motion(moving.state,{...push,heading:Math.PI/2,impactDisplacement:false});
assert.equal(teleport.frame.stridePhase,0);
assert.equal(teleport.frame.heading,Math.PI/2);
const rows=[];
for(const weapon of ['warGauntlets','dualBlades','claws'])for(const tuned of [false,true]){
 const g=weapon==='warGauntlets',run=new BridgeboundRun('g18-b-'+weapon+'-'+tuned,0,'breach','riposte','viabilityTrial','momentumTrial','none',weapon,g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial','g17OpenCrossing','balanced',tuned);
 let rx=null,old=new Map(),base=new Map(),samples=0,pushes=0,recoils=0,maxCandidateTurn=0,maxControlTurn=0,clamps=[0,0],repeat=0;
 for(let i=0;i<7200;i++){
  if(run.snapshot().status!=='running')break;
  const events=run.step({autoEngage:true}),snapshot=run.snapshot(),r=reactions(rx,snapshot,events);
  assert.ok(r&&!r.gap,'complete reaction stream');rx=r.state;
  if(snapshot.status!=='running')break;
  const next=new Map(),nextBase=new Map();
  for(const a of snapshot.creatures.filter(a=>a.species==='abyssCrawler'&&a.state==='active'&&a.targetable&&a.hp>0)){
   const prev=old.get(a.id),prior=base.get(a.id),args={snapshot,actorId:a.id,rules,reactionState:rx,renaissanceMotion:true,renaissanceCrawlerCompactGait:true,renaissanceCrawlerContinuousGait:true,feelFirst:true};
   const c=candidate(prev?.state,{...args,idleHeading:prev?.frame.yaw??0}),b=control(prior?.state,{...args,idleHeading:prior?.frame.yaw??0});
   assert.ok(c&&b,JSON.stringify({weapon,tuned,tick:snapshot.tick,actor:a.id}));
   for(const p of [c,b]){
    assert.deepEqual(p.frame.root,[a.position.x,0,a.position.y],'root must follow authoritative snapshot exactly');
    assert.equal(p.frame.attackId,a.attack?.id??null);
    assert.ok([...p.frame.arms,...p.frame.legs].every(l=>[...l.root,...l.joint,...l.end].every(Number.isFinite)));
   }
   assert.equal(c.frame.reactionEventId,b.frame.reactionEventId);
   if(!tuned)assert.deepEqual(c,b,'default pose changed');
   if(c.frame.impactDisplacement){
    assert.ok(tuned&&prev&&prior,'unexpected displacement');
    const hit=events.find(e=>e.kind==='contact'&&e.sourceId===0&&e.targetId===a.id&&e.result==='hit'&&e.hpDamage>0);
    assert.ok(hit,'no positive direct receipt for impact displacement');
    const travel=Math.hypot(a.position.x-prev.state.x,a.position.y-prev.state.z);
    assert.ok(travel>2.5&&travel<=7.5+eps);
    assert.equal(c.frame.locomotion.travel,0);
    assert.equal(c.frame.locomotion.stridePhase,prev.frame.locomotion.stridePhase);
    assert.ok(c.frame.reactionEventId===hit.eventId||a.attack?.phase==='contact','lost recoil');
    assert.deepEqual(candidate(c.state,{...args,idleHeading:c.frame.yaw}),c,'same-tick repeat changed pose');
    repeat++;pushes++;if(c.frame.reactionEventId===hit.eventId)recoils++;
    if(!a.attack||a.attack.phase==='windup'){
     const turn=Math.abs(wrap(c.frame.yaw-prev.frame.yaw)),baseTurn=Math.abs(wrap(b.frame.yaw-prior.frame.yaw));
     assert.ok(turn<=.18+eps,'impact caused a facing snap');
     maxCandidateTurn=Math.max(maxCandidateTurn,turn);maxControlTurn=Math.max(maxControlTurn,baseTurn);
    }
   }
   samples++;clamps[0]+=b.frame.unreachable;clamps[1]+=c.frame.unreachable;
   next.set(a.id,c);nextBase.set(a.id,b);
  }
  old=next;base=nextBase;
 }
 assert.ok(samples>100,'insufficient trace');
 rows.push({weapon,tuned,samples,pushes,recoils,repeat,maxCandidateTurn,maxControlTurn,clamps,endTick:run.snapshot().tick});
}
console.log('G18_B_KNOCKBACK_CONTINUITY '+JSON.stringify(rows));
assert.ok(rows.filter(r=>r.tuned).reduce((n,r)=>n+r.pushes,0)>0,'no actual above-budget knockback sampled');
assert.ok(rows.filter(r=>r.tuned).reduce((n,r)=>n+r.recoils,0)>0,'no actual matched recoil sampled');
