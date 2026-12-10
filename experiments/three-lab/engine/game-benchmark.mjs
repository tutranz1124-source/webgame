// Opt-in practice benchmark. CPU timings and RAF intervals are not GPU timings.
export const BENCHMARK_STEP=1/60;
export function benchmarkEnabled(params){return params.get('practice')==='1'&&params.get('benchmark')==='1';}
const timing=['frameMs','simulationMs','poseMs','batchMs','submitMs','uiMs','cpuMs'];
const counters=['drawCalls','triangles','geometries','textures','actors','posed','skipped','items','streaks','particles'];
const optionalCounters=['rigidParts','rigidDraws'];
const finite=(x,min=0)=>Number.isFinite(x)&&x>=min;
export function createGameBenchmark(config,{warmup=30,frames=90}={}){
 if(!config||!Number.isSafeInteger(warmup)||warmup<0||warmup>600||!Number.isSafeInteger(frames)||frames<1||frames>1200)throw new RangeError('Invalid benchmark configuration');
 const initial=JSON.stringify(config),settings=JSON.parse(initial),rows=[];
 let status='recording',reason=null,seen=0,invalid=0,final=null,changedKeys=[];
 const cancel=why=>{if(status==='recording'){status='cancelled';reason=String(why);}};
 function report(){
  const n=rows.length,percentile=(key,q)=>{const a=rows.map(r=>r[key]).sort((a,b)=>a-b);return n?a[Math.ceil(n*q)-1]:null;};
  const maximum=key=>n?Math.max(...rows.map(r=>r[key])):null;
  const mean=n?rows.reduce((s,r)=>s+r.frameMs,0)/n:null;
  return {schema:1,config:JSON.parse(initial),status,reason,changedKeys:changedKeys.slice(),warmupFrames:warmup,warmupCompleted:Math.min(seen,warmup),requestedFrames:frames,validFrames:n,invalidFrames:invalid,metrics:{fps:mean?1000/mean:null,frameP95:percentile('frameMs',.95),frameP99:percentile('frameMs',.99),longFrames:rows.filter(r=>r.frameMs>=50).length,cpuP95:percentile('cpuMs',.95),simulationP95:percentile('simulationMs',.95),poseP95:percentile('poseMs',.95),batchP95:percentile('batchMs',.95),submitP95:percentile('submitMs',.95),uiP95:percentile('uiMs',.95),maxDrawCalls:maximum('drawCalls'),maxTriangles:maximum('triangles'),maxGeometries:maximum('geometries'),maxTextures:maximum('textures'),maxActors:maximum('actors'),maxRigidParts:maximum('rigidParts'),maxRigidDraws:maximum('rigidDraws')},final:final&&JSON.parse(JSON.stringify(final)),samples:rows.map(r=>({...r}))};
 }
 return {get status(){return status;},cancel,report,
  record(row,currentConfig,state){
   if(status!=='recording')return false;
   if(JSON.stringify(currentConfig)!==initial){changedKeys=[...new Set([...Object.keys(settings),...Object.keys(currentConfig??{})])].filter(k=>JSON.stringify(settings[k])!==JSON.stringify(currentConfig?.[k]));cancel('configuration changed');return false;}
   if(!row||!timing.every(k=>finite(row[k],k==='frameMs'?Number.MIN_VALUE:0))||!counters.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)||!optionalCounters.every(k=>row[k]===undefined||Number.isSafeInteger(row[k])&&row[k]>=0)||!finite(row.elapsed)){invalid++;cancel('invalid measurement');return false;}
   if(seen++<warmup)return true;
   const copy={elapsed:row.elapsed};for(const k of [...timing,...counters])copy[k]=row[k];for(const k of optionalCounters)copy[k]=row[k]??0;rows.push(copy);
   if(rows.length===frames){status='complete';final=JSON.parse(JSON.stringify(state));}
   return true;
  }};
}
export function benchmarkState(sim){
 return {elapsed:sim.elapsed,hp:sim.hp,kills:sim.kills,gold:sim.gold,x:sim.position.x,y:sim.position.y,level:sim.progression.level,enemies:sim.enemies.filter(e=>e.hp>0).map(e=>[e.id,e.x,e.y,e.hp]),shots:sim.shots.length,hostile:sim.hostileShots.length,bubbles:sim.bubbles.length};
}
