import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../../../src/core/bridgebound-weapon-roster.ts';
import {sampleBridgeboundArsenal as sample} from './animation/bridgebound-arsenal-pose.mjs';
import {sampleBridgeboundGauntletFrame as gauntlet} from './animation/bridgebound-gauntlet-frame.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('actual A29 six rank-one weapons dispatch, preserve gameplay and multiple receipt identities',()=>{
 const rows=[];
 for(const id of Object.keys(roster))for(const seed of [0,1,2]){
  const runId=id+'-'+seed,run=new BridgeboundRun(runId,seed,'breach','classic','baseline','baseline','none',id),control=new BridgeboundRun(runId,seed,'breach','classic','baseline','baseline','none',id);
  let previous=null,base=null;const stats={id,seed,frames:0,contacts:0,positive:0,multi:0,pauses:0};
  for(let i=0;i<12000;i++){
   const es=run.step(),s=run.snapshot();assert.deepEqual(es,control.step());assert.deepEqual(s,control.snapshot());
   const args={snapshot:s,roster,rules,joints,anchors,weightedChoreography:true,observedLocomotion:true,boundedFootwork:true,smoothAttackTurn:true,guardedGait:true};
   const q=sample(previous,args);
   if(s.status!=='running'){assert.equal(q,null);break;}
   assert.ok(q,JSON.stringify({id,tick:s.tick,attack:s.player.attack}));stats.frames++;
   if(id==='warGauntlets'){const b=gauntlet(base,args);assert.deepEqual(q.frame,b.frame);base=b.state;assert.equal(q.kind,'solvedGauntlet');}
   else{assert.equal(q.kind,'gripIntent');assert.deepEqual(q.frame.root,[s.player.position.x,0,s.player.position.y]);assert.equal(q.frame.attackId,s.player.attack?.id??null);}
   const contacts=es.filter(e=>e.kind==='contact'&&e.sourceId===0);
   if(contacts.length>1)stats.multi++;
   assert.equal(new Set(contacts.map(e=>e.eventId)).size,contacts.length);
   assert.equal(new Set(contacts.map(e=>e.targetId)).size,contacts.length);
   for(const e of contacts){assert.equal(q.frame.attackId,e.attackId);assert.equal(q.frame.windowId,e.windowId);if(id==='warGauntlets')assert.equal(q.frame.poseProgress,1);else assert.equal(q.frame.contact,true);stats.contacts++;stats.positive+=Number(e.hpDamage>0);}
   if(i===100){run.setPaused(true);control.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(control.step(),[]);assert.deepEqual(sample(q.state,{...args,snapshot:run.snapshot()}).frame,q.frame);run.setPaused(false);control.setPaused(false);stats.pauses++;}
   previous=q.state;
  }
  assert.ok(stats.frames>0&&stats.contacts>0&&stats.positive>0&&stats.pauses===1,JSON.stringify(stats));rows.push(stats);
 }
 console.log('G15_B_ARSENAL_ANIMATION '+JSON.stringify(rows));
 // Natural cleave occurrence is reported, not required for every seed/weapon.
 assert.equal(rows.length,18);
});
