// Matched, earned-XP diagnostic. No rank injection, persistent saves or renderer assumptions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {DEFAULT_AUTO_UPGRADE} from '../src/core/auto-upgrade.ts';
import {autoPilot} from '../src/core/auto-pilot.ts';
import {waveSnapshot,bridgeOpeningWave,BRIDGE_OPENING_PACING} from '../src/core/encounter-waves.ts';
import {STEP,SPEED,RADIUS,Foundation,battlefieldBounds,withinBattlefield,clampBattlefield,bridgeSpawnAnchor,bridgeSpawnDistance,bridgeMachineSites} from '../src/core/feasibility.ts';
import {beginAdvancedBossAttack,bossPatternDistance,newBoss,BOSS_RULES,BOSS_PATTERNS} from '../src/core/boss-director.ts';

const sampleSeconds=120;
const zero={x:0,y:0};
const round=n=>Math.round(n*1000)/1000;
const mean=values=>round(values.reduce((a,b)=>a+b,0)/values.length);
const starters=['spit','pistonFist','returningSpine'];
const seeds=[0,17];
const controls=['stationary','auto'];
const policy={...DEFAULT_AUTO_UPGRADE,xp:true,gold:false,style:'balanced',buildAware:true};
function run({field,starter,seed,control,pacing=false,size='wide'}){
 const wallet=new GoldWallet(0);
 // Deliberately disable fusion and specialization for a fully automatic,
 // comparable early progression sample; both arms share all other flags.
 const s=new VisualCombat(false,wallet,false,false,{
  battlefield:field,bridgeSize:size,seed,starterWeapon:starter,pistonFist:true,returningSpine:true,bridgeOpeningPacing:pacing,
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
 let minimumHp=1,offerAge=0,observedOffer=null;const early={};
 for(let i=0;i<Math.ceil(sampleSeconds/STEP)&&!s.runResult;i++){
  const offer=s.progression.offer;
  if(offer!==observedOffer){observedOffer=offer;offerAge=s.elapsed;}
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
  for(const mark of [10,20,30,45,60])if(!early[mark]&&s.elapsed+1e-8>=mark)early[mark]={kills:s.kills,spawned:actors.size,level:s.progression.level,hp:s.hp,xp:s.runStats.xpCollected};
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
 return {field,starter,seed,control,pacing,size,outcome:s.runResult?.outcome??'sample-limit',elapsed:round(time),
  level:r.level,kills:r.kills,xpEarned:xp.earned,xpCollected:xp.collected,xpPending:xp.pending,
  xpPerMinute:round(xp.collected*60/time),damage:round(damage),minimumHp:round(minimumHp),
  goldCollected:r.goldCollected,goldPending:r.goldPending,movement:round(distance),stillFraction:round(stillSteps/steps),releaseFramesStill:attackSteps?round(attackStillSteps/attackSteps):null,
  releases:attacks.size,releasesPerMinute:round(attacks.size*60/time),byWeapon:releases,
  spawned:actors.size,enemyRoles,peakEnemies,upgrades,early,
  firstKill:firstKill===null?null:round(firstKill),firstLevel:firstLevel===null?null:round(firstLevel),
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

test('bridge opening cadence is explicit, bounded and leaves nonopening waves untouched',()=>{
 const base=waveSnapshot(0);
 assert.equal(bridgeOpeningWave(base,0).interval,1.8);
 assert.equal(bridgeOpeningWave(waveSnapshot(20),20).interval,1.8);
 let prev=Infinity;
 for(let i=0;i<=450;i++){
  const elapsed=i/10,w=waveSnapshot(elapsed),p=bridgeOpeningWave(w,elapsed);
  assert.ok(p.interval<=prev+1e-9&&p.interval>=w.interval);
  assert.deepEqual({...p,interval:w.interval},w);
  assert.ok(Object.isFrozen(p));prev=p.interval;
 }
 for(const at of [45,48,60,90,330,600]){
  const w=waveSnapshot(at);assert.equal(bridgeOpeningWave(w,at),w);
 }
 for(const w of [waveSnapshot(1,true),waveSnapshot(1,false,true),waveSnapshot(50)])assert.equal(bridgeOpeningWave(w,1),w);
 for(const elapsed of [-1,NaN,Infinity])assert.equal(bridgeOpeningWave(base,elapsed),base);
 const start=(extra={})=>new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',cosmeticOnlyGold:true,encounterWaves:true,bridgeOpeningPacing:true,...extra},false,true,false);
 const a=start();assert.equal(a.encounterWave.interval,1.8);
 for(const g of [{battlefield:'arena'},{cosmeticOnlyGold:false},{bridgeOpeningPacing:false}]){
  assert.equal(start(g).encounterWave.interval,base.interval);
 }
 const hard=start({difficulty:'hard'}),legacy=start({difficulty:'hard',bridgeOpeningPacing:false});
 assert.deepEqual(hard.encounterWave,legacy.encounterWave);
 assert.equal(start({encounterWaves:false}).encounterWave,null);
 // Real spawn clock, same seed and zero movement, no rank injections.
 const baseline=start({bridgeOpeningPacing:false}),candidate=start();
 for(const s of [baseline,candidate])s.setPause('start',false);
 const counts=[new Set(),new Set()];
 for(let i=0;i<60*10;i++)for(const [j,s] of [baseline,candidate].entries()){
  if(s.progression.offer)s.choose(s.progression.offer.id,s.progression.offer.choices[0].id);
  s.advance(STEP,zero);for(const e of s.enemies)counts[j].add(e.id);
 }
 assert.ok(counts[1].size>0&&counts[1].size<counts[0].size);
});
test('matched stationary bridge opening cadence reports survival versus XP throughput',()=>{
 const pairs=[];
 for(const starter of starters)for(const seed of [0,17,2027]){
  const control=run({field:'bridge',starter,seed,control:'stationary'});
  const candidate=run({field:'bridge',starter,seed,control:'stationary',pacing:true});
  assert.equal(control.movement,0);assert.equal(candidate.movement,0);
  pairs.push({starter,seed,control,candidate});
 }
 for(const row of pairs)console.log('G14_PACING_PAIR '+JSON.stringify(row));
 const summarize=key=>({survived:pairs.filter(p=>p[key].outcome==='sample-limit').length,elapsed:mean(pairs.map(p=>p[key].elapsed)),xpPerMinute:mean(pairs.map(p=>p[key].xpPerMinute)),damage:mean(pairs.map(p=>p[key].damage)),level:mean(pairs.map(p=>p[key].level)),spawned:mean(pairs.map(p=>p[key].spawned))});
 console.log('G14_PACING_SUMMARY '+JSON.stringify({pairs:pairs.length,control:summarize('control'),candidate:summarize('candidate')}));
});

test('compact bridge is opt-in with authoritative bounds, anchors and reachable machine sites',()=>{
 const wide=battlefieldBounds('bridge'),compact=battlefieldBounds('bridge','compact');
 assert.deepEqual(wide,{minX:300,maxX:900,minZ:510,maxZ:690});
 assert.deepEqual(compact,{minX:420,maxX:780,minZ:530,maxZ:670});
 assert.ok(Object.isFrozen(compact));assert.throws(()=>new Foundation('bridge','bad'),RangeError);
 assert.deepEqual(new Foundation('arena','compact').battleBounds,battlefieldBounds('arena'));
 const sim=new Foundation('bridge','compact');sim.setPause('start',false);
 for(let i=0;i<300;i++)sim.advance(STEP,{x:1,y:1});
 assert.deepEqual(sim.position,{x:768,y:658});
 for(let i=0;i<300;i++)sim.advance(STEP,{x:-1,y:-1});
 assert.deepEqual(sim.position,{x:432,y:542});
 for(const size of ['wide','compact','extended']){
  const b=battlefieldBounds('bridge',size),anchors=Array.from({length:8},(_,i)=>bridgeSpawnAnchor(i,size)),distance=bridgeSpawnDistance(size);
  assert.equal(new Set(anchors.map(p=>p.x+','+p.y)).size,8);
  assert.ok(anchors.every(q=>withinBattlefield(q,b,RADIUS)));
  for(let i=0;i<anchors.length;i++)for(let j=i+1;j<anchors.length;j++)assert.ok(Math.hypot(anchors[i].x-anchors[j].x,anchors[i].y-anchors[j].y)>=30);
  let singleBlockFailures=0,samples=0;
  for(let x=b.minX+RADIUS;x<=b.maxX-RADIUS;x+=7)for(let y=b.minZ+RADIUS;y<=b.maxZ-RADIUS;y+=7){
   const legal=anchors.filter(q=>Math.hypot(q.x-x,q.y-y)>=distance);
   assert.ok(legal.length);samples++;if(legal.length<2)singleBlockFailures++;
  }
  console.log('G14_COMPACT_ANCHORS '+JSON.stringify({size,samples,singleBlockFailures}));
  assert.equal(singleBlockFailures,0);
  for(const p of bridgeMachineSites(size))assert.ok(withinBattlefield(p,b,RADIUS));
 }
});
test('paired compact bridge combat with identical opening pacing and three movement policies',()=>{
 const pairs=[];
 for(const starter of starters)for(const seed of seeds)for(const control of ['stationary','auto','anchored']){
  const wide=run({field:'bridge',starter,seed,control,pacing:true});
  const compact=run({field:'bridge',starter,seed,control,pacing:true,size:'compact'});
  pairs.push({starter,seed,control,wide,compact});
 }
 for(const row of pairs)console.log('G14_COMPACT_PAIR '+JSON.stringify(row));
 for(const control of ['stationary','auto','anchored']){
  const rows=pairs.filter(p=>p.control===control);
  const summary=key=>({survived:rows.filter(p=>p[key].outcome==='sample-limit').length,elapsed:mean(rows.map(p=>p[key].elapsed)),xpPerMinute:mean(rows.map(p=>p[key].xpPerMinute)),damage:mean(rows.map(p=>p[key].damage)),movement:mean(rows.map(p=>p[key].movement)),stillFraction:mean(rows.map(p=>p[key].stillFraction)),spawned:mean(rows.map(p=>p[key].spawned))});
  console.log('G14_COMPACT_SUMMARY '+JSON.stringify({control,pairs:rows.length,wide:summary('wide'),compact:summary('compact')}));
 }
});
test('compact boss warnings retain sampled escape endpoints without live dodging assumptions',()=>{
 const b=battlefieldBounds('bridge','compact'),rows=[];
 for(const target of [{x:600,y:600},{x:432,y:542},{x:768,y:658},{x:600,y:542}])for(const kind of ['slam','reactor','inspection']){
  const origin=clampBattlefield({x:target.x<600?target.x+50:target.x-50,y:target.y},b,RADIUS);
  const state={...newBoss(),attacks:kind==='inspection'?0:kind==='reactor'?1:2};
  const p=beginAdvancedBossAttack(state,BOSS_RULES.hp*.3,origin,target,b).pattern;
  assert.equal(p.kind,kind);assert.ok(withinBattlefield(p,b));
  if(kind==='inspection')assert.ok(withinBattlefield({x:p.endX,y:p.endY},b));
  let best=bossPatternDistance(p,target)-p.radius;
  for(let i=0;i<32;i++)for(let j=1;j<=8;j++){
   const d=SPEED*p.windup*j/8,a=i*Math.PI/16;
   const q=clampBattlefield({x:target.x+Math.cos(a)*d,y:target.y+Math.sin(a)*d},b,RADIUS);
   assert.ok(withinBattlefield(q,b,RADIUS));
   best=Math.max(best,bossPatternDistance(p,q)-p.radius);
  }
  rows.push({kind,target,bestClearance:round(best),sampledEscape:best>0});
 }
 console.log('G14_COMPACT_ESCAPE '+JSON.stringify({found:rows.filter(r=>r.sampledEscape).length,total:rows.length,rows}));
 assert.ok(rows.some(r=>r.kind==='reactor'&&r.sampledEscape));
});

test('extended bridge geometry is explicit and preserves legacy geometry and clamps',()=>{
 const b=battlefieldBounds('bridge','extended');
 assert.deepEqual(b,{minX:370,maxX:830,minZ:530,maxZ:670});
 assert.ok(Object.isFrozen(b));
 assert.deepEqual(battlefieldBounds('bridge'),{minX:300,maxX:900,minZ:510,maxZ:690});
 assert.deepEqual(battlefieldBounds('bridge','compact'),{minX:420,maxX:780,minZ:530,maxZ:670});
 assert.equal(bridgeSpawnDistance('extended'),140);
 assert.deepEqual(new Foundation('arena','extended').battleBounds,battlefieldBounds('arena'));
 const s=new Foundation('bridge','extended');assert.equal(s.bridgeSize,'extended');s.setPause('start',false);
 for(let i=0;i<360;i++)s.advance(STEP,{x:1,y:1});
 assert.deepEqual(s.position,{x:818,y:658});
 for(let i=0;i<360;i++)s.advance(STEP,{x:-1,y:-1});
 assert.deepEqual(s.position,{x:382,y:542});
 const anchors=Array.from({length:8},(_,i)=>bridgeSpawnAnchor(i,'extended'));
 assert.deepEqual(anchors.map(q=>q.x),[398,802,398,802,398,802,398,802]);
 for(const p of bridgeMachineSites('extended'))assert.ok(withinBattlefield(p,b,RADIUS));
});
test('extended geometry only: matched 120-second compact, extended and wide combat',()=>{
 const rows=[];
 for(const seed of [0,17,2027])for(const starter of ['pistonFist','returningSpine'])for(const control of ['stationary','anchored']){
  const pair={seed,starter,control};
  for(const size of ['compact','extended','wide'])pair[size]=run({field:'bridge',starter,seed,control,pacing:true,size});
  rows.push(pair);console.log('G14_EXTENDED_BRIDGE_PAIR '+JSON.stringify(pair));
 }
 assert.equal(rows.length,12);
 for(const starter of ['pistonFist','returningSpine'])for(const control of ['stationary','anchored']){
  const panel=rows.filter(q=>q.starter===starter&&q.control===control);
  const summarize=size=>({survived:panel.filter(q=>q[size].outcome==='sample-limit').length,
   elapsed:mean(panel.map(q=>q[size].elapsed)),damage:mean(panel.map(q=>q[size].damage)),
   xpPerMinute:mean(panel.map(q=>q[size].xpPerMinute)),movement:mean(panel.map(q=>q[size].movement)),
   starterReleases:mean(panel.map(q=>q[size].byWeapon[starter]??0)),spawned:mean(panel.map(q=>q[size].spawned))});
  console.log('G14_EXTENDED_BRIDGE_SUMMARY '+JSON.stringify({starter,control,compact:summarize('compact'),extended:summarize('extended'),wide:summarize('wide')}));
 }
 // Geometry isolation only; no assumed survival improvement or difficulty approval.
});
