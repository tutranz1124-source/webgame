import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BridgeboundRun,BRIDGEBOUND_V1} from '../src/core/bridgebound.ts';
import {BRIDGEBOUND_WEAPON_ROSTER as roster} from '../src/core/bridgebound-weapon-roster.ts';
import {G16_COMBAT,G17_OPENING_PACING,G16_BLESSINGS,chooseBlessing} from '../src/core/bridgebound-g16.ts';
const ids=Object.keys(roster);
function simulate(id,seed,profile,limit=18000,mode='auto',finale='none',policy='balanced',pacing='momentumTrial',manualPattern='immediate',trace=null){
 const gauntlet=id==='warGauntlets',run=new BridgeboundRun('g16-'+seed,seed,'breach','riposte','viabilityTrial',pacing,finale,id,gauntlet?'none':'skillTrial',gauntlet?'baseline':'midgameTrial',gauntlet?'none':'specializationTrial',profile,policy);
 let xp=0,received=0,heal=0,requested=0,firstPoint=null,firstBuy=null,fullBuild=null,specialization=null,attunement=null,eventId=0,direct=0,secondary=0,miss=0,hit=0,starts=0,travel=0,uptime=0,empty=0,guard=0,grace=0,fortitude=0,fury=0,peakAttackers=0,peakActors=0,peakBurst=0,edge=0,minHp=100;
 let mixedActiveTicks=0;
 let buff=null,lastIncoming=null,guardianSeen=null,victoryReceipt=null,lastEnemyStart=null;const recent=[],attacks=new Map(),seen=new Set(),alive=new Set(),killed=new Set(),fatal=new Map(),offers=new Map(),choices=new Set(),choiceSources={auto:0,manual:0,expiry:0},blessings={vitality:0,fury:0,fortitude:0},milestones={};
 for(let i=0;i<limit;i++){
  const p=run.snapshot();const skill=gauntlet?['doubleStrike','ironGuard','resonantImpact','counterPunch'].find(id=>p.skills.some(s=>s.id===id&&s.available)):p.weaponSkills?.find(s=>s.available)?.id;
  const input={autoEngage:mode==='auto',...(mode==='idle'?{}:skill?(gauntlet?{purchase:{runId:p.runId,skillId:skill}}:{weaponPurchase:{runId:p.runId,skillId:skill}}):{}),...(mode!=='idle'&&gauntlet&&p.attunementAvailable?{attune:{runId:p.runId,element:mode==='graceExposure'?'earth':'fire'}}:{}),...(mode!=='idle'&&p.weaponSpecialization?.available?{specialize:{runId:p.runId,specialization:'resolve'}}:{})};
  // Diagnostic only: normal auto opening, then legal stationary/auto intervals.
  if(mode==='graceExposure'){input.autoEngage=i<3600||(i-3600)%600>=300;}
  // Preserve normal earned opening and let real queued/active elite and crawler approach.
  // Stop exposing at low HP; auto engagement resumes through the public input.
  if(mode==='eliteGrace'){input.autoEngage=p.elite.actorId===null||p.player.hp<=35;}
  if(mode==='circle'){const angle=Math.floor(i/90)*Math.PI/4;input.movement={x:Math.cos(angle),y:Math.sin(angle)};}
  if(mode==='hybrid'){const segment=i%600;input.autoEngage=segment>=120;if(segment<120){const angle=Math.floor(i/600)*Math.PI/2;input.movement={x:Math.cos(angle),y:Math.sin(angle)};}}
  if(mode==='orbit'){
   const segment=i%600;input.autoEngage=segment>=120;
   if(segment<120){
    const pos=p.player.position,targets=p.creatures.filter(a=>a.state==='active').sort((a,b)=>Math.hypot(a.position.x-pos.x,a.position.y-pos.y)-Math.hypot(b.position.x-pos.x,b.position.y-pos.y)||a.id-b.id);
    const center=targets[0]?.position??{x:600,y:600},dx=pos.x-center.x,dy=pos.y-center.y,d=Math.hypot(dx,dy);
    const ux=d>1e-8?dx/d:1,uy=d>1e-8?dy/d:0,radial=Math.max(-1,Math.min(1,(60-d)/30)),sign=seed%2?1:-1;
    input.movement={x:ux*radial-sign*uy,y:uy*radial+sign*ux};
   }
  }
  const pending=p.g16?.blessings?.offer;
  if(policy==='manual'&&(mode==='auto'||mode==='graceExposure')&&pending&&p.tick+1<pending.expiresTick&&(manualPattern==='immediate'||(manualPattern==='alternateExpiry'&&pending.sequence%2===1))){
   input.blessing={runId:p.runId,sequence:pending.sequence,choice:mode==='graceExposure'?'fortitude':chooseBlessing('balanced',p.player.hp,lastIncoming!==null&&p.tick-lastIncoming<=G16_COMBAT.pressureLookback)};
  }
  const events=run.step(input),q=run.snapshot();
  const mixed=q.creatures.some(a=>a.state==='active'&&a.species==='stoneback')&&q.creatures.some(a=>a.state==='active'&&a.species==='abyssCrawler');
  if(mixed)mixedActiveTicks++;
  if(trace){
   const context={tick:q.tick,hpBefore:p.player.hp,hp:q.player.hp,xp:q.xp,position:q.player.position,manual:input.movement??null,guarding:p.player.guarding,actors:q.creatures.filter(a=>a.state==='active').length,attack:q.player.attack?.id??null};
   for(const e of events){if(e.kind==='contact'&&(e.targetId===0||e.result==='miss')||['blessingOffered','blessingChosen','skillPurchased','elementSelected','kill','eliteBreach'].includes(e.kind))trace.push({...context,event:e});}
   if(q.tick%120===0||q.status!=='running')trace.push({...context,status:q.status});
  }
  for(const e of events){
   assert.equal(e.eventId,++eventId);assert.equal(e.tick,q.tick);
   if(e.kind==='ingress'&&e.state==='active')alive.add(e.actorId);
   if(e.kind==='attackStarted'){attacks.set(e.attack.id,e.attack);if(e.sourceId===0){starts++;if(profile!==null)assert.equal(e.attack.g16Fury===true,buff?.id==='fury'&&e.tick<buff.endTick||false);}else if(profile==='g17OpenCrossing'){if(lastEnemyStart!==null&&lastEnemyStart<=G16_COMBAT.earlyUntil)assert.ok(e.tick-lastEnemyStart>=G17_OPENING_PACING.minEnemyStartGap,'opening pressure gap');lastEnemyStart=e.tick;}}
   if(e.kind==='contact'){
    const a=attacks.get(e.attackId);assert.ok(a);const w=a.windows.find(w=>w.windowId===e.windowId);assert.equal(e.tick,w.tick);
    const key=e.attackId+'/'+e.windowId+'/'+e.targetId;assert.ok(!seen.has(key));seen.add(key);
    if(e.hpDamage>0){
     const dx=e.targetPosition.x-e.sourcePosition.x,dy=e.targetPosition.y-e.sourcePosition.y,d=Math.hypot(dx,dy);
     if(e.g16)assert.ok(d<=e.g16.reach+1e-8);
     if(e.targetId!==0){assert.ok(alive.has(e.targetId)&&!killed.has(e.targetId));}
     if(e.result==='fatal')fatal.set(e.eventId,e.targetId);
    }
    if(e.sourceId===0){direct+=e.hpDamage;if(e.result==='miss')miss++;else hit++;fury+=e.g16?.furyBonus??0;if(e.hpDamage>0&&e.g16)assert.equal(e.g16.furyBonus,a.g16Fury?Math.floor(w.damage*.25):0);}
    if(e.targetId===0){received+=e.hpDamage;guard+=e.guardMitigation+e.earthMitigation;grace+=e.g16?.graceMitigation??0;fortitude+=e.g16?.blessingMitigation??0;
     if(profile!==null&&e.g16){
      const remaining=w.damage-e.guardMitigation-e.earthMitigation-e.g16.blessingMitigation;
      const eligible=e.hpDamage>0&&e.definitionId==='crawlerBite'&&q.g16?.flags.pressure&&lastIncoming!==null&&e.tick-lastIncoming<G16_COMBAT.graceTicks;
      const expected=eligible?Math.max(0,Math.min(remaining-1,Math.floor(remaining*G16_COMBAT.graceReduction))):0;
      assert.equal(e.g16.graceMitigation,expected,'exact grace receipt');
      assert.equal(e.mitigatedDamage,e.guardMitigation+e.earthMitigation+e.g16.blessingMitigation+e.g16.graceMitigation,'mitigation breakdown');
      if(e.hpDamage>0)assert.equal(e.hpDamage,Math.min(e.targetHp+e.hpDamage,w.damage-e.mitigatedDamage),'HP receipt conservation');
     }
     if(e.g16?.graceMitigation>0){assert.ok(lastIncoming!==null&&e.tick-lastIncoming<G16_COMBAT.graceTicks);assert.equal(e.definitionId,'crawlerBite');}
     if(e.hpDamage>0){lastIncoming=e.tick;recent.push([e.tick,e.hpDamage]);while(recent[0][0]<=e.tick-60)recent.shift();peakBurst=Math.max(peakBurst,recent.reduce((s,x)=>s+x[1],0));}
    }
   }
   if(['elementDamage','signatureDamage','bleedDamage'].includes(e.kind)){secondary+=e.hpDamage;if(e.result==='fatal')fatal.set(e.eventId,e.actorId);}
   if(e.kind==='kill'){assert.equal(fatal.get(e.causeEventId),e.actorId);assert.ok(alive.has(e.actorId)&&!killed.has(e.actorId));killed.add(e.actorId);xp+=e.xp;}
   if(e.kind==='victory'){assert.equal(victoryReceipt,null);assert.equal(fatal.get(e.causeEventId),e.actorId);assert.ok(killed.has(e.actorId));assert.equal(q.finale?.actorId,e.actorId);assert.equal(q.status,'victory');victoryReceipt={tick:e.tick,eventId:e.eventId,actorId:e.actorId,causeEventId:e.causeEventId};}
   if(e.kind==='skillPurchased'||e.kind==='weaponSkillPurchased'){if(firstBuy===null)firstBuy=e.tick;}
   if(e.kind==='weaponSpecialized')specialization=e.tick;
   if(e.kind==='elementSelected')attunement=e.tick;
   if(e.kind==='blessingOffered'){assert.equal(e.tick,e.offer.sequence*G16_BLESSINGS.interval);assert.ok(!offers.has(e.offer.sequence));offers.set(e.offer.sequence,e.offer);}
   if(e.kind==='blessingChosen'){assert.ok(offers.has(e.sequence)&&!choices.has(e.sequence));choices.add(e.sequence);assert.ok(Object.hasOwn(choiceSources,e.source));choiceSources[e.source]++;blessings[e.choice]++;assert.equal(e.hpAfter-e.hpBefore,e.actualHeal);assert.ok(e.hpAfter<=100&&e.actualHeal<=e.requestedHeal);heal+=e.actualHeal;requested+=e.requestedHeal;buff=e.buff;}
  }
  assert.equal(q.xp,xp);assert.equal(q.kills,killed.size);assert.equal(q.player.hp,100-received+heal);assert.ok(q.availableSkillPoints>=0);
  if(q.finale?.actorId!=null&&guardianSeen===null){assert.ok(q.tick>=q.finale.eligibleTick);guardianSeen={tick:q.tick,actorId:q.finale.actorId};}
  if(q.earnedSkillPoints>0&&firstPoint===null)firstPoint=q.tick;
  if(fullBuild===null&&q.weaponSkills?.every(s=>s.owned))fullBuild=q.tick;
  const b=q.bounds,pos=q.player.position,r=BRIDGEBOUND_V1.player.radius;
  assert.ok(pos.x>=b.minX+r-1e-8&&pos.x<=b.maxX-r+1e-8&&pos.y>=b.minZ+r-1e-8&&pos.y<=b.maxZ-r+1e-8);
  const stepDistance=Math.hypot(pos.x-p.player.position.x,pos.y-p.player.position.y);assert.ok(stepDistance<=BRIDGEBOUND_V1.player.speed/60+1e-8);travel+=stepDistance;
  if(pos.x===b.minX+r||pos.x===b.maxX-r||pos.y===b.minZ+r||pos.y===b.maxZ-r)edge++;
  let ordinary=0;for(const a of q.creatures){if(a.state!=='active')continue;assert.ok(a.position.x>=b.minX+a.radius-1e-8&&a.position.x<=b.maxX-a.radius+1e-8&&a.position.y>=b.minZ+a.radius-1e-8&&a.position.y<=b.maxZ-a.radius+1e-8);if(a.species==='abyssCrawler'&&a.attack&&a.attack.endTick>q.tick)ordinary++;}
  if(q.g16?.flags.pressure)assert.ok(ordinary<=(q.tick<=G16_COMBAT.earlyUntil?1:2));
  peakAttackers=Math.max(peakAttackers,ordinary);peakActors=Math.max(peakActors,q.creatures.length);assert.ok(peakActors<=8);
  if(q.player.attack)uptime++;if(q.creatures.length===0)empty++;minHp=Math.min(minHp,q.player.hp);
  if([3600,7200,18000].includes(q.tick))milestones[q.tick]={hp:q.player.hp,xp:q.xp,kills:q.kills};
  if(q.status!=='running'){const s=q;assert.equal(victoryReceipt!==null,q.status==='victory');if(q.g16?.blessings){assert.equal(q.g16.blessings.offer,null);assert.equal(q.g16.blessings.buff,null);}run.setPaused(true);assert.deepEqual(run.step(),[]);assert.deepEqual(run.snapshot(),s);run.setPaused(false);assert.deepEqual(run.step({autoEngage:true,blessing:{runId:q.runId,sequence:Math.floor(q.tick/G16_BLESSINGS.interval),choice:'vitality'}}),[]);assert.deepEqual(run.snapshot(),s);break;}
 }
 const q=run.snapshot();return {id,seed,profile,mode,limit,finale,policy,pacing,manualPattern,guardianSeen,victoryReceipt,finaleState:q.finale?.state??null,tick:q.tick,status:q.status,hp:q.player.hp,minHp,xp:q.xp,kills:q.kills,firstPoint,firstBuy,fullBuild,specialization,attunement,received,heal,overheal:requested-heal,blessings,choiceSources,direct,secondary,miss,hit,starts,travel,uptime:uptime/q.tick,empty:empty/q.tick,guard,grace,fortitude,fury,peakAttackers,peakActors,peakBurst,edge,aborted:q.aborted,dropped:q.siege.dropped,milestones,...(mode==='eliteGrace'?{mixedActiveTicks}:{})};
}
if(process.argv.includes('--g17-mixed-grace')){
 const rows=[];
 // Focus on actual mixed elite/crawler encounters, not a repeated opening matrix.
 // Auto-survival policy retains earned progression; stationary exposure is diagnostic.
 for(const id of ['warGauntlets','dualBlades','claws'])for(const seed of [0,1,2]){
  const trace=[],row=simulate(id,seed,'g17OpenCrossing',27000,'eliteGrace','none','survival','momentumTrial','immediate',trace);
  let previous=null;const receipts=[],incoming=[],eliteBreaches=[];
  for(const t of trace){
   const e=t.event;
   if(e?.kind==='eliteBreach'){eliteBreaches.push({tick:e.tick,eventId:e.eventId,actorId:e.actorId});continue;}
   if(e?.kind!=='contact'||e.targetId!==0||e.hpDamage<=0)continue;
   const current={tick:e.tick,eventId:e.eventId,attackId:e.attackId,windowId:e.windowId,sourceId:e.sourceId,definitionId:e.definitionId,hpDamage:e.hpDamage,targetHp:e.targetHp,guard:e.guardMitigation,earth:e.earthMitigation,fortitude:e.g16.blessingMitigation,grace:e.g16.graceMitigation,total:e.mitigatedDamage};
   incoming.push(current);
   if(current.grace>0){
    assert.ok(previous&&current.tick-previous.tick<G16_COMBAT.graceTicks);
    assert.equal(current.definitionId,'crawlerBite');
    receipts.push({previous,current,gap:current.tick-previous.tick});
   }
   previous=current;
  }
  assert.equal(receipts.reduce((n,r)=>n+r.current.grace,0),row.grace);
  const mixedPairs=receipts.filter(r=>r.previous.definitionId==='stonebackSlam');
  rows.push({row,eliteBreaches,incoming,receipts,mixedPairs});
 }
 assert.equal(rows.length,9);
 const summary={runs:rows.length,eliteRuns:rows.filter(x=>x.eliteBreaches.length>0).length,mixedRuns:rows.filter(x=>x.row.mixedActiveTicks>0).length,stonebackHitRuns:rows.filter(x=>x.incoming.some(e=>e.definitionId==='stonebackSlam')).length,positiveRuns:rows.filter(x=>x.receipts.length>0).length,mixedPairs:rows.reduce((n,x)=>n+x.mixedPairs.length,0),grace:rows.reduce((n,x)=>n+x.row.grace,0),defeats:rows.filter(x=>x.row.status==='defeat').length};
 const report={schema:1,scope:'natural elite grace diagnostic only; auto until natural elite queued, then stationary unless HP <=35; survival blessings and earned purchases only; no injected state, no runtime changes',summary,rows};
 fs.mkdirSync('preview',{recursive:true});
 fs.writeFileSync('preview/g17-a-mixed-grace.json',JSON.stringify(report,null,2)+'\n');
 console.log('G17_A_MIXED_GRACE',JSON.stringify(summary));
 for(const {row,eliteBreaches,mixedPairs} of rows)console.log('G17_A_MIXED_GRACE_ARM',JSON.stringify({id:row.id,seed:row.seed,tick:row.tick,hp:row.hp,xp:row.xp,mixedActiveTicks:row.mixedActiveTicks,eliteBreaches:eliteBreaches.length,firstMixedPair:mixedPairs[0]??null,positiveMixedPairs:mixedPairs.length}));
 console.log('G17_A_MIXED_GRACE_OBSERVED',summary.mixedPairs>0?'YES':'NO');
}else if(process.argv.includes('--g17-grace-evidence')){
 const rows=[];
 // Prespecified paired profiles, three seeds and three starter weapons.
 // No state injection; stationary periods and Fortitude choices use public input.
 for(const id of ['warGauntlets','dualBlades','claws'])for(const seed of [0,1,2])for(const profile of ['grandCrossingHammerTrial','g17OpenCrossing'])for(const [mode,policy] of [['auto','balanced'],['hybrid','balanced'],['graceExposure','manual']]){
  const trace=[],row=simulate(id,seed,profile,18000,mode,'none',policy,'momentumTrial','alternateExpiry',trace);
  let previous=null;const receipts=[];
  for(const t of trace){
   const e=t.event;
   if(e?.kind!=='contact'||e.targetId!==0||e.hpDamage<=0)continue;
   if(e.g16?.graceMitigation>0){
    assert.ok(previous&&e.tick-previous.tick<G16_COMBAT.graceTicks);
    receipts.push({eventId:e.eventId,tick:e.tick,attackId:e.attackId,windowId:e.windowId,sourceId:e.sourceId,definitionId:e.definitionId,previousEventId:previous.eventId,previousTick:previous.tick,gap:e.tick-previous.tick,hpDamage:e.hpDamage,guard:e.guardMitigation,earth:e.earthMitigation,fortitude:e.g16.blessingMitigation,grace:e.g16.graceMitigation,total:e.mitigatedDamage,targetHp:e.targetHp});
   }
   previous=e;
  }
  assert.equal(receipts.reduce((n,r)=>n+r.grace,0),row.grace);
  rows.push({row,receipts});
 }
 assert.equal(rows.length,54);
 const summary=['grandCrossingHammerTrial','g17OpenCrossing'].map(profile=>{
  const rs=rows.filter(x=>x.row.profile===profile);
  return {profile,runs:rs.length,observedRuns:rs.filter(x=>x.receipts.length>0).length,receipts:rs.reduce((n,x)=>n+x.receipts.length,0),grace:rs.reduce((n,x)=>n+x.row.grace,0),fortitude:rs.reduce((n,x)=>n+x.row.fortitude,0),defeats:rs.filter(x=>x.row.status==='defeat').length};
 });
 const report={schema:1,scope:'natural public-input grace receipt diagnostic, not balance or human acceptance; no state injection; explicit stationary exposure and manual Fortitude are diagnostic policies',summary,rows};
 fs.mkdirSync('preview',{recursive:true});
 fs.writeFileSync('preview/g17-a-grace-evidence.json',JSON.stringify(report,null,2)+'\n');
 console.log('G17_A_GRACE_EVIDENCE',JSON.stringify(summary));
 for(const {row,receipts} of rows)if(receipts.length)console.log('G17_A_GRACE_RECEIPTS',JSON.stringify({id:row.id,seed:row.seed,profile:row.profile,mode:row.mode,policy:row.policy,first:receipts[0],count:receipts.length}));
 console.log('G17_A_GRACE_G17_OBSERVED',summary[1].receipts>0?'YES':'NO');
}else if(process.argv.includes('--g17-regression-replay')){
 const rows=[];
 for(const seed of [4,5,6])for(const profile of ['grandCrossingHammerTrial','g17OpenCrossing'])for(const policy of ['balanced','survival']){
  const trace=[],row=simulate('warGauntlets',seed,profile,3600,'hybrid','none',policy,'momentumTrial','immediate',trace);
  rows.push({row,trace});
 }
 const observed=rows.find(x=>x.row.seed===5&&x.row.profile==='g17OpenCrossing'&&x.row.policy==='balanced');
 const control=rows.find(x=>x.row.seed===5&&x.row.profile==='grandCrossingHammerTrial'&&x.row.policy==='balanced');
 assert.equal(control.row.status,'running');
 const summary=rows.map(({row,trace})=>({seed:row.seed,profile:row.profile,policy:row.policy,tick:row.tick,hp:row.hp,xp:row.xp,status:row.status,received:row.received,heal:row.heal,guard:row.guard,fortitude:row.fortitude,grace:row.grace,hit:row.hit,miss:row.miss,firstPoint:row.firstPoint,firstBuy:row.firstBuy,blessings:trace.filter(x=>x.event?.kind==='blessingChosen').map(x=>({tick:x.tick,choice:x.event.choice,hpBefore:x.event.hpBefore,hpAfter:x.event.hpAfter})),firstIncoming:trace.find(x=>x.event?.kind==='contact'&&x.event.targetId===0&&x.event.hpDamage>0)?.tick??null}));
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g17-a-regression-replay.json',JSON.stringify({schema:1,scope:'opening-pressure candidate, previously defeated seed5 and adjacent controls; same legal inputs, HP, XP, skills and policies; 120-tick gap after early enemy commitment',rows,summary},null,2)+'\n');
 console.log('G17_A_REGRESSION_REPLAY',JSON.stringify(summary));
 console.log('G17_A_CANDIDATE_TRACE',JSON.stringify(observed.trace.filter(x=>x.event?.kind==='contact'&&x.event.targetId===0&&x.event.hpDamage>0).map(x=>({tick:x.tick,hp:x.hp,xp:x.xp,position:x.position,manual:x.manual,guarding:x.guarding,actors:x.actors,damage:x.event.hpDamage,mitigated:x.event.mitigatedDamage,source:x.event.sourceId,result:x.event.result}))));
 assert.equal(observed.row.status,'running','previously defeated seed5 must reach second Blessing and 60s');
 assert.ok(rows.every(x=>x.row.status==='running'),'adjacent policy controls must survive');
}else if(process.argv.includes('--g17-open-crossing')){
 const rows=[];
 // Primary three starters: ten paired seeds and two input policies.
 // Remaining three: two-seed compatibility smoke (not visual approval).
 const primary=['warGauntlets','dualBlades','claws'];
 for(const id of ids)for(let seed=0;seed<(primary.includes(id)?10:2);seed++)for(const mode of (primary.includes(id)?['auto','hybrid']:['auto']))for(const profile of ['grandCrossingHammerTrial','g17OpenCrossing']){
  rows.push(simulate(id,seed,profile,18000,mode,'none','balanced'));
 }
 for(const id of primary)for(const seed of [0,1,2])for(const profile of ['grandCrossingHammerTrial','g17OpenCrossing'])rows.push(simulate(id,seed,profile,18000,'orbit','none','balanced'));
 assert.equal(rows.length,150);
 const summary=[];
 for(const id of ids)for(const mode of (primary.includes(id)?['auto','hybrid','orbit']:['auto'])){
  const a=rows.filter(r=>r.id===id&&r.mode===mode&&r.profile==='grandCrossingHammerTrial');
  const b=rows.filter(r=>r.id===id&&r.mode===mode&&r.profile==='g17OpenCrossing');
  assert.deepEqual(a.map(r=>r.seed),b.map(r=>r.seed));
  const metrics=rs=>({count:rs.length,firstBy60:rs.filter(r=>r.firstPoint!==null&&r.firstPoint<=3600).length,survive60:rs.filter(r=>r.milestones[3600]?.hp>0).length,survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,firstPoint:rs.map(r=>r.firstPoint),firstBuy:rs.map(r=>r.firstBuy),hp:rs.map(r=>r.hp),xp:rs.map(r=>r.xp),xp60:rs.map(r=>r.milestones[3600]?.xp??null),xp120:rs.map(r=>r.milestones[7200]?.xp??null),hit:rs.reduce((n,r)=>n+r.hit,0),miss:rs.reduce((n,r)=>n+r.miss,0),travel:rs.reduce((n,r)=>n+r.travel,0)/rs.length,heal:rs.reduce((n,r)=>n+r.heal,0),received:rs.reduce((n,r)=>n+r.received,0),choices:rs.reduce((n,r)=>n+Object.values(r.choiceSources).reduce((a,b)=>a+b,0),0),aborted:rs.reduce((n,r)=>n+r.aborted,0),dropped:rs.reduce((n,r)=>n+r.dropped,0)});
  summary.push({id,mode,control:metrics(a),candidate:metrics(b)});
 }
 const report={schema:1,scope:'paired natural G17 opening-pressure candidate; legal earned purchases, unchanged attack windows, damage, reach and Blessings, 120-tick start gap after commitments through tick 3600; no injected HP/XP; not human or visual acceptance',rows,summary};
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g17-a-open-crossing.json',JSON.stringify(report,null,2)+'\n');
 console.log('G17_A_OPEN_CROSSING',JSON.stringify({rows:rows.length,summary}));
 const candidate=rows.filter(r=>r.profile==='g17OpenCrossing');
 assert.ok(candidate.every(r=>r.status==='running'&&r.tick===18000),'all 75 G17 candidates must survive the full matrix');
 assert.ok(candidate.every(r=>r.firstPoint!==null&&r.firstPoint<=3600),'all candidates must earn a first point by 60s');
}else if(process.argv.includes('--calibrated-finale')){
 const rows=[],arms=[
  {name:'originalBalanced',profile:'grandCrossing',mode:'auto',policy:'balanced'},
  {name:'calibratedBalanced',profile:'grandCrossingHammerTrial',mode:'auto',policy:'balanced'},
  {name:'calibratedSurvival',profile:'grandCrossingHammerTrial',mode:'auto',policy:'survival'},
  {name:'calibratedHybrid',profile:'grandCrossingHammerTrial',mode:'hybrid',policy:'balanced'}
 ];
 for(const id of ids)for(const seed of [0,1,2])for(const a of arms){
  const row=simulate(id,seed,a.profile,54000,a.mode,'guardianTrial',a.policy);
  if(row.status==='victory'){assert.equal(row.finaleState,'cleared');assert.ok(row.guardianSeen&&row.victoryReceipt);assert.equal(row.guardianSeen.actorId,row.victoryReceipt.actorId);assert.equal(row.victoryReceipt.tick,row.tick);}
  else {assert.equal(row.victoryReceipt,null);assert.equal(row.finaleState,row.status==='defeat'?'failed':row.guardianSeen?'engaged':'waiting');}
  rows.push({...row,arm:a.name});
 }
 assert.equal(rows.length,72);
 for(const id of ids.filter(id=>id!=='warhammer'))for(const seed of [0,1,2]){
  const a=rows.find(r=>r.id===id&&r.seed===seed&&r.arm==='originalBalanced');
  const b=rows.find(r=>r.id===id&&r.seed===seed&&r.arm==='calibratedBalanced');
  assert.deepEqual({...a,profile:b.profile,arm:b.arm},b,id+' balanced paired full-run parity');
 }
 const summary=ids.map(id=>({id,arms:arms.map(({name})=>{
  const rs=rows.filter(r=>r.id===id&&r.arm===name);assert.equal(rs.length,3);
  return {arm:name,victories:rs.filter(r=>r.status==='victory').length,defeats:rs.filter(r=>r.status==='defeat').length,capAlive:rs.filter(r=>r.status==='running').length,guardianSeen:rs.filter(r=>r.guardianSeen!==null).length,ticks:rs.map(r=>r.tick),hp:rs.map(r=>r.hp),xp:rs.map(r=>r.xp),guardianTicks:rs.map(r=>r.guardianSeen?.tick??null),victoryEvents:rs.map(r=>r.victoryReceipt?.eventId??null)};
 })}));
 const report={schema:1,scope:'natural guardianTrial exact approved profiles, three paired seeds, no practice/no forced spawn/no injected XP or HP; cap alive distinct from victory; diagnostic only',rows,summary};
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-a-calibrated-finale.json',JSON.stringify(report,null,2)+'\n');
 console.log('G16_A_CALIBRATED_FINALE',JSON.stringify({rows:rows.length,summary}));
}else if(process.argv.includes('--calibrated-policies')){
 const rows=[],arms=[
  {name:'balanced',mode:'auto',policy:'balanced'},
  {name:'survival',mode:'auto',policy:'survival'},
  {name:'aggressive',mode:'auto',policy:'aggressive'},
  {name:'manualBalanced',mode:'auto',policy:'manual'},
  {name:'manualAlternateExpiry',mode:'auto',policy:'manual',manualPattern:'alternateExpiry'},
  {name:'stationaryEarned',mode:'stationary',policy:'balanced'},
  {name:'idleUnspent',mode:'idle',policy:'balanced'},
  {name:'hybridMovement',mode:'hybrid',policy:'balanced'}
 ];
 for(const id of ids)for(const seed of [0,1,2])for(const a of arms){
  const row=simulate(id,seed,'grandCrossingHammerTrial',18000,a.mode,'none',a.policy,'momentumTrial',a.manualPattern);
  if(a.name==='manualBalanced'){assert.equal(row.choiceSources.expiry,0);assert.equal(row.choiceSources.auto,0);}
  if(a.name==='manualAlternateExpiry'){
   assert.equal(row.choiceSources.auto,0);
   const elapsed=row.status==='running'?row.tick:row.tick-1;
   const offers=Math.floor(elapsed/G16_BLESSINGS.interval);
   if(row.tick===18000&&row.status==='running'){
    assert.equal(offers,12);assert.equal(row.choiceSources.manual,6);assert.equal(row.choiceSources.expiry,5);
   }
  }
  if(a.name==='idleUnspent'){assert.equal(row.firstBuy,null);assert.equal(row.travel,0);}
  if(a.name==='stationaryEarned')assert.equal(row.travel,0);
  if(a.name==='hybridMovement')assert.ok(row.travel>0);
  rows.push({...row,arm:a.name});
 }
 assert.equal(rows.length,144);
 const summary=ids.map(id=>({id,arms:arms.map(({name})=>{
  const rs=rows.filter(r=>r.id===id&&r.arm===name);assert.equal(rs.length,3);
  const mean=k=>rs.reduce((sum,r)=>sum+r[k],0)/rs.length;
  return {arm:name,firstBy60:rs.filter(r=>r.firstPoint!==null&&r.firstPoint<=3600).length,
   survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,
   endHp:rs.map(r=>r.hp),endTicks:rs.map(r=>r.tick),meanXp:mean('xp'),meanHeal:mean('heal'),meanReceived:mean('received'),meanTravel:mean('travel'),
   grace:rs.reduce((sum,r)=>sum+r.grace,0),fortitude:rs.reduce((sum,r)=>sum+r.fortitude,0),
   choices:rs.reduce((sum,r)=>({auto:sum.auto+r.choiceSources.auto,manual:sum.manual+r.choiceSources.manual,expiry:sum.expiry+r.choiceSources.expiry}),{auto:0,manual:0,expiry:0})};
 })}));
 const report={schema:1,scope:'exact calibrated core policy/input sensitivity; three paired seeds per weapon; diagnostic not human play or formal Hard',manual:'odd offers selected next tick, even offers expire; immediate arm chooses next tick; both use previous snapshot HP and actual receipt history',hybrid:'120 ticks cardinal manual movement then 480 ticks auto, repeat; legal earned upgrades, no injected HP/XP',rows,summary};
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-a-calibrated-policy.json',JSON.stringify(report,null,2)+'\n');
 console.log('G16_A_CALIBRATED_POLICY',JSON.stringify({rows:rows.length,summary}));
}else if(process.argv.includes('--pressure')){
 const rows=[];
 for(const id of ids)for(let seed=0;seed<10;seed++)for(const pacing of ['momentumTrial','baseline']){
  rows.push(simulate(id,seed,'grandCrossingHammerTrial',18000,'auto','none','balanced',pacing));
 }
 assert.equal(rows.length,120);
 const summary=ids.map(id=>({id,arms:['momentumTrial','baseline'].map(pacing=>{
  const rs=rows.filter(r=>r.id===id&&r.pacing===pacing);assert.equal(rs.length,10);
  return {pacing,first:rs.filter(r=>r.firstPoint!==null).length,firstBy60:rs.filter(r=>r.firstPoint!==null&&r.firstPoint<=3600).length,survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,meanDamage:rs.reduce((s,r)=>s+r.received,0)/10,meanHeal:rs.reduce((s,r)=>s+r.heal,0)/10,meanXp:rs.reduce((s,r)=>s+r.xp,0)/10,peakBurst:Math.max(...rs.map(r=>r.peakBurst)),hp:rs.map(r=>r.hp)};
 })}));
 const report={schema:1,scope:'existing baseline vs momentumTrial pacing; pressure sensitivity, NOT a new Hard difficulty',rows,summary};
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-a-pressure-evidence.json',JSON.stringify(report,null,2)+'\n');
 console.log('G16_A_PRESSURE_EVIDENCE',JSON.stringify({rows:rows.length,summary}));
}else if(process.argv.includes('--hammer')){
 const rows=[];
 for(let seed=0;seed<10;seed++)for(const profile of ['grandCrossing','grandCrossingHammerTrial'])for(const mode of ['auto','idle','stationary']){
  rows.push(simulate('warhammer',seed,profile,18000,mode));
 }
 for(let seed=0;seed<3;seed++)for(const profile of ['grandCrossing','grandCrossingHammerTrial'])rows.push(simulate('warhammer',seed,profile,54000,'auto','guardianTrial'));
 assert.equal(rows.length,66);
 const summary=[];
 for(const profile of ['grandCrossing','grandCrossingHammerTrial'])for(const mode of ['auto','idle','stationary']){
  const rs=rows.filter(r=>r.profile===profile&&r.mode===mode&&r.finale==='none');
  assert.equal(rs.length,10);
  summary.push({profile,mode,first:rs.filter(r=>r.firstPoint!==null).length,firstBy60:rs.filter(r=>r.firstPoint!==null&&r.firstPoint<=3600).length,survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,hp:rs.map(r=>r.hp),ticks:rs.map(r=>r.tick),meanDamage:rs.reduce((s,r)=>s+r.received,0)/10,meanHeal:rs.reduce((s,r)=>s+r.heal,0)/10,meanXp:rs.reduce((s,r)=>s+r.xp,0)/10});
 }
 const finales=rows.filter(r=>r.finale!=='none').map(({profile,seed,tick,status,hp,xp})=>({profile,seed,tick,status,hp,xp}));
 const report={schema:1,rows,summary,finales,scope:'opt-in hammer calibration; no acceptance assertion before evidence'};
 fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-a-hammer-evidence.json',JSON.stringify(report,null,2)+'\n');
 console.log('G16_A_HAMMER_EVIDENCE',JSON.stringify({rows:rows.length,summary,finales}));
}else if(process.argv.includes('--policies')){
 const rows=[],arms=[
  {name:'balanced',mode:'auto',policy:'balanced'},
  {name:'survival',mode:'auto',policy:'survival'},
  {name:'aggressive',mode:'auto',policy:'aggressive'},
  {name:'manualBalanced',mode:'auto',policy:'manual'},
  {name:'stationaryEarned',mode:'stationary',policy:'balanced'},
  {name:'idleUnspent',mode:'idle',policy:'balanced'}
 ];
 for(const id of ids)for(const seed of [0,1,2])for(const a of arms){
  const row=simulate(id,seed,'grandCrossing',18000,a.mode,'none',a.policy);
  if(a.name==='manualBalanced'){assert.equal(row.choiceSources.expiry,0);assert.equal(row.choiceSources.auto,0);}
  if(a.name==='idleUnspent'){assert.equal(row.firstBuy,null);assert.equal(row.travel,0);}
  if(a.name==='stationaryEarned')assert.equal(row.travel,0);
  rows.push({...row,arm:a.name});
 }
 assert.equal(rows.length,108);
 const summary=ids.map(id=>({id,arms:arms.map(({name})=>{
  const rs=rows.filter(r=>r.id===id&&r.arm===name);assert.equal(rs.length,3);
  const reached=rs.filter(r=>r.firstPoint!==null);
  const mean=k=>rs.reduce((sum,r)=>sum+r[k],0)/rs.length;
  return {arm:name,firstBy60:reached.filter(r=>r.firstPoint<=3600).length,firstBy300:reached.length,
   firstTicks:rs.map(r=>r.firstPoint),survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,
   survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,
   endTicks:rs.map(r=>r.tick),endHp:rs.map(r=>r.hp),meanXp:mean('xp'),meanHeal:mean('heal'),
   meanReceived:mean('received'),meanOverheal:mean('overheal'),meanTravel:mean('travel'),
   meanWhiff:rs.reduce((sum,r)=>sum+r.miss/(r.hit+r.miss||1),0)/rs.length,
   totalChoices:rs.reduce((sum,r)=>sum+Object.values(r.blessings).reduce((a,b)=>a+b,0),0)};
 })}));
 const report={schema:1,scope:'policy sensitivity, three paired seeds per starter, diagnostic not a release gate',manual:'legal choice on next tick using previous snapshot HP and actual incoming receipt history; not human decision quality',rows,summary};
 fs.mkdirSync('preview',{recursive:true});
 fs.writeFileSync('preview/g16-a-policy-evidence.json',JSON.stringify(report,null,2)+'\n');
 console.log('G16_A_POLICY_EVIDENCE',JSON.stringify({rows:rows.length,summary}));
}else{
const rows=[];
for(const id of ids)for(let seed=0;seed<10;seed++)for(const profile of [null,'grandCrossing'])rows.push(simulate(id,seed,profile));
for(const id of ids)for(const profile of ['arenaOnly','spacingOnly','pressureOnly','blessingOnly'])rows.push(simulate(id,0,profile));
for(const id of ids)for(const mode of ['idle','circle'])rows.push(simulate(id,0,'grandCrossing',18000,mode));
for(const id of ids)rows.push(simulate(id,0,'grandCrossing',54000,'auto','guardianTrial'));
assert.equal(rows.length,162);
const cohort=rows.filter(r=>r.profile==='grandCrossing'&&r.mode==='auto'&&r.finale==='none');
const summary=ids.map(id=>{
 const b=rows.filter(r=>r.id===id&&r.profile===null),a=cohort.filter(r=>r.id===id);assert.equal(a.length,10);assert.equal(b.length,10);
 const stats=rs=>({first:rs.filter(r=>r.firstPoint!==null).length,first30to60:rs.filter(r=>r.firstPoint>=1800&&r.firstPoint<=3600).length,survive120:rs.filter(r=>r.milestones[7200]?.hp>0).length,survive300:rs.filter(r=>r.milestones[18000]?.hp>0).length,meanHeal:rs.reduce((s,r)=>s+r.heal,0)/rs.length,meanDamage:rs.reduce((s,r)=>s+r.received,0)/rs.length,meanXp:rs.reduce((s,r)=>s+r.xp,0)/rs.length,meanWhiff:rs.reduce((s,r)=>s+r.miss/(r.hit+r.miss||1),0)/rs.length,meanTravel:rs.reduce((s,r)=>s+r.travel,0)/rs.length});
 return {id,control:stats(b),grandCrossing:stats(a)};
});
const report={schema:1,control:'A34 same seed and earned purchase policy; not exact published host replay',rows,summary,gate:{first:cohort.filter(r=>r.firstPoint!==null).length/60,survive120:cohort.filter(r=>r.milestones[7200]?.hp>0).length/60,survive300:cohort.filter(r=>r.milestones[18000]?.hp>0).length/60},release:'HOLD pending integrated visuals and human review'};
fs.mkdirSync('preview',{recursive:true});fs.writeFileSync('preview/g16-a-balance.json',JSON.stringify(report,null,2)+'\n');
console.log('G16_A_BALANCE',JSON.stringify({rows:rows.length,summary,gate:report.gate,finales:rows.filter(r=>r.finale!=='none').map(r=>({id:r.id,tick:r.tick,status:r.status,hp:r.hp,xp:r.xp})),ablations:rows.filter(r=>r.profile&&r.profile!=='grandCrossing').map(r=>({id:r.id,profile:r.profile,tick:r.tick,hp:r.hp,xp:r.xp})),idle:rows.filter(r=>r.mode==='idle').map(r=>({id:r.id,tick:r.tick,hp:r.hp,xp:r.xp,heal:r.heal}))}));
}
