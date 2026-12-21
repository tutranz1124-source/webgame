// G45–G55 read-only presentation telemetry for Idle RPG HUD (DPS, sparkline, GPM, peak hit, burst share, kill streaks, Fever, bursts, coin showers, boss phases, ult novas & camera shake).
// Never mutates simulation state or owns gameplay authority.
const WINDOW_TICKS=600;
const SPARK_SECONDS=12;
const STREAK_TICKS=240;
const SHAKE_TICKS=8;
const FLASH_TICKS=18;
const FEVER_DURATION=720;
const BURST_KEYS=['g23DamageBonus','timedCounterBonus','bossExposureBonus','chainBonus'];
let activeRunId=null,lastTick=-1,peakHit=0,bursts=0,totalDamage=0,totalBurstDamage=0;
let streak=0,bestStreak=0,streakUntil=-1;
let feverCharge=0,feverUntil=-1;
let shakeTick=-100,shakeStrength=0;
let flashUntil=-1,flashKind=null;
let lastArc=null,lastBreak=null,lastGildedBurst=null,lastUltNova=null,lastBossPhase=null;
let bossesDefeated=0,ultimatesFired=0,feversTriggered=0;
const samples=[];
const goldSamples=[];
const recentKills=[];

export function resetIdleTelemetry(){
 activeRunId=null;lastTick=-1;peakHit=0;bursts=0;totalDamage=0;totalBurstDamage=0;
 streak=0;bestStreak=0;streakUntil=-1;
 feverCharge=0;feverUntil=-1;
 shakeTick=-100;shakeStrength=0;
 flashUntil=-1;flashKind=null;
 lastArc=null;lastBreak=null;lastGildedBurst=null;lastUltNova=null;lastBossPhase=null;
 bossesDefeated=0;ultimatesFired=0;feversTriggered=0;
 samples.length=0;goldSamples.length=0;recentKills.length=0;
}

export function streakTitle(count){
 if(count>=20)return 'GODLIKE x'+count;
 if(count>=10)return 'UNSTOPPABLE x'+count;
 if(count>=5)return 'RAMPAGE x'+count;
 if(count>=3)return 'TRIPLE KILL x'+count;
 if(count>=2)return 'DOUBLE KILL';
 return '';
}

function triggerShake(tick,strength){
 if(strength<=0)return;
 const currentDecay=Math.max(0,1-(tick-shakeTick)/SHAKE_TICKS);
 if(strength>=shakeStrength*currentDecay){
  shakeTick=tick;shakeStrength=Math.min(1,strength);
 }
}

function addFever(tick,amount){
 if(tick<feverUntil)return;
 feverCharge=Math.min(100,feverCharge+amount);
 if(feverCharge>=100){
  feverCharge=0;feverUntil=tick+FEVER_DURATION;feversTriggered++;
  triggerShake(tick,.9);flashKind='fever';flashUntil=tick+FLASH_TICKS;
 }
}

export function recordIdleContact(snapshot,events){
 if(!snapshot?.runId||!Array.isArray(events))return;
 if(snapshot.runId!==activeRunId){
  resetIdleTelemetry();activeRunId=snapshot.runId;
 }
 const tick=Number.isSafeInteger(snapshot.tick)?snapshot.tick:lastTick;
 if(tick<=lastTick&&events.length===0)return;
 lastTick=Math.max(lastTick,tick);
 for(const e of events){
  if(e?.kind==='idleGold'&&Number.isFinite(e.amount)&&e.amount>0){
   goldSamples.push({tick,amount:e.amount});continue;
  }
  if(e?.kind==='idleStage'){
   if(Number.isFinite(e.reward)&&e.reward>0)goldSamples.push({tick,amount:e.reward});
   if(e.boss)bossesDefeated++;
   continue;
  }
  if(e?.kind==='bountyCompleted'&&Number.isFinite(e.gold)&&e.gold>0){
   goldSamples.push({tick,amount:e.gold});continue;
  }
  if(e?.kind==='g23UltimateCommitted'){
   ultimatesFired++;continue;
  }
  if(e?.kind==='bossPhase'&&e.phase>=2){
   triggerShake(tick,.68);flashKind='bossPhase';flashUntil=tick+FLASH_TICKS;
   const bossActor=snapshot.creatures?.find?.(a=>a.id===e.actorId);
   if(bossActor&&Number.isFinite(bossActor.position?.x)&&Number.isFinite(bossActor.position?.y)){
    lastBossPhase={tick,x:bossActor.position.x,z:bossActor.position.y,phase:e.phase};
   }
   continue;
  }
  if(e?.kind==='bossExposed'){
   triggerShake(tick,.85);flashKind='bossBreak';flashUntil=tick+FLASH_TICKS;
   addFever(tick,25);
   const bossActor=snapshot.creatures?.find?.(a=>a.id===e.actorId);
   if(bossActor&&Number.isFinite(bossActor.position?.x)&&Number.isFinite(bossActor.position?.y)){
    lastBreak={tick,x:bossActor.position.x,z:bossActor.position.y};
   }
   continue;
  }
  if(e?.kind!=='contact'||e.sourceId!==0||!Number.isFinite(e.hpDamage)||e.hpDamage<=0)continue;
  if(!['hit','fatal'].includes(e.result))continue;
  const dmg=e.hpDamage;
  totalDamage+=dmg;
  if(dmg>peakHit)peakHit=dmg;
  const isUltimate=!!e.g23Ultimate||Number(e.g23DamageBonus)>0;
  const isCounter=Number(e.timedCounterBonus)>0;
  const isBreak=Number(e.bossExposureBonus)>0;
  const isChain=Number(e.chainBonus)>0;
  const isBurst=e.result==='fatal'||!!e.g21Art||isUltimate||BURST_KEYS.some(k=>Number(e[k])>0);
  if(isBurst){bursts++;totalBurstDamage+=dmg;}
  const px=e.targetPosition?.x,pz=e.targetPosition?.y;
  const hasPos=Number.isFinite(px)&&Number.isFinite(pz);
  if(isUltimate){
   triggerShake(tick,1);flashKind='ultimate';flashUntil=tick+FLASH_TICKS;addFever(tick,28);
   if(hasPos){
    lastArc={tick,x:px,z:pz,targetId:e.targetId,style:'ultimate'};
    lastUltNova={tick,x:px,z:pz};
   }
  }else if(isBreak||isCounter){
   triggerShake(tick,.72);flashKind=isBreak?'bossBreak':'counter';flashUntil=tick+FLASH_TICKS;addFever(tick,18);
   if(hasPos)lastArc={tick,x:px,z:pz,targetId:e.targetId,style:isBreak?'bossBreak':'counter'};
  }else if(isChain||e.g21Art){
   triggerShake(tick,.45);addFever(tick,12);
   if(hasPos)lastArc={tick,x:px,z:pz,targetId:e.targetId,style:tick<feverUntil?'fever':'chain'};
  }
  if(e.result==='fatal'){
   streak=tick<=streakUntil?streak+1:1;
   streakUntil=tick+STREAK_TICKS;
   if(streak>bestStreak)bestStreak=streak;
   addFever(tick,streak>=5?14:9);
   triggerShake(tick,streak>=5?.55:.32);
   if(hasPos){
    const gilded=Number.isSafeInteger(e.targetId)&&e.targetId>0&&e.targetId%10===0;
    if(gilded)lastGildedBurst={tick,x:px,z:pz};
    const style=gilded?'gilded':isUltimate?'ultimate':tick<feverUntil?'fever':(isChain||e.g21Art)?'burst':'normal';
    recentKills.push({id:e.eventId??(tick*100+recentKills.length),tick,x:px,z:pz,style});
    if(recentKills.length>6)recentKills.shift();
   }
  }
  samples.push({tick:Number.isSafeInteger(e.tick)?e.tick:lastTick,damage:dmg,burst:isBurst});
 }
 const keepTicks=Math.max(WINDOW_TICKS,SPARK_SECONDS*60);
 const cutoff=lastTick-keepTicks;
 while(samples.length&&samples[0].tick<cutoff)samples.shift();
 while(goldSamples.length&&goldSamples[0].tick<lastTick-3600)goldSamples.shift();
 while(recentKills.length&&lastTick-recentKills[0].tick>30)recentKills.shift();
}

export function formatCompactNumber(value){
 if(!Number.isFinite(value)||value<=0)return '0';
 if(value>=1000000)return (value/1000000).toFixed(1)+'M';
 if(value>=1000)return (value/1000).toFixed(1)+'K';
 return String(Math.round(value));
}

export function readIdleShake(runId,tick){
 if(!runId||runId!==activeRunId||!Number.isSafeInteger(tick))return null;
 const age=tick-shakeTick;
 if(age<0||age>=SHAKE_TICKS||shakeStrength<=0)return null;
 const amp=1.6*shakeStrength*(1-age/SHAKE_TICKS);
 const phase=(tick*1.73+shakeTick*.61);
 return [Math.sin(phase)*amp,Math.cos(phase*1.37)*amp*.45,Math.cos(phase*.89)*amp];
}

export function readIdleEffects(runId,tick){
 if(!runId||runId!==activeRunId||!Number.isSafeInteger(tick))return {arc:null,kills:[],bossBreak:null,gildedBurst:null,ultimateNova:null,bossPhase:null};
 const arc=lastArc&&tick-lastArc.tick>=0&&tick-lastArc.tick<12?lastArc:null;
 const kills=recentKills.filter(k=>tick-k.tick>=0&&tick-k.tick<18);
 const bossBreak=lastBreak&&tick-lastBreak.tick>=0&&tick-lastBreak.tick<30?lastBreak:null;
 const gildedBurst=lastGildedBurst&&tick-lastGildedBurst.tick>=0&&tick-lastGildedBurst.tick<36?lastGildedBurst:null;
 const ultimateNova=lastUltNova&&tick-lastUltNova.tick>=0&&tick-lastUltNova.tick<24?lastUltNova:null;
 const bossPhase=lastBossPhase&&tick-lastBossPhase.tick>=0&&tick-lastBossPhase.tick<28?lastBossPhase:null;
 return {arc,kills,bossBreak,gildedBurst,ultimateNova,bossPhase};
}

export function readIdleTelemetry(runId,tick,kills=0){
 if(!runId||runId!==activeRunId){
  return {dps:0,gpm:0,peakHit:0,bursts:0,totalDamage:0,totalBurstDamage:0,normalDamage:0,burstDamage:0,burstShare:0,kpm:0,streak:0,bestStreak:0,streakLabel:'',flash:null,feverActive:false,feverPercent:0,feverRemaining:0,dpsHistory:[],bossesDefeated:0,ultimatesFired:0,feversTriggered:0};
 }
 const now=Number.isSafeInteger(tick)?tick:lastTick;
 const keepTicks=Math.max(WINDOW_TICKS,SPARK_SECONDS*60);
 const sparkCutoff=now-keepTicks;
 while(samples.length&&samples[0].tick<sparkCutoff)samples.shift();
 while(goldSamples.length&&goldSamples[0].tick<now-3600)goldSamples.shift();
 const cutoff=now-WINDOW_TICKS;
 let windowDamage=0,burstDamage=0,windowGold=0;
 const dpsHistory=new Array(SPARK_SECONDS).fill(0);
 for(const row of samples){
  if(row.tick>=cutoff){
   windowDamage+=row.damage;
   if(row.burst)burstDamage+=row.damage;
  }
  const ageSec=Math.floor((now-row.tick)/60);
  if(ageSec>=0&&ageSec<SPARK_SECONDS)dpsHistory[SPARK_SECONDS-1-ageSec]+=row.damage;
 }
 for(const row of goldSamples)windowGold+=row.amount;
 const normalDamage=Math.max(0,windowDamage-burstDamage);
 const burstShare=windowDamage>0?Math.round((burstDamage/windowDamage)*100):0;
 const elapsedSeconds=Math.max(1,Math.min(WINDOW_TICKS,Math.max(1,now))/60);
 const dps=windowDamage/elapsedSeconds;
 const goldMinutes=Math.max(1/6,Math.min(3600,Math.max(1,now))/3600);
 const gpm=windowGold>0?windowGold/goldMinutes:0;
 const totalMinutes=Math.max(1/60,(Number.isSafeInteger(tick)?tick:0)/3600);
 const kpm=kills>0?kills/totalMinutes:0;
 const activeStreak=now<=streakUntil?streak:0;
 const flash=now<flashUntil?flashKind:null;
 const feverActive=now<feverUntil;
 const feverRemaining=feverActive?feverUntil-now:0;
 const feverPercent=feverActive?Math.round((feverRemaining/FEVER_DURATION)*100):Math.round(feverCharge);
 return {dps,gpm,peakHit,bursts,totalDamage,totalBurstDamage,normalDamage,burstDamage,burstShare,kpm,streak:activeStreak,bestStreak,streakLabel:streakTitle(activeStreak),flash,feverActive,feverPercent,feverRemaining,dpsHistory,bossesDefeated,ultimatesFired,feversTriggered};
}
