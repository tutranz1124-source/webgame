// Headless simulation cost and outcomes, separate from browser frame cost.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {earnedStarterIntent} from '../bridgebound/g16-three-starter.mjs';
import {createG16Run} from '../bridgebound/g16-diagnostic.mjs';

assert(process.argv[2],'Pass the checkout of the published G19 source');
const {BridgeboundRun:PublishedRun}=await import(pathToFileURL(resolve(process.argv[2],'bridgebound/g16-pins/a/src/core/bridgebound.ts')));
function publishedRun({runId,seed,weaponId,profile,playtestFeel}){
 const g=weaponId==='warGauntlets';
 return new PublishedRun(runId,seed,'breach','riposte','viabilityTrial','momentumTrial','none',weaponId,
  g?'none':'skillTrial',g?'baseline':'midgameTrial',g?'none':'specializationTrial',profile,'balanced',playtestFeel);
}
const targets=[3600,7200,18000],results=[];
const stats=values=>{
 const a=[...values].sort((x,y)=>x-y),at=p=>a[Math.ceil(a.length*p)-1];
 return {samples:a.length,p50:at(.50),p95:at(.95),p99:at(.99),worst:a.at(-1)};
};
function trace(weaponId,seed,arm,maxTicks){
 const run=(arm==='g20'?createG16Run:publishedRun)({runId:'matched-runtime',seed,weaponId,profile:'g17OpenCrossing',playtestFeel:true,combatEvolution:arm==='g20'});
 const cpu=[],checkpoints=[];
 let firstPointTick=null,echoes=0,echoHits=0,interrupts=0,maxActors=0,damageOut=0,damageIn=0,s=run.snapshot();
 for(let tick=1;tick<=maxTicks&&s.status==='running';tick++){
  const input={autoEngage:true,...earnedStarterIntent(s)};
  const start=performance.now(),events=run.step(input),ms=performance.now()-start;
  if(tick>120)cpu.push(ms);
  s=run.snapshot();
  if(firstPointTick===null&&s.earnedSkillPoints>0)firstPointTick=s.tick;
  maxActors=Math.max(maxActors,s.creatures.length);
  for(const e of events){
   if(e.kind==='contact'){
    if(e.sourceId===0)damageOut+=e.hpDamage;
    if(e.targetId===0)damageIn+=e.hpDamage;
    if(e.definitionId==='bladeCrossCut'&&e.windowId===1){echoes++;echoHits+=Number(e.hpDamage>0);}
   }
   if(e.kind==='attackInterrupted')interrupts++;
  }
  if(targets.includes(s.tick)||s.status!=='running')checkpoints.push({tick:s.tick,hp:s.player.hp,xp:s.xp,kills:s.kills,status:s.status,damageOut,damageIn});
 }
 return {weaponId,seed,arm,cpu:stats(cpu),checkpoints,firstPointTick,echoes,echoHits,interrupts,maxActors,survivedTicks:s.tick};
}
for(const weaponId of ['warGauntlets','dualBlades','claws']){
 for(const arm of ['g19','g20'])trace(weaponId,0,arm,1800);
 for(const seed of [0,1,2])for(const arm of seed%2?['g20','g19']:['g19','g20'])results.push(trace(weaponId,seed,arm,18000));
}
await mkdir('g20-benchmark',{recursive:true});
const report={scope:'Published G19 and opt-in G20 deterministic legal auto-engage with earned purchases; synchronous authoritative step only. No rendering or driver costs.',results};
await writeFile('g20-benchmark/simulation.json',JSON.stringify(report,null,2));
console.log('G20_SIM_BENCH '+JSON.stringify(report));
