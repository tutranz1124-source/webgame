// Matched, earned-XP diagnostic. No rank injection, persistent saves or renderer assumptions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {DEFAULT_AUTO_UPGRADE} from '../src/core/auto-upgrade.ts';
import {autoPilot} from '../src/core/auto-pilot.ts';
import {STEP,SPEED,RADIUS,battlefieldBounds,withinBattlefield,clampBattlefield} from '../src/core/feasibility.ts';
import {beginAdvancedBossAttack,bossPatternDistance,newBoss,BOSS_RULES,BOSS_PATTERNS} from '../src/core/boss-director.ts';

const sampleSeconds=120;
const zero={x:0,y:0};
const round=n=>Math.round(n*1000)/1000;
const mean=values=>round(values.reduce((a,b)=>a+b,0)/values.length);
const starters=['spit','pistonFist','returningSpine'];
const seeds=[0,17];
const controls=['stationary','auto'];
const policy={...DEFAULT_AUTO_UPGRADE,xp:true,gold:false,style:'balanced',buildAware:true};
function run({field,starter,seed,control,opening=false}){
 const wallet=new GoldWallet(0);
 // Deliberately disable fusion and specialization for a fully automatic,
 // comparable early progression sample; both arms share all other flags.
 const s=new VisualCombat(false,wallet,false,false,{
  battlefield:field,seed,starterWeapon:starter,pistonFist:true,returningSpine:true,starterOpening:opening,
  selectableStartersOnly:true,cosmeticOnlyGold:true,pauseOnLevelUp:false,
  advancedBoss:true,encounterWaves:true
 },false,true,false);
 s.setPause('start',false);
 assert.equal(s.progression[starter],1);assert.equal(s.progression.activeSlots,1);
 assert.equal(s.progression.level,1);assert.equal(s.progression.xp,0);
 const attacks=new Set(),actors=new Set();
 const releases={},upgrades={},enemyRoles={normal:0,charger:0,shooter:0,other:0};
 let damage=0,distance=0,stillSteps=0,attackStillSteps=0,attackSteps=0,steps=0;
 let firstKill=null,firstLevel=null,firstDamage=null,firstRelease=null,peakEnemies=0;
 let minimumHp=1,offerAge=0,observedOffer=null,firstOffer=null;
 for(let i=0;i<Math.ceil(sampleSeconds/STEP)&&!s.runResult;i++){
  const offer=s.progression.offer;
  if(offer!==observedOffer){observedOffer=offer;offerAge=s.elapsed;if(offer&&!firstOffer)firstOffer=offer.choices.map(q=>q.id);}
  // Same bounded response delay in both arms; no forced or synthetic XP choices.
  if(offer&&s.elapsed-offerAge+1e-9>=.5){
   const decision=s.autoUpgrade(policy);
   assert.equal(decision.kind,'xp','legal earned XP offer must be accepted');
   upgrades[decision.id]=(upgrades[decision.id]??0)+1;
  }
  assert.equal(s.paused,false);
  const before={...s.position},at=s.elapsed;
  s.advance(STEP,control==='stationary'?zero:autoPilot(s,control==='anchored'?{mode:'anchored'}:undefined));
  assert.ok(s.elapsed>at);
  steps++;
  const moved=Math.hypot(s.position.x-before.x,s.position.y-before.y);
  distance+=moved;const still=moved<=1e-8;if(still)stillSteps++;
  const packet=s.drainArsenalPresentation();
  let active=false;
  for(const q of packet.attacks){
   if(q.phase==='active')active=true;
   if(attacks.has(q.id))continue;
   attacks.add(q.id);releases[q.weapon]=(releases[q.weapon]??0)+1;
   firstRelease??=s.elapsed;
  }
  if(active){attackSteps++;if(still)attackStillSteps++;}
  for(const impact of s.drainImpacts())if(impact.target===-1&&impact.amount>0){damage+=impact.amount;firstDamage??=s.elapsed;}
  s.drainEvolutionCues();s.drainFusionCues();
  for(const e of s.enemies)if(!actors.has(e.id)){
   actors.add(e.id);enemyRoles[e.charger?'charger':e.shooter?'shooter':e.elite||e.variant||e.tactical||e.exploder||e.splitter?'other':'normal']++;
  }
  peakEnemies=Math.max(peakEnemies,s.enemies.length);
  minimumHp=Math.min(minimumHp,s.hp/s.progression.maxHp);
  if(s.kills>0)firstKill??=s.elapsed;
  if(s.progression.level>1)firstLevel??=s.elapsed;
  // Actual per-step bounds and conservation; no assertion that either map wins.
  assert.ok(withinBattlefield(s.position,s.battleBounds,RADIUS));
  assert.ok(s.enemies.every(e=>withinBattlefield(e,s.battleBounds,RADIUS)));
  assert.ok(s.pickups.every(p=>withinBattlefield(p,s.battleBounds)));
  assert.ok(s.shots.every(p=>withinBattlefield(p,s.battleBounds)));
  if(packet.spine)assert.ok(withinBattlefield(packet.spine,s.battleBounds));
  assert.ok(s.enemies.length<=36&&s.progression.activeSlots<=4);
  if(i%60===0||s.runResult){
   const xp=s.xpEconomy,r=s.runStats;
   assert.equal(xp.earned,xp.collected+xp.pending);
   assert.equal(r.goldSpent,0);assert.equal(r.autoGoldSpent,0);
   assert.equal(wallet.balance,r.goldCollected);
  }
 }
 const r=s.runStats,xp=s.xpEconomy;
 assert.equal(xp.earned,xp.collected+xp.pending);
 assert.equal(wallet.balance,r.goldCollected);assert.equal(r.goldSpent,0);
 assert.ok(steps>0&&Number.isFinite(distance));
 if(control==='stationary')assert.equal(distance,0);
 const time=s.elapsed;
 return {field,starter,seed,control,opening,outcome:s.runResult?.outcome??'sample-limit',elapsed:round(time),
  level:r.level,kills:r.kills,xpEarned:xp.earned,xpCollected:xp.collected,xpPending:xp.pending,
  xpPerMinute:round(xp.collected*60/time),damage:round(damage),minimumHp:round(minimumHp),
  goldCollected:r.goldCollected,goldPending:r.goldPending,movement:round(distance),stillFraction:round(stillSteps/steps),releaseFramesStill:attackSteps?round(attackStillSteps/attackSteps):null,
  releases:attacks.size,releasesPerMinute:round(attacks.size*60/time),byWeapon:releases,
  spawned:actors.size,enemyRoles,peakEnemies,upgrades,
  firstOffer,firstKill:firstKill===null?null:round(firstKill),firstLevel:firstLevel===null?null:round(firstLevel),
  firstDamage:firstDamage===null?null:round(firstDamage),firstRelease:firstRelease===null?null:round(firstRelease)};
}
test('paired 120-second fresh-start bridge and arena samples preserve core invariants',()=>{
 const pairs=[];
 for(const starter of starters)for(const seed of seeds)for(const control of controls){
  const arena=run({field:'arena',starter,seed,control}),bridge=run({field:'bridge',starter,seed,control});
  pairs.push({starter,seed,control,arena,bridge});
 }
 assert.equal(pairs.length,12);
 for(const p of pairs)console.log('G14_FIELD_PAIR '+JSON.stringify(p));
 for(const control of controls){
  const rows=pairs.filter(p=>p.control===control);
  const totals=field=>({survived:rows.filter(p=>p[field].outcome==='sample-limit').length,
   meanElapsed:mean(rows.map(p=>p[field].elapsed)),meanXpPerMinute:mean(rows.map(p=>p[field].xpPerMinute)),
   meanReleasesPerMinute:mean(rows.map(p=>p[field].releasesPerMinute)),meanMovement:mean(rows.map(p=>p[field].movement)),
   meanStillFraction:mean(rows.map(p=>p[field].stillFraction)),meanDamage:mean(rows.map(p=>p[field].damage))});
  console.log('G14_FIELD_SUMMARY '+JSON.stringify({control,pairs:rows.length,arena:totals('arena'),bridge:totals('bridge')}));
 }
});

// Pure, locked-pattern geometric reachability, not proof of safe live dodging.
// Samples 32 headings and eight distances at base movement speed, no hazards,
// knockback, control zones, human reaction delay or crowd constraints.
test('bridge and arena locked boss warnings have sampled escape endpoints from representative positions',()=>{
 const rows=[];
 for(const field of ['arena','bridge']){
  const b=battlefieldBounds(field);
  const targets=[{x:600,y:600},{x:b.minX+RADIUS,y:b.minZ+RADIUS},{x:b.maxX-RADIUS,y:b.maxZ-RADIUS},{x:(b.minX+b.maxX)/2,y:b.minZ+RADIUS}];
  for(const target of targets)for(const kind of ['slam','reactor','inspection']){
   const origin=clampBattlefield({x:target.x<((b.minX+b.maxX)/2)?target.x+50:target.x-50,y:target.y},b,RADIUS);
   const state={...newBoss(),attacks:kind==='inspection'?0:kind==='reactor'?1:2};
   const p=beginAdvancedBossAttack(state,BOSS_RULES.hp*.3,origin,target,b).pattern;
   assert.equal(p.kind,kind);assert.ok(withinBattlefield(p,b));
   if(kind==='inspection')assert.ok(withinBattlefield({x:p.endX,y:p.endY},b));
   const maxDistance=SPEED*p.windup;
   let best=bossPatternDistance(p,target)-p.radius,minimumSafe=null;
   for(let i=0;i<32;i++)for(let j=1;j<=8;j++){
    const angle=i*Math.PI/16,travel=maxDistance*j/8;
    const endpoint=clampBattlefield({x:target.x+Math.cos(angle)*travel,y:target.y+Math.sin(angle)*travel},b,RADIUS);
    assert.ok(withinBattlefield(endpoint,b,RADIUS));
    const actual=Math.hypot(endpoint.x-target.x,endpoint.y-target.y);
    assert.ok(actual<=maxDistance+1e-8);
    const clearance=bossPatternDistance(p,endpoint)-p.radius;
    best=Math.max(best,clearance);
    if(clearance>0)minimumSafe=minimumSafe===null?actual:Math.min(minimumSafe,actual);
   }
   rows.push({field,kind,target,windup:BOSS_PATTERNS[kind].windup,bestClearance:round(best),minimumSampledTravel:minimumSafe===null?null:round(minimumSafe),sampledEscape:best>0});
  }
 }
 assert.equal(rows.length,24);
 for(const field of ['arena','bridge']){
  const subset=rows.filter(r=>r.field===field);
  console.log('G14_FIELD_ESCAPE '+JSON.stringify({field,found:subset.filter(r=>r.sampledEscape).length,total:subset.length,rows:subset}));
  assert.ok(subset.some(r=>r.kind==='reactor'&&r.sampledEscape));
 }
});

test('anchored bridge steering is opt-in, stops in safe ordinary encounters, and delegates hazards',()=>{
 const p={x:600,y:600},b=battlefieldBounds('bridge');
 const state={battlefield:'bridge',battleBounds:b,position:p,elapsed:10,enemies:[],pickups:[],goldDrops:[],hostileShots:[],paused:false,defeated:false,xpCollectionRadius:320,
 progression:{spit:0,slappy:0,bubble:0,wiring:0,shock:0,pistonFist:1}};
 const opt={mode:'anchored'};
 const normal={id:1,x:800,y:600,hp:20};
 const far={...state,enemies:[normal]};
 assert.deepEqual(autoPilot(far,opt),zero);assert.notDeepEqual(autoPilot(far),zero);
 const close={...state,enemies:[{...normal,x:630}]};
 assert.deepEqual(autoPilot(close,opt),autoPilot(close));assert.notDeepEqual(autoPilot(close),zero);
 const special={...far,enemies:[{...normal,shooter:{phase:'position',remaining:0,dx:0,dy:0}}]};
 assert.deepEqual(autoPilot(special,opt),autoPilot(special));
 const warning={...far,hostileShots:[{x:630,y:600,vx:-190,vy:0,life:1}]};
 assert.deepEqual(autoPilot(warning,opt),autoPilot(warning));
 const magnet={...far,pickups:[{id:2,x:480,y:600}],goldDrops:[{id:3,x:440,y:600}]};
 assert.deepEqual(autoPilot(magnet,opt),zero);
 const outside={...magnet,xpCollectionRadius:100};
 assert.deepEqual(autoPilot(outside,opt),autoPilot(outside));assert.notDeepEqual(autoPilot(outside),zero);
 const quietGold={...state,goldDrops:[{id:3,x:440,y:600}]};
 assert.deepEqual(autoPilot(quietGold,opt),autoPilot(quietGold));assert.notDeepEqual(autoPilot(quietGold),zero);
 const arena={...far,battlefield:'arena',battleBounds:battlefieldBounds('arena')};
 assert.deepEqual(autoPilot(arena,opt),autoPilot(arena));
 assert.deepEqual(autoPilot({...far,paused:true},opt),zero);
 assert.deepEqual(autoPilot({...far,defeated:true},opt),zero);
 assert.deepEqual(autoPilot(far),autoPilot(far,{mode:'standard'}));
});
test('matched bridge standard versus anchored steering reports actual tradeoffs',()=>{
 const pairs=[];
 for(const starter of starters)for(const seed of seeds){
  const standard=run({field:'bridge',starter,seed,control:'auto'});
  const anchored=run({field:'bridge',starter,seed,control:'anchored'});
  pairs.push({starter,seed,standard,anchored});
 }
 assert.equal(pairs.length,6);
 for(const row of pairs)console.log('G14_ANCHOR_PAIR '+JSON.stringify(row));
 const summarize=key=>({survived:pairs.filter(p=>p[key].outcome==='sample-limit').length,
   elapsed:mean(pairs.map(p=>p[key].elapsed)),xpPerMinute:mean(pairs.map(p=>p[key].xpPerMinute)),
   movement:mean(pairs.map(p=>p[key].movement)),stillFraction:mean(pairs.map(p=>p[key].stillFraction)),
   damage:mean(pairs.map(p=>p[key].damage)),releaseFramesStill:mean(pairs.map(p=>p[key].releaseFramesStill??0)),
   goldCollected:mean(pairs.map(p=>p[key].goldCollected)),goldPending:mean(pairs.map(p=>p[key].goldPending))});
 console.log('G14_ANCHOR_SUMMARY '+JSON.stringify({pairs:pairs.length,standard:summarize('standard'),anchored:summarize('anchored')}));
 // Diagnostics only: a worse candidate must be reported, not hidden by retries,
 // synthetic resources or changing the standard control arm.
});

test('first earned starter opening is opt-in, legal, immutable and paid with XP',()=>{
 function fresh(starter,extra={}){
  return new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',starterWeapon:starter,pistonFist:true,returningSpine:true,starterOpening:true,cosmeticOnlyGold:true,pauseOnLevelUp:false,...extra},false,true,false);
 }
 for(const starter of ['pistonFist','returningSpine']){
  const s=fresh(starter),p=s.progression,old=fresh(starter,{starterOpening:false}).progression;
  assert.equal(p.offer,null);assert.equal(p.level,1);assert.equal(p[starter],1);
  p.addXp(3);assert.equal(p.offer,null);p.addXp(1);
  const offer=p.offer;assert.deepEqual(offer.choices.map(q=>q.id),[starter,'wiring','membrane']);
  assert.ok(Object.isFrozen(offer)&&Object.isFrozen(offer.choices)&&offer.choices.every(Object.isFrozen));
  assert.equal(p.accept(offer.id+1,starter),false);assert.equal(p.accept(offer.id,'spit'),false);
  assert.equal(p.xp,4);assert.equal(p[starter],1);assert.equal(p.activeSlots,1);
  assert.equal(p.accept(offer.id,starter),true);assert.equal(p[starter],2);assert.equal(p.xp,0);
  assert.equal(p.level,2);assert.equal(p.activeSlots,1);assert.equal(p.accept(offer.id,starter),false);
  old.addXp(4);assert.ok(old.accept(old.offer.id,'slappy'));
  // Isolate level-two rotation by taking the same eligible choice in both modes.
  const a=fresh(starter).progression,b=fresh(starter,{starterOpening:false}).progression;
  a.addXp(4);b.addXp(4);assert.ok(a.accept(a.offer.id,'wiring')&&b.accept(b.offer.id,'spit'));
  assert.equal(a.level,b.level);
  // With the same rank state, the second offer must exactly match the legacy rotation.
  a.wiring=0;a.spit=1;
  a.addXp(6);b.addXp(6);assert.deepEqual(a.offer,b.offer);
  for(const gate of [{battlefield:'arena'},{cosmeticOnlyGold:false},{starterOpening:false}]){
   const q=fresh(starter,gate).progression;q.addXp(4);assert.deepEqual(q.offer.choices.map(c=>c.id),['spit','slappy','speed']);
  }
 }
 const spit=fresh('spit').progression,base=fresh('spit',{starterOpening:false}).progression;
 spit.addXp(4);base.addXp(4);assert.deepEqual(spit.offer,base.offer);
});
test('matched stationary starter openings report survival and earned progression without steering changes',()=>{
 const pairs=[];
 for(const starter of ['pistonFist','returningSpine'])for(const seed of [0,17,2027]){
  const control=run({field:'bridge',starter,seed,control:'stationary'});
  const candidate=run({field:'bridge',starter,seed,control:'stationary',opening:true});
  assert.deepEqual(candidate.firstOffer,[starter,'wiring','membrane']);
  assert.equal(control.movement,0);assert.equal(candidate.movement,0);
  pairs.push({starter,seed,control,candidate});
 }
 for(const row of pairs)console.log('G14_OPENING_PAIR '+JSON.stringify(row));
 const summarize=key=>({survived:pairs.filter(p=>p[key].outcome==='sample-limit').length,elapsed:mean(pairs.map(p=>p[key].elapsed)),xpPerMinute:mean(pairs.map(p=>p[key].xpPerMinute)),damage:mean(pairs.map(p=>p[key].damage)),level:mean(pairs.map(p=>p[key].level))});
 console.log('G14_OPENING_SUMMARY '+JSON.stringify({pairs:pairs.length,control:summarize('control'),candidate:summarize('candidate')}));
});
