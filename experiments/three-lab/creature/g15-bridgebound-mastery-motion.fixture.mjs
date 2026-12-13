import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundGauntletFrame as sample,sampleGauntletWindowForSnapshot as window} from './animation/bridgebound-gauntlet-frame.mjs';
import {advanceBridgeboundReactions as reactions} from './animation/bridgebound-reactions.mjs';
import {advanceBridgeboundImpactPairs as pairs,sampleBridgeboundImpactPairs as pairPose} from './animation/bridgebound-impact-pairs.mjs';
import {advanceBridgeboundSignatures as signatures,sampleBridgeboundSignatures as sigPose} from './animation/bridgebound-signatures.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('explicit mastery timing rejects stale single Earth duration and malformed combo catalog',()=>{
 const a={definitionId:'gauntletStraight',id:1,startTick:0,endTick:60,heading:{x:0,y:1},doubleStrike:false,element:'earth',windows:[{windowId:0,tick:18,hand:'left'}],windowId:0,hand:'left',contactTick:18,phase:'contact',phaseStartTick:18};
 const s={tick:18,balanceProfile:'masteryTrial',elements:[{id:'earth',extraRecovery:11,singleExtraRecovery:0}],player:{attack:a}};
 assert.ok(window(s,rules.weapon));
 assert.equal(window({...s,balanceProfile:'baseline'},rules.weapon),null);
 assert.equal(window({...s,elements:[{id:'earth',extraRecovery:11}]},rules.weapon),null);
 assert.equal(window({...s,balanceProfile:'unknown'},rules.weapon),null);
 assert.equal(window({...s,player:{attack:{...a,endTick:71}}},rules.weapon),null);
 const combo={...a,doubleStrike:true,endTick:95,windows:[...a.windows,{windowId:1,tick:42,hand:'right'}]};
 const c={...s,player:{attack:combo},skills:[{id:'doubleStrike',duration:84,secondContact:42}]};
 assert.ok(window(c,rules.weapon));
 assert.equal(window({...c,player:{attack:{...combo,endTick:84}}},rules.weapon),null);
 assert.equal(window({...c,skills:[{id:'doubleStrike',duration:84,secondContact:43}]},rules.weapon),null);
});
test('natural A20 warrior full frames, paired impacts, mitigation and signature effects preserve authority',()=>{
 const stats={frames:0,singleEarth:0,comboEarth:0,first:0,second:0,miss:0,guard6:0,ward:0,fire:0,earth:0,paired:0,reducedFrames:0};
 for(const [profile,policy] of [['baseline','technique'],['masteryTrial','technique'],['masteryTrial','mastery']])for(const seed of [0,1,2])for(const element of ['fire','earth']){
  const id=profile+'-'+policy+'-'+seed+'-'+element,run=new BridgeboundRun(id,seed,profile),control=new BridgeboundRun(id,seed,profile);
  let prev=null,red=null,rx=null,px=null,sx=null;
  for(let i=0;i<18000;i++){
   const b=run.snapshot(),order=policy==='mastery'?['ironGuard','resonantImpact']:['doubleStrike','ironGuard','resonantImpact'];
   const skill=order.map(id=>b.skills.find(k=>k.id===id)).find(k=>k?.available);
   const input={purchase:skill?{runId:id,skillId:skill.id}:undefined,attune:b.attunementAvailable?{runId:id,element}:undefined};
   const es=run.step(input),s=run.snapshot();assert.deepEqual(es,control.step(input));assert.deepEqual(s,control.snapshot());
   const r=reactions(rx,s,es),p=pairs(px,s,es),g=signatures(sx,s,es);
   assert.ok(r&&p&&g);assert.equal(r.gap,false);assert.equal(p.gap,false);assert.equal(g.gap,false);
   rx=r.state;px=p.state;sx=g.state;
   assert.deepEqual(p.accepted.map(q=>q.eventId),es.filter(e=>e.kind==='contact'&&e.hpDamage>0).map(e=>e.eventId));stats.paired+=p.accepted.length;
   const normal=sample(prev,{snapshot:s,rules,joints,anchors,reactionState:rx}),reduced=sample(red,{snapshot:s,rules,joints,anchors,reactionState:rx,reduced:true});
   if(s.status==='running'){
    assert.ok(normal&&reduced,JSON.stringify({profile,policy,element,tick:s.tick,attack:s.player.attack}));prev=normal.state;red=reduced.state;
    const a=s.player.attack,q=normal.frame;stats.frames++;stats.reducedFrames++;
    assert.ok(q.arms.every(a=>a.stretch===1&&a.end.every(Number.isFinite)));
    assert.equal(q.attackId,reduced.frame.attackId);assert.equal(q.windowId,reduced.frame.windowId);
    if(a){assert.equal(q.element,a.element);assert.equal(q.phase,a.phase);
     if(a.element==='earth'){
      const duration=a.endTick-a.startTick;
      if(a.doubleStrike){assert.equal(duration,95);stats.comboEarth++;}
      else {assert.equal(duration,profile==='masteryTrial'?60:71);stats.singleEarth++;}
     }
     if(s.tick===a.endTick-1)assert.equal(q.poseProgress,1);
    }
    for(const e of es.filter(e=>e.kind==='contact'&&e.sourceId===0)){
     assert.equal(q.attackId,e.attackId);assert.equal(q.windowId,e.windowId);assert.equal(q.poseProgress,1);
     if(e.result==='miss'){stats.miss++;assert.ok(!p.accepted.some(v=>v.eventId===e.eventId));}
     else stats[e.windowId===0?'first':'second']++;
    }
    assert.deepEqual(g.released.map(e=>e.eventId),es.filter(e=>e.kind==='signatureReleased').map(e=>e.eventId));
    for(const e of g.released)stats[e.element]++;
    const v=sigPose(sx,{runId:id,tick:s.tick}),vr=sigPose(sx,{runId:id,tick:s.tick,reduced:true});
    assert.deepEqual(v.releases.map(e=>e.eventId),vr.releases.map(e=>e.eventId));
    assert.ok(pairPose(px,{runId:id,tick:s.tick}).length<=16);
   }else assert.equal(normal,null);
   for(const e of es.filter(e=>e.kind==='contact')){
    if(e.guardMitigation===6){assert.equal(profile,'masteryTrial');stats.guard6++;}
    if(e.earthMitigation>0)stats.ward++;
   }
   if(policy==='mastery')assert.equal(s.skills.find(k=>k.id==='doubleStrike').owned,false);
   if(s.status==='defeat')break;
  }
 }
 console.log('G15_B_MASTERY_MOTION '+JSON.stringify(stats));
 for(const k of ['frames','singleEarth','comboEarth','first','second','guard6','ward','fire','earth','paired'])assert.ok(stats[k]>0,k);
});
