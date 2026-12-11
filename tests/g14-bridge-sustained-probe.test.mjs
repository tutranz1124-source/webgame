// Diagnostic matched fresh starts. No injected ranks, HP, enemies, wallet or movement overrides.
import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {DEFAULT_AUTO_UPGRADE} from '../src/core/auto-upgrade.ts';
import {autoPilot} from '../src/core/auto-pilot.ts';
import {STEP,RADIUS,withinBattlefield,bridgeSpawnAnchor,bridgeSpawnDistance,bridgeMachineSites} from '../src/core/feasibility.ts';
import {MACHINE_RULES} from '../src/core/unstable.ts';
import {pistonStats,selectPistonTarget} from '../src/core/piston-fist.ts';
const LIMIT=300,zero={x:0,y:0};
const policy={...DEFAULT_AUTO_UPGRADE,xp:true,gold:false,style:'balanced',buildAware:true};
const round=n=>Math.round(n*1000)/1000;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function run(starter,control,size,stationaryAware=false,seed=17,focusStarter=false,spineOpeningDamage=false){
 const xpPolicy={...policy,...(stationaryAware?{stationaryAware:true}:{}),...(focusStarter?{mutationFocus:starter}:{})};
 assert.ok(!stationaryAware||control==='stationary');
 const wallet=new GoldWallet(0),s=new VisualCombat(false,wallet,false,false,{
  battlefield:'bridge',bridgeSize:size,seed,starterWeapon:starter,pistonFist:true,returningSpine:true,
  bridgeOpeningPacing:true,bridgeSpineOpeningDamage:spineOpeningDamage,selectableStartersOnly:true,cosmeticOnlyGold:true,pauseOnLevelUp:false,
  advancedBoss:true,encounterWaves:true
 },false,true,false);
 s.setPause('start',false);assert.equal(s.progression.level,1);assert.equal(s.progression[starter],1);assert.equal(s.progression.activeSlots,1);
 const anchors=Array.from({length:8},(_,i)=>bridgeSpawnAnchor(i,size)),sites=bridgeMachineSites(size);
 const congestion={samples:0,noLegalAnchor:0,playerBlocksAll:0,enemyBlocksAllRemaining:0,oneLegalAnchor:0,peakActors:0,peakActive:0,closePairSamples:0};
 const machine={eligibleSamples:0,unavailableSamples:0,playerBlocksAll:0,enemyBlocksAllRemaining:0,clearSiteWithoutMachine:0,availableAt:null,firstOpenOpportunity:null,openOpportunitySamples:0,nearestDistance:null};
 const pressure={ordinaryContacts:0,specialContacts:0,hpImpacts:0,damage:0,byKind:{},outgoingHpImpacts:0};
 const pistonOpportunity=starter==='pistonFist'&&size==='compact'?Array.from({length:3},()=>({samples:0,noLive:0,near:0,ready:0,readyNear:0,readyNoTarget:0,releases:0,hpHits:0,pistonKills:0,otherKillsInside:0,otherKillsOutside:0})):null;
 const bucket=at=>pistonOpportunity?.[at<60?0:at<180?1:2];
 const seen=new Set(),roles={},checkpoints=[],upgradeTimeline=[],releaseIds=new Set(),releasesByWeapon={};let cursor=0,specialCursor=0,offer=null,offerAt=0,movement=0,still=0,steps=0,minHpRatio=1,firstDamage=null;
 for(let i=0;i<LIMIT*60&&!s.runResult;i++){
  if(s.progression.offer!==offer){offer=s.progression.offer;offerAt=s.elapsed;}
  if(offer&&s.elapsed-offerAt+1e-9>=.5){const decision=s.autoUpgrade(xpPolicy);assert.equal(decision.kind,'xp');upgradeTimeline.push({at:round(s.elapsed),id:decision.id,choices:offer.choices.map(q=>q.id)});}
  const p={...s.position},at=s.elapsed;
  // Pre-step 10Hz opportunity samples, not exact attack arbitration or missed-hit claims.
  const opportunity=bucket(at);
  if(opportunity&&i%6===0){
   opportunity.samples++;
   const live=s.enemies.some(e=>e.hp>0&&(e.emergesAt??0)<=at);
   const near=!!selectPistonTarget(p,s.enemies,at,s.progression.pistonFist);
   const ready=at+1e-9>=s.pistonNextStrike; // read-only internal diagnostic
   if(!live)opportunity.noLive++;
   if(near)opportunity.near++;
   if(ready){opportunity.ready++;if(near)opportunity.readyNear++;else opportunity.readyNoTarget++;}
  }
  s.advance(STEP,control==='stationary'?zero:autoPilot(s,{mode:'anchored'}));
  assert.ok(s.elapsed>at);steps++;
  const moved=dist(p,s.position);movement+=moved;still+=Number(moved<=1e-8);
  const packet=s.drainArsenalPresentation();s.drainEvolutionCues();s.drainFusionCues();
  // Count observed authoritative release IDs, not animation frames or inferred swings.
  for(const q of packet.attacks)if(!releaseIds.has(q.id)){releaseIds.add(q.id);releasesByWeapon[q.weapon]=(releasesByWeapon[q.weapon]??0)+1;}
  const impacts=s.drainImpacts(),byId=new Map(impacts.map(q=>[q.id,q]));
  const observed=bucket(s.elapsed);
  if(observed){
   const pistonImpactIds=new Set();
   for(const q of packet.pistonReceipts){
    observed.releases++;assert.ok(dist(q,q.target)<=q.range+1e-8);
    if(q.target.hpDamage>0){const hit=byId.get(q.target.impactId);assert.ok(hit&&hit.target===q.target.id);assert.equal(hit.amount,q.target.hpDamage);pistonImpactIds.add(hit.id);observed.hpHits++;}
    else assert.equal(q.target.impactId,null);
   }
   // Other kills are classified using end-of-step player position and rank;
   // not a claim that a particular competing weapon stole a legal punch.
   for(const hit of impacts)if(hit.target!==-1&&hit.dead){
    if(pistonImpactIds.has(hit.id))observed.pistonKills++;
    else if(dist(hit,s.position)<=pistonStats(s.progression.pistonFist).range)observed.otherKillsInside++;
    else observed.otherKillsOutside++;
   }
  }
  for(const q of impacts)if(q.target===-1){pressure.hpImpacts++;pressure.damage+=q.amount;pressure.byKind[q.kind]=(pressure.byKind[q.kind]??0)+1;firstDamage??=s.elapsed;}else pressure.outgoingHpImpacts++;
  for(const [w,special] of [[s.enemyContactReceiptWindow(cursor),false],[s.enemyAttackDamageReceiptWindow(specialCursor),true]]){
   assert.equal(w.gap,false);
   for(const q of w.receipts){
    if(special)pressure.specialContacts++;else pressure.ordinaryContacts++;
    if(q.hpDamage>0){const hit=byId.get(q.impactId);assert.ok(hit&&hit.target===-1);assert.equal(hit.amount,q.hpDamage);}
    else assert.equal(q.impactId,null);
   }
   if(special)specialCursor=w.latestId;else cursor=w.latestId;
  }
  for(const e of s.enemies)if(!seen.has(e.id)){seen.add(e.id);const role=e.boss?'boss':e.elite?'elite':e.charger?'charger':e.shooter?'shooter':'other';roles[role]=(roles[role]??0)+1;}
  congestion.peakActors=Math.max(congestion.peakActors,s.enemies.length);
  const live=s.enemies.filter(e=>e.hp>0),active=live.filter(e=>(e.emergesAt??0)<=s.elapsed);
  congestion.peakActive=Math.max(congestion.peakActive,active.length);
  minHpRatio=Math.min(minHpRatio,s.hp/s.progression.maxHp);
  assert.ok(withinBattlefield(s.position,s.battleBounds,RADIUS));assert.ok(s.enemies.every(e=>withinBattlefield(e,s.battleBounds,RADIUS)));
  assert.ok(s.enemies.length<=36&&s.progression.activeSlots<=4);
  if(packet.spine)assert.ok(withinBattlefield(packet.spine,s.battleBounds));
  if(s.machinePosition){
   machine.availableAt??=s.elapsed;assert.ok(withinBattlefield(s.machinePosition,s.battleBounds,RADIUS));
   assert.ok(sites.some(q=>dist(q,s.machinePosition)<1e-8));
   machine.nearestDistance=machine.nearestDistance===null?s.machineDistance:Math.min(machine.nearestDistance,s.machineDistance);
   if(s.canOpenMachine)machine.firstOpenOpportunity??=s.elapsed;
  }
  // Sample geometry at 1Hz, not exact internal spawn attempts or actual collision obstruction.
  if(steps%60===0||s.runResult){
   congestion.samples++;
   const eligible=anchors.filter(q=>dist(q,s.position)>=bridgeSpawnDistance(size));
   const legal=eligible.filter(q=>live.every(e=>dist(e,q)>=30));
   if(!legal.length){congestion.noLegalAnchor++;if(!eligible.length)congestion.playerBlocksAll++;else congestion.enemyBlocksAllRemaining++;}
   if(legal.length===1)congestion.oneLegalAnchor++;
   if(active.some((a,i)=>active.slice(i+1).some(b=>dist(a,b)<24)))congestion.closePairSamples++;
   if(s.elapsed+1e-8>=MACHINE_RULES.appearAt){
    machine.eligibleSamples++;
    if(!s.machinePosition){
     machine.unavailableSamples++;
     const allowed=sites.filter(q=>dist(q,s.position)>=MACHINE_RULES.playerClearance);
     const clear=allowed.filter(q=>live.every(e=>dist(e,q)>=MACHINE_RULES.enemyClearance));
     if(!allowed.length)machine.playerBlocksAll++;else if(!clear.length)machine.enemyBlocksAllRemaining++;else machine.clearSiteWithoutMachine++;
    }
    if(s.canOpenMachine)machine.openOpportunitySamples++;
   }
   const xp=s.xpEconomy,r=s.runStats;assert.equal(xp.earned,xp.collected+xp.pending);assert.equal(wallet.balance,r.goldCollected);assert.equal(r.goldSpent,0);assert.equal(r.autoGoldSpent,0);
   if(steps%3600===0||s.runResult)checkpoints.push({at:round(s.elapsed),hp:s.hp,level:r.level,kills:r.kills,actors:s.enemies.length,xp:r.xpCollected});
  }
 }
 const d=s.spawnDiagnostics;assert.equal(d.attempts,d.spawned+d.cleared+d.threatLimited+d.anchorLimited);
 const contribution=s.combatContributions,parts=Object.values(contribution.bySource),starterDamage=contribution.bySource[starter]??{hpDamage:0,hits:0,kills:0};
 assert.ok(Math.abs(parts.reduce((n,q)=>n+q.hpDamage,0)-contribution.total.hpDamage)<1e-6);
 assert.equal(parts.reduce((n,q)=>n+q.hits,0),contribution.total.hits);assert.equal(parts.reduce((n,q)=>n+q.kills,0),contribution.total.kills);
 const share=(n,total)=>total>0?round(n/total):null;
 const starterIdentity={rank:s.progression[starter],offered:upgradeTimeline.filter(q=>q.choices.includes(starter)).length,selected:upgradeTimeline.filter(q=>q.id===starter).length,
  observedReleases:releasesByWeapon[starter]??0,releaseShare:share(releasesByWeapon[starter]??0,releaseIds.size),
  hpDamage:round(starterDamage.hpDamage),hpDamageShare:share(starterDamage.hpDamage,contribution.total.hpDamage),kills:starterDamage.kills,killShare:share(starterDamage.kills,contribution.total.kills)};
 assert.equal(starterIdentity.rank,1+starterIdentity.selected);assert.ok(starterIdentity.selected<=starterIdentity.offered);
 if(pistonOpportunity){
  for(const q of pistonOpportunity){assert.equal(q.ready,q.readyNear+q.readyNoTarget);assert.ok(q.near+q.noLive<=q.samples);assert.ok(q.pistonKills<=q.hpHits&&q.hpHits<=q.releases);}
  const total=k=>pistonOpportunity.reduce((n,q)=>n+q[k],0);
  assert.equal(total('pistonKills'),starterIdentity.kills);
  assert.equal(total('hpHits'),starterDamage.hits);
  assert.equal(total('releases'),s.pistonFistStats.strikes);
  assert.equal(total('pistonKills')+total('otherKillsInside')+total('otherKillsOutside'),contribution.total.kills);
  console.log('G14_PISTON_OPPORTUNITY '+JSON.stringify({seed,control,stationaryAware,focusStarter,elapsed:round(s.elapsed),windows:pistonOpportunity}));
 }
 const r=s.runStats,xp=s.xpEconomy;assert.equal(xp.earned,xp.collected+xp.pending);assert.equal(wallet.balance,r.goldCollected);assert.equal(r.goldSpent,0);
 assert.ok(steps>0);if(control==='stationary')assert.equal(movement,0);
 return {starter,control,size,stationaryAware,focusStarter,spineOpeningDamage,seed,starterIdentity,observedReleasesByWeapon:releasesByWeapon,contributions:contribution,upgradeTimeline,finalBuild:Object.fromEntries(['spit','slappy','bubble','wiring','pistonFist','returningSpine','tendril','bone','membrane','regeneration','attack','speed','health'].map(id=>[id,s.progression[id]])),elapsed:round(s.elapsed),outcome:s.runResult?.outcome??'sample-limit',level:r.level,kills:r.kills,xpPerMinute:round(xp.collected*60/s.elapsed),movement:round(movement),stillFraction:round(still/steps),minHpRatio:round(minHpRatio),firstDamage:firstDamage===null?null:round(firstDamage),spawned:seen.size,roles,
  spawnDiagnostics:s.spawnDiagnostics,congestion,machine:{...machine,availableAt:machine.availableAt===null?null:round(machine.availableAt),firstOpenOpportunity:machine.firstOpenOpportunity===null?null:round(machine.firstOpenOpportunity),nearestDistance:machine.nearestDistance===null?null:round(machine.nearestDistance)},
  pressure:{...pressure,damage:round(pressure.damage)},checkpoints};
}
test('matched 300-second bridge diagnostic: sustained pressure, anchor clearance and machine opportunity',()=>{
 const rows=[],policyPairs=[];
 for(const starter of ['pistonFist','returningSpine'])for(const control of ['stationary','anchored']){
  const wide=run(starter,control,'wide'),compact=run(starter,control,'compact');
  rows.push({starter,control,wide,compact});console.log('G14_SUSTAINED_PAIR '+JSON.stringify(rows.at(-1)));
  if(control==='stationary'){
   const candidate=run(starter,control,'compact',true);
   assert.equal(candidate.movement,0);assert.equal(compact.movement,0);
   const pair={starter,control:'stationary',size:'compact',baseline:compact,candidate};policyPairs.push(pair);
   console.log('G14_STATIONARY_SURVIVAL_PAIR '+JSON.stringify(pair));
   console.log('G14_STARTER_IDENTITY '+JSON.stringify({seed:compact.seed,starter,baseline:compact.starterIdentity,candidate:candidate.starterIdentity}));
   if(starter==='pistonFist')logFocusComparison(compact,candidate);
  }else if(starter==='pistonFist'){
   const focused=run(starter,control,'compact',false,17,true);
   console.log('G14_PISTON_ANCHORED_FOCUS '+JSON.stringify({baseline:compact,focused}));
  }
 }
 assert.equal(rows.length,4);assert.equal(policyPairs.length,2);
 const summarize=key=>({survived:policyPairs.filter(q=>q[key].outcome==='sample-limit').length,reachedMachineTime:policyPairs.filter(q=>q[key].machine.eligibleSamples>0).length,totalDamage:round(policyPairs.reduce((n,q)=>n+q[key].pressure.damage,0)),meanElapsed:round(policyPairs.reduce((n,q)=>n+q[key].elapsed,0)/policyPairs.length),meanXpPerMinute:round(policyPairs.reduce((n,q)=>n+q[key].xpPerMinute,0)/policyPairs.length)});
 console.log('G14_STATIONARY_SURVIVAL_SUMMARY '+JSON.stringify({pairs:policyPairs.length,baseline:summarize('baseline'),candidate:summarize('candidate')}));
 for(const size of ['wide','compact']){
  const r=rows.map(q=>q[size]);
  console.log('G14_SUSTAINED_SUMMARY '+JSON.stringify({size,pairs:r.length,survived:r.filter(q=>q.outcome==='sample-limit').length,reachedMachineTime:r.filter(q=>q.machine.eligibleSamples>0).length,machineAvailable:r.filter(q=>q.machine.availableAt!==null).length,machineOpenOpportunity:r.filter(q=>q.machine.firstOpenOpportunity!==null).length,anchorBlockedSamples:r.reduce((a,q)=>a+q.congestion.noLegalAnchor,0),samples:r.reduce((a,q)=>a+q.congestion.samples,0),damage:r.reduce((a,q)=>a+q.pressure.damage,0)}));
 }
 // Diagnostic outcomes are evidence, never force survival or a successful machine interaction.
});

test('compact stationary policy replication on two predeclared independent seeds',()=>{
 const rows=[];
 // Same seed panel as previous starter balance diagnostics; no seed selection by outcomes.
 for(const seed of [0,2027])for(const starter of ['pistonFist','returningSpine']){
  const baseline=run(starter,'stationary','compact',false,seed);
  const candidate=run(starter,'stationary','compact',true,seed);
  assert.equal(baseline.seed,candidate.seed);assert.equal(baseline.movement,0);assert.equal(candidate.movement,0);
  const pair={seed,starter,baseline,candidate};rows.push(pair);
  console.log('G14_STATIONARY_REPLICATION_PAIR '+JSON.stringify(pair));
  console.log('G14_STARTER_IDENTITY '+JSON.stringify({seed,starter,baseline:baseline.starterIdentity,candidate:candidate.starterIdentity}));
  if(starter==='pistonFist')logFocusComparison(baseline,candidate);
 }
 assert.equal(rows.length,4);
 const summarize=key=>({
  survived:rows.filter(q=>q[key].outcome==='sample-limit').length,
  reachedMachineTime:rows.filter(q=>q[key].machine.eligibleSamples>0).length,
  meanElapsed:round(rows.reduce((n,q)=>n+q[key].elapsed,0)/rows.length),
  meanXpPerMinute:round(rows.reduce((n,q)=>n+q[key].xpPerMinute,0)/rows.length),
  damagePerMinute:round(rows.reduce((n,q)=>n+q[key].pressure.damage,0)*60/rows.reduce((n,q)=>n+q[key].elapsed,0)),
  totalDamage:round(rows.reduce((n,q)=>n+q[key].pressure.damage,0))
 });
 const delta=rows.map(q=>({seed:q.seed,starter:q.starter,elapsed:round(q.candidate.elapsed-q.baseline.elapsed),xpPerMinute:round(q.candidate.xpPerMinute-q.baseline.xpPerMinute),baselineOutcome:q.baseline.outcome,candidateOutcome:q.candidate.outcome}));
 console.log('G14_STATIONARY_REPLICATION_SUMMARY '+JSON.stringify({pairs:rows.length,baseline:summarize('baseline'),candidate:summarize('candidate'),delta}));
 // No forced win threshold: report worse or unchanged outcomes as well as improvements.
});

function logFocusComparison(balanced,stationary){
 assert.equal(balanced.seed,stationary.seed);
 const focused=run('pistonFist','stationary','compact',false,balanced.seed,true);
 const combined=run('pistonFist','stationary','compact',true,balanced.seed,true);
 for(const row of [focused,combined]){assert.equal(row.movement,0);assert.equal(row.focusStarter,true);}
 const summary=q=>({outcome:q.outcome,elapsed:q.elapsed,damage:q.pressure.damage,xpPerMinute:q.xpPerMinute,starter:q.starterIdentity,
  releaseRate:round(q.starterIdentity.observedReleases*60/q.elapsed),build:q.finalBuild,upgrades:q.upgradeTimeline});
 console.log('G14_PISTON_FOCUS_FACTORIAL '+JSON.stringify({seed:balanced.seed,balanced:summary(balanced),stationary:summary(stationary),focused:summary(focused),combined:summary(combined)}));
}

test('compact Returning Spine rank-one candidate: sustained stationary and anchored matched panel',()=>{
 const rows=[];
 for(const seed of [0,17,2027])for(const control of ['stationary','anchored']){
  const stationaryAware=control==='stationary';
  const baseline=run('returningSpine',control,'compact',stationaryAware,seed,false,false);
  const candidate=run('returningSpine',control,'compact',stationaryAware,seed,false,true);
  assert.equal(baseline.seed,candidate.seed);
  assert.equal(baseline.spineOpeningDamage,false);assert.equal(candidate.spineOpeningDamage,true);
  assert.equal(baseline.stationaryAware,candidate.stationaryAware);
  if(stationaryAware){assert.equal(baseline.movement,0);assert.equal(candidate.movement,0);}
  const summarize=q=>({elapsed:q.elapsed,outcome:q.outcome,damage:q.pressure.damage,contacts:q.pressure.ordinaryContacts,
   kills:q.kills,level:q.level,xpPerMinute:q.xpPerMinute,starter:q.starterIdentity,
   releaseRate:round(q.starterIdentity.observedReleases*60/q.elapsed),firstDamage:q.firstDamage,
   checkpoints:q.checkpoints,upgradeTimeline:q.upgradeTimeline,machine:q.machine,spawnDiagnostics:q.spawnDiagnostics});
  const pair={seed,control,baseline:summarize(baseline),candidate:summarize(candidate)};
  rows.push(pair);console.log('G14_SPINE_SUSTAINED_PAIR '+JSON.stringify(pair));
 }
 assert.equal(rows.length,6);
 for(const control of ['stationary','anchored']){
  const panel=rows.filter(q=>q.control===control);
  const summary=key=>({survived:panel.filter(q=>q[key].outcome==='sample-limit').length,
   elapsed:round(panel.reduce((a,q)=>a+q[key].elapsed,0)/panel.length),
   damage:round(panel.reduce((a,q)=>a+q[key].damage,0)),
   starterDamageShare:round(panel.reduce((a,q)=>a+(q[key].starter.hpDamageShare??0),0)/panel.length),
   starterReleases:panel.reduce((a,q)=>a+q[key].starter.observedReleases,0)});
  console.log('G14_SPINE_SUSTAINED_SUMMARY '+JSON.stringify({control,pairs:panel.length,baseline:summary('baseline'),candidate:summary('candidate')}));
 }
 // Report outcomes, including regressions; this is not default activation or Hard balance evidence.
});
