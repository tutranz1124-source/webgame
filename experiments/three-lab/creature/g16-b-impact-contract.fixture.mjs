// Exact A core, B-owned presentation reducer. No host, forced progress or art.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BridgeboundRun} from '../../../src/core/bridgebound.ts';
import {advanceBridgeboundImpactPairs as advance,sampleBridgeboundImpactPairs as sample} from './animation/bridgebound-impact-pairs.mjs';
import {advanceRenaissanceImpacts as renaissance} from './animation/bridgebound-renaissance-impacts.mjs';
const profile='grandCrossingHammerTrial';
const acceptedKind=e=>e.kind==='contact'&&e.hpDamage>0&&((e.sourceId===0&&e.definitionId==='gauntletStraight')||(e.targetId===0&&e.definitionId==='crawlerBite'));
test('actual G16 gauntlet mitigation and natural guardian victory preserve legacy impact provenance',()=>{
 const rows=[];
 for(const scenario of [{name:'manual-earth',seed:1,policy:'manual',element:'earth',finale:'none',cap:18000},{name:'natural-finale',seed:0,policy:'balanced',element:'fire',finale:'guardianTrial',cap:54000}]){
  const runId='b-impact-'+scenario.name,run=new BridgeboundRun(runId,scenario.seed,'breach','riposte','viabilityTrial','momentumTrial',scenario.finale,'warGauntlets','none','baseline','none',profile,scenario.policy);
  let state=null,rx=null;const row={name:scenario.name,tick:0,hp:100,xp:0,status:'running',accepted:0,blessing:0,grace:0,mitigatedContacts:0,replay:0,victory:null};
  for(let i=0;i<scenario.cap;i++){
   const prev=run.snapshot(),skill=['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(k=>prev.skills.some(s=>s.id===k&&s.available)),offer=prev.g16.blessings.offer;
   const input={autoEngage:true,...(skill?{purchase:{runId,skillId:skill}}:{}),...(prev.attunementAvailable?{attune:{runId,element:scenario.element}}:{})};
   if(scenario.policy==='manual'&&offer&&offer.sequence%2===1)input.blessing={runId,sequence:offer.sequence,choice:prev.player.hp<=65?'vitality':'fortitude'};
   const events=run.step(input),s=run.snapshot(),r=advance(state,s,events),q=renaissance(rx,s,events);
   assert.ok(r&&!r.gap&&q&&!q.gap,`${scenario.name} tick ${s.tick} status ${s.status} ${JSON.stringify({finale:s.finale,events:s.status==='running'?[]:events})}`);
   state=r.state;rx=q.state;row.tick=s.tick;row.status=s.status;row.hp=s.player.hp;row.xp=s.xp;
   assert.equal(state.cursor,rx.cursor);assert.deepEqual(r.accepted.map(e=>e.eventId),events.filter(acceptedKind).map(e=>e.eventId));
   for(const p of r.accepted){
    const e=events.find(x=>x.eventId===p.eventId),ref=q.accepted.find(x=>x.eventId===p.eventId);assert.ok(ref);
    assert.equal(p.hpDamage,e.hpDamage);assert.equal(p.guardMitigation,e.guardMitigation);assert.equal(p.earthMitigation,e.earthMitigation);
    assert.equal(p.blessingMitigation,e.g16.blessingMitigation);assert.equal(p.graceMitigation,e.g16.graceMitigation);
    assert.equal(p.guardMitigation+p.earthMitigation+p.blessingMitigation+p.graceMitigation,e.mitigatedDamage);
    assert.equal(p.victimMode,ref.victimMode);row.blessing+=p.blessingMitigation;row.grace+=p.graceMitigation;row.mitigatedContacts+=Number(e.mitigatedDamage>0);
   }
   row.accepted+=r.accepted.length;
   if(s.tick%31===0||s.status!=='running'){
    const again=advance(state,s,events);assert.ok(again&&!again.gap);assert.deepEqual(again.state,state);assert.deepEqual(again.accepted,[]);row.replay++;
   }
   if(s.status!=='running'){
    assert.deepEqual(state.pairs,[]);assert.deepEqual(sample(state,{runId,tick:s.tick}),[]);
    if(s.status==='victory'){
     const win=events.find(e=>e.kind==='victory');assert.ok(win);row.victory={eventId:win.eventId,actorId:win.actorId,causeEventId:win.causeEventId};assert.equal(state.victory,true);
     assert.equal(advance(null,{...s,tick:1},[]),null);
    }
    break;
   }
  }
  rows.push(row);
 }
 console.log('G16_B_IMPACT_CONTRACT '+JSON.stringify(rows));
 assert.ok(rows[0].blessing>0,'actual Fortitude must be observed');
 assert.equal(rows[1].status,'victory');assert.ok(rows[1].victory);
});

test('controlled G16 grace and combined mitigation; malformed provenance fails closed',()=>{
 const s={mode:'bridgebound',version:1,runId:'controlled',tick:1,status:'running',player:{hp:90},creatures:[{id:1,state:'active',hp:10}],g16:{contractVersion:1,flags:{arena:true,spacing:true,pressure:true,blessings:true}}};
 const e={kind:'contact',runId:s.runId,tick:1,eventId:1,attackId:1,windowId:0,hand:null,sourceId:1,targetId:0,definitionId:'crawlerBite',element:null,sourcePosition:{x:600,y:600},targetPosition:{x:610,y:600},direction:{x:1,y:0},result:'hit',hpDamage:2,targetHp:90,guardMitigation:2,earthMitigation:1,mitigatedDamage:6,g16:{reach:40,blessingMitigation:1,graceMitigation:2,furyBonus:0}};
 const r=advance(null,s,[e]);assert.equal(r.accepted.length,1);assert.equal(r.accepted[0].victimMode,'defended');assert.equal(r.accepted[0].blessingMitigation,1);assert.equal(r.accepted[0].graceMitigation,2);
 for(const bad of [{...e,mitigatedDamage:5},{...e,g16:{...e.g16,graceMitigation:-1}},{...e,g16:{...e.g16,reach:9}},{...e,g16:{...e.g16,furyBonus:1}},{...e,g16:undefined}]){
  const q=advance(null,s,[bad]);assert.ok(q&&!q.gap);assert.deepEqual(q.accepted,[]);
 }
 const legacy={...s};delete legacy.g16;
 assert.deepEqual(advance(null,legacy,[e]).accepted,[]);
 assert.equal(advance(null,{...s,status:'victory',finale:{state:'engaged',actorId:1}},[]),null);
 const terminal={...s,status:'victory',finale:{state:'cleared',actorId:1},creatures:[]};
 const fatal={...e,sourceId:0,targetId:1,definitionId:'gauntletStraight',hand:'left',result:'fatal',targetHp:0,hpDamage:10,mitigatedDamage:0,guardMitigation:0,earthMitigation:0,g16:{reach:40,blessingMitigation:0,graceMitigation:0,furyBonus:0}};
 const win={kind:'victory',runId:s.runId,tick:1,eventId:2,causeEventId:1,actorId:1};
 const v=advance(null,terminal,[fatal,win]);assert.ok(v&&!v.gap);assert.equal(v.accepted.length,1);assert.equal(v.accepted[0].victimMode,'terminal');assert.deepEqual(v.state.pairs,[]);
 assert.equal(advance(null,terminal,[fatal,{...win,actorId:2}]),null);assert.equal(advance(null,terminal,[fatal]),null);assert.deepEqual(advance(v.state,terminal,[fatal,win]).state,v.state);
});
