import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {captureBridgeboundDeaths as capture,sampleBridgeboundDeath as death} from './animation/bridgebound-death.mjs';
import {sampleBridgeboundCrawler as crawler} from './animation/bridgebound-crawler-frame.mjs';
import {sampleBridgeboundGauntletFrame as hero} from './animation/bridgebound-gauntlet-frame.mjs';
const joints={bodyLift:16,legUpper:15,legLower:16},anchors=[1,-1].map(s=>({hip:[s*5.5,8,0],foot:[s*8,2.4,2.5],arm:{start:[s*10.5,32,0],middle:[s*17,22,1.5],end:[s*15,11,4]}}));
test('actual A04 fatal contacts and terminal hero use cached poses without gameplay writes',()=>{
 const run=new BridgeboundRun('fatal-native',0),control=new BridgeboundRun('fatal-native',0);
 let frames=[],states=new Map(),prior=null,kills=0,defeat=0,captures=0;
 for(let i=0;i<6000;i++){
  const before=run.snapshot(),input={autoEngage:false},events=run.step(input),s=run.snapshot();assert.deepEqual(events,control.step(input));
  const ds=capture(before,s,events,frames),expected=events.filter(e=>e.kind==='kill'||e.kind==='defeat');
  assert.equal(ds.length,expected.length);
  for(const d of ds){captures++;if(d.actorId===0)defeat++;else kills++;assert.ok(expected.some(e=>e.eventId===d.terminalEventId));for(const age of [0,15,30,60,72]){const q=death(d,age);assert.ok(q&&q.frame.attackId===null);assert.equal(q.visible,d.actorId===0||age<60);}}
  assert.deepEqual(s,control.snapshot());if(s.status==='defeat'){const d=ds.find(d=>d.actorId===0);assert.ok(d);const frozen=run.snapshot();assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),frozen);assert.ok(death(d,72).finished);break;}
  frames=[];const next=new Map();const h=hero(prior,{snapshot:s,rules,joints,anchors});assert.ok(h);prior=h.state;frames.push({actorId:0,frame:h.frame});
  for(const a of s.creatures){const c=crawler(states.get(a.id),{snapshot:s,actorId:a.id,rules});if(c){next.set(a.id,c.state);frames.push({actorId:a.id,frame:c.frame});}}
  states=next;
 }
 assert.ok(kills>0&&defeat===1&&captures===kills+1);console.log('G15_B10_FATAL '+JSON.stringify({kills,defeat,captures}));
});
