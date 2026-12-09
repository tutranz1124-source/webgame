import { Foundation, WORLD, RADIUS, SPEED, type Vec } from './feasibility.ts';
import { GoldWallet, GoldLoot, type GoldDrop, type GoldEnemy } from './gold-economy.ts';
import type { ShopQuote } from './evolution-shop.ts';
import { stageRules, stageEncounter } from './stages.ts';
import type { FusionPreview } from './fusion.ts';
import { speciesOf, type SpeciesId } from './species.ts';
import { TACTICAL_SPAWN, newTactical, chooseTactical, tacticalHp, tankDamage, supportGrant, absorbShield, lockControlZone, controlSpeedFactor, type TacticalState, type AllyShield, type ControlZone } from './tactical-enemies.ts';
import { EXPLODER, newExploder, SYNERGY_RULES, wiringHitDamage, SPLITTER, reservedActorCount, splitPositions, type SplitterKind, type ExploderState } from './ecosystem.ts';
import { CHALLENGES, resolveRunRules, spawnAnchor, type RunOptions, type RunRules } from './challenges.ts';
import { makeRunReport, type RunReport } from './run-report.ts';
import { difficultyRules, type DifficultyId } from './difficulty.ts';
import { RunLifecycle, canSettleVictory, type RunPhase, type RunResult, type RunOutcome, type RunStats, type SettlementGate } from './run-lifecycle.ts';
import { BOSS_RULES, REACTOR_RULES, INSPECTION_RULES, bossTier, newBoss, beginBossAttack, bossStatus, bossSpawnAllowed, canSpawnBossAdd, type BossState } from './boss-director.ts';
import { steerEnemy, CROWD_RULES, type CrowdEnemy } from './enemy-steering.ts';
import { AUTO_GOLD_INTERVAL, chooseAutoXp, chooseAutoGold, validPolicy, type AutoUpgradePolicy, type AutoUpgradeResult, type UpgradeContext } from './auto-upgrade.ts';

import { Progression, BUBBLE_RULES, WIRING_RULES, SHOCK_RULES, SLOBBER_RULES, ACID_RULES, HANDSHAKE_RULES, type UpgradeId } from './progression.ts';

import { MACHINE_RULES, isUnstableId, preserveHealthFraction, type UnstableId } from './unstable.ts';

import { CHARGER, SHOOTER, ELITE, newElite, type EliteState, SPAWN_WARNING, newCharger, newShooter, chargeDistance, rayDistance, segmentDistance, type ChargerState, type ShooterState } from './encounters.ts';

export type Pickup = Vec & {id:number;value:number};
export type Enemy = Vec & { id: number; hp: number; charger?:ChargerState; shooter?:ShooterState; elite?:EliteState; boss?:BossState; exploder?:ExploderState; splitter?:SplitterKind; tactical?:TacticalState; shield?:AllyShield; conductiveUntil?:number; emergesAt?:number };
export type Shot = Vec & { id: number; vx: number; vy: number; life: number; damage:number };
export type Bubble = Shot & {radius:number;acid?:boolean;charge?:Readonly<{damage:number;targets:number}>};
export type Burst = Vec & {id:number;radius:number;born:number;chain?:Vec[]};
export type Arc = {points:Vec[];born:number};
export type Sweep = Vec & {angle:number;born:number};
export type ImpactKind = 'contact'|'spit'|'slap'|'bubble'|'electric'|'charge'|'blast'|'hostile';
export type ImpactEvent = Readonly<Vec & {id:number;born:number;target:number;amount:number;dx:number;dy:number;dead:boolean;kind:ImpactKind;creature:'player'|'enemy'|'biter'|'intern'|'reject'}>;
export class VisualCombat extends Foundation {
  hp = 100;
  readonly progression:Progression;
  private readonly wallet:GoldWallet;
  private readonly goldLoot=new GoldLoot();
  private readonly difficultyId:DifficultyId;
  private readonly advancedBoss:boolean;
  readonly runRules:RunRules;
  constructor(fusionEnabled=true,wallet=new GoldWallet(),experimentalFusion=false,difficulty:DifficultyId='standard',advancedBoss=false,options:RunOptions={}){super();this.runRules=resolveRunRules(options);difficultyRules(difficulty);this.difficultyId=difficulty;this.advancedBoss=advancedBoss;this.progression=new Progression(fusionEnabled,experimentalFusion);this.wallet=wallet;}
  get difficulty():DifficultyId{return this.difficultyId;}
  get stage(){return stageRules(this.runRules.stage);}
  private get bossMaxHp():number{return Math.round(this.stage.bossHp*difficultyRules(this.difficulty).bossHp);}
  get gold():number{return this.wallet.balance;}
  get goldDrops():readonly GoldDrop[]{return this.goldLoot.drops;}
  private readonly lifecycle=new RunLifecycle();
  private finalReport:RunReport|null=null;
  private readonly damageByKind:Partial<Record<ImpactKind,number>>={};
  private readonly speciesKills:Partial<Record<SpeciesId,number>>={};
  private readonly killsByType:Record<GoldEnemy,number>={normal:0,special:0,elite:0,boss:0};
  get runReport():RunReport|null{return this.finalReport;}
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
    this.finalReport=makeRunReport(this.lifecycle.result!,this.difficulty,this.advancedBoss,this.progression,this.hp,this.damageByKind,this.killsByType,this.bossEncounter.attacks,this.runRules,this.speciesKills);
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
  get canOpenShop():boolean{return CHALLENGES[this.runRules.challenge].shop&&!this.runResult&&!this.lifecycle.settlementReady&&!this.shopOpen&&!this.paused&&!this.defeated&&!this.machineOpen&&!this.progression.offer;}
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
    if(quote.id==='health')this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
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
  get canOpenMachine():boolean {return CHALLENGES[this.runRules.challenge].machine&&!this.runResult&&!this.lifecycle.settlementReady&&this.machinePhase==='available'&&!this.paused&&!this.defeated&&this.machineDistance<=MACHINE_RULES.interactRange&&this.progression.activeSlots>0;}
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
    if(!CHALLENGES[this.runRules.challenge].machine||this.machinePhase!=='waiting'||this.elapsed+1e-8<MACHINE_RULES.appearAt)return;
    // Choose an unoccupied, reachable floor landmark; retry later if none is clear.
    for(const p of [{x:1000,y:760},{x:200,y:440},{x:1000,y:440},{x:200,y:760}]){
      if(Math.hypot(p.x-this.position.x,p.y-this.position.y)<MACHINE_RULES.playerClearance)continue;
      if(this.enemies.some(e=>e.hp>0&&Math.hypot(p.x-e.x,p.y-e.y)<MACHINE_RULES.enemyClearance))continue;
      this.machineSite=Object.freeze(p);this.machinePhase='available';return;
    }
  }
  protected override get movementSpeed():number {return SPEED*this.progression.moveFactor*controlSpeedFactor(this.zones,this.position,this.elapsed);}
  choose(offerId:number,choice:UpgradeId,confirmed=false,recipe?:FusionPreview['recipe']):boolean {
    if(this.runResult||this.lifecycle.settlementReady||this.defeated||this.shopOpen)return false;
    const oldMax=this.progression.maxHp;
    if(!this.progression.accept(offerId,choice,confirmed,recipe))return false;
    if(choice==='fusion')this.resetFusionTimers(this.progression.fusionHistory.at(-1)?.result.id);
    if(choice==='health')this.hp=preserveHealthFraction(this.hp,oldMax,this.progression.maxHp);
    if(choice==='recover')this.hp=Math.min(this.progression.maxHp,this.hp+15);
    this.setPause('upgrade',!!this.progression.offer);this.prepareSettlement();return true;
  }
  private resetFusionTimers(result:'shock'|'slobber'|'acid'|'handshake'|undefined):void {
    if(result==='shock'||result==='acid')this.bubbleTimer=0;
    if(result==='acid')this.lastSpitAt=-Infinity;
    if(result==='handshake')this.slapTimer=0;
    if(result==='slobber'){this.slapTimer=0;this.lastSpitAt=-Infinity;}
  }
  // Bounded presentation journal: independent of entity IDs, damage and RNG.
  private impactEvents: ImpactEvent[] = [];
  private impactSequence = 0;
  drainImpacts(): ImpactEvent[] {const out=this.impactEvents;this.impactEvents=[];return out;}
  private recordImpact(target:number,p:Vec,source:Vec,amount:number,dead:boolean,kind:ImpactKind='contact',creature:ImpactEvent['creature']='enemy'):void {
    if(!(amount>0)||!Number.isFinite(amount))return;
    const dx=p.x-source.x,dy=p.y-source.y,n=Math.hypot(dx,dy);
    if(this.impactEvents.length>=128)this.impactEvents.shift();
    this.impactEvents.push({id:++this.impactSequence,born:this.elapsed,target,x:p.x,y:p.y,amount,dx:n>1e-8?dx/n:0,dy:n>1e-8?dy/n:0,dead,kind,creature});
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
  private pendingSplits:Vec[]=[];
  private zones:ControlZone[]=[];
  get controlZones():readonly ControlZone[]{return Object.freeze([...this.zones]);}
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
  private clearedBossAttacks=0;
  private activeEnemy(e:Enemy):boolean{return e.hp>0&&(e.emergesAt??0)<=this.elapsed;}
  get bossEncounter(){
    const boss=this.enemies.find(e=>e.hp>0&&e.boss);
    return Object.freeze({status:bossStatus(this.elapsed,this.bossSpawned,this.bossCleared,!!boss&&(boss.emergesAt??0)>this.elapsed,this.stage.bossAppearAt),hp:boss?Math.max(0,boss.hp):null,maxHp:this.bossMaxHp,tier:boss?bossTier(boss.hp,this.bossMaxHp):null,attackTier:boss?.boss?.tier??null,attacks:boss?.boss?.attacks??this.clearedBossAttacks});
  }
  /** Presentation must use this locked warning instead of inventing a hit area. */
  get bossWarning(){
    const actor=this.enemies.find(e=>this.activeEnemy(e)&&e.boss&&e.elite?.phase==='windup');
    if(!actor)return null;
    const target=actor.boss?.reactorTarget,lane=actor.boss?.laneEnd;
    if(lane)return Object.freeze({id:actor.id,kind:'inspection' as const,x:actor.x,y:actor.y,endX:lane.x,endY:lane.y,radius:INSPECTION_RULES.radius,progress:Math.max(0,Math.min(1,1-actor.elite!.remaining/ELITE.windup))});
    return Object.freeze({id:actor.id,kind:target?'reactor' as const:'slam' as const,x:target?.x??actor.x,y:target?.y??actor.y,radius:target?REACTOR_RULES.radius:ELITE.radius,progress:Math.max(0,Math.min(1,1-actor.elite!.remaining/ELITE.windup))});
  }
  get threat():number {return this.enemies.reduce((sum,e)=>sum+(e.hp>0?(e.elite?ELITE.threat:e.charger||e.shooter||e.exploder||e.tactical||e.splitter==='parent'?3:1):0),0);}
  // Read-only animation snapshot; these cues never delay or trigger attacks.
  get playerExpression(){
    let aimX=0,aimY=0,nearest=240,melee=false;
    for(const e of this.enemies){if(!this.activeEnemy(e))continue;const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);if(d<=78)melee=true;if(d<nearest){nearest=d;aimX=d?dx/d:0;aimY=d?dy/d:0;}}
    const release=Math.max(0,1-(this.elapsed-this.lastSpitAt)/.24);
    const ready=this.fireTimer/this.progression.attackFactor,slap=this.slapTimer/this.progression.attackFactor;
    const charge=!this.defeated&&this.progression.spit>0&&nearest<240&&this.shots.length<24&&ready>0&&ready<.18?1-ready/.18:0;
    const meleeCharge=!this.defeated&&(this.progression.slappy>0||this.progression.slobber>0||this.progression.handshake>0)&&melee&&!this.sweep&&slap>0&&slap<.18?1-slap/.18:0;
    return {charge,release,hurt:Math.max(0,(this.hurtTimer-.49)/.26),aimX:release>0?this.spitDirection.x:aimX,aimY:release>0?this.spitDirection.y:aimY,aiming:release>0||nearest<240,meleeCharge};
  }
  get defeated(): boolean { return this.hp <= 0; }
  protected override onStep(dt: number): void {
    if (this.defeated) return;
    this.spawnTimer -= dt;
    this.fireTimer = Math.max(0, this.fireTimer - dt*this.progression.attackFactor);
    this.slapTimer = Math.max(0, this.slapTimer - dt*this.progression.attackFactor);
    if(this.sweep && this.elapsed-this.sweep.born>=.18)this.sweep=null;
    this.bubbleTimer = Math.max(0,this.bubbleTimer-dt*this.progression.attackFactor);
    this.wiringTimer=Math.max(0,this.wiringTimer-dt*this.progression.attackFactor);
    if(this.arc&&this.elapsed-this.arc.born>=WIRING_RULES.visualLife)this.arc=null;
    this.bursts=this.bursts.filter(b=>this.elapsed-b.born<.24);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.zones=this.zones.filter(z=>z.endsAt>this.elapsed&&this.enemies.some(e=>e.id===z.sourceId&&e.hp>0));
    if (this.spawnTimer <= 0) {
      this.spawnTimer = (this.bossSpawned?BOSS_RULES.addInterval:stageEncounter(this.runRules.stage,this.elapsed).interval)*difficultyRules(this.difficulty).spawnInterval;
      if (!this.bossCleared&&bossSpawnAllowed(reservedActorCount(this.enemies))) this.spawn();
    }
    // Snapshot positions before steering so earlier actors do not move later actors' obstacles.
    const crowd=this.enemies.filter(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed).map(e=>this.crowdEnemy(e));
    for (const e of this.enemies) {
      if(e.hp<=0||(e.emergesAt??0)>this.elapsed)continue;
      if(e.shield&&e.shield.expiresAt<=this.elapsed)delete e.shield;
      if(e.tactical){this.updateTactical(e,e.tactical,dt,crowd);if(this.defeated)return;continue;}
      if(e.exploder){this.updateExploder(e,e.exploder,dt,crowd);if(this.defeated)return;continue;}
      if(e.charger){this.updateCharger(e,e.charger,dt,crowd);if(this.defeated)return;continue;}
      if(e.elite){this.updateElite(e,e.elite,dt,crowd);if(this.defeated)return;continue;}
      if(e.shooter){this.updateShooter(e,e.shooter,dt,crowd);continue;}
      const dx = this.position.x - e.x, dy = this.position.y - e.y, d = Math.hypot(dx, dy);
      this.moveEnemy(e,crowd,55,dt,20,20,true);
      if(d<=23){this.hurtPlayer(8,e);if(this.defeated)return;}
    }
    this.updateHostileShots(dt);
    if(this.defeated)return;
    if (this.progression.spit>0 && this.fireTimer === 0 && this.shots.length < 24) {
      let target: Enemy | undefined, distance = 240;
      for (const e of this.enemies) {
        if(!this.activeEnemy(e))continue;
        const d = Math.hypot(e.x - this.position.x, e.y - this.position.y);
        if (d < distance) { target = e; distance = d; }
      }
      if (target) {
        this.shots.push({id:this.nextId++, ...this.position, vx:distance > 0 ? (target.x-this.position.x)/distance*300 : 0, vy:distance > 0 ? (target.y-this.position.y)/distance*300 : 0, life:1,damage:this.progression.damage});
        this.lastSpitAt=this.elapsed;
        this.spitDirection={x:distance>0?(target.x-this.position.x)/distance:0,y:distance>0?(target.y-this.position.y)/distance:0};
        this.fireTimer = .55;
      }
    }
    if((this.progression.slappy>0||this.progression.slobber>0||this.progression.handshake>0)&&this.slapTimer===0){
      let target:Enemy|undefined,nearest=78;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(this.activeEnemy(e)&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        const direction={x:Math.cos(angle),y:Math.sin(angle)};
        this.sweep={...this.position,angle,born:this.elapsed};this.slapTimer=1.2;
        const handshake=this.progression.handshake>0,visited=new Set<number>();
        const origin={x:target.x,y:target.y};
        for(const e of this.enemies){
          if(!this.activeEnemy(e))continue;
          const dx=e.x-this.position.x,dy=e.y-this.position.y,d=Math.hypot(dx,dy);
          if(d<=78&&(d===0||dx*direction.x+dy*direction.y>=d*.5-1e-9)){
            if(handshake)visited.add(e.id);
            this.hit(e,handshake?this.progression.handshakeDamage:this.progression.slobber>0?this.progression.slobberDamage:this.progression.slapDamage,this.position,'slap');
          }
        }
        if(handshake){const points=this.chainFrom(origin,HANDSHAKE_RULES.targets,this.progression.handshakeChainDamage,WIRING_RULES.hop,visited);if(points.length>1)this.arc={points,born:this.elapsed};}
        if(this.progression.slobber>0)this.launchSlobber(angle);
      }
    }
    for (const s of this.shots) {
      s.x += s.vx*dt; s.y += s.vy*dt; s.life -= dt;
      if (s.life <= 0) continue;
      for (const e of this.enemies) {
        if (this.activeEnemy(e) && Math.hypot(e.x-s.x,e.y-s.y) <= 15) {
          this.hit(e,s.damage,{x:s.x-s.vx*dt,y:s.y-s.vy*dt},'spit'); s.life = 0;
          break;
        }
      }
    }
    this.updateBubbles(dt);
    this.updateWiring();
    this.enemies = this.enemies.filter(e => e.hp > 0);
    for(const p of this.pendingSplits){if(this.enemies.length>=36)break;this.enemies.push({id:this.nextId++,...p,hp:Math.round(SPLITTER.childHp*difficultyRules(this.difficulty).enemyHp),splitter:'child',emergesAt:this.elapsed+SPAWN_WARNING});}
    this.pendingSplits=[];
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
    const before=this.hp;this.hp=Math.max(0,this.hp-damage);this.hurtTimer=.75;
    this.damageByKind[kind]=(this.damageByKind[kind]??0)+(before-this.hp);
    this.recordImpact(-1,this.position,source,before-this.hp,this.hp<=0,kind,'player');
    if(this.defeated){this.setPause('defeat',true);this.finishRun('defeat');}
  }
  private crowdEnemy(e:Enemy):CrowdEnemy {
    return {id:e.id,x:e.x,y:e.y,radius:e.elite?CROWD_RULES.eliteRadius:e.charger||e.shooter||e.exploder||e.tactical?CROWD_RULES.specialRadius:CROWD_RULES.normalRadius};
  }
  private moveEnemy(e:Enemy,crowd:readonly CrowdEnemy[],speed:number,dt:number,minRange:number,maxRange:number,orbitAtRest=false):void {
    const p=steerEnemy(this.crowdEnemy(e),this.position,crowd,{speed,dt,minRange,maxRange,orbitAtRest});
    e.x=p.x;e.y=p.y;
  }
  get exploderWarnings(){
    return Object.freeze(this.enemies.filter(e=>this.activeEnemy(e)&&e.exploder?.phase==='windup').map(e=>Object.freeze({id:e.id,x:e.x,y:e.y,radius:EXPLODER.radius,progress:Math.max(0,Math.min(1,1-e.exploder!.remaining/EXPLODER.windup))})));
  }
  private controllerActive():boolean{return this.zones.some(z=>z.endsAt>this.elapsed);}
  private updateTactical(e:Enemy,s:TacticalState,dt:number,crowd:readonly CrowdEnemy[]):void {
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    if(s.kind==='tank'){
      if(this.elapsed>=s.turnAt){s.facing=d>1e-8?{x:dx/d,y:dy/d}:s.facing;s.turnAt=this.elapsed+TACTICAL_SPAWN.tankTurnInterval;}
      this.moveEnemy(e,crowd,TACTICAL_SPAWN.tankSpeed,dt,20,20,true);
      if(d<=23)this.hurtPlayer(8,e);return;
    }
    if(s.kind==='support'){
      this.moveEnemy(e,crowd,TACTICAL_SPAWN.supportSpeed,dt,95,140);
      const grant=supportGrant(e,s.support,this.enemies,this.elapsed);
      if(grant){const ally=this.enemies.find(a=>a.id===grant.targetId);if(ally){ally.shield=grant.shield;s.support=grant.state;}}return;
    }
    this.moveEnemy(e,crowd,TACTICAL_SPAWN.controllerSpeed,dt,120,160);
    if(this.elapsed<s.readyAt||this.controllerActive()||this.elitePriority()||this.hostileShots.length||this.exploderActive()||this.enemies.some(a=>this.activeEnemy(a)&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup')))return;
    const zone=lockControlZone(e,this.position,this.elapsed);
    if(zone){this.zones.push(zone);s.readyAt=zone.endsAt+TACTICAL_SPAWN.controllerCooldown;}
  }
  private updateExploder(e:Enemy,s:ExploderState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>1e-8)return;
      const hits=Math.hypot(this.position.x-e.x,this.position.y-e.y)<=EXPLODER.radius;
      // Remove and award once before possible terminal player damage.
      this.hit(e,e.hp,e,'blast');if(hits)this.hurtPlayer(EXPLODER.damage,e,'blast');return;
    }
    if(Math.hypot(e.x-this.position.x,e.y-this.position.y)>EXPLODER.triggerRange){this.moveEnemy(e,crowd,EXPLODER.speed,dt,EXPLODER.triggerRange,EXPLODER.triggerRange);return;}
    if(this.elitePriority()||this.controllerActive()||this.hostileShots.length||this.enemies.some(a=>this.activeEnemy(a)&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup'||a.exploder?.phase==='windup')))return;
    s.phase='windup';s.remaining=EXPLODER.windup;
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
    const busy=this.enemies.filter(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup')).length;
    if(busy>=CHARGER.concurrent||this.elitePriority()||this.exploderActive()||this.controllerActive())return;
    c.dx=d?dx/d:1;c.dy=d?dy/d:0;c.distance=chargeDistance(e.x,e.y,c.dx,c.dy,WORLD,RADIUS);c.hit=false;
    if(c.distance<1){c.phase='recovery';c.remaining=CHARGER.recovery;return;}
    c.phase='windup';c.remaining=CHARGER.windup;
  }
  private exploderActive():boolean{return this.enemies.some(e=>this.activeEnemy(e)&&e.exploder?.phase==='windup');}
  private elitePriority():boolean {return this.enemies.some(e=>e.hp>0&&(e.emergesAt??0)<=this.elapsed&&(e.elite?.phase==='windup'||(e.elite?.phase==='approach'&&Math.hypot(e.x-this.position.x,e.y-this.position.y)<=(e.boss&&this.advancedBoss?REACTOR_RULES.range:ELITE.range))));}
  private updateElite(e:Enemy,s:EliteState,dt:number,crowd:readonly CrowdEnemy[]):void {
    if(s.phase==='recovery'){s.remaining-=dt;if(s.remaining<=0)s.phase='approach';return;}
    if(s.phase==='windup'){
      s.remaining-=dt;if(s.remaining>1e-8)return;
      const target=e.boss?.reactorTarget,lane=e.boss?.laneEnd;
      const center=target??e,radius=target?REACTOR_RULES.radius:ELITE.radius;
      if(lane){if(segmentDistance(this.position.x,this.position.y,e.x,e.y,lane.x,lane.y)<=INSPECTION_RULES.radius)this.hurtPlayer(INSPECTION_RULES.damage,e,'blast');}
      else if(Math.hypot(this.position.x-center.x,this.position.y-center.y)<=radius)this.hurtPlayer(target?REACTOR_RULES.damage:ELITE.damage,center,'blast');
      s.phase='recovery';s.remaining=e.boss?.recoveryDuration??ELITE.recovery;return;
    }
    const dx=this.position.x-e.x,dy=this.position.y-e.y,d=Math.hypot(dx,dy);
    const reactor=!!e.boss&&this.advancedBoss&&d>ELITE.range&&d<=REACTOR_RULES.range;
    if(d>ELITE.range&&!reactor){this.moveEnemy(e,crowd,ELITE.speed,dt,ELITE.range,ELITE.range);return;}
    if(this.enemies.some(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup'||a.elite?.phase==='windup')))return;
    if(this.hostileShots.length||this.exploderActive()||this.controllerActive())return;
    if(e.boss){
      const inspection=reactor&&this.runRules.bossLanes&&bossTier(e.hp,this.bossMaxHp)>=2&&e.boss.attacks%2===1;
      const lane=inspection?{x:e.x+dx/d*rayDistance(e.x,e.y,dx/d,dy/d,WORLD,REACTOR_RULES.range),y:e.y+dy/d*rayDistance(e.x,e.y,dx/d,dy/d,WORLD,REACTOR_RULES.range)}:undefined;
      e.boss=beginBossAttack(e.boss,e.hp,this.bossMaxHp,reactor?this.position:undefined,lane);
    }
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
    const busy=this.enemies.filter(a=>a.hp>0&&(a.charger?.phase==='windup'||a.charger?.phase==='charge'||a.shooter?.phase==='windup')).length;
    const aiming=this.enemies.filter(a=>a.hp>0&&a.shooter?.phase==='windup').length;
    if(this.elitePriority()||this.exploderActive()||this.controllerActive()||busy>=CHARGER.concurrent||aiming>=SHOOTER.concurrent||this.hostileShots.length>=SHOOTER.cap)return;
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
    const fused=this.progression.shock>0,acid=this.progression.acid>0;
    if((fused||acid||this.progression.bubble>0)&&this.bubbleTimer===0&&this.bubbles.length<rules.cap){
      let target:Enemy|undefined,nearest:number=rules.range;
      for(const e of this.enemies){const d=Math.hypot(e.x-this.position.x,e.y-this.position.y);if(this.activeEnemy(e)&&d<=nearest&&(!target||d<nearest)){target=e;nearest=d;}}
      if(target){
        const angle=Math.atan2(target.y-this.position.y,target.x-this.position.x);
        this.bubbles.push({id:this.nextId++,...this.position,vx:Math.cos(angle)*(acid?ACID_RULES.speed:fused?SHOCK_RULES.speed:rules.speed),vy:Math.sin(angle)*(acid?ACID_RULES.speed:fused?SHOCK_RULES.speed:rules.speed),life:acid?ACID_RULES.life:rules.life,damage:acid?this.progression.acidDamage:fused?this.progression.shockDamage:this.progression.bubbleDamage,radius:acid?ACID_RULES.radius:fused?SHOCK_RULES.radius:rules.radius,...(acid?{acid:true}:{}),...(fused?{charge:Object.freeze({damage:this.progression.shockChainDamage,targets:this.progression.shockTargets})}:{})});
        this.bubbleTimer=acid?ACID_RULES.interval:fused?SHOCK_RULES.interval:rules.interval;
      }
    }
    this.bubbles=this.bubbles.filter(b=>{
      const x=b.x+b.vx*dt,y=b.y+b.vy*dt;
      b.x=Math.max(0,Math.min(WORLD,x));b.y=Math.max(0,Math.min(WORLD,y));b.life-=dt;
      const contact=this.enemies.some(e=>this.activeEnemy(e)&&Math.hypot(e.x-b.x,e.y-b.y)<=rules.contact);
      if(b.life>0&&!contact&&x===b.x&&y===b.y)return true;
      const splash=new Set<number>();
      for(const e of this.enemies)if(this.activeEnemy(e)&&Math.hypot(e.x-b.x,e.y-b.y)<=b.radius){splash.add(e.id);this.hit(e,b.damage,b,'bubble');if(this.runRules.synergies&&!b.charge&&!b.acid&&e.hp>0&&this.progression.bubble>0&&this.progression.wiring>0)e.conductiveUntil=this.elapsed+SYNERGY_RULES.conductiveDuration;}
      const chain=b.charge?this.chainFrom(b,b.charge.targets,b.charge.damage,WIRING_RULES.hop,splash):undefined;
      if(this.bursts.length>=24)this.bursts.shift();
      this.bursts.push({id:b.id,x:b.x,y:b.y,radius:b.radius,born:this.elapsed,chain});
      return false;
    });
  }
  private updateWiring():void {
    if(this.progression.wiring===0||this.wiringTimer>0)return;
    const points=this.chainFrom(this.position,this.progression.wiringTargets,this.progression.wiringDamage,WIRING_RULES.range,new Set<number>(),this.runRules.synergies&&this.progression.bubble>0);
    if(points.length>1){this.wiringTimer=WIRING_RULES.interval;this.arc={points,born:this.elapsed};}
  }
  private chainFrom(origin:Vec,limit:number,damage:number,rangeFirst:number,visited:Set<number>,conductive=false):Vec[] {
    const points:Vec[]=[{x:origin.x,y:origin.y}];
    for(let i=0;i<limit;i++){
      const from=points[points.length-1],range=i===0?rangeFirst:WIRING_RULES.hop;
      let target:Enemy|undefined,best:number=range;
      for(const e of this.enemies){
        if(!this.activeEnemy(e)||visited.has(e.id))continue;
        const d=Math.hypot(e.x-from.x,e.y-from.y);
        if(d<=best&&(!target||d<best||e.id<target.id)){target=e;best=d;}
      }
      if(!target)break;
      visited.add(target.id);points.push({x:target.x,y:target.y});this.hit(target,wiringHitDamage(damage,target.conductiveUntil,this.elapsed,conductive),from,'electric');
    }
    return points;
  }
  private hit(e:Enemy,damage:number,source:Vec=this.position,kind:ImpactKind='contact'):void {
    if(!this.activeEnemy(e)||!Number.isFinite(damage)||damage<=0)return;
    // A self-detonating exploder cannot survive its own detonation via ally shield.
    if(!(kind==='blast'&&source===e)){
      if(e.tactical?.kind==='tank'&&(kind==='spit'||kind==='slap'))damage=tankDamage(damage,e,e.tactical.facing,source,kind);
      const absorbed=absorbShield(e.shield,damage,this.elapsed);damage=absorbed.damage;
      if(absorbed.shield)e.shield=absorbed.shield;else delete e.shield;
      if(damage<=0)return;
    }
    const before=e.hp;e.hp-=damage;this.recordImpact(e.id,e,source,before-Math.max(0,e.hp),e.hp<=0,kind,e.elite?'reject':e.charger?'biter':e.shooter?'intern':'enemy');if(e.hp<=0){if(e.tactical?.kind==='controller')this.zones=this.zones.filter(z=>z.sourceId!==e.id);this.kills++;const species=speciesOf(e,this.runRules.stage);this.speciesKills[species]=(this.speciesKills[species]??0)+1;const category:GoldEnemy=e.boss?'boss':e.elite?'elite':e.charger||e.shooter||e.exploder||e.tactical||e.splitter==='parent'?'special':'normal';this.killsByType[category]++;if(e.splitter!=='child'){this.dropXp(e,e.boss?BOSS_RULES.xp:e.elite?ELITE.xp:1);this.goldLoot.drop(e,category);}if(e.splitter==='parent')this.pendingSplits.push(...splitPositions(e.x,e.y,e.id,WORLD,RADIUS));if(e.boss){this.bossCleared=true;this.clearedBossAttacks=e.boss.attacks;}}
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
    const band=stageEncounter(this.runRules.stage,this.elapsed),threat=this.threat,rules=difficultyRules(this.difficulty),threatCap=Math.floor(band.threat*rules.threat);
    const bossDue=!this.bossSpawned&&this.elapsed>=this.stage.bossAppearAt;
    const eliteDue=!bossDue&&!this.bossSpawned&&!this.eliteSpawned&&this.elapsed>=ELITE.appearAt;
    // Boss uses a separate threat allocation, but never exceeds the global actor cap.
    if(!bossDue){
      if(this.bossSpawned){if(!canSpawnBossAdd(threat-ELITE.threat))return;}
      else if(threat+(eliteDue?ELITE.threat:1)>threatCap)return;
    }
    const chargers=this.enemies.filter(e=>e.hp>0&&e.charger).length;
    const shooters=this.enemies.filter(e=>e.hp>0&&e.shooter).length;
    const ordinary=!bossDue&&!this.bossSpawned&&!eliteDue;
    const tactical=ordinary&&this.runRules.tactics&&threat+TACTICAL_SPAWN.threat<=threatCap?chooseTactical(this.spawned,this.elapsed,this.enemies):null;
    const exploder=ordinary&&!tactical&&this.runRules.exploders&&this.elapsed>=EXPLODER.appearAt&&this.enemies.filter(e=>e.hp>0&&e.exploder).length<EXPLODER.cap&&threat+3<=threatCap&&this.spawned%7===0;
    const splitter=ordinary&&!tactical&&!exploder&&this.runRules.splitters&&this.elapsed>=SPLITTER.appearAt&&this.enemies.filter(e=>e.hp>0&&e.splitter==='parent').length<SPLITTER.cap&&reservedActorCount(this.enemies)+SPLITTER.children<=36&&threat+SPLITTER.threat<=threatCap&&this.spawned%11===0;
    const shooter=ordinary&&!tactical&&!exploder&&!splitter&&shooters<band.shooters&&threat+3<=threatCap&&this.spawned%5===0;
    const charger=ordinary&&!tactical&&!exploder&&!splitter&&!shooter&&chargers<band.chargers&&threat+3<=threatCap&&this.spawned%band.every===0;
    // Deterministic bounded anchor search; no queued backlog.
    for (let i=0;i<16;i++) {
      const a = spawnAnchor(this.spawnIndex++,this.runRules.seed) * Math.PI/8;
      const x = Math.max(RADIUS,Math.min(WORLD-RADIUS,this.position.x+Math.cos(a)*320));
      const y = Math.max(RADIUS,Math.min(WORLD-RADIUS,this.position.y+Math.sin(a)*320));
      if (Math.hypot(x-this.position.x,y-this.position.y)<230) continue;
      if(this.enemies.some(e=>e.hp>0&&Math.hypot(e.x-x,e.y-y)<30))continue;
      this.enemies.push({id:this.nextId++,x,y,hp:bossDue?this.bossMaxHp:Math.round((eliteDue?ELITE.hp:tactical?tacticalHp(tactical):exploder?EXPLODER.hp:splitter?SPLITTER.hp:shooter?SHOOTER.hp:charger?CHARGER.hp:20)*rules.enemyHp),emergesAt:this.elapsed+SPAWN_WARNING,...(bossDue?{elite:newElite(),boss:newBoss()}:eliteDue?{elite:newElite()}:tactical?{tactical:newTactical(tactical)}:exploder?{exploder:newExploder()}:splitter?{splitter:'parent' as const}:shooter?{shooter:newShooter()}:charger?{charger:newCharger()}:{})});
      if(bossDue)this.bossSpawned=true;
      if(eliteDue)this.eliteSpawned=true;
      this.spawned++;
      return;
    }
  }
}
