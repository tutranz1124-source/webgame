import test from 'node:test';
import assert from 'node:assert/strict';
import {renaissanceCrawlerRules,renaissanceReachEnvelope,buildRenaissanceSkillVariants,matchesCommittedSkillRules} from './animation/bridgebound-renaissance-contract.mjs';
import {advanceRenaissanceImpacts as impacts} from './animation/bridgebound-renaissance-impacts.mjs';
// Synthetic examples of the A candidate schema, not runtime G16 evidence.
const g={contractVersion:1,flags:{arena:true,spacing:true,pressure:true,blessings:true},combat:{ordinaryWindup:36,ordinaryDuration:96}};
const s={mode:'bridgebound',version:1,status:'running',runId:'g16',tick:1,g16:g,player:{hp:80,maxHp:100},creatures:[{id:1,state:'active',hp:36}]};
test('G16 committed crawler variant is selected from candidate metadata, never current guessed timing',()=>{
 const base={id:'abyssCrawler',windup:24,followThrough:10,duration:84};
 assert.deepEqual(renaissanceCrawlerRules(s,{g16Ordinary:true},base),{...base,windup:36,duration:96});
 assert.equal(renaissanceCrawlerRules(s,{},base),null);
 assert.equal(renaissanceCrawlerRules({...s,g16:undefined},{g16Ordinary:true},base),null);
});
test('G16 actual mitigation and reach provenance, blessing choice and duplicate rejection',()=>{
 const e={runId:'g16',tick:1,eventId:1,kind:'contact',definitionId:'crawlerBite',sourceId:1,targetId:0,attackId:1,windowId:0,hand:null,element:null,result:'hit',hpDamage:2,targetHp:80,guardMitigation:2,earthMitigation:0,mitigatedDamage:6,sourcePosition:{x:0,y:0},targetPosition:{x:30,y:0},direction:{x:1,y:0},g16:{reach:32,blessingMitigation:2,graceMitigation:2,furyBonus:0}};
 const a=impacts(null,s,[e]);assert.equal(a.accepted.length,1);assert.equal(a.accepted[0].victimMode,'defended');assert.equal(a.accepted[0].envelope.distance,30);assert.equal(renaissanceReachEnvelope(s,{...e,g16:{...e.g16,reach:29}}),null);
 const offer={runId:'g16',tick:2,eventId:2,kind:'blessingOffered',offer:{sequence:1,offeredTick:2,expiresTick:242,options:['vitality','fury','fortitude']}};
 const choice={runId:'g16',tick:2,eventId:3,kind:'blessingChosen',sequence:1,choice:'vitality',source:'auto',hpBefore:80,hpAfter:100,requestedHeal:25,actualHeal:20,buff:null};
 const b=impacts(a.state,{...s,tick:2,player:{hp:100,maxHp:100}},[offer,choice]);assert.equal(b.blessings.length,1);assert.equal(b.blessings[0].actualHeal,20);assert.equal(b.state.pendingBlessing,null);
 assert.equal(impacts(b.state,{...s,tick:2},[choice]).blessings.length,0);
 assert.equal(impacts(a.state,{...s,tick:2},[offer,{...choice,actualHeal:25}]).blessings.length,0);
});
test('G16 skill commitment registry enumerates legal previous builds independently of current ownership',()=>{
 const nodes=[{id:'a'},{id:'b'},{id:'c',requires:'b'}],factory=(id,owned,opening,specialization)=>({damage:18+owned.size,reach:44,arcCos:0,maxTargets:2,duration:52,secondDamage:0,secondContact:0,guard:specialization==='resolve'?7:3,bleed:false,interrupt:false});
 const rows=buildRenaissanceSkillVariants({weaponId:'dualBlades',catalog:{dualBlades:nodes},ruleFactory:factory,opening:'midgameTrial',specializationProfile:'specializationTrial'});
 assert.equal(rows.length,8);assert.ok(matchesCommittedSkillRules(factory('dualBlades',new Set(),'midgameTrial',null),rows));assert.ok(!matchesCommittedSkillRules({...rows[0],damage:99},rows));
});
