import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun,BRIDGEBOUND_V1 as rules} from '../../../src/core/bridgebound.ts';
import {sampleBridgeboundCrawler as sample} from './animation/bridgebound-crawler-frame.mjs';
import {advanceBridgeboundReactions as advance} from './animation/bridgebound-reactions.mjs';
test('actual A03 crawler attacks, interruption, movement and cleanup',()=>{
 const run=new BridgeboundRun('crawler',0),control=new BridgeboundRun('crawler',0);
 let rx=null,states=new Map(),frames=0,contacts=0,interrupts=0,staggerFrames=0,moving=0,clamped=0,jawWindups=0,jawContacts=0;
 for(let i=0;i<3600;i++){
  const events=run.step(),s=run.snapshot();assert.deepEqual(events,control.step());
  const r=advance(rx,s,events);assert.equal(r.gap,false);rx=r.state;
  const next=new Map(),poses=new Map();
  for(const a of s.creatures){
   const q=sample(states.get(a.id),{snapshot:s,actorId:a.id,rules,reactionState:rx});
   if(a.state!=='active'||s.status!=='running'){assert.equal(q,null);continue;}
   assert.ok(q);assert.deepEqual(q.frame.root,[a.position.x,0,a.position.y]);assert.ok(q.frame.legs.every(l=>l.end.every(Number.isFinite)));
   assert.ok(q.frame.jawOpen>=0&&q.frame.jawOpen<=1);if(q.frame.phase==='windup'&&q.frame.jawOpen>.8)jawWindups++;if(q.frame.phase==='move'){moving++;assert.equal(q.frame.jawOpen,0);}if(q.frame.phase==='stagger'){staggerFrames++;assert.equal(q.frame.attackId,null);}
   clamped+=q.frame.unreachable;frames++;next.set(a.id,q.state);poses.set(a.id,q.frame);
  }
  for(const e of events){
   if(e.kind==='attackInterrupted'){interrupts++;const f=poses.get(e.actorId);if(f){assert.equal(f.phase,'stagger');assert.equal(f.attackId,null);assert.equal(f.staggerUntil,e.untilTick);}assert.ok(events.some(c=>c.eventId===e.causedByEventId&&c.kind==='contact'&&c.hpDamage>0));}
   if(e.kind==='contact'&&e.sourceId>0){contacts++;const f=poses.get(e.sourceId);if(f){assert.equal(f.attackId,e.attackId);assert.equal(f.phase,'contact');assert.equal(f.attackProgress,1);assert.equal(f.jawOpen,.16);jawContacts++;}}
  }
  assert.deepEqual(s,control.snapshot());states=next;if(s.status==='defeat')break;
 }
 assert.ok(frames>0&&contacts>0&&interrupts>0&&staggerFrames>0&&moving>0&&jawWindups>0&&jawContacts>0);
 console.log('G15_B06_NATURAL '+JSON.stringify({frames,contacts,interrupts,staggerFrames,moving,clamped,jawWindups,jawContacts}));
});
