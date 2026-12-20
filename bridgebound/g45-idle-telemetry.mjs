// G45/G46 read-only presentation telemetry for Idle RPG HUD (DPS, peak hit, burst share, KPM).
// Never mutates simulation state or owns gameplay authority.
const WINDOW_TICKS=600;
const BURST_KEYS=['g23DamageBonus','timedCounterBonus','bossExposureBonus','chainBonus'];
let activeRunId=null,lastTick=-1,peakHit=0,bursts=0,totalDamage=0,totalBurstDamage=0;
const samples=[];

export function resetIdleTelemetry(){
 activeRunId=null;lastTick=-1;peakHit=0;bursts=0;totalDamage=0;totalBurstDamage=0;samples.length=0;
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
  if(e?.kind!=='contact'||e.sourceId!==0||!Number.isFinite(e.hpDamage)||e.hpDamage<=0)continue;
  if(!['hit','fatal'].includes(e.result))continue;
  const dmg=e.hpDamage;
  totalDamage+=dmg;
  if(dmg>peakHit)peakHit=dmg;
  const isBurst=e.result==='fatal'||!!e.g21Art||!!e.g23Ultimate||BURST_KEYS.some(k=>Number(e[k])>0);
  if(isBurst){bursts++;totalBurstDamage+=dmg;}
  samples.push({tick:Number.isSafeInteger(e.tick)?e.tick:lastTick,damage:dmg,burst:isBurst});
 }
 const cutoff=lastTick-WINDOW_TICKS;
 while(samples.length&&samples[0].tick<cutoff)samples.shift();
}

export function formatCompactNumber(value){
 if(!Number.isFinite(value)||value<=0)return '0';
 if(value>=1000000)return (value/1000000).toFixed(1)+'M';
 if(value>=1000)return (value/1000).toFixed(1)+'K';
 return String(Math.round(value));
}

export function readIdleTelemetry(runId,tick,kills=0){
 if(!runId||runId!==activeRunId){
  return {dps:0,peakHit:0,bursts:0,totalDamage:0,totalBurstDamage:0,normalDamage:0,burstDamage:0,burstShare:0,kpm:0};
 }
 const now=Number.isSafeInteger(tick)?tick:lastTick;
 const cutoff=now-WINDOW_TICKS;
 while(samples.length&&samples[0].tick<cutoff)samples.shift();
 let windowDamage=0,burstDamage=0;
 for(const row of samples){
  windowDamage+=row.damage;
  if(row.burst)burstDamage+=row.damage;
 }
 const normalDamage=Math.max(0,windowDamage-burstDamage);
 const burstShare=windowDamage>0?Math.round((burstDamage/windowDamage)*100):0;
 const elapsedSeconds=Math.max(1,Math.min(WINDOW_TICKS,Math.max(1,now))/60);
 const dps=windowDamage/elapsedSeconds;
 const totalMinutes=Math.max(1/60,(Number.isSafeInteger(tick)?tick:0)/3600);
 const kpm=kills>0?kills/totalMinutes:0;
 return {dps,peakHit,bursts,totalDamage,totalBurstDamage,normalDamage,burstDamage,burstShare,kpm};
}
