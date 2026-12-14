import test from 'node:test';
import assert from 'node:assert/strict';
import {createG16Run} from '../../../bridgebound/g16-diagnostic.mjs';
import {earnedStarterIntent} from '../../../bridgebound/g16-three-starter.mjs';
import {advanceDualReceiptAccent as advance,sampleDualReceiptAccent as sample,DUAL_ACCENT_LIFETIME as LIFE} from './animation/bridgebound-dual-receipt-accent.mjs';
const context=s=>({runId:s.runId,tick:s.tick});
function replay(weaponId='dualBlades',profile='g17OpenCrossing',horizon=18000){
 const run=createG16Run({runId:'g17-dual-accent-'+weaponId+'-'+profile,profile,weaponId,seed:0});
 let state=null,first=null,count=0,receipts=0,expected=0,fadeChecks=0;
 const seen=new Set();
 for(let i=0;i<horizon&&run.snapshot().status==='running';i++){
  const before=run.snapshot(),angle=[0,Math.PI/2,Math.PI,Math.PI*1.5][Math.floor(i/60)];
  const events=run.step({autoEngage:i>=240,...(i<240?{movement:{x:Math.cos(angle),y:Math.sin(angle)}}:{}),...earnedStarterIntent(before)});
  const s=run.snapshot(),q=advance(state,s,events);
  assert.ok(q);assert.equal(q.gap,false,'gap '+s.tick);
  const eligible=profile==='g17OpenCrossing'&&weaponId==='dualBlades';
  const hits=events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0);
  const secondary=eligible?hits.filter(e=>e.targetId!==s.player.attack?.targetId):[];
  receipts+=hits.length;expected+=secondary.length;
  assert.deepEqual(q.accepted.map(c=>c.eventId),secondary.map(e=>e.eventId),'receipt parity '+s.tick);
  for(const c of q.accepted){
   assert.ok(!seen.has(c.eventId));seen.add(c.eventId);count++;
   const receipt=secondary.find(e=>e.eventId===c.eventId);assert.deepEqual(c.target,receipt.targetPosition);
   assert.deepEqual(c.source,receipt.sourcePosition);assert.equal(c.attackId,receipt.attackId);assert.equal(c.windowId,receipt.windowId);
   assert.ok(Math.abs(c.direction.x*c.tangent.x+c.direction.y*c.tangent.y)<1e-9);
  }
  const visible=sample(q.state,context(s)),reduced=sample(q.state,{...context(s),reduced:true});
  assert.equal(visible.length,reduced.length);assert.ok(visible.length<=6);
  for(let j=0;j<visible.length;j++){
   const v=visible[j],m=reduced[j];assert.ok(v.age<LIFE&&v.opacity>0&&v.opacity<=.85);assert.ok(m.opacity<=v.opacity&&m.offset===0);
   assert.deepEqual(v.target,m.target);fadeChecks++;
  }
  const repeat=advance(q.state,s,events);assert.ok(repeat);assert.equal(repeat.accepted.length,0);
  assert.deepEqual(repeat.state,q.state);
  if(s.tick===303&&eligible)first={s,events,previous:state,q};
  state=q.state;
 }
 return {weaponId,profile,count,receipts,expected,fadeChecks,first,hp:run.snapshot().player.hp,tick:run.snapshot().tick};
}
test('natural G17 receipt accents preserve exact off-axis target and never emit primary or duplicate cues',()=>{
 const row=replay();assert.ok(row.count>0);assert.equal(row.count,row.expected);
 const {s,events,previous,q}=row.first;assert.equal(s.player.attack.id,3);
 assert.deepEqual(q.accepted.map(c=>[c.eventId,c.tick,c.attackId,c.windowId,c.targetId]),[[21,303,3,0,2]]);
 assert.ok(Math.abs(q.accepted[0].distance-50.5)<1e-8);
 assert.ok(Math.abs(q.accepted[0].angle)*180/Math.PI>82);
 assert.equal(events.filter(e=>e.kind==='contact'&&e.sourceId===0&&e.hpDamage>0).length,2);
 const bad=events.filter(e=>e.eventId!==19);
 const gap=advance(previous,s,bad);assert.equal(gap.gap,true);assert.deepEqual(sample(gap.state,context(s)),[]);
 const duplicate=[...events,{...events.find(e=>e.eventId===21),eventId:events.at(-1).eventId+1}];
 assert.equal(advance(previous,s,duplicate).gap,true);
 const stale=advance(q.state,{...s,tick:302},[]);assert.equal(stale,null);
 const restart=advance(q.state,{...s,runId:'new',tick:0,player:{...s.player,attack:null}},[]);
 assert.deepEqual(restart.state.cues,[]);
 const pause=advance(q.state,{...s,paused:true},[]);assert.deepEqual(pause.state,q.state);
 const terminal=advance(q.state,{...s,status:'defeat'},[]);assert.deepEqual(terminal.state.cues,[]);
 const {first,...summary}=row;console.log('G17_B_DUAL_ACCENT '+JSON.stringify(summary));
});
test('G16 and other G17 starters never receive a cross-cut accent',()=>{
 for(const [weaponId,profile] of [['dualBlades','grandCrossingHammerTrial'],['warGauntlets','g17OpenCrossing'],['claws','g17OpenCrossing']]){
  const {first,...row}=replay(weaponId,profile,4500);assert.equal(row.count,0);console.log('G17_B_DUAL_CONTROL '+JSON.stringify(row));
 }
});
