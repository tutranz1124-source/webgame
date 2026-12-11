// G14D15: offline evidence reduction. The runtime pose is never modified.
// B13 remains the sole proximity evaluator; no implicit socket exemptions.
import {inspectHumanoidArmClearance} from '../creature/animation/humanoid-arm-clearance.mjs';
export function scorePosedClearance(frame){
 const sample=frame?.posedClearance;
 if(sample?.status!=='sampled')return {status:'unavailable',reason:sample?.reason??'missing-packet',time:sample?.time??null};
 const {packet}=sample;
 if(!packet||packet.organs?.some(o=>o.intentionalContacts?.length))throw new RangeError('Unreviewed socket exemption');
 const result=inspectHumanoidArmClearance(packet);
 const sorted=result.unexpected.slice().sort((a,b)=>a.gap-b.gap||a.a.localeCompare(b.a)||a.b.localeCompare(b.b));
 return {status:result.status,time:sample.time,paused:sample.paused,accepted:sample.accepted,coverage:sample.mutationCoverage,clamped:result.clamped,checks:result.checks.length,minGap:result.minGap,unexpected:sorted,intentional:result.intentional,meshFloorMin:frame.minimumY,meshFloorParts:frame.penetratingParts};
}
export function summarizeClearance(rows){
 const scored=rows.filter(r=>r.status==='proxy-clear'||r.status==='proxy-blocked');
 const pairs=new Map(),unavailable={};
 for(const r of rows){if(r.status==='unavailable'){const key=r.reason;unavailable[key]=(unavailable[key]??0)+1;continue;}
  for(const hit of r.unexpected){const id=hit.kind+'|'+hit.a+'|'+hit.b;let p=pairs.get(id);if(!p){p={kind:hit.kind,a:hit.a,b:hit.b,samples:0,minGap:hit.gap};pairs.set(id,p);}p.samples++;p.minGap=Math.min(p.minGap,hit.gap);}
 }
 return {samples:rows.length,scored:scored.length,blocked:scored.filter(r=>r.status==='proxy-blocked').length,unavailable,minGap:scored.length?Math.min(...scored.map(r=>r.minGap)):null,pairs:[...pairs.values()].sort((a,b)=>a.minGap-b.minGap||a.a.localeCompare(b.a)||a.b.localeCompare(b.b))};
}
