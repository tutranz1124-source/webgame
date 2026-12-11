import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {summarizeGoldIncome} from '../src/core/cosmetic-economy.mjs';
const probe=fileURLToPath(new URL('../scripts/balance-probe.mjs',import.meta.url));
function run(seconds,group){
 const args=['--experimental-strip-types',probe,String(seconds),...(group?[group]:[])];
 return execFileSync(process.execPath,args,{encoding:'utf8',timeout:120000,maxBuffer:2*1024*1024});
}
function validate(seconds,group,expected){
 const a=run(seconds,group),b=run(seconds,group);assert.equal(a,b,'identical seeded scenario output');
 const result=JSON.parse(a);assert.equal(result.scenarios.length,expected);
 assert.equal(new Set(result.scenarios.map(x=>x.id)).size,expected);
 for(const x of result.scenarios){
  assert.ok(['sample-limit','defeat','victory'].includes(x.reason),x.id+' terminal status');
  if(x.reason==='sample-limit')assert.ok(x.final.elapsed>=seconds-1e-6,x.id+' simulation stalled before sample limit');
  assert.ok(Number.isFinite(x.final.hp)&&x.final.hp>=0&&x.final.hp<=x.final.maxHp);
  assert.ok(x.maxEnemies<=36);
  if(x.fixture.liveEconomy)console.log('G08_GOLD_INCOME '+JSON.stringify(summarizeGoldIncome(x)));
  console.log('G08_PROBE '+JSON.stringify({id:x.id,liveOffers:x.liveOffers,outcome:x.reason,elapsed:x.final.elapsed,hp:x.final.hp,maxHp:x.final.maxHp,kills:x.final.kills,level:x.final.level,damageTaken:x.damageTaken,maxEnemies:x.maxEnemies,goldSpent:x.final.goldSpent,build:x.final.build,defense:x.defense,xpEconomy:x.final.xpEconomy,damage:x.damage&&{total:x.damage.total,sources:Object.fromEntries(Object.entries(x.damage.sources).filter(([,v])=>v.hits>0)),firstHitAt:x.damage.firstHitAt,lastHit:x.damage.lastHit},upgrades:x.upgrades,upgradeTimeline:x.upgradeTimeline,initial:x.initial,fusionHistory:x.fusionHistory,capstoneReleases:x.capstoneReleases,relayImpacts:x.relayImpacts,momentumReleases:x.momentumReleases,bastionPulses:x.bastionPulses,bastionInterceptions:x.bastionInterceptions,fractureBursts:x.fractureBursts,homeostasisRestored:x.homeostasisRestored,acidTrailStats:x.acidTrailStats,parasiteStats:x.parasiteStats,chitinStats:x.chitinStats,toxicStats:x.toxicStats,hornStats:x.hornStats,serratedStats:x.serratedStats,serratedDiagnostics:x.serratedDiagnostics,adaptiveStats:x.adaptiveStats,interceptions:x.interceptions,bossPatterns:x.bossPatterns,wavePhases:x.wavePhases,waveExposure:x.waveExposure,terminalActors:x.terminalActors,terminalPhase:x.terminalPhase,terminalBoss:x.terminalBoss,firstKillAt:x.firstKillAt,firstLevelAt:x.firstLevelAt}));
 }
 if(group==='g08-wave'||group==='g08-build-aware'||group==='g08-fresh'||group==='g08-focus'||group==='g08-capstone'||group==='g08-branches'||group==='g08-defense-first'||group==='g08-homeostasis'){for(const x of result.scenarios){const e=x.waveExposure;assert.ok(e&&Object.values(e).every(v=>Number.isSafeInteger(v)&&v>=0));assert.ok(e.normal>0);assert.ok(e.peakShooters<=1);assert.ok(e.peakChargers<=2);const phaseSteps=Object.values(x.wavePhases).reduce((a,b)=>a+b,0);assert.ok(e.shooterActorSteps<=phaseSteps);assert.ok(e.chargerActorSteps<=2*phaseSteps);}}
 if(group==='g08-fresh'||group==='g08-focus'||group==='g08-capstone'||group==='g08-branches'||group==='g08-defense-first'||group==='g08-homeostasis'||group==='g08-acid-trail'||group==='g08-parasite'||group==='g08-chitin'||group==='g08-toxic-glands'||group==='g08-horn'||group==='g08-mixed-fresh'){
  for(const x of result.scenarios){
   assert.equal(x.initial.level,1);assert.equal(x.initial.wallet,0);assert.equal(x.initial.xpCollected,0);assert.equal(x.initial.build.spit,1);
   for(const [id,rank] of Object.entries(x.initial.build))if(typeof rank==='number'&&id!=='spit')assert.equal(rank,0);
   assert.deepEqual(x.initial.build.specializations,{});
   assert.ok(x.final.goldSpent<=x.final.goldCollected);
   assert.ok(x.upgradeTimeline.every(q=>q.choices===null||q.choices.includes(q.id)));
   if(!x.fixture.autoGold)assert.equal(x.final.goldSpent,0);
  }
 }
 if(group==='g08-focus'||group==='g08-capstone'||group==='g08-branches'||group==='g08-defense-first'||group==='g08-homeostasis'){
  for(const x of result.scenarios){
   const focus=x.fixture.mutationFocus;assert.ok(['tendril','bone'].includes(focus));
   if(x.final.level>=4)assert.ok(x.upgradeTimeline.some(q=>q.id===focus),'earned focus acquisition: '+x.id);
   assert.ok(x.final.build[focus]>=0&&x.final.build[focus]<=5);
  }
 }
 if(group==='g08-capstone'){for(const x of result.scenarios){const id=x.fixture.mutationFocus==='bone'?'spike-ring':'wide-lash';assert.ok(Object.values(x.capstoneReleases).every(n=>Number.isSafeInteger(n)&&n>=0));if(x.final.build[x.fixture.mutationFocus]===5&&x.reason==='victory')assert.ok(x.capstoneReleases[id]>0,'actual capstone releases: '+x.id);}}
 if(group==='g08-branches'){for(const x of result.scenarios){for(const [id,preference] of Object.entries(x.fixture.preferences)){if(x.final.build[id]>=3){assert.equal(x.final.build.specializations[id],preference);assert.ok(x.upgradeTimeline.some(q=>q.id===id&&q.manual===preference));}}}}
 if(group==='g08-relay'){for(const x of result.scenarios){assert.ok(Number.isSafeInteger(x.relayImpacts)&&x.relayImpacts>=0);if(x.final.build.neural===5&&x.reason==='victory')assert.ok(x.relayImpacts>0);}}
 if(group==='g08-momentum'){for(const x of result.scenarios){assert.ok(Number.isSafeInteger(x.momentumReleases)&&x.momentumReleases>=0);if(x.fixture.idle)assert.equal(x.momentumReleases,0,'stationary build must not invent charge');}}
 if(group==='g08-bastion'){for(const x of result.scenarios){assert.ok(Number.isSafeInteger(x.bastionPulses)&&x.bastionPulses>=0);assert.equal(x.bastionPulses,x.bastionInterceptions);assert.ok(x.bastionPulses<=x.defense.fortressPulses);}}
 if(group==='g08-fracture'){for(const x of result.scenarios){assert.ok(Number.isSafeInteger(x.fractureBursts)&&x.fractureBursts>=0);assert.ok(x.fractureBursts>0,'actual consumed marks: '+x.id);}}
 if(group==='g08-homeostasis'){for(const x of result.scenarios){assert.ok(Number.isFinite(x.homeostasisRestored)&&x.homeostasisRestored>=0);assert.equal(x.final.goldSpent,0);}}
 if(group==='g08-acid-trail'){for(const x of result.scenarios){assert.equal(x.initial.build.acidTrail,0);assert.equal(x.final.goldSpent,0);if(x.final.level>=4){assert.ok(x.upgradeTimeline.some(q=>q.id==='acidTrail'));assert.ok(x.acidTrailStats.deposits>0&&x.acidTrailStats.hits>0);}assert.ok(x.final.build.acidTrail<=5);}}
 if(group==='g08-parasite'){for(const x of result.scenarios){assert.equal(x.initial.build.parasiteSeeds,0);assert.equal(x.final.goldSpent,0);if(x.final.level>=4){assert.ok(x.upgradeTimeline.some(q=>q.id==='parasiteSeeds'));assert.ok(x.parasiteStats.primary>0&&x.parasiteStats.hits>0);}assert.ok(x.parasiteStats.spread<=x.parasiteStats.primary);assert.ok(x.parasiteStats.detonations<=x.parasiteStats.primary+x.parasiteStats.spread);assert.ok(x.final.build.parasiteSeeds<=5);}}
 if(group==='g08-chitin'){for(const x of result.scenarios){assert.equal(x.initial.build.chitinBlades,0);assert.equal(x.final.goldSpent,0);if(x.final.level>=4){assert.ok(x.upgradeTimeline.some(q=>q.id==='chitinBlades'));assert.ok(x.chitinStats.hits>0);}assert.ok(x.chitinStats.contacts>=x.chitinStats.hits);assert.ok(x.final.build.chitinBlades<=5);}}
 if(group==='g08-toxic-glands'){for(const x of result.scenarios){assert.equal(x.initial.build.toxicGlands,0);assert.equal(x.final.goldSpent,0);if(x.final.level>=4){assert.ok(x.upgradeTimeline.some(q=>q.id==='toxicGlands'));assert.ok(x.toxicStats.pulses>0&&x.toxicStats.hits>0);}assert.ok(x.toxicStats.hits<=x.toxicStats.ticks&&x.toxicStats.ticks<=x.toxicStats.exposures*3);assert.ok(x.final.build.toxicGlands<=5);}}
 if(group==='g08-live-economy'){for(const x of result.scenarios){assert.equal(x.fixture.liveEconomy,true);assert.equal(x.initial.level,1);assert.equal(x.initial.wallet,0);assert.equal(x.final.goldSpent,0);assert.equal(x.final.autoGoldSpent,0);assert.ok(x.liveOffers.seen>=x.liveOffers.accepted&&x.liveOffers.accepted>0);assert.ok(x.liveOffers.waitSteps>=x.liveOffers.accepted*29);assert.ok(x.liveOffers.waitSeconds>=x.liveOffers.accepted*.5-1e-6);assert.ok(x.upgradeTimeline.every(q=>q.choices!==null&&q.choices.includes(q.id)));}}
 if(group==='g08-stationary-policy'){for(const x of result.scenarios){assert.equal(x.fixture.stationaryAware,true);assert.equal(x.fixture.idle,true);assert.equal(x.final.goldSpent,0);assert.equal(x.initial.level,1);assert.ok(x.damage.sources.shooter.hp>=0);assert.ok(x.upgradeTimeline.every(q=>q.choices===null||q.choices.includes(q.id)));}}
 if(group==='g08-adaptive'){for(const x of result.scenarios){assert.equal(x.initial.build.adaptiveMembrane,0);assert.equal(x.final.goldSpent,0);assert.ok(x.final.build.adaptiveMembrane>=0&&x.final.build.adaptiveMembrane<=3);assert.ok(Math.abs(x.adaptiveStats.prevented-(x.damage.total.adaptive??0))<1e-6);if(x.final.build.adaptiveMembrane>0&&x.adaptiveStats.hits>0)assert.ok(x.adaptiveStats.prevented>0);}}
 if(group==='g08-serrated'){for(const x of result.scenarios){assert.equal(x.initial.build.serratedTissue,0);assert.equal(x.final.goldSpent,0);assert.ok(x.final.build.serratedTissue>=0&&x.final.build.serratedTissue<=3);assert.ok(x.serratedStats.ticks<=3*x.serratedStats.exposures&&x.serratedStats.hits<=x.serratedStats.ticks);const d=x.serratedDiagnostics;assert.equal(d.completed+d.killedBeforeTick+d.killedAfterTick+d.removed+d.interrupted+d.active,x.serratedStats.exposures);assert.ok(d.damage>=0&&d.kills<=x.serratedStats.hits);}}
 if(group==='g08-horn'){for(const x of result.scenarios){assert.equal(x.initial.build.bioelectricHorn,0);assert.equal(x.final.goldSpent,0);if(x.final.level>=4){assert.ok(x.upgradeTimeline.some(q=>q.id==='bioelectricHorn'));assert.ok(x.hornStats.casts>0&&x.hornStats.hits>0);}assert.ok(x.hornStats.hits<=3*x.hornStats.casts);assert.ok(x.final.build.bioelectricHorn<=5);}}
 if(group==='g08-mixed-fresh'||group==='g08-mixed-prebuilt'){for(const x of result.scenarios){assert.equal(x.final.goldSpent,0);const ids=['acidTrail','parasiteSeeds','chitinBlades','toxicGlands','bioelectricHorn'];assert.ok(ids.every(id=>Number.isInteger(x.final.build[id])&&x.final.build[id]>=0&&x.final.build[id]<=5));assert.ok(['spit','slappy','bubble','wiring','shock','slobber','acid','handshake','neural','kinetic','fortress','tendril','bone',...ids].filter(id=>x.final.build[id]>0).length<=4);assert.ok(x.parasiteStats.spread<=x.parasiteStats.primary);assert.ok(x.toxicStats.ticks<=3*x.toxicStats.exposures);assert.ok(x.hornStats.hits<=3*x.hornStats.casts);assert.ok(x.chitinStats.hits<=x.chitinStats.contacts);}}
 if(group==='g08-boss'){const dual=result.scenarios.find(x=>x.id==='g08-dual-defense-boss-idle');assert.notEqual(dual.reason,'sample-limit','advanced boss must not indefinitely stall stationary dual defense');}
 if(group==='g08-matched'){
  for(const name of ['kinetic','tendril','bone']){const x=result.scenarios.find(q=>q.id==='g08-'+name+'-matched-idle');assert.ok(x.interceptions[name]>0,name+' stationary counterplay must occur');}
  const neural=result.scenarios.find(x=>x.id==='g08-neural-matched-idle');assert.ok(neural.final.level>1&&neural.final.xpCollected>=4,'stationary ranged progression must collect earned XP');
  for(const x of result.scenarios.filter(x=>x.fixture.pair==='g08-fortress')){assert.ok(x.defense.fortressPulses>0,x.id+' never pulsed');assert.ok(x.final.kills>0,x.id+' failed to progress');}
  for(const x of result.scenarios.filter(x=>x.fixture.idle)){const peer=result.scenarios.find(q=>q.fixture.pair===x.fixture.pair&&!q.fixture.idle);assert.ok(peer);const {id,idle,...rest}=x.fixture,{id:peerId,idle:peerIdle,...peerRest}=peer.fixture;assert.deepEqual(rest,peerRest);}
 }
}
test('G07 seven baseline scenarios repeat deterministically for 180 simulated seconds', {timeout:250000},()=>validate(180,undefined,7));
test('G08 seven matched idle/auto pairs repeat deterministically to 720 seconds or terminal state', {timeout:250000},()=>validate(720,'g08-matched',14));

test('G08 stationary survival policy comparison repeats all seven starting builds', {timeout:250000},()=>validate(720,'g08-survival',7));

test('G08 advanced boss opt-in matched builds repeat deterministically', {timeout:250000},()=>validate(720,'g08-boss',14));

test('G08 authored wave pacing matched idle/auto fixtures repeat deterministically', {timeout:250000},()=>validate(720,'g08-wave',14));

test('G08 opt-in build-aware policy repeats four matched evolution pairs', {timeout:250000},()=>validate(720,'g08-build-aware',8));

test('G08 eight genuine level-one starts with earned-only economy repeat deterministically', {timeout:250000},()=>validate(720,'g08-fresh',8));

test('G08 focused fresh-start Tendril and Bone strategies repeat eight matched scenarios', {timeout:250000},()=>validate(720,'g08-focus',8));

test('G08 rank-five capstones repeat eight focused fresh starts', {timeout:250000},()=>validate(720,'g08-capstone',8));

test('G08 four alternate Bone specialization choices in matched fresh starts', {timeout:250000},()=>validate(720,'g08-branches',8));
test('G08 Neural execution relay repeats two matched wave fixtures', {timeout:250000},()=>validate(720,'g08-relay',2));

test('G08 momentum shockwave repeats matched movement and stationary wave fixtures', {timeout:250000},()=>validate(720,'g08-momentum',2));

test('G08 Bastion Pulse repeats two matched Fortress wave fixtures', {timeout:250000},()=>validate(720,'g08-bastion',2));

test('G08 defense-first XP progression repeats four focused fresh starts without gold spending', {timeout:250000},()=>validate(720,'g08-defense-first',4));

test('G08 fracture synergy repeats matched dual-mutation wave fixtures', {timeout:250000},()=>validate(720,'g08-fracture',2));

test('G08 Homeostasis repeats four XP-only focused defense-first scenarios', {timeout:250000},()=>validate(720,'g08-homeostasis',4));

test('G08 Acid Trail repeats two genuine XP-only fresh starts', {timeout:250000},()=>validate(720,'g08-acid-trail',2));

test('G08 Parasite Seeds repeats two genuine XP-only fresh starts', {timeout:250000},()=>validate(720,'g08-parasite',2));

test('G08 Chitin Blades repeats two genuine XP-only fresh starts', {timeout:250000},()=>validate(720,'g08-chitin',2));

test('G08 Toxic Glands repeats two genuine XP-only fresh starts', {timeout:250000},()=>validate(720,'g08-toxic-glands',2));

test('G08 Bioelectric Horn repeats two genuine XP-only fresh starts', {timeout:250000},()=>validate(720,'g08-horn',2));

test('G08 full mixed XP weapon catalog repeats fresh starts', {timeout:250000},()=>validate(720,'g08-mixed-fresh',2));
test('G08 mixed four-slot prebuilt combinations repeat in both movement modes', {timeout:250000},()=>validate(720,'g08-mixed-prebuilt',4));

test('G08 Serrated Tissue repeats two genuine XP-only fresh starts',{timeout:250000},()=>validate(720,'g08-serrated',2));

test('G08 Adaptive Membrane repeats two genuine XP-only fresh starts',{timeout:250000},()=>validate(720,'g08-adaptive',2));

test('G08 stationary-aware policy repeats eight matched genuine XP-only idle starts',{timeout:250000},()=>validate(720,'g08-stationary-policy',8));

test('G08 live economy repeats four earned-only starts with delayed mutation acceptance and zero mutation Gold',{timeout:250000},()=>validate(720,'g08-live-economy',4));

test('G13 matched opt-in defeat settlement conserves combat, XP and earned Gold across full runs',{timeout:250000},()=>{
 const raw=run(720,'g13-defeat-settlement');assert.equal(raw,run(720,'g13-defeat-settlement'),'identical paired output');
 const rows=JSON.parse(raw).scenarios;assert.equal(rows.length,8);
 const controls=rows.filter(x=>!x.fixture.settleDefeatGold);assert.equal(controls.length,4);
 let defeats=0,victories=0;
 for(const control of controls){
  const enabled=rows.find(x=>x.id===control.id+'-settle-defeat');assert.ok(enabled);
  const {id,settleDefeatGold,...config}=enabled.fixture,{id:controlId,...controlConfig}=control.fixture;
  assert.deepEqual(config,controlConfig);
  assert.equal(control.reason,enabled.reason);assert.ok(['victory','defeat'].includes(control.reason));
  if(control.reason==='defeat')defeats++;else victories++;
  const before=summarizeGoldIncome(control),after=summarizeGoldIncome(enabled);
  assert.equal(after.generated,before.generated);assert.equal(after.collected,before.generated);assert.equal(after.pending,0);
  assert.equal(after.wallet,before.wallet+before.pending);
  const {goldCollected:oldCollected,goldPending:oldPending,wallet:oldWallet,...oldFinal}=control.final;
  const {goldCollected:newCollected,goldPending:newPending,wallet:newWallet,...newFinal}=enabled.final;
  assert.deepEqual(newFinal,oldFinal,'terminal gameplay state apart from Gold');
  const {id:a,fixture:b,final:c,...oldTrace}=control,{id:d,fixture:e,final:f,...newTrace}=enabled;
  assert.deepEqual(newTrace,oldTrace,'full recorded trace including checkpoints and per-mutation contributions');
  console.log('G13_DEFEAT_SETTLEMENT '+JSON.stringify({id:control.id,outcome:control.reason,elapsed:before.elapsed,kills:before.kills,priorCollected:before.collected,priorPending:before.pending,settledCollected:after.collected,settledPending:after.pending,generated:after.generated,contributions:enabled.contributions}));
 }
 assert.ok(defeats>0&&victories>0,'cover both terminal outcomes');
});
