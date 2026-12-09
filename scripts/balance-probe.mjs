// Deterministic headless balance probe. No browser, storage, wall-clock rewards or production writes.
import assert from 'node:assert/strict';
import { VisualCombat } from '../src/core/visual-combat.ts';
import { GoldWallet } from '../src/core/gold-economy.ts';
import { autoPilot } from '../src/core/auto-pilot.ts';
import { DEFAULT_AUTO_UPGRADE } from '../src/core/auto-upgrade.ts';
import { STEP } from '../src/core/feasibility.ts';
import {validFusionBuild} from '../src/core/fusion.ts';

const cases=[
  {id:'ranged-xp-only',gold:0,style:'balanced',autoGold:false},
  {id:'balanced-shop',gold:100,style:'balanced',autoGold:true},
  {id:'survival-shop',gold:100,style:'survival',autoGold:true},
  {id:'fusion-prep',gold:100,style:'fusion-prep',autoGold:true,confirmFusion:true},
  {id:'absolute-unit',gold:0,style:'survival',autoGold:false,unstable:'absolute_unit'},
  {id:'experimental-melee',gold:100,style:'balanced',autoGold:false,melee:true},
  {id:'experimental-ecosystem',gold:100,style:'balanced',autoGold:true,ecosystem:true},
  {id:'neural-lab',gold:100,style:'neural-prep',autoGold:false,neural:true},
  {id:'advanced-lab',gold:100,style:'survival',autoGold:true,ecosystem:true,boss:true,hazards:true},
  {id:'kinetic-lab',gold:100,style:'balanced',autoGold:false,passive:'kinetic'},
  {id:'fortress-lab',gold:100,style:'survival',autoGold:false,passive:'fortress'},
  {id:'no-shop',gold:100,style:'balanced',autoGold:true,noShop:true},
];
const args=process.argv.slice(2);
const seconds=args[0]===undefined?720:Number(args[0]);
if(!Number.isInteger(seconds)||seconds<1||seconds>1800||args.length>2)throw new Error('Usage: node --experimental-strip-types scripts/balance-probe.mjs [seconds 1..1800] [scenario-id]');
const selected=args[1]?cases.filter(c=>c.id===args[1]):cases;
if(!selected.length)throw new Error('Unknown scenario: '+args[1]);

function run(c){
  const wallet=new GoldWallet(c.gold),sim=new VisualCombat(true,wallet,!!c.melee,!!c.ecosystem,!!c.neural,!!c.boss,!!c.hazards,!!c.passive,!!c.noShop);
  sim.setPause('start',false);
  // Explicit synthetic fixtures, not achievable-start or production win-rate evidence.
  if(c.melee){Object.assign(sim.progression,{spit:3,slappy:3});assert.ok(sim.openShop());const q=sim.shopOffers.find(q=>q.fusion?.recipe==='slobber-slapper');assert.ok(q&&sim.buyShopUpgrade(q,true));assert.ok(sim.closeShop());}
  if(c.neural){Object.assign(sim.progression,{spit:3,wiring:3});assert.ok(sim.openShop());const q=sim.shopOffers.find(q=>q.fusion?.recipe==='neural-venom');assert.ok(q&&sim.buyShopUpgrade(q,true));assert.ok(sim.closeShop());}
  if(c.passive){const p=sim.progression;Object.assign(p,c.passive==='kinetic'?{spit:0,slappy:3,speed:3}:{bubble:3,health:3});sim.hp=p.maxHp;assert.ok(sim.openShop());const q=sim.shopOffers.find(q=>q.fusion?.result.id===c.passive);assert.ok(q&&sim.buyShopUpgrade(q,true));assert.ok(sim.closeShop());}
  if(c.unstable){assert.ok(sim.progression.applyUnstable(c.unstable));sim.hp=sim.progression.maxHp;}
  const policy={...DEFAULT_AUTO_UPGRADE,xp:true,gold:c.autoGold,style:c.style};
  const checkpoints=[];
  let maxEnemies=0,maxThreat=0,damageTaken=0,minHpRatio=1,reason='sample-limit',lastCheckpoint=-1,steps=0;
  const snapshot=()=>{const s=sim.runStats,p=sim.progression;return {elapsed:Math.round(s.elapsed*1000)/1000,phase:sim.runPhase,hp:sim.hp,maxHp:p.maxHp,kills:s.kills,level:s.level,xpCollected:s.xpCollected,goldCollected:s.goldCollected,goldSpent:s.goldSpent,goldPending:s.goldPending,wallet:s.walletBalance,autoGoldSpent:s.autoGoldSpent,boss:sim.bossEncounter,build:{spit:p.spit,slappy:p.slappy,bubble:p.bubble,wiring:p.wiring,shock:p.shock,slobber:p.slobber,neural:p.neural,kinetic:p.kinetic,fortress:p.fortress,attack:p.attack,speed:p.speed,health:p.health,unstable:p.unstableId}};};
  const check=()=>{
    const s=sim.runStats,p=sim.progression;
    assert.equal(wallet.balance,c.gold+s.goldCollected-s.goldSpent,'wallet conservation');
    assert.ok(Number.isSafeInteger(wallet.balance)&&wallet.balance>=0);
    assert.ok(p.activeSlots<=4&&sim.enemies.length<=36);assert.ok(validFusionBuild(p));assert.ok(sim.kineticCharge>=0&&sim.kineticCharge<=1);assert.ok(sim.shield>=0&&sim.shield<=sim.maxShield);if(c.noShop)assert.equal(s.goldSpent,0);
    assert.ok([p.spit,p.slappy,p.bubble,p.wiring,p.shock,p.slobber,p.neural].every(v=>Number.isInteger(v)&&v>=0&&v<=5));
    assert.ok([p.attack,p.speed,p.health].every(v=>Number.isInteger(v)&&v>=0&&v<=3));
    assert.ok(p.shock===0||(p.bubble===0&&p.wiring===0));
    assert.ok(p.slobber===0||(p.spit===0&&p.slappy===0));
    assert.ok(p.neural===0||(p.spit===0&&p.wiring===0&&p.shock===0&&p.slobber===0));
    assert.ok(s.autoGoldSpent<=policy.maxGoldPerRun);
    assert.ok(Number.isFinite(sim.hp)&&sim.hp>=0&&sim.hp<=p.maxHp);
  };
  checkpoints.push(snapshot());
  // A bounded host loop: offer handling may pause simulation, but never advances paused time.
  const maxSteps=seconds*60+1000;
  for(;steps<maxSteps;steps++){
    if(sim.runResult){reason=sim.runResult.outcome;break;}
    if(sim.runPhase==='settlement'){assert.ok(sim.settleVictory(),'in-memory settlement must succeed');reason='victory';break;}
    if(sim.elapsed+1e-8>=seconds)break;
    const offer=sim.progression.offer;
    if(offer?.choices.some(q=>q.id==='fusion')){
      const choice=c.confirmFusion?offer.choices.find(q=>q.id==='fusion'):offer.choices.find(q=>q.id!=='fusion');
      assert.ok(choice&&sim.choose(offer.id,choice.id,choice.id==='fusion'),'explicit harness fusion policy');
    }else sim.autoUpgrade(policy);
    if(sim.paused&&!sim.progression.offer){if(sim.runPhase==='settlement')continue;throw new Error('Unexpected pause: '+c.id);}
    sim.advance(STEP,autoPilot(sim));
    for(const event of sim.drainImpacts())if(event.target===-1)damageTaken+=event.amount;
    maxEnemies=Math.max(maxEnemies,sim.enemies.length);maxThreat=Math.max(maxThreat,sim.threat);minHpRatio=Math.min(minHpRatio,sim.hp/sim.progression.maxHp);
    const minute=Math.floor((sim.elapsed+1e-8)/60);
    if(minute>lastCheckpoint){check();if(minute>0)checkpoints.push(snapshot());lastCheckpoint=minute;}
  }
  if(sim.runResult)reason=sim.runResult.outcome;
  check();
  return {id:c.id,fixture:c,reason,hostSteps:steps,damageTaken,maxEnemies,maxThreat,minHpRatio,final:snapshot(),checkpoints};
}
console.log(JSON.stringify({schema:1,simulationSecondsLimit:seconds,scenarios:selected.map(run)},null,2));
