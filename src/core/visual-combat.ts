import { Foundation, WORLD, RADIUS, SPEED, type Vec } from './feasibility.ts';
import { GoldWallet, GoldLoot, type GoldDrop } from './gold-economy.ts';
import {VARIANT_RULES,selectVariant,toxicStep,supportTarget,priorityTarget,type EncounterVariant,type VariantState} from './experimental-encounters.mjs';
import type { ShopQuote } from './evolution-shop.ts';
import { RunLifecycle, canSettleVictory, type RunPhase, type RunResult, type RunOutcome, type RunStats, type SettlementGate } from './run-lifecycle.ts';
import {chooseBossPattern,bossPatternHits} from './boss-patterns.mjs';
import {kineticStep,kineticAttack,shieldCapacity,shieldStep,shieldHit} from './passive-fusions.mjs';
import {labHazardAt,crossedLabPulse} from './lab-hazards.mjs';
import { BOSS_RULES, bossTier, newBoss, beginBossAttack, bossStatus, bossSpawnAllowed, canSpawnBossAdd, type BossState } from './boss-director.ts';
import { steerEnemy, CROWD_RULES, type CrowdEnemy } from './enemy-steering.ts';
import { AUTO_GOLD_INTERVAL, chooseAutoXp, chooseAutoGold, validPolicy, type AutoUpgradePolicy, type AutoUpgradeResult, type UpgradeContext } from './auto-upgrade.ts';

import { Progression, BUBBLE_RULES, WIRING_RULES, SHOCK_RULES, SLOBBER_RULES, NEURAL_RULES, type UpgradeId } from './progression.ts';

import { MACHINE_RULES, isUnstableId, preserveHealthFraction, type UnstableId } from './unstable.ts';

import { CHARGER, SHOOTER, ELITE, newElite, type EliteState, SPAWN_WARNING, encounterBand, newCharger, newShooter, chargeDistance, rayDistance, segmentDistance, type ChargerState, type ShooterState } from './encounters.ts';

export type Pickup = Vec & {id:number;value:number};
export type Enemy = Vec & { id: number; hp: number; charger?:ChargerState; shooter?:ShooterState; elite?:EliteState; boss?:BossState; emergesAt?:number; variant?:EncounterVariant; variantState?:VariantState; healedAt?:number };
export type Shot = Vec & { id: number; vx: number; vy: number; life: number; damage:number; neural?:Readonly<{damage:number;targets:number}> };
export type Bubble = Shot & {radius:number;charge?:Readonly<{damage:number;targets:number}>};
export type Burst = Vec & {id:number;radius:number;born:number;chain?:Vec[]};
export type Arc = {points:Vec[];born:number};
export type Sweep = Vec & {angle:number;born:number;radius?:number};
export type ImpactKind = 'contact'|'spit'|'slap'|'bubble'|'electric'|'charge'|'blast'|'hostile';
export type ImpactEvent = Readonly<Vec & {id:number;born:number;target:number;amount:number;dx:number;dy:number;dead:boolean;kind:ImpactKind;creature:'player'|'enemy'|'biter'|'intern'|'reject';visualKind?:EncounterVariant|'professor'}>;
export class VisualCombat extends Foundation {
  hp = 100;
  private kineticChargeValue=0;
  private previousStepPosition:Vec={...this.position};
  private shieldState={value:0,delay:0};
  get kineticCharge(){return this.kineticChargeValue;}
  get shield(){return this.shieldState.value;}
  get maxShield(){return shieldCapacity(this.progression.fortress);}
  readonly progression:Progression;
  private readonly wallet:GoldWallet;
  private readonly goldLoot=new GoldLoot();
  private readonly experimentalEncounters:boolean;
  private readonly advancedBoss:boolean;
  private readonly environmentalHazards:boolean;
  readonly noShop:boolean;
  get labHazard(){return this.environmentalHazards&&!this.runResult&&!this.bossCleared?labHazardAt(this.elapsed,WORLD):null;}
  constructor(fusionEnabled=true,wallet=new GoldWallet(),experimentalFusion=false,experimentalEncounters=false,neuralEnabled=false,advancedBoss=false,environmentalHazards=false,passiveFusionEnabled=false,noShop=false){super();this.progression=new Progression(fusionEnabled,experimentalFusion,neuralEnabled,passiveFusionEnabled);this.wallet=wallet;this.experimentalEncounters=experimentalEncounters;this.advancedBoss=advancedBoss;this.environmentalHazards=environmentalHazards;this.noShop=noShop;}
  get gold():number{return this.wallet.balance;}
  get goldDrops():readonly GoldDrop[]{return this.goldLoot.drops;}
  private readonly lifecycle=new RunLifecycle();
  private runGoldCollected=0;
  private runGoldSpent=0;
  private runXpCollected=0;
  get runPhase():RunPhase{return this.lifecycle.phase(this.bossCleared);}
  get runResult():RunResult|null{return this.lifecycle.result;}
  get runStats():RunStats{return this.runResult??this.captureRunStats();}
  private captureRunStats():RunStats {
    return Object.freeze({elapsed:this.elapsed,kills:this.kills,level:this.progression.level,xpCollected:this.runXpCollected,goldCollected:this.runGoldCollected,goldSpent:this.runGoldSpent,autoGoldSpent:this.automaticGoldSpent,goldPending:this.goldLoot.pendingValue,xpPending:this.pickups.reduce((sum,p)=>sum+p.value,0),walletBalance:this.gold,bossCleared:this.bossCleared});
  }
  private settlementGate():SettlementGate {
    return {bossCleared:this.bossCleared,liveEnemies:this.enemies.filter(e=>e.hp>0).length,hostileShots:this.hostileShots.filter(s=>s.life>0).length,pendingOffer:!!this.progression.offer,defeated:this.defeated};
  }
  private prepareSettlement():void {
    if(this.shopOpen||this.machineOpen||this.lifecycle.settlementReady)return;
    if(this.lifecycle.prepare(this.settlementGate()))this.setPause('settlement',true);
  }
  private finishRun(outcome:RunOutcome):boolean {
    if(!this.lifecycle.finish(outcome,this.captureRunStats()))return false;
    this.shopSession=null;
    if(this.machinePhase==='open')this.machinePhase='consumed';
    this.setPause('run-ended',true);return true;
  }
  /** Host may retry after storage failure. No payout on defeat or abandon. */
  settleVictory():boolean {
    if(!this.lifecycle.settlementReady||!canSettleVictory(this.settlementGate()))return false;
    const gained=this.goldLoot.claimAll(this.wallet);
    if(gained===null)return false;
    this.runGoldCollected+=gained;return this.finishRun('victory');
  }
  abandonRun():boolean {
    if(this.runResult)return false;
    if(this.defeated){this.finishRun('defeat');return false;}
    return this.finishRun('abandoned');
  }
  override advance(delta:number,input:Vec):void {
    if(this.runResult||this.lifecycle.settlementReady)return;
    if(this.defeated){this.finishRun('defeat');return;}
    super.advance(delta,input);
  }
  private shopSession:readonly ShopQuote[]|null=null;
  get shopOpen():boolean{return this.shopSession!==null;}
  get canOpenShop():boolean{return !this.noShop&&!this.runResult&&!this.lifecycle.settlementReady&&!this.shopOpen&&!this.paused&&!this.defeated&&!this.machineOpen&&!this.progression.offer;}
  get shopOffers():readonly ShopQuote[]{return this.shopSession??Object.freeze([]);}
  openShop():boolean {
    if(!this.canOpenShop)return false;
    this.shopSession=this.progression.shopQuotes();
    this.setPause('shop',true);return true;
  }
  closeShop():boolean {
    if(!this.shopOpen)return false;
    this.shopSession=null;this.setPause('shop',false);return true;
  }
  buyShopUpgrade(quote:ShopQuote,confirmed=false):boolean {
    // Session-owned quote identity rejects stale/repeated requests and quotes from other runs.
    if(this.runResult||this.lifecycle.settlementReady||!this.shopSession||this.defeated||this.machineOpen||this.progression.offer||!this.shopSession.includes(quote))return false;
    const oldMax=this.progression.maxHp;
    if(!this.progression.purchaseGold(this.wallet,quote,confirmed))return false;
    this.runGoldSpent+=quote.cost;
    if(quote.id==='fusion')this.resetFusionTimers(quote.fusion?.result.id);
    if(oldMax!==this.progression.maxHp)this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    this.shopSession=this.progression.shopQuotes();return true;
  }
  private automaticGoldSpent=0;
  private nextAutomaticGoldAt=AUTO_GOLD_INTERVAL;
  get autoGoldSpent():number{return this.automaticGoldSpent;}
  /** Host calls at most once per frame. No direct wallet or mutation writes. */
  autoUpgrade(policy:AutoUpgradePolicy):AutoUpgradeResult {
    if(!validPolicy(policy)||(!policy.xp&&!policy.gold))return {kind:'idle'};
    if(this.runResult||this.lifecycle.settlementReady||this.defeated||this.shopOpen||this.machineOpen)return {kind:'blocked'};
    const offer=this.progression.offer;
    if(offer&&(!policy.xp||!this.pausedOnlyFor('upgrade')))return {kind:'blocked'};
    if(offer?.choices.some(q=>q.id==='fusion'))return {kind:'manual-fusion'};
    if(!offer&&(!policy.gold||!this.canOpenShop||this.elapsed<this.nextAutomaticGoldAt))return {kind:'idle'};
    const context:UpgradeContext={progression:this.progression,hp:this.hp,nearbyEnemies:this.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=120).length};
    if(offer){
      const id=chooseAutoXp(offer,context,policy);
      return id&&this.choose(offer.id,id)?{kind:'xp',id}:{kind:'blocked'};
    }
    this.nextAutomaticGoldAt=this.elapsed+AUTO_GOLD_INTERVAL;
    if(!chooseAutoGold(this.progression.shopQuotes(),context,policy,this.gold,this.automaticGoldSpent))return {kind:'idle'};
    if(!this.openShop())return {kind:'blocked'};
    try{
      const quote=chooseAutoGold(this.shopOffers,context,policy,this.gold,this.automaticGoldSpent);
      if(!quote)return {kind:'idle'};
      if(!this.buyShopUpgrade(quote))return {kind:'purchase-failed',id:quote.id,cost:quote.cost};
      this.automaticGoldSpent+=quote.cost;
      return {kind:'gold',id:quote.id,cost:quote.cost};
    }finally{this.closeShop();}
  }
  pickups: Pickup[] = [];
  private machinePhase:'waiting'|'available'|'open'|'consumed'='waiting';
  private machineSite:Readonly<Vec>|null=null;
  get machinePosition():Readonly<Vec>|null {return this.machinePhase==='consumed'?null:this.machineSite;}
  get machineOpen():boolean {return this.machinePhase==='open';}
  get machineDistance():number {return this.machineSite?Math.hypot(this.machineSite.x-this.position.x,this.machineSite.y-this.position.y):Infinity;}
  get canOpenMachine():boolean {return !this.runResult&&!this.lifecycle.settlementReady&&this.machinePhase==='available'&&!this.paused&&!this.defeated&&this.machineDistance<=MACHINE_RULES.interactRange&&this.progression.activeSlots>0;}
  openMachine():boolean {
    if(!this.canOpenMachine)return false;
    this.machinePhase='open';this.setPause('machine',true);return true;
  }
  chooseUnstable(id:UnstableId|'decline'):boolean {
    if(this.runResult||this.lifecycle.settlementReady||!this.machineOpen||this.defeated)return false;
    const oldMax=this.progression.maxHp;
    if(id!=='decline'){
      if(!isUnstableId(id)||!this.progression.applyUnstable(id))return false;
      this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    }
    this.machinePhase='consumed';this.setPause('machine',false);return true;
  }
  private updateMachine():void {
    if(this.machinePhase!=='waiting'||this.elapsed+1e-8<MACHINE_RULES.appearAt)return;
    // Choose an unoccupied, reachable floor landmark; retry later if none is clear.
    for(const p of [{x:1000,y:760},{x:200,y:440},{x:1000,y:440},{x:200,y:760}]){
      if(Math.hypot(p.x-this.position.x,p.y-this.position.y)<MACHINE_RULES.playerClearance)continue;
      if(this.enemies.some(e=>e.hp>0&&Math.hypot(p.x-e.x,p.y-e.y)<MACHINE_RULES.enemyClearance))continue;
      this.machineSite=Object.freeze(p);this.machinePhase='available';return;
    }
  }
  protected override get movementSpeed():number {return SPEED*this.progression.moveFactor;}
  choose(offerId:number,choice:UpgradeId,confirmed=false):boolean {
    if(this.runResult||this.lifecycle.settlementReady||this.defeated||this.shopOpen)return false;
    const oldMax=this.progression.maxHp;
    if(!this.progression.accept(offerId,choice,confirmed))return false;
    if(choice==='fusion')this.resetFusionTimers(this.progression.fusionHistory.at(-1)?.result.id);
    if(oldMax!==this.progression.maxHp)this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    if(choice==='recover')this.hp=Math.min(this.progression.maxHp,this.hp+15);
    this.setPause('upgrade',!!this.progression.offer);this.prepareSettlement();return true;
  }
  private resetFusionTimers(result:'shock'|'slobber'|'neural'|'kinetic'|'fortress'|undefined):void {
    if(result==='shock')this.bubbleTimer=0;
    if(result==='kinetic'){this.slapTimer=0;this.kineticChargeValue=0;}
    if(result==='fortress')this.shieldState={value:0,delay:0};
    if(result==='neural'){this.fireTimer=0;this.lastSpitAt=-Infinity;this.arc=null;}
    if(result==='slobber'){this.slapTimer=0;this.lastSpitAt=-Infinity;}
  }
  // Bounded presentation journal: independent of entity IDs, damage and RNG.
  private impactEvents: ImpactEvent[] = [];
  private impactSequence = 0;
  drainImpacts(): ImpactEvent[] {const out=this.impactEvents;this.impactEvents=[];return out;}
  private recordImpact(target:number,p:Vec,source:Vec,amount:number,dead:boolean,kind:ImpactKind='contact',creature:ImpactEvent['creature']='enemy',visualKind?:ImpactEvent['visualKind']):void {
    if(!(amount>0)||!Number.isFinite(amount))return;
    const dx=p.x-source.x,dy=p.y-source.y,n=Math.hypot(dx,dy);
    if(this.impactEvents.length>=128)this.impactEvents.shift();
    this.impactEvents.push({id:++this.impactSequence,born:this.elapsed,target,x:p.x,y:p.y,amount,dx:n>1e-8?dx/n:0,dy:n>1e-8?dy/n:0,dead,kind,creature,...(visualKind?{visualKind}:{})});
  }
  kills = 0;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  hostileShots: Shot[] = [];
  bubbles: Bubble[] = [];
  bursts: Burst[] = [];
  private bubbleTimer = 0;
  private wiringTimer = 0;
  arc: Arc | null = null;
  private nextId = 1;
  private spawnTimer = .5;
  private lastSpitAt=-Infinity;
  private spitDirection={x:0,y:0};
  private fireTimer = 0;
  private slapTimer = 0;
  sweep: Sweep | null = null;
  private hurtTimer = 0;
  private spawnIndex = 0;
  private spawned = 0;
  private eliteSpawned = false;
  private bossSpawned=false;
  private bossCleared=false;
  get bossEncounter(){
    const boss=this.enemies.find(e=>e.hp>0&&e.boss);
    return Object.freeze({status:bossStatus(this.elapsed,this.bossSpawned,this.bossCleared,!!boss&&(boss.emergesAt??0)>this.elapsed),hp:boss?Math.max(0,boss.hp):null,maxHp:BOSS_RULES.hp,tier:boss?bossTier(boss.hp):null,attackTier:boss?.boss?.tier??null,attacks:boss?.boss?.attacks??0});
  }
  get threat():number {return this.enemies.reduce((sum,e)=>sum+(e.hp>0?(e.elite?ELITE.threat:e.charger||e.shooter?3:e.variant?VARIANT_RULES[e.variant].threat:1):0),0);}
  // Read-only animation snapshot; these cues never delay or trigger attacks.
  get playerExpression(){
    let aimX=0,aimY=0,nearest=240,melee=false;
    for(const e of this.enemies){if(e.hp<=0)continue;const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);if(d<=(this.progression.kinetic>0?kineticAttack(this.progression.kinetic,this.kineticCharge).radius:78))melee=true;if(d<nearest){nearest=d;aimX=d?dx/d:0;aimY=d?dy/d:0;}}
    const release=Math.max(0,1-(this.elapsed-this.lastSpitAt)/.24);
    const ready=this.fireTimer/this.progression.attackFactor,slap=this.slapTimer/this.progression.attackFactor;
    const charge=!this.defeated&&(this.progression.spit>0||this.progression.neural>0)&&nearest<240&&this.shots.length<24&&ready>0&&ready<.18?1-ready/.18:0;
    const meleeCharge=!this.defeated&&(this.progression.slappy>0||this.progression.slobber>0||this.progression.kinetic>0)&&melee&&!this.sweep&&slap>0&&slap<.18?1-slap/.18:0;
    return {charge,release,hurt:Math.max(0,(this.hurtTimer-.49)/.26),aimX:release>0?this.spitDirection.x:aimX,aimY:release>0?this.spitDirection.y:aimY,aiming:release>0||nearest<240,meleeCharge};
  }
  get defeated(): boolean { return this.hp <= 0; }
  protected override onStep(dt: number): void {
    if (this.defeated) return;
    if(this.progression.kinetic>0){const moved=Math.hypot(this.position.x-this.previousStepPosition.x,this.position.y-this.previousStepPosition.y);this.kineticChargeValue=kineticStep(this.kineticChargeValue,moved,this.movementSpeed*dt,dt);}
    this.previousStepPosition.x=this.position.x;this.previousStepPosition.y=this.position.y;
    if(this.progression.fortress>0)this.shieldState=shieldStep(this.shieldState,this.progression.fortress,dt);
    if(this.environmentalHazards&&!this.bossCleared){const pulse=crossedLabPulse(this.elapsed-dt,this.elapsed,WORLD);if(pulse&&Math.hypot(this.position.x-pulse.x,this.position.y-pulse.y)<=pulse.radius)this.hurtPlayer(pulse.damage,pulse,'blast');if(this.defeated)return;}
    this.spawnTimer -= dt;
    this.fireTimer = Math.max(0, this.fireTimer - dt*this.progression.attackFactor);
    this.slapTimer = Math.max(0, this.slapTimer - dt*this.progression.attackFactor);
    if(this.sweep && this.elapsed-this.sweep.born>=.18)this.sweep=null;
    this.bubbleTimer = Math.max(0,this.bubbleTimer-dt*this.progression.attackFactor);
    this.wiringTimer=Math.max(0,this.wiringTimer-dt*this.progression.attackFactor);
    if(this.arc&&this.elapsed-this.arc.born>=WIRING_RULES.visualLife)this.arc=null;
    this.bursts=this.bursts.filter(b=>this.elapsed-b.born<.24);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.bossSpawned?BOSS_RULES.addInterval:encounterBand(this.elapsed).interval;
      if (!this.bossCleared&&bossSpawnAllowed(this.enemies.length)) this.spawn();
    }
    // Snapshot positions before steering so earlier actors do not move later actors' obstacles.
    const crowd=this.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed).map(e=>this.crowdEnemy(e));
    for (const e of this.enemies) {
      if(e.hp<=0||(e.emergesAt??0)>this.elapsed)continue;
      if(e.variant){this.updateVariant(e,dt,crowd);if(this.defeated)return;continue;}
      if(e.charger){this.updateCharger(e,e.charger,dt,crowd);if(this.defeated)return;continue;}
      if(e.elite){this.updateElite(e,e.elite,dt,crowd);if(this.defeated)return;continue;}
      if(e.shooter){this.updateShooter(e,e.shooter,dt,crowd);continue;}
      const dx = this.position.x - e.x, dy = this.position.y - e.y, d = Math.hypot(dx, dy);
      this.moveEnemy(e,crowd,55,dt,20,20,true);
      if(d<=23){this.hurtPlayer(8,e);if(this.defeated)return;}
    }
    this.updateHostileShots(dt);
    if(this.defeated)return;
    if ((this.progression.spit>0||this.progression.neural>0) && this.fireTimer === 0 && this.shots.length < 24) {
      let target: Enemy | undefined, distance = 240;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.position.x, e.y - this.position.y);
        if (d < distance) { target = e; distance = d; }
      }
      if(this.experimentalEncounters){target=priorityTarget(this.enemies,this.position,this.elapsed,240)??undefined;distance=target?Math.hypot(target.x-this.position.x,target.y-this.position.y):240;}
      if (target) {
        this.shots.push({id:this.nextId++, ...this.position, vx:distance > 0 ? (target.x-this.position.x)/distance*300 : 0, vy:distance > 0 ? (target.y-this.position.y)/distance*300 : 0, life:1,damage:this.progression.neural>0?this.progression.neuralDamage:this.progression.damage,...(this.progression.neural>0?{neural:Object.freeze({damage:this.progression.neuralChainDamage,targets:this.progression.neuralTargets})}:{})});
        this.lastSpitAt=this.elapsed;
        this.spitDirection={x:distance>0?(target.x-this.position.x)/distance:0,y:distance>0?(target.y-this.position.y)/distance:0};
        this.fireTimer = this.progression.neural>0?NEURAL_RULES.interval:.55;
      }
    }
    if((this.progression.slappy>0||this.progression.slobber>0||this.progression.kinetic>0)&&this.slapTimer===0){
      const kinetic=this.progression.kinetic>0?kineticAttack(this.progression.kinetic,this.kineticCharge):null,range=kinetic?.radius??78;
      let target:Enemy|undefined,nearest=range;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(e.hp>0&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        const direction={x:Math.cos(angle),y:Math.sin(angle)};
        this.sweep={...this.position,angle,born:this.elapsed,...(kinetic?{radius:range}:{})};this.slapTimer=1.2;if(kinetic)this.kineticChargeValue=0;
        for(const e of this.enemies){
          const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);
          if(d<=range&&(d===0||dx*direction.x+dy*direction.y>=d*.5-1e-9))this.hit(e,kinetic?.damage??(this.progression.slobber>0?this.progression.slobberDamage:this.progression.slapDamage),this.position,'slap');
        }
        if(this.progression.slobber>0)this.launchSlobber(angle);
      }
    }
    for (const s of this.shots) {
      s.x += s.vx*dt; s.y += s.vy*dt; s.life -= dt;
      if (s.life <= 0) continue;
      for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x-s.x,e.y-s.y) <= 15) {
          this.hit(e,s.damage,{x:s.x-s.vx*dt,y:s.y-s.vy*dt},'spit'); s.life = 0;
          if(s.neural){const points=this.chainFrom(e,s.neural.targets,s.neural.damage,NEURAL_RULES.hop,new Set([e.id]));if(points.length>1)this.arc={points,born:this.elapsed};}
          break;
        }
      }
    }
    this.updateBubbles(dt);
    this.updateWiring();
    this.enemies = this.enemies.filter(e => e.hp > 0);
    this.shots = this.shots.filter(s => s.life > 0 && s.x>=0 && s.y>=0 && s.x<=WORLD && s.y<=WORLD);
    this.runGoldCollected+=this.goldLoot.collect(this.position,dt,this.wallet);
    this.collectXp(dt);
    this.prepareSettlement();
    if(!this.lifecycle.settlementReady)this.updateMachine();
  }
  private launchSlobber(angle:number):void {
    const r=SLOBBER_RULES;
    for(const offset of [0,-r.fanAngle,r.fanAngle]){
      if(this.shots.length>=24)break;
      const a=angle+offset;
      const x=Math.max(0,Math.min(WORLD,this.position.x+Math.cos(angle)*r.tip));
      const y=Math.max(0,Math.min(WORLD,this.position.y+Math.sin(angle)*r.tip));
      this.shots.push({id:this.nextId++,x,y,vx:Math.cos(a)*r.speed,vy:Math.sin(a)*r.speed,life:r.life,damage:this.progression.slobberGooDamage});
    }
  }
  private hurtPlayer(damage:number,source:Vec=this.position,kind:ImpactKind='contact'):void {
    if(this.hurtTimer>0||this.defeated)return;
    const result=this.progression.fortress>0?shieldHit(this.shieldState,this.progression.fortress,damage):null;if(result)this.shieldState=result.state;
    const before=this.hp;this.hp=Math.max(0,this.hp-(result?.damage??damage));this.hurtTimer=.75;
    if(result?.burst&&this.hp>0){const b=result.burst;this.bursts.push({id:this.nextId++,...this.position,radius:b.radius,born:this.elapsed});for(const e of this.enemies)if(e.hp>0&&(e.emergesAt??0)<=this.elapsed&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=b.radius)this.hit(e,b.damage,this.position,'bubble');}
    this.recordImpact(-1,this.position,source,before-this.hp,this.hp<=0,kind,'player');
    if(this.defeated){this.setPause('defeat',true);this.finishRun('defeat');}
  }
  private crowdEnemy(e:Enemy):CrowdEnemy {
    return {id:e.id,x:e.x,y:e.y,radius:e.elite?CROWD_RULES.eliteRadius:e.charger||e.shooter?CROWD_RULES.specialRadius:CROWD_RULES.normalRadius};
  }
  private moveEnemy(e:Enemy,crowd:readonly CrowdEnemy[],speed:number,dt:number,minRange:number,maxRange:number,orbitAtRest=false):void {
    const p=steerEnemy(this.crowdEnemy(e),this.position,crowd,{speed,dt,minRange,maxRange,orbitAtRest});
    e.x=p.x;e.y=p.y;
  }
  private updateVariant(e:Enemy,dt:number,crowd:readonly CrowdEnemy[]):void {
    const role=e.variant;
    if(!role)return;
    const rule=VARIANT_RULES[role],distance=Math.hypot(this.position.x-e.x,this.position.y-e.y);
    if(role==='toxic'){
      const state:VariantState=e.variantState??{phase:'approach',remaining:0};
      // Preserve the locked tell; move only while approaching.
      if(state.phase==='approach'&&distance>VARIANT_RULES.toxic.range)this.moveEnemy(e,crowd,rule.speed,dt,VARIANT_RULES.toxic.range,VARIANT_RULES.toxic.range);
      if(state.phase==='approach'&&distance<=VARIANT_RULES.toxic.range&&(this.elitePriority()||this.activeSpecialTells()>=CHARGER.concurrent))return;
      const next=toxicStep(state,dt,distance);
      e.variantState={phase:next.phase,remaining:next.remaining};
      if(next.pulse&&distance<=VARIANT_RULES.toxic.radius)this.hurtPlayer(rule.damage,e,'blast');
      return;
    }
    if(role==='support'){
      this.moveEnemy(e,crowd,rule.speed,dt,120,170);
      const state:VariantState=e.variantState??{phase:'recovery',remaining:VARIANT_RULES.support.interval};
      state.remaining-=dt;
      if(state.remaining<=0){
        const ally=supportTarget(e,this.enemies,this.elapsed);
        if(ally){const max=ally.variant?VARIANT_RULES[ally.variant].hp:20;ally.hp=Math.min(max,ally.hp+VARIANT_RULES.support.heal);ally.healedAt=this.elapsed;}
        state.remaining=VARIANT_RULES.support.interval;
      }
      e.variantState=state;return;
    }
    this.moveEnemy(e,crowd,rule.speed,dt,20,20,true);
    if(distance<=23)this.hurtPlayer(rule.damage,e);
  }
  private updateCharger(e:Enemy,c:ChargerState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(c.phase==='recovery'){c.remaining-=dt;if(c.remaining<=0)c.phase='approach';return;}
    if(c.phase==='windup'){c.remaining-=dt;if(c.remaining<=0)c.phase='charge';return;}
    if(c.phase==='charge'){
      const step=Math.min(c.distance,CHARGER.speed*dt),nx=e.x+c.dx*step,ny=e.y+c.dy*step;
      if(!c.hit&&segmentDistance(this.position.x,this.position.y,e.x,e.y,nx,ny)<=CHARGER.hitRadius){c.hit=true;this.hurtPlayer(CHARGER.damage,e,'charge');}
      e.x=Math.max(RADIUS,Math.min(WORLD-RADIUS,nx));e.y=Math.max(RADIUS,Math.min(WORLD-RADIUS,ny));c.distance-=step;
      if(c.distance<=1e-8){c.phase='recovery';c.remaining=CHARGER.recovery;}return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    if(d>CHARGER.range){this.moveEnemy(e,crowd,CHARGER.approach,dt,CHARGER.range,CHARGER.range);return;}
    const busy=this.activeSpecialTells();
    if(busy>=CHARGER.concurrent||this.elitePriority())return;
    c.dx=d?dx/d:1;c.dy=d?dy/d:0;c.distance=chargeDistance(e.x,e.y,c.dx,c.dy,WORLD,RADIUS);c.hit=false;
    if(c.distance<1){c.phase='recovery';c.remaining=CHARGER.recovery;return;}
    c.phase='windup';c.remaining=CHARGER.windup;
  }
  private activeSpecialTells():number {
    return this.enemies.filter(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||(a.variant==='toxic'&&a.variantState?.phase==='windup'))).length;
  }
  private elitePriority():boolean {return this.enemies.some(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed&&(e.elite?.phase==='windup'||(e.elite?.phase==='approach'&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=ELITE.range)));}
  private updateElite(e:Enemy,s:EliteState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='recovery'){s.remaining-=dt;if(s.remaining<=0)s.phase='approach';return;}
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>1e-8)return;
      const pattern=e.boss?.pattern;
      if(pattern?bossPatternHits(pattern,e,this.position):Math.hypot(this.position.x-e.x,this.position.y-e.y)<=ELITE.radius)this.hurtPlayer(pattern?.damage??ELITE.damage,e,'blast');
      s.phase='recovery';s.remaining=e.boss?.recoveryDuration??ELITE.recovery;return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    if(d>ELITE.range){this.moveEnemy(e,crowd,ELITE.speed,dt,ELITE.range,ELITE.range);return;}
    if(this.enemies.some(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup'||(a.variant==='toxic'&&a.variantState?.phase==='windup'))))return;
    if(this.hostileShots.length)return;
    if(e.boss){e.boss=beginBossAttack(e.boss,e.hp);if(this.advancedBoss)e.boss.pattern=chooseBossPattern(e.boss.tier,e.boss.attacks,e,this.position,ELITE.radius,ELITE.damage);}
    s.phase='windup';s.remaining=ELITE.windup;
  }
  private updateShooter(e:Enemy,s:ShooterState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='recovery'){s.remaining-=dt;if(s.remaining<=0)s.phase='position';return;}
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>0)return;
      if(this.hostileShots.length<SHOOTER.cap)this.hostileShots.push({id:this.nextId++,x:e.x,y:e.y,vx:s.dx*SHOOTER.shotSpeed,vy:s.dy*SHOOTER.shotSpeed,life:SHOOTER.shotLife,damage:SHOOTER.damage});
      s.phase='recovery';s.remaining=SHOOTER.recovery;return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    if(d>SHOOTER.maxRange||d<SHOOTER.minRange){
      this.moveEnemy(e,crowd,SHOOTER.speed,dt,SHOOTER.minRange,SHOOTER.maxRange);return;
    }
    const busy=this.activeSpecialTells();
    const aiming=this.enemies.filter(a=>a.hp>0&&a.shooter?.phase==='windup').length;
    if(this.elitePriority()||busy>=CHARGER.concurrent||aiming>=SHOOTER.concurrent||this.hostileShots.length>=SHOOTER.cap)return;
    s.dx=dx/d;s.dy=dy/d;s.phase='windup';s.remaining=SHOOTER.windup;
  }
  private updateHostileShots(dt:number):void {
    this.hostileShots=this.hostileShots.filter(s=>{
      if(this.defeated)return true;
      const speed=Math.hypot(s.vx,s.vy),time=Math.min(s.life,dt);
      if(time<=0||speed===0)return false;
      const dx=s.vx/speed,dy=s.vy/speed,step=rayDistance(s.x,s.y,dx,dy,WORLD,speed*time);
      const nx=s.x+dx*step,ny=s.y+dy*step;
      if(segmentDistance(this.position.x,this.position.y,s.x,s.y,nx,ny)<=SHOOTER.hitRadius){this.hurtPlayer(s.damage,s,'hostile');return false;}
      s.x=nx;s.y=ny;s.life-=time;return s.life>1e-8&&step>=speed*time-1e-8;
    });
  }
  private updateBubbles(dt:number):void {
    const rules=BUBBLE_RULES;
    const fused=this.progression.shock>0;
    if((fused||this.progression.bubble>0)&&this.bubbleTimer===0&&this.bubbles.length<rules.cap){
      let target:Enemy|undefined,nearest:number=rules.range;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(e.hp>0&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(this.experimentalEncounters)target=priorityTarget(this.enemies,this.position,this.elapsed,rules.range)??undefined;
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        this.bubbles.push({id:this.nextId++,...this.position,vx:Math.cos(angle)*(fused?SHOCK_RULES.speed:rules.speed),vy:Math.sin(angle)*(fused?SHOCK_RULES.speed:rules.speed),life:rules.life,damage:fused?this.progression.shockDamage:this.progression.bubbleDamage,radius:fused?SHOCK_RULES.radius:rules.radius,...(fused?{charge:Object.freeze({damage:this.progression.shockChainDamage,targets:this.progression.shockTargets})}:{})});
        this.bubbleTimer=fused?SHOCK_RULES.interval:rules.interval;
      }
    }
    this.bubbles=this.bubbles.filter(b=>{
      const x=b.x+b.vx*dt,y=b.y+b.vy*dt;
      b.x=Math.max(0,Math.min(WORLD,x));b.y=Math.max(0,Math.min(WORLD,y));b.life-=dt;
      const contact=this.enemies.some(e=>e.hp>0&&Math.hypot(e.x-b.x,e.y-b.y)<=rules.contact);
      if(b.life>0&&!contact&&x===b.x&&y===b.y)return true;
      const splash=new Set<number>();
      for(const e of this.enemies)if(e.hp>0&&Math.hypot(e.x-b.x,e.y-b.y)<=b.radius){splash.add(e.id);this.hit(e,b.damage,b,'bubble');}
      const chain=b.charge?this.chainFrom(b,b.charge.targets,b.charge.damage,WIRING_RULES.hop,splash):undefined;
      if(this.bursts.length>=24)this.bursts.shift();
      this.bursts.push({id:b.id,x:b.x,y:b.y,radius:b.radius,born:this.elapsed,chain});
      return false;
    });
  }
  private updateWiring():void {
    if(this.progression.wiring===0||this.wiringTimer>0)return;
    const points=this.chainFrom(this.position,this.progression.wiringTargets,this.progression.wiringDamage,WIRING_RULES.range,new Set<number>());
    if(points.length>1){this.wiringTimer=WIRING_RULES.interval;this.arc={points,born:this.elapsed};}
  }
  private chainFrom(origin:Vec,limit:number,damage:number,rangeFirst:number,visited:Set<number>):Vec[] {
    const points:Vec[]=[{x:origin.x,y:origin.y}];
    for(let i=0;i<limit;i++){
      const from=points[points.length-1],range=i===0?rangeFirst:WIRING_RULES.hop;
      let target:Enemy|undefined,best:number=range;
      for(const e of this.enemies){
        if(e.hp<=0||visited.has(e.id))continue;
        const d=Math.hypot(e.x-from.x,e.y-from.y);
        if(d<=best&&(!target||d<best||e.id<target.id)){target=e;best=d;}
      }
      if(!target)break;
      visited.add(target.id);points.push({x:target.x,y:target.y});this.hit(target,damage,from,'electric');
    }
    return points;
  }
  private hit(e:Enemy,damage:number,source:Vec=this.position,kind:ImpactKind='contact'):void {
    if(e.hp<=0)return;
    const before=e.hp;e.hp-=damage;this.recordImpact(e.id,e,source,before-Math.max(0,e.hp),e.hp<=0,kind,e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy',e.variant??(e.boss?'professor':undefined));if(e.hp<=0){this.kills++;this.dropXp(e,e.boss?BOSS_RULES.xp:e.elite?ELITE.xp:1);this.goldLoot.drop(e,e.boss?'boss':e.elite?'elite':e.charger||e.shooter?'special':'normal');if(e.boss)this.bossCleared=true;}
  }
  private dropXp(p:Vec,value=1):void {
    if(this.pickups.length<96){this.pickups.push({id:this.nextId++,x:p.x,y:p.y,value});return;}
    // At capacity, preserve the XP in the closest existing pickup.
    let nearest=this.pickups[0],distance=Infinity;
    for(const item of this.pickups){const d=Math.hypot(p.x-item.x,p.y-item.y);if(d<distance){nearest=item;distance=d;}}
    nearest.value+=value;
  }
  private collectXp(dt:number):void {
    let gained=0;
    this.pickups=this.pickups.filter(p=>{
      const dx=this.position.x-p.x,dy=this.position.y-p.y,d=Math.hypot(dx,dy);
      if(d<=32){gained+=p.value;return false;}
      if(d<=100){const step=Math.min(d,260*dt);p.x+=dx/d*step;p.y+=dy/d*step;}
      if(Math.hypot(this.position.x-p.x,this.position.y-p.y)<=32){gained+=p.value;return false;}
      return true;
    });
    if(gained){this.runXpCollected+=gained;this.progression.addXp(gained);if(this.progression.offer)this.setPause('upgrade',true);}
  }
  private spawn(): void {
    if(this.bossCleared)return;
    const band=encounterBand(this.elapsed),threat=this.threat;
    const bossDue=!this.bossSpawned&&this.elapsed>=BOSS_RULES.appearAt;
    const eliteDue=!bossDue&&!this.bossSpawned&&!this.eliteSpawned&&this.elapsed>=ELITE.appearAt;
    // Boss uses a separate threat allocation, but never exceeds the global actor cap.
    if(!bossDue){
      if(this.bossSpawned){if(!canSpawnBossAdd(threat-ELITE.threat))return;}
      else if(threat+(eliteDue?ELITE.threat:1)>band.threat)return;
    }
    const chargers=this.enemies.filter(e=>e.hp>0&&e.charger).length;
    const shooters=this.enemies.filter(e=>e.hp>0&&e.shooter).length;
    const ordinary=!bossDue&&!this.bossSpawned&&!eliteDue;
    const shooter=ordinary&&shooters<band.shooters&&threat+3<=band.threat&&this.spawned%5===0;
    const charger=ordinary&&!shooter&&chargers<band.chargers&&threat+3<=band.threat&&this.spawned%band.every===0;
    const variant=this.experimentalEncounters&&ordinary&&!shooter&&!charger?selectVariant(this.elapsed,this.spawned,band.threat-threat,this.enemies):null;
    // Deterministic bounded anchor search; no queued backlog.
    for (let i=0;i<16;i++) {
      const a = (this.spawnIndex++ % 16) * Math.PI/8;
      const x = Math.max(RADIUS,Math.min(WORLD-RADIUS,this.position.x+Math.cos(a)*320));
      const y = Math.max(RADIUS,Math.min(WORLD-RADIUS,this.position.y+Math.sin(a)*320));
      if (Math.hypot(x-this.position.x,y-this.position.y)<230) continue;
      if(this.enemies.some(e=>e.hp>0&&Math.hypot(e.x-x,e.y-y)<30))continue;
      this.enemies.push({id:this.nextId++,x,y,hp:bossDue?BOSS_RULES.hp:eliteDue?ELITE.hp:shooter?SHOOTER.hp:charger?CHARGER.hp:variant?VARIANT_RULES[variant].hp:20,emergesAt:this.elapsed+SPAWN_WARNING,...(bossDue?{elite:newElite(),boss:newBoss()}:eliteDue?{elite:newElite()}:shooter?{shooter:newShooter()}:charger?{charger:newCharger()}:variant?{variant}:{})});
      if(bossDue)this.bossSpawned=true;
      if(eliteDue)this.eliteSpawned=true;
      this.spawned++;
      return;
    }
  }
}
