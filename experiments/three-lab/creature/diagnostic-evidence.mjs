// A29 visual-only emergence and benchmark evidence. No game state or storage writes.
export function emergencePose(actor,elapsed,spawnDuration,reduced=false){
 const active=Number.isFinite(elapsed)&&Number.isFinite(actor?.emergesAt)&&actor.emergesAt>elapsed&&actor.hp>0;
 const progress=active&&Number.isFinite(spawnDuration)&&spawnDuration>0?Math.max(0,Math.min(1,1-(actor.emergesAt-elapsed)/spawnDuration)):active?0:1;
 const k=progress*progress*(3-2*progress);
 return {active,progress,scale:!active||reduced?1:.55+.45*k};
}

export function createBudgetRecorder(config,{warmup=60,frames=180}={}){
 if(![1,12,24,36].includes(config?.actors)||typeof config.fixture!=='string'||!config.fixture||!Number.isSafeInteger(warmup)||warmup<0||warmup>600||!Number.isSafeInteger(frames)||frames<1||frames>1200)throw new RangeError('Invalid benchmark configuration');
 const descriptor=Object.freeze({...config});
 const rows=[];let seen=0,invalid=0,status='recording',reason=null;
 const finite=(x,min=0)=>Number.isFinite(x)&&x>=min;
 const percentile=(key,q)=>{const values=rows.map(s=>s[key]).sort((a,b)=>a-b);return values.length?values[Math.ceil(values.length*q)-1]:null;};
 return {get status(){return status;},get progress(){return {warmup:Math.min(seen,warmup),samples:rows.length,target:frames,invalid};},
  record(row){
   if(status!=='recording')return false;
   if(!row||!finite(row.frameMs,Number.MIN_VALUE)||!finite(row.poseMs)||!finite(row.sampleMs)||!finite(row.submitMs)||!['drawCalls','triangles','geometries'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)){invalid++;return false;}
   if(seen++<warmup)return true;
   rows.push({frameMs:row.frameMs,poseMs:row.poseMs,sampleMs:row.sampleMs,submitMs:row.submitMs,drawCalls:row.drawCalls,triangles:row.triangles,geometries:row.geometries});
   if(rows.length===frames)status='complete';
   return true;
  },
  cancel(why='configuration changed'){if(status==='recording'){status='cancelled';reason=String(why);}},
  report(){
   const n=rows.length,mean=n?rows.reduce((s,r)=>s+r.frameMs,0)/n:null;
   return {schema:1,config:{...descriptor},status,reason,warmup,requestedFrames:frames,validFrames:n,invalidFrames:invalid,metrics:{frameP95:percentile('frameMs',.95),frameP99:percentile('frameMs',.99),poseP95:percentile('poseMs',.95),sampleP95:percentile('sampleMs',.95),submitP95:percentile('submitMs',.95),fps:n?1000/mean:null,longFrames:n?rows.filter(r=>r.frameMs>=50).length:0,drawCallsMax:n?Math.max(...rows.map(r=>r.drawCalls)):null,trianglesMax:n?Math.max(...rows.map(r=>r.triangles)):null,geometriesMax:n?Math.max(...rows.map(r=>r.geometries)):null},samples:rows.map(r=>({...r}))};
  }};
}
