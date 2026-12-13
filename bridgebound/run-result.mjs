// D-owned run result. Only authoritative snapshot and ordered receipts; no rewards or simulation writes.
export function createRunResult(document,rules,skills){
 const $=id=>document.getElementById(id);
 let runId=null,cursor=0,dealt=0,taken=0,blocked=0,guard=0,ward=0,secondary=0,signatureDamage=0,signatureReleases=0,defeat=false,final=null;
 function reset(id){runId=id;cursor=dealt=taken=blocked=guard=ward=secondary=signatureDamage=signatureReleases=0;defeat=false;final=null;}
 function consume(s,events){
   if(s.runId!==runId)reset(s.runId);
   for(const e of events){
     if(e.runId!==runId||e.eventId<=cursor)continue;
     if(e.eventId!==cursor+1||e.tick!==s.tick)throw Error('Result receipt stream discontinuity');
     cursor=e.eventId;
     if(e.kind==='contact'){
       if(e.sourceId===0&&e.targetId!==0)dealt+=e.hpDamage;
       if(e.targetId===0){taken+=e.hpDamage;blocked+=e.mitigatedDamage;guard+=e.guardMitigation;ward+=e.earthMitigation;}
     }
     if(e.kind==='elementDamage'&&e.sourceId===0)secondary+=e.hpDamage;
     if(e.kind==='signatureDamage'&&e.sourceId===0)signatureDamage+=e.hpDamage;
     if(e.kind==='signatureReleased')signatureReleases++;
     if(e.kind==='defeat')defeat=true;
   }
   if(defeat&&s.status==='defeat'&&!final){
     const seconds=Math.floor(s.tick*rules.tickSeconds+1e-7);
     final=Object.freeze({runId,tick:s.tick,cursor,time:String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'),kills:s.kills,level:s.level,xp:s.xp,dealt,totalDamage:dealt+secondary+signatureDamage,taken,blocked,guard,ward,secondary,signatureDamage,signatureReleases,element:s.element??null,skills:Object.freeze(s.skills.filter(n=>n.owned).map(n=>skills[n.id]?.name??n.id))});
   }
 }
 function render(s){
   if((s?.runId??null)!==runId)reset(s?.runId??null);
   const panel=$('run-result'),show=!!final&&s?.status==='defeat';
   panel.hidden=!show;
   if(!show)return;
   for(const key of ['time','kills','level','xp','dealt','totalDamage','taken','blocked','guard','ward','secondary','signatureDamage','signatureReleases'])$('result-'+key).textContent=String(final[key]);
   $('result-element').textContent=final.element==='fire'?'Fire':final.element==='earth'?'Earth':'Neutral';
   $('result-skills').textContent=final.skills.join(', ')||'None';
 }
 return Object.freeze({consume,render,diagnostics:()=>final});
}
