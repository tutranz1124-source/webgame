import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualCombat} from '../src/core/visual-combat.ts';
import {GoldWallet} from '../src/core/gold-economy.ts';
import {STEP} from '../src/core/feasibility.ts';
import {DEFAULT_AUTO_UPGRADE} from '../src/core/auto-upgrade.ts';
const zero={x:0,y:0};
const start=(extra={})=>{const s=new VisualCombat(false,new GoldWallet(0),false,false,{battlefield:'bridge',bridgeSize:'compact',seed:2027,starterWeapon:'returningSpine',pistonFist:true,returningSpine:true,bridgeOpeningPacing:true,selectableStartersOnly:true,cosmeticOnlyGold:true,pauseOnLevelUp:false,advancedBoss:true,encounterWaves:true,...extra},false,true,false);s.setPause('start',false);return s;};
test('rank-one damage candidate is explicitly scoped and locks damage per flight',()=>{
 for(const [extra,expected] of [[{},18],[{bridgeSpineOpeningDamage:true},20],[{bridgeSpineOpeningDamage:true,bridgeSize:'wide'},18],[{bridgeSpineOpeningDamage:true,battlefield:'arena'},18],[{bridgeSpineOpeningDamage:true,bridgeOpeningPacing:false},18],[{bridgeSpineOpeningDamage:true,cosmeticOnlyGold:false},18],[{bridgeSpineOpeningDamage:true,difficulty:'hard'},18]]){
  const s=start(extra);s.spawnTimer=1000;s.enemies=[{id:980,x:650,y:600,hp:100}];
  s.advance(STEP,zero);assert.equal(s.spineFlight.damage,expected);
  s.progression.returningSpine=2;
  for(let i=0;i<120&&s.returningSpineSnapshot;i++)s.advance(STEP,zero);
  const hits=s.drainSpineCues().filter(q=>q.phase==='hit');assert.equal(hits.length,1);assert.equal(hits[0].target.hpDamage,expected);assert.equal(hits[0].rank,1);
  for(let i=0;i<120&&!s.returningSpineSnapshot;i++)s.advance(STEP,zero);
  assert.equal(s.spineFlight.damage,24);
 }
});
function run(seed,enabled){
 const s=start({seed,bridgeSpineOpeningDamage:enabled}),events=[],seen=new Set();
 let offer=null,offerAt=0,damage=0,ordinary=0,firstKill=null,firstDamage=null,launches=0,hits=0;const nonlethal=new Set(),repeatContacts=new Set();
 const policy={...DEFAULT_AUTO_UPGRADE,xp:true,gold:false,style:'balanced',buildAware:true,stationaryAware:true};
 for(let i=0;i<60*60&&!s.runResult;i++){
  if(s.progression.offer!==offer){offer=s.progression.offer;offerAt=s.elapsed;}
  if(offer&&s.elapsed-offerAt+1e-9>=.5)assert.equal(s.autoUpgrade(policy).kind,'xp');
  s.advance(STEP,zero);
  const packet=s.drainArsenalPresentation(),impacts=s.drainImpacts(),byId=new Map(impacts.map(q=>[q.id,q]));
  for(const q of packet.spineReceipts){
   if(q.phase==='launch')launches++;
   if(q.phase==='hit'){
    hits++;const hit=byId.get(q.target.impactId);
    if(q.target.hpDamage>0){assert.ok(hit&&hit.target===q.target.id);assert.equal(hit.amount,q.target.hpDamage);if(!hit.dead)nonlethal.add(hit.target);}
    if(s.elapsed<=20)events.push({at:q.born,phase:q.phase,actor:q.target.id,damage:q.target.hpDamage,dead:hit?.dead??false,projectile:q.projectileId});
   }else if(s.elapsed<=20)events.push({at:q.born,phase:q.phase,projectile:q.projectileId});
  }
  for(const q of s.enemyContactReceipts()){
   if(seen.has(q.id))continue;seen.add(q.id);ordinary++;
   if(nonlethal.has(q.actorId))repeatContacts.add(q.actorId);
   if(s.elapsed<=20)events.push({at:q.born,phase:'incoming',actor:q.actorId,damage:q.hpDamage,previousNonlethalSpineHit:nonlethal.has(q.actorId)});
  }
  for(const q of impacts)if(q.target===-1){damage+=q.amount;firstDamage??=s.elapsed;}
  if(s.kills>0)firstKill??=s.elapsed;
  s.drainEvolutionCues();s.drainFusionCues();
 }
 const xp=s.xpEconomy;assert.equal(xp.earned,xp.collected+xp.pending);assert.equal(s.runStats.goldSpent,0);
 return {seed,enabled,outcome:s.runResult?.outcome??'sample-limit',elapsed:s.elapsed,damage,ordinary,launches,hits,firstKill,firstDamage,kills:s.kills,level:s.progression.level,previouslyHitAttackers:repeatContacts.size,events};
}
test('fresh stationary Spine opening matched candidate across predeclared seeds',()=>{
 for(const seed of [0,17,2027]){
  const baseline=run(seed,false),candidate=run(seed,true);
  console.log('G14_SPINE_OPENING_PAIR '+JSON.stringify({seed,baseline,candidate}));
 }
 // Diagnostic only: no guarantee of survival or candidate approval.
});
