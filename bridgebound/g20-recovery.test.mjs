import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createG16Run} from './g16-diagnostic.mjs';
import {earnedStarterIntent} from './g16-three-starter.mjs';
import {g20CombatRank,g20MasteryWeaponRules,G20_MASTERY} from './g16-pins/a/src/core/bridgebound.ts';
import {weaponSpec} from './g16-pins/a/src/core/bridgebound-weapon-roster.ts';
import {weaponSkillRules} from './g16-pins/a/src/core/bridgebound-weapon-skills.ts';
import {evolvedContactVariant} from './g20-combat-cues.mjs';

test('G20 mastery geometry remains bounded and recovery respects final contact',()=>{
 const blades=weaponSkillRules('dualBlades',new Set(['crossCut','flow']),'midgameTrial');
 const dance=g20MasteryWeaponRules(blades,weaponSpec('dualBlades'),'bladeDance');
 assert.equal(dance.arcCos,-.5);assert.equal(dance.maxTargets,4);assert.equal(dance.reach,blades.reach);
 const claws=weaponSkillRules('claws',new Set(['twinRake']),'midgameTrial');
 const frenzy=g20MasteryWeaponRules(claws,weaponSpec('claws'),'predatorFrenzy');
 assert.ok(frenzy.duration>frenzy.secondContact+weaponSpec('claws').followThrough);
 assert.equal(frenzy.secondDamage,claws.secondDamage);
 assert.equal(G20_MASTERY.momentum.threshold,3);
 assert.deepEqual([0,20,45,65,85,100].map(g20CombatRank),['D','C','B','A','S','S']);
});
test('legal G20 traces keep charge, rating and contact identity bounded',()=>{
 for(const weaponId of ['warGauntlets','dualBlades','claws']){
  const run=createG16Run({runId:'recovery-'+weaponId,seed:0,profile:'g17OpenCrossing',weaponId,playtestFeel:true,combatEvolution:true});
  const attackIds=new Map(),contacts=new Set();
  for(let i=0;i<7200;i++){
   const before=run.snapshot();if(before.status!=='running')break;
   const events=run.step({autoEngage:true,...earnedStarterIntent(before)});
   const after=run.snapshot(),{mastery,rating,curse}=after.combatEvolution;
   if(mastery){assert.ok(mastery.charge>=0&&mastery.charge<=mastery.threshold);}
   assert.ok(rating.score>=0&&rating.score<=100&&rating.bestScore>=rating.score);
   assert.equal(rating.rank,g20CombatRank(rating.score));assert.equal(curse.selected,null);
   for(const e of events){
    if(e.kind==='attackStarted'&&e.sourceId===0)attackIds.set(e.attack.id,e.attack);
    if(e.kind==='contact'&&e.sourceId===0){
     const key=[e.attackId,e.windowId,e.targetId].join(':');
     assert.ok(!contacts.has(key));contacts.add(key);
     const a=attackIds.get(e.attackId);assert.ok(a);
     assert.equal(a.windows[e.windowId].tick,e.tick);
     assert.deepEqual(e.g20Mastery,a.g20Mastery);
    }
   }
  }
  const s=run.snapshot();console.log('G20_RECOVERY_TRACE',weaponId,s.tick,s.xp,s.player.hp,JSON.stringify(s.combatEvolution));
  assert.ok(contacts.size>0);
 }
});
test('empowered and fusion effects require confirmed receipts',()=>{
 const s={combatEvolution:{profile:'g20'}},e={kind:'contact',runId:'r',tick:1,eventId:2,sourceId:0,targetId:4,hpDamage:5,result:'hit',windowId:0,definitionId:'gauntletStraight',g20Mastery:{id:'momentum',empowered:true}};
 assert.equal(evolvedContactVariant(s,e,[]),'momentum');
 assert.equal(evolvedContactVariant(s,{...e,result:'miss',hpDamage:0},[]),null);
 assert.equal(evolvedContactVariant({},e,[]),null);
 const blade={...e,definitionId:'bladeCrossCut',g20Mastery:undefined,windowId:1};
 const burn={kind:'burnApplied',runId:'r',tick:1,actorId:4,originEventId:2};
 assert.equal(evolvedContactVariant(s,blade,[burn]),'emberFusion');
});
